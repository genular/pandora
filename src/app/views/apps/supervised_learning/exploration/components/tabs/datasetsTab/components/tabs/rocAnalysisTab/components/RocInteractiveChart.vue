<template>
    <div class="roc-interactive-card">
        <div class="roc-ic-header">
            <div class="roc-ic-titles">
                <div class="roc-ic-title">{{ chartTitle }}</div>
                <div class="roc-ic-sub">{{ chartSubtitle }}</div>
            </div>
            <div class="roc-ic-actions">
                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.export_svg_tooltip')" :wrap-focusable="true" placement="top">
                    <el-button
                        size="mini"
                        plain
                        round
                        icon="el-icon-download"
                        :disabled="!hasChartData"
                        @click="exportSvg"
                    >
                        SVG
                    </el-button>
                </help-tooltip>
                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pin_tooltip')" :wrap-focusable="true" placement="top">
                    <el-button
                        size="mini"
                        :type="isPinned ? 'success' : 'default'"
                        plain
                        round
                        :icon="isPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                        :disabled="!hasChartData"
                        @click="pinChart"
                    >
                        {{ isPinned ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pin_button") }}
                    </el-button>
                </help-tooltip>
            </div>
        </div>

        <div v-if="hasChartData" key="roc-ic-stage" class="roc-ic-canvas-wrap">
            <div ref="canvas" class="roc-ic-canvas"></div>
        </div>
        <div v-else key="roc-ic-empty" class="roc-ic-empty">
            <i class="el-icon-data-line" aria-hidden="true"></i>
            <span>{{ emptyMessage }}</span>
        </div>
    </div>
</template>

<script>
import echarts from "@/utils/echartsCore";
import { downloadBase64Svg } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

var MODEL_PALETTE = [
    "#2563eb",
    "#059669",
    "#d97706",
    "#7c3aed",
    "#dc2626",
    "#0891b2",
    "#db2777",
    "#475569"
];

function escapeHtml(str) {
    return String(str === null || str === undefined ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function toUtf8Base64(svgText) {
    try {
        return window.btoa(unescape(encodeURIComponent(svgText)));
    } catch (e) {
        return "";
    }
}

export default {
    name: "RocInteractiveChart",
    props: {
        mode: {
            type: String,
            default: "classification"
        },
        subView: {
            type: String,
            default: "roc"
        },
        partition: {
            type: String,
            default: "testing"
        },
        structured: {
            type: Object,
            default: function() {
                return null;
            }
        },
        prCurvesRaw: {
            type: Object,
            default: function() {
                return null;
            }
        },
        thresholdRaw: {
            type: Object,
            default: function() {
                return null;
            }
        },
        delongRaw: {
            type: Object,
            default: function() {
                return null;
            }
        },
        activeModel: {
            type: String,
            default: ""
        },
        overlayModels: {
            type: Boolean,
            default: false
        },
        targetClass: {
            type: String,
            default: ""
        },
        cutoffThreshold: {
            type: Number,
            default: 0.5
        },
        queueId: {
            type: Number,
            default: 0
        },
        resampleId: {
            type: Number,
            default: 0
        }
    },
    data: function() {
        return {
            packTick: 0
        };
    },
    computed: {
        partLabel: function() {
            return this.partition === "training"
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.training_cv")
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.testing_holdout");
        },
        effectiveClass: function() {
            if (this.targetClass) {
                return this.targetClass;
            }
            if (this.structured && this.structured.primaryClass) {
                return String(this.structured.primaryClass);
            }
            return "";
        },
        orderedModelIds: function() {
            if (this.structured && Array.isArray(this.structured.rankedModels) && this.structured.rankedModels.length > 0) {
                return this.structured.rankedModels.map(function(m) {
                    return String(m.id);
                });
            }
            var parts = this.structured && this.structured.partitions ? this.structured.partitions[this.partition] : null;
            if (parts && typeof parts === "object") {
                return Object.keys(parts);
            }
            return this.activeModel ? [this.activeModel] : [];
        },
        visibleModels: function() {
            if (this.overlayModels && this.orderedModelIds.length > 1) {
                return this.orderedModelIds.slice();
            }
            if (this.activeModel) {
                return [this.activeModel];
            }
            return this.orderedModelIds.length > 0 ? [this.orderedModelIds[0]] : [];
        },
        figureId: function() {
            return [
                "roc_ic",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.mode,
                this.subView,
                this.partition,
                this.overlayModels ? "overlay" : this.activeModel,
                this.effectiveClass
            ].join("_");
        },
        isPinned: function() {
            void this.packTick;
            return isFigurePinned(this.figureId);
        },
        chartTitle: function() {
            var modelFallback = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.model_fallback");
            var scopeLbl = this.overlayModels && this.visibleModels.length > 1
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.multi_model_scope", { count: this.visibleModels.length })
                : (this.activeModel || modelFallback);
            var singleModel = this.activeModel || modelFallback;
            if (this.mode === "regression") {
                if (this.subView === "residuals_pred") {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_residuals_pred", { partition: this.partLabel, scope: scopeLbl });
                }
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_obs_pred", { partition: this.partLabel, scope: scopeLbl });
            }
            if (this.mode === "survival") {
                if (this.subView === "hr_forest") {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_hr_forest", { model: singleModel });
                }
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_km_curve", { partition: this.partLabel, model: singleModel });
            }
            if (this.subView === "pr") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_pr", { partition: this.partLabel, scope: scopeLbl });
            }
            if (this.subView === "calibration") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_calibration", { partition: this.partLabel, scope: scopeLbl });
            }
            if (this.subView === "dca") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_dca", { partition: this.partLabel, scope: scopeLbl });
            }
            if (this.subView === "cutoff") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_cutoff", { partition: this.partLabel, model: singleModel });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.title_roc", { partition: this.partLabel, scope: scopeLbl });
        },
        chartSubtitle: function() {
            if (this.mode === "regression") {
                return this.partition === "testing"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_reg_testing")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_reg_training");
            }
            if (this.mode === "survival") {
                if (this.subView === "hr_forest") {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_surv_hr");
                }
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_surv_km");
            }
            var clsTxt = this.effectiveClass
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.positive_class_prefix", { className: this.effectiveClass })
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.publication.one_vs_all");
            if (this.subView === "pr") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_pr", { classText: clsTxt });
            }
            if (this.subView === "calibration") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_calibration", { classText: clsTxt });
            }
            if (this.subView === "dca") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_dca", { classText: clsTxt });
            }
            if (this.subView === "cutoff") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_cutoff", { classText: clsTxt, threshold: Number(this.cutoffThreshold).toFixed(2) });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.sub_roc", { classText: clsTxt, threshold: Number(this.cutoffThreshold).toFixed(2) });
        },
        emptyMessage: function() {
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.empty_message");
        },
        builtSpec: function() {
            if (!this.structured) {
                return null;
            }
            if (this.mode === "regression") {
                return this.buildRegressionSpec();
            }
            if (this.mode === "survival") {
                return this.buildSurvivalSpec();
            }
            if (this.subView === "pr") {
                return this.buildPrSpec();
            }
            if (this.subView === "calibration") {
                return this.buildCalibrationSpec();
            }
            if (this.subView === "dca") {
                return this.buildDcaSpec();
            }
            if (this.subView === "cutoff") {
                return this.buildCutoffSpec();
            }
            return this.buildRocSpec();
        },
        hasChartData: function() {
            return Boolean(this.builtSpec && this.builtSpec.option);
        },
        renderSig: function() {
            return [
                this.mode,
                this.subView,
                this.partition,
                this.activeModel,
                this.overlayModels ? "1" : "0",
                this.effectiveClass,
                Number(this.cutoffThreshold || 0.5).toFixed(2),
                this.orderedModelIds.join(",")
            ].join("|");
        }
    },
    watch: {
        renderSig: function() {
            this.scheduleRender();
        },
        structured: function() {
            this.scheduleRender();
        },
        "$i18n.locale": function() {
            this.scheduleRender();
        }
    },
    mounted: function() {
        var self = this;
        initFigurePack();
        this._unsub = subscribeFigurePack(function() {
            self.packTick += 1;
        });
        this._onResize = function() {
            if (self._chart) {
                try {
                    self._chart.resize();
                } catch (e) {
                    // ignore resize race
                }
            }
        };
        window.addEventListener("resize", this._onResize);
        if (typeof ResizeObserver !== "undefined" && this.$el) {
            this._ro = new ResizeObserver(this._onResize);
            this._ro.observe(this.$el);
        }
        this.scheduleRender();
    },
    beforeDestroy: function() {
        if (this._unsub) {
            this._unsub();
            this._unsub = null;
        }
        if (this._onResize) {
            window.removeEventListener("resize", this._onResize);
        }
        if (this._ro) {
            this._ro.disconnect();
            this._ro = null;
        }
        this.disposeChart();
    },
    methods: {
        disposeChart: function() {
            if (this._chart) {
                try {
                    this._chart.dispose();
                } catch (e) {
                    // ignore dispose race
                }
                this._chart = null;
            }
        },
        scheduleRender: function() {
            var self = this;
            this.$nextTick(function() {
                self.renderChart();
            });
        },
        renderChart: function() {
            var spec = this.builtSpec;
            var el = this.$refs.canvas;
            if (!el || !spec || !spec.option) {
                this.disposeChart();
                return;
            }
            if (!this._chart) {
                this._chart = echarts.init(el);
            }
            var self = this;
            this._chart.off("click");
            this._chart.setOption(spec.option, true);
            this._chart.on("click", function(params) {
                self.handleChartClick(params);
            });
        },
        handleChartClick: function(params) {
            if (!params) {
                return;
            }
            if (this.mode === "regression" && this.partition === "testing") {
                var d = params.data;
                if (d && d.sampleId) {
                    this.$emit("explain-sample", {
                        sampleId: String(d.sampleId),
                        model: String(d.model || this.activeModel || "")
                    });
                }
                return;
            }
            if (this.mode === "survival" && this.subView === "hr_forest") {
                var feat = params.name || (params.data && params.data.feature);
                if (feat) {
                    this.$emit("explain-feature", String(feat));
                }
                return;
            }
            if (this.mode === "classification") {
                if (this.subView === "cutoff" || this.subView === "dca") {
                    var xv = Array.isArray(params.value) ? Number(params.value[0]) : Number(params.name);
                    if (isFinite(xv) && xv >= 0.01 && xv <= 0.99) {
                        this.$emit("select-threshold", Number(xv.toFixed(2)));
                    }
                } else if (this.subView === "roc" || this.subView === "pr") {
                    var thr = params.data && typeof params.data.threshold === "number" ? params.data.threshold : NaN;
                    if (isFinite(thr) && thr >= 0.01 && thr <= 0.99) {
                        this.$emit("select-threshold", Number(thr.toFixed(2)));
                    }
                }
            }
        },
        findActiveOperatingPoint: function(modelKey, clsName) {
            if (!this.thresholdRaw || !this.thresholdRaw[this.partition]) {
                return null;
            }
            var byM = this.thresholdRaw[this.partition][modelKey];
            var cfg = byM && clsName ? byM[clsName] : null;
            if (!cfg || !Array.isArray(cfg.grid) || cfg.grid.length === 0) {
                return null;
            }
            var target = Number(this.cutoffThreshold || 0.5);
            var best = cfg.grid[0];
            var bestDiff = Math.abs(Number(best.threshold) - target);
            for (var i = 1; i < cfg.grid.length; i++) {
                var d = Math.abs(Number(cfg.grid[i].threshold) - target);
                if (d < bestDiff) {
                    bestDiff = d;
                    best = cfg.grid[i];
                }
            }
            return best;
        },
        buildRocSpec: function() {
            var self = this;
            var parts = this.structured && this.structured.partitions ? this.structured.partitions[this.partition] : null;
            if (!parts) {
                return null;
            }
            var chanceSeriesName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_chance_series");
            var series = [
                {
                    name: chanceSeriesName,
                    type: "line",
                    symbol: "none",
                    silent: true,
                    lineStyle: { type: "dashed", color: "#94a3b8", width: 1.4 },
                    data: [[0, 0], [1, 1]]
                }
            ];
            var hasCurves = false;
            var cls = this.effectiveClass;
            var useOverlay = this.overlayModels && this.visibleModels.length > 1;

            if (useOverlay) {
                for (var mIdx = 0; mIdx < this.visibleModels.length; mIdx++) {
                    var mk = this.visibleModels[mIdx];
                    var mObj = parts[mk];
                    var rcMap = mObj && mObj.rocCurves ? mObj.rocCurves : null;
                    if (!rcMap) continue;
                    var curveEntry = (cls && rcMap[cls]) ? rcMap[cls] : rcMap[Object.keys(rcMap)[0]];
                    if (!curveEntry || !Array.isArray(curveEntry.points) || curveEntry.points.length === 0) continue;

                    var ciInfo = this.delongRaw && this.delongRaw[this.partition] && this.delongRaw[this.partition][mk]
                        ? this.delongRaw[this.partition][mk][curveEntry.label || cls]
                        : null;
                    var aucNum = ciInfo && typeof ciInfo.auc === "number" ? ciInfo.auc : curveEntry.auc;
                    var sLabel = typeof aucNum === "number" && isFinite(aucNum)
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.series_with_auc", { name: mk, auc: aucNum.toFixed(3) })
                        : mk;
                    var col = MODEL_PALETTE[mIdx % MODEL_PALETTE.length];

                    var pts = curveEntry.points.map(function(pt) {
                        return {
                            value: [Number(pt.fpr), Number(pt.tpr)],
                            threshold: pt.threshold
                        };
                    });
                    var op = this.findActiveOperatingPoint(mk, curveEntry.label || cls);
                    var markPts = [];
                    if (op && isFinite(Number(op.specificity)) && isFinite(Number(op.sensitivity))) {
                        markPts.push({
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.thr_marker", { value: Number(op.threshold).toFixed(2) }),
                            coord: [Number((1 - Number(op.specificity)).toFixed(4)), Number(Number(op.sensitivity).toFixed(4))],
                            itemStyle: { color: col, borderColor: "#ffffff", borderWidth: 2 },
                            symbolSize: 10
                        });
                    }
                    series.push({
                        name: sLabel,
                        type: "line",
                        showSymbol: false,
                        symbolSize: 6,
                        lineStyle: { width: 2.5, color: col },
                        itemStyle: { color: col },
                        data: pts,
                        markPoint: markPts.length > 0 ? { symbol: "circle", label: { show: false }, data: markPts } : undefined
                    });
                    hasCurves = true;
                }
            } else {
                var singleM = this.visibleModels[0];
                var singleObj = singleM ? parts[singleM] : null;
                var singleMap = singleObj && singleObj.rocCurves ? singleObj.rocCurves : null;
                if (singleMap) {
                    var cKeys = Object.keys(singleMap);
                    // On binary outcomes where Class A and Class B are mirror complements (same AUC), show primary class first cleanly
                    if (this.structured.isBinary && cls && singleMap[cls]) {
                        cKeys = [cls];
                    }
                    for (var cIdx = 0; cIdx < cKeys.length; cIdx++) {
                        var ck = cKeys[cIdx];
                        var ce = singleMap[ck];
                        if (!ce || !Array.isArray(ce.points) || ce.points.length === 0) continue;
                        var ciS = this.delongRaw && this.delongRaw[this.partition] && this.delongRaw[this.partition][singleM]
                            ? this.delongRaw[this.partition][singleM][ck]
                            : null;
                        var aucS = ciS && typeof ciS.auc === "number" ? ciS.auc : ce.auc;
                        var ciTxt = ciS && typeof ciS.lower95 === "number" && typeof ciS.upper95 === "number"
                            ? " [" + ciS.lower95.toFixed(3) + "-" + ciS.upper95.toFixed(3) + "]"
                            : "";
                        var cCol = MODEL_PALETTE[cIdx % MODEL_PALETTE.length];
                        var cPts = ce.points.map(function(pt) {
                            return {
                                value: [Number(pt.fpr), Number(pt.tpr)],
                                threshold: pt.threshold
                            };
                        });
                        var opS = this.findActiveOperatingPoint(singleM, ck);
                        var mPts = [];
                        if (opS && isFinite(Number(opS.specificity)) && isFinite(Number(opS.sensitivity))) {
                            mPts.push({
                                name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.thr_marker", { value: Number(opS.threshold).toFixed(2) }),
                                coord: [Number((1 - Number(opS.specificity)).toFixed(4)), Number(Number(opS.sensitivity).toFixed(4))],
                                itemStyle: { color: cCol, borderColor: "#ffffff", borderWidth: 2 },
                                symbolSize: 11
                            });
                        }
                        series.push({
                            name: typeof aucS === "number" && isFinite(aucS)
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.series_with_auc_ci", { name: ck, auc: aucS.toFixed(3), ci: ciTxt })
                                : ck,
                            type: "line",
                            showSymbol: false,
                            symbolSize: 6,
                            areaStyle: cKeys.length === 1 ? { color: cCol, opacity: 0.08 } : undefined,
                            lineStyle: { width: 2.6, color: cCol },
                            itemStyle: { color: cCol },
                            data: cPts,
                            markPoint: mPts.length > 0 ? { symbol: "circle", label: { show: false }, data: mPts } : undefined
                        });
                        hasCurves = true;
                    }
                }
            }

            if (!hasCurves) {
                return null;
            }
            return {
                option: {
                    animationDuration: 240,
                    grid: { top: 24, right: 24, bottom: 68, left: 56 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "axis",
                        axisPointer: { type: "cross" },
                        formatter: function(items) {
                            if (!Array.isArray(items) || items.length === 0) return "";
                            var fprV = items[0].value && items[0].value.length >= 2 ? Number(items[0].value[0]) : 0;
                            var hdr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_tooltip_header", { fpr: fprV.toFixed(3), spec: (1 - fprV).toFixed(3) });
                            var html = "<div style='font-weight:700;margin-bottom:4px;'>" + escapeHtml(hdr) + "</div>";
                            for (var k = 0; k < items.length; k++) {
                                var it = items[k];
                                if (it.seriesName === chanceSeriesName) continue;
                                var tprV = it.value && it.value.length >= 2 ? Number(it.value[1]) : 0;
                                var thrV = it.data && typeof it.data.threshold === "number" && isFinite(it.data.threshold)
                                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_tooltip_thr", { value: it.data.threshold.toFixed(2) })
                                    : "";
                                var tprTxt = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_tooltip_tpr", { value: tprV.toFixed(3) });
                                html += "<div>" + escapeHtml(it.seriesName) + ": <b>" + escapeHtml(tprTxt) + "</b>" + escapeHtml(thrV) + "</div>";
                            }
                            return html;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.roc_y_axis"),
                        nameLocation: "middle",
                        nameGap: 40,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: series
                }
            };
        },
        buildPrSpec: function() {
            var self = this;
            var prSec = this.prCurvesRaw ? this.prCurvesRaw[this.partition] : null;
            if (!prSec || typeof prSec !== "object") {
                return null;
            }
            var series = [];
            var prevVal = null;
            var cls = this.effectiveClass;
            var useOverlay = this.overlayModels && this.visibleModels.length > 1;

            if (useOverlay) {
                for (var mIdx = 0; mIdx < this.visibleModels.length; mIdx++) {
                    var mk = this.visibleModels[mIdx];
                    var byCls = prSec[mk];
                    if (!byCls) continue;
                    var prObj = (cls && byCls[cls]) ? byCls[cls] : byCls[Object.keys(byCls)[0]];
                    if (!prObj || !Array.isArray(prObj.points) || prObj.points.length === 0) continue;
                    if (prevVal === null && typeof prObj.prevalenceBaseline === "number") {
                        prevVal = prObj.prevalenceBaseline;
                    }
                    var col = MODEL_PALETTE[mIdx % MODEL_PALETTE.length];
                    var pts = prObj.points.map(function(pt) {
                        return { value: [Number(pt.recall), Number(pt.precision)], threshold: pt.threshold };
                    });
                    series.push({
                        name: typeof prObj.prAucIntegral === "number"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.series_with_pr_auc", { name: mk, auc: prObj.prAucIntegral.toFixed(3) })
                            : mk,
                        type: "line",
                        showSymbol: false,
                        lineStyle: { width: 2.5, color: col },
                        itemStyle: { color: col },
                        data: pts
                    });
                }
            } else {
                var singleM = this.visibleModels[0];
                var sClsMap = singleM ? prSec[singleM] : null;
                if (sClsMap) {
                    var keys = Object.keys(sClsMap);
                    if (this.structured && this.structured.isBinary && cls && sClsMap[cls]) {
                        keys = [cls];
                    }
                    for (var cIdx = 0; cIdx < keys.length; cIdx++) {
                        var ck = keys[cIdx];
                        var po = sClsMap[ck];
                        if (!po || !Array.isArray(po.points) || po.points.length === 0) continue;
                        if (prevVal === null && typeof po.prevalenceBaseline === "number") {
                            prevVal = po.prevalenceBaseline;
                        }
                        var cCol = MODEL_PALETTE[cIdx % MODEL_PALETTE.length];
                        series.push({
                            name: typeof po.prAucIntegral === "number"
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.series_with_pr_auc", { name: ck, auc: po.prAucIntegral.toFixed(3) })
                                : ck,
                            type: "line",
                            showSymbol: false,
                            areaStyle: keys.length === 1 ? { color: cCol, opacity: 0.08 } : undefined,
                            lineStyle: { width: 2.6, color: cCol },
                            itemStyle: { color: cCol },
                            data: po.points.map(function(pt) {
                                return { value: [Number(pt.recall), Number(pt.precision)], threshold: pt.threshold };
                            })
                        });
                    }
                }
            }

            if (series.length === 0) {
                return null;
            }
            if (prevVal !== null && isFinite(prevVal)) {
                series.unshift({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pr_prevalence_series", { value: prevVal.toFixed(3) }),
                    type: "line",
                    symbol: "none",
                    silent: true,
                    lineStyle: { type: "dashed", color: "#94a3b8", width: 1.4 },
                    data: [[0, prevVal], [1, prevVal]]
                });
            }
            return {
                option: {
                    animationDuration: 240,
                    grid: { top: 24, right: 24, bottom: 68, left: 56 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "axis",
                        formatter: function(items) {
                            if (!Array.isArray(items) || items.length === 0) return "";
                            var rec = items[0].value ? Number(items[0].value[0]).toFixed(3) : "-";
                            var hdr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pr_tooltip_header", { recall: rec });
                            var html = "<div style='font-weight:700;margin-bottom:4px;'>" + escapeHtml(hdr) + "</div>";
                            for (var i = 0; i < items.length; i++) {
                                var it = items[i];
                                var pv = it.value ? Number(it.value[1]).toFixed(3) : "-";
                                var ppvTxt = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pr_tooltip_ppv", { value: pv });
                                html += "<div>" + escapeHtml(it.seriesName) + ": <b>" + escapeHtml(ppvTxt) + "</b></div>";
                            }
                            return html;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pr_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pr_y_axis"),
                        nameLocation: "middle",
                        nameGap: 40,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: series
                }
            };
        },
        buildCalibrationSpec: function() {
            var self = this;
            var parts = this.structured && this.structured.partitions ? this.structured.partitions[this.partition] : null;
            if (!parts) return null;
            var cls = this.effectiveClass;
            var series = [
                {
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_perfect_series"),
                    type: "line",
                    symbol: "none",
                    silent: true,
                    lineStyle: { type: "dashed", color: "#94a3b8", width: 1.5 },
                    data: [[0, 0], [1, 1]]
                }
            ];
            var added = 0;

            for (var mIdx = 0; mIdx < this.visibleModels.length; mIdx++) {
                var mk = this.visibleModels[mIdx];
                var mObj = parts[mk];
                var calMap = mObj && mObj.calibration ? mObj.calibration : null;
                if (!calMap) continue;
                var cal = (cls && calMap[cls]) ? calMap[cls] : calMap[Object.keys(calMap)[0]];
                if (!cal || !Array.isArray(cal.bins) || cal.bins.length === 0) continue;

                var col = MODEL_PALETTE[mIdx % MODEL_PALETTE.length];
                var brierTxt = typeof cal.brierScore === "number"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_brier_val", { value: cal.brierScore.toFixed(3) })
                    : "";
                var eceTxt = typeof cal.ece === "number"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_ece_badge", { value: cal.ece.toFixed(3) })
                    : "";
                var metaBadge = [brierTxt, eceTxt].filter(Boolean).join(", ");

                var binPts = cal.bins.map(function(b) {
                    return {
                        value: [Number(b.meanPred), Number(b.obsRate)],
                        count: b.count,
                        gap: b.absGap,
                        symbolSize: Math.max(7, Math.min(20, 6 + Math.sqrt(Number(b.count || 1)) * 2.8))
                    };
                });

                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_bins_series", { name: mk, meta: metaBadge ? " (" + metaBadge + ")" : "" }),
                    type: "scatter",
                    itemStyle: { color: col, opacity: 0.9, borderColor: "#ffffff", borderWidth: 1.2 },
                    data: binPts
                });

                if (Array.isArray(cal.smoothCurve) && cal.smoothCurve.length >= 3) {
                    series.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_loess_series", { name: mk }),
                        type: "line",
                        showSymbol: false,
                        smooth: true,
                        lineStyle: { color: col, width: 2.4 },
                        itemStyle: { color: col },
                        data: cal.smoothCurve.map(function(pt) {
                            return [Number(pt.pred), Number(pt.obs)];
                        })
                    });
                } else {
                    series.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_reliability_series", { name: mk }),
                        type: "line",
                        showSymbol: false,
                        lineStyle: { color: col, width: 2.0 },
                        itemStyle: { color: col },
                        data: cal.bins.map(function(b) {
                            return [Number(b.meanPred), Number(b.obsRate)];
                        })
                    });
                }
                added += 1;
            }

            if (added === 0) return null;
            return {
                option: {
                    animationDuration: 240,
                    grid: { top: 24, right: 24, bottom: 68, left: 56 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "item",
                        formatter: function(p) {
                            if (!p || !p.value) return "";
                            var predV = Number(p.value[0]).toFixed(3);
                            var obsV = Number(p.value[1]).toFixed(3);
                            var cnt = p.data && p.data.count ? " (n = " + p.data.count + ")" : "";
                            var gapLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_tooltip_gap"));
                            var predLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_tooltip_pred"));
                            var obsLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_tooltip_obs"));
                            var gap = p.data && typeof p.data.gap === "number" ? "<br/>" + gapLbl + " <b>" + Number(p.data.gap).toFixed(3) + "</b>" : "";
                            return "<div style='font-weight:700;'>" + escapeHtml(p.seriesName) + escapeHtml(cnt) + "</div>" +
                                predLbl + " <b>" + predV + "</b><br/>" + obsLbl + " <b>" + obsV + "</b>" + gap;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cal_y_axis"),
                        nameLocation: "middle",
                        nameGap: 40,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: series
                }
            };
        },
        buildDcaSpec: function() {
            var self = this;
            var parts = this.structured && this.structured.partitions ? this.structured.partitions[this.partition] : null;
            if (!parts) return null;
            var cls = this.effectiveClass;
            var series = [];
            var addedBaseline = false;
            var minNb = -0.08;
            var maxNb = 0.05;

            for (var mIdx = 0; mIdx < this.visibleModels.length; mIdx++) {
                var mk = this.visibleModels[mIdx];
                var mObj = parts[mk];
                var dcaMap = mObj && mObj.dca ? mObj.dca : null;
                if (!dcaMap) continue;
                var dca = (cls && dcaMap[cls]) ? dcaMap[cls] : dcaMap[Object.keys(dcaMap)[0]];
                if (!dca || !Array.isArray(dca.curve) || dca.curve.length === 0) continue;

                if (!addedBaseline) {
                    addedBaseline = true;
                    series.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_treat_none"),
                        type: "line",
                        symbol: "none",
                        silent: true,
                        lineStyle: { color: "#64748b", width: 1.5, type: "dotted" },
                        data: dca.curve.map(function(pt) {
                            return [Number(pt.threshold), 0];
                        })
                    });
                    series.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_treat_all", { value: Number(dca.prevalence || 0).toFixed(2) }),
                        type: "line",
                        symbol: "none",
                        lineStyle: { color: "#94a3b8", width: 1.8, type: "dashed" },
                        itemStyle: { color: "#94a3b8" },
                        data: dca.curve.map(function(pt) {
                            return [Number(pt.threshold), Math.max(-0.15, Number(pt.nbAll))];
                        })
                    });
                }

                var col = MODEL_PALETTE[mIdx % MODEL_PALETTE.length];
                var mPts = [];
                for (var i = 0; i < dca.curve.length; i++) {
                    var c = dca.curve[i];
                    var nb = Number(c.nbModel);
                    if (nb > maxNb) maxNb = nb;
                    mPts.push({
                        value: [Number(c.threshold), Math.max(-0.15, nb)],
                        avoided100: c.interventionsAvoidedPer100,
                        advantage: c.advantage
                    });
                }

                var markArea;
                if (!this.overlayModels && typeof dca.usefulRangeMin === "number" && typeof dca.usefulRangeMax === "number" && dca.usefulRangeMax > dca.usefulRangeMin) {
                    markArea = {
                        silent: true,
                        itemStyle: { color: "rgba(16, 185, 129, 0.08)" },
                        data: [[{ xAxis: dca.usefulRangeMin }, { xAxis: dca.usefulRangeMax }]]
                    };
                }

                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_net_benefit_series", { name: mk }),
                    type: "line",
                    showSymbol: false,
                    lineStyle: { color: col, width: 2.6 },
                    itemStyle: { color: col },
                    data: mPts,
                    markArea: markArea,
                    markLine: mIdx === 0 ? {
                        symbol: "none",
                        silent: true,
                        lineStyle: { color: "#dc2626", type: "dashed", width: 1.3 },
                        label: { formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_mark_pt", { value: Number(this.cutoffThreshold).toFixed(2) }), fontSize: 10.5, color: "#dc2626" },
                        data: [{ xAxis: Number(this.cutoffThreshold || 0.5) }]
                    } : undefined
                });
            }

            if (series.length <= 2) return null;
            return {
                option: {
                    animationDuration: 240,
                    grid: { top: 26, right: 24, bottom: 68, left: 58 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "axis",
                        formatter: function(items) {
                            if (!Array.isArray(items) || items.length === 0) return "";
                            var thr = items[0].value ? Number(items[0].value[0]).toFixed(2) : "-";
                            var hdr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_tooltip_header", { value: thr });
                            var html = "<div style='font-weight:700;margin-bottom:4px;'>" + escapeHtml(hdr) + "</div>";
                            for (var k = 0; k < items.length; k++) {
                                var it = items[k];
                                var nbV = it.value ? Number(it.value[1]).toFixed(4) : "-";
                                var av = it.data && typeof it.data.avoided100 === "number" && it.data.avoided100 > 0
                                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_tooltip_avoided", { count: Number(it.data.avoided100).toFixed(1) })
                                    : "";
                                html += "<div>" + escapeHtml(it.seriesName) + ": <b>" + nbV + "</b>" + escapeHtml(av) + "</div>";
                            }
                            return html;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0.01,
                        max: 0.95,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: minNb,
                        max: Number(Math.min(1.0, maxNb * 1.18 + 0.02).toFixed(2)),
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.dca_y_axis"),
                        nameLocation: "middle",
                        nameGap: 42,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: series
                }
            };
        },
        buildCutoffSpec: function() {
            var self = this;
            var mk = this.activeModel || this.visibleModels[0];
            if (!mk || !this.thresholdRaw || !this.thresholdRaw[this.partition] || !this.thresholdRaw[this.partition][mk]) {
                return null;
            }
            var byCls = this.thresholdRaw[this.partition][mk];
            var cls = this.effectiveClass;
            var cfg = (cls && byCls[cls]) ? byCls[cls] : byCls[Object.keys(byCls)[0]];
            if (!cfg || !Array.isArray(cfg.grid) || cfg.grid.length === 0) {
                return null;
            }

            var sensPts = [];
            var specPts = [];
            var ppvPts = [];
            var f1Pts = [];
            var jPts = [];

            for (var i = 0; i < cfg.grid.length; i++) {
                var g = cfg.grid[i];
                var t = Number(g.threshold);
                if (typeof g.sensitivity === "number" && isFinite(g.sensitivity)) sensPts.push([t, Number(g.sensitivity.toFixed(4))]);
                if (typeof g.specificity === "number" && isFinite(g.specificity)) specPts.push([t, Number(g.specificity.toFixed(4))]);
                if (typeof g.ppv === "number" && isFinite(g.ppv)) ppvPts.push([t, Number(g.ppv.toFixed(4))]);
                if (typeof g.f1 === "number" && isFinite(g.f1)) f1Pts.push([t, Number(g.f1.toFixed(4))]);
                if (typeof g.youdenJ === "number" && isFinite(g.youdenJ)) jPts.push([t, Number(Math.max(0, g.youdenJ).toFixed(4))]);
            }

            var activeThr = Number(this.cutoffThreshold || 0.5);
            return {
                option: {
                    animationDuration: 200,
                    grid: { top: 26, right: 24, bottom: 68, left: 56 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "axis",
                        formatter: function(items) {
                            if (!Array.isArray(items) || items.length === 0) return "";
                            var tVal = items[0].value ? Number(items[0].value[0]).toFixed(2) : "-";
                            var hdr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_tooltip_header", { value: tVal });
                            var html = "<div style='font-weight:700;margin-bottom:4px;'>" + escapeHtml(hdr) + "</div>";
                            for (var k = 0; k < items.length; k++) {
                                html += "<div>" + escapeHtml(items[k].seriesName) + ": <b>" + Number(items[k].value[1]).toFixed(3) + "</b></div>";
                            }
                            return html;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: 1.02,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_y_axis"),
                        nameLocation: "middle",
                        nameGap: 40,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: [
                        {
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_series_sens"),
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#2563eb", width: 2.5 },
                            itemStyle: { color: "#2563eb" },
                            data: sensPts,
                            markLine: {
                                symbol: "none",
                                silent: true,
                                lineStyle: { color: "#dc2626", width: 1.8, type: "dashed" },
                                label: { formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_active_mark", { value: activeThr.toFixed(2) }), color: "#dc2626", fontWeight: 700, fontSize: 11 },
                                data: [{ xAxis: activeThr }]
                            }
                        },
                        {
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_series_spec"),
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#059669", width: 2.5 },
                            itemStyle: { color: "#059669" },
                            data: specPts
                        },
                        {
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_series_ppv"),
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#d97706", width: 2.0 },
                            itemStyle: { color: "#d97706" },
                            data: ppvPts
                        },
                        {
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.cutoff_series_f1"),
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#7c3aed", width: 2.3 },
                            itemStyle: { color: "#7c3aed" },
                            data: f1Pts
                        },
                        {
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_youden_j"),
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#64748b", width: 1.7, type: "dotted" },
                            itemStyle: { color: "#64748b" },
                            data: jPts
                        }
                    ]
                }
            };
        },
        buildRegressionSpec: function() {
            var self = this;
            var parts = this.structured && this.structured.partitions ? this.structured.partitions[this.partition] : null;
            if (!parts) return null;
            var isResid = this.subView === "residuals_pred";
            var series = [];
            var minX = Infinity;
            var maxX = -Infinity;
            var minY = Infinity;
            var maxY = -Infinity;

            for (var mIdx = 0; mIdx < this.visibleModels.length; mIdx++) {
                var mk = this.visibleModels[mIdx];
                var mObj = parts[mk];
                if (!mObj || !Array.isArray(mObj.points) || mObj.points.length === 0) continue;
                var col = MODEL_PALETTE[mIdx % MODEL_PALETTE.length];
                var pts = [];
                for (var i = 0; i < mObj.points.length; i++) {
                    var p = mObj.points[i];
                    var xv = Number(p.predicted);
                    var yv = isResid ? Number(p.residual) : Number(p.observed);
                    if (!isFinite(xv) || !isFinite(yv)) continue;
                    if (xv < minX) minX = xv;
                    if (xv > maxX) maxX = xv;
                    if (yv < minY) minY = yv;
                    if (yv > maxY) maxY = yv;
                    pts.push({
                        value: [xv, yv],
                        sampleId: p.sampleId,
                        model: mk,
                        observed: p.observed,
                        predicted: p.predicted,
                        residual: p.residual,
                        stdResidual: p.stdResidual,
                        isOutlier: Boolean(p.isOutlier),
                        symbolSize: p.isOutlier ? 10 : 7,
                        itemStyle: p.isOutlier ? { color: "#dc2626", borderColor: "#ffffff", borderWidth: 1.5 } : { color: col, opacity: 0.82 }
                    });
                }
                if (pts.length > 0) {
                    series.push({
                        name: mObj.metrics && typeof mObj.metrics.RMSE === "number"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_series_rmse", { name: mk, rmse: mObj.metrics.RMSE.toFixed(3) })
                            : mk,
                        type: "scatter",
                        itemStyle: { color: col },
                        data: pts
                    });
                }
            }

            if (series.length === 0 || !isFinite(minX)) return null;
            if (isResid) {
                series.unshift({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_zero_residual"),
                    type: "line",
                    symbol: "none",
                    silent: true,
                    lineStyle: { color: "#475569", type: "dashed", width: 1.5 },
                    data: [[minX, 0], [maxX, 0]]
                });
            } else {
                var lo = Math.min(minX, minY);
                var hi = Math.max(maxX, maxY);
                series.unshift({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_identity"),
                    type: "line",
                    symbol: "none",
                    silent: true,
                    lineStyle: { color: "#64748b", type: "dashed", width: 1.5 },
                    data: [[lo, lo], [hi, hi]]
                });
            }

            var isTe = this.partition === "testing";
            return {
                option: {
                    animationDuration: 220,
                    grid: { top: 24, right: 24, bottom: 58, left: 60 },
                    legend: { bottom: 4, type: "scroll", textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "item",
                        formatter: function(p) {
                            if (!p || !p.data || !p.data.sampleId) return "";
                            var d = p.data;
                            var clickHint = isTe
                                ? "<div style='margin-top:4px;color:#2563eb;font-weight:600;'>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_tooltip_click_hint")) + "</div>"
                                : "";
                            var obsLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_tooltip_observed"));
                            var predLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_tooltip_predicted"));
                            var residLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_tooltip_residual"));
                            var sdTxt = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.sd_value", { value: Number(d.stdResidual).toFixed(2) }));
                            return "<div style='font-weight:700;'>" + escapeHtml(d.sampleId) + " (" + escapeHtml(d.model) + ")</div>" +
                                obsLbl + " <b>" + Number(d.observed).toFixed(3) + "</b> · " + predLbl + " <b>" + Number(d.predicted).toFixed(3) + "</b><br/>" +
                                residLbl + " <b>" + Number(d.residual).toFixed(3) + "</b> (" + sdTxt + ")" +
                                clickHint;
                        }
                    },
                    xAxis: {
                        type: "value",
                        scale: true,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        scale: true,
                        name: isResid
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_y_axis_resid")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.reg_y_axis_obs"),
                        nameLocation: "middle",
                        nameGap: 44,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: series
                }
            };
        },
        buildSurvivalSpec: function() {
            var self = this;
            var models = this.structured && this.structured.models ? this.structured.models : null;
            var mk = this.activeModel || this.visibleModels[0];
            var mObj = models && mk ? models[mk] : null;
            if (!mObj) return null;

            if (this.subView === "hr_forest") {
                var hrRows = Array.isArray(mObj.hrForest) ? mObj.hrForest.slice().reverse() : [];
                if (hrRows.length === 0) return null;
                var cats = hrRows.map(function(r) {
                    return String(r.feature);
                });
                var pts = hrRows.map(function(r) {
                    var hr = Number(r.hr);
                    var isRisk = hr >= 1.0;
                    return {
                        value: hr,
                        feature: r.feature,
                        beta: r.beta,
                        hrLow: r.hrLow,
                        hrHigh: r.hrHigh,
                        itemStyle: { color: isRisk ? "#dc2626" : "#0f766e" }
                    };
                });
                return {
                    option: {
                        animationDuration: 220,
                        grid: { top: 20, right: 32, bottom: 48, left: 130 },
                        tooltip: {
                            trigger: "item",
                            formatter: function(p) {
                                if (!p || !p.data) return "";
                                var d = p.data;
                                var ci = typeof d.hrLow === "number" && typeof d.hrHigh === "number"
                                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_hr_ci", { low: d.hrLow.toFixed(2), high: d.hrHigh.toFixed(2) })
                                    : "";
                                var hrLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_tooltip_hr"));
                                var betaLbl = escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_tooltip_beta"));
                                return "<div style='font-weight:700;'>" + escapeHtml(d.feature) + "</div>" +
                                    hrLbl + " <b>" + Number(d.value).toFixed(2) + "</b>" + escapeHtml(ci) +
                                    "<br/>" + betaLbl + " " + Number(d.beta).toFixed(3);
                            }
                        },
                        xAxis: {
                            type: "log",
                            logBase: 10,
                            name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_hr_x_axis"),
                            nameLocation: "middle",
                            nameGap: 28,
                            axisLabel: { color: "#475569", fontSize: 11 },
                            splitLine: { lineStyle: { color: "#f1f5f9" }}
                        },
                        yAxis: {
                            type: "category",
                            data: cats,
                            axisLabel: { color: "#0f172a", fontSize: 11, width: 115, overflow: "truncate" }
                        },
                        series: [
                            {
                                name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_hr_series"),
                                type: "scatter",
                                symbolSize: 10,
                                data: pts,
                                markLine: {
                                    symbol: "none",
                                    silent: true,
                                    lineStyle: { color: "#64748b", type: "dashed", width: 1.5 },
                                    data: [{ xAxis: 1 }]
                                }
                            }
                        ]
                    }
                };
            }

            var kmObj = this.partition === "training" ? mObj.trainingKm : mObj.testingKm;
            if (!kmObj || !kmObj.strata) return null;
            var strataKeys = Object.keys(kmObj.strata);
            if (strataKeys.length === 0) return null;

            var kmColors = { Low: "#0f766e", High: "#dc2626" };
            var kmSeries = [];
            for (var sIdx = 0; sIdx < strataKeys.length; sIdx++) {
                var sk = strataKeys[sIdx];
                var st = kmObj.strata[sk];
                if (!st || !Array.isArray(st.points) || st.points.length === 0) continue;
                var sCol = kmColors[sk] || MODEL_PALETTE[sIdx % MODEL_PALETTE.length];
                kmSeries.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_km_risk_series", { stratum: sk, n: st.nInitial || "-" }),
                    type: "line",
                    step: "end",
                    showSymbol: false,
                    lineStyle: { color: sCol, width: 2.6 },
                    itemStyle: { color: sCol },
                    data: st.points.map(function(pt) {
                        return {
                            value: [Number(pt.time), Number(pt.surv)],
                            lower: pt.lower,
                            upper: pt.upper,
                            nRisk: pt.nRisk,
                            nCensor: pt.nCensor
                        };
                    })
                });
            }
            if (kmSeries.length === 0) return null;
            return {
                option: {
                    animationDuration: 220,
                    grid: { top: 24, right: 24, bottom: 68, left: 56 },
                    legend: { bottom: 4, textStyle: { fontSize: 11.5, color: "#334155" }},
                    tooltip: {
                        trigger: "axis",
                        formatter: function(items) {
                            if (!Array.isArray(items) || items.length === 0) return "";
                            var t = items[0].value ? Number(items[0].value[0]).toFixed(2) : "-";
                            var hdr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_km_tooltip_time", { time: t });
                            var html = "<div style='font-weight:700;margin-bottom:4px;'>" + escapeHtml(hdr) + "</div>";
                            for (var k = 0; k < items.length; k++) {
                                var it = items[k];
                                var sv = it.value ? Number(it.value[1]).toFixed(3) : "-";
                                var nr = it.data && it.data.nRisk != null
                                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_km_tooltip_at_risk", { count: it.data.nRisk })
                                    : "";
                                html += "<div>" + escapeHtml(it.seriesName) + ": <b>S(t) = " + sv + "</b>" + escapeHtml(nr) + "</div>";
                            }
                            return html;
                        }
                    },
                    xAxis: {
                        type: "value",
                        min: 0,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_km_x_axis"),
                        nameLocation: "middle",
                        nameGap: 28,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: 1.02,
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.surv_km_y_axis"),
                        nameLocation: "middle",
                        nameGap: 40,
                        axisLabel: { color: "#475569", fontSize: 11 },
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    series: kmSeries
                }
            };
        },
        extractSvgBase64: function() {
            var spec = this.builtSpec;
            if (!spec || !spec.option) return "";
            var rawSvg = renderEchartsOptionToSvg(echarts, spec.option, 960, 520);
            if (!rawSvg) return "";
            return toUtf8Base64(rawSvg);
        },
        exportSvg: function() {
            var b64 = this.extractSvgBase64();
            if (!b64) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.svg_not_ready"));
                return;
            }
            downloadBase64Svg(b64, "pandora_eval_" + this.mode + "_" + this.subView + "_" + this.partition + ".svg");
        },
        pinChart: function() {
            var spec = this.builtSpec;
            if (!spec || !spec.option) return;
            var rawSvg = renderEchartsOptionToSvg(echarts, spec.option, 960, 520);
            if (!rawSvg) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pin_not_ready"));
                return;
            }
            var self = this;
            togglePinFigure({
                signature: this.figureId,
                title: this.chartTitle,
                subtitle: this.chartSubtitle,
                svgText: rawSvg,
                stage: "exploration",
                sourceTab: "rocAnalysisTab",
                queueId: this.queueId || null,
                resampleId: this.resampleId || null
            }).then(function(res) {
                if (res && res.pinned) {
                    self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.chart.pin_success"));
                }
            });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.roc-interactive-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.roc-ic-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 12px;
    margin-bottom: 8px;
}

.roc-ic-titles {
    min-width: 0;
    flex: 1 1 240px;
}

.roc-ic-title {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.3;
}

.roc-ic-sub {
    margin-top: 2px;
    font-size: 11.5px;
    color: #64748b;
    line-height: 1.35;
}

.roc-ic-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
}

.roc-ic-canvas-wrap {
    width: 100%;
}

.roc-ic-canvas {
    width: 100%;
    height: 390px;
}

.roc-ic-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 240px;
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    color: #64748b;
    font-size: 12.5px;
}
</style>
