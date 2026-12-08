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
                    :error-message="plotErrorMessage"
                    empty-title="No interpretation plots generated yet"
                    empty-description="Choose top variables and one or more analysis methods on the left, then click Plot image."
                    empty-hint="For Heatmap and ALE (2D interaction) plots, select at least 2 features."
                    :show-empty-action="true"
                    empty-action-text="Plot image"
                    @cancel="cancelPlotRequest"
                    @generate="redrawImage"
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
                                                        @cancel="cancelPlotRequest"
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
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

var PAIRWISE_OR_INTERACTION_PLOTS = ["heatmap", "iml_interaction", "iml_featureeffect_ale"];
var TWO_DIM_PLOTS = ["heatmap", "iml_featureeffect_ale"];

function buildAssetKey(imageType, methodName, featureName) {
    return imageType + "|" + methodName + "|" + featureName;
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
    },
    data() {
        return {
            loadingPlot: false,
            loadingVars: false,
            plotErrorMessage: "",
            plotsStale: false,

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
                selectedPlots: ["iml_featureimp"],
            },
        };
    },
    computed: {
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
        this._cancelSource = null;
        this._varsCancelSource = null;
        this._reqSeq = 0;
        this._varsSeq = 0;
        this._varsCacheKey = "";
        this._isViewActive = Boolean(this.isActive);
        this._varsDirty = false;
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        if (!this.isTabDisabled && this._isViewActive) {
            this.ensureFullImportanceVarsLoaded();
        } else if (!this.isTabDisabled) {
            this._varsDirty = true;
        }
    },
    activated() {
        this._isViewActive = true;
        if (this._varsDirty && !this.isTabDisabled) {
            this._varsDirty = false;
            this.ensureFullImportanceVarsLoaded();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        this._reqSeq += 1;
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
    },
    methods: {
        formatVarScore(item) {
            var perc = parseFloat(item && item.score_perc);
            if (isFinite(perc)) {
                return perc.toFixed(1) + "%";
            }
            return "";
        },
        buildVarsCacheKey() {
            var models = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.join(",") : "";
            return String(this.selectedQueueID) + "|" + String(this.selectedFeatureSetId) + "|" + models;
        },
        ensureFullImportanceVarsLoaded() {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                this.fullImportanceRows = [];
                this._varsCacheKey = "";
                return;
            }
            var nextKey = this.buildVarsCacheKey();
            if (this._varsCacheKey === nextKey && this.fullImportanceRows.length > 0) {
                return;
            }
            if (this._varsCancelSource) {
                this._varsCancelSource.cancel("Superseded variables fetch");
            }
            var source = axios.CancelToken.source();
            this._varsCancelSource = source;
            var seq = this._varsSeq + 1;
            this._varsSeq = seq;
            this.loadingVars = true;

            getVariableImportance(
                {
                    pqid: this.selectedQueueID,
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
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.data)) {
                        this.fullImportanceRows = Object.freeze(response.data.data);
                        this._varsCacheKey = nextKey;
                    }
                    this.loadingVars = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq === this._varsSeq) {
                        this._varsCancelSource = null;
                        this.loadingVars = false;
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
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.plotUrls = Object.freeze({});
            this.svgAvailability = Object.freeze({});
            this.activeModelTab = "";
            this.activeModelTabPlots = {};
            this.activeModelTabPlotsFeature = {};
            this.responseMethods = [];
            this.saveObjectHash = "";
            this.plotsStale = false;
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
        redrawImage() {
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
                        this.handleFetchModelInterpretationPlot();
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: "Redraw cancelled",
                        });
                    });
            } else {
                this.handleFetchModelInterpretationPlot();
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
        handleFetchModelInterpretationPlot() {
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded model interpretation request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loadingPlot = true;
            this.plotErrorMessage = "";
            this.plotsStale = false;

            fetchModelInterpretationPlot(
                {
                    resampleID: this.selectedFeatureSetId,
                    modelsIDs: JSON.stringify(this.selectedModelsIDs),
                    settings: Object.assign({}, this.settingsForm, {
                        selectedOutcomeOptionsIDs: Array.isArray(this.selectedOutcomeOptionsIDs) ? this.selectedOutcomeOptionsIDs.slice() : [0],
                    }),
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    const respData = response && response.data ? response.data.message : null;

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
                    this.activeModelTab = methods[0] || "";
                    this.activeModelTabPlots = nextActivePlots;
                    this.activeModelTabPlotsFeature = nextActiveFeatures;

                    if (methods.length === 0) {
                        this.plotErrorMessage = "No interpretation plots were returned for the selected models and options.";
                    }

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
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (active && this._varsDirty && !this.isTabDisabled) {
                this._varsDirty = false;
                this.ensureFullImportanceVarsLoaded();
            }
        },
        selectedModelsIDs() {
            this._varsCacheKey = "";
            if (this.responseMethods.length > 0) {
                this.plotsStale = true;
            }
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
            } else {
                this._varsDirty = true;
            }
        },
        selectedOutcomeOptionsIDs() {
            this._varsCacheKey = "";
            if (this.responseMethods.length > 0) {
                this.plotsStale = true;
            }
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
            } else {
                this._varsDirty = true;
            }
        },
        selectedFeatureSetId() {
            this._varsCacheKey = "";
            this.fullImportanceRows = [];
            this.settingsForm.displayVariableImportance = [];
            this.clearPlotAssets();
            this.plotErrorMessage = "";
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureFullImportanceVarsLoaded();
            } else {
                this._varsDirty = true;
            }
        },
        isTabDisabled(disabled) {
            if (!disabled) {
                if (this._isViewActive) {
                    this.ensureFullImportanceVarsLoaded();
                } else {
                    this._varsDirty = true;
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
