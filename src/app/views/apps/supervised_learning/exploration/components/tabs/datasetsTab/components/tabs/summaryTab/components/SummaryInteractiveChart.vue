<template>
    <div class="summary-interactive-card">
        <div class="interactive-stage-header">
            <div class="stage-title-wrap">
                <span class="stage-live-dot" aria-hidden="true"></span>
                <span class="stage-title-text">{{ chartTitle }}</span>
                <span v-if="chartSubtitle" class="stage-subtitle-text">{{ chartSubtitle }}</span>
            </div>

            <div class="stage-layer-controls">
                <template v-if="activeView === 'folds' && effectiveOutcomeMode !== 'survival'">
                    <el-checkbox v-model="showFoldDots" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.fold_dots") }}</el-checkbox>
                    <el-checkbox v-model="showHoldoutOverlay" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.holdout_marker") }}</el-checkbox>
                </template>

                <template v-if="activeView === 'tuning' && tuningModels.length > 1">
                    <el-select
                        v-model="selectedTuningModel"
                        size="mini"
                        class="tuning-model-select"
                        :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.select_model')"
                    >
                        <el-option
                            v-for="tp in tuningModels"
                            :key="tp.model"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.tuning_option', { model: tp.model, count: tp.nGridPoints })"
                            :value="tp.model"
                        ></el-option>
                    </el-select>
                </template>

                <el-button
                    size="mini"
                    plain
                    icon="el-icon-download"
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.svg_title')"
                    :disabled="!hasChartData"
                    @click="handleExportInteractiveSvg"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.svg") }}
                </el-button>

                <el-button
                    size="mini"
                    plain
                    :type="isPinned ? 'success' : ''"
                    :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                    :title="isPinned ? $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.unpin_title') : $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pin_title')"
                    :disabled="!hasChartData"
                    @click="handleTogglePin"
                >
                    {{ isPinned ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pin") }}
                </el-button>
            </div>
        </div>

        <div v-if="activeView === 'pairwise'" key="summary-stage-pairwise" class="pairwise-stage-wrap">
            <div v-if="modelsList.length < 2" class="pairwise-empty-box">
                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pairwise_empty") }}
            </div>
            <template v-else>
                <div class="mini-panel-caption">
                    <span>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pairwise_caption_prefix") }}
                        <strong>{{ metricDisplayLabel }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pairwise_caption_suffix") }}
                    </span>
                </div>
                <div ref="primaryCanvas" class="echarts-canvas is-pairwise-heatmap"></div>

                <div v-if="activePairwiseRows.length > 0" class="pairwise-table-wrap">
                    <div class="pairwise-table-heading">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.pairwise_table_heading", { metric: metricDisplayLabel }) }}
                    </div>
                    <el-table
                        :data="activePairwiseRows"
                        size="mini"
                        border
                        stripe
                        :default-sort="{ prop: 'holmPVal', order: 'ascending' }"
                        style="width: 100%"
                    >
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.model_pair')" min-width="175">
                            <template slot-scope="scope">
                                <strong>{{ scope.row.modelA }}</strong>
                                <span class="vs-muted"> {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.vs") }} </span>
                                <strong>{{ scope.row.modelB }}</strong>
                            </template>
                        </el-table-column>
                        <el-table-column prop="nFolds" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.folds')" width="72" align="center" sortable></el-table-column>
                        <el-table-column prop="meanDiff" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.mean_diff')" min-width="132" align="center" sortable>
                            <template slot-scope="scope">
                                <span
                                    class="diff-pill"
                                    :class="getDiffToneClass(scope.row.meanDiff)"
                                >
                                    {{ formatSigned(scope.row.meanDiff, 4) }}
                                </span>
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.ci_95')" min-width="150" align="center">
                            <template slot-scope="scope">
                                [{{ formatFixed(scope.row.ciLower, 4) }}, {{ formatFixed(scope.row.ciUpper, 4) }}]
                            </template>
                        </el-table-column>
                        <el-table-column prop="pairedTPVal" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.paired_t_p')" width="108" align="center" sortable>
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.pairedTPVal) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="wilcoxPVal" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.wilcoxon_p')" width="108" align="center" sortable>
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.wilcoxPVal) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="holmPVal" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.columns.holm_adj_p')" width="126" align="center" sortable>
                            <template slot-scope="scope">
                                <el-tag
                                    size="mini"
                                    :type="scope.row.holmPVal < 0.05 ? 'success' : 'info'"
                                >
                                    {{ formatPValue(scope.row.holmPVal) }}{{ formatSigStars(scope.row.holmPVal) }}
                                </el-tag>
                            </template>
                        </el-table-column>
                    </el-table>
                </div>
            </template>
        </div>

        <div v-else key="summary-stage-main" class="single-canvas-wrap">
            <div ref="primaryCanvas" class="echarts-canvas is-main-stage"></div>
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

var METRIC_FULL_LABEL_KEYS = {
    ROC: "ROC",
    AUC: "AUC",
    Sens: "Sens",
    Sensitivity: "Sensitivity",
    Mean_Sensitivity: "Mean_Sensitivity",
    Spec: "Spec",
    Specificity: "Specificity",
    Mean_Specificity: "Mean_Specificity",
    Accuracy: "Accuracy",
    Balanced_Accuracy: "Balanced_Accuracy",
    Mean_Balanced_Accuracy: "Mean_Balanced_Accuracy",
    Kappa: "Kappa",
    F: "F",
    F1: "F1",
    Mean_F1: "Mean_F1",
    logLoss: "logLoss",
    LogLoss: "LogLoss",
    RMSE: "RMSE",
    Rsquared: "Rsquared",
    MAE: "MAE",
    CIndex: "CIndex",
    HazardRatio: "HazardRatio"
};

var LOWER_BETTER_MAP = {
    RMSE: true,
    MAE: true,
    MedAE: true,
    logLoss: true,
    LogLoss: true,
    PredictLogLoss: true,
    Brier: true,
    IntegratedBrier: true,
    LogRankPValue: true
};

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

function fmtSigned(val, digits) {
    var n = Number(val);
    if (val === null || val === undefined || val === "" || !isFinite(n)) {
        return "-";
    }
    var d = typeof digits === "number" ? digits : 4;
    return (n >= 0 ? "+" : "") + n.toFixed(d);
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

function sigStars(val) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "";
    }
    if (n < 0.001) {
        return " ***";
    }
    if (n < 0.01) {
        return " **";
    }
    if (n < 0.05) {
        return " *";
    }
    return "";
}

export default {
    name: "SummaryInteractiveChart",
    props: {
        structured: {
            type: Object,
            default: null
        },
        modelsList: {
            type: Array,
            default: function() {
                return [];
            }
        },
        activeMetric: {
            type: String,
            default: ""
        },
        activeView: {
            type: String,
            default: "folds"
        },
        outcomeMode: {
            type: String,
            default: "classification"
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
            showFoldDots: true,
            showHoldoutOverlay: true,
            selectedTuningModel: "",
            hasChartData: false,
            packTick: 0
        };
    },
    computed: {
        effectiveOutcomeMode: function() {
            if (this.structured && this.structured.outcomeMode) {
                return String(this.structured.outcomeMode);
            }
            return this.outcomeMode || "classification";
        },
        resolvedMetric: function() {
            if (this.activeMetric) {
                return this.activeMetric;
            }
            if (this.structured && this.structured.primaryMetric) {
                return String(this.structured.primaryMetric);
            }
            return this.effectiveOutcomeMode === "regression"
                ? "RMSE"
                : this.effectiveOutcomeMode === "survival"
                    ? "CIndex"
                    : "ROC";
        },
        metricDisplayLabel: function() {
            var m = this.resolvedMetric;
            var full = this.getMetricFullLabel(m);
            return full !== m || Object.prototype.hasOwnProperty.call(METRIC_FULL_LABEL_KEYS, m) ? full + " (" + m + ")" : m;
        },
        isLowerBetter: function() {
            return Boolean(LOWER_BETTER_MAP[this.resolvedMetric]);
        },
        tuningModels: function() {
            if (!this.structured || !Array.isArray(this.structured.tuningProfiles)) {
                return [];
            }
            return this.structured.tuningProfiles.filter(function(tp) {
                return tp && tp.nGridPoints > 1;
            });
        },
        activeTuningProfile: function() {
            var list = this.tuningModels;
            if (list.length === 0) {
                return null;
            }
            for (var i = 0; i < list.length; i++) {
                if (list[i].model === this.selectedTuningModel) {
                    return list[i];
                }
            }
            return list[0];
        },
        activePairwiseRows: function() {
            if (!this.structured || !Array.isArray(this.structured.pairwiseDiffs)) {
                return [];
            }
            var targetMetric = this.resolvedMetric;
            return this.structured.pairwiseDiffs.filter(function(row) {
                return row && row.metric === targetMetric;
            });
        },
        chartTitle: function() {
            var mLabel = this.getMetricFullLabel(this.resolvedMetric);
            if (this.activeView === "folds") {
                if (this.effectiveOutcomeMode === "survival") {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.survival");
                }
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.folds", { metric: mLabel });
            }
            if (this.activeView === "gap") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.gap", { metric: mLabel });
            }
            if (this.activeView === "pairwise") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.pairwise", { metric: mLabel });
            }
            if (this.activeView === "tuning") {
                var tp = this.activeTuningProfile;
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.tuning", {
                    model: tp ? tp.model : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.model_fallback"),
                    metric: mLabel
                });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.titles.default");
        },
        chartSubtitle: function() {
            if (this.activeView === "folds") {
                if (this.effectiveOutcomeMode === "survival") {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.survival");
                }
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.folds");
            }
            if (this.activeView === "gap") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.gap");
            }
            if (this.activeView === "pairwise") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.pairwise");
            }
            if (this.activeView === "tuning") {
                var tp = this.activeTuningProfile;
                return tp && tp.bestTuneLabel
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.tuning_best", { label: tp.bestTuneLabel })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.subtitles.tuning_default");
            }
            return "";
        },
        pinSignature: function() {
            var modelSig = this.modelsList
                .map(function(m) {
                    return String(m.modelID || m.model);
                })
                .join(",");
            return [
                "summary_interactive",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.activeView,
                this.resolvedMetric,
                this.activeView === "tuning" && this.activeTuningProfile ? this.activeTuningProfile.model : modelSig,
                this.showFoldDots ? "d1" : "d0",
                this.showHoldoutOverlay ? "h1" : "h0"
            ].join("|");
        },
        isPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    watch: {
        structured: {
            immediate: true,
            handler: function() {
                this.syncTuningSelection();
                this.scheduleRender();
            }
        },
        modelsList: function() {
            this.scheduleRender();
        },
        activeMetric: function() {
            this.scheduleRender();
        },
        activeView: function() {
            this.scheduleRender();
        },
        showFoldDots: function() {
            this.scheduleRender();
        },
        showHoldoutOverlay: function() {
            this.scheduleRender();
        },
        selectedTuningModel: function() {
            this.scheduleRender();
        },
        "$i18n.locale": function() {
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
        this.syncTuningSelection();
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
        getMetricFullLabel: function(metricKey) {
            if (Object.prototype.hasOwnProperty.call(METRIC_FULL_LABEL_KEYS, metricKey)) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.metrics_full." + METRIC_FULL_LABEL_KEYS[metricKey]);
            }
            return metricKey;
        },
        formatFixed: function(v, d) {
            return fmtNum(v, d);
        },
        formatSigned: function(v, d) {
            return fmtSigned(v, d);
        },
        formatPValue: function(v) {
            return fmtPVal(v);
        },
        formatSigStars: function(v) {
            return sigStars(v);
        },
        getDiffToneClass: function(diffVal) {
            var n = Number(diffVal);
            if (!isFinite(n) || Math.abs(n) < 1e-6) {
                return "is-neutral";
            }
            var aBetter = this.isLowerBetter ? n < 0 : n > 0;
            return aBetter ? "is-pos" : "is-neg";
        },
        syncTuningSelection: function() {
            var list = this.tuningModels;
            if (list.length === 0) {
                this.selectedTuningModel = "";
                return;
            }
            var found = false;
            for (var i = 0; i < list.length; i++) {
                if (list[i].model === this.selectedTuningModel) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                this.selectedTuningModel = list[0].model;
            }
        },
        disposeCharts: function() {
            if (this._primaryChart) {
                try {
                    this._primaryChart.dispose();
                } catch (e) {
                    // Ignore dispose errors
                }
                this._primaryChart = null;
            }
        },
        resizeCharts: function() {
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
        getModelMetricEntry: function(mObj, metricKey) {
            if (!mObj) {
                return null;
            }
            if (mObj.byMetric && mObj.byMetric[metricKey]) {
                return mObj.byMetric[metricKey];
            }
            return null;
        },
        getSortedModelsForMetric: function(metricKey) {
            var list = Array.isArray(this.modelsList) ? this.modelsList.slice() : [];
            var low = Boolean(LOWER_BETTER_MAP[metricKey]);
            var self = this;
            list.sort(function(a, b) {
                var ea = self.getModelMetricEntry(a, metricKey);
                var eb = self.getModelMetricEntry(b, metricKey);
                var va = ea && ea.mean !== null && ea.mean !== undefined ? Number(ea.mean) : (low ? Infinity : -Infinity);
                var vb = eb && eb.mean !== null && eb.mean !== undefined ? Number(eb.mean) : (low ? Infinity : -Infinity);
                if (!isFinite(va)) va = low ? Infinity : -Infinity;
                if (!isFinite(vb)) vb = low ? Infinity : -Infinity;
                if (va !== vb) {
                    return low ? va - vb : vb - va;
                }
                return 0;
            });
            return list;
        },
        renderActiveView: function() {
            if (!this.structured || this.modelsList.length === 0) {
                this.hasChartData = false;
                return;
            }
            if (this.activeView === "pairwise" && this.modelsList.length < 2) {
                this.disposeCharts();
                this.hasChartData = false;
                this._lastPrimaryOption = null;
                return;
            }
            var chart = this.ensureChart();
            if (!chart) {
                this.hasChartData = false;
                return;
            }
            chart.off("click");

            if (this.activeView === "folds") {
                if (this.effectiveOutcomeMode === "survival") {
                    this.renderSurvivalBars(chart);
                } else {
                    this.renderFoldsBoxplot(chart);
                }
            } else if (this.activeView === "gap") {
                this.renderGeneralizationDumbbell(chart);
            } else if (this.activeView === "pairwise") {
                this.renderPairwiseHeatmap(chart);
            } else if (this.activeView === "tuning") {
                this.renderTuningCurve(chart);
            }
            this.resizeCharts();
        },

        renderSurvivalBars: function(chart) {
            var sorted = this.modelsList.slice().reverse();
            var categories = [];
            var trainVals = [];
            var testVals = [];
            for (var i = 0; i < sorted.length; i++) {
                var m = sorted[i];
                categories.push(m.model);
                trainVals.push({
                    value: m.cvMean !== null && m.cvMean !== undefined ? Number(m.cvMean) : null,
                    model: m.model,
                    modelLabel: m.modelLabel || m.model,
                    hr: m.hazardRatio,
                    lrP: m.logRankPValue
                });
                testVals.push({
                    value: m.holdoutScore !== null && m.holdoutScore !== undefined ? Number(m.holdoutScore) : null,
                    model: m.model,
                    modelLabel: m.modelLabel || m.model,
                    hr: m.hazardRatio,
                    lrP: m.logRankPValue
                });
            }

            var trainCIndexLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.train_cindex");
            var holdoutCIndexLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_cindex");
            var hrLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.hazard_ratio");
            var logRankLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.log_rank_p");
            var opt = {
                animationDuration: 260,
                grid: { left: 120, right: 34, top: 36, bottom: 44, containLabel: false },
                legend: {
                    top: 4,
                    data: [trainCIndexLabel, holdoutCIndexLabel],
                    textStyle: { color: "#334155", fontSize: 12 }
                },
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var first = params[0].data || {};
                        var lines = ["<strong>" + escapeHtml(first.modelLabel || params[0].name) + "</strong>"];
                        for (var p = 0; p < params.length; p++) {
                            lines.push(escapeHtml(params[p].seriesName) + ": <strong>" + escapeHtml(fmtNum(params[p].value, 4)) + "</strong>");
                        }
                        if (first.hr !== null && first.hr !== undefined) {
                            lines.push(escapeHtml(hrLabel) + " <strong>" + escapeHtml(fmtNum(first.hr, 3)) + "</strong>");
                        }
                        if (first.lrP !== null && first.lrP !== undefined) {
                            lines.push(escapeHtml(logRankLabel) + " <strong>" + escapeHtml(fmtPVal(first.lrP)) + "</strong>");
                        }
                        return lines.join("<br/>");
                    }
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.harrells_cindex"),
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "category",
                    data: categories,
                    axisLabel: { color: "#0f172a", fontWeight: 600, fontSize: 12 }
                },
                series: [
                    {
                        name: trainCIndexLabel,
                        type: "bar",
                        barMaxWidth: 22,
                        itemStyle: { color: "#2563eb", borderRadius: [0, 4, 4, 0] },
                        data: trainVals,
                        markLine: {
                            silent: true,
                            symbol: "none",
                            data: [
                                {
                                    xAxis: 0.5,
                                    lineStyle: { color: "#64748b", type: "dashed", width: 1.5 },
                                    label: { formatter: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.chance_050"), color: "#475569", fontSize: 10.5 }
                                }
                            ]
                        }
                    },
                    {
                        name: holdoutCIndexLabel,
                        type: "bar",
                        barMaxWidth: 22,
                        itemStyle: { color: "#059669", borderRadius: [0, 4, 4, 0] },
                        data: testVals
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderFoldsBoxplot: function(chart) {
            var metricKey = this.resolvedMetric;
            var sortedDesc = this.getSortedModelsForMetric(metricKey);
            var orderedAsc = sortedDesc.slice().reverse();

            var categories = [];
            var boxData = [];
            var scatterData = [];
            var holdoutData = [];
            var allX = [];

            for (var i = 0; i < orderedAsc.length; i++) {
                var m = orderedAsc[i];
                var entry = this.getModelMetricEntry(m, metricKey);
                categories.push(m.model);
                var paletteColor = PANDORA_PALETTE[(orderedAsc.length - 1 - i) % PANDORA_PALETTE.length];

                if (entry && entry.min !== null && entry.min !== undefined) {
                    var bVals = [
                        Number(entry.min),
                        Number(entry.q25),
                        Number(entry.median),
                        Number(entry.q75),
                        Number(entry.max)
                    ];
                    for (var bi = 0; bi < bVals.length; bi++) {
                        if (isFinite(bVals[bi])) allX.push(bVals[bi]);
                    }
                    boxData.push({
                        value: bVals,
                        model: m.model,
                        modelLabel: m.modelLabel || m.model,
                        mean: entry.mean,
                        sd: entry.sd,
                        iqr: entry.iqr,
                        nFolds: entry.nFolds,
                        holdout: entry.holdout,
                        itemStyle: {
                            color: paletteColor + "30",
                            borderColor: paletteColor,
                            borderWidth: 1.8
                        }
                    });

                    var fVals = Array.isArray(entry.foldValues) ? entry.foldValues : [];
                    var fNames = Array.isArray(entry.foldNames) ? entry.foldNames : [];
                    for (var fi = 0; fi < fVals.length; fi++) {
                        var fv = Number(fVals[fi]);
                        if (!isFinite(fv)) continue;
                        allX.push(fv);
                        var jitterPx = ((fi % 5) - 2) * 4.5;
                        scatterData.push({
                            value: [fv, i],
                            symbolOffset: [0, jitterPx],
                            foldName: fNames[fi] || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.fold_fallback", { index: fi + 1 }),
                            model: m.model,
                            modelLabel: m.modelLabel || m.model,
                            cvMean: entry.mean,
                            itemStyle: {
                                color: paletteColor,
                                borderColor: "#ffffff",
                                borderWidth: 1
                            }
                        });
                    }

                    if (entry.holdout !== null && entry.holdout !== undefined && isFinite(Number(entry.holdout))) {
                        var hv = Number(entry.holdout);
                        allX.push(hv);
                        holdoutData.push({
                            value: [hv, i],
                            model: m.model,
                            modelLabel: m.modelLabel || m.model,
                            cvMean: entry.mean,
                            gap: entry.generalizationGap
                        });
                    }
                } else {
                    boxData.push([null, null, null, null, null]);
                }
            }

            if (allX.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var minX = Math.min.apply(null, allX);
            var maxX = Math.max.apply(null, allX);
            var span = maxX - minX;
            var pad = span > 1e-6 ? span * 0.1 : Math.max(0.02, Math.abs(minX) * 0.05);

            var self = this;
            var cvMeanSdLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.cv_mean_sd");
            var medianIqrLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.median_iqr");
            var minMaxLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.min_max");
            var holdoutTestLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_test_label");
            var foldScoreLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.fold_score");
            var modelCvMeanLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.model_cv_mean");
            var holdoutTestTitle = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_test");
            var holdoutScoreLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_score");

            var series = [
                {
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.cv_fold_boxplot"),
                    type: "boxplot",
                    boxWidth: [14, 34],
                    data: boxData,
                    tooltip: {
                        formatter: function(param) {
                            var d = param.data || {};
                            var v = Array.isArray(d.value) ? d.value : [];
                            var offset = v.length === 6 ? 1 : 0;
                            var foldCount = Number(d.nFolds || 0);
                            var lines = [
                                "<strong>" + escapeHtml(d.modelLabel || d.model || param.name) + "</strong> " + escapeHtml(self.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.folds_paren", foldCount, { count: foldCount })),
                                escapeHtml(cvMeanSdLabel) + " <strong>" + escapeHtml(fmtNum(d.mean, 4)) + " +/- " + escapeHtml(fmtNum(d.sd, 4)) + "</strong>",
                                escapeHtml(medianIqrLabel) + " <strong>" + escapeHtml(fmtNum(v[2 + offset], 4)) + "</strong> [" + escapeHtml(fmtNum(v[1 + offset], 4)) + " - " + escapeHtml(fmtNum(v[3 + offset], 4)) + "]",
                                escapeHtml(minMaxLabel) + " " + escapeHtml(fmtNum(v[0 + offset], 4)) + " / " + escapeHtml(fmtNum(v[4 + offset], 4))
                            ];
                            if (d.holdout !== null && d.holdout !== undefined) {
                                lines.push(escapeHtml(holdoutTestLabel) + " <strong>" + escapeHtml(fmtNum(d.holdout, 4)) + "</strong>");
                            }
                            return lines.join("<br/>");
                        }
                    }
                }
            ];

            if (this.showFoldDots && scatterData.length > 0) {
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.individual_cv_folds"),
                    type: "scatter",
                    symbolSize: 7.5,
                    z: 4,
                    data: scatterData,
                    tooltip: {
                        formatter: function(param) {
                            var d = param.data || {};
                            var score = Array.isArray(d.value) ? d.value[0] : null;
                            return [
                                "<strong>" + escapeHtml(d.modelLabel || d.model) + "</strong> &middot; " + escapeHtml(d.foldName),
                                escapeHtml(foldScoreLabel) + " <strong>" + escapeHtml(fmtNum(score, 4)) + "</strong>",
                                escapeHtml(modelCvMeanLabel) + " " + escapeHtml(fmtNum(d.cvMean, 4))
                            ].join("<br/>");
                        }
                    }
                });
            }

            if (this.showHoldoutOverlay && holdoutData.length > 0) {
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_test_score"),
                    type: "scatter",
                    symbol: "diamond",
                    symbolSize: 12,
                    z: 6,
                    itemStyle: {
                        color: "#0f172a",
                        borderColor: "#fde047",
                        borderWidth: 1.6
                    },
                    data: holdoutData,
                    tooltip: {
                        formatter: function(param) {
                            var d = param.data || {};
                            var score = Array.isArray(d.value) ? d.value[0] : null;
                            return [
                                "<strong>" + escapeHtml(d.modelLabel || d.model) + "</strong> &middot; " + escapeHtml(holdoutTestTitle),
                                escapeHtml(holdoutScoreLabel) + " <strong>" + escapeHtml(fmtNum(score, 4)) + "</strong>",
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.cv_mean_gap", { mean: fmtNum(d.cvMean, 4), gap: fmtSigned(d.gap, 4) }))
                            ].join("<br/>");
                        }
                    }
                });
            }

            var opt = {
                animationDuration: 260,
                grid: { left: 122, right: 32, top: 36, bottom: 46, containLabel: false },
                legend: {
                    top: 4,
                    textStyle: { color: "#334155", fontSize: 11.5 }
                },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 }
                },
                xAxis: {
                    type: "value",
                    min: Number((minX - pad).toFixed(4)),
                    max: Number((maxX + pad).toFixed(4)),
                    name: this.isLowerBetter
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.axis_lower_better", { metric: this.metricDisplayLabel })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.axis_higher_better", { metric: this.metricDisplayLabel }),
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155", fontSize: 12 },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "category",
                    data: categories,
                    axisLabel: { color: "#0f172a", fontWeight: 700, fontSize: 12 },
                    splitArea: { show: true, areaStyle: { color: ["rgba(248,250,252,0.5)", "rgba(255,255,255,0)"] }}
                },
                series: series
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderGeneralizationDumbbell: function(chart) {
            var metricKey = this.resolvedMetric;
            var sortedDesc = this.getSortedModelsForMetric(metricKey);
            var orderedAsc = sortedDesc.slice().reverse();

            var categories = [];
            var customConnectors = [];
            var cvDots = [];
            var holdoutDots = [];
            var allVals = [];

            for (var i = 0; i < orderedAsc.length; i++) {
                var m = orderedAsc[i];
                var entry = this.getModelMetricEntry(m, metricKey);
                categories.push(m.model);
                if (!entry) continue;

                var cvM = entry.mean !== null && entry.mean !== undefined ? Number(entry.mean) : NaN;
                var cvS = entry.sd !== null && entry.sd !== undefined ? Number(entry.sd) : 0;
                var hoV = entry.holdout !== null && entry.holdout !== undefined ? Number(entry.holdout) : NaN;
                var gap = entry.generalizationGap !== null && entry.generalizationGap !== undefined ? Number(entry.generalizationGap) : NaN;

                if (isFinite(cvM)) {
                    allVals.push(cvM - cvS, cvM + cvS);
                    cvDots.push({
                        value: [cvM, i],
                        model: m.model,
                        modelLabel: m.modelLabel || m.model,
                        cvMean: cvM,
                        cvSD: cvS,
                        holdout: isFinite(hoV) ? hoV : null,
                        gap: isFinite(gap) ? gap : null
                    });
                }
                if (isFinite(hoV)) {
                    allVals.push(hoV);
                    holdoutDots.push({
                        value: [hoV, i],
                        model: m.model,
                        modelLabel: m.modelLabel || m.model,
                        cvMean: isFinite(cvM) ? cvM : null,
                        cvSD: cvS,
                        holdout: hoV,
                        gap: isFinite(gap) ? gap : null
                    });
                }
                if (isFinite(cvM)) {
                    customConnectors.push([
                        i,
                        cvM,
                        cvM - cvS,
                        cvM + cvS,
                        isFinite(hoV) ? hoV : cvM,
                        isFinite(hoV) ? 1 : 0,
                        isFinite(gap) ? gap : 0
                    ]);
                }
            }

            if (allVals.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var minV = Math.min.apply(null, allVals);
            var maxV = Math.max.apply(null, allVals);
            var pad = (maxV - minV) > 1e-6 ? (maxV - minV) * 0.12 : Math.max(0.03, Math.abs(minV) * 0.05);

            var self = this;
            var trainCvSeriesLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.train_cv_mean_sd_series");
            var holdoutSeriesLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_test_score");
            var trainCvMeanSdLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.train_cv_mean_sd_label");
            var holdoutScoreTitleLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holdout_test_score_label");
            var genGapLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.generalization_gap_label");
            var formatTooltip = function(param) {
                var d = param.data || {};
                var gapNum = Number(d.gap);
                var statusTxt = !isFinite(gapNum)
                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_unavailable")
                    : gapNum > 0.12
                        ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_overfit")
                        : Math.abs(gapNum) <= 0.05
                            ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_calibrated")
                            : gapNum < 0
                                ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_outperforms")
                                : self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_moderate");
                return [
                    "<strong>" + escapeHtml(d.modelLabel || d.model) + "</strong>",
                    escapeHtml(trainCvMeanSdLabel) + " <strong>" + escapeHtml(fmtNum(d.cvMean, 4)) + " +/- " + escapeHtml(fmtNum(d.cvSD, 4)) + "</strong>",
                    escapeHtml(holdoutScoreTitleLabel) + " <strong>" + escapeHtml(fmtNum(d.holdout, 4)) + "</strong>",
                    escapeHtml(genGapLabel) + " <strong>" + escapeHtml(fmtSigned(d.gap, 4)) + "</strong>",
                    escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.status_label", { status: statusTxt }))
                ].join("<br/>");
            };

            var opt = {
                animationDuration: 260,
                grid: { left: 122, right: 34, top: 38, bottom: 46, containLabel: false },
                legend: {
                    top: 4,
                    data: [trainCvSeriesLabel, holdoutSeriesLabel],
                    textStyle: { color: "#334155", fontSize: 12 }
                },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 }
                },
                xAxis: {
                    type: "value",
                    min: Number((minV - pad).toFixed(4)),
                    max: Number((maxV + pad).toFixed(4)),
                    name: this.metricDisplayLabel,
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: { fontWeight: "bold", color: "#334155", fontSize: 12 },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                yAxis: {
                    type: "category",
                    data: categories,
                    axisLabel: { color: "#0f172a", fontWeight: 700, fontSize: 12 }
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.gap_cv_sd_series"),
                        type: "custom",
                        silent: true,
                        z: 2,
                        renderItem: function(params, api) {
                            var yIdx = api.value(0);
                            var cvMeanVal = api.value(1);
                            var sdLo = api.value(2);
                            var sdHi = api.value(3);
                            var hoVal = api.value(4);
                            var hasHo = api.value(5) === 1;
                            var gapVal = api.value(6);

                            var pMean = api.coord([cvMeanVal, yIdx]);
                            var pLo = api.coord([sdLo, yIdx]);
                            var pHi = api.coord([sdHi, yIdx]);
                            var pHo = api.coord([hoVal, yIdx]);

                            var children = [
                                {
                                    type: "line",
                                    shape: { x1: pLo[0], y1: pLo[1], x2: pHi[0], y2: pHi[1] },
                                    style: { stroke: "#93c5fd", lineWidth: 5, opacity: 0.55 }
                                }
                            ];
                            if (hasHo) {
                                var gapStroke = gapVal > 0.12 ? "#dc2626" : Math.abs(gapVal) > 0.06 ? "#d97706" : "#0d9488";
                                children.push({
                                    type: "line",
                                    shape: { x1: pMean[0], y1: pMean[1], x2: pHo[0], y2: pHo[1] },
                                    style: { stroke: gapStroke, lineWidth: 2.6 }
                                });
                            }
                            return {
                                type: "group",
                                children: children
                            };
                        },
                        data: customConnectors
                    },
                    {
                        name: trainCvSeriesLabel,
                        type: "scatter",
                        symbol: "circle",
                        symbolSize: 11,
                        z: 5,
                        itemStyle: { color: "#2563eb", borderColor: "#ffffff", borderWidth: 1.5 },
                        tooltip: { formatter: formatTooltip },
                        data: cvDots
                    },
                    {
                        name: holdoutSeriesLabel,
                        type: "scatter",
                        symbol: "diamond",
                        symbolSize: 13,
                        z: 6,
                        itemStyle: { color: "#059669", borderColor: "#ffffff", borderWidth: 1.5 },
                        tooltip: { formatter: formatTooltip },
                        data: holdoutDots
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderPairwiseHeatmap: function(chart) {
            var metricKey = this.resolvedMetric;
            var sortedModels = this.getSortedModelsForMetric(metricKey);
            var names = sortedModels.map(function(m) {
                return m.model;
            });
            var rows = this.activePairwiseRows;
            var pairLookup = Object.create(null);

            var maxAbs = 0.01;
            for (var r = 0; r < rows.length; r++) {
                var pw = rows[r];
                var keyAB = pw.modelA + "||" + pw.modelB;
                var keyBA = pw.modelB + "||" + pw.modelA;
                pairLookup[keyAB] = {
                    meanDiff: Number(pw.meanDiff),
                    medianDiff: Number(pw.medianDiff),
                    ciLower: Number(pw.ciLower),
                    ciUpper: Number(pw.ciUpper),
                    pairedTPVal: Number(pw.pairedTPVal),
                    wilcoxPVal: Number(pw.wilcoxPVal),
                    holmPVal: Number(pw.holmPVal),
                    nFolds: pw.nFolds
                };
                pairLookup[keyBA] = {
                    meanDiff: -Number(pw.meanDiff),
                    medianDiff: -Number(pw.medianDiff),
                    ciLower: -Number(pw.ciUpper),
                    ciUpper: -Number(pw.ciLower),
                    pairedTPVal: Number(pw.pairedTPVal),
                    wilcoxPVal: Number(pw.wilcoxPVal),
                    holmPVal: Number(pw.holmPVal),
                    nFolds: pw.nFolds
                };
                if (isFinite(Number(pw.meanDiff)) && Math.abs(Number(pw.meanDiff)) > maxAbs) {
                    maxAbs = Math.abs(Number(pw.meanDiff));
                }
            }

            var heatData = [];
            for (var yi = 0; yi < names.length; yi++) {
                var rowModel = names[yi];
                for (var xi = 0; xi < names.length; xi++) {
                    var colModel = names[xi];
                    if (xi === yi) {
                        heatData.push({
                            value: [xi, yi, 0],
                            isDiag: true,
                            rowModel: rowModel,
                            colModel: colModel,
                            cellLabel: "-"
                        });
                    } else {
                        var cell = pairLookup[rowModel + "||" + colModel] || null;
                        var diffV = cell && isFinite(cell.meanDiff) ? cell.meanDiff : 0;
                        var stars = cell ? sigStars(cell.holmPVal) : "";
                        heatData.push({
                            value: [xi, yi, Number(diffV.toFixed(4))],
                            isDiag: false,
                            rowModel: rowModel,
                            colModel: colModel,
                            meta: cell,
                            cellLabel: fmtSigned(diffV, 3) + stars
                        });
                    }
                }
            }

            var self = this;
            var selfRefLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.self_reference");
            var meanFoldDiffLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.mean_fold_diff_label");
            var pairedCiLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.paired_ci_95_label");
            var pairedTLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.paired_t_p_label");
            var wilcoxonLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.wilcoxon_p_label");
            var holmAdjLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.holm_adj_p_label");

            var opt = {
                animationDuration: 240,
                grid: { left: 112, right: 78, top: 24, bottom: 54, containLabel: false },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(param) {
                        var d = param.data || {};
                        if (d.isDiag) {
                            return "<strong>" + escapeHtml(d.rowModel) + "</strong> " + escapeHtml(selfRefLabel);
                        }
                        var meta = d.meta || {};
                        var foldCount = Number(meta.nFolds || 0);
                        return [
                            "<strong>" + escapeHtml(d.rowModel) + " &minus; " + escapeHtml(d.colModel) + "</strong> " + escapeHtml(self.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.paired_folds_paren", foldCount, { count: foldCount })),
                            escapeHtml(meanFoldDiffLabel) + " <strong>" + escapeHtml(fmtSigned(meta.meanDiff, 4)) + "</strong>",
                            escapeHtml(pairedCiLabel) + " [" + escapeHtml(fmtNum(meta.ciLower, 4)) + ", " + escapeHtml(fmtNum(meta.ciUpper, 4)) + "]",
                            escapeHtml(pairedTLabel) + " " + escapeHtml(fmtPVal(meta.pairedTPVal)),
                            escapeHtml(wilcoxonLabel) + " " + escapeHtml(fmtPVal(meta.wilcoxPVal)),
                            escapeHtml(holmAdjLabel) + " <strong>" + escapeHtml(fmtPVal(meta.holmPVal)) + escapeHtml(sigStars(meta.holmPVal)) + "</strong>"
                        ].join("<br/>");
                    }
                },
                xAxis: {
                    type: "category",
                    data: names,
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.col_model_b"),
                    nameLocation: "middle",
                    nameGap: 32,
                    nameTextStyle: { fontWeight: "bold", color: "#475569" },
                    axisLabel: { color: "#0f172a", fontWeight: 700, fontSize: 11.5 },
                    splitArea: { show: true }
                },
                yAxis: {
                    type: "category",
                    data: names,
                    inverse: true,
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.row_model_a"),
                    axisLabel: { color: "#0f172a", fontWeight: 700, fontSize: 11.5 },
                    splitArea: { show: true }
                },
                visualMap: {
                    dimension: 2,
                    min: -Number(maxAbs.toFixed(4)),
                    max: Number(maxAbs.toFixed(4)),
                    calculable: false,
                    text: ["+" + maxAbs.toFixed(3), "-" + maxAbs.toFixed(3)],
                    orient: "vertical",
                    right: 6,
                    top: "center",
                    itemHeight: 130,
                    itemWidth: 12,
                    inRange: {
                        color: this.isLowerBetter
                            ? ["#1d4ed8", "#93c5fd", "#f8fafc", "#fca5a5", "#dc2626"]
                            : ["#dc2626", "#fca5a5", "#f8fafc", "#93c5fd", "#1d4ed8"]
                    },
                    textStyle: { color: "#475569", fontSize: 11 }
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.mean_fold_diff_series"),
                        type: "heatmap",
                        data: heatData,
                        label: {
                            show: names.length <= 10,
                            color: "#0f172a",
                            fontWeight: 700,
                            fontSize: names.length <= 5 ? 12 : 10.5,
                            formatter: function(p) {
                                return p.data && p.data.cellLabel ? p.data.cellLabel : "";
                            }
                        },
                        itemStyle: {
                            borderColor: "#ffffff",
                            borderWidth: 2
                        }
                    }
                ]
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderTuningCurve: function(chart) {
            var tp = this.activeTuningProfile;
            if (!tp || !tp.metrics) {
                chart.clear();
                this.hasChartData = false;
                return;
            }
            var metricKey = tp.metrics[this.resolvedMetric] ? this.resolvedMetric : Object.keys(tp.metrics)[0];
            var mSeries = tp.metrics[metricKey];
            if (!mSeries || !Array.isArray(mSeries.means) || mSeries.means.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var labels = Array.isArray(tp.gridLabels) ? tp.gridLabels : [];
            var means = mSeries.means;
            var sds = Array.isArray(mSeries.sds) ? mSeries.sds : [];
            var isBestArr = Array.isArray(tp.isBest) ? tp.isBest : [];

            var lineData = [];
            var errorWhiskers = [];
            var bestPoints = [];
            var allY = [];

            for (var i = 0; i < means.length; i++) {
                var mv = Number(means[i]);
                var sv = isFinite(Number(sds[i])) ? Number(sds[i]) : 0;
                if (!isFinite(mv)) {
                    lineData.push(null);
                    continue;
                }
                var isBest = Boolean(isBestArr[i]);
                allY.push(mv - sv, mv + sv);
                lineData.push({
                    value: mv,
                    sd: sv,
                    gridLabel: labels[i] || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.grid_fallback", { index: i + 1 }),
                    isBest: isBest
                });
                errorWhiskers.push([i, mv - sv, mv + sv]);
                if (isBest) {
                    bestPoints.push({
                        value: [i, mv],
                        sd: sv,
                        gridLabel: labels[i] || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.grid_fallback", { index: i + 1 })
                    });
                }
            }

            if (allY.length === 0) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var minY = Math.min.apply(null, allY);
            var maxY = Math.max.apply(null, allY);
            var padY = (maxY - minY) > 1e-6 ? (maxY - minY) * 0.14 : Math.max(0.02, Math.abs(minY) * 0.05);
            var fullM = this.getMetricFullLabel(metricKey);
            var mLabel = fullM !== metricKey || Object.prototype.hasOwnProperty.call(METRIC_FULL_LABEL_KEYS, metricKey) ? fullM + " (" + metricKey + ")" : metricKey;
            var gridCvMeanLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.grid_cv_mean");
            var winningBestTuneLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.winning_best_tune");
            var gridConfigLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.grid_config_label");

            var opt = {
                animationDuration: 260,
                grid: { left: 68, right: 28, top: 38, bottom: labels.length > 8 ? 78 : 54, containLabel: false },
                legend: {
                    top: 4,
                    data: [gridCvMeanLabel, winningBestTuneLabel],
                    textStyle: { color: "#334155", fontSize: 12 }
                },
                tooltip: {
                    trigger: "axis",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) return "";
                        var p0 = null;
                        for (var k = 0; k < params.length; k++) {
                            if (params[k].seriesName === gridCvMeanLabel) {
                                p0 = params[k];
                                break;
                            }
                        }
                        if (!p0) p0 = params[0];
                        var d = p0.data || {};
                        return [
                            "<strong>" + escapeHtml(tp.model) + "</strong>" + (d.isBest ? " &middot; <span style=\"color:#fde047\">" + escapeHtml(winningBestTuneLabel) + "</span>" : ""),
                            escapeHtml(gridConfigLabel) + " <strong>" + escapeHtml(d.gridLabel || p0.axisValue) + "</strong>",
                            escapeHtml(mLabel) + ": <strong>" + escapeHtml(fmtNum(d.value, 4)) + " +/- " + escapeHtml(fmtNum(d.sd, 4)) + "</strong>"
                        ].join("<br/>");
                    }
                },
                xAxis: {
                    type: "category",
                    data: labels,
                    axisLabel: {
                        color: "#334155",
                        fontSize: 11,
                        rotate: labels.length > 6 ? 24 : 0,
                        interval: labels.length > 18 ? "auto" : 0
                    }
                },
                yAxis: {
                    type: "value",
                    min: Number((minY - padY).toFixed(4)),
                    max: Number((maxY + padY).toFixed(4)),
                    name: mLabel,
                    nameTextStyle: { fontWeight: "bold", color: "#334155" },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.charts.cv_sd_series"),
                        type: "custom",
                        silent: true,
                        z: 2,
                        renderItem: function(params, api) {
                            var xIdx = api.value(0);
                            var lo = api.coord([xIdx, api.value(1)]);
                            var hi = api.coord([xIdx, api.value(2)]);
                            return {
                                type: "group",
                                children: [
                                    {
                                        type: "line",
                                        shape: { x1: lo[0], y1: lo[1], x2: hi[0], y2: hi[1] },
                                        style: { stroke: "#93c5fd", lineWidth: 2 }
                                    },
                                    {
                                        type: "line",
                                        shape: { x1: lo[0] - 4, y1: lo[1], x2: lo[0] + 4, y2: lo[1] },
                                        style: { stroke: "#93c5fd", lineWidth: 1.8 }
                                    },
                                    {
                                        type: "line",
                                        shape: { x1: hi[0] - 4, y1: hi[1], x2: hi[0] + 4, y2: hi[1] },
                                        style: { stroke: "#93c5fd", lineWidth: 1.8 }
                                    }
                                ]
                            };
                        },
                        data: errorWhiskers
                    },
                    {
                        name: gridCvMeanLabel,
                        type: "line",
                        smooth: false,
                        symbol: "circle",
                        symbolSize: 7,
                        z: 4,
                        lineStyle: { color: "#2563eb", width: 2.4 },
                        itemStyle: { color: "#2563eb", borderColor: "#ffffff", borderWidth: 1.2 },
                        data: lineData
                    },
                    {
                        name: winningBestTuneLabel,
                        type: "scatter",
                        symbol: "diamond",
                        symbolSize: 15,
                        z: 6,
                        itemStyle: { color: "#d97706", borderColor: "#fde047", borderWidth: 1.8 },
                        data: bestPoints
                    }
                ]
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
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.messages.export_svg_warning"));
                return;
            }
            var slug = (this.chartTitle || "model_benchmark")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "_")
                .replace(/^_+|_+$/g, "");
            triggerBlobDownload(new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" }), (slug || "model_benchmark") + ".svg");
        },
        handleTogglePin: function() {
            var self = this;
            if (this.isPinned) {
                unpinFigure(this.pinSignature).then(function() {
                    self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.messages.unpinned_info"));
                });
                return;
            }
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.messages.no_chart_to_pin"));
                return;
            }
            pinFigure({
                signature: this.pinSignature,
                stage: "exploration_summary",
                title: this.chartTitle,
                subtitle: this.chartSubtitle,
                svgText: svgXml,
                caption: this.chartTitle + (this.chartSubtitle ? " - " + this.chartSubtitle : "")
            })
                .then(function() {
                    self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.messages.pinned_success"));
                })
                .catch(function(err) {
                    self.$message.warning((err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.summaryTab.interactive.messages.pin_failed"));
                });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.summary-interactive-card {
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

.tuning-model-select {
    width: 170px;
    max-width: 100%;
}

.echarts-canvas {
    width: 100%;
    min-height: 390px;

    &.is-pairwise-heatmap {
        min-height: 350px;
    }
}

.mini-panel-caption {
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
    margin-bottom: 6px;
}

.pairwise-empty-box {
    padding: 32px 16px;
    text-align: center;
    font-size: 13px;
    color: #64748b;
    background: #f8fafc;
    border-radius: 8px;
    border: 1px dashed #cbd5e1;
}

.pairwise-table-wrap {
    margin-top: 12px;
}

.pairwise-table-heading {
    font-size: 12.5px;
    font-weight: 700;
    color: #1e293b;
    margin-bottom: 6px;
}

.vs-muted {
    color: #64748b;
    font-size: 11.5px;
}

.diff-pill {
    display: inline-block;
    padding: 1px 8px;
    border-radius: 999px;
    font-weight: 700;
    font-size: 11.5px;

    &.is-pos {
        background: #dbeafe;
        color: #1e40af;
    }
    &.is-neg {
        background: #fee2e2;
        color: #991b1b;
    }
    &.is-neutral {
        background: #f1f5f9;
        color: #475569;
    }
}

@media (max-width: 768px) {
    .echarts-canvas {
        min-height: 330px;
    }
}
</style>
