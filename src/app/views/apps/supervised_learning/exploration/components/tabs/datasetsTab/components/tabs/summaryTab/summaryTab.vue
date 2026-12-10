<template>
    <div class="summaryTab-container">
        <div v-if="!isTabDisabled">
            <!-- Unified Top Benchmark & CV Diagnostics Toolbar -->
            <div class="summary-toolbar-card">
                <div class="summary-top-row">
                    <div class="summary-metric-bar">
                        <span class="bar-eyebrow">Metric:</span>
                        <div class="metric-pills-wrap" role="tablist" aria-label="Benchmark evaluation metrics">
                            <button
                                v-for="mItem in availableMetricOptions"
                                :key="mItem.key"
                                type="button"
                                class="metric-pill-btn"
                                :class="{ 'is-active': effectiveActiveMetric === mItem.key }"
                                @click="activeMetric = mItem.key"
                            >
                                <span>{{ mItem.shortLabel }}</span>
                            </button>
                        </div>
                    </div>

                    <div class="summary-global-actions">
                        <el-radio-group v-model="stageView" size="mini" class="stage-view-switcher">
                            <el-radio-button label="interactive">Interactive</el-radio-button>
                            <el-radio-button label="publication">Publication</el-radio-button>
                            <el-radio-button label="split">Split</el-radio-button>
                        </el-radio-group>

                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="loading"
                            title="Recompute cross-validation benchmark & diagnostics on R server"
                            @click="redrawImage(true)"
                        >
                            Refresh
                        </el-button>
                    </div>
                </div>

                <!-- Interactive View Pills -->
                <div class="summary-views-row" role="tablist" aria-label="Benchmark diagnostic views">
                    <button
                        v-for="vDef in viewDefinitions"
                        :key="vDef.key"
                        type="button"
                        class="summary-view-pill"
                        :class="{
                            'is-active': activeView === vDef.key,
                            'is-disabled': vDef.disabled
                        }"
                        :disabled="vDef.disabled"
                        :title="vDef.hint || vDef.subtitle"
                        @click="handleSelectView(vDef)"
                    >
                        <i :class="vDef.icon" class="view-pill-icon" aria-hidden="true"></i>
                        <span class="view-pill-title">{{ vDef.title }}</span>
                        <span v-if="vDef.badge" class="view-pill-badge">{{ vDef.badge }}</span>
                    </button>
                </div>
            </div>

            <!-- 4 Benchmark KPI Cards -->
            <div v-if="kpiCards.length > 0" class="summary-kpi-grid">
                <div
                    v-for="(card, idx) in kpiCards"
                    :key="'sum-kpi-' + idx"
                    class="summary-kpi-card"
                    :class="card.tone ? 'is-' + card.tone : ''"
                >
                    <div class="kpi-eyebrow">{{ card.eyebrow }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value" :title="card.value">{{ card.value }}</span>
                        <span v-if="card.badge" class="kpi-badge">{{ card.badge }}</span>
                    </div>
                    <div class="kpi-sub">{{ card.subtitle }}</div>
                </div>
            </div>

            <!-- Main Visualization Stage: Interactive | Publication | Split -->
            <div
                class="summary-stage-grid"
                :class="{ 'is-split': stageView === 'split' }"
                v-loading="loading && stageView === 'interactive' && Boolean(structuredData)"
                element-loading-text="Updating cross-validation benchmark diagnostics..."
            >
                <div v-if="stageView === 'interactive' || stageView === 'split'" class="stage-col">
                    <summary-interactive-chart
                        v-if="structuredData && enrichedModelsSummary.length > 0"
                        :structured="structuredData"
                        :models-list="enrichedModelsSummary"
                        :active-metric="effectiveActiveMetric"
                        :active-view="activeView"
                        :outcome-mode="effectiveOutcomeMode"
                        :queue-id="effectiveQueueId"
                        :resample-id="selectedFeatureSetId"
                    ></summary-interactive-chart>

                    <plot-viewer
                        v-else
                        src=""
                        title="Model Benchmark & CV Diagnostics"
                        :loading="loading"
                        loading-text="Computing cross-validation fold diagnostics..."
                        :error-message="errorMessage"
                        empty-title="No CV benchmark data loaded yet"
                        empty-description="Select at least one trained model in Step 2 to inspect CV fold distributions, holdout generalization gap, and tuning profiles."
                        empty-icon="el-icon-data-board"
                        :show-empty-action="selectedModelsIDs.length >= minRequiredModels"
                        empty-action-text="Compute Benchmark"
                        @cancel="cancelSummaryRequest"
                        @generate="handleFetchSummaryPlots(false)"
                    ></plot-viewer>
                </div>

                <div v-if="stageView === 'publication' || stageView === 'split'" class="stage-col">
                    <plot-viewer
                        :src="boxplotUrl"
                        title="Publication Cross-Validation Resampling Boxplot"
                        filename="summaryTab_boxplot"
                        alt="Comparison of model cross-validation performance distributions"
                        :loading="loading"
                        loading-text="Rendering publication model benchmark boxplot..."
                        :show-svg-download="hasBoxplotSvg"
                        :has-svg-listener="true"
                        stage="exploration_summary"
                        :pin-signature="publicationPinSig"
                        :resolve-svg="resolveBoxplotSvg"
                        :cached="isPlotCached"
                        :cached-at="plotCachedAt"
                        :error-message="errorMessage"
                        empty-title="No comparison plot available"
                        empty-description="Select at least one valid model to render cross-validation benchmark distributions."
                        :show-empty-action="selectedModelsIDs.length >= minRequiredModels"
                        empty-action-text="Reload plot"
                        @cancel="cancelSummaryRequest"
                        @generate="handleFetchSummaryPlots(false)"
                        @rerender="redrawImage(true)"
                        @download-svg="downloadPlotImage('boxplot')"
                    ></plot-viewer>
                </div>
            </div>

            <!-- Collapsed-by-default Raw R Console Output Drawer -->
            <el-collapse
                v-if="summaryInfo.differences || summaryInfo.summary"
                v-model="activeConsoleCollapse"
                class="raw-console-collapse"
            >
                <el-collapse-item name="rawConsole">
                    <template slot="title">
                        <div class="console-collapse-title">
                            <i class="el-icon-monitor" aria-hidden="true"></i>
                            <span>Raw R caret::resamples Console Output</span>
                            <span class="console-collapse-sub">
                                ({{ summaryInfo.differences ? "Summary & Pairwise Diffs" : "Resampling Summary" }})
                            </span>
                        </div>
                    </template>

                    <el-row type="flex" align="top" :gutter="16" class="is-responsive-wrap summary-details-row">
                        <el-col v-if="summaryInfo.differences" :xs="24" :md="differencesColSpan">
                            <div class="summary-section-header">
                                <span class="summary-section-title">Pairwise performance differences</span>
                                <el-button
                                    size="mini"
                                    round
                                    type="success"
                                    icon="el-icon-document-copy"
                                    title="Copy to clipboard"
                                    @click="copyToClipboard(summaryInfo.differences, $event)"
                                ></el-button>
                            </div>
                            <div ref="differencesOutput" class="code-output" @scroll.passive="onSummaryScroll">
                                <div class="highlight_code">{{ summaryInfo.differences }}</div>
                            </div>
                        </el-col>
                        <el-col v-if="summaryInfo.summary" :xs="24" :md="summaryColSpan">
                            <div class="summary-section-header">
                                <span class="summary-section-title">Model fitting result summaries</span>
                                <el-button
                                    size="mini"
                                    round
                                    type="success"
                                    icon="el-icon-document-copy"
                                    title="Copy to clipboard"
                                    @click="copyToClipboard(summaryInfo.summary, $event)"
                                ></el-button>
                            </div>
                            <div ref="summaryOutput" class="code-output" @scroll.passive="onSummaryScroll">
                                <div class="highlight_code">{{ summaryInfo.summary }}</div>
                            </div>
                        </el-col>
                    </el-row>
                </el-collapse-item>
            </el-collapse>
        </div>

        <div v-else>
            <el-alert
                title="Notification"
                description="Select at least one trained model in Step 2 above to inspect Cross-Validation Benchmark & Diagnostics."
                type="warning"
                style="margin-top: 12px"
                show-icon
                :closable="false"
            ></el-alert>
        </div>
    </div>
</template>

<script>
import axios from "axios";
import { fetchGraphSummary } from "@/api/plots";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, decodeBase64Utf8, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache } from "@/utils/plotCache";
import SummaryInteractiveChart from "./components/SummaryInteractiveChart";

var METRIC_SHORT_LABELS = {
    ROC: "AUROC",
    AUC: "AUROC",
    Sens: "Sens",
    Sensitivity: "Sens",
    Mean_Sensitivity: "Macro Sens",
    Spec: "Spec",
    Specificity: "Spec",
    Mean_Specificity: "Macro Spec",
    Accuracy: "Accuracy",
    Balanced_Accuracy: "Bal. Acc",
    Mean_Balanced_Accuracy: "Bal. Acc",
    Kappa: "Kappa",
    F: "F1",
    F1: "F1",
    Mean_F1: "Macro F1",
    logLoss: "LogLoss",
    LogLoss: "LogLoss",
    RMSE: "RMSE",
    Rsquared: "R-Squared",
    MAE: "MAE",
    CIndex: "C-Index",
    HazardRatio: "Hazard Ratio"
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

var CV_TO_HOLDOUT_KEYS = {
    ROC: ["PredictAUC", "AUC", "ROC"],
    AUC: ["PredictAUC", "AUC", "ROC"],
    Sens: ["Sensitivity", "Recall"],
    Sensitivity: ["Sensitivity", "Recall"],
    Mean_Sensitivity: ["Sensitivity", "Recall"],
    Spec: ["Specificity"],
    Specificity: ["Specificity"],
    Mean_Specificity: ["Specificity"],
    Accuracy: ["Accuracy"],
    Balanced_Accuracy: ["BalancedAccuracy", "Balanced Accuracy"],
    Mean_Balanced_Accuracy: ["BalancedAccuracy", "Balanced Accuracy"],
    Kappa: ["Kappa"],
    F: ["F1"],
    F1: ["F1"],
    Mean_F1: ["F1"],
    logLoss: ["PredictLogLoss", "logLoss"],
    LogLoss: ["PredictLogLoss", "LogLoss"],
    RMSE: ["RMSE"],
    Rsquared: ["Rsquared"],
    MAE: ["MAE"],
    CIndex: ["CIndex"]
};

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function arraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function(v) {
            return String(v);
        })
        .join(",");
}

function fmtNum(val, digits) {
    var n = Number(val);
    if (val === null || val === undefined || val === "" || !isFinite(n)) {
        return "-";
    }
    return n.toFixed(typeof digits === "number" ? digits : 3);
}

function fmtSigned(val, digits) {
    var n = Number(val);
    if (val === null || val === undefined || val === "" || !isFinite(n)) {
        return "-";
    }
    var d = typeof digits === "number" ? digits : 3;
    return (n >= 0 ? "+" : "") + n.toFixed(d);
}

function formatDurationShort(msVal) {
    var ms = Number(msVal);
    if (!isFinite(ms) || ms <= 0) {
        return "N/A";
    }
    if (ms < 1000) {
        return Math.round(ms) + " ms";
    }
    var sec = ms / 1000;
    if (sec < 60) {
        return sec.toFixed(1) + " s";
    }
    var mins = Math.floor(sec / 60);
    var remSec = Math.round(sec % 60);
    return mins + "m " + remSec + "s";
}

var EMPTY_INFO = Object.freeze({
    summary: "",
    differences: ""
});

export default {
    name: "summaryTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer: PlotViewer,
        SummaryInteractiveChart: SummaryInteractiveChart
    },
    props: {
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        },
        isActive: {
            type: Boolean,
            default: true
        },
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        },
        selectedModels: {
            type: Array,
            default: function() {
                return [];
            }
        },
        selectedResample: {
            type: Object,
            default: function() {
                return {};
            }
        }
    },
    data: function() {
        return {
            loading: false,
            boxplotUrl: "",
            hasBoxplotSvg: false,
            isPlotCached: false,
            plotCachedAt: 0,
            errorMessage: "",
            summaryInfo: EMPTY_INFO,
            structuredData: null,
            activeMetric: "",
            activeView: "folds",
            stageView: "interactive",
            activeConsoleCollapse: []
        };
    },
    computed: {
        effectiveQueueId: function() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID) || 0;
        },
        effectiveOutcomeMode: function() {
            if (this.structuredData && this.structuredData.outcomeMode) {
                return String(this.structuredData.outcomeMode);
            }
            return this.outcomeMode || "classification";
        },
        differencesColSpan: function() {
            return this.summaryInfo.summary ? 12 : 24;
        },
        summaryColSpan: function() {
            return this.summaryInfo.differences ? 12 : 24;
        },
        selectedOutcomeOptions: {
            get: function() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set: function(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            }
        },
        selectedOutcomeOptionsIDs: {
            get: function() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set: function(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            }
        },
        selectedFeatureSetId: {
            get: function() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set: function(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            }
        },
        selectedModelsIDs: {
            get: function() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set: function(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            }
        },
        minRequiredModels: function() {
            return 1;
        },
        availableMetricOptions: function() {
            var raw = this.structuredData && Array.isArray(this.structuredData.metrics)
                ? this.structuredData.metrics
                : [];
            if (raw.length === 0) {
                if (this.effectiveOutcomeMode === "regression") {
                    raw = ["RMSE", "Rsquared", "MAE"];
                } else if (this.effectiveOutcomeMode === "survival") {
                    raw = ["CIndex"];
                } else {
                    raw = ["ROC", "Sens", "Spec"];
                }
            }
            var out = [];
            for (var i = 0; i < raw.length; i++) {
                var k = String(raw[i]);
                out.push({
                    key: k,
                    shortLabel: METRIC_SHORT_LABELS[k] || k
                });
            }
            return out;
        },
        effectiveActiveMetric: function() {
            var opts = this.availableMetricOptions;
            for (var i = 0; i < opts.length; i++) {
                if (opts[i].key === this.activeMetric) {
                    return this.activeMetric;
                }
            }
            if (this.structuredData && this.structuredData.primaryMetric) {
                return String(this.structuredData.primaryMetric);
            }
            return opts.length > 0 ? opts[0].key : "ROC";
        },
        hasTuningProfiles: function() {
            if (!this.structuredData || !Array.isArray(this.structuredData.tuningProfiles)) {
                return false;
            }
            return this.structuredData.tuningProfiles.some(function(tp) {
                return Boolean(tp && tp.nGridPoints > 1);
            });
        },
        enrichedModelsSummary: function() {
            if (!this.structuredData || !Array.isArray(this.structuredData.modelsSummary)) {
                return [];
            }
            var propById = Object.create(null);
            var propByName = Object.create(null);
            var propModels = Array.isArray(this.selectedModels) ? this.selectedModels : [];
            for (var i = 0; i < propModels.length; i++) {
                var pm = propModels[i];
                if (!pm || typeof pm !== "object") continue;
                if (pm.modelID) propById[String(pm.modelID)] = pm;
                if (pm.modelName) propByName[String(pm.modelName)] = pm;
            }

            var rawList = this.structuredData.modelsSummary;
            var out = [];
            for (var j = 0; j < rawList.length; j++) {
                var item = rawList[j];
                if (!item || typeof item !== "object") continue;
                var match = (item.modelID && propById[String(item.modelID)]) || propByName[String(item.model)] || null;
                var cloned = Object.assign({}, item);

                if ((cloned.processingTimeMs === null || cloned.processingTimeMs === undefined) && match && match.processing_time) {
                    var pt = Number(match.processing_time);
                    if (isFinite(pt) && pt > 0) {
                        cloned.processingTimeMs = pt;
                    }
                }

                var nextByMetric = {};
                var bmKeys = item.byMetric && typeof item.byMetric === "object" ? Object.keys(item.byMetric) : [];
                for (var k = 0; k < bmKeys.length; k++) {
                    var mk = bmKeys[k];
                    var mEntry = Object.assign({}, item.byMetric[mk]);
                    if ((mEntry.holdout === null || mEntry.holdout === undefined) && match && match.performance) {
                        var cands = CV_TO_HOLDOUT_KEYS[mk] || [mk];
                        for (var ci = 0; ci < cands.length; ci++) {
                            var candVal = match.performance[cands[ci]];
                            if (candVal !== undefined && candVal !== null && candVal !== "" && isFinite(Number(candVal))) {
                                mEntry.holdout = Number(candVal);
                                break;
                            }
                        }
                    }
                    if (
                        (mEntry.generalizationGap === null || mEntry.generalizationGap === undefined) &&
                        mEntry.holdout !== null &&
                        mEntry.holdout !== undefined &&
                        mEntry.mean !== null &&
                        mEntry.mean !== undefined
                    ) {
                        var low = Boolean(LOWER_BETTER_MAP[mk]);
                        mEntry.generalizationGap = low
                            ? Number(mEntry.holdout) - Number(mEntry.mean)
                            : Number(mEntry.mean) - Number(mEntry.holdout);
                    }
                    nextByMetric[mk] = mEntry;
                }
                cloned.byMetric = nextByMetric;

                var primKey = this.structuredData.primaryMetric || this.effectiveActiveMetric;
                if (nextByMetric[primKey]) {
                    if (cloned.holdoutScore === null || cloned.holdoutScore === undefined) {
                        cloned.holdoutScore = nextByMetric[primKey].holdout;
                    }
                    if (cloned.generalizationGap === null || cloned.generalizationGap === undefined) {
                        cloned.generalizationGap = nextByMetric[primKey].generalizationGap;
                    }
                }
                out.push(cloned);
            }
            return out;
        },
        viewDefinitions: function() {
            var count = this.enrichedModelsSummary.length;
            var isSurv = this.effectiveOutcomeMode === "survival";
            var views = [
                {
                    key: "folds",
                    icon: "el-icon-s-data",
                    title: isSurv ? "Concordance Benchmark" : "CV Fold Distributions",
                    subtitle: "Per-fold boxplot & individual fold dots",
                    disabled: false,
                    badge: count > 0 ? count + (count === 1 ? " model" : " models") : ""
                },
                {
                    key: "gap",
                    icon: "el-icon-odometer",
                    title: "Train CV vs. Holdout Gap",
                    subtitle: "Overfitting & generalization check",
                    disabled: false,
                    badge: ""
                },
                {
                    key: "pairwise",
                    icon: "el-icon-s-grid",
                    title: "Pairwise Significance",
                    subtitle: "Paired t-test, Wilcoxon & Holm p",
                    disabled: isSurv || count < 2,
                    badge: count >= 2 && !isSurv ? (count * (count - 1)) / 2 + " pairs" : "2+ models",
                    hint: isSurv
                        ? "Survival concordance models do not store paired caret CV folds"
                        : count < 2
                            ? "Select 2 or more models in Step 2 to run paired significance tests"
                            : ""
                }
            ];
            if (this.hasTuningProfiles) {
                views.push({
                    key: "tuning",
                    icon: "el-icon-set-up",
                    title: "Tuning Profiles",
                    subtitle: "Hyperparameter grid CV curve",
                    disabled: false,
                    badge: this.structuredData.tuningProfiles.length + " tuned"
                });
            }
            return views;
        },
        kpiCards: function() {
            var list = this.enrichedModelsSummary;
            if (list.length === 0) {
                return [];
            }
            var metricKey = this.effectiveActiveMetric;
            var low = Boolean(LOWER_BETTER_MAP[metricKey]);
            var mShort = METRIC_SHORT_LABELS[metricKey] || metricKey;

            // Rank models on active metric
            var ranked = [];
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                var bm = m.byMetric && m.byMetric[metricKey] ? m.byMetric[metricKey] : null;
                var meanV = bm && bm.mean !== null && bm.mean !== undefined ? Number(bm.mean) : NaN;
                if (!isFinite(meanV)) continue;
                ranked.push({
                    model: m.model,
                    modelLabel: m.modelLabel || m.model,
                    processingTimeMs: m.processingTimeMs,
                    mean: meanV,
                    sd: bm.sd !== null && bm.sd !== undefined ? Number(bm.sd) : 0,
                    iqr: bm.iqr !== null && bm.iqr !== undefined ? Number(bm.iqr) : 0,
                    nFolds: bm.nFolds || m.nFolds || 1,
                    holdout: bm.holdout !== null && bm.holdout !== undefined ? Number(bm.holdout) : NaN,
                    gap: bm.generalizationGap !== null && bm.generalizationGap !== undefined ? Number(bm.generalizationGap) : NaN,
                    hazardRatio: m.hazardRatio,
                    logRankPValue: m.logRankPValue
                });
            }
            if (ranked.length === 0) {
                return [];
            }
            ranked.sort(function(a, b) {
                return low ? a.mean - b.mean : b.mean - a.mean;
            });

            var leader = ranked[0];

            // Card 1: #1 CV Benchmark Leader
            var card1 = {
                eyebrow: "#1 CV Benchmark Leader (" + mShort + ")",
                value: leader.model,
                badge: isFinite(leader.holdout) ? "Holdout " + fmtNum(leader.holdout, 3) : mShort + " " + fmtNum(leader.mean, 3),
                tone: "pos",
                subtitle: this.effectiveOutcomeMode === "survival"
                    ? "Train C-Index " + fmtNum(leader.mean, 3) + (leader.hazardRatio != null ? " · HR " + fmtNum(leader.hazardRatio, 2) : "")
                    : "CV Mean " + fmtNum(leader.mean, 3) + " +/- " + fmtNum(leader.sd, 3) + " across " + leader.nFolds + " folds"
            };

            // Card 2: Train-vs-Holdout Generalization
            var withGap = ranked.filter(function(r) {
                return isFinite(r.gap);
            });
            var card2;
            if (withGap.length > 0) {
                var worstOverfit = withGap[0];
                var bestCalibrated = withGap[0];
                for (var g = 1; g < withGap.length; g++) {
                    if (withGap[g].gap > worstOverfit.gap) {
                        worstOverfit = withGap[g];
                    }
                    if (Math.abs(withGap[g].gap) < Math.abs(bestCalibrated.gap)) {
                        bestCalibrated = withGap[g];
                    }
                }
                var isOverfit = worstOverfit.gap > 0.12;
                card2 = {
                    eyebrow: "Train-vs-Holdout Generalization",
                    value: isOverfit ? worstOverfit.model + " (" + fmtSigned(worstOverfit.gap, 3) + ")" : fmtSigned(bestCalibrated.gap, 3) + " gap",
                    badge: isOverfit ? "Overfit Warning" : "Well-Calibrated",
                    tone: isOverfit ? "warn" : "pos",
                    subtitle: isOverfit
                        ? "CV exceeds holdout test by > 0.12 on " + worstOverfit.model + " (tightest: " + bestCalibrated.model + " " + fmtSigned(bestCalibrated.gap, 3) + ")"
                        : "Tightest calibration: " + bestCalibrated.model + " (CV " + fmtNum(bestCalibrated.mean, 3) + " vs. Holdout " + fmtNum(bestCalibrated.holdout, 3) + ")"
                };
            } else {
                card2 = {
                    eyebrow: "Train-vs-Holdout Generalization",
                    value: "CV Only",
                    badge: mShort,
                    tone: "neutral",
                    subtitle: "No direct holdout counterpart recorded for " + metricKey
                };
            }

            // Card 3: Fold-to-Fold Stability
            var card3;
            if (this.effectiveOutcomeMode === "survival") {
                card3 = {
                    eyebrow: "Survival Risk Stratification",
                    value: leader.hazardRatio != null ? "HR " + fmtNum(leader.hazardRatio, 2) : leader.model,
                    badge: leader.logRankPValue != null ? "p = " + (leader.logRankPValue < 0.001 ? leader.logRankPValue.toExponential(1) : fmtNum(leader.logRankPValue, 4)) : "Cox / Surv",
                    tone: leader.logRankPValue != null && leader.logRankPValue < 0.05 ? "pos" : "neutral",
                    subtitle: "Holdout log-rank separation for top concordance model " + leader.model
                };
            } else {
                var mostStable = ranked[0];
                for (var s = 1; s < ranked.length; s++) {
                    var scoreS = ranked[s].iqr + ranked[s].sd;
                    var scoreBest = mostStable.iqr + mostStable.sd;
                    if (scoreS < scoreBest) {
                        mostStable = ranked[s];
                    }
                }
                card3 = {
                    eyebrow: "Fold-to-Fold Stability",
                    value: mostStable.model,
                    badge: "IQR " + fmtNum(mostStable.iqr, 3),
                    tone: mostStable.sd <= 0.08 ? "pos" : "neutral",
                    subtitle: "Lowest dispersion across CV splits (SD = " + fmtNum(mostStable.sd, 3) + ", Mean = " + fmtNum(mostStable.mean, 3) + ")"
                };
            }

            // Card 4: Pareto Speed-vs-Score
            var withTime = ranked.filter(function(r) {
                return r.processingTimeMs !== null && r.processingTimeMs !== undefined && isFinite(Number(r.processingTimeMs)) && Number(r.processingTimeMs) > 0;
            });
            var card4;
            if (withTime.length > 0) {
                var bestVal = leader.mean;
                var worstVal = ranked[ranked.length - 1].mean;
                var span = Math.abs(bestVal - worstVal);
                var tol = span > 1e-6 ? span * 0.35 : Math.max(0.03, Math.abs(bestVal) * 0.05);
                var paretoCandidates = withTime.filter(function(r) {
                    return low ? r.mean <= bestVal + tol : r.mean >= bestVal - tol;
                });
                if (paretoCandidates.length === 0) {
                    paretoCandidates = withTime;
                }
                paretoCandidates.sort(function(a, b) {
                    return Number(a.processingTimeMs) - Number(b.processingTimeMs);
                });
                var paretoPick = paretoCandidates[0];
                card4 = {
                    eyebrow: "Pareto Speed-vs-Score",
                    value: paretoPick.model,
                    badge: formatDurationShort(paretoPick.processingTimeMs),
                    tone: "pos",
                    subtitle: "Fastest high-scoring model (" + mShort + " = " + fmtNum(paretoPick.mean, 3) + ")"
                };
            } else {
                card4 = {
                    eyebrow: "Pareto Speed-vs-Score",
                    value: leader.model,
                    badge: ranked.length + (ranked.length === 1 ? " model" : " models"),
                    tone: "neutral",
                    subtitle: "Top benchmark model (" + mShort + " = " + fmtNum(leader.mean, 3) + ")"
                };
            }

            return [card1, card2, card3, card4];
        },
        publicationPinSig: function() {
            return [
                "summary_publication",
                String(this.effectiveQueueId || 0),
                String(this.selectedFeatureSetId || 0),
                arraySig(this.selectedModelsIDs)
            ].join("|");
        }
    },
    watch: {
        isActive: function(active) {
            this._isViewActive = Boolean(active);
            if (active && this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length >= this.minRequiredModels) {
                this._isDirty = false;
                this.handleFetchSummaryPlots(false);
            }
        },
        selectedModelsIDs: function(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastModelsSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            this.scheduleDirtyOrRefresh();
        },
        selectedFeatureSetId: function(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this.hydrateSummaryState();
            this.scheduleDirtyOrRefresh();
        },
        isTabDisabled: function(newVal) {
            if (newVal === false) {
                this.scheduleDirtyOrRefresh();
            }
        },
        viewDefinitions: function(defs) {
            var currentOk = false;
            for (var i = 0; i < defs.length; i++) {
                if (defs[i].key === this.activeView && !defs[i].disabled) {
                    currentOk = true;
                    break;
                }
            }
            if (!currentOk) {
                this.activeView = "folds";
            }
        }
    },
    created: function() {
        var self = this;
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._cancelSource = null;
        this._reqSeq = 0;
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._savedScrollState = { differencesScrollTop: 0, summaryScrollTop: 0 };
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedPersistScroll = debounce(function() {
            self.persistSummaryState();
        }, 150);
        this._debouncedFetch = debounce(function() {
            if (!self._isViewActive || self.isTabDisabled || self.selectedModelsIDs.length < self.minRequiredModels) {
                self._isDirty = true;
                return;
            }
            self._isDirty = false;
            self.handleFetchSummaryPlots(false);
        }, 250);
        this.hydrateSummaryState();
    },
    mounted: function() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.isTabDisabled === false && this.selectedModelsIDs.length >= this.minRequiredModels) {
            if (this._isViewActive) {
                this.handleFetchSummaryPlots(false);
            } else {
                this._isDirty = true;
            }
        }
    },
    activated: function() {
        this._isViewActive = true;
        if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length >= this.minRequiredModels) {
            this._isDirty = false;
            this.handleFetchSummaryPlots(false);
        } else {
            this.restoreSummaryScroll();
        }
    },
    deactivated: function() {
        this._isViewActive = false;
    },
    beforeDestroy: function() {
        if (this._debouncedPersistScroll && typeof this._debouncedPersistScroll.clear === "function") {
            this._debouncedPersistScroll.clear();
        }
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = null;
    },
    methods: {
        handleSelectView: function(vDef) {
            if (!vDef || vDef.disabled) {
                return;
            }
            this.activeView = vDef.key;
        },
        resolveBoxplotSvg: function() {
            return this._svgStore && this._svgStore.boxplot ? this._svgStore.boxplot : "";
        },
        getStorageScope: function() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":summary";
        },
        hydrateSummaryState: function() {
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var clean = saved && typeof saved === "object" ? sanitizeScalarObject(saved) : {};
            this._savedScrollState = {
                differencesScrollTop: typeof clean.differencesScrollTop === "number" && clean.differencesScrollTop > 0 ? clean.differencesScrollTop : 0,
                summaryScrollTop: typeof clean.summaryScrollTop === "number" && clean.summaryScrollTop > 0 ? clean.summaryScrollTop : 0
            };
        },
        persistSummaryState: function() {
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var diffEl = this.$refs.differencesOutput;
            var sumEl = this.$refs.summaryOutput;
            var diffTop = diffEl ? Math.max(0, Math.round(diffEl.scrollTop || 0)) : this._savedScrollState.differencesScrollTop;
            var sumTop = sumEl ? Math.max(0, Math.round(sumEl.scrollTop || 0)) : this._savedScrollState.summaryScrollTop;
            this._savedScrollState = {
                differencesScrollTop: diffTop,
                summaryScrollTop: sumTop
            };
            writeSessionState(scope, sanitizeScalarObject(this._savedScrollState));
        },
        onSummaryScroll: function() {
            if (this._debouncedPersistScroll) {
                this._debouncedPersistScroll();
            }
        },
        restoreSummaryScroll: function() {
            var saved = this._savedScrollState;
            if (!saved || (saved.differencesScrollTop <= 0 && saved.summaryScrollTop <= 0)) {
                return;
            }
            var self = this;
            this.$nextTick(function() {
                if (self.$refs.differencesOutput && saved.differencesScrollTop > 0) {
                    self.$refs.differencesOutput.scrollTop = saved.differencesScrollTop;
                }
                if (self.$refs.summaryOutput && saved.summaryScrollTop > 0) {
                    self.$refs.summaryOutput.scrollTop = saved.summaryScrollTop;
                }
            });
        },
        copyToClipboard: function(content, event) {
            clipboard(content, event);
        },
        clearPlotAssets: function() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.boxplotUrl = "";
            this.hasBoxplotSvg = false;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        cancelSummaryRequest: function() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("Cancelled by user");
                this._cancelSource = null;
            }
            this.loading = false;
            this.$message({
                type: "info",
                message: "Plot request cancelled. Note: the single-threaded R plot server may still finish the active job in the background.",
                duration: 5000
            });
        },
        scheduleDirtyOrRefresh: function() {
            if (this.isTabDisabled || this.selectedModelsIDs.length < this.minRequiredModels) {
                this._isDirty = false;
                this.clearPlotAssets();
                this.summaryInfo = EMPTY_INFO;
                this.structuredData = null;
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this._reqSeq += 1;
                if (this._cancelSource) {
                    this._cancelSource.cancel("Tab inactive");
                    this._cancelSource = null;
                }
                this.loading = false;
                return;
            }
            this._debouncedFetch();
        },
        downloadPlotImage: function(imageType) {
            var svgB64 = this._svgStore ? this._svgStore[imageType] : "";
            if (!svgB64) {
                return;
            }
            var ok = downloadBase64Svg(svgB64, this.$options.name + "_" + imageType + ".svg");
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        redrawImage: function(forceRefresh) {
            if (!this.isTabDisabled) {
                this.handleFetchSummaryPlots(forceRefresh === true);
            }
        },
        handleFetchSummaryPlots: function(forceRefresh) {
            if (!this.selectedFeatureSetId || this.selectedModelsIDs.length < this.minRequiredModels) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded summary plot request");
            }
            var self = this;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loading = true;
            this.errorMessage = "";

            var shouldForce = forceRefresh === true;
            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs)
            };
            if (shouldForce) {
                query.forceRefresh = true;
            }
            var cacheKeyParams = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                v: 4
            };
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;

            withPlotCache(
                "/plots/summary/render-plot",
                cacheKeyParams,
                function() {
                    return fetchGraphSummary(query, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then(function(result) {
                    if (reqSeq !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var respData = response && response.data ? response.data.message : null;

                    self.clearPlotAssets();
                    var nextSummaryText = "";
                    var nextDiffText = "";
                    var nextStructured = null;

                    if (respData && typeof respData === "object") {
                        if (typeof respData.boxplot_png === "string" && respData.boxplot_png.length >= 15 && isValidPlotPayload(respData.boxplot_png)) {
                            self.boxplotUrl = self._blobRegistry.fromBase64(respData.boxplot_png, "image/png");
                        }
                        if (typeof respData.boxplot === "string" && respData.boxplot.length >= 15 && isValidPlotPayload(respData.boxplot)) {
                            self._svgStore.boxplot = respData.boxplot;
                            self.hasBoxplotSvg = true;
                        }
                        if (respData.info && typeof respData.info === "object") {
                            if (typeof respData.info.summary === "string" && respData.info.summary.length > 0) {
                                nextSummaryText = decodeBase64Utf8(respData.info.summary);
                            }
                            if (typeof respData.info.differences === "string" && respData.info.differences.length > 0) {
                                nextDiffText = decodeBase64Utf8(respData.info.differences);
                            }
                        }
                        if (respData.structured && typeof respData.structured === "object") {
                            nextStructured = respData.structured;
                        }

                        if (!self.boxplotUrl && self._svgStore.boxplot) {
                            self.boxplotUrl = self._blobRegistry.fromBase64(self._svgStore.boxplot, "image/svg+xml");
                        }
                        if (!self.boxplotUrl && !nextStructured) {
                            self.errorMessage = "Cross-validation benchmark data could not be generated for the selected models.";
                        }
                        self.isPlotCached = wasCached && Boolean(self.boxplotUrl || nextStructured);
                        self.plotCachedAt = self.isPlotCached ? cachedAt : 0;
                    } else {
                        self.errorMessage = "No summary data returned by the server.";
                    }

                    self.structuredData = nextStructured;
                    if (nextStructured && Array.isArray(nextStructured.metrics) && nextStructured.metrics.length > 0) {
                        if (!self.activeMetric || nextStructured.metrics.indexOf(self.activeMetric) === -1) {
                            self.activeMetric = String(nextStructured.primaryMetric || nextStructured.metrics[0]);
                        }
                    }

                    self.summaryInfo = Object.freeze({
                        summary: nextSummaryText,
                        differences: nextDiffText
                    });
                    self.restoreSummaryScroll();
                    self.loading = false;
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    self.errorMessage = self.$t("globals.errors.request_general");
                    self.$message({
                        message: self.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    self.loading = false;
                });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.summaryTab-container {
    box-sizing: border-box;
    max-width: 100%;
    min-width: 0;
}

.summary-toolbar-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.summary-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.summary-metric-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.bar-eyebrow {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    white-space: nowrap;
}

.metric-pills-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.metric-pill-btn {
    display: inline-flex;
    align-items: center;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #1e293b;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
        border-color: #93c5fd;
        background: #eff6ff;
    }

    &.is-active {
        background: #1d4ed8;
        border-color: #1d4ed8;
        color: #ffffff;
    }
}

.summary-global-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.summary-views-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
}

.summary-view-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #1e293b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
    max-width: 100%;

    &:hover:not(.is-disabled) {
        border-color: #93c5fd;
        background: #f0f9ff;
    }

    &.is-active {
        border-color: #2563eb;
        background: linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%);
        color: #1e3a8a;

        .view-pill-icon {
            color: #2563eb;
        }
        .view-pill-badge {
            background: #2563eb;
            color: #ffffff;
        }
    }

    &.is-disabled {
        opacity: 0.52;
        cursor: not-allowed;
    }
}

.view-pill-icon {
    font-size: 13.5px;
    color: #64748b;
}

.view-pill-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #475569;
}

.summary-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.summary-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #64748b;
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    &.is-pos {
        border-left-color: #2563eb;
        .kpi-badge {
            background: #dbeafe;
            color: #1e40af;
        }
    }
    &.is-neg {
        border-left-color: #dc2626;
        .kpi-badge {
            background: #fee2e2;
            color: #991b1b;
        }
    }
    &.is-warn {
        border-left-color: #d97706;
        background: #fffbeb;
        .kpi-badge {
            background: #fef3c7;
            color: #92400e;
        }
    }
}

.kpi-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #64748b;
    margin-bottom: 4px;
}

.kpi-main-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.kpi-value {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
}

.kpi-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
}

.kpi-sub {
    margin-top: 4px;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}

.summary-stage-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    box-sizing: border-box;
    max-width: 100%;

    &.is-split {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.stage-col {
    min-width: 0;
    max-width: 100%;
}

.raw-console-collapse {
    margin-top: 14px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    padding: 0 14px;
    box-sizing: border-box;
}

.console-collapse-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
}

.console-collapse-sub {
    font-size: 12px;
    font-weight: 500;
    color: #64748b;
}

.code-output {
    max-height: 360px;
    font-size: 12px;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    margin-top: 8px;
    background: #f6f8fa;
    border: 1px solid #e2e5ef;
    border-radius: 6px;
    padding: 10px 12px;

    .highlight_code {
        font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        white-space: pre;
        font-size: 11.5px;
        line-height: 1.45;
        color: #1f2328;
    }
}

.summary-section-header {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid #ebeef5;

    .summary-section-title {
        flex: 1 1 auto;
        font-size: 13.5px;
        font-weight: 600;
        color: #2c2e3e;
        text-align: left;
        min-width: 0;
        word-break: break-word;
    }
}

.summary-details-row {
    margin-top: 6px;
    row-gap: 16px;
}

@media (max-width: 1024px) {
    .summary-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .summary-stage-grid.is-split {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media (max-width: 600px) {
    .summary-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }
    .kpi-value {
        font-size: 14.5px;
    }
    .code-output {
        padding: 8px 10px;
        .highlight_code {
            font-size: 10.5px;
        }
    }
}
</style>
