<template>
    <div class="perm-interactive-card">
        <div class="interactive-stage-header">
            <div class="stage-title-wrap">
                <span class="stage-live-dot" aria-hidden="true"></span>
                <span class="stage-title-text">{{ chartTitle }}</span>
                <span v-if="chartSubtitle" class="stage-subtitle-text">{{ chartSubtitle }}</span>
            </div>

            <div class="stage-layer-controls">
                <template v-if="activeView === 'analytical' && outcomeMode === 'classification' && hasDistinctNir">
                    <el-radio-group v-model="priorMode" size="mini">
                        <el-radio-button label="theoretical">1/K Chance</el-radio-button>
                        <el-radio-button label="nir">Majority NIR</el-radio-button>
                    </el-radio-group>
                </template>

                <template v-if="(activeView === 'density' || activeView === 'convergence') && availableEmpMetrics.length > 1">
                    <el-select v-model="selectedMetric" size="mini" class="perm-mini-select" placeholder="Metric">
                        <el-option
                            v-for="mk in availableEmpMetrics"
                            :key="mk"
                            :label="mk"
                            :value="mk"
                        ></el-option>
                    </el-select>
                </template>

                <template v-if="activeView === 'density' && empiricalDistributions.length > 1">
                    <el-select v-model="selectedEmpModel" size="mini" class="perm-mini-select" placeholder="Model">
                        <el-option
                            v-for="em in empiricalDistributions"
                            :key="em.model"
                            :label="em.model"
                            :value="em.model"
                        ></el-option>
                    </el-select>
                </template>

                <template v-if="activeView === 'learningCurve' && learningCurve">
                    <el-radio-group :value="lcUnitMode" size="mini" @input="handleLcUnitModeInput">
                        <el-radio-button label="total">Total {{ lcUnitLabelCap }}</el-radio-button>
                        <el-radio-button label="train">Train {{ lcUnitLabelCap }}</el-radio-button>
                    </el-radio-group>
                </template>

                <el-button
                    size="mini"
                    plain
                    icon="el-icon-download"
                    title="Download vector SVG of interactive validation chart"
                    :disabled="!hasChartData"
                    @click="handleExportInteractiveSvg"
                >
                    SVG
                </el-button>

                <el-button
                    size="mini"
                    plain
                    :type="isPinned ? 'success' : ''"
                    :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                    :title="isPinned ? 'Remove interactive figure from Publication Pack' : 'Pin interactive figure to Publication Pack'"
                    :disabled="!hasChartData"
                    @click="handleTogglePin"
                >
                    {{ isPinned ? "Pinned" : "+ Pin" }}
                </el-button>
            </div>
        </div>

        <div key="perm-stage-canvas" class="single-canvas-wrap">
            <div ref="primaryCanvas" class="echarts-canvas"></div>
        </div>
    </div>
</template>

<script>
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { triggerBlobDownload } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    pinFigure,
    unpinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function fmtNum(val, digits) {
    var n = Number(val);
    if (val === null || val === undefined || val === "" || !isFinite(n)) {
        return "-";
    }
    return n.toFixed(typeof digits === "number" ? digits : 4);
}

function fmtPVal(val) {
    var n = Number(val);
    if (val === null || val === undefined || val === "" || !isFinite(n)) {
        return "-";
    }
    if (n < 0.0001) {
        return n.toExponential(2);
    }
    return n.toFixed(4);
}

function hexToRgba(hex, alpha) {
    var clean = String(hex || "#2563eb").replace("#", "");
    if (clean.length === 3) {
        clean = clean.charAt(0) + clean.charAt(0) + clean.charAt(1) + clean.charAt(1) + clean.charAt(2) + clean.charAt(2);
    }
    var r = parseInt(clean.substring(0, 2), 16);
    var g = parseInt(clean.substring(2, 4), 16);
    var b = parseInt(clean.substring(4, 6), 16);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) {
        return "rgba(37, 99, 235, " + String(alpha) + ")";
    }
    return "rgba(" + r + ", " + g + ", " + b + ", " + String(alpha) + ")";
}

function isFiniteVal(val) {
    return val !== null && val !== undefined && val !== "" && isFinite(Number(val));
}

function buildLogFactorials(maxN) {
    var arr = new Array(maxN + 1);
    arr[0] = 0;
    for (var i = 1; i <= maxN; i++) {
        arr[i] = arr[i - 1] + Math.log(i);
    }
    return arr;
}

function computeExactBinomialTable(nInt, p0) {
    var N = Math.max(2, Math.min(1200, Math.round(Number(nInt) || 20)));
    var p = Math.max(1e-6, Math.min(1 - 1e-6, Number(p0) || 0.5));
    var logFact = buildLogFactorials(N);
    var logP = Math.log(p);
    var logQ = Math.log(1 - p);

    var pmf = new Array(N + 1);
    var k;
    for (k = 0; k <= N; k++) {
        var logComb = logFact[N] - logFact[k] - logFact[N - k];
        pmf[k] = Math.exp(logComb + k * logP + (N - k) * logQ);
    }

    var cdf = 0;
    var kAlpha05 = N;
    var kAlpha01 = N;
    var found05 = false;
    var found01 = false;
    for (k = 0; k <= N; k++) {
        cdf += pmf[k];
        if (!found05 && cdf >= 0.95 - 1e-12) {
            kAlpha05 = k;
            found05 = true;
        }
        if (!found01 && cdf >= 0.99 - 1e-12) {
            kAlpha01 = k;
            found01 = true;
        }
    }

    var tailP = new Array(N + 1);
    var runningTail = 0;
    for (k = N; k >= 0; k--) {
        runningTail += pmf[k];
        tailP[k] = Math.min(1, runningTail);
    }

    return {
        n: N,
        p0: p,
        pmf: pmf,
        tailP: tailP,
        kAlpha05: kAlpha05,
        kAlpha01: kAlpha01,
        accAlpha05: kAlpha05 / N,
        accAlpha01: kAlpha01 / N
    };
}

function computeKdeCurve(scores, xGrid) {
    var clean = [];
    for (var i = 0; i < scores.length; i++) {
        var v = Number(scores[i]);
        if (isFinite(v)) clean.push(v);
    }
    if (clean.length === 0 || xGrid.length === 0) {
        return [];
    }
    var n = clean.length;
    var mean = 0;
    var idx;
    for (idx = 0; idx < n; idx++) {
        mean += clean[idx];
    }
    mean /= n;
    var variance = 0;
    for (idx = 0; idx < n; idx++) {
        var d = clean[idx] - mean;
        variance += d * d;
    }
    var sd = n > 1 ? Math.sqrt(variance / (n - 1)) : 0;
    var gridSpan = xGrid[xGrid.length - 1] - xGrid[0];
    var bw = sd > 1e-6 ? 1.06 * sd * Math.pow(n, -0.2) : Math.max(0.01, gridSpan * 0.04);
    bw = Math.max(bw, gridSpan * 0.025, 1e-4);

    var invFactor = 1 / (n * bw * Math.sqrt(2 * Math.PI));
    var out = new Array(xGrid.length);
    for (var g = 0; g < xGrid.length; g++) {
        var xg = xGrid[g];
        var sumK = 0;
        for (idx = 0; idx < n; idx++) {
            var z = (xg - clean[idx]) / bw;
            sumK += Math.exp(-0.5 * z * z);
        }
        out[g] = Number((sumK * invFactor).toFixed(5));
    }
    return out;
}

export default {
    name: "PermutationInteractiveChart",
    props: {
        activeView: {
            type: String,
            default: "analytical"
        },
        outcomeMode: {
            type: String,
            default: "classification"
        },
        analyticalSpec: {
            type: Object,
            default: function() {
                return {};
            }
        },
        observedModels: {
            type: Array,
            default: function() {
                return [];
            }
        },
        empiricalDistributions: {
            type: Array,
            default: function() {
                return [];
            }
        },
        learningCurve: {
            type: Object,
            default: null
        },
        lcUnitMode: {
            type: String,
            default: "total"
        },
        queueId: {
            type: [Number, String],
            default: ""
        },
        resampleId: {
            type: [Number, String],
            default: ""
        }
    },
    data: function() {
        return {
            priorMode: "theoretical",
            selectedEmpModel: "",
            selectedMetric: "",
            hasChartData: false,
            packTick: 0
        };
    },
    computed: {
        hasDistinctNir: function() {
            var theo = Number(this.analyticalSpec && this.analyticalSpec.theoreticalChance);
            var nir = Number(this.analyticalSpec && this.analyticalSpec.majorityClassNIR);
            return isFinite(theo) && isFinite(nir) && Math.abs(nir - theo) > 0.005;
        },
        activeEmpModelEntry: function() {
            var list = Array.isArray(this.empiricalDistributions) ? this.empiricalDistributions : [];
            if (list.length === 0) {
                return null;
            }
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].model === this.selectedEmpModel) {
                    return list[i];
                }
            }
            return list[0];
        },
        availableEmpMetrics: function() {
            var em = this.activeEmpModelEntry;
            if (!em || !em.byMetric || typeof em.byMetric !== "object") {
                return em && em.primaryMetric ? [em.primaryMetric] : [];
            }
            return Object.keys(em.byMetric);
        },
        resolvedEmpMetric: function() {
            var avail = this.availableEmpMetrics;
            if (avail.indexOf(this.selectedMetric) !== -1) {
                return this.selectedMetric;
            }
            var em = this.activeEmpModelEntry;
            if (em && em.primaryMetric && avail.indexOf(em.primaryMetric) !== -1) {
                return em.primaryMetric;
            }
            return avail.length > 0 ? avail[0] : "Accuracy";
        },
        lcUnitLabel: function() {
            return this.learningCurve && this.learningCurve.unitLabel
                ? String(this.learningCurve.unitLabel)
                : "samples";
        },
        lcUnitLabelCap: function() {
            var u = this.lcUnitLabel;
            return u.charAt(0).toUpperCase() + u.slice(1);
        },
        chartTitle: function() {
            if (this.activeView === "learningCurve") {
                var lcMetric = this.learningCurve && this.learningCurve.metric ? String(this.learningCurve.metric) : "";
                return lcMetric
                    ? "Learning-Curve Sample-Size Forecast (" + lcMetric + ")"
                    : "Learning-Curve Sample-Size Forecast";
            }
            if (this.activeView === "analytical") {
                if (this.outcomeMode === "regression") {
                    return "Analytical Null Correlation Density (H0: True R-Squared = 0)";
                }
                if (this.outcomeMode === "survival") {
                    return "Analytical Random-Ranking Concordance Null (H0: C-Index = 0.50)";
                }
                var nVal = (this.analyticalSpec && this.analyticalSpec.nTest) || 20;
                return "Exact Binomial Null PMF & Combrisson-Jerbi Cutoff (Holdout N = " + nVal + ")";
            }
            if (this.activeView === "density") {
                var em = this.activeEmpModelEntry;
                return (em ? em.model : "Model") + " · Empirical Real vs. Permuted Null Density (" + this.resolvedEmpMetric + ")";
            }
            if (this.activeView === "convergence") {
                return "Empirical Paired Permutation p-Value Convergence Trace (" + this.resolvedEmpMetric + ")";
            }
            return "Permutation & Exact Chance Validation";
        },
        chartSubtitle: function() {
            if (this.activeView === "analytical") {
                if (this.outcomeMode === "classification") {
                    var p0 = this.priorMode === "nir" && this.hasDistinctNir
                        ? this.analyticalSpec.majorityClassNIR
                        : this.analyticalSpec.theoreticalChance;
                    return "Exact discrete Binomial(N, p0=" + ((Number(p0) || 0.5) * 100).toFixed(1) + "%) probability mass with shaded p < 0.05 rejection region";
                }
                return "Shaded tail marks alpha = 0.05 analytical critical threshold vs. observed holdout models";
            }
            if (this.activeView === "density") {
                var em = this.activeEmpModelEntry;
                var bm = em && em.byMetric && em.byMetric[this.resolvedEmpMetric] ? em.byMetric[this.resolvedEmpMetric] : em;
                if (bm) {
                    return "Paired p = " + fmtPVal(bm.pPermPaired) + " · Cohen's d = " + fmtNum(bm.cohensD, 2) + " across " + (bm.nIter || 0) + " outer iterations";
                }
                return "";
            }
            if (this.activeView === "convergence") {
                return "Running paired permutation p-value across 1..M outer permutations (dashed alpha = 0.05)";
            }
            if (this.activeView === "learningCurve" && this.learningCurve) {
                var lc = this.learningCurve;
                var parts = [
                    "Pilot " + (lc.pilotUnits != null ? lc.pilotUnits : "-") + " " + this.lcUnitLabel +
                    " (pool " + (lc.poolUnits != null ? lc.poolUnits : "-") + " / eval " + (lc.evalUnits != null ? lc.evalUnits : "-") + ")",
                    "95% bootstrap CI with pilot Q25-Q75 IQR"
                ];
                if (lc.groupBlocked) {
                    parts.push("Group-blocked");
                }
                if (lc.batchRefitApplied) {
                    parts.push("Batch-refit");
                }
                return parts.join(" · ");
            }
            return "";
        },
        pinSignature: function() {
            var parts = [
                "perm_interactive",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.outcomeMode,
                this.activeView,
                this.priorMode,
                this.selectedEmpModel || "default",
                this.resolvedEmpMetric
            ];
            if (this.activeView === "learningCurve") {
                parts.push(this.lcUnitMode || "total");
                parts.push(this.learningCurve && this.learningCurve.metric ? String(this.learningCurve.metric) : "auto");
            }
            return parts.join("|");
        },
        isPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    watch: {
        activeView: function() {
            this.scheduleRender();
        },
        outcomeMode: function() {
            this.scheduleRender();
        },
        priorMode: function() {
            this.scheduleRender();
        },
        analyticalSpec: {
            deep: true,
            handler: function() {
                this.scheduleRender();
            }
        },
        observedModels: {
            deep: true,
            handler: function() {
                this.scheduleRender();
            }
        },
        empiricalDistributions: {
            immediate: true,
            handler: function() {
                this.syncEmpiricalSelections();
                this.scheduleRender();
            }
        },
        selectedEmpModel: function() {
            this.scheduleRender();
        },
        selectedMetric: function() {
            this.scheduleRender();
        },
        learningCurve: {
            deep: true,
            handler: function() {
                this.scheduleRender();
            }
        },
        lcUnitMode: function() {
            this.scheduleRender();
        }
    },
    mounted: function() {
        var self = this;
        this._primaryChart = null;
        this._lastPrimaryOption = null;
        this._unsubPack = subscribeFigurePack(function() {
            self.packTick += 1;
        });
        initFigurePack();

        this._onWindowResize = function() {
            self.resizeChart();
        };
        window.addEventListener("resize", this._onWindowResize);
        if (typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver(function() {
                self.resizeChart();
            });
            if (this.$el) {
                this._resizeObserver.observe(this.$el);
            }
        }
        this.syncEmpiricalSelections();
        this.scheduleRender();
    },
    beforeDestroy: function() {
        if (this._unsubPack) {
            this._unsubPack();
            this._unsubPack = null;
        }
        if (this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        this.disposeChart();
    },
    methods: {
        handleLcUnitModeInput: function(val) {
            this.$emit("update:lcUnitMode", val === "train" ? "train" : "total");
        },
        syncEmpiricalSelections: function() {
            var list = Array.isArray(this.empiricalDistributions) ? this.empiricalDistributions : [];
            if (list.length === 0) {
                this.selectedEmpModel = "";
                this.selectedMetric = "";
                return;
            }
            var foundModel = false;
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].model === this.selectedEmpModel) {
                    foundModel = true;
                    break;
                }
            }
            if (!foundModel) {
                this.selectedEmpModel = list[0].model;
            }
            var availM = this.availableEmpMetrics;
            if (availM.length > 0 && availM.indexOf(this.selectedMetric) === -1) {
                this.selectedMetric = list[0].primaryMetric || availM[0];
            }
        },
        disposeChart: function() {
            if (this._primaryChart) {
                try {
                    this._primaryChart.dispose();
                } catch (e) {
                    // Ignore dispose errors
                }
                this._primaryChart = null;
            }
        },
        resizeChart: function() {
            if (this._primaryChart) {
                try {
                    this._primaryChart.resize();
                } catch (e) {
                    // Ignore resize errors
                }
            }
        },
        ensureChart: function() {
            var el = this.$refs.primaryCanvas;
            if (!el) {
                return null;
            }
            var existing = this._primaryChart;
            if (existing && existing.getDom && existing.getDom() !== el) {
                try {
                    existing.dispose();
                } catch (e) {
                    // Ignore dispose errors
                }
                existing = null;
            }
            if (!existing) {
                existing = echarts.init(el, null, { renderer: "canvas" });
                this._primaryChart = existing;
            }
            return existing;
        },
        scheduleRender: function() {
            var self = this;
            this.$nextTick(function() {
                self.renderActiveView();
            });
        },
        renderActiveView: function() {
            var chart = this.ensureChart();
            if (!chart) {
                this.hasChartData = false;
                return;
            }
            chart.off("click");

            if (this.activeView === "analytical") {
                if (this.outcomeMode === "regression") {
                    this.renderAnalyticalRegressionNull(chart);
                } else if (this.outcomeMode === "survival") {
                    this.renderAnalyticalSurvivalNull(chart);
                } else {
                    this.renderAnalyticalBinomialNull(chart);
                }
            } else if (this.activeView === "density") {
                this.renderEmpiricalDensity(chart);
            } else if (this.activeView === "convergence") {
                this.renderConvergenceTrace(chart);
            } else if (this.activeView === "learningCurve") {
                this.renderLearningCurveView(chart);
            }
            this.resizeChart();
        },

        renderAnalyticalBinomialNull: function(chart) {
            var spec = this.analyticalSpec || {};
            var nTest = Math.max(4, Number(spec.nTest) || 24);
            var useNir = this.priorMode === "nir" && this.hasDistinctNir;
            var p0 = useNir ? Number(spec.majorityClassNIR) || 0.5 : Number(spec.theoreticalChance) || 0.5;
            var tbl = computeExactBinomialTable(nTest, p0);

            var nullCurve = [];
            var rejectCurve = [];
            for (var k = 0; k <= tbl.n; k++) {
                var accPct = Number(((k / tbl.n) * 100).toFixed(3));
                var probVal = Number(tbl.pmf[k].toFixed(6));
                var metaPoint = {
                    value: [accPct, probVal],
                    k: k,
                    n: tbl.n,
                    accPct: accPct,
                    pmf: tbl.pmf[k],
                    tailP: tbl.tailP[k]
                };
                nullCurve.push(metaPoint);
                if (k >= tbl.kAlpha05) {
                    rejectCurve.push(metaPoint);
                }
            }

            var priorPct = Number((tbl.p0 * 100).toFixed(2));
            var cut05Pct = Number((tbl.accAlpha05 * 100).toFixed(2));
            var markLines = [
                {
                    xAxis: priorPct,
                    lineStyle: { color: "#64748b", type: "dashed", width: 1.6 },
                    label: {
                        formatter: (useNir ? "NIR " : "Chance ") + priorPct.toFixed(1) + "%",
                        position: "insideEndTop",
                        color: "#475569",
                        fontSize: 10.5
                    }
                },
                {
                    xAxis: cut05Pct,
                    lineStyle: { color: "#dc2626", type: "dashed", width: 1.8 },
                    label: {
                        formatter: "p<0.05 (" + cut05Pct.toFixed(1) + "%)",
                        position: "end",
                        color: "#b91c1c",
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                }
            ];

            var obsModels = Array.isArray(this.observedModels) ? this.observedModels : [];
            for (var mIdx = 0; mIdx < obsModels.length; mIdx++) {
                var om = obsModels[mIdx];
                if (!om || om.score === null || om.score === undefined || !isFinite(Number(om.score))) continue;
                var obsPct = Number((Number(om.score) * 100).toFixed(2));
                var mColor = PANDORA_PALETTE[mIdx % PANDORA_PALETTE.length];
                markLines.push({
                    xAxis: obsPct,
                    lineStyle: { color: mColor, type: "solid", width: 2.2 },
                    label: {
                        formatter: om.name + " (" + obsPct.toFixed(1) + "%)",
                        position: mIdx % 2 === 0 ? "insideStartTop" : "insideMiddleTop",
                        color: mColor,
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                });
            }

            var opt = {
                animationDuration: 260,
                grid: { left: 66, right: 32, top: 42, bottom: 48, containLabel: false },
                legend: {
                    top: 4,
                    data: ["Exact Binomial Null PMF", "alpha = 0.05 Critical Rejection Region"],
                    textStyle: { color: "#334155", fontSize: 11.5 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var d = params[0].data || {};
                        var pTail = Number(d.tailP);
                        return [
                            "<strong>Holdout Correct: " + escapeHtml(String(d.k)) + " / " + escapeHtml(String(d.n)) + " (" + escapeHtml(fmtNum(d.accPct, 1)) + "%)</strong>",
                            "Exact Point Mass P(X = k): <strong>" + escapeHtml(fmtNum(d.pmf, 5)) + "</strong>",
                            "One-Sided Exact Binomial p-value P(X >= k): <strong>" + escapeHtml(fmtPVal(pTail)) + "</strong>",
                            pTail < 0.05
                                ? "<span style=\"color:#86efac\">Exceeds Combrisson-Jerbi p &lt; 0.05 threshold</span>"
                                : "<span style=\"color:#cbd5e1\">Inside small-sample chance envelope</span>"
                        ].join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 100,
                    name: "Holdout Classification Accuracy (%)",
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: "Null Probability Mass P(X = k)",
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: "Exact Binomial Null PMF",
                        type: "line",
                        smooth: tbl.n > 35,
                        showSymbol: tbl.n <= 45,
                        symbolSize: 5,
                        lineStyle: { color: "#475569", width: 2.2 },
                        itemStyle: { color: "#475569" },
                        areaStyle: { color: "rgba(100, 116, 139, 0.16)" },
                        data: nullCurve,
                        markLine: {
                            silent: true,
                            symbol: "none",
                            data: markLines
                        }
                    },
                    {
                        name: "alpha = 0.05 Critical Rejection Region",
                        type: "line",
                        smooth: tbl.n > 35,
                        showSymbol: false,
                        lineStyle: { color: "#dc2626", width: 2.2 },
                        areaStyle: { color: "rgba(220, 38, 38, 0.28)" },
                        data: rejectCurve
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderAnalyticalRegressionNull: function(chart) {
            var nTest = Math.max(6, Number(this.analyticalSpec && this.analyticalSpec.nTest) || 24);
            var df = Math.max(2, nTest - 2);
            // Approximate two-sided t_0.975 critical value -> exact R^2 critical threshold under H0: rho = 0
            var z975 = 1.95996 + 2.37 / df;
            var r2Crit05 = (z975 * z975) / (z975 * z975 + df);

            var nullPts = [];
            var rejPts = [];
            for (var i = 1; i <= 120; i++) {
                var r2 = (i / 120) * 0.96;
                // Beta(0.5, df/2) unnormalized density proportional to r2^(-0.5) * (1 - r2)^(df/2 - 1)
                var dens = Math.pow(r2, -0.42) * Math.pow(1 - r2, Math.max(0.2, df / 2 - 1));
                var pt = [Number(r2.toFixed(4)), Number(dens.toFixed(5))];
                nullPts.push(pt);
                if (r2 >= r2Crit05) {
                    rejPts.push(pt);
                }
            }

            var markLines = [
                {
                    xAxis: Number(r2Crit05.toFixed(4)),
                    lineStyle: { color: "#dc2626", type: "dashed", width: 1.8 },
                    label: {
                        formatter: "p<0.05 R2=" + r2Crit05.toFixed(3),
                        position: "end",
                        color: "#b91c1c",
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                }
            ];

            var obsModels = Array.isArray(this.observedModels) ? this.observedModels : [];
            for (var mIdx = 0; mIdx < obsModels.length; mIdx++) {
                var om = obsModels[mIdx];
                if (!om || om.r2 === null || om.r2 === undefined || !isFinite(Number(om.r2))) continue;
                var obsR2 = Math.max(0, Math.min(1, Number(om.r2)));
                var mColor = PANDORA_PALETTE[mIdx % PANDORA_PALETTE.length];
                markLines.push({
                    xAxis: Number(obsR2.toFixed(4)),
                    lineStyle: { color: mColor, type: "solid", width: 2.2 },
                    label: {
                        formatter: om.name + " (R2=" + obsR2.toFixed(3) + ")",
                        position: mIdx % 2 === 0 ? "insideStartTop" : "insideMiddleTop",
                        color: mColor,
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                });
            }

            var opt = {
                animationDuration: 260,
                grid: { left: 64, right: 32, top: 42, bottom: 48, containLabel: false },
                legend: {
                    top: 4,
                    data: ["Zero-Signal R-Squared Null Density", "alpha = 0.05 Critical Tail"],
                    textStyle: { color: "#334155", fontSize: 11.5 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var xVal = params[0].value[0];
                        return [
                            "<strong>Candidate R-Squared: " + escapeHtml(fmtNum(xVal, 3)) + "</strong> (Holdout N = " + escapeHtml(String(nTest)) + ")",
                            "Critical p &lt; 0.05 R-Squared: <strong>" + escapeHtml(fmtNum(r2Crit05, 3)) + "</strong>"
                        ].join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: "Holdout R-Squared",
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: "Relative Null Density",
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: "Zero-Signal R-Squared Null Density",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#475569", width: 2 },
                        areaStyle: { color: "rgba(100, 116, 139, 0.16)" },
                        data: nullPts,
                        markLine: { silent: true, symbol: "none", data: markLines }
                    },
                    {
                        name: "alpha = 0.05 Critical Tail",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#dc2626", width: 2.2 },
                        areaStyle: { color: "rgba(220, 38, 38, 0.28)" },
                        data: rejPts
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderAnalyticalSurvivalNull: function(chart) {
            var nTest = Math.max(8, Number(this.analyticalSpec && this.analyticalSpec.nTest) || 28);
            var sigma0 = Math.max(0.035, 1 / Math.sqrt(2.4 * nTest));
            var cCrit05 = Math.min(0.95, 0.5 + 1.64485 * sigma0);

            var nullPts = [];
            var rejPts = [];
            for (var i = 0; i <= 120; i++) {
                var cVal = 0.15 + (i / 120) * 0.85;
                var z = (cVal - 0.5) / sigma0;
                var dens = (1 / (sigma0 * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
                var pt = [Number(cVal.toFixed(4)), Number(dens.toFixed(5))];
                nullPts.push(pt);
                if (cVal >= cCrit05) {
                    rejPts.push(pt);
                }
            }

            var markLines = [
                {
                    xAxis: 0.5,
                    lineStyle: { color: "#64748b", type: "dashed", width: 1.6 },
                    label: { formatter: "Chance 0.50", position: "insideEndTop", color: "#475569", fontSize: 10.5 }
                },
                {
                    xAxis: Number(cCrit05.toFixed(4)),
                    lineStyle: { color: "#dc2626", type: "dashed", width: 1.8 },
                    label: {
                        formatter: "p<0.05 (" + cCrit05.toFixed(3) + ")",
                        position: "end",
                        color: "#b91c1c",
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                }
            ];

            var obsModels = Array.isArray(this.observedModels) ? this.observedModels : [];
            for (var mIdx = 0; mIdx < obsModels.length; mIdx++) {
                var om = obsModels[mIdx];
                if (!om || om.score === null || om.score === undefined || !isFinite(Number(om.score))) continue;
                var obsC = Number(om.score);
                var mColor = PANDORA_PALETTE[mIdx % PANDORA_PALETTE.length];
                markLines.push({
                    xAxis: Number(obsC.toFixed(4)),
                    lineStyle: { color: mColor, type: "solid", width: 2.2 },
                    label: {
                        formatter: om.name + " (C=" + obsC.toFixed(3) + ")",
                        position: mIdx % 2 === 0 ? "insideStartTop" : "insideMiddleTop",
                        color: mColor,
                        fontWeight: "bold",
                        fontSize: 10.5
                    }
                });
            }

            var opt = {
                animationDuration: 260,
                grid: { left: 64, right: 32, top: 42, bottom: 48, containLabel: false },
                legend: {
                    top: 4,
                    data: ["Random-Risk Concordance Null", "alpha = 0.05 Critical Tail"],
                    textStyle: { color: "#334155", fontSize: 11.5 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        return [
                            "<strong>Harrell's C-Index: " + escapeHtml(fmtNum(params[0].value[0], 3)) + "</strong>",
                            "Approximate p &lt; 0.05 Cutoff (N=" + escapeHtml(String(nTest)) + "): <strong>" + escapeHtml(fmtNum(cCrit05, 3)) + "</strong>"
                        ].join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: 0.15,
                    max: 1,
                    name: "Harrell's C-Index",
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: "Null Density",
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: "Random-Risk Concordance Null",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#475569", width: 2 },
                        areaStyle: { color: "rgba(100, 116, 139, 0.16)" },
                        data: nullPts,
                        markLine: { silent: true, symbol: "none", data: markLines }
                    },
                    {
                        name: "alpha = 0.05 Critical Tail",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#dc2626", width: 2.2 },
                        areaStyle: { color: "rgba(220, 38, 38, 0.28)" },
                        data: rejPts
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderEmpiricalDensity: function(chart) {
            var em = this.activeEmpModelEntry;
            var bm = em && em.byMetric && em.byMetric[this.resolvedEmpMetric] ? em.byMetric[this.resolvedEmpMetric] : em;
            if (!bm || !Array.isArray(bm.realScores) || !Array.isArray(bm.nullScores) || bm.realScores.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var realArr = bm.realScores.map(Number).filter(isFinite);
            var nullArr = bm.nullScores.map(Number).filter(isFinite);
            var combined = realArr.concat(nullArr);
            if (combined.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var minX = Math.min.apply(null, combined);
            var maxX = Math.max.apply(null, combined);
            var span = Math.max(0.05, maxX - minX);
            var lo = minX - span * 0.18;
            var hi = maxX + span * 0.18;
            if (!bm.lowerIsBetter && minX >= 0 && maxX <= 1.05) {
                lo = Math.max(0, lo);
                hi = Math.min(1.05, hi);
            }

            var nGrid = 90;
            var xGrid = [];
            for (var g = 0; g <= nGrid; g++) {
                xGrid.push(lo + (g / nGrid) * (hi - lo));
            }
            var kdeReal = computeKdeCurve(realArr, xGrid);
            var kdeNull = computeKdeCurve(nullArr, xGrid);

            var realPts = [];
            var nullPts = [];
            for (var i = 0; i < xGrid.length; i++) {
                realPts.push([Number(xGrid[i].toFixed(4)), kdeReal[i] || 0]);
                nullPts.push([Number(xGrid[i].toFixed(4)), kdeNull[i] || 0]);
            }

            var modelName = em.model;
            var metricLabel = this.resolvedEmpMetric;

            var opt = {
                animationDuration: 260,
                grid: { left: 64, right: 32, top: 42, bottom: 48, containLabel: false },
                legend: {
                    top: 4,
                    data: ["Real Labels (" + modelName + ")", "Permuted Null (" + modelName + ")"],
                    textStyle: { color: "#334155", fontSize: 12 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var xv = params[0].value[0];
                        var lines = [
                            "<strong>" + escapeHtml(metricLabel) + ": " + escapeHtml(fmtNum(xv, 4)) + "</strong>"
                        ];
                        for (var p = 0; p < params.length; p++) {
                            lines.push(escapeHtml(params[p].seriesName) + " Density: <strong>" + escapeHtml(fmtNum(params[p].value[1], 3)) + "</strong>");
                        }
                        lines.push("Real Mean +/- SD: " + escapeHtml(fmtNum(bm.realMean, 4)) + " +/- " + escapeHtml(fmtNum(bm.realSD, 4)));
                        lines.push("Null Mean +/- SD: " + escapeHtml(fmtNum(bm.nullMean, 4)) + " +/- " + escapeHtml(fmtNum(bm.nullSD, 4)));
                        lines.push("Paired Permutation p: <strong>" + escapeHtml(fmtPVal(bm.pPermPaired)) + "</strong> (d = " + escapeHtml(fmtNum(bm.cohensD, 2)) + ")");
                        return lines.join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: Number(lo.toFixed(4)),
                    max: Number(hi.toFixed(4)),
                    name: "Outer-Iteration CV " + metricLabel,
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: "Empirical Kernel Density",
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: "Permuted Null (" + modelName + ")",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#dc2626", width: 2.3 },
                        areaStyle: { color: "rgba(220, 38, 38, 0.22)" },
                        data: nullPts,
                        markLine: {
                            silent: true,
                            symbol: "none",
                            data: [
                                {
                                    xAxis: Number(bm.nullMean),
                                    lineStyle: { color: "#dc2626", type: "dashed", width: 1.6 },
                                    label: { formatter: "Null " + fmtNum(bm.nullMean, 3), position: "end", color: "#b91c1c", fontSize: 10.5 }
                                }
                            ]
                        }
                    },
                    {
                        name: "Real Labels (" + modelName + ")",
                        type: "line",
                        smooth: true,
                        showSymbol: false,
                        lineStyle: { color: "#2563eb", width: 2.5 },
                        areaStyle: { color: "rgba(37, 99, 235, 0.24)" },
                        data: realPts,
                        markLine: {
                            silent: true,
                            symbol: "none",
                            data: [
                                {
                                    xAxis: Number(bm.realMean),
                                    lineStyle: { color: "#1d4ed8", type: "solid", width: 2 },
                                    label: {
                                        formatter: "Real " + fmtNum(bm.realMean, 3),
                                        position: "end",
                                        color: "#1e40af",
                                        fontWeight: "bold",
                                        fontSize: 10.5
                                    }
                                }
                            ]
                        }
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderConvergenceTrace: function(chart) {
            var list = Array.isArray(this.empiricalDistributions) ? this.empiricalDistributions : [];
            if (list.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var metricKey = this.resolvedEmpMetric;
            var series = [];
            var maxIter = 1;

            for (var i = 0; i < list.length; i++) {
                var em = list[i];
                var bm = em && em.byMetric && em.byMetric[metricKey] ? em.byMetric[metricKey] : em;
                if (!bm || !Array.isArray(bm.runningPValues) || bm.runningPValues.length === 0) continue;
                var pts = [];
                for (var k = 0; k < bm.runningPValues.length; k++) {
                    var iterNum = k + 1;
                    if (iterNum > maxIter) maxIter = iterNum;
                    pts.push([iterNum, Number(bm.runningPValues[k])]);
                }
                var col = PANDORA_PALETTE[i % PANDORA_PALETTE.length];
                series.push({
                    name: em.model,
                    type: "line",
                    smooth: false,
                    symbol: "circle",
                    symbolSize: pts.length <= 60 ? 4.5 : 2.5,
                    lineStyle: { color: col, width: 2.3 },
                    itemStyle: { color: col },
                    data: pts,
                    markLine: i === 0
                        ? {
                            silent: true,
                            symbol: "none",
                            data: [
                                {
                                    yAxis: 0.05,
                                    lineStyle: { color: "#d97706", type: "dashed", width: 1.6 },
                                    label: { formatter: "p = 0.05", position: "end", color: "#b45309", fontWeight: "bold", fontSize: 10.5 }
                                },
                                {
                                    yAxis: 0.01,
                                    lineStyle: { color: "#dc2626", type: "dotted", width: 1.6 },
                                    label: { formatter: "p = 0.01", position: "end", color: "#b91c1c", fontSize: 10.5 }
                                }
                            ]
                        }
                        : undefined
                });
            }

            if (maxIter >= 2) {
                var floorPts = [];
                for (var m = 1; m <= maxIter; m++) {
                    floorPts.push([m, Number((1 / (m + 1)).toFixed(6))]);
                }
                series.push({
                    name: "Min Resolution Floor 1/(m+1)",
                    type: "line",
                    smooth: true,
                    showSymbol: false,
                    lineStyle: { color: "#94a3b8", type: "dotted", width: 1.5 },
                    itemStyle: { color: "#94a3b8" },
                    data: floorPts
                });
            }

            var opt = {
                animationDuration: 260,
                grid: { left: 66, right: 64, top: 42, bottom: 48, containLabel: false },
                legend: {
                    top: 4,
                    textStyle: { color: "#334155", fontSize: 11.5 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var stepNum = params[0].value[0];
                        var lines = ["<strong>After " + escapeHtml(String(stepNum)) + " Permutations</strong>"];
                        for (var p = 0; p < params.length; p++) {
                            lines.push(escapeHtml(params[p].seriesName) + ": <strong>" + escapeHtml(fmtPVal(params[p].value[1])) + "</strong>");
                        }
                        return lines.join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: 1,
                    max: maxIter,
                    minInterval: 1,
                    name: "Cumulative Outer Permutations (m)",
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: "Running Paired Permutation p-Value",
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: series
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderLearningCurveView: function(chart) {
            var lc = this.learningCurve;
            var models = lc && Array.isArray(lc.models) ? lc.models : [];
            if (!lc || models.length === 0) {
                chart.clear();
                this._lastPrimaryOption = null;
                this.hasChartData = false;
                return;
            }

            var useTrain = this.lcUnitMode === "train";
            var xField = useTrain ? "nTrain" : "nTotal";
            var unitLbl = this.lcUnitLabel;
            var metric = lc.metric ? String(lc.metric) : "Score";
            var pilotTotal = isFiniteVal(lc.pilotUnits) ? Number(lc.pilotUnits) : 0;
            var poolUnits = isFiniteVal(lc.poolUnits) ? Number(lc.poolUnits) : 0;
            var trainRatio = pilotTotal > 0 && poolUnits > 0 ? poolUnits / pilotTotal : 0.75;
            var pilotX = useTrain ? poolUnits : pilotTotal;

            var maxX = pilotX > 0 ? pilotX : 10;
            var minX = null;
            var minY = null;
            var maxY = null;
            var trackY = function(v) {
                if (!isFiniteVal(v)) return;
                var n = Number(v);
                if (minY === null || n < minY) minY = n;
                if (maxY === null || n > maxY) maxY = n;
            };
            var trackX = function(v) {
                if (!isFiniteVal(v)) return;
                var n = Number(v);
                if (minX === null || n < minX) minX = n;
                if (n > maxX) maxX = n;
            };

            var chanceUnifPts = [];
            var chanceNirPts = [];
            var nirDistinct = false;
            var i;
            var k;

            for (i = 0; i < models.length; i++) {
                var moScan = models[i] || {};
                var epScan = Array.isArray(moScan.empiricalPoints) ? moScan.empiricalPoints : [];
                for (k = 0; k < epScan.length; k++) {
                    var epRow = epScan[k];
                    if (!epRow || !isFiniteVal(epRow[xField])) continue;
                    var ex = Number(epRow[xField]);
                    trackX(ex);
                    if (!pilotX && ex > pilotX) pilotX = ex;
                    trackY(epRow.mean);
                    trackY(epRow.q25);
                    trackY(epRow.q75);
                }
                var cgScan = Array.isArray(moScan.curveGrid) ? moScan.curveGrid : [];
                var captureChance = chanceUnifPts.length === 0 && cgScan.length > 0;
                for (k = 0; k < cgScan.length; k++) {
                    var cgRow = cgScan[k];
                    if (!cgRow || !isFiniteVal(cgRow[xField])) continue;
                    var cx = Number(cgRow[xField]);
                    trackX(cx);
                    trackY(cgRow.projected);
                    trackY(cgRow.lower95);
                    trackY(cgRow.upper95);
                    if (captureChance) {
                        if (isFiniteVal(cgRow.chanceUniform)) {
                            chanceUnifPts.push([cx, Number(cgRow.chanceUniform)]);
                            trackY(cgRow.chanceUniform);
                        }
                        if (isFiniteVal(cgRow.chanceNir)) {
                            chanceNirPts.push([cx, Number(cgRow.chanceNir)]);
                            trackY(cgRow.chanceNir);
                            if (isFiniteVal(cgRow.chanceUniform) && Math.abs(Number(cgRow.chanceNir) - Number(cgRow.chanceUniform)) > 0.005) {
                                nirDistinct = true;
                            }
                        }
                    }
                }
            }

            if (minX === null) minX = 0;
            var xAxisMin = Math.max(0, Math.floor(minX * 0.85));
            var xAxisMax = Math.ceil(maxX * 1.04);
            var isUnitMetric = metric === "AUROC" || metric === "Accuracy" || metric === "BalancedAccuracy" || metric === "CIndex";
            var yAxisMin;
            var yAxisMax;
            if (isUnitMetric) {
                yAxisMin = minY !== null ? Math.max(0, Number((minY - 0.06).toFixed(2))) : 0.3;
                yAxisMax = maxY !== null ? Math.min(1.02, Number((Math.max(maxY, 0.75) + 0.05).toFixed(2))) : 1.02;
            } else if (minY !== null && maxY !== null) {
                var ySpan = Math.max(0.12, maxY - minY);
                yAxisMin = metric === "RMSE" ? Math.max(0, Number((minY - ySpan * 0.14).toFixed(3))) : Number((minY - ySpan * 0.14).toFixed(3));
                yAxisMax = Number((maxY + ySpan * 0.16).toFixed(3));
            } else {
                yAxisMin = 0;
                yAxisMax = 1;
            }

            var markLines = [];
            if (pilotX > 0) {
                markLines.push({
                    xAxis: pilotX,
                    lineStyle: { color: "#64748b", type: "dotted", width: 1.5 },
                    label: {
                        formatter: "Pilot " + Math.round(pilotX),
                        position: "insideStartTop",
                        color: "#475569",
                        fontSize: 10
                    }
                });
            }

            var primaryModel = models[0] || null;
            for (i = 0; i < models.length; i++) {
                if (models[i] && models[i].fit && models[i].fit.status === "converged") {
                    primaryModel = models[i];
                    break;
                }
            }
            var pTargets = primaryModel && Array.isArray(primaryModel.powerTargets) ? primaryModel.powerTargets : [];
            for (k = 0; k < pTargets.length; k++) {
                var pt = pTargets[k];
                if (!pt || !isFiniteVal(pt.nStarUniform)) continue;
                var rawN = Number(pt.nStarUniform);
                var plotN = useTrain ? Math.round(rawN * trainRatio) : rawN;
                if (plotN >= xAxisMin && plotN <= xAxisMax) {
                    var pwrPct = Math.round(Number(pt.power || 0) * 100);
                    markLines.push({
                        xAxis: plotN,
                        lineStyle: { color: pwrPct >= 90 ? "#0f766e" : "#2563eb", type: "dashed", width: 1.5 },
                        label: {
                            formatter: "N*(" + pwrPct + "%)=" + plotN,
                            position: pwrPct >= 90 ? "insideEndTop" : "insideMiddleTop",
                            color: pwrPct >= 90 ? "#0f766e" : "#1d4ed8",
                            fontWeight: "bold",
                            fontSize: 10
                        }
                    });
                }
            }

            var markAreaCfg = (pilotX > 0 && xAxisMax > 3 * pilotX)
                ? {
                    silent: true,
                    itemStyle: { color: "rgba(245, 158, 11, 0.10)" },
                    label: {
                        color: "#b45309",
                        fontSize: 10.5,
                        fontWeight: "bold",
                        position: "insideTopRight"
                    },
                    data: [[
                        { name: "Extrapolation (> 3x pilot)", xAxis: Math.round(3 * pilotX) },
                        { xAxis: xAxisMax }
                    ]]
                }
                : undefined;

            var series = [];
            var legendNames = [];
            var attachedDecorations = false;

            for (i = 0; i < models.length; i++) {
                var mo = models[i];
                if (!mo) continue;
                var col = PANDORA_PALETTE[i % PANDORA_PALETTE.length];
                var mLabel = mo.label || mo.method || ("Model #" + (mo.modelID || i + 1));
                var isConverged = Boolean(mo.fit && mo.fit.status === "converged");
                var cg = Array.isArray(mo.curveGrid) ? mo.curveGrid : [];
                var ep = Array.isArray(mo.empiricalPoints) ? mo.empiricalPoints : [];

                if (isConverged && cg.length > 0) {
                    var upperPts = [];
                    var lowerPts = [];
                    var linePts = [];
                    for (k = 0; k < cg.length; k++) {
                        var row = cg[k];
                        if (!row || !isFiniteVal(row[xField])) continue;
                        var xv = Number(row[xField]);
                        if (isFiniteVal(row.projected)) {
                            linePts.push({
                                value: [xv, Number(row.projected)],
                                lower95: isFiniteVal(row.lower95) ? Number(row.lower95) : null,
                                upper95: isFiniteVal(row.upper95) ? Number(row.upper95) : null,
                                kind: "curve"
                            });
                        }
                        if (isFiniteVal(row.lower95) && isFiniteVal(row.upper95)) {
                            upperPts.push([xv, Number(row.upper95)]);
                            lowerPts.push([xv, Number(row.lower95)]);
                        }
                    }

                    if (upperPts.length >= 2) {
                        var polyData = upperPts.concat(lowerPts.slice().reverse());
                        var fillCol = hexToRgba(col, 0.14);
                        series.push({
                            name: mLabel + " 95% CI",
                            type: "custom",
                            silent: true,
                            tooltip: { show: false },
                            z: 1,
                            renderItem: (function(coords, rgbaColor) {
                                return function(params, api) {
                                    if (params.dataIndex !== 0) {
                                        return null;
                                    }
                                    var pxPts = [];
                                    for (var pIdx = 0; pIdx < coords.length; pIdx++) {
                                        var mapped = api.coord(coords[pIdx]);
                                        if (isFinite(mapped[0]) && isFinite(mapped[1])) {
                                            pxPts.push(mapped);
                                        }
                                    }
                                    if (pxPts.length < 3) {
                                        return null;
                                    }
                                    var cs = params.coordSys || {};
                                    return {
                                        type: "polygon",
                                        shape: { points: pxPts },
                                        style: { fill: rgbaColor },
                                        clipPath: {
                                            type: "rect",
                                            shape: { x: cs.x || 0, y: cs.y || 0, width: cs.width || 0, height: cs.height || 0 }
                                        }
                                    };
                                };
                            })(polyData, fillCol),
                            data: [0]
                        });
                    }

                    var curveSeries = {
                        name: mLabel,
                        type: "line",
                        smooth: false,
                        showSymbol: false,
                        z: 3,
                        lineStyle: { color: col, width: 2.4 },
                        itemStyle: { color: col },
                        data: linePts
                    };
                    if (!attachedDecorations) {
                        if (markLines.length > 0) {
                            curveSeries.markLine = { silent: true, symbol: "none", data: markLines };
                        }
                        if (markAreaCfg) {
                            curveSeries.markArea = markAreaCfg;
                        }
                        attachedDecorations = true;
                    }
                    series.push(curveSeries);
                    legendNames.push(mLabel);
                }

                var iqrData = [];
                var meanPts = [];
                for (k = 0; k < ep.length; k++) {
                    var er = ep[k];
                    if (!er || !isFiniteVal(er[xField]) || !isFiniteVal(er.mean)) continue;
                    var exv = Number(er[xField]);
                    meanPts.push({
                        value: [exv, Number(er.mean)],
                        q25: isFiniteVal(er.q25) ? Number(er.q25) : null,
                        q75: isFiniteVal(er.q75) ? Number(er.q75) : null,
                        sd: isFiniteVal(er.sd) ? Number(er.sd) : null,
                        nOk: er.nOk,
                        kind: "pilot"
                    });
                    if (isFiniteVal(er.q25) && isFiniteVal(er.q75)) {
                        iqrData.push([exv, Number(er.q25), Number(er.q75)]);
                    }
                }

                if (iqrData.length > 0) {
                    series.push({
                        name: mLabel + " IQR",
                        type: "custom",
                        silent: true,
                        tooltip: { show: false },
                        z: 4,
                        renderItem: (function(strokeCol) {
                            return function(params, api) {
                                var xVal = api.value(0);
                                var loPt = api.coord([xVal, api.value(1)]);
                                var hiPt = api.coord([xVal, api.value(2)]);
                                if (!isFinite(loPt[0]) || !isFinite(loPt[1]) || !isFinite(hiPt[1])) {
                                    return null;
                                }
                                var x = loPt[0];
                                return {
                                    type: "group",
                                    children: [
                                        {
                                            type: "line",
                                            shape: { x1: x, y1: loPt[1], x2: x, y2: hiPt[1] },
                                            style: { stroke: strokeCol, lineWidth: 1.8 }
                                        },
                                        {
                                            type: "line",
                                            shape: { x1: x - 4, y1: loPt[1], x2: x + 4, y2: loPt[1] },
                                            style: { stroke: strokeCol, lineWidth: 1.5 }
                                        },
                                        {
                                            type: "line",
                                            shape: { x1: x - 4, y1: hiPt[1], x2: x + 4, y2: hiPt[1] },
                                            style: { stroke: strokeCol, lineWidth: 1.5 }
                                        }
                                    ]
                                };
                            };
                        })(col),
                        data: iqrData
                    });
                }

                var scatterName = isConverged ? mLabel + " (pilot)" : mLabel;
                var scatterSeries = {
                    name: scatterName,
                    type: "scatter",
                    symbolSize: 8.5,
                    z: 5,
                    itemStyle: { color: col, borderColor: "#ffffff", borderWidth: 1.6 },
                    data: meanPts
                };
                if (!attachedDecorations && i === models.length - 1) {
                    if (markLines.length > 0) {
                        scatterSeries.markLine = { silent: true, symbol: "none", data: markLines };
                    }
                    if (markAreaCfg) {
                        scatterSeries.markArea = markAreaCfg;
                    }
                    attachedDecorations = true;
                }
                series.push(scatterSeries);
                legendNames.push(scatterName);
            }

            if (chanceUnifPts.length === 0) {
                if (metric === "AUROC" || metric === "CIndex") {
                    chanceUnifPts = [[xAxisMin, 0.5], [xAxisMax, 0.5]];
                } else if (metric === "R2") {
                    chanceUnifPts = [[xAxisMin, 0.0], [xAxisMax, 0.0]];
                }
            }
            if (chanceUnifPts.length > 0) {
                var chLbl = "Chance cutoff (alpha=" + (lc.alpha != null ? lc.alpha : 0.05) + ")";
                series.push({
                    name: chLbl,
                    type: "line",
                    smooth: false,
                    showSymbol: false,
                    z: 2,
                    lineStyle: { color: "#dc2626", type: "dashed", width: 1.7 },
                    itemStyle: { color: "#dc2626" },
                    data: chanceUnifPts
                });
                legendNames.push(chLbl);
            }
            if (nirDistinct && chanceNirPts.length > 0) {
                var nirLbl = "Majority NIR cutoff";
                series.push({
                    name: nirLbl,
                    type: "line",
                    smooth: false,
                    showSymbol: false,
                    z: 2,
                    lineStyle: { color: "#d97706", type: "dotted", width: 1.7 },
                    itemStyle: { color: "#d97706" },
                    data: chanceNirPts
                });
                legendNames.push(nirLbl);
            }

            var opt = {
                animationDuration: 260,
                backgroundColor: "#ffffff",
                grid: { left: 66, right: 28, top: 44, bottom: 72, containLabel: false },
                legend: {
                    type: "scroll",
                    bottom: 6,
                    data: legendNames,
                    textStyle: { color: "#334155", fontSize: 11 }
                },
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "line", lineStyle: { color: "#94a3b8", type: "dashed" }},
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) {
                            return "";
                        }
                        var xHead = params[0].axisValue;
                        var lines = ["<strong>" + escapeHtml(useTrain ? "Train N = " : "Total N = ") + escapeHtml(String(Math.round(Number(xHead)))) + " " + escapeHtml(unitLbl) + "</strong>"];
                        for (var p = 0; p < params.length; p++) {
                            var item = params[p];
                            if (!item || item.seriesType === "custom") {
                                continue;
                            }
                            var d = item.data || {};
                            var yVal = Array.isArray(item.value) ? item.value[1] : item.value;
                            if (!isFiniteVal(yVal)) {
                                continue;
                            }
                            var line = escapeHtml(item.seriesName) + ": <strong>" + escapeHtml(fmtNum(yVal, 3)) + "</strong>";
                            if (d.kind === "curve" && isFiniteVal(d.lower95) && isFiniteVal(d.upper95)) {
                                line += " [95% CI " + escapeHtml(fmtNum(d.lower95, 3)) + ", " + escapeHtml(fmtNum(d.upper95, 3)) + "]";
                            } else if (d.kind === "pilot" && isFiniteVal(d.q25) && isFiniteVal(d.q75)) {
                                line += " (IQR " + escapeHtml(fmtNum(d.q25, 3)) + "&ndash;" + escapeHtml(fmtNum(d.q75, 3)) + ")";
                            }
                            lines.push(line);
                        }
                        return lines.join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: xAxisMin,
                    max: xAxisMax,
                    name: (useTrain ? "Training Set Size (" : "Total Cohort Size (") + unitLbl + ")",
                    nameLocation: "middle",
                    nameGap: 30,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    min: yAxisMin,
                    max: yAxisMax,
                    name: metric,
                    nameLocation: "middle",
                    nameGap: 48,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: series
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        buildStandaloneSvg: function() {
            if (!this._lastPrimaryOption) {
                return "";
            }
            return renderEchartsOptionToSvg(echarts, this._lastPrimaryOption, 1020, 620);
        },
        handleExportInteractiveSvg: function() {
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning("Unable to export interactive SVG right now.");
                return;
            }
            var slug = (this.chartTitle || "permutation_validation")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "_")
                .replace(/^_+|_+$/g, "");
            triggerBlobDownload(new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" }), (slug || "permutation_validation") + ".svg");
        },
        handleTogglePin: function() {
            var self = this;
            if (this.isPinned) {
                unpinFigure(this.pinSignature).then(function() {
                    self.$message.info("Removed figure from Publication Pack.");
                });
                return;
            }
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning("No rendered chart available to pin.");
                return;
            }
            pinFigure({
                signature: this.pinSignature,
                stage: "exploration_permutation",
                title: this.chartTitle,
                subtitle: this.chartSubtitle,
                svgText: svgXml,
                caption: this.chartTitle + (this.chartSubtitle ? " - " + this.chartSubtitle : "")
            })
                .then(function() {
                    self.$message.success("Pinned interactive validation figure to Publication Pack.");
                })
                .catch(function(err) {
                    self.$message.warning((err && err.message) || "Could not pin figure.");
                });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.perm-interactive-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-sizing: border-box;
    max-width: 100%;
    min-width: 0;
}

.interactive-stage-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 10px;
    margin-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.stage-title-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.stage-live-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #2563eb;
    flex-shrink: 0;
}

.stage-title-text {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
}

.stage-subtitle-text {
    font-size: 12px;
    color: #64748b;
}

.stage-layer-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
}

.perm-mini-select {
    width: 150px;
    max-width: 100%;
}

.echarts-canvas {
    width: 100%;
    min-height: 390px;
}

@media (max-width: 768px) {
    .echarts-canvas {
        min-height: 330px;
    }
}
</style>
