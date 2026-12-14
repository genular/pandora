<template>
    <div class="model-interp-workbench">
        <!-- Disabled Guard -->
        <el-alert
            v-if="isTabDisabled"
            :title="$t('globals.alerts.feature_unavailable_title')"
            :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.disabled_alert.description')"
            type="warning"
            show-icon
            :closable="false"
            style="margin-top: 12px"
        ></el-alert>

        <template v-else>
            <!-- Closed-Loop Context Banner (from Variable Importance / SAMR / External Validation) -->
            <div v-if="explainBannerText" class="iml-explain-banner" role="status">
                <div class="iml-explain-banner-main">
                    <i class="el-icon-connection" aria-hidden="true"></i>
                    <span>{{ explainBannerText }}</span>
                </div>
                <el-button
                    type="text"
                    size="mini"
                    icon="el-icon-close"
                    class="iml-explain-banner-close"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.dismiss_notice_aria')"
                    @click="explainBannerText = ''"
                ></el-button>
            </div>

            <!-- Degenerate / Constant Flat-Stump Model Diagnostic Guardrail -->
            <div
                v-if="!compareModels && activeModelMeta && activeModelMeta.isDegenerateFlat"
                class="iml-flat-warning-banner"
                role="alert"
            >
                <div class="flat-warn-copy">
                    <i class="el-icon-warning" aria-hidden="true"></i>
                    <div>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.flat_model_title", { model: activeModelMeta.method }) }}</strong>
                        <div class="flat-warn-desc">
                            {{
                                activeModelMeta.diagnosticNote ||
                                $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.flat_model_default_desc", { model: activeModelMeta.method })
                            }}
                        </div>
                    </div>
                </div>
                <el-button
                    v-if="bestNonFlatModel"
                    size="mini"
                    type="warning"
                    round
                    @click="activeModel = bestNonFlatModel.method"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.switch_to_model", { model: bestNonFlatModel.method }) }}
                </el-button>
            </div>

            <!-- Stale Selection Notice -->
            <el-alert
                v-if="plotsStale && !loadingPlot"
                class="iml-stale-banner"
                type="info"
                show-icon
                :closable="false"
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.stale_selection')"
            ></el-alert>

            <!-- Unified Top Workbench Toolbar (Ranked Model Pills + 4 Modes + Contextual Sub-Bar) -->
            <interpretation-toolbar
                :ranked-models="rankedModels"
                :active-model.sync="activeModel"
                :compare-models.sync="compareModels"
                :active-mode="activeMode"
                :stage-view.sync="stageView"
                :outcome-mode="effectiveOutcomeMode"
                :target-classes="targetClasses"
                :target-class="targetClass"
                :effect-type="effectType"
                :surface-type="surfaceType"
                :global-sub-view.sync="globalSubView"
                :surrogate-depth="surrogateDepth"
                :feature-catalog="effectiveFeatureCatalog"
                :selected-features="selectedFeatures"
                :active-feature.sync="activeFeature"
                :interaction-pair="interactionPair"
                :has-csv-artifact="Boolean(activeCsvHash)"
                :loading="loadingPlot"
                @change-mode="handleModeChange"
                @change-target-class="handleTargetClassChange"
                @change-effect-type="handleEffectTypeChange"
                @change-selected-features="handleSelectedFeaturesChange"
                @preset-top-features="handlePresetTopFeatures"
                @change-surface-type="handleSurfaceTypeChange"
                @change-interaction-pair="handleInteractionPairChange"
                @change-surrogate-depth="handleSurrogateDepthChange"
                @explain-top-in-effects="handleExplainTopFromGlobal"
                @download-csv="handleDownloadCsv"
                @refresh="fetchActiveMode(true)"
            ></interpretation-toolbar>

            <!-- Per-Mode Collapsible "How to read" Interpretation Guide -->
            <el-collapse v-model="helpCollapseOpen" class="pandora-help-collapse">
                <el-collapse-item name="guide">
                    <template slot="title">
                        <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                        <span>{{ activeHelpGuide.header }}</span>
                    </template>
                    <p>{{ activeHelpGuide.intro }}</p>
                    <ul>
                        <li v-for="(item, idx) in activeHelpGuide.items" :key="activeMode + '-help-' + idx">
                            {{ item }}
                        </li>
                    </ul>
                </el-collapse-item>
            </el-collapse>

            <!-- Mode 4 Searchable Holdout Sample Picker Bar -->
            <sample-picker-bar
                v-if="activeMode === 'local' && cohortSamples.length > 0"
                :samples="cohortSamples"
                :active-model="activeModel"
                :outcome-mode="effectiveOutcomeMode"
                :active-sample-id="activeSampleId"
                :compare-sample-id="compareSampleId"
                :local-view.sync="localView"
                @select-sample="handleSelectSample"
                @select-compare-sample="handleSelectCompareSample"
                @swap-samples="handleSwapSamples"
            ></sample-picker-bar>

            <!-- 4 Dynamic Quantitative Scientific Insight Cards -->
            <interpretation-kpi-strip
                v-if="activeStructured"
                :active-mode="activeMode"
                :active-model="activeModel"
                :compare-models="compareModels"
                :effect-type="effectType"
                :surface-type="surfaceType"
                :local-view="localView"
                :active-feature="activeFeature"
                :active-sample-id="activeSampleId"
                :compare-sample-id="compareSampleId"
                :mask-convex-hull="Boolean(layerFlags.maskConvexHull)"
                :structured="activeStructured"
                :ranked-models="rankedModels"
                @jump-interactions="handleJumpToInteraction"
                @jump-effect="handleJumpToFeatureEffect"
            ></interpretation-kpi-strip>

            <!-- Error Banner -->
            <el-alert
                v-if="plotErrorMessage && !loadingPlot"
                :title="plotErrorMessage"
                type="error"
                show-icon
                :closable="true"
                style="margin-bottom: 12px"
                @close="plotErrorMessage = ''"
            ></el-alert>

            <!-- Main Visualization Stage: Interactive | Publication | Side-by-Side Split -->
            <div
                class="workbench-stage-grid"
                :class="{ 'is-split': stageView === 'split' }"
            >
                <!-- Interactive ECharts Panel -->
                <div v-if="stageView === 'interactive' || stageView === 'split'" class="stage-col">
                    <div v-if="activeStructured" class="iml-interactive-stage">
                        <div v-if="loadingPlot" class="pandora-refresh-overlay" role="status" aria-live="polite">
                            <span class="pandora-refresh-pill">
                                <i class="el-icon-loading" aria-hidden="true"></i>
                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.loading_profiles") }}</span>
                            </span>
                        </div>
                        <interpretation-interactive-chart
                            :class="{ 'pandora-stage-refreshing': loadingPlot }"
                            :active-mode="activeMode"
                            :active-model="activeModel"
                            :compare-models="compareModels"
                            :effect-type="effectType"
                            :surface-type="surfaceType"
                            :global-sub-view="globalSubView"
                            :local-view="localView"
                            :active-feature="activeFeature"
                            :active-sample-id="activeSampleId"
                            :compare-sample-id="compareSampleId"
                            :initial-layer-flags="layerFlags"
                            :y-axis-label="effectiveYAxisLabel"
                            :structured="activeStructured"
                            :ranked-models="rankedModels"
                            :queue-id="effectiveQueueId"
                            :resample-id="selectedFeatureSetId"
                            @select-pair="handleInteractionPairChange"
                            @inspect-feature-effect="handleJumpToFeatureEffect"
                            @layer-change="handleLayerFlagsChange"
                        ></interpretation-interactive-chart>
                    </div>

                    <plot-viewer
                        v-else
                        src=""
                        :title="activePublicationTitle"
                        :loading="loadingPlot"
                        :loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.loading_interactive')"
                        :error-message="plotErrorMessage"
                        :empty-title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_interactive_title')"
                        :empty-description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_interactive_desc')"
                        empty-icon="el-icon-discover"
                        :show-empty-action="true"
                        :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_interactive_action')"
                        @cancel="cancelPlotRequest"
                        @generate="fetchActiveMode(false)"
                    ></plot-viewer>
                </div>

                <!-- Publication ggplot2 Vector SVG/PNG Panel -->
                <div v-if="stageView === 'publication' || stageView === 'split'" class="stage-col">
                    <plot-viewer
                        :src="activePublicationUrl"
                        :svg-hash="activePublicationSvgHash"
                        :title="activePublicationTitle"
                        :caption="activePublicationCaption"
                        :filename="activePublicationFilename"
                        :loading="loadingPlot"
                        :loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.loading_publication')"
                        :error-message="plotErrorMessage"
                        :cached="isActiveModeCached"
                        :cached-at="activeModeCachedAt"
                        stage="exploration_interpretation"
                        :pin-signature="activePublicationPinSig"
                        :resolve-svg="resolveActivePublicationSvg"
                        :show-svg-download="Boolean(activePublicationSvgHash || activePublicationSvgB64)"
                        :has-svg-listener="true"
                        :empty-title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_publication_title')"
                        :empty-description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_publication_desc')"
                        empty-icon="el-icon-picture-outline"
                        :show-empty-action="true"
                        :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.stage.empty_publication_action')"
                        @download-svg="downloadActivePublicationSvg"
                        @rerender="fetchActiveMode(true)"
                        @cancel="cancelPlotRequest"
                        @generate="fetchActiveMode(true)"
                    ></plot-viewer>
                </div>
            </div>

            <!-- Collapsed-by-Default Publication Figure Styling & Advanced Engine Drawer -->
            <publication-style-drawer
                :settings="styleSettings"
                :save-object-hash="activeSaveObjectHash"
                :loading="loadingPlot"
                @reset-defaults="resetStyleDefaults"
                @download-rdata="handleDownloadRData"
                @apply="handleApplyPublicationStyling"
            ></publication-style-drawer>
        </template>
    </div>
</template>

<script>
import axios from "axios";
import { fetchModelInterpretationPlot, fetchModelInterpretationSamples, downloadSavedObject } from "@/api/plots";
import { getVariableImportance } from "@/api/backend";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    isPlotAssetRef,
    isValidPlotPayload,
    makePlotSvgResolver,
    resolvePlotMediaSlot
} from "@/utils/plotMedia";
import { deleteCachedPlotResponse, withPlotCache } from "@/utils/plotCache";

import InterpretationToolbar from "./components/InterpretationToolbar";
import SamplePickerBar from "./components/SamplePickerBar";
import InterpretationKpiStrip from "./components/InterpretationKpiStrip";
import InterpretationInteractiveChart from "./components/InterpretationInteractiveChart";
import PublicationStyleDrawer from "./components/PublicationStyleDrawer";

var DEFAULT_STYLE_SETTINGS = {
    theme: "theme_bw",
    colorPalette: "Set1",
    fontSize: 13,
    pointSize: 1.2,
    labelSize: 3.6,
    aspect_ratio: 1.35,
    plot_size: 10,
    gridSize: 20,
    maxIceCurves: 60,
    shapleySampleSize: 60
};

var LOWER_IS_BETTER = {
    RMSE: true,
    TrainRMSE: true,
    MAE: true,
    MedAE: true,
    PredictLogLoss: true,
    IntegratedBrier: true
};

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

function buildAssetKey(modeKey, plotType, methodName, itemKey) {
    return [modeKey, plotType, methodName, itemKey].join("|");
}

function sanitizeKeyJs(name) {
    if (!name) {
        return "";
    }
    return String(name)
        .trim()
        .replace(/\//g, "_")
        .replace(/`/g, "")
        .replace(/\s+/g, "_");
}

export default {
    name: "modelInterpretationTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer: PlotViewer,
        InterpretationToolbar: InterpretationToolbar,
        SamplePickerBar: SamplePickerBar,
        InterpretationKpiStrip: InterpretationKpiStrip,
        InterpretationInteractiveChart: InterpretationInteractiveChart,
        PublicationStyleDrawer: PublicationStyleDrawer
    },
    props: {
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
        selectedResample: {
            type: Object,
            default: function() {
                return {};
            }
        },
        selectedModels: {
            type: Array,
            default: function() {
                return [];
            }
        },
        selectedModelsIDs: {
            type: Array,
            default: function() {
                return [];
            }
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        },
        isActive: {
            type: Boolean,
            default: false
        },
        explainFeaturesRequest: {
            type: Object,
            default: null
        }
    },
    data: function() {
        return {
            loadingPlot: false,
            loadingSamples: false,
            plotErrorMessage: "",
            explainBannerText: "",
            plotsStale: false,
            helpCollapseOpen: [],

            // Core 4-Mode Workbench State
            activeMode: "effects",
            stageView: "interactive",
            activeModel: "",
            compareModels: false,
            targetClass: "",

            // Mode-specific controls
            effectType: "pdp_ice",
            surfaceType: "ale_2d",
            globalSubView: "importance",
            surrogateDepth: 3,
            localView: "shapley",

            // Selections
            selectedFeatures: [],
            activeFeature: "",
            interactionPair: [],
            activeSampleId: "",
            compareSampleId: "",
            pubLayerStale: false,

            // Layer toggles synchronized between interactive ECharts and publication ggplot2
            layerFlags: {
                showMeanCurve: true,
                showIceLines: true,
                showIqrBand: true,
                showLoessTrend: false,
                showRugTicks: true,
                maskConvexHull: false
            },

            // Overview from /samples (orrender-plot response)
            overview: null,
            fallbackVarImpRows: [],

            // Per-mode structured + publication cache
            modeStates: {
                effects: { structured: null, urls: {}, svgs: {}, svgHashes: {}, saveHash: "", cached: false, cachedAt: 0 },
                interactions: { structured: null, urls: {}, svgs: {}, svgHashes: {}, saveHash: "", cached: false, cachedAt: 0 },
                global: { structured: null, urls: {}, svgs: {}, svgHashes: {}, saveHash: "", cached: false, cachedAt: 0 },
                local: { structured: null, urls: {}, svgs: {}, svgHashes: {}, saveHash: "", cached: false, cachedAt: 0 }
            },

            styleSettings: Object.assign({}, DEFAULT_STYLE_SETTINGS)
        };
    },
    computed: {
        selectedQueueID: function() {
            return this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedQueueID : null;
        },
        selectedFeatureSetId: function() {
            return this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedFeatureSetId : 0;
        },
        effectiveQueueId: function() {
            var qdId =
                this.jobDetailsData && this.jobDetailsData.queueDetails
                    ? parsePositiveInt(this.jobDetailsData.queueDetails.id)
                    : null;
            if (qdId !== null) {
                return qdId;
            }
            return parsePositiveInt(this.selectedQueueID);
        },
        effectiveOutcomeMode: function() {
            if (this.overview && this.overview.outcomeMode) {
                return this.overview.outcomeMode;
            }
            return this.outcomeMode || "classification";
        },
        activeHelpGuide: function() {
            var prefix = this.$t("globals.help.how_to_read");
            if (this.activeMode === "interactions") {
                return {
                    header: this.$t(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.header_format",
                        {
                            prefix: prefix,
                            topic: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.topic")
                        }
                    ),
                    intro: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.intro"),
                    items: [
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.item_h_stat"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.item_ale_2d"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.item_pdp_2d"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.interactions.item_hull")
                    ]
                };
            }
            if (this.activeMode === "global") {
                return {
                    header: this.$t(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.header_format",
                        {
                            prefix: prefix,
                            topic: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.topic")
                        }
                    ),
                    intro: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.intro"),
                    items: [
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.item_perm"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.item_surrogate"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.item_depth"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.global.item_rules")
                    ]
                };
            }
            if (this.activeMode === "local") {
                return {
                    header: this.$t(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.header_format",
                        {
                            prefix: prefix,
                            topic: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.local.topic")
                        }
                    ),
                    intro: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.local.intro"),
                    items: [
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.local.item_shapley"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.local.item_lime"),
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.local.item_contrast")
                    ]
                };
            }
            return {
                header: this.$t(
                    "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.header_format",
                    {
                        prefix: prefix,
                        topic: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.topic")
                    }
                ),
                intro: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.intro"),
                items: [
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.item_pdp_ice"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.item_c_ice"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.item_ale"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.help_guide.effects.item_layers")
                ]
            };
        },
        effectiveYAxisLabel: function() {
            if (this.overview && this.overview.yAxisLabel) {
                return this.overview.yAxisLabel;
            }
            if (this.effectiveOutcomeMode === "survival") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.y_axis.survival");
            }
            if (this.effectiveOutcomeMode === "regression") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.y_axis.regression");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.y_axis.classification");
        },
        targetClasses: function() {
            return this.overview && Array.isArray(this.overview.targetClasses) ? this.overview.targetClasses : [];
        },
        cohortSamples: function() {
            return this.overview && Array.isArray(this.overview.samples) ? this.overview.samples : [];
        },
        rankedModels: function() {
            if (this.overview && Array.isArray(this.overview.modelsSummary) && this.overview.modelsSummary.length > 0) {
                return this.overview.modelsSummary;
            }
            // Instant preliminary ranking from Step 2 :selectedModels prop before /samples resolves
            var perfList =
                this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];
            var primaryMetric = perfList.length > 0 ? perfList[0] : "Score";
            var lowerBetter = Boolean(LOWER_IS_BETTER[primaryMetric]);

            var entries = (this.selectedModels || []).map(function(m, idx) {
                var name = m.modelInternalID || m.modelName || "Model_" + m.modelID;
                var rawScore = m.performance && m.performance[primaryMetric];
                var parsed = rawScore !== undefined && rawScore !== null && rawScore !== "" ? Number(rawScore) : NaN;
                return {
                    rank: idx + 1,
                    method: String(name),
                    modelID: m.modelID,
                    primaryMetricName: primaryMetric,
                    primaryMetricValue: isFinite(parsed) ? parsed : null,
                    lowerIsBetter: lowerBetter,
                    isDegenerateFlat: false,
                    diagnosticNote: ""
                };
            });
            entries.sort(function(a, b) {
                if (a.primaryMetricValue === null && b.primaryMetricValue === null) return 0;
                if (a.primaryMetricValue === null) return 1;
                if (b.primaryMetricValue === null) return -1;
                return lowerBetter
                    ? a.primaryMetricValue - b.primaryMetricValue
                    : b.primaryMetricValue - a.primaryMetricValue;
            });
            return entries;
        },
        activeModelMeta: function() {
            for (var i = 0; i < this.rankedModels.length; i++) {
                if (this.rankedModels[i].method === this.activeModel) {
                    return this.rankedModels[i];
                }
            }
            return this.rankedModels[0] || null;
        },
        bestNonFlatModel: function() {
            for (var i = 0; i < this.rankedModels.length; i++) {
                if (!this.rankedModels[i].isDegenerateFlat) {
                    return this.rankedModels[i];
                }
            }
            return null;
        },
        effectiveFeatureCatalog: function() {
            if (this.overview && Array.isArray(this.overview.featureCatalog) && this.overview.featureCatalog.length > 0) {
                return this.overview.featureCatalog;
            }
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < this.fallbackVarImpRows.length; i++) {
                var r = this.fallbackVarImpRows[i];
                if (r && r.feature_name && !seen[r.feature_name]) {
                    seen[r.feature_name] = true;
                    out.push({
                        rank: out.length + 1,
                        remapped: String(r.feature_name),
                        original: sanitizeKeyJs(r.original || r.feature_name),
                        display: String(r.original || r.feature_name),
                        consensusScore: isFinite(Number(r.score_perc)) ? Number(r.score_perc) : null,
                        isNumeric: true
                    });
                }
            }
            return out;
        },
        currentModeState: function() {
            return this.modeStates[this.activeMode] || this.modeStates.effects;
        },
        activeStructured: function() {
            return this.currentModeState.structured;
        },
        activeCsvHash: function() {
            return this.activeStructured && this.activeStructured.csvArtifactHash
                ? String(this.activeStructured.csvArtifactHash)
                : "";
        },
        activeSaveObjectHash: function() {
            return this.currentModeState.saveHash || "";
        },
        isActiveModeCached: function() {
            return Boolean(this.currentModeState.cached);
        },
        activeModeCachedAt: function() {
            return Number(this.currentModeState.cachedAt) || 0;
        },
        activePublicationDescriptor: function() {
            var st = this.currentModeState;
            var urls = st.urls || {};
            var svgs = st.svgs || {};
            var svgHashes = st.svgHashes || {};
            var methodKey = this.activeModel || (this.rankedModels[0] ? this.rankedModels[0].method : "");

            var pickFirstInSlot = function(slotName, mKey, preferredItemKey) {
                var byM = urls[slotName] && urls[slotName][mKey];
                if (!byM || typeof byM !== "object") {
                    return null;
                }
                var keys = Object.keys(byM);
                if (keys.length === 0) {
                    return null;
                }
                var chosen = preferredItemKey && byM[preferredItemKey] ? preferredItemKey : keys[0];
                var assetKey = buildAssetKey(this.activeMode, slotName, mKey, chosen);
                return {
                    slot: slotName,
                    method: mKey,
                    item: chosen,
                    url: byM[chosen],
                    svgB64: svgs[assetKey] || "",
                    svgHash: svgHashes[assetKey] || ""
                };
            }.bind(this);

            if (this.activeMode === "effects") {
                var featSan = this.resolveSanitizedFeatureName(this.activeFeature);
                if (this.compareModels) {
                    var mm = pickFirstInSlot("multimodel_effect", "comparison", featSan);
                    if (mm) return mm;
                }
                return pickFirstInSlot("iml_featureeffect_pdp_ice", methodKey, featSan);
            }
            if (this.activeMode === "interactions") {
                return pickFirstInSlot("iml_interaction", methodKey, "");
            }
            if (this.activeMode === "global") {
                if (this.globalSubView === "surrogate") {
                    var sr = pickFirstInSlot("iml_surrogate", methodKey, "Decision_Tree_Surrogate");
                    if (sr) return sr;
                }
                return pickFirstInSlot("iml_featureimp", methodKey, "");
            }
            if (this.activeMode === "local") {
                if (this.compareSampleId && this.compareSampleId !== this.activeSampleId) {
                    var pairKey = sanitizeKeyJs(this.activeSampleId) + "_vs_" + sanitizeKeyJs(this.compareSampleId);
                    var contrastSlot = this.localView === "lime" ? "lime_contrast" : "iml_shapley_contrast";
                    var contrastHit =
                        pickFirstInSlot(contrastSlot, methodKey, pairKey) ||
                        pickFirstInSlot("iml_shapley_contrast", methodKey, pairKey);
                    if (contrastHit) {
                        return contrastHit;
                    }
                }
                var sKey = sanitizeKeyJs(this.activeSampleId);
                var slotLoc = this.localView === "lime" ? "lime" : "iml_shapley";
                return pickFirstInSlot(slotLoc, methodKey, sKey) || pickFirstInSlot("iml_shapley", methodKey, sKey);
            }
            return null;
        },
        activePublicationUrl: function() {
            return this.activePublicationDescriptor ? this.activePublicationDescriptor.url : "";
        },
        activePublicationSvgB64: function() {
            return this.activePublicationDescriptor ? this.activePublicationDescriptor.svgB64 : "";
        },
        activePublicationSvgHash: function() {
            return this.activePublicationDescriptor ? this.activePublicationDescriptor.svgHash : "";
        },
        activePublicationTitle: function() {
            var d = this.activePublicationDescriptor;
            if (!d) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.publication.default_title");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.publication.title_format", {
                method: d.method,
                item: d.item.replace(/_/g, " ")
            });
        },
        activePublicationCaption: function() {
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.publication.caption", {
                yAxisLabel: this.effectiveYAxisLabel
            });
        },
        activePublicationFilename: function() {
            var d = this.activePublicationDescriptor;
            if (!d) {
                return "pandora_model_interpretation";
            }
            return sanitizeKeyJs("pandora_" + this.activeMode + "_" + d.method + "_" + d.item);
        },
        activePublicationPinSig: function() {
            var d = this.activePublicationDescriptor;
            return [
                "iml_pub",
                String(this.effectiveQueueId || 0),
                String(this.selectedFeatureSetId || 0),
                this.activeMode,
                d ? d.slot : "",
                d ? d.method : this.activeModel,
                d ? d.item : ""
            ].join("|");
        }
    },
    created: function() {
        this._blobRegistries = {
            effects: createBlobRegistry(),
            interactions: createBlobRegistry(),
            global: createBlobRegistry(),
            local: createBlobRegistry()
        };
        this._modeRenderEpochs = {
            effects: 0,
            interactions: 0,
            global: 0,
            local: 0
        };
        this._isDestroyed = false;
        this._cancelSource = null;
        this._samplesCancelSource = null;
        this._fallbackCancelSource = null;
        this._reqSeq = 0;
        this._samplesSeq = 0;
        this._fallbackSeq = 0;
        this._lastHandledExplainId = "";
        this._pendingExplainReq = null;
        this._isHydrating = false;
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedPersist = debounce(this.persistState, 250);
    },
    mounted: function() {
        this.hydrateState();
        if (this.explainFeaturesRequest && typeof this.explainFeaturesRequest === "object") {
            this.queueExplainRequest(this.explainFeaturesRequest);
            return;
        }
        if (this.isActive && !this.isTabDisabled) {
            this.bootstrapWorkbench();
        }
    },
    activated: function() {
        if (this.isActive !== false && !this.isTabDisabled) {
            if (this._pendingExplainReq || !this.overview || !this.currentModeState.structured || this.plotsStale) {
                this.bootstrapWorkbench();
            }
        }
    },
    deactivated: function() {
        this.cancelAllRequests();
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        if (this._debouncedPersist && this._debouncedPersist.cancel) {
            this._debouncedPersist.cancel();
        }
        this.cancelAllRequests();
        var modes = ["effects", "interactions", "global", "local"];
        for (var i = 0; i < modes.length; i++) {
            if (this._modeRenderEpochs) {
                this._modeRenderEpochs[modes[i]] = (this._modeRenderEpochs[modes[i]] || 0) + 1;
            }
            if (this._blobRegistries && this._blobRegistries[modes[i]]) {
                this._blobRegistries[modes[i]].revokeAll();
            }
        }
    },
    methods: {
        getSessionScope: function() {
            var qid = this.effectiveQueueId;
            var splitId = Number(this.selectedFeatureSetId) || 0;
            if (!qid || splitId <= 0) {
                return "";
            }
            return "exp:q" + String(qid) + ":iml_v2:s" + String(splitId);
        },
        hydrateState: function() {
            var scope = this.getSessionScope();
            if (!scope) {
                return;
            }
            var saved = readSessionState(scope, null);
            if (!saved || typeof saved !== "object") {
                return;
            }
            this._isHydrating = true;
            if (["effects", "interactions", "global", "local"].indexOf(saved.activeMode) !== -1) {
                this.activeMode = saved.activeMode;
            }
            if (["interactive", "publication", "split"].indexOf(saved.stageView) !== -1) {
                this.stageView = saved.stageView;
            }
            if (["pdp_ice", "c_ice", "ale_1d"].indexOf(saved.effectType) !== -1) {
                this.effectType = saved.effectType;
            }
            if (["ale_2d", "pdp_2d"].indexOf(saved.surfaceType) !== -1) {
                this.surfaceType = saved.surfaceType;
            }
            if (["importance", "surrogate", "both"].indexOf(saved.globalSubView) !== -1) {
                this.globalSubView = saved.globalSubView;
            }
            if (["shapley", "lime"].indexOf(saved.localView) !== -1) {
                this.localView = saved.localView;
            }
            if (typeof saved.activeModel === "string" && saved.activeModel) {
                this.activeModel = saved.activeModel;
            }
            if (typeof saved.compareModels === "boolean") {
                this.compareModels = saved.compareModels;
            }
            if (Array.isArray(saved.selectedFeatures) && saved.selectedFeatures.length > 0) {
                this.selectedFeatures = saved.selectedFeatures.slice(0, 12);
            }
            if (typeof saved.activeFeature === "string" && saved.activeFeature) {
                this.activeFeature = saved.activeFeature;
            }
            if (typeof saved.compareSampleId === "string") {
                this.compareSampleId = saved.compareSampleId;
            }
            if (saved.layerFlags && typeof saved.layerFlags === "object") {
                this.layerFlags = Object.assign({}, this.layerFlags, saved.layerFlags);
            }
            if (saved.styleSettings && typeof saved.styleSettings === "object") {
                this.styleSettings = Object.assign({}, DEFAULT_STYLE_SETTINGS, saved.styleSettings);
            }
            var self = this;
            this.$nextTick(function() {
                self._isHydrating = false;
            });
        },
        persistState: function() {
            if (this._isHydrating) {
                return;
            }
            var scope = this.getSessionScope();
            if (!scope) {
                return;
            }
            writeSessionState(scope, {
                activeMode: this.activeMode,
                stageView: this.stageView,
                effectType: this.effectType,
                surfaceType: this.surfaceType,
                globalSubView: this.globalSubView,
                localView: this.localView,
                activeModel: this.activeModel,
                compareModels: this.compareModels,
                selectedFeatures: this.selectedFeatures,
                activeFeature: this.activeFeature,
                compareSampleId: this.compareSampleId,
                layerFlags: this.layerFlags,
                styleSettings: this.styleSettings
            });
        },
        clearAllModeCaches: function() {
            var modes = ["effects", "interactions", "global", "local"];
            for (var i = 0; i < modes.length; i++) {
                var mk = modes[i];
                if (this._modeRenderEpochs) {
                    this._modeRenderEpochs[mk] = (this._modeRenderEpochs[mk] || 0) + 1;
                }
                if (this._blobRegistries && this._blobRegistries[mk]) {
                    this._blobRegistries[mk].revokeAll();
                }
                this.$set(this.modeStates, mk, {
                    structured: null,
                    urls: {},
                    svgs: {},
                    svgHashes: {},
                    saveHash: "",
                    cached: false,
                    cachedAt: 0
                });
            }
        },
        resolveSanitizedFeatureName: function(featRemapped) {
            var cat = this.effectiveFeatureCatalog;
            for (var i = 0; i < cat.length; i++) {
                if (cat[i].remapped === featRemapped) {
                    return cat[i].original || featRemapped;
                }
            }
            return sanitizeKeyJs(featRemapped);
        },
        resolveActivePublicationSvg: function() {
            var target = this.activePublicationSvgHash || this.activePublicationSvgB64 || "";
            return makePlotSvgResolver(target)();
        },
        downloadActivePublicationSvg: function() {
            var target = this.activePublicationSvgHash || this.activePublicationSvgB64 || "";
            if (!target) {
                return;
            }
            downloadPlotSvgAsset(target, this.activePublicationFilename + ".svg");
        },
        ensureValidSelectionsFromOverview: function(ov) {
            if (!ov || typeof ov !== "object") {
                return;
            }
            // 1. Auto-select top non-degenerate model unless user picked an existing model
            var models = Array.isArray(ov.modelsSummary) ? ov.modelsSummary : [];
            if (models.length > 0) {
                var hasActive = models.some(
                    function(m) {
                        return m.method === this.activeModel;
                    }.bind(this)
                );
                if (!hasActive) {
                    var best = null;
                    for (var i = 0; i < models.length; i++) {
                        if (!models[i].isDegenerateFlat) {
                            best = models[i];
                            break;
                        }
                    }
                    this.activeModel = (best || models[0]).method;
                }
            }

            // 2. Target class for classification
            if (ov.targetClassRemapped && !this.targetClass) {
                this.targetClass = ov.targetClassRemapped;
            }

            // 3. Seed top 3 consensus features if none selected
            var fCat = Array.isArray(ov.featureCatalog) ? ov.featureCatalog : [];
            if (fCat.length > 0) {
                var validSet = Object.create(null);
                for (var f = 0; f < fCat.length; f++) {
                    validSet[fCat[f].remapped] = true;
                }
                var kept = this.selectedFeatures.filter(function(k) {
                    return Boolean(validSet[k]);
                });
                if (kept.length === 0) {
                    kept = fCat.slice(0, Math.min(3, fCat.length)).map(function(item) {
                        return item.remapped;
                    });
                }
                this.selectedFeatures = kept;
                if (!this.activeFeature || kept.indexOf(this.activeFeature) === -1) {
                    this.activeFeature = kept[0] || "";
                }
                if (this.interactionPair.length < 2 && fCat.length >= 2) {
                    this.interactionPair = [fCat[0].remapped, fCat[1].remapped];
                }
            }

            // 4. Seed active holdout sample for Mode 4
            var samples = Array.isArray(ov.samples) ? ov.samples : [];
            if (samples.length > 0) {
                var hasSample = samples.some(
                    function(s) {
                        return s.sampleId === this.activeSampleId;
                    }.bind(this)
                );
                if (!hasSample) {
                    this.activeSampleId = samples[0].sampleId;
                }
                if (this.compareSampleId) {
                    var hasCmp = samples.some(
                        function(s) {
                            return s.sampleId === this.compareSampleId && s.sampleId !== this.activeSampleId;
                        }.bind(this)
                    );
                    if (!hasCmp) {
                        this.compareSampleId = "";
                    }
                }
            }
        },
        bootstrapWorkbench: function() {
            if (this.isTabDisabled || !this.selectedFeatureSetId || this.selectedModelsIDs.length === 0) {
                return;
            }
            var self = this;
            this.fetchSamplesDirectory()
                .then(function() {
                    if (self._pendingExplainReq) {
                        self.applyExplainRequest(self._pendingExplainReq);
                        return;
                    }
                    if (!self.currentModeState.structured) {
                        self.fetchActiveMode(false);
                    }
                })
                .catch(function() {
                    if (self._pendingExplainReq) {
                        self.applyExplainRequest(self._pendingExplainReq);
                    } else if (!self.currentModeState.structured) {
                        self.fetchActiveMode(false);
                    }
                });
        },
        fetchSamplesDirectory: function(forceRefresh) {
            if (!this.selectedFeatureSetId || this.selectedModelsIDs.length === 0) {
                return Promise.resolve();
            }
            if (this._samplesCancelSource) {
                this._samplesCancelSource.cancel("Superseded samples scan");
            }
            var source = axios.CancelToken.source();
            this._samplesCancelSource = source;
            var seq = this._samplesSeq + 1;
            this._samplesSeq = seq;
            this.loadingSamples = true;

            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: {
                    targetClass: this.targetClass || "",
                    forceRefresh: Boolean(forceRefresh)
                }
            };

            var self = this;
            return fetchModelInterpretationSamples(query, { cancelToken: source.token, silentError: true })
                .then(function(resp) {
                    if (seq !== self._samplesSeq) return;
                    self._samplesCancelSource = null;
                    self.loadingSamples = false;
                    if (resp && resp.data && resp.data.success && resp.data.message) {
                        self.overview = Object.freeze(resp.data.message);
                        self.ensureValidSelectionsFromOverview(self.overview);
                    }
                })
                .catch(function(err) {
                    if (axios.isCancel(err)) return;
                    if (seq === self._samplesSeq) {
                        self._samplesCancelSource = null;
                        self.loadingSamples = false;
                        self.loadFallbackVarImportance();
                    }
                });
        },
        loadFallbackVarImportance: function() {
            if (!this.selectedFeatureSetId || this.selectedModelsIDs.length === 0) {
                return;
            }
            this.cancelFallbackRequest();
            var source = axios.CancelToken.source();
            this._fallbackCancelSource = source;
            var seq = this._fallbackSeq;
            var self = this;
            getVariableImportance(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs,
                    selectedOutcomeOptionsIDs: [0],
                    page: 1,
                    page_size: 200,
                    sort: false,
                    sort_by: "score_perc"
                },
                { silentError: true, cancelToken: source.token }
            )
                .then(function(resp) {
                    if (seq !== self._fallbackSeq) {
                        return;
                    }
                    self._fallbackCancelSource = null;
                    if (resp && resp.data && resp.data.success && Array.isArray(resp.data.data)) {
                        self.fallbackVarImpRows = Object.freeze(resp.data.data);
                    }
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || seq !== self._fallbackSeq) {
                        return;
                    }
                    self._fallbackCancelSource = null;
                });
        },
        buildModeQuery: function(modeKey, forceRefresh) {
            var settingsPayload = Object.assign({}, this.styleSettings, {
                analysisMode: modeKey,
                targetClass: this.targetClass || "",
                displayVariableImportance: this.selectedFeatures.slice(),
                includePublicationSvg: true
            });
            if (modeKey === "effects") {
                settingsPayload.effectType = this.effectType;
                settingsPayload.showMeanCurve = Boolean(this.layerFlags.showMeanCurve);
                settingsPayload.showIceLines = Boolean(this.layerFlags.showIceLines);
                settingsPayload.showIqrBand = Boolean(this.layerFlags.showIqrBand);
                settingsPayload.showLoessTrend = Boolean(this.layerFlags.showLoessTrend);
                settingsPayload.showRugTicks = Boolean(this.layerFlags.showRugTicks);
                settingsPayload.selectedPlots = ["iml_featureeffect_pdp_ice"];
            } else if (modeKey === "interactions") {
                settingsPayload.surfaceType = this.surfaceType;
                settingsPayload.interactionPair = this.interactionPair.slice(0, 2);
                settingsPayload.maskConvexHull = Boolean(this.layerFlags.maskConvexHull);
                settingsPayload.selectedPlots = ["iml_interaction"];
            } else if (modeKey === "global") {
                settingsPayload.surrogateDepth = this.surrogateDepth;
                settingsPayload.selectedPlots = ["iml_featureimp"];
            } else if (modeKey === "local") {
                var sIds = [];
                if (this.activeSampleId) {
                    sIds.push(this.activeSampleId);
                }
                if (this.compareSampleId && this.compareSampleId !== this.activeSampleId) {
                    sIds.push(this.compareSampleId);
                }
                settingsPayload.localMethod = "both";
                settingsPayload.sampleIds = sIds;
                settingsPayload.selectedPlots = ["iml_shapley", "lime"];
            }
            if (forceRefresh) {
                settingsPayload.forceRefresh = true;
            }
            return {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: settingsPayload
            };
        },
        fetchActiveMode: function(forceRefresh, _isStaleRetry) {
            if (this.isTabDisabled || !this.selectedFeatureSetId || this.selectedModelsIDs.length === 0) {
                return;
            }
            var modeKey = this.activeMode;
            var shouldForce = Boolean(forceRefresh);

            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded interpretation request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loadingPlot = true;
            this.plotErrorMessage = "";
            this.plotsStale = false;

            var cacheQuery = this.buildModeQuery(modeKey, false);
            var netQuery = this.buildModeQuery(modeKey, shouldForce);
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;
            var self = this;

            withPlotCache(
                "/plots/model-interpretation/render-plot",
                cacheQuery,
                function() {
                    return fetchModelInterpretationPlot(netQuery, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then(function(result) {
                    if (self._isDestroyed || reqSeq !== self._reqSeq) return;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    return self.applyModeResponse(modeKey, response, wasCached, cachedAt, source.token).then(function(applyRes) {
                        if (self._isDestroyed || reqSeq !== self._reqSeq) return;
                        if (applyRes && applyRes.stale404 && wasCached && _isStaleRetry !== true) {
                            self._cancelSource = null;
                            return deleteCachedPlotResponse("/plots/model-interpretation/render-plot", cacheQuery, userId)
                                .then(function() {
                                    if (!self._isDestroyed && reqSeq === self._reqSeq) {
                                        self.fetchActiveMode(true, true);
                                    }
                                })
                                .catch(function() {
                                    if (!self._isDestroyed && reqSeq === self._reqSeq) {
                                        self.fetchActiveMode(true, true);
                                    }
                                });
                        }
                        self._cancelSource = null;
                        self.loadingPlot = false;
                    });
                })
                .catch(function(err) {
                    if (axios.isCancel(err)) return;
                    if (self._isDestroyed || reqSeq !== self._reqSeq) return;
                    self._cancelSource = null;
                    self.loadingPlot = false;
                    self.plotErrorMessage = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.errors.compute_failed");
                });
        },
        applyModeResponse: function(modeKey, response, wasCached, cachedAt, cancelToken) {
            var self = this;
            var msg = response && response.data ? response.data.message : null;
            if (!msg || typeof msg !== "object") {
                this.plotErrorMessage = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.errors.empty_response");
                return Promise.resolve({ stale404: false });
            }

            if (!this._modeRenderEpochs) {
                this._modeRenderEpochs = { effects: 0, interactions: 0, global: 0, local: 0 };
            }
            var epoch = (this._modeRenderEpochs[modeKey] || 0) + 1;
            this._modeRenderEpochs[modeKey] = epoch;

            var nextRegistry = createBlobRegistry();
            var plotSlots = [
                "iml_featureeffect_pdp_ice",
                "multimodel_effect",
                "iml_interaction",
                "iml_featureimp",
                "iml_surrogate",
                "iml_shapley",
                "lime",
                "iml_shapley_contrast",
                "lime_contrast",
                "scatter",
                "heatmap",
                "ice",
                "iml_featureeffect_ale"
            ];

            var pendingTasks = [];
            for (var s = 0; s < plotSlots.length; s++) {
                var slot = plotSlots[s];
                var svgSec = msg[slot];
                var pngSec = msg[slot + "_png"];
                if ((!svgSec || typeof svgSec !== "object") && (!pngSec || typeof pngSec !== "object")) {
                    continue;
                }
                var mMap = Object.create(null);
                if (pngSec && typeof pngSec === "object" && !isPlotAssetRef(pngSec)) {
                    Object.keys(pngSec).forEach(function(k) {
                        mMap[k] = true;
                    });
                }
                if (svgSec && typeof svgSec === "object" && !isPlotAssetRef(svgSec)) {
                    Object.keys(svgSec).forEach(function(k) {
                        mMap[k] = true;
                    });
                }
                var mNames = Object.keys(mMap);
                for (var m = 0; m < mNames.length; m++) {
                    var method = mNames[m];
                    var sFeats = svgSec && svgSec[method];
                    var pFeats = pngSec && pngSec[method];
                    var fSet = Object.create(null);
                    if (pFeats && typeof pFeats === "object" && !isPlotAssetRef(pFeats)) {
                        Object.keys(pFeats).forEach(function(fk) {
                            fSet[fk] = true;
                        });
                    }
                    if (sFeats && typeof sFeats === "object" && !isPlotAssetRef(sFeats)) {
                        Object.keys(sFeats).forEach(function(fk) {
                            fSet[fk] = true;
                        });
                    }
                    var fKeys = Object.keys(fSet);
                    for (var f = 0; f < fKeys.length; f++) {
                        var itemKey = fKeys[f];
                        var rawPng = pFeats && isValidPlotPayload(pFeats[itemKey]) ? pFeats[itemKey] : "";
                        var rawSvg = sFeats && isValidPlotPayload(sFeats[itemKey]) ? sFeats[itemKey] : "";
                        if (!rawPng && !rawSvg) {
                            continue;
                        }
                        (function(slotName, methodName, itemName, pngVal, svgVal) {
                            pendingTasks.push(
                                resolvePlotMediaSlot(pngVal, svgVal, nextRegistry, { cancelToken: cancelToken }).then(function(resolved) {
                                    return {
                                        slot: slotName,
                                        method: methodName,
                                        itemKey: itemName,
                                        rawSvg: svgVal,
                                        resolved: resolved
                                    };
                                })
                            );
                        })(slot, method, itemKey, rawPng, rawSvg);
                    }
                }
            }

            return Promise.all(pendingTasks).then(function(entries) {
                if (self._isDestroyed || epoch !== self._modeRenderEpochs[modeKey]) {
                    nextRegistry.revokeAll();
                    return { stale404: false };
                }

                for (var c = 0; c < entries.length; c++) {
                    if (entries[c].resolved && entries[c].resolved.stale404) {
                        nextRegistry.revokeAll();
                        return { stale404: true };
                    }
                }

                if (msg.overview && typeof msg.overview === "object") {
                    self.overview = Object.freeze(msg.overview);
                    self.ensureValidSelectionsFromOverview(self.overview);
                }

                if (self._blobRegistries && self._blobRegistries[modeKey]) {
                    self._blobRegistries[modeKey].revokeAll(450);
                }
                if (!self._blobRegistries) {
                    self._blobRegistries = {};
                }
                self._blobRegistries[modeKey] = nextRegistry;

                var nextUrls = {};
                var nextSvgs = {};
                var nextSvgHashes = {};

                for (var idx = 0; idx < entries.length; idx++) {
                    var item = entries[idx];
                    var res = item.resolved;
                    if (!res || !res.url) {
                        continue;
                    }
                    if (!nextUrls[item.slot]) nextUrls[item.slot] = {};
                    if (!nextUrls[item.slot][item.method]) nextUrls[item.slot][item.method] = {};
                    nextUrls[item.slot][item.method][item.itemKey] = res.url;

                    var aKey = buildAssetKey(modeKey, item.slot, item.method, item.itemKey);
                    if (res.svgHash) {
                        nextSvgHashes[aKey] = res.svgHash;
                    } else if (typeof item.rawSvg === "string" && item.rawSvg) {
                        nextSvgs[aKey] = item.rawSvg;
                    }
                }

                // Sync interactionPair state with backend's resolved pair if needed
                var struct = msg.structured || null;
                if (modeKey === "interactions" && struct && struct.interactions) {
                    var iaModel = struct.interactions[self.activeModel] || struct.interactions[Object.keys(struct.interactions)[0]];
                    if (iaModel && iaModel.focalFeature && iaModel.partnerFeature) {
                        self.interactionPair = [iaModel.focalFeature.remapped, iaModel.partnerFeature.remapped];
                    }
                }
                if (modeKey === "local" && struct && struct.local) {
                    // Preserve any previously evaluated sample explanations so browsing/swapping samples stays instant
                    var prevLocalStruct = self.modeStates.local && self.modeStates.local.structured;
                    if (prevLocalStruct && prevLocalStruct.local && typeof prevLocalStruct.local === "object") {
                        var locMethods = Object.keys(struct.local);
                        for (var lmIdx = 0; lmIdx < locMethods.length; lmIdx++) {
                            var lmKey = locMethods[lmIdx];
                            var prevByM = prevLocalStruct.local[lmKey];
                            var nextByM = struct.local[lmKey];
                            if (prevByM && prevByM.samples && nextByM && nextByM.samples) {
                                var prevSampleKeys = Object.keys(prevByM.samples);
                                for (var psIdx = 0; psIdx < prevSampleKeys.length; psIdx++) {
                                    var pSid = prevSampleKeys[psIdx];
                                    if (!nextByM.samples[pSid]) {
                                        nextByM.samples[pSid] = prevByM.samples[pSid];
                                    }
                                }
                            }
                        }
                    }
                    var locModel = struct.local[self.activeModel] || struct.local[Object.keys(struct.local)[0]];
                    if (locModel && Array.isArray(locModel.selectedSampleIds) && locModel.selectedSampleIds.length > 0) {
                        if (!self.activeSampleId || !locModel.samples || !locModel.samples[self.activeSampleId]) {
                            self.activeSampleId = locModel.selectedSampleIds[0];
                        }
                    }
                }

                if (modeKey === self.activeMode) {
                    self.pubLayerStale = false;
                }

                self.$set(self.modeStates, modeKey, {
                    structured: struct ? Object.freeze(struct) : null,
                    urls: Object.freeze(nextUrls),
                    svgs: nextSvgs,
                    svgHashes: nextSvgHashes,
                    saveHash: typeof msg.saveObjectHash === "string" ? msg.saveObjectHash : "",
                    cached: Boolean(wasCached),
                    cachedAt: cachedAt || 0
                });
                self.persistState();
                return { stale404: false };
            });
        },
        cancelPlotRequest: function() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("IML_PLOT_CANCELED");
                this._cancelSource = null;
            }
            this.loadingPlot = false;
        },
        cancelSamplesRequest: function() {
            this._samplesSeq += 1;
            if (this._samplesCancelSource) {
                this._samplesCancelSource.cancel("IML_SAMPLES_CANCELED");
                this._samplesCancelSource = null;
            }
            this.loadingSamples = false;
        },
        cancelFallbackRequest: function() {
            this._fallbackSeq += 1;
            if (this._fallbackCancelSource) {
                try {
                    this._fallbackCancelSource.cancel("IML_FALLBACK_CANCELED");
                } catch (e) {
                    // Ignore cancellation cleanup errors
                }
                this._fallbackCancelSource = null;
            }
        },
        cancelAllRequests: function() {
            this.cancelPlotRequest();
            this.cancelSamplesRequest();
            this.cancelFallbackRequest();
        },

        // ------------------------------------------------------------------
        // Mode & Control Handlers
        // ------------------------------------------------------------------
        handleModeChange: function(nextMode) {
            if (nextMode === this.activeMode) return;
            this.activeMode = nextMode;
            if (nextMode === "interactions" || nextMode === "local") {
                this.compareModels = false;
            }
            this.persistState();
            if (!this.modeStates[nextMode] || !this.modeStates[nextMode].structured) {
                this.fetchActiveMode(false);
            }
        },
        handleTargetClassChange: function(nextClass) {
            if (!nextClass || nextClass === this.targetClass) return;
            this.targetClass = nextClass;
            this.clearAllModeCaches();
            var self = this;
            this.fetchSamplesDirectory(false).then(function() {
                self.fetchActiveMode(false);
            });
        },
        handleEffectTypeChange: function(nextType) {
            this.effectType = nextType;
            this.persistState();
            // Interactive ECharts switches instantly (0 ms); only re-render R if viewing Publication SVG!
            if (this.stageView !== "interactive") {
                this.fetchActiveMode(false);
            }
        },
        handleSurfaceTypeChange: function(nextSurf) {
            this.surfaceType = nextSurf;
            this.persistState();
            if (this.stageView !== "interactive") {
                this.fetchActiveMode(false);
            }
        },
        handleSelectedFeaturesChange: function(nextFeats) {
            var clean = Array.isArray(nextFeats) ? nextFeats.slice(0, 12) : [];
            if (clean.length === 0 && this.effectiveFeatureCatalog.length > 0) {
                clean = [this.effectiveFeatureCatalog[0].remapped];
            }
            this.selectedFeatures = clean;
            if (clean.indexOf(this.activeFeature) === -1) {
                this.activeFeature = clean[0] || "";
            }
            // Check if all selected features are already present in modeStates.effects
            var effStruct = this.modeStates.effects.structured;
            var mEffs = effStruct && effStruct.effects ? effStruct.effects[this.activeModel] : null;
            var allLoaded =
                mEffs &&
                clean.every(function(k) {
                    return Boolean(mEffs[k]);
                });
            this.persistState();
            if (!allLoaded) {
                this.fetchActiveMode(false);
            }
        },
        handlePresetTopFeatures: function(count) {
            var n = Math.min(count || 3, this.effectiveFeatureCatalog.length);
            var top = this.effectiveFeatureCatalog.slice(0, n).map(function(f) {
                return f.remapped;
            });
            if (top.length > 0) {
                this.handleSelectedFeaturesChange(top);
            }
        },
        handleInteractionPairChange: function(pair) {
            if (!Array.isArray(pair) || pair.length < 2 || !pair[0] || !pair[1]) return;
            this.interactionPair = [pair[0], pair[1]];
            this.activeMode = "interactions";
            this.fetchActiveMode(false);
        },
        handleSurrogateDepthChange: function(depth) {
            this.surrogateDepth = Number(depth) || 3;
            this.fetchActiveMode(false);
        },
        handleLayerFlagsChange: function(flags) {
            if (!flags || typeof flags !== "object") {
                return;
            }
            this.layerFlags = Object.assign({}, this.layerFlags, flags);
            this.persistState();
            if (this.stageView !== "interactive") {
                this.fetchActiveMode(false);
            } else {
                this.pubLayerStale = true;
            }
        },
        handleSelectSample: function(sampleId) {
            if (!sampleId) return;
            this.activeSampleId = sampleId;
            this.persistState();
            var locStruct = this.modeStates.local.structured;
            var byM = locStruct && locStruct.local ? locStruct.local[this.activeModel] : null;
            var needA = !byM || !byM.samples || !byM.samples[sampleId];
            var needB = Boolean(this.compareSampleId && (!byM || !byM.samples || !byM.samples[this.compareSampleId]));
            var needContrastPub = false;
            if (this.compareSampleId && this.compareSampleId !== sampleId) {
                var pairKey = sanitizeKeyJs(sampleId) + "_vs_" + sanitizeKeyJs(this.compareSampleId);
                var urls = this.modeStates.local.urls || {};
                var hasContrastPub =
                    urls.iml_shapley_contrast &&
                    urls.iml_shapley_contrast[this.activeModel] &&
                    Boolean(urls.iml_shapley_contrast[this.activeModel][pairKey]);
                if (!hasContrastPub) {
                    if (this.stageView !== "interactive") {
                        needContrastPub = true;
                    } else {
                        this.pubLayerStale = true;
                    }
                }
            }
            if (needA || needB || needContrastPub) {
                this.fetchActiveMode(false);
            }
        },
        handleSelectCompareSample: function(sampleId) {
            var nextCmp = sampleId ? String(sampleId) : "";
            if (nextCmp && nextCmp === this.activeSampleId) {
                return;
            }
            this.compareSampleId = nextCmp;
            this.persistState();
            if (!nextCmp) {
                return;
            }
            var locStruct = this.modeStates.local.structured;
            var byM = locStruct && locStruct.local ? locStruct.local[this.activeModel] : null;
            var hasBoth =
                byM &&
                byM.samples &&
                Boolean(byM.samples[this.activeSampleId]) &&
                Boolean(byM.samples[nextCmp]);
            var pairKey = sanitizeKeyJs(this.activeSampleId) + "_vs_" + sanitizeKeyJs(nextCmp);
            var urls = this.modeStates.local.urls || {};
            var hasContrastPub =
                urls.iml_shapley_contrast &&
                urls.iml_shapley_contrast[this.activeModel] &&
                Boolean(urls.iml_shapley_contrast[this.activeModel][pairKey]);
            if (!hasBoth || (this.stageView !== "interactive" && !hasContrastPub)) {
                this.fetchActiveMode(false);
            } else if (!hasContrastPub) {
                this.pubLayerStale = true;
            }
        },
        handleSwapSamples: function(pair) {
            if (!Array.isArray(pair) || pair.length < 2 || !pair[0] || !pair[1]) {
                return;
            }
            this.activeSampleId = String(pair[0]);
            this.compareSampleId = String(pair[1]);
            this.persistState();
            var pairKey = sanitizeKeyJs(this.activeSampleId) + "_vs_" + sanitizeKeyJs(this.compareSampleId);
            var urls = this.modeStates.local.urls || {};
            var hasContrastPub =
                urls.iml_shapley_contrast &&
                urls.iml_shapley_contrast[this.activeModel] &&
                Boolean(urls.iml_shapley_contrast[this.activeModel][pairKey]);
            if (this.stageView !== "interactive" && !hasContrastPub) {
                this.fetchActiveMode(false);
            } else if (!hasContrastPub) {
                this.pubLayerStale = true;
            }
        },
        handleJumpToInteraction: function(focalRemapped) {
            var partner = "";
            for (var i = 0; i < this.effectiveFeatureCatalog.length; i++) {
                if (this.effectiveFeatureCatalog[i].remapped !== focalRemapped) {
                    partner = this.effectiveFeatureCatalog[i].remapped;
                    break;
                }
            }
            this.activeMode = "interactions";
            this.compareModels = false;
            if (focalRemapped && partner) {
                this.interactionPair = [focalRemapped, partner];
            }
            this.fetchActiveMode(false);
        },
        handleJumpToFeatureEffect: function(featRemapped) {
            if (!featRemapped) return;
            if (this.selectedFeatures.indexOf(featRemapped) === -1) {
                this.selectedFeatures = [featRemapped].concat(this.selectedFeatures).slice(0, 8);
            }
            this.activeFeature = featRemapped;
            this.activeMode = "effects";
            var effStruct = this.modeStates.effects.structured;
            var mEffs = effStruct && effStruct.effects ? effStruct.effects[this.activeModel] : null;
            if (!mEffs || !mEffs[featRemapped]) {
                this.fetchActiveMode(false);
            }
        },
        handleExplainTopFromGlobal: function() {
            var glStruct = this.modeStates.global.structured;
            var gl = glStruct && glStruct.global ? glStruct.global[this.activeModel] : null;
            var imp = gl && Array.isArray(gl.permutationImportance) ? gl.permutationImportance : [];
            var top3 = imp.slice(0, 3).map(function(r) {
                return r.remapped;
            });
            if (top3.length > 0) {
                this.selectedFeatures = top3;
                this.activeFeature = top3[0];
                this.activeMode = "effects";
                this.fetchActiveMode(false);
            }
        },
        handleDownloadCsv: function() {
            if (!this.activeCsvHash) return;
            downloadSavedObject(this.activeCsvHash, "pandora_model_interpretation_" + this.activeMode + ".csv").catch(function() {});
        },
        handleDownloadRData: function() {
            if (!this.activeSaveObjectHash) return;
            downloadSavedObject(this.activeSaveObjectHash).catch(function() {});
        },
        resetStyleDefaults: function() {
            this.styleSettings = Object.assign({}, DEFAULT_STYLE_SETTINGS);
            this.persistState();
        },
        handleApplyPublicationStyling: function() {
            if (this.stageView === "interactive") {
                this.stageView = "split";
            }
            this.fetchActiveMode(true);
        },

        // ------------------------------------------------------------------
        // Closed-Loop Explain Features Handoff (VarImp / SAMR / PredictCohort)
        // ------------------------------------------------------------------
        queueExplainRequest: function(req) {
            if (!req || typeof req !== "object") return;
            var reqId = req.id !== undefined && req.id !== null ? String(req.id) : "";
            if (reqId && reqId === this._lastHandledExplainId) return;
            this._pendingExplainReq = req;
            if (this.isActive && !this.isTabDisabled) {
                var isSampleReq = Boolean((req.sampleId && String(req.sampleId).trim()) || req.mode === "local");
                if (this.effectiveFeatureCatalog.length > 0 && (!isSampleReq || Boolean(this.overview))) {
                    this.applyExplainRequest(req);
                } else {
                    this.bootstrapWorkbench();
                }
            }
        },
        applyExplainRequest: function(req) {
            if (!req || typeof req !== "object") return;
            var reqId = req.id !== undefined && req.id !== null ? String(req.id) : "";
            if (reqId) {
                this._lastHandledExplainId = reqId;
            }
            this._pendingExplainReq = null;

            var cat = this.effectiveFeatureCatalog;
            var lookup = Object.create(null);
            for (var i = 0; i < cat.length; i++) {
                var fc = cat[i];
                lookup[fc.remapped] = fc.remapped;
                lookup[fc.remapped.toLowerCase()] = fc.remapped;
                lookup[fc.display] = fc.remapped;
                lookup[fc.display.toLowerCase()] = fc.remapped;
                lookup[fc.original] = fc.remapped;
                lookup[fc.original.toLowerCase()] = fc.remapped;
            }

            var rawFeats = Array.isArray(req.features) ? req.features : [];
            var matched = [];
            var seen = Object.create(null);
            for (var j = 0; j < rawFeats.length; j++) {
                var tok = String(rawFeats[j] || "").trim();
                if (!tok) continue;
                var hit = lookup[tok] || lookup[tok.toLowerCase()] || lookup[sanitizeKeyJs(tok)];
                if (hit && !seen[hit]) {
                    seen[hit] = true;
                    matched.push(hit);
                }
            }
            var usedFallback = false;
            if (matched.length === 0 && cat.length > 0) {
                usedFallback = true;
                matched = cat.slice(0, Math.min(3, cat.length)).map(function(x) {
                    return x.remapped;
                });
            }

            var srcMap = {
                varImp: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.var_imp"),
                variableImportanceTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.var_imp"),
                consensus: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.consensus"),
                samr: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.samr"),
                samrAnalysisTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.samr"),
                rocAnalysisTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.roc"),
                PredictCohortDialog: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sources.external_validation")
            };
            var srcLabel = srcMap[req.source] || (req.source && req.source !== "manual" ? req.source : "");

            // Sample-level handoff (e.g., from ROC Cutoff / Misclassified Sample or Regression Residual Outlier click)
            if ((req.sampleId && String(req.sampleId).trim()) || req.mode === "local") {
                var targetSample = req.sampleId ? String(req.sampleId).trim() : "";
                if (req.model && typeof req.model === "string") {
                    var validModels = Array.isArray(this.rankedModels) ? this.rankedModels : [];
                    for (var mIdx = 0; mIdx < validModels.length; mIdx++) {
                        var mRow = validModels[mIdx];
                        if (mRow && (mRow.method === req.model || String(mRow.modelID) === req.model)) {
                            this.activeModel = mRow.method;
                            break;
                        }
                    }
                }
                this.activeMode = "local";
                this.compareModels = false;
                this.compareSampleId = "";
                if (targetSample) {
                    this.activeSampleId = targetSample;
                }
                var resolvedSampleId = targetSample || this.activeSampleId || "1";
                this.explainBannerText = srcLabel
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_sample_from_source", {
                          sampleId: resolvedSampleId,
                          source: srcLabel
                      })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_sample", {
                          sampleId: resolvedSampleId
                      });
                if (!this.cohortSamples || this.cohortSamples.length === 0) {
                    this.fetchSamplesDirectory(false);
                }
                this.fetchActiveMode(false);
                return;
            }

            if (matched.length > 0) {
                this.selectedFeatures = matched.slice(0, 6);
                this.activeFeature = matched[0];
            }
            this.activeMode = "effects";
            this.compareModels = false;

            if (rawFeats.length > 0 && usedFallback) {
                this.explainBannerText = srcLabel
                    ? this.$tc(
                          "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_features_fallback_from_source",
                          matched.length,
                          { source: srcLabel, count: matched.length }
                      )
                    : this.$tc(
                          "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_features_fallback",
                          matched.length,
                          { count: matched.length }
                      );
            } else {
                this.explainBannerText = srcLabel
                    ? this.$tc(
                          "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_features_from_source",
                          matched.length,
                          { count: matched.length, source: srcLabel }
                      )
                    : this.$tc(
                          "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.banners.explain_features",
                          matched.length,
                          { count: matched.length }
                      );
            }

            this.fetchActiveMode(false);
        }
    },
    watch: {
        explainFeaturesRequest: function(newReq) {
            if (newReq && typeof newReq === "object") {
                this.queueExplainRequest(newReq);
            }
        },
        isActive: function(active) {
            if (!active) {
                this.cancelAllRequests();
                return;
            }
            if (!this.isTabDisabled) {
                if (this._pendingExplainReq) {
                    this.bootstrapWorkbench();
                } else if (!this.overview || !this.currentModeState.structured || this.plotsStale) {
                    this.bootstrapWorkbench();
                }
            }
        },
        selectedModelsIDs: function(newIds) {
            var nextSig = arraySig(newIds);
            if (nextSig === this._lastModelsSig) return;
            this._lastModelsSig = nextSig;
            this.overview = null;
            this.clearAllModeCaches();
            if (this.isActive && !this.isTabDisabled) {
                this.bootstrapWorkbench();
            } else {
                this.plotsStale = true;
            }
        },
        stageView: function(nextView) {
            this.persistState();
            if (nextView !== "interactive" && this.pubLayerStale) {
                this.pubLayerStale = false;
                this.fetchActiveMode(false);
            }
        },
        selectedFeatureSetId: function(newSplit) {
            var nextId = Number(newSplit) || 0;
            if (nextId === this._lastSplitId) return;
            this._lastSplitId = nextId;
            this.overview = null;
            this.targetClass = "";
            this.selectedFeatures = [];
            this.activeFeature = "";
            this.interactionPair = [];
            this.activeSampleId = "";
            this.compareSampleId = "";
            this.clearAllModeCaches();
            this.hydrateState();
            if (this.isActive && !this.isTabDisabled) {
                this.bootstrapWorkbench();
            }
        },
        styleSettings: {
            deep: true,
            handler: function() {
                if (this._debouncedPersist) {
                    this._debouncedPersist();
                }
            }
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.model-interp-workbench {
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    padding-top: 4px;
}

.iml-explain-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    margin-bottom: 10px;
    background-color: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 9px;
    color: #1e40af;
    font-size: 12.5px;
    font-weight: 600;

    .iml-explain-banner-main {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
    }

    .iml-explain-banner-close {
        padding: 2px;
        color: #3b82f6;
        flex-shrink: 0;
    }
}

.iml-flat-warning-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 10px;
    background: #fffbeb;
    border: 1px solid #fcd34d;
    border-left: 4px solid #d97706;
    border-radius: 9px;
    color: #78350f;
}

.flat-warn-copy {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    flex: 1 1 280px;
    min-width: 0;
    font-size: 12.5px;

    i {
        font-size: 16px;
        color: #d97706;
        margin-top: 2px;
    }
}

.flat-warn-desc {
    margin-top: 2px;
    font-size: 12px;
    color: #92400e;
    line-height: 1.38;
}

.iml-stale-banner {
    margin-bottom: 10px;
}

.workbench-stage-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    min-height: 360px;

    &.is-split {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.stage-col {
    min-width: 0;
    max-width: 100%;
}

.iml-interactive-stage {
    position: relative;
}

@media (max-width: 1100px) {
    .workbench-stage-grid.is-split {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
