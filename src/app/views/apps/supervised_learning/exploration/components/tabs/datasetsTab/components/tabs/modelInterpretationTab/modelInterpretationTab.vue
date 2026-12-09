<template>
    <div class="modelInterpretationTab-container">
        <el-row type="flex" align="top" v-if="isTabDisabled === true">
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.title')"
                    description="Tab is currently disabled. Please try to select another models to get overview."
                    type="warning"
                    style="margin-top: 20px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <el-row v-else :gutter="16" class="editing-split-row">
            <el-col :xs="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-form-item label="Vars">
                        <el-select
                            v-model="settingsForm.displayVariableImportance"
                            collapse-tags
                            multiple
                            filterable
                            clearable
                            :loading="loadingVars"
                            placeholder="Ranked by importance (desc)"
                            @clear="handleVarsCleared"
                            @remove-tag="handleVarsRemoveTag"
                            @change="handleVarsChange"
                        >
                            <el-option
                                v-for="item in uniqueDisplayVariableImportance"
                                :key="item.feature_name"
                                :label="item.original"
                                :value="item.feature_name"
                            >
                                <span style="float: left; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ item.original }}</span>
                                <span style="float: right; color: #8492a6; font-size: 12px; margin-left: 8px;">{{ formatVarScore(item) }}</span>
                            </el-option>
                        </el-select>
                    </el-form-item>
                    <el-form-item label="Analysis">
                        <el-select v-model="settingsForm.selectedPlots" collapse-tags multiple>
                            <el-option v-for="(itemData, itemIndex) in plotDescriptions" :key="itemIndex" :label="itemData.title" :value="itemIndex">
                                <el-row>
                                    <el-col :span="24" :title="itemData.title">
                                        <span>{{ itemData.title }}</span>
                                        <el-tooltip placement="top" style="padding-left: 5px">
                                            <div slot="content">
                                                <strong>{{ itemData.title }}</strong>
                                                <p>{{ itemData.description }}</p>
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </el-col>
                                </el-row>
                            </el-option>
                        </el-select>
                    </el-form-item>

                    <!-- Clear inline validation hint when 2D interaction plots are selected with < 2 features -->
                    <el-alert
                        v-if="twoDimFeatureHint"
                        :title="twoDimFeatureHint"
                        :type="settingsForm.displayVariableImportance.length === 1 ? 'warning' : 'info'"
                        :closable="false"
                        show-icon
                        class="iml-inline-hint"
                    ></el-alert>

                    <el-row class="settings-mini-grid">
                        <el-col :span="12">
                            <el-form-item label="Theme">
                                <el-select v-model="settingsForm.theme" placeholder="Select">
                                    <el-option v-for="item in selectedOptions.theme" :key="item.id" :label="item.name" :value="item.id">
                                        <span style="float: left">{{ item.name }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px">
                                            <el-tooltip placement="top">
                                                <div slot="content" style="text-align: center">
                                                    <img :src="'/static/images/plot_styles/' + item.id + '_' + settingsForm.colorPalette + '.svg'" style="height: 125px" />
                                                    <br />
                                                    <span style="max-width: 150px; display: block">{{ item.description }}</span>
                                                </div>
                                                <span class="el-icon-info"></span>
                                            </el-tooltip>
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Color">
                                <el-select v-model="settingsForm.colorPalette" placeholder="Select">
                                    <el-option v-for="item in selectedOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
                                        <span style="float: left">{{ item.value }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px">
                                            <el-tooltip placement="top">
                                                <div slot="content" style="text-align: center">
                                                    <img :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'" style="height: 125px" />
                                                    <br />
                                                    <span style="max-width: 150px; display: block">colorblind: {{ item.colorblind }}</span>
                                                </div>
                                                <span class="el-icon-info"></span>
                                            </el-tooltip>
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Font size">
                                <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="124"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Point size">
                                <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.1" :max="12"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Label size">
                                <el-input-number size="small" v-model="settingsForm.labelSize" :step="1" :min="0.1" :max="124"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Ratio">
                                <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Plot size">
                                <el-input-number size="small" v-model="settingsForm.plot_size" :step="1" :max="48" :min="1"></el-input-number>
                            </el-form-item>
                        </el-col>
                    </el-row>
                    <div class="pandora-action-buttons">
                        <el-tooltip v-if="saveObjectHash" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button type="danger" size="small" round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button type="primary" size="small" round :loading="loadingPlot" @click="redrawImage">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :md="16" :lg="18" :xl="19">
                <div v-if="explainBannerText" class="iml-explain-banner" role="status">
                    <div class="iml-explain-banner-main">
                        <i class="el-icon-data-line" aria-hidden="true"></i>
                        <span>{{ explainBannerText }}</span>
                    </div>
                    <el-button
                        type="text"
                        size="mini"
                        icon="el-icon-close"
                        class="iml-explain-banner-close"
                        aria-label="Dismiss explanation notice"
                        @click="explainBannerText = ''"
                    ></el-button>
                </div>

                <el-alert
                    v-if="plotsStale && responseMethods.length > 0"
                    type="warning"
                    show-icon
                    :closable="false"
                    class="iml-stale-banner"
                    :title="$te('views.apps.supervised_learning.exploration.iml.selection_changed') ? $t('views.apps.supervised_learning.exploration.iml.selection_changed') : 'Selected models or resample changed — click Plot image to update interpretation plots.'"
                ></el-alert>

                <!-- Clean empty / loading surface when no interpretation plots have been generated yet -->
                <plot-viewer
                    v-if="responseMethods.length === 0"
                    src=""
                    title="Model Interpretation"
                    :loading="loadingPlot"
                    loading-text="Computing model interpretation plots..."
                    :cached="isPlotCached"
                    :cached-at="plotCachedAt"
                    :error-message="plotErrorMessage"
                    empty-title="No interpretation plots generated yet"
                    empty-description="Choose top variables and one or more analysis methods on the left, then click Plot image."
                    empty-hint="For Heatmap and ALE (2D interaction) plots, select at least 2 features."
                    :show-empty-action="true"
                    empty-action-text="Plot image"
                    @cancel="cancelPlotRequest"
                    @generate="redrawImage"
                    @rerender="redrawImage(true)"
                ></plot-viewer>

                <el-row v-else>
                    <el-tabs v-model="activeModelTab" class="iml-model-tabs">
                        <el-tab-pane v-for="methodName in responseMethods" :key="methodName" :name="methodName">
                            <span slot="label">{{ methodName }}</span>

                            <el-tabs tab-position="top" class="inner-tabs" v-model="activeModelTabPlots[methodName]">
                                <template v-for="imageType in getPlotTypesForMethod(methodName)">
                                    <el-tab-pane
                                        :key="imageType + '_' + methodName"
                                        :name="imageType + '_' + methodName"
                                    >
                                        <span slot="label" class="tab-label-inline">
                                            <span v-if="plotDescriptions[imageType]">
                                                {{ plotDescriptions[imageType].title }}
                                            </span>
                                            <span v-else>{{ imageType }}</span>
                                            <el-tooltip placement="top" style="padding-left: 5px" v-if="plotDescriptions[imageType]">
                                                <div slot="content">
                                                    <strong>{{ plotDescriptions[imageType].title }}</strong>
                                                    <p>{{ plotDescriptions[imageType].description }}</p>
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </span>

                                        <el-tabs
                                            :tab-position="responsiveTabPosition('left', 1024)"
                                            v-model="activeModelTabPlotsFeature[imageType + '_' + methodName]"
                                        >
                                            <template v-for="featureName in getFeaturesForPlot(imageType, methodName)">
                                                <el-tab-pane
                                                    :key="imageType + '_' + methodName + '_' + featureName"
                                                    :name="imageType + '_' + methodName + '_' + featureName"
                                                >
                                                    <span slot="label" class="tab-label-inline">{{ featureName }}</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl(imageType, methodName, featureName)"
                                                        :title="methodName + ' · ' + (plotDescriptions[imageType] ? plotDescriptions[imageType].title : imageType) + ' · ' + featureName"
                                                        :filename="'modelInterpretation_' + imageType + '_' + methodName + '_' + featureName"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating interpretation plot..."
                                                        :show-svg-download="hasSvgAsset(imageType, methodName, featureName)"
                                                        :resolve-svg="getSvgResolver(imageType, methodName, featureName)"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage(imageType, methodName, featureName)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </template>
                                        </el-tabs>
                                    </el-tab-pane>
                                </template>
                            </el-tabs>
                        </el-tab-pane>
                    </el-tabs>
                </el-row>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchModelInterpretationPlot } from "@/api/plots";
import { getVariableImportance } from "@/api/backend";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache, buildPlotCacheKey, getCachedPlotResponse } from "@/utils/plotCache";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

var PAIRWISE_OR_INTERACTION_PLOTS = ["heatmap", "iml_interaction", "iml_featureeffect_ale"];
var TWO_DIM_PLOTS = ["heatmap", "iml_featureeffect_ale"];
var DEFAULT_IML_SETTINGS = {
    theme: "theme_bw",
    colorPalette: "Set1",
    aspect_ratio: 1,
    plot_size: 12,
    fontSize: 24,
    pointSize: 0.5,
    labelSize: 4,
    displayVariableImportance: [],
    selectedPlots: ["iml_featureeffect_pdp_ice"],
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
        .map(function (v) {
            return String(v);
        })
        .join(",");
}

function clampFinite(val, min, max, fallback) {
    if (typeof val !== "number" || !isFinite(val)) {
        return fallback;
    }
    if (val < min) {
        return min;
    }
    if (val > max) {
        return max;
    }
    return val;
}

function sanitizeStringMap(obj) {
    var clean = sanitizeScalarObject(obj);
    var out = {};
    var keys = Object.keys(clean);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (typeof clean[k] === "string" && clean[k].length > 0) {
            out[k] = clean[k];
        }
    }
    return out;
}

function buildAssetKey(imageType, methodName, featureName) {
    return imageType + "|" + methodName + "|" + featureName;
}

function hasAnyValidInterpretationPayload(respData) {
    if (!respData || typeof respData !== "object") {
        return false;
    }
    var respKeys = Object.keys(respData);
    for (var r = 0; r < respKeys.length; r++) {
        var rk = respKeys[r];
        if (rk === "saveObjectHash") {
            continue;
        }
        var sec = respData[rk];
        if (!sec || typeof sec !== "object") {
            continue;
        }
        var methodKeys = Object.keys(sec);
        for (var m = 0; m < methodKeys.length; m++) {
            var fmap = sec[methodKeys[m]];
            if (!fmap || typeof fmap !== "object") {
                continue;
            }
            var featKeys = Object.keys(fmap);
            for (var f = 0; f < featKeys.length; f++) {
                var val = fmap[featKeys[f]];
                if (typeof val === "string" && isValidPlotPayload(val)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function getNumericImportance(item) {
    if (!item || typeof item !== "object") {
        return -Infinity;
    }
    var perc = parseFloat(item.score_perc);
    if (isFinite(perc)) {
        return perc;
    }
    var scoreNo = parseFloat(item.score_no);
    if (isFinite(scoreNo)) {
        return scoreNo;
    }
    return -Infinity;
}

export default {
    name: "modelInterpretationTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
    },
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        jobDetailsData: {
            type: Object,
            default: function () {
                return {};
            },
        },
        explainFeaturesRequest: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            loadingPlot: false,
            loadingVars: false,
            plotErrorMessage: "",
            explainBannerText: "",
            plotsStale: false,
            isPlotCached: false,
            plotCachedAt: 0,

            activeModelTab: "",
            activeModelTabPlots: {},
            activeModelTabPlotsFeature: {},
            responseMethods: [],
            plotUrls: Object.freeze({}),
            svgAvailability: Object.freeze({}),
            saveObjectHash: "",
            fullImportanceRows: [],

            plotDescriptions: {
                scatter: {
                    title: "Scatter Plot",
                    description:
                        "Scatter plots visualize the relationship between two variables by displaying them as points distributed across a Cartesian plane. They help illustrate how changes in feature values could affect the model's output.",
                },
                heatmap: {
                    title: "Heatmap",
                    description:
                        "Heatmaps depict the interactions between two features by coloring cells according to the model’s output for combinations of feature values, showing how joint variations influence the prediction.",
                },
                ice: {
                    title: "ICE Plot",
                    description:
                        "ICE plots (Individual Conditional Expectation) visualize the change in the prediction outcome as a feature varies while all other features are held constant, highlighting the marginal effect of each feature.",
                },
                lime: {
                    title: "LIME Plot",
                    description:
                        "LIME plots (Local Interpretable Model-agnostic Explanations) explain individual predictions by showing which features were most influential, helping to demystify the model’s behavior on a case-by-case basis.",
                },
                iml_featureimp: {
                    title: "Feature Importance",
                    description:
                        "This plot illustrates the importance of each feature in the predictive model, showing which features have the most significant impact on the model's predictions.",
                },
                iml_interaction: {
                    title: "Interaction Effects",
                    description: "This plot shows the interaction effects between features, highlighting how the combination of different features affects the model's output.",
                },
                iml_featureeffect_ale: {
                    title: "ALE Plot",
                    description:
                        "ALE plots (Accumulated Local Effects) visualize how features impact the prediction on average, focusing on how the model’s output changes when a feature varies over its distribution.",
                },
                iml_featureeffect_pdp_ice: {
                    title: "PDP and ICE Plot",
                    description:
                        "This combined plot uses Partial Dependence Plots (PDP) and Individual Conditional Expectation (ICE) plots to show both average and individual feature effects on the model's prediction.",
                },
            },

            selectedOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes,
            },
            settingsForm: {
                theme: "theme_bw",
                colorPalette: "Set1",
                aspect_ratio: 1,
                plot_size: 12,
                fontSize: 24,
                pointSize: 0.5,
                labelSize: 4,
                displayVariableImportance: [],
                selectedPlots: ["iml_featureeffect_pdp_ice"],
            },
        };
    },
    computed: {
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.selectedQueueID) || 0;
        },
        selectedQueueID() {
            return this.$store.getters.pandoraExplorationSelectedQueueID;
        },
        selectedOutcomeOptionsIDs() {
            return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs || [0];
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            },
        },
        displayVariableImportance: {
            get() {
                return this.$store.getters.pandoraExplorationDisplayVariableImportance;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDisplayVariableImportance", value);
            },
        },
        /** Deduplicated features ranked in DESCENDING order of importance across full cached list */
        uniqueDisplayVariableImportance() {
            var source =
                Array.isArray(this.fullImportanceRows) && this.fullImportanceRows.length > 0
                    ? this.fullImportanceRows
                    : Array.isArray(this.displayVariableImportance)
                    ? this.displayVariableImportance
                    : [];

            var bestByFeature = Object.create(null);
            for (var i = 0; i < source.length; i++) {
                var item = source[i];
                if (!item || !item.feature_name) {
                    continue;
                }
                var existing = bestByFeature[item.feature_name];
                if (!existing || getNumericImportance(item) > getNumericImportance(existing)) {
                    bestByFeature[item.feature_name] = item;
                }
            }

            var keys = Object.keys(bestByFeature);
            var uniqueArray = [];
            for (var k = 0; k < keys.length; k++) {
                uniqueArray.push(bestByFeature[keys[k]]);
            }

            // Descending order (highest importance first)
            uniqueArray.sort(function (a, b) {
                var diff = getNumericImportance(b) - getNumericImportance(a);
                if (diff !== 0) {
                    return diff;
                }
                var nameA = String(a.original || a.feature_name || "");
                var nameB = String(b.original || b.feature_name || "");
                return nameA < nameB ? -1 : nameA > nameB ? 1 : 0;
            });

            return uniqueArray;
        },
        selectedTwoDimLabels() {
            var selected = Array.isArray(this.settingsForm.selectedPlots) ? this.settingsForm.selectedPlots : [];
            var labels = [];
            for (var i = 0; i < TWO_DIM_PLOTS.length; i++) {
                var key = TWO_DIM_PLOTS[i];
                if (selected.indexOf(key) !== -1) {
                    labels.push(this.plotDescriptions[key] ? this.plotDescriptions[key].title : key);
                }
            }
            return labels;
        },
        twoDimFeatureHint() {
            if (this.selectedTwoDimLabels.length === 0) {
                return "";
            }
            var count = Array.isArray(this.settingsForm.displayVariableImportance) ? this.settingsForm.displayVariableImportance.length : 0;
            if (count >= 2) {
                return "";
            }
            var plotNames = this.selectedTwoDimLabels.join(" & ");
            if (count === 1) {
                return plotNames + " require at least 2 features (currently 1 selected). Add another variable to compute 2D interactions.";
            }
            return plotNames + " compute pairwise 2D interactions and require at least 2 features. Select 2+ variables or leave empty to auto-pick top ranked features.";
        },
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._svgResolvers = Object.create(null);
        this._cancelSource = null;
        this._varsCancelSource = null;
        this._reqSeq = 0;
        this._peekSeq = 0;
        this._varsSeq = 0;
        this._varsCacheKey = "";
        this._varsInFlightKey = "";
        this._isViewActive = Boolean(this.isActive);
        this._varsDirty = false;
        this._cachePeekDirty = false;
        this._isHydratingIml = false;
        this._isClearingPlots = false;
        this._pendingExplainReq = null;
        this._lastHandledExplainReqId = null;
        this._preferredPlotTypeOnce = "";
        this._userClearedVars = false;
        this._hasSavedExplicitEmptyVars = false;
        this._autoSeededKey = "";
        this._savedActiveModelTab = "";
        this._savedActiveModelTabPlots = {};
        this._savedActiveModelTabPlotsFeature = {};
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastOutcomeSig = arraySig(this.selectedOutcomeOptionsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedPersist = debounce(() => {
            this.persistImlState();
        }, 150);
        this.hydrateImlState();
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastOutcomeSig = arraySig(this.selectedOutcomeOptionsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.explainFeaturesRequest && typeof this.explainFeaturesRequest === "object") {
            this.queueExplainFeaturesRequest(this.explainFeaturesRequest);
        } else if (!this.isTabDisabled && this._isViewActive) {
            this.ensureFullImportanceVarsLoaded();
            this.peekCachedPlot();
        } else if (!this.isTabDisabled) {
            this._varsDirty = true;
            this._cachePeekDirty = true;
        }
    },
    activated() {
        this._isViewActive = true;
        if (this.explainFeaturesRequest && typeof this.explainFeaturesRequest === "object") {
            var propId =
                typeof this.explainFeaturesRequest.id !== "undefined" && this.explainFeaturesRequest.id !== null
                    ? String(this.explainFeaturesRequest.id)
                    : "";
            if (!propId || propId !== this._lastHandledExplainReqId) {
                this.queueExplainFeaturesRequest(this.explainFeaturesRequest);
                return;
            }
        }
        if (this._pendingExplainReq && !this.isTabDisabled) {
            this._varsDirty = false;
            this.ensureFullImportanceVarsLoaded();
            return;
        }
        if (this._varsDirty && !this.isTabDisabled) {
            this._varsDirty = false;
            this.ensureFullImportanceVarsLoaded();
        } else if (!this.isTabDisabled && this.responseMethods.length === 0 && !this.loadingVars) {
            this.ensureFullImportanceVarsLoaded();
        }
        if (!this.isTabDisabled && (this._cachePeekDirty || this.responseMethods.length === 0)) {
            this._cachePeekDirty = false;
            this.peekCachedPlot();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        if (this._debouncedPersist && typeof this._debouncedPersist.clear === "function") {
            this._debouncedPersist.clear();
        }
        this._reqSeq += 1;
        this._peekSeq += 1;
        this._varsSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        if (this._varsCancelSource) {
            this._varsCancelSource.cancel("Component destroyed");
            this._varsCancelSource = null;
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = null;
        this._svgResolvers = null;
    },
    methods: {
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":iml";
        },
        hydrateImlState() {
            this._isHydratingIml = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var hasSaved = saved !== null && typeof saved === "object" && !Array.isArray(saved);

            this._savedActiveModelTab = hasSaved && typeof saved.activeModelTab === "string" ? saved.activeModelTab : "";
            this._savedActiveModelTabPlots =
                hasSaved && saved.activeModelTabPlots && typeof saved.activeModelTabPlots === "object"
                    ? sanitizeStringMap(saved.activeModelTabPlots)
                    : {};
            this._savedActiveModelTabPlotsFeature =
                hasSaved && saved.activeModelTabPlotsFeature && typeof saved.activeModelTabPlotsFeature === "object"
                    ? sanitizeStringMap(saved.activeModelTabPlotsFeature)
                    : {};

            var savedForm =
                hasSaved && saved.settingsForm && typeof saved.settingsForm === "object"
                    ? sanitizeScalarObject(saved.settingsForm, 60)
                    : {};
            var nextForm = Object.assign({}, DEFAULT_IML_SETTINGS, {
                displayVariableImportance: [],
                selectedPlots: DEFAULT_IML_SETTINGS.selectedPlots.slice(),
            });
            if (typeof savedForm.theme === "string" && savedForm.theme.length > 0) {
                nextForm.theme = savedForm.theme;
            }
            if (typeof savedForm.colorPalette === "string" && savedForm.colorPalette.length > 0) {
                nextForm.colorPalette = savedForm.colorPalette;
            }
            nextForm.aspect_ratio = clampFinite(savedForm.aspect_ratio, 1, 4, DEFAULT_IML_SETTINGS.aspect_ratio);
            nextForm.plot_size = clampFinite(savedForm.plot_size, 1, 48, DEFAULT_IML_SETTINGS.plot_size);
            nextForm.fontSize = clampFinite(savedForm.fontSize, 8, 124, DEFAULT_IML_SETTINGS.fontSize);
            nextForm.pointSize = clampFinite(savedForm.pointSize, 0.1, 12, DEFAULT_IML_SETTINGS.pointSize);
            nextForm.labelSize = clampFinite(savedForm.labelSize, 0.1, 124, DEFAULT_IML_SETTINGS.labelSize);

            if (Array.isArray(savedForm.displayVariableImportance)) {
                nextForm.displayVariableImportance = savedForm.displayVariableImportance.filter(function (v) {
                    return typeof v === "string" && v.length > 0;
                });
            }
            if (Array.isArray(savedForm.selectedPlots)) {
                var plotDefs = this.plotDescriptions || {};
                var validPlots = savedForm.selectedPlots.filter(function (p) {
                    return typeof p === "string" && Object.prototype.hasOwnProperty.call(plotDefs, p);
                });
                nextForm.selectedPlots = validPlots.length > 0 || savedForm.selectedPlots.length === 0
                    ? validPlots
                    : DEFAULT_IML_SETTINGS.selectedPlots.slice();
            }

            this._userClearedVars = Boolean(hasSaved && saved.userClearedVars === true);
            this._hasSavedExplicitEmptyVars = Boolean(
                hasSaved &&
                    saved.userClearedVars === true &&
                    Array.isArray(savedForm.displayVariableImportance) &&
                    savedForm.displayVariableImportance.length === 0
            );

            this.settingsForm = nextForm;
            this.$nextTick(() => {
                this._isHydratingIml = false;
            });
        },
        persistImlState() {
            if (this._isHydratingIml || this._isClearingPlots) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            writeSessionState(scope, {
                activeModelTab: this._savedActiveModelTab || "",
                activeModelTabPlots: sanitizeStringMap(this._savedActiveModelTabPlots),
                activeModelTabPlotsFeature: sanitizeStringMap(this._savedActiveModelTabPlotsFeature),
                userClearedVars: Boolean(this._userClearedVars),
                settingsForm: sanitizeScalarObject(this.settingsForm, 60),
            });
        },
        handleVarsCleared() {
            this._userClearedVars = true;
            this._hasSavedExplicitEmptyVars = true;
            this.explainBannerText = "";
            this.persistImlState();
        },
        handleVarsRemoveTag() {
            if (!Array.isArray(this.settingsForm.displayVariableImportance) || this.settingsForm.displayVariableImportance.length === 0) {
                this._userClearedVars = true;
                this._hasSavedExplicitEmptyVars = true;
            }
        },
        handleVarsChange(val) {
            if (this._isHydratingIml) {
                return;
            }
            if (Array.isArray(val) && val.length > 0) {
                this._userClearedVars = false;
                this._hasSavedExplicitEmptyVars = false;
            } else {
                this._userClearedVars = true;
                this._hasSavedExplicitEmptyVars = true;
            }
        },
        queueExplainFeaturesRequest(req) {
            if (!req || typeof req !== "object") {
                return;
            }
            var reqId = typeof req.id !== "undefined" && req.id !== null ? String(req.id) : "";
            if (reqId && this._lastHandledExplainReqId === reqId) {
                return;
            }
            this._pendingExplainReq = {
                id: reqId || String(Date.now()),
                features: Array.isArray(req.features) ? req.features.slice() : [],
                plotKeys: Array.isArray(req.plotKeys) ? req.plotKeys.slice() : [],
                source: typeof req.source === "string" && req.source ? req.source : "manual",
            };
            if (!this._isViewActive || this.isTabDisabled) {
                this._varsDirty = true;
                return;
            }
            var nextKey = this.buildVarsCacheKey();
            if (this._varsCacheKey === nextKey && !this.loadingVars && this.uniqueDisplayVariableImportance.length > 0) {
                this.applyExplainFeaturesRequest(this._pendingExplainReq);
            } else {
                this.ensureFullImportanceVarsLoaded();
            }
        },
        applyExplainFeaturesRequest(req) {
            if (!req || typeof req !== "object") {
                return;
            }
            this._pendingExplainReq = null;
            if (req.id !== undefined && req.id !== null) {
                this._lastHandledExplainReqId = String(req.id);
            }
            if (this.isTabDisabled) {
                return;
            }

            var pool = Array.isArray(this.uniqueDisplayVariableImportance) ? this.uniqueDisplayVariableImportance : [];
            var normalizeKey = function (str) {
                return String(str || "")
                    .trim()
                    .toLowerCase()
                    .replace(/[`]/g, "")
                    .replace(/[\s/]+/g, "_");
            };
            var byExactLower = Object.create(null);
            var byNormalized = Object.create(null);
            for (var i = 0; i < pool.length; i++) {
                var item = pool[i];
                if (!item || !item.feature_name) {
                    continue;
                }
                var fn = String(item.feature_name).trim();
                var orig = item.original ? String(item.original).trim() : "";
                if (fn && !byExactLower[fn.toLowerCase()]) {
                    byExactLower[fn.toLowerCase()] = fn;
                }
                if (orig && !byExactLower[orig.toLowerCase()]) {
                    byExactLower[orig.toLowerCase()] = fn;
                }
                var nfn = normalizeKey(fn);
                if (nfn && !byNormalized[nfn]) {
                    byNormalized[nfn] = fn;
                }
                if (orig) {
                    var norig = normalizeKey(orig);
                    if (norig && !byNormalized[norig]) {
                        byNormalized[norig] = fn;
                    }
                }
            }

            var rawReqFeats = Array.isArray(req.features) ? req.features : [];
            var matched = [];
            var seenMatched = Object.create(null);
            for (var j = 0; j < rawReqFeats.length; j++) {
                var rf = typeof rawReqFeats[j] === "string" ? rawReqFeats[j].trim() : "";
                if (!rf) {
                    continue;
                }
                var resolved = byExactLower[rf.toLowerCase()] || byNormalized[normalizeKey(rf)] || "";
                if (resolved && !seenMatched[resolved]) {
                    seenMatched[resolved] = true;
                    matched.push(resolved);
                    if (matched.length >= 5) {
                        break;
                    }
                }
            }

            var hadRequestedFeatures = rawReqFeats.length > 0;
            var usedFallbackTop = false;
            if (matched.length === 0 && pool.length > 0) {
                usedFallbackTop = true;
                var topCount = Math.min(3, pool.length);
                for (var t = 0; t < topCount; t++) {
                    var topFn = String(pool[t].feature_name);
                    if (topFn && !seenMatched[topFn]) {
                        seenMatched[topFn] = true;
                        matched.push(topFn);
                    }
                }
            }
            matched = matched.slice(0, 5);

            var plotDefs = this.plotDescriptions || {};
            var requestedPlots =
                Array.isArray(req.plotKeys) && req.plotKeys.length > 0
                    ? req.plotKeys
                    : ["iml_featureeffect_pdp_ice", "iml_featureimp"];
            var validPlotKeys = [];
            var seenPlots = Object.create(null);
            for (var p = 0; p < requestedPlots.length; p++) {
                var pk = requestedPlots[p];
                if (typeof pk === "string" && Object.prototype.hasOwnProperty.call(plotDefs, pk) && !seenPlots[pk]) {
                    seenPlots[pk] = true;
                    validPlotKeys.push(pk);
                }
            }
            if (validPlotKeys.length === 0) {
                validPlotKeys = ["iml_featureeffect_pdp_ice", "iml_featureimp"];
            }

            this._isHydratingIml = true;
            this.settingsForm.displayVariableImportance = matched;
            this.settingsForm.selectedPlots = validPlotKeys;
            this._userClearedVars = false;
            this._hasSavedExplicitEmptyVars = false;
            this._autoSeededKey = this.buildVarsCacheKey();
            this.plotsStale = false;
            this._preferredPlotTypeOnce =
                validPlotKeys.indexOf("iml_featureeffect_pdp_ice") !== -1
                    ? "iml_featureeffect_pdp_ice"
                    : validPlotKeys[0];

            var sourceLabelMap = {
                variableImportance: "Variable Importance",
                varImp: "Variable Importance",
                "Variable Importance": "Variable Importance",
                samr: "SAMR",
                SAMR: "SAMR",
                predict: "External Validation",
                "predict-cohort": "External Validation",
                PredictCohortDialog: "External Validation",
                "External Validation": "External Validation",
            };
            var rawSrc = typeof req.source === "string" && req.source ? req.source : "";
            var srcLabel = sourceLabelMap[rawSrc] || (rawSrc && rawSrc !== "manual" ? rawSrc : "");
            var noun = matched.length === 1 ? "feature" : "features";
            if (matched.length > 0) {
                if (hadRequestedFeatures && usedFallbackTop) {
                    this.explainBannerText =
                        "Requested " +
                        (srcLabel ? srcLabel + " " : "") +
                        "features were not present in the selected models — showing top " +
                        matched.length +
                        " consensus " +
                        noun;
                } else if (usedFallbackTop) {
                    this.explainBannerText =
                        "Explaining top " +
                        matched.length +
                        " consensus " +
                        noun +
                        (srcLabel ? " from " + srcLabel : "");
                } else {
                    this.explainBannerText =
                        "Explaining " +
                        matched.length +
                        " " +
                        noun +
                        (srcLabel ? " from " + srcLabel : "");
                }
            } else {
                this.explainBannerText = srcLabel ? "Explaining model features from " + srcLabel : "";
            }

            this.$nextTick(() => {
                this._isHydratingIml = false;
                this.persistImlState();
            });
            this.handleFetchModelInterpretationPlot(false);
        },
        maybeAutoSeedDefaultPlot() {
            if (
                this.isTabDisabled ||
                !this._isViewActive ||
                this.loadingPlot ||
                this._pendingExplainReq ||
                this._userClearedVars ||
                this._hasSavedExplicitEmptyVars
            ) {
                return;
            }
            if (Array.isArray(this.responseMethods) && this.responseMethods.length > 0) {
                return;
            }
            if (Array.isArray(this.settingsForm.displayVariableImportance) && this.settingsForm.displayVariableImportance.length > 0) {
                return;
            }
            var pool = Array.isArray(this.uniqueDisplayVariableImportance) ? this.uniqueDisplayVariableImportance : [];
            if (pool.length === 0) {
                return;
            }
            var cacheKey = this.buildVarsCacheKey();
            if (!cacheKey || this._autoSeededKey === cacheKey) {
                return;
            }
            this._autoSeededKey = cacheKey;

            var topCount = Math.min(3, pool.length);
            var topFeats = [];
            for (var i = 0; i < topCount; i++) {
                if (pool[i] && pool[i].feature_name) {
                    topFeats.push(String(pool[i].feature_name));
                }
            }
            if (topFeats.length === 0) {
                return;
            }

            this._isHydratingIml = true;
            this.settingsForm.displayVariableImportance = topFeats;
            this.settingsForm.selectedPlots = ["iml_featureeffect_pdp_ice"];
            this.plotsStale = false;
            this._preferredPlotTypeOnce = "iml_featureeffect_pdp_ice";
            this.explainBannerText =
                "Auto-seeded top " +
                topFeats.length +
                " consensus " +
                (topFeats.length === 1 ? "feature" : "features") +
                " (PDP + ICE)";
            this.$nextTick(() => {
                this._isHydratingIml = false;
                this.persistImlState();
            });
            this.handleFetchModelInterpretationPlot(false);
        },
        handleVarsReady() {
            if (this.isTabDisabled || !this._isViewActive) {
                return;
            }
            if (this._pendingExplainReq) {
                this.applyExplainFeaturesRequest(this._pendingExplainReq);
                return;
            }
            this.maybeAutoSeedDefaultPlot();
        },
        formatVarScore(item) {
            var perc = parseFloat(item && item.score_perc);
            if (isFinite(perc)) {
                return perc.toFixed(1) + "%";
            }
            return "";
        },
        buildVarsCacheKey() {
            var models = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.join(",") : "";
            return String(this.effectiveQueueId) + "|" + String(this.selectedFeatureSetId) + "|" + models;
        },
        ensureFullImportanceVarsLoaded() {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                this.fullImportanceRows = [];
                this._varsCacheKey = "";
                this._varsInFlightKey = "";
                return;
            }
            var nextKey = this.buildVarsCacheKey();
            if (this._varsCacheKey === nextKey && this.fullImportanceRows.length > 0) {
                this.handleVarsReady();
                return;
            }
            if (this.loadingVars && this._varsInFlightKey === nextKey && this._varsCancelSource) {
                return;
            }
            if (this._varsCancelSource) {
                this._varsCancelSource.cancel("Superseded variables fetch");
            }
            var source = axios.CancelToken.source();
            this._varsCancelSource = source;
            this._varsInFlightKey = nextKey;
            var seq = this._varsSeq + 1;
            this._varsSeq = seq;
            this.loadingVars = true;

            getVariableImportance(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs,
                    selectedOutcomeOptionsIDs: this.selectedOutcomeOptionsIDs,
                    page: 1,
                    page_size: 1000,
                    sort: false,
                    sort_by: "score_perc",
                },
                { cancelToken: source.token, silentError: true }
            )
                .then((response) => {
                    if (seq !== this._varsSeq) {
                        return;
                    }
                    this._varsCancelSource = null;
                    this._varsInFlightKey = "";
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.data)) {
                        this.fullImportanceRows = Object.freeze(response.data.data);
                        this._varsCacheKey = nextKey;
                    }
                    this.loadingVars = false;
                    this.handleVarsReady();
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq === this._varsSeq) {
                        this._varsCancelSource = null;
                        this._varsInFlightKey = "";
                        this.loadingVars = false;
                        if (this._pendingExplainReq) {
                            this.handleVarsReady();
                        }
                    }
                });
        },
        getPlotTypesForMethod(methodName) {
            var types = [];
            var allTypes = Object.keys(this.plotUrls || {});
            for (var i = 0; i < allTypes.length; i++) {
                var t = allTypes[i];
                var byMethod = this.plotUrls[t];
                if (byMethod && byMethod[methodName] && Object.keys(byMethod[methodName]).length > 0) {
                    types.push(t);
                }
            }
            return types;
        },
        getFeaturesForPlot(imageType, methodName) {
            var byMethod = this.plotUrls && this.plotUrls[imageType];
            var byFeat = byMethod && byMethod[methodName];
            return byFeat && typeof byFeat === "object" ? Object.keys(byFeat) : [];
        },
        getPlotUrl(imageType, methodName, featureName) {
            var byMethod = this.plotUrls && this.plotUrls[imageType];
            var byFeat = byMethod && byMethod[methodName];
            return byFeat && byFeat[featureName] ? byFeat[featureName] : "";
        },
        hasSvgAsset(imageType, methodName, featureName) {
            return Boolean(this.svgAvailability && this.svgAvailability[buildAssetKey(imageType, methodName, featureName)]);
        },
        getSvgBase64ForAsset(imageType, methodName, featureName) {
            if (!this._svgStore) {
                return "";
            }
            var raw = this._svgStore[buildAssetKey(imageType, methodName, featureName)];
            return typeof raw === "string" ? raw : "";
        },
        getSvgResolver(imageType, methodName, featureName) {
            var key = buildAssetKey(imageType, methodName, featureName);
            if (!this._svgResolvers) {
                this._svgResolvers = Object.create(null);
            }
            if (!this._svgResolvers[key]) {
                var self = this;
                this._svgResolvers[key] = function () {
                    return self.getSvgBase64ForAsset(imageType, methodName, featureName);
                };
            }
            return this._svgResolvers[key];
        },
        clearPlotAssets() {
            this._isClearingPlots = true;
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._svgResolvers = Object.create(null);
            this.plotUrls = Object.freeze({});
            this.svgAvailability = Object.freeze({});
            this.activeModelTab = "";
            this.activeModelTabPlots = {};
            this.activeModelTabPlotsFeature = {};
            this.responseMethods = [];
            this.saveObjectHash = "";
            this.plotsStale = false;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this.$nextTick(() => {
                this._isClearingPlots = false;
            });
        },
        cancelPlotRequest() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("Cancelled by user");
                this._cancelSource = null;
            }
            this.loadingPlot = false;
            this.$message({
                type: "info",
                message: "Plot request cancelled. Note: the single-threaded R plot server may still finish the active job in the background.",
                duration: 5000,
            });
        },
        isHeavyInterpretationJob() {
            var modelCount = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.length : 0;
            if (modelCount > 2) {
                return true;
            }
            var selectedPlots = Array.isArray(this.settingsForm.selectedPlots) ? this.settingsForm.selectedPlots : [];
            var hasPairwise = selectedPlots.some(function (p) {
                return PAIRWISE_OR_INTERACTION_PLOTS.indexOf(p) !== -1;
            });
            var featureCount = Array.isArray(this.settingsForm.displayVariableImportance)
                ? this.settingsForm.displayVariableImportance.length
                : 0;
            return Boolean(hasPairwise && featureCount > 3);
        },
        redrawImage(forceRefresh) {
            var shouldForce = forceRefresh === true;
            if (this.isTabDisabled !== false) {
                return;
            }
            if (this.settingsForm.selectedPlots.length === 0) {
                this.$message({
                    type: "warning",
                    message: "Please select at least one plot type.",
                });
                return;
            }

            if (this.selectedTwoDimLabels.length > 0 && this.settingsForm.displayVariableImportance.length === 1) {
                this.$message({
                    type: "warning",
                    message: this.selectedTwoDimLabels.join(" & ") + " require at least 2 features. Please pick one more variable or clear Vars to auto-select.",
                });
                return;
            }

            if (this.isHeavyInterpretationJob()) {
                this.$confirm(
                    "Running interpretation on more than 2 models or pairwise interaction plots with more than 3 features can take several minutes. Continue?",
                    "Confirm Heavy Computation",
                    {
                        confirmButtonText: "Run",
                        cancelButtonText: "Cancel",
                        type: "warning",
                    }
                )
                    .then(() => {
                        this.explainBannerText = "";
                        this.handleFetchModelInterpretationPlot(shouldForce);
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: "Redraw cancelled",
                        });
                    });
            } else {
                this.explainBannerText = "";
                this.handleFetchModelInterpretationPlot(shouldForce);
            }
        },
        downloadRawData() {
            if (!this.saveObjectHash) {
                return;
            }
            const downloadLink =
                this.$store.getters.user_settings_server_address_plots +
                "/plots/general/download-saved-object?objectHash=" +
                encodeURIComponent(this.saveObjectHash);
            window.open(downloadLink, "_blank");
        },
        buildPlotQuery() {
            return {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: Object.assign({}, this.settingsForm, {
                    displayVariableImportance: Array.isArray(this.settingsForm.displayVariableImportance)
                        ? this.settingsForm.displayVariableImportance.slice()
                        : [],
                    selectedPlots: Array.isArray(this.settingsForm.selectedPlots)
                        ? this.settingsForm.selectedPlots.slice()
                        : [],
                    selectedOutcomeOptionsIDs: Array.isArray(this.selectedOutcomeOptionsIDs)
                        ? this.selectedOutcomeOptionsIDs.slice()
                        : [0],
                }),
            };
        },
        /** Silent IndexedDB cache peek so previously generated IML/PDP plots restore without triggering R */
        peekCachedPlot() {
            if (
                this.isTabDisabled ||
                !this._isViewActive ||
                this.loadingPlot ||
                !this.selectedFeatureSetId ||
                !Array.isArray(this.selectedModelsIDs) ||
                this.selectedModelsIDs.length === 0 ||
                !Array.isArray(this.settingsForm.selectedPlots) ||
                this.settingsForm.selectedPlots.length === 0
            ) {
                return;
            }
            var query = this.buildPlotQuery();
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;
            var cacheKey = "";
            try {
                cacheKey = buildPlotCacheKey(userId, "/plots/model-interpretation/render-plot", query);
            } catch (e) {
                return;
            }
            if (!cacheKey) {
                return;
            }
            var peekSeq = this._peekSeq + 1;
            this._peekSeq = peekSeq;
            var reqSeq = this._reqSeq;

            Promise.resolve(getCachedPlotResponse(cacheKey))
                .then((entry) => {
                    if (peekSeq !== this._peekSeq || reqSeq !== this._reqSeq || this.loadingPlot || !this._blobRegistry) {
                        return;
                    }
                    if (!entry || typeof entry !== "object") {
                        return;
                    }
                    var cachedResponse = entry.response ? entry.response : entry.data ? { data: entry.data } : null;
                    var respData = cachedResponse && cachedResponse.data ? cachedResponse.data.message : null;
                    if (!hasAnyValidInterpretationPayload(respData)) {
                        return;
                    }
                    var cachedAt = typeof entry.cachedAt === "number" ? entry.cachedAt : 0;
                    this.plotErrorMessage = "";
                    this.plotsStale = false;
                    this.applyInterpretationResponse(cachedResponse, true, cachedAt);
                })
                .catch(() => {
                    // Silent cache peek failure must never disturb UI or trigger R server load
                });
        },
        applyInterpretationResponse(response, wasCached, cachedAt) {
            const respData = response && response.data ? response.data.message : null;

            // Snapshot preferred tabs before clearing existing plot assets
            var desiredModelTab = this.activeModelTab || this._savedActiveModelTab || "";
            var desiredModelTabPlots = Object.assign(
                {},
                sanitizeStringMap(this._savedActiveModelTabPlots),
                sanitizeStringMap(this.activeModelTabPlots)
            );
            var desiredModelTabPlotsFeature = Object.assign(
                {},
                sanitizeStringMap(this._savedActiveModelTabPlotsFeature),
                sanitizeStringMap(this.activeModelTabPlotsFeature)
            );

            this.clearPlotAssets();

            var nextUrls = {};
            var svgAvailMap = {};
            var methods = [];
            var methodsSeen = Object.create(null);
            var nextActivePlots = {};
            var nextActiveFeatures = {};

            if (respData && typeof respData === "object") {
                var respKeys = Object.keys(respData);
                // Collect base plot types (ignoring saveObjectHash and *_png suffixes)
                var baseTypes = [];
                var baseSeen = Object.create(null);
                for (var r = 0; r < respKeys.length; r++) {
                    var rk = respKeys[r];
                    if (rk === "saveObjectHash") {
                        continue;
                    }
                    var base = rk.length > 4 && rk.slice(-4) === "_png" ? rk.slice(0, -4) : rk;
                    if (!baseSeen[base]) {
                        baseSeen[base] = true;
                        baseTypes.push(base);
                    }
                }

                for (var b = 0; b < baseTypes.length; b++) {
                    var imageType = baseTypes[b];
                    var svgSection = respData[imageType];
                    var pngSection = respData[imageType + "_png"];

                    var methodKeysSet = Object.create(null);
                    var collectMethodKeys = function (sec) {
                        if (!sec || typeof sec !== "object") {
                            return;
                        }
                        Object.keys(sec).forEach(function (mk) {
                            if (sec[mk] && typeof sec[mk] === "object") {
                                methodKeysSet[mk] = true;
                            }
                        });
                    };
                    collectMethodKeys(pngSection);
                    collectMethodKeys(svgSection);

                    var methodList = Object.keys(methodKeysSet);
                    for (var m = 0; m < methodList.length; m++) {
                        var methodName = methodList[m];
                        var svgFeatMap = svgSection && typeof svgSection === "object" ? svgSection[methodName] : null;
                        var pngFeatMap = pngSection && typeof pngSection === "object" ? pngSection[methodName] : null;

                        var featSet = Object.create(null);
                        var featOrder = [];
                        var pushFeats = function (fmap) {
                            if (!fmap || typeof fmap !== "object") {
                                return;
                            }
                            Object.keys(fmap).forEach(function (fk) {
                                if (!featSet[fk] && typeof fmap[fk] === "string" && isValidPlotPayload(fmap[fk])) {
                                    featSet[fk] = true;
                                    featOrder.push(fk);
                                }
                            });
                        };
                        pushFeats(pngFeatMap);
                        pushFeats(svgFeatMap);

                        for (var f = 0; f < featOrder.length; f++) {
                            var featName = featOrder[f];
                            var rawSvg = svgFeatMap && typeof svgFeatMap[featName] === "string" && isValidPlotPayload(svgFeatMap[featName]) ? svgFeatMap[featName] : "";
                            var rawPng = pngFeatMap && typeof pngFeatMap[featName] === "string" && isValidPlotPayload(pngFeatMap[featName]) ? pngFeatMap[featName] : "";

                            var displayUrl = "";
                            if (rawPng) {
                                displayUrl = this._blobRegistry.fromBase64(rawPng, "image/png");
                            } else if (rawSvg) {
                                displayUrl = this._blobRegistry.fromBase64(rawSvg, "image/svg+xml");
                            }
                            if (!displayUrl) {
                                continue;
                            }

                            if (rawSvg) {
                                var assetKey = buildAssetKey(imageType, methodName, featName);
                                this._svgStore[assetKey] = rawSvg;
                                svgAvailMap[assetKey] = true;
                            }

                            if (!nextUrls[imageType]) {
                                nextUrls[imageType] = {};
                            }
                            if (!nextUrls[imageType][methodName]) {
                                nextUrls[imageType][methodName] = {};
                            }
                            nextUrls[imageType][methodName][featName] = displayUrl;

                            if (!methodsSeen[methodName]) {
                                methodsSeen[methodName] = true;
                                methods.push(methodName);
                            }
                            if (!nextActivePlots[methodName]) {
                                nextActivePlots[methodName] = imageType + "_" + methodName;
                            }
                            var tabFeatKey = imageType + "_" + methodName;
                            if (!nextActiveFeatures[tabFeatKey]) {
                                nextActiveFeatures[tabFeatKey] = tabFeatKey + "_" + featName;
                            }
                        }
                    }
                }

                if (typeof respData.saveObjectHash === "string" && respData.saveObjectHash.length > 0) {
                    this.saveObjectHash = respData.saveObjectHash;
                }
            }

            this.plotUrls = Object.freeze(nextUrls);
            this.svgAvailability = Object.freeze(svgAvailMap);
            this.responseMethods = methods;
            this.isPlotCached = Boolean(wasCached) && methods.length > 0;
            this.plotCachedAt = this.isPlotCached && typeof cachedAt === "number" ? cachedAt : 0;

            // Re-apply preferred method / plot / feature tabs when still available in the response
            var resolvedModelTab =
                desiredModelTab && methods.indexOf(desiredModelTab) !== -1 ? desiredModelTab : methods[0] || "";
            var preferredPlotTypeOnce = this._preferredPlotTypeOnce || "";
            this._preferredPlotTypeOnce = "";
            var allPlotTypes = Object.keys(nextUrls);
            for (var mi = 0; mi < methods.length; mi++) {
                var mName = methods[mi];
                var availablePlotTabs = [];
                for (var ti = 0; ti < allPlotTypes.length; ti++) {
                    var pType = allPlotTypes[ti];
                    var byMethodObj = nextUrls[pType] && nextUrls[pType][mName];
                    if (byMethodObj && Object.keys(byMethodObj).length > 0) {
                        var pTabKey = pType + "_" + mName;
                        availablePlotTabs.push(pTabKey);
                        var availableFeatTabs = Object.keys(byMethodObj).map(function (fn) {
                            return pTabKey + "_" + fn;
                        });
                        var prefFeat = desiredModelTabPlotsFeature[pTabKey];
                        if (prefFeat && availableFeatTabs.indexOf(prefFeat) !== -1) {
                            nextActiveFeatures[pTabKey] = prefFeat;
                        }
                    }
                }
                var forcedPlotTab = preferredPlotTypeOnce ? preferredPlotTypeOnce + "_" + mName : "";
                var prefPlot = desiredModelTabPlots[mName];
                if (forcedPlotTab && availablePlotTabs.indexOf(forcedPlotTab) !== -1) {
                    nextActivePlots[mName] = forcedPlotTab;
                } else if (prefPlot && availablePlotTabs.indexOf(prefPlot) !== -1) {
                    nextActivePlots[mName] = prefPlot;
                }
            }

            this.activeModelTab = resolvedModelTab;
            this.activeModelTabPlots = nextActivePlots;
            this.activeModelTabPlotsFeature = nextActiveFeatures;
            if (resolvedModelTab) {
                this._savedActiveModelTab = resolvedModelTab;
            }
            this._savedActiveModelTabPlots = Object.assign(
                {},
                sanitizeStringMap(this._savedActiveModelTabPlots),
                sanitizeStringMap(nextActivePlots)
            );
            this._savedActiveModelTabPlotsFeature = Object.assign(
                {},
                sanitizeStringMap(this._savedActiveModelTabPlotsFeature),
                sanitizeStringMap(nextActiveFeatures)
            );
            this._isClearingPlots = false;
            this.persistImlState();

            if (methods.length === 0) {
                this.plotErrorMessage = "No interpretation plots were returned for the selected models and options.";
            }
        },
        handleFetchModelInterpretationPlot(forceRefresh) {
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded model interpretation request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;
            this._peekSeq += 1;

            this.loadingPlot = true;
            this.plotErrorMessage = "";
            this.plotsStale = false;

            var shouldForce = forceRefresh === true;
            var query = this.buildPlotQuery();
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;

            withPlotCache(
                "/plots/model-interpretation/render-plot",
                query,
                function () {
                    return fetchModelInterpretationPlot(query, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then((result) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;

                    this.applyInterpretationResponse(response, wasCached, cachedAt);
                    this.loadingPlot = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    console.error("API call failed:", error);
                    this.plotErrorMessage = this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    this.loadingPlot = false;
                });
        },
        downloadPlotImage(imageType, methodName, featureName) {
            if (!this._svgStore) {
                return;
            }
            var svgB64 = this._svgStore[buildAssetKey(imageType, methodName, featureName)];
            if (!svgB64) {
                return;
            }
            var fileName = this.$options.name + "_" + imageType + "_" + methodName + "_" + featureName + ".svg";
            var ok = downloadBase64Svg(svgB64, fileName);
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
    },
    watch: {
        explainFeaturesRequest(newReq) {
            if (!newReq || typeof newReq !== "object") {
                return;
            }
            var nextId = typeof newReq.id !== "undefined" && newReq.id !== null ? String(newReq.id) : "";
            if (nextId && nextId === this._lastHandledExplainReqId) {
                return;
            }
            this.queueExplainFeaturesRequest(newReq);
        },
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (!active || this.isTabDisabled) {
                return;
            }
            if (this.explainFeaturesRequest && typeof this.explainFeaturesRequest === "object") {
                var propId =
                    typeof this.explainFeaturesRequest.id !== "undefined" && this.explainFeaturesRequest.id !== null
                        ? String(this.explainFeaturesRequest.id)
                        : "";
                if (!propId || propId !== this._lastHandledExplainReqId) {
                    this.queueExplainFeaturesRequest(this.explainFeaturesRequest);
                    return;
                }
            }
            if (this._pendingExplainReq) {
                this._varsDirty = false;
                this.ensureFullImportanceVarsLoaded();
                return;
            }
            if (this._varsDirty) {
                this._varsDirty = false;
                this.ensureFullImportanceVarsLoaded();
            } else if (this.responseMethods.length === 0 && !this.loadingVars) {
                this.ensureFullImportanceVarsLoaded();
            }
            if (this._cachePeekDirty || this.responseMethods.length === 0) {
                this._cachePeekDirty = false;
                this.peekCachedPlot();
            }
        },
        activeModelTab(val) {
            if (this._isHydratingIml || this._isClearingPlots) {
                return;
            }
            if (typeof val === "string" && val && this.responseMethods.indexOf(val) !== -1) {
                this._savedActiveModelTab = val;
                this.persistImlState();
            }
        },
        activeModelTabPlots: {
            deep: true,
            handler(val) {
                if (this._isHydratingIml || this._isClearingPlots || this.responseMethods.length === 0) {
                    return;
                }
                var clean = sanitizeStringMap(val);
                if (Object.keys(clean).length > 0) {
                    this._savedActiveModelTabPlots = Object.assign({}, sanitizeStringMap(this._savedActiveModelTabPlots), clean);
                    this.persistImlState();
                }
            },
        },
        activeModelTabPlotsFeature: {
            deep: true,
            handler(val) {
                if (this._isHydratingIml || this._isClearingPlots || this.responseMethods.length === 0) {
                    return;
                }
                var clean = sanitizeStringMap(val);
                if (Object.keys(clean).length > 0) {
                    this._savedActiveModelTabPlotsFeature = Object.assign({}, sanitizeStringMap(this._savedActiveModelTabPlotsFeature), clean);
                    this.persistImlState();
                }
            },
        },
        settingsForm: {
            deep: true,
            handler() {
                if (!this._isHydratingIml && this._debouncedPersist) {
                    this._debouncedPersist();
                }
            },
        },
        selectedModelsIDs(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastModelsSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            this._varsCacheKey = "";
            this._varsInFlightKey = "";
            if (this.responseMethods.length > 0) {
                this.plotsStale = true;
            }
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
                if (!this._pendingExplainReq) {
                    this.peekCachedPlot();
                }
            } else {
                this._varsDirty = true;
                this._cachePeekDirty = true;
            }
        },
        selectedOutcomeOptionsIDs(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastOutcomeSig) {
                return;
            }
            this._lastOutcomeSig = nextSig;
            this._varsCacheKey = "";
            this._varsInFlightKey = "";
            if (this.responseMethods.length > 0) {
                this.plotsStale = true;
            }
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
                if (!this._pendingExplainReq) {
                    this.peekCachedPlot();
                }
            } else {
                this._varsDirty = true;
                this._cachePeekDirty = true;
            }
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this._varsCacheKey = "";
            this._varsInFlightKey = "";
            this._autoSeededKey = "";
            this.fullImportanceRows = [];
            this.clearPlotAssets();
            this.plotErrorMessage = "";
            if (!this._pendingExplainReq) {
                this.explainBannerText = "";
            }
            this.hydrateImlState();
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
                if (!this._pendingExplainReq) {
                    this.peekCachedPlot();
                }
            } else {
                this._varsDirty = true;
                this._cachePeekDirty = true;
            }
        },
        isTabDisabled(disabled) {
            if (!disabled) {
                if (this._isViewActive) {
                    this.ensureFullImportanceVarsLoaded();
                    if (!this._pendingExplainReq) {
                        this.peekCachedPlot();
                    }
                } else {
                    this._varsDirty = true;
                    this._cachePeekDirty = true;
                }
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.tab-label-inline {
    display: inline-flex;
    align-items: center;
}

.iml-inline-hint {
    margin-bottom: 12px;
    line-height: 1.4;
}

.iml-explain-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    margin-bottom: 10px;
    background-color: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 8px;
    color: #1e40af;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.35;

    .iml-explain-banner-main {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    .iml-explain-banner-close {
        padding: 2px;
        color: #3b82f6;
        flex-shrink: 0;

        &:hover {
            color: #1d4ed8;
        }
    }
}

.iml-stale-banner {
    margin-bottom: 10px;
}

.iml-model-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 8px;
    }
}

.inner-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 10px;
    }
}
</style>
