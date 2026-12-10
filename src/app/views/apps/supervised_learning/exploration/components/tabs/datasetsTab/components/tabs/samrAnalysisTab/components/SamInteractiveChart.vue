<template>
    <div class="sam-interactive-card">
        <div class="interactive-stage-header">
            <div class="stage-title-wrap">
                <span class="stage-live-dot" aria-hidden="true"></span>
                <span class="stage-title-text">{{ chartTitle }}</span>
                <span v-if="chartSubtitle" class="stage-subtitle-text">{{ chartSubtitle }}</span>
            </div>

            <div class="stage-layer-controls">
                <el-checkbox
                    v-if="activeView !== 'tradeoff'"
                    v-model="showTopLabels"
                    size="mini"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.top_labels") }}
                </el-checkbox>
                <el-checkbox
                    v-if="activeView === 'qq' || activeView === 'split'"
                    v-model="showCutoffLines"
                    size="mini"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.cutoffs") }}
                </el-checkbox>

                <help-tooltip
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.export_svg_tooltip')"
                    :wrap-focusable="true"
                >
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-download"
                        :disabled="!hasChartData"
                        @click="handleExportInteractiveSvg"
                    >
                        SVG
                    </el-button>
                </help-tooltip>

                <help-tooltip
                    :content="isPinned ? $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.unpin_tooltip') : $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.pin_tooltip')"
                    :wrap-focusable="true"
                >
                    <el-button
                        size="mini"
                        plain
                        :type="isPinned ? 'success' : ''"
                        :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                        :disabled="!hasChartData"
                        @click="handleTogglePin"
                    >
                        {{ isPinned ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.pin_button") }}
                    </el-button>
                </help-tooltip>
            </div>
        </div>

        <div v-if="activeView === 'split'" key="sam-stage-split" class="sam-dual-grid">
            <div class="sam-panel-box">
                <div class="mini-panel-caption">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.caption_qq_split") }}</span>
                </div>
                <div ref="splitQqCanvas" class="echarts-canvas is-sam-split"></div>
            </div>
            <div class="sam-panel-box">
                <div class="mini-panel-caption">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.caption_volcano_split", { axes: volcanoAxisSummary }) }}</span>
                </div>
                <div ref="splitVolcanoCanvas" class="echarts-canvas is-sam-split"></div>
            </div>
        </div>

        <div v-else key="sam-stage-single" class="single-canvas-wrap">
            <div class="mini-panel-caption">
                <span v-if="activeView === 'tradeoff'">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.caption_tradeoff") }}
                </span>
                <span v-else>
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.caption_single") }}
                </span>
            </div>
            <div ref="singleCanvas" class="echarts-canvas is-sam-single"></div>
        </div>
    </div>
</template>

<script>
import echarts from "@/utils/echartsCore";
import { triggerBlobDownload } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    pinFigure,
    unpinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

var COLOR_UP = "#059669";
var COLOR_DOWN = "#dc2626";
var COLOR_NS = "#94a3b8";
var COLOR_CALLED = "#2563eb";
var COLOR_FDR = "#d97706";

function escapeHtml(raw) {
    return String(raw === null || typeof raw === "undefined" ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function isFiniteNum(v) {
    return typeof v === "number" && isFinite(v);
}

function fmtNum(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "N/A";
    }
    return n.toFixed(typeof digits === "number" ? digits : 4);
}

function fmtSigned(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "N/A";
    }
    var d = typeof digits === "number" ? digits : 4;
    return (n >= 0 ? "+" : "") + n.toFixed(d);
}

function fmtPValue(val) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "N/A";
    }
    if (n < 0.0001) {
        return n.toExponential(2);
    }
    return n.toFixed(4);
}

function truncateLabel(text, maxLen) {
    var s = String(text === null || typeof text === "undefined" ? "" : text);
    var lim = typeof maxLen === "number" && maxLen > 4 ? maxLen : 18;
    if (s.length <= lim) {
        return s;
    }
    return s.slice(0, lim - 1) + "…";
}

function buildBiomarkerTooltipHtml(d, activeDelta, vm) {
    if (!d) {
        return "";
    }
    var statusColor = d.status === "UP" ? COLOR_UP : d.status === "DOWN" ? COLOR_DOWN : "#64748b";
    var statusLabel =
        d.status === "UP"
            ? vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.status_up")
            : d.status === "DOWN"
                ? vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.status_down")
                : vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.status_ns");
    var html =
        '<div style="font-size:12px;line-height:1.5;min-width:200px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;border-bottom:1px solid rgba(148,163,184,0.25);padding-bottom:3px;">' +
        '<strong style="font-size:12.5px;color:#0f172a;">' +
        escapeHtml(d.geneName) +
        "</strong>" +
        '<span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:' +
        statusColor +
        ';color:#ffffff;">' +
        escapeHtml(statusLabel) +
        "</span>" +
        "</div>" +
        "<div>" +
        escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_obs_d")) +
        " <strong>" +
        escapeHtml(fmtSigned(d.dObs, 4)) +
        "</strong></div>" +
        "<div>" +
        escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_exp_d")) +
        " <strong>" +
        escapeHtml(fmtSigned(d.dExp, 4)) +
        "</strong></div>" +
        "<div>" +
        escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_dev_d")) +
        " <strong>" +
        escapeHtml(fmtSigned(d.diffD, 4)) +
        "</strong> <span style=\"color:#64748b;\">(Δ = " +
        escapeHtml(fmtNum(activeDelta, 3)) +
        ")</span></div>";

    if (isFiniteNum(d.foldChange)) {
        html +=
            "<div>" +
            escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_fold_change")) +
            " <strong>" +
            escapeHtml(fmtNum(d.foldChange, 4)) +
            "</strong>" +
            (isFiniteNum(d.log2Fc) ? " (log<sub>2</sub>FC = " + escapeHtml(fmtSigned(d.log2Fc, 3)) + ")" : "") +
            "</div>";
    }
    if (isFiniteNum(d.qValuePct)) {
        html +=
            "<div>" +
            escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_fdr_q")) +
            " <strong>" +
            escapeHtml(fmtNum(d.qValuePct, 2)) +
            "%</strong></div>";
    }
    if (isFiniteNum(d.permP)) {
        html +=
            "<div>" +
            escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_perm_p")) +
            " <strong>" +
            escapeHtml(fmtPValue(d.permP)) +
            "</strong></div>";
    }
    html +=
        '<div style="margin-top:4px;padding-top:3px;border-top:1px dashed rgba(148,163,184,0.3);color:#2563eb;font-size:11px;font-weight:600;">' +
        escapeHtml(vm.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_click_pdp")) +
        "</div></div>";
    return html;
}

export default {
    name: "SamInteractiveChart",
    props: {
        activeView: {
            type: String,
            default: "split"
        },
        allFeatures: {
            type: Array,
            default: function() {
                return [];
            }
        },
        deltaTable: {
            type: Array,
            default: function() {
                return [];
            }
        },
        activeDelta: {
            type: Number,
            default: 0.1
        },
        cutup: {
            type: Number,
            default: null
        },
        cutlow: {
            type: Number,
            default: null
        },
        contrastInfo: {
            type: Object,
            default: function() {
                return null;
            }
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
            showTopLabels: true,
            showCutoffLines: true,
            hasChartData: false,
            packTick: 0
        };
    },
    computed: {
        responseTypeLabel: function() {
            if (this.contrastInfo && this.contrastInfo.response_type) {
                return String(this.contrastInfo.response_type);
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.response_fallback");
        },
        volcanoSpec: function() {
            var rows = Array.isArray(this.allFeatures) ? this.allFeatures : [];
            var fcMin = Infinity;
            var fcMax = -Infinity;
            var fcCount = 0;
            var pMin = Infinity;
            var pMax = -Infinity;
            var pCount = 0;

            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r) {
                    continue;
                }
                if (isFiniteNum(r.log2_fc)) {
                    fcCount += 1;
                    if (r.log2_fc < fcMin) fcMin = r.log2_fc;
                    if (r.log2_fc > fcMax) fcMax = r.log2_fc;
                }
                if (isFiniteNum(r.neg_log10_p)) {
                    pCount += 1;
                    if (r.neg_log10_p < pMin) pMin = r.neg_log10_p;
                    if (r.neg_log10_p > pMax) pMax = r.neg_log10_p;
                }
            }

            var useLog2Fc = fcCount >= 2 && fcMax - fcMin > 1e-6;
            var usePermP = pCount >= 2 && pMax - pMin > 1e-6;
            return {
                useLog2Fc: useLog2Fc,
                usePermP: usePermP,
                xLabel: useLog2Fc
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_log2_fc")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_sam_d"),
                yLabel: usePermP
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_neg_log10_p")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_neg_log10_q")
            };
        },
        volcanoAxisSummary: function() {
            var spec = this.volcanoSpec;
            var xShort = spec.useLog2Fc
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_short_log2_fc")
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_short_sam_d");
            var yShort = spec.usePermP
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_short_p")
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_short_q");
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_summary_pair", { x: xShort, y: yShort });
        },
        chartTitle: function() {
            var base = this.responseTypeLabel;
            var deltaStr = fmtNum(this.activeDelta, 3);
            if (this.activeView === "qq") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.title_qq", { base: base, delta: deltaStr });
            }
            if (this.activeView === "volcano") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.title_volcano", { base: base, delta: deltaStr });
            }
            if (this.activeView === "tradeoff") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.title_tradeoff", { base: base });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.title_split", { base: base, delta: deltaStr });
        },
        chartSubtitle: function() {
            if (this.contrastInfo && this.contrastInfo.direction_note) {
                return String(this.contrastInfo.direction_note);
            }
            return "";
        },
        pinSignature: function() {
            var canonicalResponse =
                this.contrastInfo && this.contrastInfo.response_type
                    ? String(this.contrastInfo.response_type)
                    : "SAM Differential Analysis";
            return [
                "sam_interactive",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.activeView,
                canonicalResponse,
                fmtNum(this.activeDelta, 3),
                this.showTopLabels ? "l1" : "l0",
                this.showCutoffLines ? "c1" : "c0"
            ].join("|");
        },
        isPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    watch: {
        activeView: function() {
            this.disposeCharts();
            this.scheduleRender();
        },
        allFeatures: function() {
            this.scheduleRender();
        },
        deltaTable: function() {
            this.scheduleRender();
        },
        activeDelta: function() {
            this.scheduleRender();
        },
        cutup: function() {
            this.scheduleRender();
        },
        cutlow: function() {
            this.scheduleRender();
        },
        showTopLabels: function() {
            this.scheduleRender();
        },
        showCutoffLines: function() {
            this.scheduleRender();
        },
        "$i18n.locale": function() {
            this.scheduleRender();
        }
    },
    mounted: function() {
        var self = this;
        this._singleChart = null;
        this._splitQqChart = null;
        this._splitVolcanoChart = null;
        this._lastSingleOption = null;

        this._unsubPack = subscribeFigurePack(function() {
            self.packTick += 1;
        });
        initFigurePack();

        this._onWindowResize = function() {
            self.resizeCharts();
        };
        window.addEventListener("resize", this._onWindowResize);
        if (typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver(function() {
                self.resizeCharts();
            });
            if (this.$el) {
                this._resizeObserver.observe(this.$el);
            }
        }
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
        this.disposeCharts();
    },
    methods: {
        disposeCharts: function() {
            var slots = ["_singleChart", "_splitQqChart", "_splitVolcanoChart"];
            for (var i = 0; i < slots.length; i++) {
                var key = slots[i];
                if (this[key]) {
                    try {
                        this[key].dispose();
                    } catch (e) {
                        // ignore dispose error
                    }
                    this[key] = null;
                }
            }
        },
        resizeCharts: function() {
            var slots = ["_singleChart", "_splitQqChart", "_splitVolcanoChart"];
            for (var i = 0; i < slots.length; i++) {
                var chart = this[slots[i]];
                if (chart) {
                    try {
                        chart.resize();
                    } catch (e) {
                        // ignore resize error
                    }
                }
            }
        },
        ensureChart: function(slotName, domRef) {
            var el = this.$refs[domRef];
            if (!el) {
                return null;
            }
            var existing = this[slotName];
            if (existing && existing.getDom && existing.getDom() !== el) {
                try {
                    existing.dispose();
                } catch (e) {
                    // ignore dispose error
                }
                existing = null;
            }
            if (!existing) {
                existing = echarts.init(el, null, { renderer: "canvas" });
                this[slotName] = existing;
            }
            return existing;
        },
        scheduleRender: function() {
            var self = this;
            this.$nextTick(function() {
                self.renderActiveView();
            });
        },
        bindFeatureClick: function(chart) {
            if (!chart) {
                return;
            }
            var self = this;
            chart.off("click");
            chart.on("click", function(params) {
                if (params && params.data && params.data.geneName) {
                    self.$emit("explain-feature", params.data.geneName);
                }
            });
        },
        bindTradeoffClick: function(chart) {
            if (!chart) {
                return;
            }
            var self = this;
            chart.off("click");
            chart.on("click", function(params) {
                if (params && params.data && Array.isArray(params.data.value) && isFiniteNum(params.data.value[0])) {
                    self.$emit("select-delta", params.data.value[0]);
                } else if (params && Array.isArray(params.value) && isFiniteNum(params.value[0])) {
                    self.$emit("select-delta", params.value[0]);
                }
            });
            var zr = chart.getZr && chart.getZr();
            if (zr) {
                zr.off("click");
                zr.on("click", function(evt) {
                    var pt = [evt.offsetX, evt.offsetY];
                    if (!chart.containPixel("grid", pt)) {
                        return;
                    }
                    var coord = chart.convertFromPixel({ xAxisIndex: 0 }, pt);
                    var clickedX = Array.isArray(coord) ? coord[0] : coord;
                    if (!isFiniteNum(clickedX)) {
                        return;
                    }
                    var dt = Array.isArray(self.deltaTable) ? self.deltaTable : [];
                    var bestDelta = null;
                    var bestDist = Infinity;
                    for (var i = 0; i < dt.length; i++) {
                        var row = dt[i];
                        if (row && isFiniteNum(row.delta)) {
                            var dist = Math.abs(row.delta - clickedX);
                            if (dist < bestDist) {
                                bestDist = dist;
                                bestDelta = row.delta;
                            }
                        }
                    }
                    if (bestDelta !== null) {
                        self.$emit("select-delta", bestDelta);
                    }
                });
            }
        },
        selectTopLabeledSet: function() {
            var rows = Array.isArray(this.allFeatures) ? this.allFeatures : [];
            var upCandidates = [];
            var downCandidates = [];
            var i;
            for (i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r || !r.gene_name || !isFiniteNum(r.d_obs)) {
                    continue;
                }
                if (r.status === "UP") {
                    upCandidates.push(r);
                } else if (r.status === "DOWN") {
                    downCandidates.push(r);
                }
            }
            upCandidates.sort(function(a, b) {
                return b.d_obs - a.d_obs;
            });
            downCandidates.sort(function(a, b) {
                return a.d_obs - b.d_obs;
            });
            var set = Object.create(null);
            var maxPerSide = this.activeView === "split" ? 3 : 5;
            for (i = 0; i < Math.min(maxPerSide, upCandidates.length); i++) {
                set[upCandidates[i].gene_name] = true;
            }
            for (i = 0; i < Math.min(maxPerSide, downCandidates.length); i++) {
                set[downCandidates[i].gene_name] = true;
            }
            return set;
        },

        // ------------------------------------------------------------------
        // Chart 1: SAM Observed vs. Expected d Q-Q Corridor Plot
        // ------------------------------------------------------------------
        buildQqDataBundle: function() {
            var rows = Array.isArray(this.allFeatures) ? this.allFeatures : [];
            var labelSet = this.showTopLabels ? this.selectTopLabeledSet() : Object.create(null);
            var nsPts = [];
            var upPts = [];
            var downPts = [];
            var minExp = Infinity;
            var maxExp = -Infinity;
            var minObs = Infinity;
            var maxObs = -Infinity;

            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r || !isFiniteNum(r.d_exp) || !isFiniteNum(r.d_obs)) {
                    continue;
                }
                if (r.d_exp < minExp) minExp = r.d_exp;
                if (r.d_exp > maxExp) maxExp = r.d_exp;
                if (r.d_obs < minObs) minObs = r.d_obs;
                if (r.d_obs > maxObs) maxObs = r.d_obs;

                var showLbl = Boolean(labelSet[r.gene_name]);
                var item = {
                    value: [r.d_exp, r.d_obs],
                    geneName: r.gene_name,
                    shortName: truncateLabel(r.gene_name, 18),
                    dObs: r.d_obs,
                    dExp: r.d_exp,
                    diffD: isFiniteNum(r.diff_d) ? r.diff_d : r.d_obs - r.d_exp,
                    foldChange: r.fold_change,
                    log2Fc: r.log2_fc,
                    permP: r.perm_p,
                    qValuePct: r.q_value_pct,
                    status: r.status || "NS",
                    label: {
                        show: showLbl
                    }
                };

                if (r.status === "UP") {
                    upPts.push(item);
                } else if (r.status === "DOWN") {
                    downPts.push(item);
                } else {
                    nsPts.push(item);
                }
            }

            if (!isFinite(minExp) || !isFinite(maxExp)) {
                return null;
            }

            var xSpan = Math.max(0.5, maxExp - minExp);
            var ySpan = Math.max(0.5, maxObs - minObs);
            var xPad = xSpan * 0.08;
            var yPad = ySpan * 0.1;
            var xLo = Number((minExp - xPad).toFixed(4));
            var xHi = Number((maxExp + xPad).toFixed(4));
            var yLo = Number(Math.min(minObs - yPad, minExp - xPad).toFixed(4));
            var yHi = Number(Math.max(maxObs + yPad, maxExp + xPad).toFixed(4));

            return {
                nsPts: nsPts,
                upPts: upPts,
                downPts: downPts,
                xLo: xLo,
                xHi: xHi,
                yLo: yLo,
                yHi: yHi
            };
        },
        buildQqOption: function() {
            var self = this;
            var b = this.buildQqDataBundle();
            if (!b) {
                return null;
            }
            var del = isFiniteNum(this.activeDelta) ? this.activeDelta : 0;
            var activeDel = del;
            var upName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_up", { count: b.upPts.length });
            var downName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_down", { count: b.downPts.length });
            var nsName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_ns", { count: b.nsPts.length });

            var cutMarkLines = [];
            if (this.showCutoffLines) {
                if (isFiniteNum(this.cutup) && this.cutup >= b.yLo && this.cutup <= b.yHi) {
                    cutMarkLines.push({
                        yAxis: this.cutup,
                        lineStyle: { color: COLOR_UP, type: "dotted", width: 1.2, opacity: 0.75 },
                        label: {
                            show: true,
                            position: "insideStartTop",
                            formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.mark_cutup", { value: fmtSigned(this.cutup, 2) }),
                            color: COLOR_UP,
                            fontSize: 10.5,
                            fontWeight: 600
                        }
                    });
                }
                if (isFiniteNum(this.cutlow) && this.cutlow >= b.yLo && this.cutlow <= b.yHi) {
                    cutMarkLines.push({
                        yAxis: this.cutlow,
                        lineStyle: { color: COLOR_DOWN, type: "dotted", width: 1.2, opacity: 0.75 },
                        label: {
                            show: true,
                            position: "insideEndBottom",
                            formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.mark_cutlow", { value: fmtSigned(this.cutlow, 2) }),
                            color: COLOR_DOWN,
                            fontSize: 10.5,
                            fontWeight: 600
                        }
                    });
                }
            }

            return {
                animation: false,
                grid: {
                    left: 58,
                    right: 24,
                    top: 38,
                    bottom: 48
                },
                legend: {
                    top: 6,
                    right: 12,
                    itemWidth: 10,
                    itemHeight: 10,
                    textStyle: { fontSize: 11.5, color: "#334155" },
                    data: [upName, downName, nsName]
                },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(255, 255, 255, 0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a" },
                    extraCssText: "box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); border-radius: 8px; padding: 8px 10px;",
                    formatter: function(params) {
                        if (!params || !params.data || !params.data.geneName) {
                            return "";
                        }
                        return buildBiomarkerTooltipHtml(params.data, activeDel, self);
                    }
                },
                xAxis: {
                    type: "value",
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_d_exp"),
                    nameLocation: "middle",
                    nameGap: 28,
                    min: b.xLo,
                    max: b.xHi,
                    nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                    axisLabel: { fontSize: 11, color: "#475569" },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_d_obs"),
                    nameLocation: "middle",
                    nameGap: 42,
                    min: b.yLo,
                    max: b.yHi,
                    nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                    axisLabel: { fontSize: 11, color: "#475569" },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_identity"),
                        type: "line",
                        silent: true,
                        symbol: "none",
                        clip: true,
                        tooltip: { show: false },
                        lineStyle: { color: "#475569", width: 1.4, type: "solid" },
                        data: [
                            [b.xLo, b.xLo],
                            [b.xHi, b.xHi]
                        ],
                        markLine:
                            cutMarkLines.length > 0
                                ? {
                                    silent: true,
                                    symbol: "none",
                                    data: cutMarkLines
                                }
                                : undefined
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_upper_corridor"),
                        type: "line",
                        silent: true,
                        symbol: "none",
                        clip: true,
                        tooltip: { show: false },
                        lineStyle: { color: COLOR_UP, width: 1.4, type: "dashed" },
                        data: [
                            [b.xLo, b.xLo + del],
                            [b.xHi, b.xHi + del]
                        ]
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_lower_corridor"),
                        type: "line",
                        silent: true,
                        symbol: "none",
                        clip: true,
                        tooltip: { show: false },
                        lineStyle: { color: COLOR_DOWN, width: 1.4, type: "dashed" },
                        data: [
                            [b.xLo, b.xLo - del],
                            [b.xHi, b.xHi - del]
                        ]
                    },
                    {
                        name: nsName,
                        type: "scatter",
                        symbolSize: 5.5,
                        itemStyle: { color: COLOR_NS, opacity: 0.55 },
                        data: b.nsPts
                    },
                    {
                        name: downName,
                        type: "scatter",
                        symbolSize: 7.5,
                        itemStyle: { color: COLOR_DOWN, opacity: 0.92 },
                        label: {
                            position: "right",
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: "#991b1b",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        labelLayout: { hideOverlap: true },
                        data: b.downPts
                    },
                    {
                        name: upName,
                        type: "scatter",
                        symbolSize: 7.5,
                        itemStyle: { color: COLOR_UP, opacity: 0.92 },
                        label: {
                            position: "left",
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: "#065f46",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        labelLayout: { hideOverlap: true },
                        data: b.upPts
                    }
                ]
            };
        },

        // ------------------------------------------------------------------
        // Chart 2: Differential Volcano Plot
        // ------------------------------------------------------------------
        buildVolcanoDataBundle: function() {
            var rows = Array.isArray(this.allFeatures) ? this.allFeatures : [];
            var spec = this.volcanoSpec;
            var labelSet = this.showTopLabels ? this.selectTopLabeledSet() : Object.create(null);
            var nsPts = [];
            var upPts = [];
            var downPts = [];
            var minX = Infinity;
            var maxAbsX = 0.2;
            var maxY = 0.5;

            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r) {
                    continue;
                }
                var xv = spec.useLog2Fc ? r.log2_fc : r.d_obs;
                var yv = spec.usePermP
                    ? r.neg_log10_p
                    : isFiniteNum(r.q_value_pct)
                        ? -Math.log(Math.max(r.q_value_pct / 100, 1e-6)) / Math.LN10
                        : null;
                if (!isFiniteNum(xv) || !isFiniteNum(yv)) {
                    continue;
                }
                if (xv < minX) minX = xv;
                if (Math.abs(xv) > maxAbsX) maxAbsX = Math.abs(xv);
                if (yv > maxY) maxY = yv;

                var showLbl = Boolean(labelSet[r.gene_name]);
                var item = {
                    value: [xv, Number(yv.toFixed(4))],
                    geneName: r.gene_name,
                    shortName: truncateLabel(r.gene_name, 18),
                    dObs: r.d_obs,
                    dExp: r.d_exp,
                    diffD: isFiniteNum(r.diff_d) ? r.diff_d : r.d_obs - r.d_exp,
                    foldChange: r.fold_change,
                    log2Fc: r.log2_fc,
                    permP: r.perm_p,
                    qValuePct: r.q_value_pct,
                    status: r.status || "NS",
                    label: {
                        show: showLbl
                    }
                };

                if (r.status === "UP") {
                    upPts.push(item);
                } else if (r.status === "DOWN") {
                    downPts.push(item);
                } else {
                    nsPts.push(item);
                }
            }

            if (nsPts.length + upPts.length + downPts.length === 0) {
                return null;
            }

            var xBound = Number((maxAbsX * 1.12).toFixed(4));
            var yBound = Number((maxY * 1.12).toFixed(4));
            return {
                spec: spec,
                nsPts: nsPts,
                upPts: upPts,
                downPts: downPts,
                xLo: !spec.useLog2Fc && minX >= 0 ? 0 : -xBound,
                xHi: xBound,
                yHi: yBound
            };
        },
        buildVolcanoOption: function() {
            var self = this;
            var b = this.buildVolcanoDataBundle();
            if (!b) {
                return null;
            }
            var activeDel = isFiniteNum(this.activeDelta) ? this.activeDelta : 0;
            var upName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_up", { count: b.upPts.length });
            var downName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_down", { count: b.downPts.length });
            var nsName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_ns", { count: b.nsPts.length });

            return {
                animation: false,
                grid: {
                    left: 58,
                    right: 24,
                    top: 38,
                    bottom: 48
                },
                legend: {
                    top: 6,
                    right: 12,
                    itemWidth: 10,
                    itemHeight: 10,
                    textStyle: { fontSize: 11.5, color: "#334155" },
                    data: [upName, downName, nsName]
                },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(255, 255, 255, 0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a" },
                    extraCssText: "box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); border-radius: 8px; padding: 8px 10px;",
                    formatter: function(params) {
                        if (!params || !params.data || !params.data.geneName) {
                            return "";
                        }
                        return buildBiomarkerTooltipHtml(params.data, activeDel, self);
                    }
                },
                xAxis: {
                    type: "value",
                    name: b.spec.xLabel,
                    nameLocation: "middle",
                    nameGap: 28,
                    min: b.xLo,
                    max: b.xHi,
                    nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                    axisLabel: { fontSize: 11, color: "#475569" },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "value",
                    name: b.spec.yLabel,
                    nameLocation: "middle",
                    nameGap: 42,
                    min: 0,
                    max: b.yHi,
                    nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                    axisLabel: { fontSize: 11, color: "#475569" },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_zero_effect"),
                        type: "line",
                        silent: true,
                        symbol: "none",
                        tooltip: { show: false },
                        lineStyle: { color: "#94a3b8", width: 1.2, type: "dashed" },
                        data: [
                            [0, 0],
                            [0, b.yHi]
                        ]
                    },
                    {
                        name: nsName,
                        type: "scatter",
                        symbolSize: 5.5,
                        itemStyle: { color: COLOR_NS, opacity: 0.55 },
                        data: b.nsPts
                    },
                    {
                        name: downName,
                        type: "scatter",
                        symbolSize: 7.5,
                        itemStyle: { color: COLOR_DOWN, opacity: 0.92 },
                        label: {
                            position: "top",
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: "#991b1b",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        labelLayout: { hideOverlap: true },
                        data: b.downPts
                    },
                    {
                        name: upName,
                        type: "scatter",
                        symbolSize: 7.5,
                        itemStyle: { color: COLOR_UP, opacity: 0.92 },
                        label: {
                            position: "top",
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: "#065f46",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        labelLayout: { hideOverlap: true },
                        data: b.upPts
                    }
                ]
            };
        },

        // ------------------------------------------------------------------
        // Chart 3: Delta vs. FDR & Called Biomarkers Dual-Axis Tradeoff Curve
        // ------------------------------------------------------------------
        buildTradeoffOption: function() {
            var dt = Array.isArray(this.deltaTable) ? this.deltaTable : [];
            if (dt.length === 0) {
                return null;
            }
            var calledData = [];
            var fdrMedData = [];
            var fdr90Data = [];
            var minD = Infinity;
            var maxD = -Infinity;
            var maxCalled = 1;

            for (var i = 0; i < dt.length; i++) {
                var r = dt[i];
                if (!r || !isFiniteNum(r.delta)) {
                    continue;
                }
                if (r.delta < minD) minD = r.delta;
                if (r.delta > maxD) maxD = r.delta;
                var nCalled = isFiniteNum(r.n_called) ? r.n_called : 0;
                if (nCalled > maxCalled) maxCalled = nCalled;

                calledData.push({
                    value: [r.delta, nCalled],
                    rowMeta: r
                });
                fdrMedData.push({
                    value: [r.delta, nCalled > 0 && isFiniteNum(r.fdr_median_pct) ? r.fdr_median_pct : null],
                    rowMeta: r
                });
                fdr90Data.push({
                    value: [r.delta, nCalled > 0 && isFiniteNum(r.fdr_90_pct) ? r.fdr_90_pct : null],
                    rowMeta: r
                });
            }

            if (calledData.length === 0) {
                return null;
            }

            var self = this;
            var activeDel = isFiniteNum(this.activeDelta) ? this.activeDelta : minD;
            var clampedMarkDelta = Math.max(minD, Math.min(maxD, activeDel));
            var calledName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_called");
            var fdrMedName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_median_fdr");
            var fdr90Name = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_p90_fdr");

            return {
                animation: false,
                grid: {
                    left: 60,
                    right: 64,
                    top: 42,
                    bottom: 48
                },
                legend: {
                    top: 6,
                    right: 16,
                    textStyle: { fontSize: 11.5, color: "#334155" },
                    data: [calledName, fdrMedName, fdr90Name]
                },
                tooltip: {
                    trigger: "axis",
                    axisPointer: {
                        type: "line",
                        lineStyle: { color: "#64748b", type: "dashed" }
                    },
                    backgroundColor: "rgba(255, 255, 255, 0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a" },
                    extraCssText: "box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); border-radius: 8px; padding: 8px 10px;",
                    formatter: function(paramsList) {
                        var arr = Array.isArray(paramsList) ? paramsList : [paramsList];
                        var meta = null;
                        for (var k = 0; k < arr.length; k++) {
                            if (arr[k] && arr[k].data && arr[k].data.rowMeta) {
                                meta = arr[k].data.rowMeta;
                                break;
                            }
                        }
                        if (!meta) {
                            return "";
                        }
                        var fdrStr = meta.n_called > 0 && isFiniteNum(meta.fdr_median_pct) ? fmtNum(meta.fdr_median_pct, 2) + "%" : "0.00%";
                        var fdr90Str = meta.n_called > 0 && isFiniteNum(meta.fdr_90_pct) ? fmtNum(meta.fdr_90_pct, 2) + "%" : "0.00%";
                        return (
                            '<div style="font-size:12px;line-height:1.5;min-width:195px;">' +
                            '<div style="font-weight:700;color:#0f172a;border-bottom:1px solid #e2e8f0;padding-bottom:3px;margin-bottom:4px;">' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_threshold_delta", { delta: fmtNum(meta.delta, 4) })) +
                            "</div>" +
                            '<div><span style="color:#2563eb;font-weight:700;">●</span> ' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_called")) +
                            " <strong>" +
                            escapeHtml(String(meta.n_called)) +
                            "</strong></div>" +
                            '<div><span style="color:#d97706;font-weight:700;">●</span> ' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_median_fdr")) +
                            " <strong>" +
                            escapeHtml(fdrStr) +
                            "</strong></div>" +
                            '<div><span style="color:#f59e0b;font-weight:700;">●</span> ' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_p90_fdr")) +
                            " <strong>" +
                            escapeHtml(fdr90Str) +
                            "</strong></div>" +
                            "<div>" +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_expected_fp")) +
                            " <strong>~" +
                            escapeHtml(fmtNum(meta.med_false_pos, 2)) +
                            "</strong></div>" +
                            '<div style="margin-top:4px;padding-top:3px;border-top:1px dashed #cbd5e1;color:#2563eb;font-size:11px;font-weight:600;">' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.tooltip_click_apply_delta", { delta: fmtNum(meta.delta, 3) })) +
                            "</div></div>"
                        );
                    }
                },
                xAxis: {
                    type: "value",
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_delta"),
                    nameLocation: "middle",
                    nameGap: 28,
                    min: minD,
                    max: maxD > minD ? maxD : minD + 0.1,
                    nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                    axisLabel: { fontSize: 11, color: "#475569" },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: [
                    {
                        type: "value",
                        name: calledName,
                        min: 0,
                        max: Math.ceil(maxCalled * 1.08),
                        nameTextStyle: { fontSize: 12, fontWeight: 700, color: COLOR_CALLED },
                        axisLabel: { fontSize: 11, color: "#1e40af" },
                        axisLine: { show: true, lineStyle: { color: "#93c5fd" }},
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    {
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_est_fdr"),
                        min: 0,
                        max: 100,
                        nameTextStyle: { fontSize: 12, fontWeight: 700, color: COLOR_FDR },
                        axisLabel: {
                            fontSize: 11,
                            color: "#b45309",
                            formatter: "{value}%"
                        },
                        axisLine: { show: true, lineStyle: { color: "#fcd34d" }},
                        splitLine: { show: false }
                    }
                ],
                series: [
                    {
                        name: calledName,
                        type: "line",
                        yAxisIndex: 0,
                        smooth: false,
                        symbol: "circle",
                        symbolSize: 6,
                        itemStyle: { color: COLOR_CALLED },
                        lineStyle: { color: COLOR_CALLED, width: 2.3 },
                        areaStyle: { color: "rgba(37, 99, 235, 0.08)" },
                        data: calledData,
                        markLine: {
                            silent: true,
                            symbol: ["none", "none"],
                            lineStyle: { color: "#0f172a", width: 1.8, type: "dashed" },
                            label: {
                                show: true,
                                position: "end",
                                formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.mark_active_delta", { delta: fmtNum(activeDel, 3) }),
                                color: "#0f172a",
                                fontWeight: 700,
                                fontSize: 11,
                                backgroundColor: "rgba(241, 245, 249, 0.92)",
                                padding: [2, 6],
                                borderRadius: 4
                            },
                            data: [{ xAxis: clampedMarkDelta }]
                        }
                    },
                    {
                        name: fdrMedName,
                        type: "line",
                        yAxisIndex: 1,
                        smooth: false,
                        symbol: "diamond",
                        symbolSize: 6,
                        connectNulls: false,
                        itemStyle: { color: COLOR_FDR },
                        lineStyle: { color: COLOR_FDR, width: 2.2 },
                        data: fdrMedData
                    },
                    {
                        name: fdr90Name,
                        type: "line",
                        yAxisIndex: 1,
                        smooth: false,
                        symbol: "none",
                        connectNulls: false,
                        itemStyle: { color: "#f59e0b" },
                        lineStyle: { color: "#f59e0b", width: 1.3, type: "dotted", opacity: 0.75 },
                        data: fdr90Data
                    }
                ]
            };
        },

        // ------------------------------------------------------------------
        // Combined 2-Panel Standalone Option for Split-View SVG Export & Pinning
        // ------------------------------------------------------------------
        buildCombinedSplitSvgOption: function() {
            var qq = this.buildQqDataBundle();
            var vc = this.buildVolcanoDataBundle();
            if (!qq || !vc) {
                return this.buildQqOption() || this.buildVolcanoOption();
            }
            var del = isFiniteNum(this.activeDelta) ? this.activeDelta : 0;
            var upName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_up", { count: qq.upPts.length });
            var downName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_down", { count: qq.downPts.length });
            var nsName = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.series_ns", { count: qq.nsPts.length });

            return {
                animation: false,
                title: [
                    {
                        text: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.export_panel_a", { delta: fmtNum(del, 3) }),
                        left: "6%",
                        top: 8,
                        textStyle: { fontSize: 13, fontWeight: "bold", color: "#0f172a" }
                    },
                    {
                        text: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.export_panel_b"),
                        left: "55%",
                        top: 8,
                        textStyle: { fontSize: 13, fontWeight: "bold", color: "#0f172a" }
                    }
                ],
                legend: {
                    top: 8,
                    right: 20,
                    itemWidth: 10,
                    itemHeight: 10,
                    textStyle: { fontSize: 11.5, color: "#334155" },
                    data: [upName, downName, nsName]
                },
                grid: [
                    { left: "6%", width: "40%", top: 44, bottom: 52 },
                    { left: "55%", width: "40%", top: 44, bottom: 52 }
                ],
                xAxis: [
                    {
                        gridIndex: 0,
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_d_exp"),
                        nameLocation: "middle",
                        nameGap: 28,
                        min: qq.xLo,
                        max: qq.xHi,
                        nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                        axisLabel: { fontSize: 11, color: "#475569" }
                    },
                    {
                        gridIndex: 1,
                        type: "value",
                        name: vc.spec.xLabel,
                        nameLocation: "middle",
                        nameGap: 28,
                        min: vc.xLo,
                        max: vc.xHi,
                        nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                        axisLabel: { fontSize: 11, color: "#475569" }
                    }
                ],
                yAxis: [
                    {
                        gridIndex: 0,
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.axis_d_obs"),
                        nameLocation: "middle",
                        nameGap: 40,
                        min: qq.yLo,
                        max: qq.yHi,
                        nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                        axisLabel: { fontSize: 11, color: "#475569" }
                    },
                    {
                        gridIndex: 1,
                        type: "value",
                        name: vc.spec.yLabel,
                        nameLocation: "middle",
                        nameGap: 40,
                        min: 0,
                        max: vc.yHi,
                        nameTextStyle: { fontSize: 12, fontWeight: 600, color: "#334155" },
                        axisLabel: { fontSize: 11, color: "#475569" }
                    }
                ],
                series: [
                    {
                        type: "line",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        silent: true,
                        symbol: "none",
                        clip: true,
                        lineStyle: { color: "#475569", width: 1.4 },
                        data: [
                            [qq.xLo, qq.xLo],
                            [qq.xHi, qq.xHi]
                        ]
                    },
                    {
                        type: "line",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        silent: true,
                        symbol: "none",
                        clip: true,
                        lineStyle: { color: COLOR_UP, width: 1.4, type: "dashed" },
                        data: [
                            [qq.xLo, qq.xLo + del],
                            [qq.xHi, qq.xHi + del]
                        ]
                    },
                    {
                        type: "line",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        silent: true,
                        symbol: "none",
                        clip: true,
                        lineStyle: { color: COLOR_DOWN, width: 1.4, type: "dashed" },
                        data: [
                            [qq.xLo, qq.xLo - del],
                            [qq.xHi, qq.xHi - del]
                        ]
                    },
                    {
                        name: nsName,
                        type: "scatter",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        symbolSize: 5.5,
                        itemStyle: { color: COLOR_NS, opacity: 0.55 },
                        data: qq.nsPts
                    },
                    {
                        name: downName,
                        type: "scatter",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        symbolSize: 7,
                        itemStyle: { color: COLOR_DOWN, opacity: 0.92 },
                        label: {
                            position: "right",
                            fontSize: 10,
                            fontWeight: 600,
                            color: "#991b1b",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        data: qq.downPts
                    },
                    {
                        name: upName,
                        type: "scatter",
                        xAxisIndex: 0,
                        yAxisIndex: 0,
                        symbolSize: 7,
                        itemStyle: { color: COLOR_UP, opacity: 0.92 },
                        label: {
                            position: "left",
                            fontSize: 10,
                            fontWeight: 600,
                            color: "#065f46",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        data: qq.upPts
                    },
                    {
                        type: "line",
                        xAxisIndex: 1,
                        yAxisIndex: 1,
                        silent: true,
                        symbol: "none",
                        lineStyle: { color: "#94a3b8", width: 1.2, type: "dashed" },
                        data: [
                            [0, 0],
                            [0, vc.yHi]
                        ]
                    },
                    {
                        name: nsName,
                        type: "scatter",
                        xAxisIndex: 1,
                        yAxisIndex: 1,
                        symbolSize: 5.5,
                        itemStyle: { color: COLOR_NS, opacity: 0.55 },
                        data: vc.nsPts
                    },
                    {
                        name: downName,
                        type: "scatter",
                        xAxisIndex: 1,
                        yAxisIndex: 1,
                        symbolSize: 7,
                        itemStyle: { color: COLOR_DOWN, opacity: 0.92 },
                        label: {
                            position: "top",
                            fontSize: 10,
                            fontWeight: 600,
                            color: "#991b1b",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        data: vc.downPts
                    },
                    {
                        name: upName,
                        type: "scatter",
                        xAxisIndex: 1,
                        yAxisIndex: 1,
                        symbolSize: 7,
                        itemStyle: { color: COLOR_UP, opacity: 0.92 },
                        label: {
                            position: "top",
                            fontSize: 10,
                            fontWeight: 600,
                            color: "#065f46",
                            formatter: function(p) {
                                return p && p.data ? p.data.shortName : "";
                            }
                        },
                        data: vc.upPts
                    }
                ]
            };
        },

        renderActiveView: function() {
            var hasFeats = Array.isArray(this.allFeatures) && this.allFeatures.length > 0;
            var hasDt = Array.isArray(this.deltaTable) && this.deltaTable.length > 0;
            if (!hasFeats && !hasDt) {
                this.hasChartData = false;
                return;
            }

            if (this.activeView === "split") {
                if (this._singleChart) {
                    try {
                        this._singleChart.dispose();
                    } catch (e) {
                        // ignore
                    }
                    this._singleChart = null;
                }
                var qqChart = this.ensureChart("_splitQqChart", "splitQqCanvas");
                var vcChart = this.ensureChart("_splitVolcanoChart", "splitVolcanoCanvas");
                if (!qqChart || !vcChart) {
                    return;
                }
                var qqOpt = this.buildQqOption();
                var vcOpt = this.buildVolcanoOption();
                if (!qqOpt || !vcOpt) {
                    qqChart.clear();
                    vcChart.clear();
                    this.hasChartData = false;
                    return;
                }
                qqChart.setOption(qqOpt, true);
                vcChart.setOption(vcOpt, true);
                this.bindFeatureClick(qqChart);
                this.bindFeatureClick(vcChart);
                this._lastSingleOption = null;
                this.hasChartData = true;
                this.resizeCharts();
                return;
            }

            if (this._splitQqChart) {
                try {
                    this._splitQqChart.dispose();
                } catch (e2) {
                    // ignore
                }
                this._splitQqChart = null;
            }
            if (this._splitVolcanoChart) {
                try {
                    this._splitVolcanoChart.dispose();
                } catch (e3) {
                    // ignore
                }
                this._splitVolcanoChart = null;
            }

            var single = this.ensureChart("_singleChart", "singleCanvas");
            if (!single) {
                return;
            }
            var zr = single.getZr && single.getZr();
            if (zr) {
                zr.off("click");
            }

            var opt = null;
            if (this.activeView === "qq") {
                opt = this.buildQqOption();
                this.bindFeatureClick(single);
            } else if (this.activeView === "volcano") {
                opt = this.buildVolcanoOption();
                this.bindFeatureClick(single);
            } else if (this.activeView === "tradeoff") {
                opt = this.buildTradeoffOption();
                this.bindTradeoffClick(single);
            }

            if (!opt) {
                single.clear();
                this.hasChartData = false;
                return;
            }
            this._lastSingleOption = opt;
            single.setOption(opt, true);
            this.hasChartData = true;
            this.resizeCharts();
        },

        // ------------------------------------------------------------------
        // Vector SVG Download & Session Publication Figure Pack Pinning
        // ------------------------------------------------------------------
        buildStandaloneSvg: function() {
            if (this.activeView === "split") {
                var splitOpt = this.buildCombinedSplitSvgOption();
                if (!splitOpt) {
                    return "";
                }
                return renderEchartsOptionToSvg(echarts, splitOpt, 1240, 560);
            }
            if (!this._lastSingleOption) {
                return "";
            }
            return renderEchartsOptionToSvg(echarts, this._lastSingleOption, 1020, 600);
        },
        handleExportInteractiveSvg: function() {
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.export_svg_failed"));
                return;
            }
            var slug = ("sam_" + this.activeView + "_resample_" + String(this.resampleId || 0))
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "_");
            triggerBlobDownload(new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" }), slug + ".svg");
        },
        handleTogglePin: function() {
            var self = this;
            if (this.isPinned) {
                unpinFigure(this.pinSignature).then(function() {
                    self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.unpin_success"));
                });
                return;
            }
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.pin_no_chart"));
                return;
            }
            pinFigure({
                signature: this.pinSignature,
                stage: "exploration_sam",
                title: this.chartTitle,
                subtitle: this.chartSubtitle,
                svgText: svgXml,
                caption: this.chartTitle + (this.chartSubtitle ? " · " + this.chartSubtitle : "")
            })
                .then(function() {
                    self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.pin_success"));
                })
                .catch(function(err) {
                    self.$message.warning((err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.chart.pin_failed"));
                });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sam-interactive-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
    overflow: hidden;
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
    background: #059669;
    flex-shrink: 0;
}

.stage-title-text {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
    word-break: break-word;
}

.stage-subtitle-text {
    font-size: 12px;
    color: #64748b;
    word-break: break-word;
}

.stage-layer-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;

    .el-button {
        margin-left: 0;
    }
}

.sam-dual-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    max-width: 100%;
}

.sam-panel-box {
    border: 1px solid #f1f5f9;
    border-radius: 8px;
    padding: 8px;
    min-width: 0;
    box-sizing: border-box;
}

.single-canvas-wrap {
    min-width: 0;
    max-width: 100%;
}

.mini-panel-caption {
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
    margin-bottom: 6px;
}

.echarts-canvas {
    width: 100%;

    &.is-sam-single {
        min-height: 410px;
    }
    &.is-sam-split {
        min-height: 380px;
    }
}

@media (max-width: 960px) {
    .sam-dual-grid {
        grid-template-columns: minmax(0, 1fr);
    }
    .echarts-canvas {
        &.is-sam-single,
        &.is-sam-split {
            min-height: 330px;
        }
    }
}
</style>
