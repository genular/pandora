<template>
    <div class="editing-umap-tab" v-loading.fullscreen.lock="loadingPlot" :element-loading-text="$t('globals.page_loading')">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert :title="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.alert.function_disabled.title')" description="Tab is currently disabled. Please try to refresh or choose another file from Workspace." type="warning" style="margin-top: 20px" show-icon :closable="false"></el-alert>
            </el-col>
        </el-row>
        <el-row v-else :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-row>
                    <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                        <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                            <el-collapse-item title="Column Selection" name="columnSelection">
                                <el-form-item label="Columns">
                                    <el-button size="mini" class="filter-item" type="success" style="padding: 3px 6px" v-waves icon="el-icon-download" @click="downloadTable" round></el-button>
                                    <el-tooltip placement="top" style="padding-left: 5px">
                                        <div slot="content">Please select columns you wish to analyze and plot. Leaving this empty will take all columns except excluded ones.</div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                    <el-select style="width: 100%; margin-top: 4px;" v-model="settingsForm.selectedColumns" multiple filterable remote default-first-option reserve-keyword value-key="remapped" clearable collapse-tags :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')" :remote-method="
                                            (userInput) => {
                                                querySearch(userInput);
                                            }
                                        ">
                                        <el-option v-for="item in selectedFileDetailsDisplay" :key="item.remapped" :label="item.original" :value="item" v-bind:class="{
                                                item_danger: item.valid_numeric !== 1,
                                            }">
                                            <el-row>
                                                <el-col :span="16" style="float: left; text-overflow: ellipsis; overflow: hidden; white-space: nowrap" :title="item.original">
                                                    {{ item.original }}
                                                </el-col>
                                                <el-col :span="8" style="float: left; color: #8492a6; font-size: 13px; text-align: right;">
                                                    {{ item.valid_10p === 1 ? "*" : "" }}
                                                    {{ item.unique_count }}
                                                    {{ item.na_percentage > 0 ? "NA" : "" }}
                                                </el-col>
                                            </el-row>
                                        </el-option>
                                    </el-select>
                                </el-form-item>
                                <el-form-item label="First (n) columns">
                                    <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="50000"></el-input-number>
                                </el-form-item>
                                <el-form-item label="Exclude Columns">
                                    <el-select style="width: 100%;" v-model="settingsForm.excludedColumns" multiple filterable remote default-first-option reserve-keyword value-key="remapped" clearable collapse-tags :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')" :remote-method="
                                            (userInput) => {
                                                querySearch(userInput);
                                            }
                                        ">
                                        <el-option v-for="item in selectedFileDetailsDisplay" :key="item.remapped" :label="item.original" :value="item">
                                            <el-row>
                                                <el-col :span="16" style="float: left; text-overflow: ellipsis; overflow: hidden; white-space: nowrap" :title="item.original">
                                                    {{ item.original }}
                                                </el-col>
                                                <el-col :span="8" style="float: left; color: #8492a6; font-size: 13px; text-align: right;">
                                                    {{ item.valid_10p === 1 ? "*" : "" }}
                                                    {{ item.unique_count }}
                                                    {{ item.na_percentage > 0 ? "NA" : "" }}
                                                </el-col>
                                            </el-row>
                                        </el-option>
                                    </el-select>
                                </el-form-item>
                                <el-form-item label="Grouping variable">
                                    <el-select style="width: 100%;" v-model="settingsForm.groupingVariables" multiple filterable remote default-first-option reserve-keyword value-key="remapped" clearable collapse-tags :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')" :remote-method="
                                            (userInput) => {
                                                querySearch(userInput);
                                            }
                                        ">
                                        <el-option v-for="item in selectedFileDetailsDisplay" :key="item.remapped" :label="item.original" :value="item" :disabled="item.valid_10p !== 1 || item.unique_count < 2">
                                            <el-row>
                                                <el-col :span="16" style="float: left; text-overflow: ellipsis; overflow: hidden; white-space: nowrap" :title="item.original">
                                                    {{ item.original }}
                                                </el-col>
                                                <el-col :span="8" style="float: left; color: #8492a6; font-size: 13px; text-align: right;">
                                                    {{ item.valid_10p === 1 ? "*" : "" }}
                                                    {{ item.unique_count }}
                                                    {{ item.na_percentage > 0 ? "NA" : "" }}
                                                </el-col>
                                            </el-row>
                                        </el-option>
                                    </el-select>
                                </el-form-item>
                            </el-collapse-item>

                            <el-collapse-item title="Preprocessing & Split" name="preprocessingOptions">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title')">
                                    <el-select style="width: 100%" v-model="selectedPreProcess" clearable collapse-tags :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.placeholder')" multiple>
                                        <el-option v-for="item in selectedPreProcessOptions" :key="item.value" :label="item.value" :value="item.value" :disabled="item.disabled">
                                            <div class="preprocess-option-row">
                                                <span class="preprocess-option-key">{{ item.value }}</span>
                                                <span class="preprocess-option-label">
                                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) }}
                                                </span>
                                            </div>
                                        </el-option>
                                    </el-select>
                                </el-form-item>
                                <el-form-item label="Remove NA">
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                    <el-tooltip placement="top" style="padding-left: 8px">
                                        <div slot="content">Should we drop rows with NA values in dataset before any calculation?</div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </el-form-item>
                                <el-form-item label="Partition split (%)">
                                    <el-slider v-model="settingsForm.selectedPartitionSplit" :step="5" :min="50" :max="100" show-input :format-tooltip="formatPartitionSplitTooltip" show-stops></el-slider>
                                </el-form-item>
                            </el-collapse-item>

                            <el-collapse-item title="Theme Settings" name="themeSettings">
                                <el-row class="settings-mini-grid">
                                    <el-col :span="12">
                                        <el-form-item label="Theme">
                                            <el-select v-model="settingsForm.theme" size="small" placeholder="Select">
                                                <el-option v-for="item in settingsOptions.theme" :key="item.id" :label="item.name" :value="item.id">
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
                                            <el-select v-model="settingsForm.colorPalette" size="small" placeholder="Select">
                                                <el-option v-for="item in settingsOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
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
                                            <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="24"></el-input-number>
                                        </el-form-item>
                                    </el-col>
                                    <el-col :span="12">
                                        <el-form-item label="Ratio">
                                            <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                                        </el-form-item>
                                    </el-col>
                                </el-row>
                            </el-collapse-item>
                        </el-collapse>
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
                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image") }}
                            </el-button>
                        </div>
                    </el-form>
                </el-row>
            </el-col>
            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container" style="text-align: center">
                <el-tabs v-model="activeTab" type="border-card" class="tab-container-second">
                    <el-tab-pane label="UMAP Analysis" name="umap_plot" :disabled="isTabDisabled('umap_plot')">
                        <el-tabs v-if="Array.isArray(plot_data.umap_plot) && plot_data.umap_plot.length > 0" :value="'tab_umap_grouped_0'" :tab-position="responsiveTabPosition('right')" type="card" class="tab-container-third-vertical">
                            
                            <el-tab-pane v-for="(plotData, plotIndex) in plot_data.umap_plot" :key="'tab_umap_grouped_' + plotIndex" :label="plotData.name" :name="'tab_umap_grouped_' + plotIndex">
                                <el-row :gutter="12">
                                    <el-col :span="24" style="margin-bottom: 12px;">
                                        <span class="tab_intro_text" v-if="plotData.name === 'Main Plot'">
                                            UMAP Display of Supervised Learning embedding, where numeric values are leveraged so that similar points are closer together.
                                        </span>
                                        <span class="tab_intro_text" v-else>
                                            UMAP Display of Metric Learning embedding, where numeric values are leveraged so that similar points are closer together.
                                            <br />
                                            <div v-if="typeof plotData.text !== 'undefined' && plotData.text.length > 0">
                                                {{ plotData.text }}
                                            </div>
                                        </span>
                                    </el-col>

                                    <el-col :xs="24" :lg="hasTestPlot(plotData) ? 12 : 24" v-if="plotData.train && plotData.train.png" class="umap_training">
                                        <div class="umap-split-label">Training</div>
                                        <div class="plot-action-bar">
                                            <el-button size="mini" type="primary" plain icon="el-icon-download" @click="downloadPlotImage('umap_plot', plotIndex, 'train')">
                                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_svg_plot.title") }}
                                            </el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <img class="animated fadeIn analysis_images analysis_images_umap" :src="'data:image/png;base64,' + plotData.train.png" />
                                        </div>
                                    </el-col>

                                    <el-col :xs="24" :lg="12" v-if="hasTestPlot(plotData)" class="umap_testing">
                                        <div class="umap-split-label">Testing</div>
                                        <div class="plot-action-bar">
                                            <el-button size="mini" type="primary" plain icon="el-icon-download" @click="downloadPlotImage('umap_plot', plotIndex, 'test')">
                                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_svg_plot.title") }}
                                            </el-button>
                                        </div>
                                        <div class="plot-image-wrapper">
                                            <img class="animated fadeIn analysis_images analysis_images_umap" :src="'data:image/png;base64,' + plotData.test.png" />
                                        </div>
                                    </el-col>
                                </el-row>
                            </el-tab-pane>
                        </el-tabs>
                        <div v-else class="plot-placeholder">
                            <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                        </div>
                    </el-tab-pane>
                    <el-tab-pane label="SVM" name="umap_svm" :disabled="true">
                        <el-row>
                            <el-col :span="24"></el-col>
                        </el-row>
                    </el-tab-pane>
                </el-tabs>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import { getOverViewAavailableColumns, fetchUmapPlot } from "@/api/plots";
import Fuse from "fuse.js";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "umapTab",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    data() {
        return {
            activeSections: [],
            tabEnabled: false,
            fuseIndex: null,
            loadingPlot: false,
            activeTab: "umap_plot",

            selectedFileDetailsDisplay: [],

            selectedPreProcessOptions: [{
                    value: "center",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "scale",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "knnImpute",
                    incompatible: ["scale", "center"],
                    disabled: false,
                },
                {
                    value: "bagImpute",
                    incompatible: ["medianImpute"],
                    disabled: false,
                },
                {
                    value: "medianImpute",
                    incompatible: ["bagImpute"],
                    disabled: false,
                },
                {
                    value: "corr",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "zv",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "nzv",
                    incompatible: [],
                    disabled: false,
                }
            ],

            settingsOptions: {
                availableColumns: [],
                theme: plotThemes,
                colorPalette: plotColorPalettes,
            },
            activeSections: [],

            settingsForm: {
                selectedColumns: [],
                excludedColumns: [],
                groupingVariables: [],
                preProcessDataset: [],
                fontSize: 12,
                theme: "theme_bw",
                colorPalette: "Set1",
                aspect_ratio: 1,

                cutOffColumnSize: 50000,
                removeNA: true,

                selectedPartitionSplit: 100,
                includeOtherGroups: false,
                anyNAValues: false,
                categoricalVariables: false
            },
            plot_data: {
                umap_plot: [],

                saveObjectHash: false,
            },
        };
    },
    computed: {
        activeTabName: {
            get() {
                return this.$store.getters.pandoraExplorationActiveTabName;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationnActiveTabName", value);
            },
        },
        // Array of selected files from Workspace
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
        },
        selectedFileDetails: {
            get() {
                return this.$store.getters.selectedFileDetails;
            },
            set(value) {
                this.$store.dispatch("setSelectedFileDetails", value);
            },
        },
        reverseSelectedColumns() {
            return this.settingsForm.selectedColumns.slice().reverse();
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraEditingSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonEditingSelectedPreProcess", value);
            },
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this.isTabEnabled();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this.isTabEnabled();
    },
    methods: {
        hasTestPlot(plotData) {
            return Boolean(plotData && plotData.test && plotData.test.png);
        },
        formatPartitionSplitTooltip(val) {
            const training = Math.round(val);
            const testing = Math.round(100 - training);
            const message =
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.training") +
                ": " +
                training +
                "% - " +
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.testing") +
                ": " +
                testing +
                "%";

            return message;
        },
        downloadTable() {
            const exportData = this.selectedFileDetails.columns;
            import("@/vendor/Export2Excel").then((excel) => {
                const tHeader = ["Feature", "Remapped", "Unique values", "Numeric", "Zero variance", "10% Unique", "NA percentage"];
                const filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];

                console.log(tHeader);

                excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), "column_info");
            });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "submitted") {
                        return parseTime(v[j]);
                    } else {
                        return v[j];
                    }
                })
            );
        },
        isTabEnabled() {
            if (this.selectedFileDetails.columns.length >= 1 && this.selectedFileDetails.id === this.selectedFiles.map((x) => x.id)[0]) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }

            if (this.tabEnabled === true && this.fuseIndex === null) {
                this.initFuse(this.selectedFileDetails.columns);
            }
        },
        isTabDisabled(tabName) {
            let isDisabled = true;
            if (Array.isArray(this.plot_data[tabName]) === false && this.plot_data[tabName] !== false) {
                isDisabled = false;
            } else if (Array.isArray(this.plot_data[tabName]) === true && this.plot_data[tabName].length === 0) {
                isDisabled = true;
            } else if (typeof this.plot_data[tabName] === "undefined") {
                isDisabled = true;
            } else if (this.plot_data[tabName].length > 0) {
                isDisabled = false;
            } else {
                isDisabled = true;
            }
            return isDisabled;
        },
        redrawImage() {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis();
            }
        },
        downloadRawData() {
            const downloadLink = this.$store.getters.user_settings_server_address_plots + "/plots/general/download-saved-object?objectHash=" + this.plot_data.saveObjectHash;
            window.open(downloadLink, "_blank");
        },
        fetchRemoteAnalysis() {
            this.loadingPlot = true;
            this.settingsForm.preProcessDataset = this.selectedPreProcess;
            // Clone objects as an simple object
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));

            // If any columns are selected get their names
            if (settingsForm.selectedColumns.length > 0) {
                settingsForm.selectedColumns = this.settingsForm.selectedColumns.map((x) => x.remapped);
            }

            // Remove any excluded columns from selected columns
            if (settingsForm.excludedColumns !== null && typeof settingsForm.excludedColumns === "object") {
                settingsForm.excludedColumns = this.settingsForm.excludedColumns.map((x) => x.remapped);
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => !settingsForm.excludedColumns.includes(x));
            }

            // Remove any grouping variable from selected columns
            if (settingsForm.groupingVariables.length > 0) {
                settingsForm.groupingVariables = settingsForm.groupingVariables.map((x) => x.remapped);
                // Remove Grouping variable from selected columns
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => !settingsForm.groupingVariables.includes(x));
                // Remove Grouping variable from excluded columns
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter((x) => !settingsForm.groupingVariables.includes(x));
            }

            if (settingsForm.selectedPartitionSplit !== 100 && settingsForm.groupingVariables.length === 0) {
                settingsForm.selectedPartitionSplit = 100;
                this.settingsForm.selectedPartitionSplit = 100;
            }

            this.settingsForm.anyNAValues = false;
            this.settingsForm.categoricalVariables = false;
            // Loop selectedColumns and groupingVariables to check if any are NA
            settingsForm.groupingVariables.forEach((x) => {
                let item = this.settingsForm.groupingVariables.find(o => o.remapped === x);

                if (item && item.na_percentage > 0) {
                    this.settingsForm.anyNAValues = true;
                }
            });

            // If the are any NA Values in grouping variables we need to have removeNA option enabled
            if (this.settingsForm.anyNAValues === true) {
                if (this.settingsForm.removeNA === false) {
                    this.$message({
                        message: "NA Values detected in 'grouping variables'. Please enable 'Remove NA' option.",
                        type: "error",
                    });
                    this.loadingPlot = false;
                    return;
                }
            }
            // If the are any NA Values in selectedColumns we need to have removeNA or preProcessDataset option enabled
            settingsForm.selectedColumns.forEach((x) => {
                let item = this.settingsForm.selectedColumns.find(o => o.remapped === x);
                if (item && item.na_percentage > 0) {
                    this.settingsForm.anyNAValues = true;
                }
                if (item && item.unique_count <= 2) {
                    this.settingsForm.categoricalVariables = true;
                }
            });

            if (this.settingsForm.anyNAValues === true) {
                if (this.settingsForm.removeNA === false && settingsForm.preProcessDataset.length === 0) {
                    this.$message({
                        message: "NA Values detected in 'selected columns'. Please enable 'Remove NA' or 'Pre-process dataset' option.",
                        type: "error",
                    });
                    this.loadingPlot = false;
                    return;
                }
            }

            fetchUmapPlot({
                    selectedFileID: this.selectedFiles[0].id,
                    settings: settingsForm,
                })
                .then((response) => {
                    let respData = response.data.message;
                    this.plot_data["umap_plot"] = [];
                    // Update the image data.
                    for (let respIndex in respData) {
                        if (typeof this.plot_data[respIndex] !== "undefined") {
                            let respItem = respData[respIndex];
                            if (respItem === null || typeof respItem === "undefined") {
                                this.plot_data[respIndex] = respIndex === "umap_plot" ? [] : false;
                            } else if (typeof respItem === "object" && Object.keys(respItem).length === 0) {
                                this.plot_data[respIndex] = respIndex === "umap_plot" ? [] : false;
                            } else if (typeof respItem === "object") {
                                if (!Array.isArray(this.plot_data[respIndex])) {
                                    this.plot_data[respIndex] = [];
                                }
                                for (let respItemIndex in respItem) {
                                    let respItemSub = respItem[respItemIndex];
                                    this.plot_data[respIndex].push(respItemSub);
                                }
                            } else if (typeof respItem === "string") {
                                this.plot_data[respIndex] = encodeURIComponent(respItem);
                            } else {
                                this.plot_data[respIndex] = respItem;
                            }
                        }
                    }
                    this.loadingPlot = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.loadingPlot = false;

                    // Loop this.plot_data and reset array vs scalar keys cleanly
                    for (let plotIndex in this.plot_data) {
                        this.plot_data[plotIndex] = plotIndex === "umap_plot" ? [] : false;
                    }
                });
        },
        initFuse(searchItems) {
            this.selectedFileDetailsDisplay = searchItems;

            this.fuseIndex = new Fuse(searchItems, {
                shouldSort: true,
                threshold: 0.4,
                location: 0,
                distance: 100,
                maxPatternLength: 32,
                minMatchCharLength: 0,
                includeScore: false,
                includeMatches: true,
                keys: [{
                        name: "original",
                        weight: 0.7,
                    },
                    {
                        name: "remapped",
                        weight: 0.3,
                    },
                ],
            });
        },
        querySearch(query) {
            if (!query || query.trim() === "") {
                this.selectedFileDetailsDisplay = this.selectedFileDetails.columns || [];
                return;
            }
            if (!this.fuseIndex) {
                return;
            }
            const items_found = this.fuseIndex.search(query);
            this.selectedFileDetailsDisplay = items_found.map((x) => x.item);
        },
        downloadPlotImage(imageType, itemIndex = null, split = null) {
            const plotEntry = this.plot_data[imageType];
            if (typeof plotEntry === "undefined" || plotEntry === false || plotEntry === null) {
                return;
            }
            let svgString = "";
            let downloadName = this.$options.name + "_" + imageType;
            if (itemIndex !== null) {
                const item = plotEntry[itemIndex];
                if (typeof item !== "undefined" && item !== null) {
                    if (split && item[split] && item[split].svg) {
                        svgString = item[split].svg;
                        downloadName = downloadName + "_" + itemIndex + "_" + split;
                    } else if (item.svg) {
                        svgString = item.svg;
                        downloadName = downloadName + "_" + itemIndex;
                    }
                }
            } else if (typeof plotEntry === "string") {
                svgString = plotEntry;
            }
            if (!svgString) {
                return;
            }

            downloadName = downloadName + ".svg";

            const svgImage = "data:image/svg+xml;base64," + svgString;
            const svgBlob = new Blob([window.atob(decodeURIComponent(svgImage.substring(26))) + "<!-- created by PANDORA: https://atomic-lab.org -->"], {
                type: "image/svg+xml;charset=utf-8",
            });

            const svgUrl = URL.createObjectURL(svgBlob);
            const downloadLink = document.createElement("a");
            downloadLink.href = svgUrl;
            downloadLink.download = downloadName;

            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            setTimeout(() => URL.revokeObjectURL(svgUrl), 1000);
        },
        resetVariables() {
            this.fuseIndex = null;
            this.selectedFileDetailsDisplay = [];
            this.plot_data = {
                umap_plot: [],

                saveObjectHash: false,
            };
        },
    },

    watch: {
        selectedFileDetails: {
            handler(newVal) {
                console.log("File selected change detected " + this.$options.name);
                if (newVal && newVal.columns && newVal.columns.length >= 1) {
                    this.tabEnabled = true;
                } else {
                    this.tabEnabled = false;
                }
                this.resetVariables();

                if (this.tabEnabled === true) {
                    this.initFuse(newVal.columns);
                }
            },
            deep: true,
        },
    },
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.box-column-item {
    margin-top: 10px;

    .box-column-item-text {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-start;
        gap: 6px;
        font-size: 14px;
        padding-top: 5px;

        .box-column-item-details {
            float: none;
            margin-left: auto;
            font-weight: 600;
        }
    }
}

.umap-split-label {
    font-weight: 600;
    font-size: 14px;
    margin-bottom: 6px;
    color: #303133;
}

.umap_training,
.umap_testing {
    margin-bottom: 16px;
}

.analysis_images {
    max-width: 85%;
    width: auto;
    height: auto;
}

.preprocess-option-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    max-width: 100%;

    .preprocess-option-key {
        color: #8492a6;
        font-size: 13px;
        flex-shrink: 0;
    }

    .preprocess-option-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: right;
    }
}

@media only screen and (max-width: 1023px) {
    .analysis_images {
        width: 100%;
        max-width: 100%;
        height: auto;
    }
}
</style>
