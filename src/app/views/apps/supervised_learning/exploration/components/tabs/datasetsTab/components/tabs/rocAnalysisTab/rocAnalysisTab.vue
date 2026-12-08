<template>
    <div class="rocAnalysisTab-container" v-loading.fullscreen.lock="loadingPlot" :element-loading-text="$t('globals.page_loading')">
        <el-row type="flex" align="top" v-if="isTabDisabled === true">
            <el-col :span="24">
                <el-alert :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.title')" description="Tab is currently disabled. Please try to select another models to get overview." type="warning" style="margin-top: 20px" show-icon :closable="false"></el-alert>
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
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button type="danger" size="small" round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button type="primary" size="small" round @click="redrawImage">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>
            <el-col :xs="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container" style="text-align: center">
                <el-row :gutter="12" class="roc-eval-row">
                    <el-col :xs="24" :lg="12" v-if="plot_data['training'] && typeof plot_data['training'] === 'object' && Object.keys(plot_data['training']).length > 0">
                        <el-row class="roc-section-title">Training Evaluation: ROC Curve Analysis</el-row>
                        
                        <el-tabs v-model="activeTabTraining">
                            <el-tab-pane v-for="(plotItem, respItemIndex) in plot_data['training']['auc_roc_png']" :key="respItemIndex" :label="respItemIndex" :name="respItemIndex">
                                <el-tabs v-model="trainingTabsInner" :tab-position="responsiveTabPosition('right', 1200)">
                                    <el-tab-pane :disabled="!plot_data['training']['auc_roc_png'] || plot_data['training']['auc_roc_png'][respItemIndex] === false" name="single">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> One-vs-All</span>
                                        <div v-if="plot_data['training']['auc_roc_png'] && plot_data['training']['auc_roc_png'][respItemIndex]" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('training', 'auc_roc', respItemIndex)">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom 
                                                v-if="plot_data['training']['auc_roc_png'] && plot_data['training']['auc_roc_png'][respItemIndex]" 
                                                img-class="animated fadeIn analysis_images_roc" 
                                                :regular="'data:image/png;base64,' + plot_data['training']['auc_roc_png'][respItemIndex]" 
                                                :click-zoom="true"                
                                                :zoom-amount="2"                 
                                                click-message="Click to zoom"    
                                                :lazyload="true"                  
                                            />
                                        </div>
                                    </el-tab-pane>
                                    <el-tab-pane :disabled="selectedOutcomeOptions.length === 3 || !plot_data['training']['auc_roc_multiclass_png'] || plot_data['training']['auc_roc_multiclass_png'][respItemIndex] === false" name="multi">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> One-vs-One</span>
                                        <div v-if="plot_data['training']['auc_roc_multiclass_png'] && plot_data['training']['auc_roc_multiclass_png'][respItemIndex]" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('training', 'auc_roc_multiclass', respItemIndex)">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom 
                                                v-if="plot_data['training']['auc_roc_multiclass_png'] && plot_data['training']['auc_roc_multiclass_png'][respItemIndex]" 
                                                img-class="animated fadeIn analysis_images_roc" 
                                                :regular="'data:image/png;base64,' + plot_data['training']['auc_roc_multiclass_png'][respItemIndex]" 
                                                :click-zoom="true"                  
                                                :zoom-amount="2"                   
                                                click-message="Click to zoom"      
                                                :lazyload="true"                    
                                            />
                                        </div>
                                    </el-tab-pane>
                                    <el-tab-pane :disabled="!plot_data['training']['comparison_png'] || plot_data['training']['comparison_png']['comparison'] === false" name="comparison">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> Comparison</span>
                                        <div v-if="plot_data['training']['comparison_png'] && plot_data['training']['comparison_png']['comparison']" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('training', 'comparison', 'comparison')">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom 
                                                v-if="plot_data['training']['comparison_png'] && plot_data['training']['comparison_png']['comparison']" 
                                                img-class="animated fadeIn analysis_images_roc" 
                                                :regular="'data:image/png;base64,' + plot_data['training']['comparison_png']['comparison']" 
                                                :click-zoom="true"                  
                                                :zoom-amount="2"                   
                                                click-message="Click to zoom"      
                                                :lazyload="true"                    
                                            />
                                        </div>
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>
                        </el-tabs>
                    </el-col>
                    <el-col v-else class="plot-placeholder" :xs="24" :lg="12">
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </el-col>
                    <el-col :xs="24" :lg="12" v-if="plot_data['testing'] && typeof plot_data['testing'] === 'object' && Object.keys(plot_data['testing']).length > 0">
                        <el-row class="roc-section-title">Testing Evaluation: ROC Curve Analysis</el-row>
                        <el-tabs v-model="activeTabTesting">
                            <el-tab-pane v-for="(plotItem, respItemIndex) in plot_data['testing']['auc_roc_png']" :key="respItemIndex" :label="respItemIndex" :name="respItemIndex">
                                <el-tabs v-model="testingTabsInner" :tab-position="responsiveTabPosition('right', 1200)">
                                    <el-tab-pane :disabled="!plot_data['testing']['auc_roc_png'] || plot_data['testing']['auc_roc_png'][respItemIndex] === false" name="single">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> One-vs-All</span>
                                        <div v-if="plot_data['testing']['auc_roc_png'] && plot_data['testing']['auc_roc_png'][respItemIndex]" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('testing', 'auc_roc', respItemIndex)">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom 
                                                v-if="plot_data['testing']['auc_roc_png'] && plot_data['testing']['auc_roc_png'][respItemIndex]" 
                                                img-class="animated fadeIn analysis_images_roc" 
                                                :regular="'data:image/png;base64,' + plot_data['testing']['auc_roc_png'][respItemIndex]" 
                                                :click-zoom="true"                     
                                                :zoom-amount="2"                      
                                                click-message="Click to zoom"         
                                                :lazyload="true"                       
                                            />
                                        </div>
                                    </el-tab-pane>
                                    <el-tab-pane :disabled="!plot_data['testing']['auc_roc_multiclass_png'] || plot_data['testing']['auc_roc_multiclass_png'][respItemIndex] === false" name="multi">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> One-vs-One</span>
                                        <div v-if="plot_data['testing']['auc_roc_multiclass_png'] && plot_data['testing']['auc_roc_multiclass_png'][respItemIndex]" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('testing', 'auc_roc_multiclass', respItemIndex)">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom
                                                v-if="plot_data['testing']['auc_roc_multiclass_png'] && plot_data['testing']['auc_roc_multiclass_png'][respItemIndex]"
                                                img-class="animated fadeIn analysis_images_roc"
                                                :regular="'data:image/png;base64,' + plot_data['testing']['auc_roc_multiclass_png'][respItemIndex]"
                                                :click-zoom="true"                
                                                :zoom-amount="1.5"               
                                                hover-message="Hover to zoom"     
                                                click-message="Click to zoom"     
                                                :lazyload="true"                   
                                            />
                                        </div>
                                    </el-tab-pane>
                                    <el-tab-pane :disabled="!plot_data['testing']['comparison_png'] || plot_data['testing']['comparison_png']['comparison'] === false" name="comparison">
                                        <span slot="label" class="tab-label-inline"><i class="el-icon-date"></i> Comparison</span>
                                        <div v-if="plot_data['testing']['comparison_png'] && plot_data['testing']['comparison_png']['comparison']" class="plot-action-bar">
                                            <el-button type="success" size="mini" icon="el-icon-download" round @click="downloadPlotImage('testing', 'comparison', 'comparison')">Download</el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <image-zoom
                                                v-if="plot_data['testing']['comparison_png'] && plot_data['testing']['comparison_png']['comparison']"
                                                img-class="animated fadeIn analysis_images_roc"
                                                :regular="'data:image/png;base64,' + plot_data['testing']['comparison_png']['comparison']"
                                                :zoom-amount="1.5"           
                                                :click-zoom="true"             
                                                hover-message="Hover to zoom" 
                                                click-message="Click to zoom" 
                                                :lazyload="true"               
                                            />
                                        </div>
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>
                        </el-tabs>
                    </el-col>
                    <el-col v-else class="plot-placeholder" :xs="24" :lg="12">
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </el-col>
                </el-row>
                
                <div class="roc-footer-actions">
                    <el-button type="primary" @click="showHelpDialog = true">Help</el-button>
                    <el-button type="primary" @click="openDescribeDialog">Describe</el-button>
                </div>
                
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
                
                <el-dialog :visible.sync="showDescribeDialog" fullscreen modal-append-to-body lock-scroll custom-class="full-dialog roc-full-dialog">
                    <template #title>
                        <span>Detailed Description (LLM Generated / Can hallucinate)</span>
                    </template>
                    <div v-if="describeResult">
                        <div class="description-content" v-html="renderedDescribeResult"></div>
                    </div>
                    <div v-else class="loading-message">
                        <p>Loading description...</p>
                    </div>
                    <span slot="footer" class="dialog-footer">
                        <el-button @click="copyToClipboard($event)">Copy</el-button>
                        <el-button @click="showDescribeDialog = false">Close</el-button>
                    </span>
                </el-dialog>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import { fetchGraphModelSummaryTwoClass, fetchGraphModelSummaryMultiClass } from "@/api/plots";
import { openaiApi } from "@/api/backend";

import { md5String } from "@/utils";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";

import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import MarkdownIt from 'markdown-it';
import markdownItAnchor from 'markdown-it-anchor';


import imageZoom from 'vue-image-zoomer';

export default {
    name: "rocAnalysisTab",
    mixins: [responsiveMixin],
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            },
        }
    },
    components: {
        imageZoom
    },
    data() {
        return {
            mdParser: new MarkdownIt({
                html: true,
                linkify: true,
                typographer: true,
            }).use(markdownItAnchor, {
                permalink: markdownItAnchor.permalink.headerLink(),
            }),

            loadingPlot: false,

            activeTabTraining: null,
            activeTabTesting: null,

            testingTabsInner: "single",
            trainingTabsInner: "single",

            plot_data: {
                training: {},
                testing: {},

                saveObjectHash: false,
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
                fontSize: 12,
                pointSize: 0.5,
                labelSize: 3.88,
                selectedOutcomeOptionsIDs: [],
            },
            showHelpDialog: false,
            showDescribeDialog: false,
            describeResult: null, // Initialize describeResult here
        };
    },
    computed: {
        renderedDescribeResult() {
            return this.describeResult ? this.mdParser.render(this.describeResult) : "";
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
        /** Array of all available analysis packages */
        avaliablePackages: {
            get() {
                return this.$store.getters.pandoraAvaliablePackages;
            },
            set(value) {
                this.$store.dispatch("setSimonAvaliablePackages", value);
            },
        },
        displayVariableImportance: {
            get() {
                return this.$store.getters.pandoraExplorationDisplayVariableImportance;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDisplayVariableImportance", value);
            }
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPreProcess", value);
            },
        },
        selectedPartitionSplit: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPartitionSplit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPartitionSplit", value);
            },
        },
        /** Current Selected Outcome */
        selectedOutcome: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedOutcome;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", value);
            },
        }
    },
    mounted() {
        console.log("mounted: rocAnalysisTab");
        if (this.isTabDisabled === false) {
            if (this.settingsForm.selectedOutcomeOptionsIDs.length === 0 && this.selectedOutcomeOptionsIDs.length > 0) {
                this.settingsForm.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs;
            }
            this.handleFetchSummaryPlots();
        }
    },
    methods: {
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
            // Reset the describe result and show the dialog
            this.describeResult = null;
            // Fetch description from OpenAI API
            this.describeOpenAI();
        },
        describeOpenAI() {
            const images = [];

            // Function to recursively search for base64-encoded image strings in `plot_data`
            const findBase64Images = (obj) => {
                for (const key in obj) {
                    if (obj[key] && typeof obj[key] === "object") {
                        // Recursively search if the key contains an object
                        findBase64Images(obj[key]);
                    } else if (typeof obj[key] === "string" && obj[key].startsWith("iVBOR")) {
                        // Check if the value looks like a base64 string (e.g., starts with iVBOR for PNGs)
                        images.push(obj[key]);
                    }
                }
            };

            // Search for images in both training and testing sections of plot_data
            ["training", "testing"].forEach(section => {
                if (this.plot_data[section]) {
                    findBase64Images(this.plot_data[section]);
                }
            });

            if (images.length === 0) {
                console.warn("No base64 images found in plot_data.");
            }

            // Filter the models from jobDetailsData based on selectedModelsIDs
            let selectedModels = this.jobDetailsData.modelsList.filter((item) =>
                this.selectedModelsIDs.includes(item.modelID)
            );

            let selectedModelsText = "";

            // Add Model Building Details
            selectedModelsText += `Model Building Details:\n`;
            // Join preprocessing steps if it's an array, otherwise display directly
            const preProcess = Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.preProcess) ?
                this.jobDetailsData.queueDetails.selectedOptions.preProcess.join(", ") :
                this.jobDetailsData.queueDetails.selectedOptions.preProcess;
            selectedModelsText += `- Preprocessing: ${preProcess}\n`;

            // Display partition split
            const partitionSplit = this.jobDetailsData.queueDetails.selectedOptions.partitionSplit || 'N/A';
            selectedModelsText += `- Partition Split (Training/Testing): ${partitionSplit}%\n`;
            // Display outcome column, handling if `outcome` is an array of objects
            const outcome = Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.outcome) ?
                this.jobDetailsData.queueDetails.selectedOptions.outcome.map(item => item.original).join(", ") :
                this.jobDetailsData.queueDetails.selectedOptions.outcome || 'N/A';
            selectedModelsText += `- Outcome Column: ${outcome}\n`;
            // Separator
            selectedModelsText += "\n---\n";


            selectedModels.forEach(model => {
                // Basic model information
                selectedModelsText += `Model ID: ${model.modelName}\n`;
                selectedModelsText += `Processing Time: ${model.processing_time || 'N/A'} ms\n`;
                selectedModelsText += `Training Time: ${model.training_time || 'N/A'} ms\n`;

                // Include citations if available in packageDetails
                if (model.packageDetails && model.packageDetails.citations) {
                    selectedModelsText += "Citations:\n";
                    selectedModelsText += `- ${model.packageDetails.citations}\n`;
                }

                // Include performance metrics if available
                if (model.performance && Object.keys(model.performance).length > 0) {
                    selectedModelsText += "Performance Metrics:\n";
                    for (let [metricKey, metricValue] of Object.entries(model.performance)) {
                        selectedModelsText += `- ${metricKey}: ${metricValue}\n`;
                    }
                }
                // Get top 10 variable importance, if available
                const varImpList = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
                const topVariables = varImpList
                    .filter(variable => variable.model_id === model.modelID)
                    .sort((a, b) => a.rank - b.rank)
                    .slice(0, 10);

                if (topVariables.length > 0) {
                    selectedModelsText += `Top 10 Variable Importance for ${model.modelName}:\n`;
                    topVariables.forEach(variable => {
                        selectedModelsText += `- Feature: ${variable.original}, Rank: ${variable.rank}, Score: ${variable.score_perc}%\n`;
                    });
                }

                // Separator for each model
                selectedModelsText += "\n---\n";
            });


            this.loadingPlot = true;
            openaiApi({ type: "AUCROC", value: selectedModelsText, images: images })
                .then((response) => {
                    this.loadingPlot = false;
                    this.describeResult = response.data.message;
                    this.showDescribeDialog = true;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                    this.showDescribeDialog = false;
                    this.loadingPlot = false;
                });
        },
        redrawImage() {
            if (this.isTabDisabled === false) {
                this.handleFetchSummaryPlots();
            }
        },
        downloadRawData() {
            const downloadLink = this.$store.getters.user_settings_server_address_plots + "/plots/general/download-saved-object?objectHash=" + this.plot_data.saveObjectHash;
            window.open(downloadLink, "_blank");
        },
        handleFetchSummaryPlots() {

            this.loadingPlot = true;

            let remotePlotCall;

            if (this.selectedOutcomeOptions.length > 3) {
                remotePlotCall = fetchGraphModelSummaryMultiClass;
            } else {
                remotePlotCall = fetchGraphModelSummaryMultiClass; //fetchGraphModelSummaryTwoClass;
            }

            remotePlotCall({
                    resampleID: this.selectedFeatureSetId,
                    modelsIDs: JSON.stringify(this.selectedModelsIDs),
                    settings: this.settingsForm,
                })
                .then((response) => {
                    const respData = response.data.message;
                    const details = response.data.details;

                    let activeTab = null;

                    if (respData && typeof respData === "object") {
                        for (const [respIndex, respItem] of Object.entries(respData)) {
                            if (!Object.prototype.hasOwnProperty.call(this.plot_data, respIndex)) {
                                this.$set(this.plot_data, respIndex, {});
                            }

                            if (respItem !== null && typeof respItem === "object" && Object.keys(respItem).length !== 0) {
                                let resetPlotData = false; // Flag to determine if plot_data needs to be reset

                                for (const [respItemIndex, item] of Object.entries(respItem)) {
                                    if (item === false) {
                                        resetPlotData = true; // Set flag if any item is false
                                        break; // No need to process further if we're going to reset this entry
                                    }

                                    if (typeof this.plot_data[respIndex] !== "object" || this.plot_data[respIndex] === null) {
                                        this.$set(this.plot_data, respIndex, {});
                                    }
                                    if (typeof this.plot_data[respIndex][respItemIndex] !== "object" || this.plot_data[respIndex][respItemIndex] === null) {
                                        this.$set(this.plot_data[respIndex], respItemIndex, {});
                                    }

                                    if (item !== null && typeof item === "object") {
                                        for (const [index2, value] of Object.entries(item)) {
                                            if (activeTab === null && respItemIndex === "auc_roc_png") {
                                                activeTab = index2;
                                            }
                                            this.$set(this.plot_data[respIndex][respItemIndex], index2, value);
                                        }
                                    } else {
                                        this.$set(this.plot_data[respIndex], respItemIndex, item);
                                    }
                                }

                                if (resetPlotData) {
                                    this.$set(this.plot_data, respIndex, false); // Reset the entire plot_data index if the flag is true
                                }
                            } else {
                                const isEmpty =
                                    respItem === null ||
                                    respItem === undefined ||
                                    respItem === false ||
                                    (typeof respItem === "object" && Object.keys(respItem).length === 0);
                                this.$set(this.plot_data, respIndex, isEmpty ? false : encodeURIComponent(respItem));
                            }
                        }
                    }

                    this.activeTabTraining = activeTab;
                    this.activeTabTesting = activeTab;

                    this.loadingPlot = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.loadingPlot = false;
                });
        },
        downloadPlotImage(imageType, itemIndex = null, modelIndex = null) {
            // Check if imageType exists in plot_data
            if (!this.plot_data[imageType]) {
                console.error("Image type is undefined.");
                return;
            }

            let svgString = "";
            let downloadName = `${this.$options.name}_${imageType}`;

            // Process download based on itemIndex and modelIndex
            if (itemIndex !== null) {
                const itemData = this.plot_data[imageType][itemIndex];
                if (!itemData) {
                    console.error("Item index data is undefined.");
                    return;
                }

                if (modelIndex !== null && itemData[modelIndex]) {
                    svgString = itemData[modelIndex];
                    downloadName += `_${itemIndex}_${modelIndex}`;
                } else {
                    console.error("Model index data is undefined.");
                    return;
                }
            } else {
                svgString = this.plot_data[imageType];
            }

            // Check if svgString is empty
            if (!svgString) {
                console.error("SVG data is empty.");
                return;
            }

            downloadName += ".svg";

            // Create and download the SVG file
            this.createAndDownloadBlob(svgString, downloadName);
        },

        createAndDownloadBlob(svgData, fileName) {
            const svgBlob = new Blob([atob(svgData)], { type: "image/svg+xml;charset=utf-8" });
            const svgUrl = URL.createObjectURL(svgBlob);
            const downloadLink = document.createElement("a");

            downloadLink.href = svgUrl;
            downloadLink.download = fileName;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            setTimeout(() => URL.revokeObjectURL(svgUrl), 100);
        },
    },
    watch: {
        /**
         * Watch for model selection change
         * @param  {[type]} newVal [description]
         * @param  {[type]} oldVal [description]
         * @return {[type]}        [description]
         */
        selectedModelsIDs: function(newVal, oldVal) {
            console.log("rocAnalysisTab getting new handleFetchSummaryPlots based on model change");
            if (this.isTabDisabled === false) {
                // Remove any previously selected variables
                this.handleFetchSummaryPlots();
            }
        },
        /**
         * Once tab is enabled lets load the data
         * @param  boolean  newVal New item value
         * @param  boolean  oldVal Old item value
         * @return null
         */
        isTabDisabled: function(newVal, oldVal) {
            if (newVal === false) {
                this.handleFetchSummaryPlots();
            }
        }
    }
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.roc-eval-row {
    > .el-col {
        margin-bottom: 16px;
    }
}

.roc-section-title {
    padding-top: 12px;
    padding-bottom: 6px;
    font-weight: 500;
}

.tab-label-inline {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.roc-footer-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: flex-start;
    margin-top: 10px;
}

.help-dialog-content {
    text-align: left;
    font-size: 15px;
    line-height: 1.55;
    word-break: break-word;
}

/deep/ .analysis_images_roc {
    width: 100%;
    max-width: 100%;
    height: auto;
    display: block;
}

.plot-placeholder {
    font-size: 248px;
    text-align: center;
    margin: 0 auto;
    padding-top: 25px;
    opacity: 0.1;
}

.loading-message {
    text-align: center;
    font-size: 1.2em;
    color: #888;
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
