<template>
    <div class="rocAnalysisTab-container">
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
                    <el-form-item label="Class">
                        <el-select v-model="settingsForm.selectedOutcomeOptionsIDs" collapse-tags multiple placeholder="Outcome class">
                            <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="'Outcome: ' + item.class_original" :value="item.id">
                            </el-option>
                        </el-select>
                    </el-form-item>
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

            <el-col :xs="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container">
                <div class="roc-toolbar">
                    <div class="roc-view-switcher">
                        <span class="toolbar-label">{{ $te("views.apps.supervised_learning.exploration.roc.view_mode") ? $t("views.apps.supervised_learning.exploration.roc.view_mode") : "Evaluation view" }}:</span>
                        <el-radio-group v-model="evalViewMode" size="mini">
                            <el-radio-button label="training">Training</el-radio-button>
                            <el-radio-button label="testing">Testing</el-radio-button>
                            <el-radio-button label="side-by-side">Side-by-Side</el-radio-button>
                        </el-radio-group>
                    </div>
                    <div class="roc-toolbar-actions">
                        <el-button size="mini" plain round icon="el-icon-question" @click="showHelpDialog = true">Help</el-button>
                        <el-tooltip
                            :disabled="hasAnyRenderedPlot && !loadingPlot"
                            content="Generate ROC plots first to request an AI description for the active model."
                            placement="top"
                        >
                            <span>
                                <el-button
                                    size="mini"
                                    type="primary"
                                    plain
                                    round
                                    icon="el-icon-document"
                                    :disabled="!hasAnyRenderedPlot || loadingPlot"
                                    @click="openDescribeDialog"
                                >
                                    Describe
                                </el-button>
                            </span>
                        </el-tooltip>
                    </div>
                </div>

                <!-- Initial / Empty / Loading full-width PlotViewer when no plots are loaded yet -->
                <div v-if="!hasAnyRenderedPlot">
                    <plot-viewer
                        src=""
                        title="ROC Curve Analysis"
                        :loading="loadingPlot"
                        loading-text="Rendering ROC evaluation curves..."
                        :error-message="plotErrorMessage"
                        empty-title="No ROC curves generated yet"
                        empty-description="Select one or more models and click Plot image to render Training & Testing ROC curves."
                        :show-empty-action="true"
                        empty-action-text="Plot image"
                        @cancel="cancelPlotRequest"
                        @generate="redrawImage"
                    ></plot-viewer>
                </div>

                <el-row v-else :gutter="16" class="roc-eval-row">
                    <!-- Training Panel -->
                    <el-col
                        v-if="showTrainingPanel"
                        :xs="24"
                        :lg="evalViewMode === 'side-by-side' ? 12 : 24"
                    >
                        <div class="roc-panel-card">
                            <div class="roc-section-title">Training Evaluation: ROC Curve Analysis</div>
                            <template v-if="trainingModelKeys.length > 0">
                                <el-tabs v-model="activeTabTraining" class="roc-model-tabs">
                                    <el-tab-pane v-for="modelKey in trainingModelKeys" :key="'tr_' + modelKey" :label="modelKey" :name="modelKey">
                                        <el-tabs v-model="trainingTabsInner" tab-position="top" class="roc-inner-tabs">
                                            <el-tab-pane :disabled="!getPlotUrl('training', 'auc_roc', modelKey)" name="single">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-data-line"></i> One-vs-All</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('training', 'auc_roc', modelKey)"
                                                    :title="'Training · ' + modelKey + ' (One-vs-All)'"
                                                    :filename="'roc_training_auc_roc_' + modelKey"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('training', 'auc_roc', modelKey)"
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('training', 'auc_roc', modelKey)"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                            <el-tab-pane :disabled="isOneVsOneDisabled('training', modelKey)" name="multi">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-share"></i> One-vs-One</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('training', 'auc_roc_multiclass', modelKey)"
                                                    :title="'Training · ' + modelKey + ' (One-vs-One)'"
                                                    :filename="'roc_training_auc_roc_multiclass_' + modelKey"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('training', 'auc_roc_multiclass', modelKey)"
                                                    empty-title="One-vs-One unavailable"
                                                    empty-description="Available for multiclass outcomes with 3 or more classes."
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('training', 'auc_roc_multiclass', modelKey)"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                            <el-tab-pane :disabled="!getPlotUrl('training', 'comparison', 'comparison')" name="comparison">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-s-data"></i> Comparison</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('training', 'comparison', 'comparison')"
                                                    title="Training · Model Comparison"
                                                    filename="roc_training_comparison"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('training', 'comparison', 'comparison')"
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('training', 'comparison', 'comparison')"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                        </el-tabs>
                                    </el-tab-pane>
                                </el-tabs>
                            </template>
                            <plot-viewer
                                v-else
                                src=""
                                :loading="loadingPlot"
                                loading-text="Rendering training ROC..."
                                empty-title="No training ROC plot available"
                                empty-description="Training ROC curve could not be generated for the current selection."
                                compact
                                @cancel="cancelPlotRequest"
                            ></plot-viewer>
                        </div>
                    </el-col>

                    <!-- Testing Panel -->
                    <el-col
                        v-if="showTestingPanel"
                        :xs="24"
                        :lg="evalViewMode === 'side-by-side' ? 12 : 24"
                    >
                        <div class="roc-panel-card">
                            <div class="roc-section-title">Testing Evaluation: ROC Curve Analysis</div>
                            <template v-if="testingModelKeys.length > 0">
                                <el-tabs v-model="activeTabTesting" class="roc-model-tabs">
                                    <el-tab-pane v-for="modelKey in testingModelKeys" :key="'te_' + modelKey" :label="modelKey" :name="modelKey">
                                        <el-tabs v-model="testingTabsInner" tab-position="top" class="roc-inner-tabs">
                                            <el-tab-pane :disabled="!getPlotUrl('testing', 'auc_roc', modelKey)" name="single">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-data-line"></i> One-vs-All</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('testing', 'auc_roc', modelKey)"
                                                    :title="'Testing · ' + modelKey + ' (One-vs-All)'"
                                                    :filename="'roc_testing_auc_roc_' + modelKey"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('testing', 'auc_roc', modelKey)"
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('testing', 'auc_roc', modelKey)"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                            <el-tab-pane :disabled="isOneVsOneDisabled('testing', modelKey)" name="multi">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-share"></i> One-vs-One</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('testing', 'auc_roc_multiclass', modelKey)"
                                                    :title="'Testing · ' + modelKey + ' (One-vs-One)'"
                                                    :filename="'roc_testing_auc_roc_multiclass_' + modelKey"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('testing', 'auc_roc_multiclass', modelKey)"
                                                    empty-title="One-vs-One unavailable"
                                                    empty-description="Available for multiclass outcomes with 3 or more classes."
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('testing', 'auc_roc_multiclass', modelKey)"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                            <el-tab-pane :disabled="!getPlotUrl('testing', 'comparison', 'comparison')" name="comparison">
                                                <span slot="label" class="tab-label-inline"><i class="el-icon-s-data"></i> Comparison</span>
                                                <plot-viewer
                                                    :src="getPlotUrl('testing', 'comparison', 'comparison')"
                                                    title="Testing · Model Comparison"
                                                    filename="roc_testing_comparison"
                                                    :loading="loadingPlot"
                                                    loading-text="Updating ROC curves..."
                                                    :show-svg-download="hasSvgAsset('testing', 'comparison', 'comparison')"
                                                    compact
                                                    @cancel="cancelPlotRequest"
                                                    @download-svg="downloadPlotImage('testing', 'comparison', 'comparison')"
                                                ></plot-viewer>
                                            </el-tab-pane>
                                        </el-tabs>
                                    </el-tab-pane>
                                </el-tabs>
                            </template>
                            <plot-viewer
                                v-else
                                src=""
                                :loading="loadingPlot"
                                loading-text="Rendering testing ROC..."
                                empty-title="No testing ROC plot available"
                                empty-description="Testing ROC curve could not be generated for the current selection."
                                compact
                                @cancel="cancelPlotRequest"
                            ></plot-viewer>
                        </div>
                    </el-col>
                </el-row>

                <el-dialog title="ROC Curve Analysis" :visible.sync="showHelpDialog" width="600px">
                    <div class="help-dialog-content">
                        <p>
                            Receiver Operating Characteristic (ROC) curves are pivotal in evaluating the performance of binary classification models. By graphically representing the trade-off between the true positive rate (TPR) and the false positive rate (FPR) across various thresholds, ROC curves provide a nuanced understanding of a model's diagnostic ability. This analysis is split into two critical phases: Training and Testing.
                        </p>
                        <p>
                            <strong>Training Phase:</strong> The ROC curve for the training phase highlights the model's ability to correctly classify outcomes within the dataset it was trained on. It's a reflection of how well the model has learned from the training data. A curve closer to the top-left corner indicates a model with a good balance of sensitivity and specificity, suggesting effective learning.
                        </p>
                        <p>
                            <strong>Testing Phase:</strong> Conversely, the ROC curve for the testing phase assesses the model's performance on unseen data. This phase is crucial for understanding the model's generalization capability. An ROC curve maintaining proximity to the top-left corner in this phase confirms that the model not only learned well but also can effectively predict outcomes on new data.
                        </p>
                        <p>
                            <strong>How to Use ROC Curves:</strong> To effectively utilize ROC curves, consider both the Area Under the Curve (AUC) metric and the shape of the curve. The AUC provides a single value summarizing the overall performance of the model, with values closer to 1 indicating higher model accuracy. When comparing models, those with higher AUC values are generally preferred. However, depending on the specific application, you might prioritize sensitivity (TPR) over specificity (1 - FPR), or vice versa, and choose the model whose ROC curve better aligns with your operational requirements.
                        </p>
                        <p>
                            In summary, ROC curve analysis in both training and testing phases offers comprehensive insights into the model's capabilities, guiding the selection of the most suitable model for your needs. By examining these curves, data scientists and analysts can make informed decisions about model adjustments, improvements, and selections for predictive tasks.
                        </p>
                    </div>
                    <span slot="footer" class="dialog-footer">
                        <el-button @click="showHelpDialog = false">Close</el-button>
                    </span>
                </el-dialog>

                <el-dialog
                    :visible.sync="showDescribeDialog"
                    fullscreen
                    modal-append-to-body
                    lock-scroll
                    custom-class="full-dialog roc-full-dialog"
                    @close="cancelDescribeRequest"
                >
                    <template slot="title">
                        <span>Detailed Description (LLM Generated / Can hallucinate)</span>
                    </template>
                    <div
                        class="describe-dialog-body"
                        v-loading="describeLoading"
                        element-loading-text="Generating AI description for the active model..."
                    >
                        <div v-if="describeResult" class="description-content" v-html="renderedDescribeResult"></div>
                        <div v-else-if="describeError" class="loading-message">
                            <el-alert :title="describeError" type="error" show-icon :closable="false"></el-alert>
                        </div>
                        <div v-else class="loading-message">
                            <p>Analyzing active model ROC curves...</p>
                        </div>
                    </div>
                    <span slot="footer" class="dialog-footer">
                        <el-button :disabled="!describeResult" @click="copyToClipboard($event)">Copy</el-button>
                        <el-button @click="showDescribeDialog = false">Close</el-button>
                    </span>
                </el-dialog>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchGraphModelSummaryMultiClass } from "@/api/plots";
import { openaiApi } from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload, stripBase64Prefix } from "@/utils/plotMedia";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import MarkdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";

// Module-scope Markdown parser with html: false to prevent XSS injection from LLM output
var MD_PARSER = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
}).use(markdownItAnchor, {
    permalink: markdownItAnchor.permalink.headerLink(),
});

var EMPTY_PLOT_URLS = Object.freeze({
    training: {},
    testing: {},
});

function buildAssetKey(section, kind, modelKey) {
    return section + "|" + kind + "|" + modelKey;
}

export default {
    name: "rocAnalysisTab",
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
    },
    data() {
        return {
            loadingPlot: false,
            plotErrorMessage: "",
            evalViewMode: "side-by-side",

            activeTabTraining: "",
            activeTabTesting: "",

            testingTabsInner: "single",
            trainingTabsInner: "single",

            plotUrls: EMPTY_PLOT_URLS,
            svgAvailability: Object.freeze({}),
            trainingModelKeys: [],
            testingModelKeys: [],
            saveObjectHash: "",

            selectedOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes,
            },
            settingsForm: {
                theme: "theme_bw",
                colorPalette: "Set1",
                aspect_ratio: 1,
                plot_size: 8,
                fontSize: 15,
                pointSize: 0.5,
                labelSize: 3.88,
                selectedOutcomeOptionsIDs: [],
            },
            showHelpDialog: false,
            showDescribeDialog: false,
            describeLoading: false,
            describeError: "",
            describeResult: null,
        };
    },
    computed: {
        showTrainingPanel() {
            return this.evalViewMode === "training" || this.evalViewMode === "side-by-side";
        },
        showTestingPanel() {
            return this.evalViewMode === "testing" || this.evalViewMode === "side-by-side";
        },
        hasAnyRenderedPlot() {
            return this.trainingModelKeys.length > 0 || this.testingModelKeys.length > 0;
        },
        renderedDescribeResult() {
            return this.describeResult ? MD_PARSER.render(String(this.describeResult)) : "";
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
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            },
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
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
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._pngStore = Object.create(null);
        this._cancelSource = null;
        this._describeCancelSource = null;
        this._reqSeq = 0;
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this.evalViewMode = this.isNarrowDesktop ? "testing" : "side-by-side";

        this._debouncedFetch = debounce(() => {
            if (!this._isViewActive || this.isTabDisabled || this.selectedModelsIDs.length === 0) {
                this._isDirty = true;
                return;
            }
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        }, 250);
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        if (this.settingsForm.selectedOutcomeOptionsIDs.length === 0 && this.selectedOutcomeOptionsIDs.length > 0) {
            this.settingsForm.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs.slice();
        }
        if (this.isTabDisabled === false && this.selectedModelsIDs.length > 0) {
            if (this._isViewActive) {
                this.handleFetchSummaryPlots();
            } else {
                this._isDirty = true;
            }
        }
    },
    activated() {
        this._isViewActive = true;
        if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        this.cancelDescribeRequest();
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = null;
        this._pngStore = null;
    },
    methods: {
        getPlotUrl(section, kind, modelKey) {
            var secObj = this.plotUrls && this.plotUrls[section];
            var kindObj = secObj && secObj[kind];
            return kindObj && kindObj[modelKey] ? kindObj[modelKey] : "";
        },
        hasSvgAsset(section, kind, modelKey) {
            return Boolean(this.svgAvailability && this.svgAvailability[buildAssetKey(section, kind, modelKey)]);
        },
        /** Aligned One-vs-One disable rule across both Training and Testing panels */
        isOneVsOneDisabled(section, modelKey) {
            // selectedOutcomeOptions includes "Overall" + class entries -> length <= 3 means binary outcome
            return this.selectedOutcomeOptions.length <= 3 || !this.getPlotUrl(section, "auc_roc_multiclass", modelKey);
        },
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._pngStore = Object.create(null);
            this.plotUrls = EMPTY_PLOT_URLS;
            this.svgAvailability = Object.freeze({});
            this.trainingModelKeys = [];
            this.testingModelKeys = [];
            this.saveObjectHash = "";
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
        cancelDescribeRequest() {
            if (this._describeCancelSource) {
                this._describeCancelSource.cancel("Describe dialog closed");
                this._describeCancelSource = null;
            }
            this.describeLoading = false;
        },
        scheduleDirtyOrRefresh() {
            if (this.isTabDisabled || this.selectedModelsIDs.length === 0) {
                this._isDirty = false;
                this.clearPlotAssets();
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this._reqSeq += 1;
                if (this._cancelSource) {
                    this._cancelSource.cancel("Tab inactive");
                    this._cancelSource = null;
                }
                this.loadingPlot = false;
                return;
            }
            this._debouncedFetch();
        },
        copyToClipboard(event) {
            const textToCopy = this.describeResult || "";
            if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard
                    .writeText(textToCopy)
                    .then(() => {
                        this.$message({
                            message: "Description copied to clipboard!",
                            type: "success",
                        });
                    })
                    .catch((error) => {
                        console.error("Copy failed, falling back:", error);
                        clipboard(textToCopy, event);
                    });
            } else {
                clipboard(textToCopy, event);
            }
        },
        openDescribeDialog() {
            if (!this.hasAnyRenderedPlot || this.loadingPlot) {
                return;
            }
            this.describeResult = null;
            this.describeError = "";
            this.showDescribeDialog = true;
            this.describeOpenAI();
        },
        /** Collect ONLY the currently active model's PNG images from off-reactive _pngStore */
        collectActiveModelImages() {
            var images = [];
            var seen = Object.create(null);
            var addIfPresent = (section, kind, modelKey) => {
                if (!modelKey || !this._pngStore) {
                    return;
                }
                var k = buildAssetKey(section, kind, modelKey);
                var raw = this._pngStore[k];
                if (typeof raw === "string" && raw.length > 0 && !seen[k]) {
                    var clean = stripBase64Prefix(raw);
                    if (clean) {
                        seen[k] = true;
                        images.push(clean);
                    }
                }
            };

            var trKey = this.activeTabTraining;
            var teKey = this.activeTabTesting;

            if (trKey) {
                var trKind = this.trainingTabsInner === "multi" ? "auc_roc_multiclass" : this.trainingTabsInner === "comparison" ? "comparison" : "auc_roc";
                addIfPresent("training", trKind, trKind === "comparison" ? "comparison" : trKey);
                if (trKind !== "auc_roc") {
                    addIfPresent("training", "auc_roc", trKey);
                }
            }
            if (teKey) {
                var teKind = this.testingTabsInner === "multi" ? "auc_roc_multiclass" : this.testingTabsInner === "comparison" ? "comparison" : "auc_roc";
                addIfPresent("testing", teKind, teKind === "comparison" ? "comparison" : teKey);
                if (teKind !== "auc_roc") {
                    addIfPresent("testing", "auc_roc", teKey);
                }
            }
            return images;
        },
        describeOpenAI() {
            this.cancelDescribeRequest();
            var images = this.collectActiveModelImages();
            if (images.length === 0) {
                this.describeError = "No active ROC plot images are available to describe.";
                return;
            }

            var modelsList = this.jobDetailsData && Array.isArray(this.jobDetailsData.modelsList) ? this.jobDetailsData.modelsList : [];
            var activeModelName = this.activeTabTesting || this.activeTabTraining || "";
            var selectedModels = modelsList.filter((item) => this.selectedModelsIDs.indexOf(item.modelID) !== -1);
            var activeOnly = selectedModels.filter(function (item) {
                return item && item.modelName === activeModelName;
            });
            var targetModels = activeOnly.length > 0 ? activeOnly : selectedModels;

            var selOpts =
                this.jobDetailsData && this.jobDetailsData.queueDetails && this.jobDetailsData.queueDetails.selectedOptions
                    ? this.jobDetailsData.queueDetails.selectedOptions
                    : {};

            var selectedModelsText = "Model Building Details:\n";
            var preProcess = Array.isArray(selOpts.preProcess) ? selOpts.preProcess.join(", ") : selOpts.preProcess || "N/A";
            selectedModelsText += "- Preprocessing: " + preProcess + "\n";

            var partitionSplit = selOpts.partitionSplit || "N/A";
            selectedModelsText += "- Partition Split (Training/Testing): " + partitionSplit + "%\n";

            var outcome = Array.isArray(selOpts.outcome)
                ? selOpts.outcome
                      .map(function (item) {
                          return item.original;
                      })
                      .join(", ")
                : selOpts.outcome || "N/A";
            selectedModelsText += "- Outcome Column: " + outcome + "\n";
            if (activeModelName) {
                selectedModelsText += "- Active ROC Model Tab: " + activeModelName + "\n";
            }
            selectedModelsText += "\n---\n";

            var varImpList = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            targetModels.forEach(function (model) {
                selectedModelsText += "Model ID: " + model.modelName + "\n";
                selectedModelsText += "Processing Time: " + (model.processing_time || "N/A") + " ms\n";
                selectedModelsText += "Training Time: " + (model.training_time || "N/A") + " ms\n";

                if (model.packageDetails && model.packageDetails.citations) {
                    selectedModelsText += "Citations:\n- " + model.packageDetails.citations + "\n";
                }

                if (model.performance && Object.keys(model.performance).length > 0) {
                    selectedModelsText += "Performance Metrics:\n";
                    Object.keys(model.performance).forEach(function (metricKey) {
                        selectedModelsText += "- " + metricKey + ": " + model.performance[metricKey] + "\n";
                    });
                }

                var topVariables = varImpList
                    .filter(function (variable) {
                        return variable.model_id === model.modelID;
                    })
                    .slice()
                    .sort(function (a, b) {
                        return a.rank - b.rank;
                    })
                    .slice(0, 10);

                if (topVariables.length > 0) {
                    selectedModelsText += "Top 10 Variable Importance for " + model.modelName + ":\n";
                    topVariables.forEach(function (variable) {
                        selectedModelsText += "- Feature: " + variable.original + ", Rank: " + variable.rank + ", Score: " + variable.score_perc + "%\n";
                    });
                }

                selectedModelsText += "\n---\n";
            });

            var source = axios.CancelToken.source();
            this._describeCancelSource = source;
            this.describeLoading = true;
            this.describeError = "";

            openaiApi({ type: "AUCROC", value: selectedModelsText, images: images }, { cancelToken: source.token })
                .then((response) => {
                    this._describeCancelSource = null;
                    this.describeLoading = false;
                    this.describeResult = response && response.data ? response.data.message : "";
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    this._describeCancelSource = null;
                    this.describeLoading = false;
                    this.describeError = this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                });
        },
        redrawImage() {
            if (this.isTabDisabled === false) {
                this.handleFetchSummaryPlots();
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
        parseSectionPlots(sectionName, sectionObj, svgAvailMap) {
            var kindUrls = {
                auc_roc: {},
                auc_roc_multiclass: {},
                comparison: {},
            };
            if (!sectionObj || typeof sectionObj !== "object") {
                return { urls: kindUrls, modelKeys: [] };
            }

            var kindNames = ["auc_roc", "auc_roc_multiclass", "comparison"];
            for (var k = 0; k < kindNames.length; k++) {
                var baseKind = kindNames[k];
                var svgGroup = sectionObj[baseKind];
                var pngGroup = sectionObj[baseKind + "_png"];

                if (svgGroup && typeof svgGroup === "object") {
                    var svgKeys = Object.keys(svgGroup);
                    for (var s = 0; s < svgKeys.length; s++) {
                        var sk = svgKeys[s];
                        var svgVal = svgGroup[sk];
                        if (typeof svgVal === "string" && isValidPlotPayload(svgVal)) {
                            var aKey = buildAssetKey(sectionName, baseKind, sk);
                            this._svgStore[aKey] = svgVal;
                            svgAvailMap[aKey] = true;
                        }
                    }
                }

                if (pngGroup && typeof pngGroup === "object") {
                    var pngKeys = Object.keys(pngGroup);
                    for (var p = 0; p < pngKeys.length; p++) {
                        var pk = pngKeys[p];
                        var pngVal = pngGroup[pk];
                        if (typeof pngVal === "string" && isValidPlotPayload(pngVal)) {
                            var pKey = buildAssetKey(sectionName, baseKind, pk);
                            this._pngStore[pKey] = pngVal;
                            kindUrls[baseKind][pk] = this._blobRegistry.fromBase64(pngVal, "image/png");
                        }
                    }
                }

                // Fallback to SVG Blob URL if PNG is absent but SVG is valid
                if (svgGroup && typeof svgGroup === "object") {
                    var fallbackKeys = Object.keys(svgGroup);
                    for (var f = 0; f < fallbackKeys.length; f++) {
                        var fk = fallbackKeys[f];
                        if (!kindUrls[baseKind][fk] && this._svgStore[buildAssetKey(sectionName, baseKind, fk)]) {
                            kindUrls[baseKind][fk] = this._blobRegistry.fromBase64(this._svgStore[buildAssetKey(sectionName, baseKind, fk)], "image/svg+xml");
                        }
                    }
                }
            }

            var modelKeySet = Object.create(null);
            var modelKeys = [];
            var pushKeys = function (obj) {
                if (!obj || typeof obj !== "object") {
                    return;
                }
                var ks = Object.keys(obj);
                for (var i = 0; i < ks.length; i++) {
                    if (!modelKeySet[ks[i]]) {
                        modelKeySet[ks[i]] = true;
                        modelKeys.push(ks[i]);
                    }
                }
            };
            pushKeys(kindUrls.auc_roc);
            pushKeys(kindUrls.auc_roc_multiclass);
            if (modelKeys.length === 0 && kindUrls.comparison.comparison) {
                modelKeys.push("comparison");
            }

            return { urls: kindUrls, modelKeys: modelKeys };
        },
        handleFetchSummaryPlots() {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded ROC plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loadingPlot = true;
            this.plotErrorMessage = "";

            fetchGraphModelSummaryMultiClass(
                {
                    resampleID: this.selectedFeatureSetId,
                    modelsIDs: JSON.stringify(this.selectedModelsIDs),
                    settings: this.settingsForm,
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    var respData = response && response.data ? response.data.message : null;

                    // Clear stale model keys & revoke old Blob URLs before populating new response
                    this.clearPlotAssets();

                    var svgAvailMap = {};
                    if (respData && typeof respData === "object") {
                        var trParsed = this.parseSectionPlots("training", respData.training, svgAvailMap);
                        var teParsed = this.parseSectionPlots("testing", respData.testing, svgAvailMap);

                        this.plotUrls = Object.freeze({
                            training: Object.freeze(trParsed.urls),
                            testing: Object.freeze(teParsed.urls),
                        });
                        this.svgAvailability = Object.freeze(svgAvailMap);
                        this.trainingModelKeys = trParsed.modelKeys;
                        this.testingModelKeys = teParsed.modelKeys;
                        this.saveObjectHash =
                            typeof respData.saveObjectHash === "string" && respData.saveObjectHash.length > 0 ? respData.saveObjectHash : "";

                        this.activeTabTraining =
                            trParsed.modelKeys.indexOf(this.activeTabTraining) !== -1
                                ? this.activeTabTraining
                                : trParsed.modelKeys[0] || "";
                        this.activeTabTesting =
                            teParsed.modelKeys.indexOf(this.activeTabTesting) !== -1
                                ? this.activeTabTesting
                                : teParsed.modelKeys[0] || "";

                        // Ensure active inner sub-tab isn't stuck on a disabled pane
                        if (this.activeTabTraining && this.trainingTabsInner === "multi" && this.isOneVsOneDisabled("training", this.activeTabTraining)) {
                            this.trainingTabsInner = "single";
                        }
                        if (this.activeTabTesting && this.testingTabsInner === "multi" && this.isOneVsOneDisabled("testing", this.activeTabTesting)) {
                            this.testingTabsInner = "single";
                        }
                        if (trParsed.modelKeys.length === 0 && teParsed.modelKeys.length === 0) {
                            this.plotErrorMessage = "No ROC plots could be generated for the selected models.";
                        }
                    } else {
                        this.plotErrorMessage = "No ROC plot data returned by the server.";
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
                    this.plotErrorMessage = this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.loadingPlot = false;
                });
        },
        downloadPlotImage(section, kind, modelKey) {
            if (!this._svgStore) {
                return;
            }
            var svgB64 = this._svgStore[buildAssetKey(section, kind, modelKey)];
            if (!svgB64) {
                return;
            }
            var fileName = this.$options.name + "_" + section + "_" + kind + "_" + modelKey + ".svg";
            var ok = downloadBase64Svg(svgB64, fileName);
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
    },
    watch: {
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (active && this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
                this._isDirty = false;
                this.handleFetchSummaryPlots();
            }
        },
        /** Watch for model selection change (gated by active-tab dirty flag + 250ms debounce) */
        selectedModelsIDs() {
            this.scheduleDirtyOrRefresh();
        },
        selectedFeatureSetId() {
            this.scheduleDirtyOrRefresh();
        },
        selectedOutcomeOptionsIDs(newVal) {
            this.settingsForm.selectedOutcomeOptionsIDs = Array.isArray(newVal) && newVal.length > 0 ? newVal.slice() : [0];
            this.scheduleDirtyOrRefresh();
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.scheduleDirtyOrRefresh();
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.roc-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin-bottom: 12px;
    padding: 8px 10px;
    background-color: #f8fafc;
    border: 1px solid #e6e8f0;
    border-radius: 6px;

    .roc-view-switcher {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .toolbar-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
    }

    .roc-toolbar-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }
}

.roc-eval-row {
    > .el-col {
        margin-bottom: 16px;
    }
}

.roc-panel-card {
    background-color: #ffffff;
    border: 1px solid #e6e8f0;
    border-radius: 6px;
    padding: 10px 12px 12px;
    text-align: left;
}

.roc-section-title {
    padding-bottom: 6px;
    font-size: 13.5px;
    font-weight: 600;
    color: #2c2e3e;
    border-bottom: 1px solid #eef0f6;
    margin-bottom: 6px;
}

.roc-model-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 8px;
    }
}

.roc-inner-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 10px;
    }
}

.tab-label-inline {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12.5px;
}

.help-dialog-content {
    text-align: left;
    font-size: 15px;
    line-height: 1.55;
    word-break: break-word;
}

.describe-dialog-body {
    min-height: 260px;
}

.loading-message {
    text-align: center;
    padding: 32px 16px;
    font-size: 14px;
    color: #6b7280;
}
</style>
<style rel="stylesheet/scss" lang="scss">
.roc-full-dialog {
    color: #000;
    background-color: #fff;
    padding: 16px;

    .description-content {
        text-align: left;
        font-size: 1.05em;
        line-height: 1.6;
        max-height: 78vh;
        overflow-y: auto;
        overflow-x: auto;
        word-break: break-word;
        padding: 12px;
        color: #333;

        pre,
        code,
        table {
            max-width: 100%;
            overflow-x: auto;
        }
    }
}

@media only screen and (max-width: 767px) {
    .roc-full-dialog {
        padding: 8px;

        .description-content {
            font-size: 0.95em;
            padding: 8px;
        }
    }
}
</style>
