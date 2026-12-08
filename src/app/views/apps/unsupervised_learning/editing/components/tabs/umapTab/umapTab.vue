<template>
    <div class="editing-umap-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.alert.function_disabled.title')"
                    description="Tab is currently disabled. Please try to refresh or choose another file from Workspace."
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <el-row v-else :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <el-collapse-item title="Column Selection" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Columns</span>
                                    <span class="field-label-actions">
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                Please select columns you wish to analyze and plot. Leaving this empty will take all columns except excluded ones.
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                        <el-button
                                            size="mini"
                                            type="success"
                                            plain
                                            circle
                                            icon="el-icon-download"
                                            title="Export column metadata (Excel)"
                                            v-waves
                                            @click="downloadTable"
                                        ></el-button>
                                    </span>
                                </div>
                                <column-select
                                    v-model="settingsForm.selectedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item label="First (n) columns">
                                <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="50000"></el-input-number>
                            </el-form-item>

                            <el-form-item label="Exclude Columns">
                                <column-select
                                    v-model="settingsForm.excludedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Grouping variable</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Optional categorical column(s) (&lt; 10% unique values, &ge; 2 levels) for supervised metric-learning UMAP tabs and optional train/test partition projection.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <column-select
                                    v-model="settingsForm.groupingVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isGroupingOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item title="Preprocessing & Split" name="preprocessingOptions">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title") }}</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Apply caret preprocessing before UMAP. When Partition split &lt; 100%, preprocessing is fit strictly on Training rows to prevent data leakage.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <el-select
                                    size="small"
                                    :value="selectedPreProcess"
                                    clearable
                                    collapse-tags
                                    multiple
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.placeholder')"
                                    @input="handlePreProcessChange"
                                >
                                    <el-option v-for="item in computedPreProcessOptions" :key="item.value" :label="item.value" :value="item.value" :disabled="item.disabled">
                                        <div class="preprocess-option-row">
                                            <span class="preprocess-option-key">{{ item.value }}</span>
                                            <span class="preprocess-option-label">
                                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) }}
                                            </span>
                                        </div>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        Remove NA
                                        <el-tooltip placement="top">
                                            <div slot="content">Drop rows with missing (NA) values before calculating UMAP.</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Partition split (%)</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Used when a grouping variable is selected to fit supervised UMAP on the Training split and project Testing samples.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <el-slider
                                    v-model="settingsForm.selectedPartitionSplit"
                                    :step="5"
                                    :min="50"
                                    :max="100"
                                    :disabled="!hasGroupingSelected"
                                    show-input
                                    :format-tooltip="formatPartitionSplitTooltip"
                                    show-stops
                                ></el-slider>
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item title="Theme & Layout" name="themeSettings">
                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item label="Theme">
                                        <el-select v-model="settingsForm.theme" size="small" placeholder="Select">
                                            <el-option v-for="item in settingsOptions.theme" :key="item.id" :label="item.name" :value="item.id">
                                                <span style="float: left">{{ item.name }}</span>
                                                <span style="float: right; color: #8492a6; font-size: 13px">
                                                    <el-tooltip placement="top">
                                                        <div slot="content" style="text-align: center">
                                                            <img
                                                                loading="lazy"
                                                                :src="'/static/images/plot_styles/' + item.id + '_' + settingsForm.colorPalette + '.svg'"
                                                                style="height: 125px"
                                                            />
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
                                                            <img
                                                                loading="lazy"
                                                                :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'"
                                                                style="height: 125px"
                                                            />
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
                                    <el-form-item label="Point size">
                                        <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.5" :max="15"></el-input-number>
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
                        <el-button size="small" plain round icon="el-icon-refresh-left" :disabled="loadingPlot" @click="resetSettings">
                            Reset defaults
                        </el-button>
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button type="danger" size="small" plain round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            Cancel
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container">
                <el-tabs v-model="activeTab" type="border-card" class="tab-container-second">
                    <el-tab-pane
                        label="UMAP Analysis"
                        name="umap_plot"
                        :disabled="activeTab !== 'umap_plot' && isTabDisabled('umap_plot')"
                    >
                        <el-tabs
                            v-if="hasUmapPlots"
                            v-model="activeUmapGroupTab"
                            :tab-position="responsiveTabPosition('right')"
                            type="card"
                            class="tab-container-third-vertical"
                        >
                            <el-tab-pane
                                v-for="(plotData, plotIndex) in plot_data.umap_plot"
                                :key="'tab_umap_grouped_' + plotIndex"
                                :label="plotData.name"
                                :name="'tab_umap_grouped_' + plotIndex"
                                :lazy="plotIndex !== 0"
                            >
                                <el-row :gutter="12">
                                    <el-col :span="24" style="margin-bottom: 10px; text-align: left;">
                                        <span class="tab_intro_text" v-if="plotData.isMain">
                                            Unsupervised UMAP embedding — numeric features are projected into 2D so that similar samples appear closer together.
                                        </span>
                                        <span class="tab_intro_text" v-else>
                                            Supervised UMAP embedding (metric learning) grouped by "{{ plotData.name }}" — class labels and numeric features guide the projection so similar samples cluster together.
                                            <div v-if="plotData.text" class="umap-split-meta">{{ plotData.text }}</div>
                                        </span>
                                    </el-col>

                                    <el-col v-if="getUmapInteractiveData(plotData)" :span="24">
                                        <div class="scatter-mode-bar">
                                            <el-radio-group v-model="scatterViewMode" size="mini" class="scatter-mode-toggle">
                                                <el-radio-button label="svg"><i class="el-icon-picture-outline"></i> Publication SVG</el-radio-button>
                                                <el-radio-button label="interactive"><i class="el-icon-aim"></i> Interactive &amp; Lasso</el-radio-button>
                                            </el-radio-group>
                                            <span v-if="isPlotCached && scatterViewMode === 'interactive'" class="scatter-cache-chip"><i class="el-icon-time"></i> Cached</span>
                                            <el-button v-if="scatterViewMode === 'interactive'" size="mini" type="text" icon="el-icon-refresh" @click="handleForceRerender">Re-render</el-button>
                                        </div>
                                    </el-col>

                                    <el-col v-if="scatterViewMode === 'interactive' && getUmapInteractiveData(plotData)" :span="24" class="umap_interactive">
                                        <interactive-scatter
                                            v-if="activeTab === 'umap_plot' && activeUmapGroupTab === ('tab_umap_grouped_' + plotIndex)"
                                            :interactive-data="getUmapInteractiveData(plotData)"
                                            :file-id="selectedFileId"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? '380px' : '540px'"
                                            :default-color-by="getUmapDefaultColorBy(plotData)"
                                            :loading="loadingPlot"
                                        />
                                    </el-col>

                                    <template v-else>
                                        <el-col :xs="24" :lg="plotData.testUrl ? 12 : 24" class="umap_training">
                                            <plot-viewer
                                                :src="plotData.trainUrl"
                                                :title="plotData.testUrl ? (plotData.name + ' — Training') : plotData.name"
                                                :caption="plotData.isMain ? 'Unsupervised UMAP embedding' : 'Supervised UMAP embedding (Training)'"
                                                :filename="getBaseFilename() + '_umap_' + plotIndex + '_train'"
                                                :loading="loadingPlot"
                                                loading-text="Computing UMAP embedding..."
                                                :error-message="plotError"
                                                :show-svg-download="Boolean(plotData.trainHasSvg)"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                :show-empty-action="false"
                                                @rerender="handleForceRerender"
                                                @cancel="cancelActiveRequest(false)"
                                                @download-svg="downloadSvgKey(plotData.trainSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_train')"
                                            />
                                        </el-col>

                                        <el-col v-if="plotData.testUrl" :xs="24" :lg="12" class="umap_testing">
                                            <plot-viewer
                                                :src="plotData.testUrl"
                                                :title="plotData.name + ' — Testing'"
                                                caption="Supervised UMAP embedding (Testing projection)"
                                                :filename="getBaseFilename() + '_umap_' + plotIndex + '_test'"
                                                :loading="loadingPlot"
                                                loading-text="Computing UMAP embedding..."
                                                :show-svg-download="Boolean(plotData.testHasSvg)"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                :show-empty-action="false"
                                                @rerender="handleForceRerender"
                                                @cancel="cancelActiveRequest(false)"
                                                @download-svg="downloadSvgKey(plotData.testSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_test')"
                                            />
                                        </el-col>
                                    </template>
                                </el-row>
                            </el-tab-pane>
                        </el-tabs>

                        <plot-viewer
                            v-else
                            :src="''"
                            title="UMAP Embedding"
                            :loading="loadingPlot"
                            loading-text="Computing UMAP embedding..."
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-flag"
                            empty-title="No UMAP embedding generated yet"
                            empty-description="Computes a fast 2D Uniform Manifold Approximation and Projection (unsupervised by default, plus supervised metric learning tabs when grouping variables are selected)."
                            empty-hint="Optional: pick a grouping variable and lower Partition split below 100% to project held-out test samples without data leakage."
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>
                    <el-tab-pane label="SVM" name="umap_svm" :disabled="true" :lazy="true">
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
import axios from "axios";
import { fetchUmapPlot } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, replaceRouteQuery, sanitizeScalarObject } from "@/utils/viewState";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const CANCEL_NOTICE =
    "Plot request canceled. Note: the R plot server finishes its current background computation before starting the next request.";
const PLOT_CACHE_ENDPOINT = "/plots/editing/umap/render-plot";
const EDITING_ROUTE_PATH = "/apps/unsupervised-learning/start-exploration";

function isValidScatterPayload(obj) {
    return Boolean(
        obj &&
        typeof obj === "object" &&
        !Array.isArray(obj) &&
        Array.isArray(obj.x) &&
        Array.isArray(obj.y) &&
        obj.x.length > 0 &&
        obj.x.length === obj.y.length
    );
}
const PARENT_TAB_KEY = "umapTab";
const TAB_STATE_KEY = "umap";
const DEFAULT_SUB_TAB = "umap_plot";
const ALLOWED_SUB_TABS = ["umap_plot"];
const IMPUTATION_METHODS = ["medianImpute", "knnImpute", "bagImpute"];

function isValidSubTab(name) {
    return typeof name === "string" && ALLOWED_SUB_TABS.indexOf(name) !== -1;
}

function extractColumnKeys(list, maxLen) {
    if (!Array.isArray(list)) {
        return [];
    }
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 80;
    var out = [];
    for (var i = 0; i < list.length && out.length < limit; i++) {
        var item = list[i];
        var key = item && typeof item === "object" ? item.remapped : item;
        if (typeof key === "string" && key) {
            out.push(key);
        }
    }
    return out;
}

function resolveColumnsByKeys(keys, availableColumns) {
    if (!Array.isArray(keys) || keys.length === 0 || !Array.isArray(availableColumns) || availableColumns.length === 0) {
        return [];
    }
    var byKey = Object.create(null);
    for (var i = 0; i < availableColumns.length; i++) {
        var col = availableColumns[i];
        if (col && col.remapped) {
            byKey[col.remapped] = col;
        }
    }
    var out = [];
    var seen = Object.create(null);
    for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (typeof k === "string" && byKey[k] && !seen[k]) {
            seen[k] = true;
            out.push(byKey[k]);
        }
    }
    return out;
}
const PREPROCESS_RULES = [
    { value: "center", incompatible: [] },
    { value: "scale", incompatible: [] },
    { value: "knnImpute", incompatible: ["bagImpute", "medianImpute"] },
    { value: "bagImpute", incompatible: ["medianImpute", "knnImpute"] },
    { value: "medianImpute", incompatible: ["bagImpute", "knnImpute"] },
    { value: "corr", incompatible: [] },
    { value: "zv", incompatible: [] },
    { value: "nzv", incompatible: [] },
];

function hasImputationMethod(list) {
    if (!Array.isArray(list)) {
        return false;
    }
    return list.some(function (m) {
        return IMPUTATION_METHODS.indexOf(m) !== -1;
    });
}

function createDefaultSettings() {
    return {
        selectedColumns: [],
        excludedColumns: [],
        groupingVariables: [],
        preProcessDataset: [],
        fontSize: 12,
        pointSize: 2.5,
        theme: "theme_bw",
        colorPalette: "Set1",
        aspect_ratio: 1,

        cutOffColumnSize: 50000,
        removeNA: true,

        selectedPartitionSplit: 100,
        includeOtherGroups: false,
        anyNAValues: false,
        categoricalVariables: false,
    };
}

function createEmptyPlotData() {
    return Object.freeze({
        umap_plot: Object.freeze([]),
        saveObjectHash: false,
    });
}

export default {
    name: "umapTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
        ColumnSelect,
        InteractiveScatter: () => import("@/components/InteractiveScatter"),
    },
    directives: {
        waves,
    },
    data() {
        return {
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            scatterViewMode: "svg",
            interactiveData: null,
            plotError: "",
            activeTab: "umap_plot",
            activeUmapGroupTab: "tab_umap_grouped_0",

            settingsOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes,
            },

            settingsForm: createDefaultSettings(),
            plot_data: createEmptyPlotData(),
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
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
        },
        primaryFileId() {
            return Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]
                ? this.selectedFiles[0].id
                : null;
        },
        selectedFileDetails: {
            get() {
                return this.$store.getters.selectedFileDetails;
            },
            set(value) {
                this.$store.dispatch("setSelectedFileDetails", value);
            },
        },
        selectedFileId() {
            return this.selectedFileDetails && typeof this.selectedFileDetails.id !== "undefined"
                ? this.selectedFileDetails.id
                : null;
        },
        availableColumns() {
            return this.selectedFileDetails && Array.isArray(this.selectedFileDetails.columns)
                ? this.selectedFileDetails.columns
                : [];
        },
        hasGroupingSelected() {
            return Array.isArray(this.settingsForm.groupingVariables) && this.settingsForm.groupingVariables.length > 0;
        },
        hasUmapPlots() {
            return Boolean(this.plot_data && Array.isArray(this.plot_data.umap_plot) && this.plot_data.umap_plot.length > 0);
        },
        hasInteractiveScatter() {
            return Boolean(this.interactiveData && Object.keys(this.interactiveData).length > 0);
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraEditingSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonEditingSelectedPreProcess", value);
            },
        },
        computedPreProcessOptions() {
            var selected = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : [];
            return PREPROCESS_RULES.map(function (rule) {
                var isSelected = selected.indexOf(rule.value) !== -1;
                var disabled = false;
                if (!isSelected && rule.incompatible.length > 0) {
                    for (var i = 0; i < rule.incompatible.length; i++) {
                        if (selected.indexOf(rule.incompatible[i]) !== -1) {
                            disabled = true;
                            break;
                        }
                    }
                }
                return {
                    value: rule.value,
                    incompatible: rule.incompatible,
                    disabled: disabled,
                };
            });
        },
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._cancelSource = null;
        this._reqSeq = 0;
        this._peekSeq = 0;
        this._activePlotKey = "";
        this._isDestroyed = false;
        this._isActive = true;
        this._fileDirty = false;
        this._skipNextActivate = false;
        this._saveTimer = null;
        this._pendingSaveFileId = null;
        this._suppressSave = false;
        this._lastFileId = this.selectedFileId;
        if (this.selectedFileId !== null) {
            this.restoreTabState(this.selectedFileId);
        }
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isActive = true;
        this._skipNextActivate = true;
        this.isTabEnabled();
        if (this.selectedFileId !== null) {
            this.syncSubTabToUrl();
            if (this.tabEnabled) {
                this.tryRestoreCachedPlot();
            }
        }
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this._isActive = true;
        if (this._skipNextActivate) {
            this._skipNextActivate = false;
            return;
        }
        var currentId = this.selectedFileId;
        if (this._fileDirty || (currentId !== null && (this._lastFileId === null || String(currentId) !== String(this._lastFileId)))) {
            this._fileDirty = false;
            this.handleFileIdTransition(currentId);
        } else {
            this.isTabEnabled();
            this.applyUrlSubTabIfPresent();
            this.syncSubTabToUrl();
        }
    },
    deactivated() {
        if (this._saveTimer && this._pendingSaveFileId !== null && String(this._pendingSaveFileId) === String(this._lastFileId)) {
            this.persistTabStateNow(this._pendingSaveFileId);
        }
        this.clearSaveTimer();
        this._isActive = false;
        this._skipNextActivate = false;
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this._peekSeq += 1;
        this.clearSaveTimer();
        this.cancelActiveRequest(true);
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        this._svgStore = Object.create(null);
    },
    methods: {
        getSessionScope(fileId) {
            if (fileId === null || typeof fileId === "undefined" || fileId === "") {
                return null;
            }
            return "disc:f" + fileId + ":" + TAB_STATE_KEY;
        },
        isOnEditingRoute() {
            return Boolean(this.$route && this.$route.path === EDITING_ROUTE_PATH);
        },
        isParentTabActive() {
            return Boolean(this.$store && this.$store.getters && this.$store.getters.pandoraEditingActiveTabName === PARENT_TAB_KEY);
        },
        clearSaveTimer() {
            if (this._saveTimer) {
                clearTimeout(this._saveTimer);
                this._saveTimer = null;
            }
            this._pendingSaveFileId = null;
        },
        buildSessionSnapshot() {
            return {
                activeTab: isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB,
                activeUmapGroupTab:
                    typeof this.activeUmapGroupTab === "string" && /^tab_umap_grouped_\d+$/.test(this.activeUmapGroupTab)
                        ? this.activeUmapGroupTab
                        : "tab_umap_grouped_0",
                settings: sanitizeScalarObject(this.settingsForm, 80),
                selectedColumnKeys: extractColumnKeys(this.settingsForm.selectedColumns, 80),
                excludedColumnKeys: extractColumnKeys(this.settingsForm.excludedColumns, 80),
                groupingVariableKeys: extractColumnKeys(this.settingsForm.groupingVariables, 80),
            };
        },
        persistTabStateNow(fileId) {
            this.clearSaveTimer();
            var scope = this.getSessionScope(fileId);
            if (!scope) {
                return;
            }
            writeSessionState(scope, this.buildSessionSnapshot());
        },
        scheduleSaveTabState() {
            if (this._suppressSave) {
                return;
            }
            var targetId = this._lastFileId !== null ? this._lastFileId : this.selectedFileId;
            if (targetId === null || typeof targetId === "undefined") {
                return;
            }
            this.clearSaveTimer();
            this._pendingSaveFileId = targetId;
            var self = this;
            this._saveTimer = setTimeout(function () {
                self._saveTimer = null;
                var fid = self._pendingSaveFileId;
                self._pendingSaveFileId = null;
                if (fid !== null && !self._suppressSave) {
                    var scope = self.getSessionScope(fid);
                    if (scope) {
                        writeSessionState(scope, self.buildSessionSnapshot());
                    }
                }
            }, 250);
        },
        syncSubTabToUrl() {
            if (!this._isActive || !this.isOnEditingRoute() || !this.isParentTabActive()) {
                return;
            }
            if (this.selectedFileId === null || String(this.selectedFileId) !== String(this.primaryFileId)) {
                return;
            }
            var routeFile = this.$route && this.$route.query ? this.$route.query.file : null;
            if (routeFile !== null && typeof routeFile !== "undefined" && String(routeFile) !== "" && String(routeFile) !== String(this.selectedFileId)) {
                return;
            }
            var safeSub = isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB;
            replaceRouteQuery(this.$router, this.$route, { sub: safeSub }, { sub: DEFAULT_SUB_TAB });
        },
        applyUrlSubTabIfPresent() {
            if (!this.isOnEditingRoute() || !this.isParentTabActive()) {
                return false;
            }
            var rawSub = this.$route && this.$route.query ? this.$route.query.sub : null;
            if (isValidSubTab(rawSub)) {
                if (this.activeTab !== rawSub) {
                    this._suppressSave = true;
                    this.activeTab = rawSub;
                    this.$nextTick(() => {
                        this._suppressSave = false;
                    });
                }
                return true;
            }
            return false;
        },
        restoreTabState(fileId) {
            var scope = this.getSessionScope(fileId);
            var saved = scope ? readSessionState(scope, null) : null;
            var defaults = createDefaultSettings();
            var nextSettings = createDefaultSettings();

            if (saved && typeof saved === "object" && saved.settings && typeof saved.settings === "object") {
                var keys = Object.keys(defaults);
                for (var i = 0; i < keys.length; i++) {
                    var k = keys[i];
                    if (k === "selectedColumns" || k === "excludedColumns" || k === "groupingVariables" || k === "preProcessDataset") {
                        continue;
                    }
                    var sv = saved.settings[k];
                    if (typeof sv !== "undefined" && sv !== null && typeof sv === typeof defaults[k]) {
                        if (typeof sv === "number" && !isFinite(sv)) {
                            continue;
                        }
                        nextSettings[k] = sv;
                    }
                }
            }
            if (saved && typeof saved === "object") {
                if (Array.isArray(saved.selectedColumnKeys)) {
                    nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.excludedColumnKeys)) {
                    nextSettings.excludedColumns = resolveColumnsByKeys(saved.excludedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.groupingVariableKeys)) {
                    nextSettings.groupingVariables = resolveColumnsByKeys(saved.groupingVariableKeys, this.availableColumns);
                }
            }

            if (nextSettings.groupingVariables.length === 0 && nextSettings.selectedPartitionSplit !== 100) {
                nextSettings.selectedPartitionSplit = 100;
            }

            var urlSub = this.isOnEditingRoute() && this.$route && this.$route.query ? this.$route.query.sub : null;
            var nextSub = DEFAULT_SUB_TAB;
            if (isValidSubTab(urlSub)) {
                nextSub = urlSub;
            } else if (saved && typeof saved === "object" && isValidSubTab(saved.activeTab)) {
                nextSub = saved.activeTab;
            }

            var nextGroupTab =
                saved && typeof saved === "object" && typeof saved.activeUmapGroupTab === "string" && /^tab_umap_grouped_\d+$/.test(saved.activeUmapGroupTab)
                    ? saved.activeUmapGroupTab
                    : "tab_umap_grouped_0";

            this._suppressSave = true;
            this.settingsForm = nextSettings;
            this.activeTab = nextSub;
            this.activeUmapGroupTab = nextGroupTab;
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        handleFileIdTransition(newId) {
            if (newId === null || typeof newId === "undefined") {
                this.isTabEnabled();
                return;
            }
            if (this._lastFileId === null) {
                this._lastFileId = newId;
                this.restoreTabState(newId);
                this.isTabEnabled();
                this.syncSubTabToUrl();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            if (String(newId) !== String(this._lastFileId)) {
                this.clearSaveTimer();
                this._lastFileId = newId;
                this.cancelActiveRequest(true);
                this._suppressSave = true;
                this.resetVariables();
                var nextScope = this.getSessionScope(newId);
                if (nextScope) {
                    removeSessionState(nextScope);
                }
                var appliedUrlSub = this.applyUrlSubTabIfPresent();
                this.$nextTick(() => {
                    this._suppressSave = false;
                    if (appliedUrlSub) {
                        this.persistTabStateNow(newId);
                    }
                });
                this.isTabEnabled();
                this.syncSubTabToUrl();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            this.isTabEnabled();
            this.syncSubTabToUrl();
        },
        getBaseFilename() {
            var base =
                Array.isArray(this.selectedFiles) && this.selectedFiles[0] && this.selectedFiles[0].basename
                    ? this.selectedFiles[0].basename
                    : "dataset";
            return String(base).replace(/\.[^/.]+$/, "");
        },
        isGroupingOptionDisabled(item) {
            return !item || item.valid_10p !== 1 || Number(item.unique_count) < 2;
        },
        handlePreProcessChange(nextVals) {
            var list = Array.isArray(nextVals) ? nextVals.slice() : [];
            if (list.length > 1) {
                var latest = list[list.length - 1];
                var latestRule = PREPROCESS_RULES.find(function (r) {
                    return r.value === latest;
                });
                if (latestRule && latestRule.incompatible.length > 0) {
                    list = list.filter(function (v) {
                        return v === latest || latestRule.incompatible.indexOf(v) === -1;
                    });
                }
            }
            this.selectedPreProcess = list;
        },
        formatPartitionSplitTooltip(val) {
            const training = Math.round(val);
            const testing = Math.round(100 - training);
            return (
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.training") +
                ": " +
                training +
                "% - " +
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.testing") +
                ": " +
                testing +
                "%"
            );
        },
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    const tHeader = ["Feature", "Remapped", "Unique values", "Numeric", "Zero variance", "10% Unique", "NA percentage"];
                    const filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];
                    excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), this.getBaseFilename() + "_column_info");
                })
                .catch((err) => {
                    console.error("Failed to export column table:", err);
                    this.$message.error("Unable to export column metadata.");
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) => filterVal.map((j) => (v ? v[j] : "")));
        },
        cancelActiveRequest(silent) {
            this._peekSeq += 1;
            if (this._cancelSource) {
                var source = this._cancelSource;
                this._cancelSource = null;
                try {
                    source.cancel("USER_CANCELED");
                } catch (e) {
                    // Ignore cancellation errors
                }
                this._reqSeq += 1;
                this.loadingPlot = false;
                if (!silent) {
                    this.$message({
                        message: CANCEL_NOTICE,
                        type: "info",
                        duration: 5000,
                        showClose: true,
                    });
                }
            }
        },
        getCacheUserId() {
            return this.$store && this.$store.getters && typeof this.$store.getters.user_id !== "undefined"
                ? this.$store.getters.user_id
                : "";
        },
        hasRenderedPlots() {
            return this.hasUmapPlots;
        },
        getUmapInteractiveData(plotData) {
            if (!this.interactiveData || !plotData) {
                return null;
            }
            if (plotData.key && this.interactiveData[plotData.key]) {
                return this.interactiveData[plotData.key];
            }
            if (plotData.isMain && this.interactiveData.main_plot) {
                return this.interactiveData.main_plot;
            }
            if (plotData.name && this.interactiveData[plotData.name]) {
                return this.interactiveData[plotData.name];
            }
            return null;
        },
        getUmapDefaultColorBy(plotData) {
            if (!plotData) {
                return "";
            }
            if (plotData.testUrl) {
                return "__split__";
            }
            var dataObj = this.getUmapInteractiveData(plotData);
            if (dataObj && Array.isArray(dataObj.split)) {
                for (var i = 0; i < dataObj.split.length; i++) {
                    if (dataObj.split[i] && String(dataObj.split[i]).toLowerCase() === "test") {
                        return "__split__";
                    }
                }
            }
            return plotData.isMain ? "" : (plotData.name || "");
        },
        clearPlots() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.plot_data = createEmptyPlotData();
            this.interactiveData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
            this.activeUmapGroupTab = "tab_umap_grouped_0";
        },
        isTabEnabled() {
            if (this.availableColumns.length >= 1 && this.selectedFileId !== null && this.selectedFileId === this.primaryFileId) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }
            return this.tabEnabled;
        },
        isTabDisabled(tabName) {
            if (!this.plot_data || typeof this.plot_data[tabName] === "undefined" || this.plot_data[tabName] === null || this.plot_data[tabName] === false) {
                return true;
            }
            if (Array.isArray(this.plot_data[tabName])) {
                return this.plot_data[tabName].length === 0;
            }
            return !this.plot_data[tabName];
        },
        redrawImage(forceRefresh) {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(forceRefresh === true);
            }
        },
        handleForceRerender() {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(true);
            }
        },
        downloadRawData() {
            if (!this.plot_data.saveObjectHash) {
                return;
            }
            const downloadFilename = this.getBaseFilename() + "_umap";
            const downloadLink =
                this.$store.getters.user_settings_server_address_plots +
                "/plots/general/download-saved-object?objectHash=" +
                encodeURIComponent(this.plot_data.saveObjectHash) +
                "&downloadFilename=" +
                encodeURIComponent(downloadFilename);
            window.open(downloadLink, "_blank", "noopener,noreferrer");
        },
        downloadSvgKey(key, filename) {
            var rawSvg = this._svgStore && this._svgStore[key];
            if (!rawSvg) {
                return;
            }
            var ok = downloadBase64Svg(rawSvg, filename || this.$options.name + "_" + key);
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const preProcessList = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;

            const colByRemapped = Object.create(null);
            for (var i = 0; i < this.availableColumns.length; i++) {
                var c = this.availableColumns[i];
                if (c && c.remapped) {
                    colByRemapped[c.remapped] = c;
                }
            }

            settingsForm.selectedColumns = Array.isArray(this.settingsForm.selectedColumns)
                ? this.settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];

            settingsForm.excludedColumns = Array.isArray(this.settingsForm.excludedColumns)
                ? this.settingsForm.excludedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.excludedColumns.indexOf(x) === -1);

            settingsForm.groupingVariables = Array.isArray(this.settingsForm.groupingVariables)
                ? this.settingsForm.groupingVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.groupingVariables.length > 0) {
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
            }

            if (settingsForm.selectedPartitionSplit !== 100 && settingsForm.groupingVariables.length === 0) {
                settingsForm.selectedPartitionSplit = 100;
                if (!silent) {
                    this.settingsForm.selectedPartitionSplit = 100;
                }
            }

            // Check NA in grouping variables (preprocessing does not impute grouping labels)
            const hasGroupNA = settingsForm.groupingVariables.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasGroupNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in 'grouping variables'. Please enable 'Remove NA'.",
                        type: "error",
                    });
                }
                return null;
            }

            // Resolve effective columns (including auto-selected columns when selectedColumns is empty)
            var effectiveKeys = settingsForm.selectedColumns;
            if (effectiveKeys.length === 0) {
                var cutoff = Math.max(2, Number(settingsForm.cutOffColumnSize) || 50000);
                var sorted = this.availableColumns.slice().sort(function (a, b) {
                    var ua = Number(a.unique_count) || 0;
                    var ub = Number(b.unique_count) || 0;
                    if (ub !== ua) {
                        return ub - ua;
                    }
                    return (Number(a.position) || 0) - (Number(b.position) || 0);
                });
                effectiveKeys = sorted
                    .slice(0, cutoff)
                    .sort(function (a, b) {
                        return (Number(a.position) || 0) - (Number(b.position) || 0);
                    })
                    .map(function (x) {
                        return x.remapped;
                    })
                    .filter(function (k) {
                        return settingsForm.excludedColumns.indexOf(k) === -1 && settingsForm.groupingVariables.indexOf(k) === -1;
                    });
            }

            const hasFeatureNA = effectiveKeys.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            const allCategorical =
                effectiveKeys.length > 0 &&
                effectiveKeys.every(function (k) {
                    var item = colByRemapped[k];
                    return item && (item.valid_numeric === 0 || Number(item.unique_count) <= 2);
                });

            settingsForm.anyNAValues = hasGroupNA || hasFeatureNA;
            settingsForm.categoricalVariables = allCategorical;
            if (!silent) {
                this.settingsForm.anyNAValues = settingsForm.anyNAValues;
                this.settingsForm.categoricalVariables = settingsForm.categoricalVariables;
            }

            if (hasFeatureNA && settingsForm.removeNA === false && !hasImputationMethod(preProcessList)) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in selected columns. Enable 'Remove NA' or select an imputation method (medianImpute, knnImpute, or bagImpute).",
                        type: "error",
                    });
                }
                return null;
            }

            return {
                selectedFileID: this.primaryFileId,
                settings: settingsForm,
            };
        },
        applyPlotResponse(responseData, cached, cachedAt, cacheKey, isSilentPeek) {
            if (
                !responseData ||
                responseData.success !== true ||
                !responseData.message ||
                typeof responseData.message !== "object"
            ) {
                if (!isSilentPeek) {
                    this.clearPlots();
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return false;
            }

            const respData = responseData.message;
            var rawInteractive = respData.interactiveData;
            var frozenInteractiveMap = null;
            if (isValidScatterPayload(rawInteractive)) {
                frozenInteractiveMap = Object.freeze({
                    main_plot: Object.freeze(Object.assign({}, rawInteractive)),
                });
            } else if (rawInteractive && typeof rawInteractive === "object" && !Array.isArray(rawInteractive)) {
                var iKeys = Object.keys(rawInteractive);
                var mapOut = {};
                var hasAnyInteractive = false;
                for (var ii = 0; ii < iKeys.length; ii++) {
                    var ik = iKeys[ii];
                    if (isValidScatterPayload(rawInteractive[ik])) {
                        mapOut[ik] = Object.freeze(Object.assign({}, rawInteractive[ik]));
                        hasAnyInteractive = true;
                    }
                }
                if (hasAnyInteractive) {
                    frozenInteractiveMap = Object.freeze(mapOut);
                }
            }

            this._blobRegistry.revokeAll();
            this._svgStore = Object.create(null);

            const rawMap = respData.umap_plot;
            const normalizedPlots = [];
            if (rawMap && typeof rawMap === "object") {
                const keys = Array.isArray(rawMap) ? rawMap.map(function (_, idx) { return idx; }) : Object.keys(rawMap);
                for (var kIdx = 0; kIdx < keys.length; kIdx++) {
                    var key = keys[kIdx];
                    var sub = rawMap[key];
                    if (!sub || typeof sub !== "object") {
                        continue;
                    }
                    var trainPng = sub.train && typeof sub.train.png === "string" ? sub.train.png : "";
                    var trainSvg = sub.train && typeof sub.train.svg === "string" ? sub.train.svg : "";
                    var testPng = sub.test && typeof sub.test.png === "string" ? sub.test.png : "";
                    var testSvg = sub.test && typeof sub.test.svg === "string" ? sub.test.svg : "";

                    var trainUrl = isValidPlotPayload(trainPng) ? this._blobRegistry.fromBase64(trainPng, "image/png") : "";
                    var testUrl = isValidPlotPayload(testPng) ? this._blobRegistry.fromBase64(testPng, "image/png") : "";
                    var trainSvgKey = "umap_" + normalizedPlots.length + "_train";
                    var testSvgKey = "umap_" + normalizedPlots.length + "_test";
                    var trainHasSvg = isValidPlotPayload(trainSvg);
                    var testHasSvg = isValidPlotPayload(testSvg);
                    if (trainHasSvg) {
                        this._svgStore[trainSvgKey] = trainSvg;
                    }
                    if (testHasSvg) {
                        this._svgStore[testSvgKey] = testSvg;
                    }
                    if (!trainUrl && !testUrl) {
                        continue;
                    }
                    var label = sub.name ? String(sub.name) : String(key);
                    normalizedPlots.push(
                        Object.freeze({
                            key: String(key),
                            name: label,
                            isMain: key === "main_plot" || label === "Main Plot",
                            text: typeof sub.text === "string" ? sub.text : "",
                            trainUrl: trainUrl,
                            trainHasSvg: trainHasSvg,
                            trainSvgKey: trainSvgKey,
                            testUrl: testUrl,
                            testHasSvg: testHasSvg,
                            testSvgKey: testSvgKey,
                        })
                    );
                }
            }

            if (normalizedPlots.length === 0) {
                if (!isSilentPeek) {
                    this.clearPlots();
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return false;
            }

            const saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                ? respData.saveObjectHash
                : false;

            this.plot_data = Object.freeze({
                umap_plot: Object.freeze(normalizedPlots),
                saveObjectHash: saveHash,
            });
            this.interactiveData = frozenInteractiveMap;
            this.isPlotCached = Boolean(cached);
            this.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
            this._activePlotKey = cacheKey || "";
            this.plotError = "";

            // Keep selected group tab if it still exists
            var currentIdx = parseInt(String(this.activeUmapGroupTab || "").replace("tab_umap_grouped_", ""), 10);
            if (isNaN(currentIdx) || currentIdx < 0 || currentIdx >= normalizedPlots.length) {
                this.activeUmapGroupTab = "tab_umap_grouped_0";
            }
            return true;
        },
        tryRestoreCachedPlot() {
            if (this._isDestroyed || this.loadingPlot || !this.tabEnabled || this.primaryFileId === null) {
                return;
            }
            var queryParams = this.buildQueryParams(true);
            if (!queryParams) {
                return;
            }
            var targetFileId = this.primaryFileId;
            var reqSeqAtStart = this._reqSeq;
            var peekSeq = ++this._peekSeq;
            var cacheKey = buildPlotCacheKey(this.getCacheUserId(), PLOT_CACHE_ENDPOINT, queryParams);
            if (cacheKey && cacheKey === this._activePlotKey && this.hasRenderedPlots()) {
                return;
            }
            getCachedPlotResponse(cacheKey)
                .then((entry) => {
                    if (
                        this._isDestroyed ||
                        this.loadingPlot ||
                        peekSeq !== this._peekSeq ||
                        reqSeqAtStart !== this._reqSeq ||
                        String(this.primaryFileId) !== String(targetFileId)
                    ) {
                        return;
                    }
                    if (entry && entry.data) {
                        this.applyPlotResponse(entry.data, true, entry.cachedAt, cacheKey, true);
                    }
                })
                .catch(() => {
                    // Silent miss — leave empty state untouched
                });
        },
        fetchRemoteAnalysis(forceRefresh) {
            const queryParams = this.buildQueryParams(false);
            if (!queryParams) {
                return;
            }

            const userId = this.getCacheUserId();
            const cacheKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, queryParams);
            const explicitForce = forceRefresh === true;
            const isReclickOnDisplayedCached = Boolean(
                !explicitForce &&
                this.isPlotCached &&
                this.hasRenderedPlots() &&
                cacheKey &&
                cacheKey === this._activePlotKey
            );
            const shouldForceRefresh = explicitForce || isReclickOnDisplayedCached;
            const effectiveParams = shouldForceRefresh
                ? {
                      selectedFileID: queryParams.selectedFileID,
                      settings: Object.assign({}, queryParams.settings, { forceRefresh: true }),
                  }
                : queryParams;

            this.cancelActiveRequest(true);
            const reqSeq = ++this._reqSeq;
            const source = axios.CancelToken.source();
            this._cancelSource = source;

            this.loadingPlot = true;
            this.plotError = "";

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                () => fetchUmapPlot(effectiveParams, { cancelToken: source.token }),
                { forceRefresh: shouldForceRefresh, userId: userId }
            )
                .then((cacheResult) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;

                    var response = cacheResult && cacheResult.response ? cacheResult.response : null;
                    var responseData = response && response.data ? response.data : null;
                    var isCached = Boolean(cacheResult && cacheResult.cached === true);
                    var cachedAt = cacheResult && typeof cacheResult.cachedAt === "number" ? cacheResult.cachedAt : 0;
                    this.applyPlotResponse(responseData, isCached, cachedAt, cacheKey, false);
                    this.loadingPlot = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        if (reqSeq === this._reqSeq) {
                            this._cancelSource = null;
                            this.loadingPlot = false;
                        }
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this.clearPlots();
                    this.plotError = (error && error.message) || this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                    this.loadingPlot = false;
                });
        },
        resetSettings() {
            this.clearSaveTimer();
            this._suppressSave = true;
            this.settingsForm = createDefaultSettings();
            var scope = this.getSessionScope(this._lastFileId !== null ? this._lastFileId : this.selectedFileId);
            if (scope) {
                removeSessionState(scope);
            }
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        resetVariables() {
            this.activeTab = DEFAULT_SUB_TAB;
            this.scatterViewMode = "svg";
            this.plotError = "";
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        },
    },
    watch: {
        activeTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.syncSubTabToUrl();
        },
        activeUmapGroupTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
        },
        settingsForm: {
            handler() {
                this.scheduleSaveTabState();
            },
            deep: true,
        },
        "$route.query.sub"(next, prev) {
            if (!this._isActive || !this.isOnEditingRoute() || !this.isParentTabActive() || next === prev) {
                return;
            }
            if (isValidSubTab(next)) {
                if (this.activeTab !== next) {
                    this.activeTab = next;
                }
            } else if ((typeof next === "undefined" || next === null || next === "") && isValidSubTab(prev)) {
                if (this.activeTab !== DEFAULT_SUB_TAB) {
                    this.activeTab = DEFAULT_SUB_TAB;
                }
            }
        },
        hasGroupingSelected(hasGrp) {
            if (!hasGrp && this.settingsForm.selectedPartitionSplit !== 100) {
                this.settingsForm.selectedPartitionSplit = 100;
            }
        },
        selectedFileId(newId) {
            if (newId === this._lastFileId || (newId !== null && this._lastFileId !== null && String(newId) === String(this._lastFileId))) {
                return;
            }
            if (!this._isActive) {
                if (newId !== null) {
                    this._fileDirty = true;
                }
                return;
            }
            this._fileDirty = false;
            this.handleFileIdTransition(newId);
        },
        primaryFileId() {
            if (this._isActive) {
                var wasEnabled = this.tabEnabled;
                this.isTabEnabled();
                if (!wasEnabled && this.tabEnabled && !this.hasRenderedPlots()) {
                    this.tryRestoreCachedPlot();
                }
            } else {
                this._fileDirty = true;
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.field-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    margin-bottom: 3px;
}

.field-label-text {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
    line-height: 1.3;
}

.field-label-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    .el-button.is-circle {
        margin-left: 0;
        padding: 4px;
    }
}

.switch-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 28px;
}

.tab_intro_text {
    display: block;
    font-size: 13px;
    line-height: 1.5;
    color: #4b5563;
}

.umap-split-meta {
    margin-top: 4px;
    font-size: 12px;
    color: #6b7280;
}

.umap_training,
.umap_testing,
.umap_interactive {
    margin-bottom: 12px;
}

.scatter-mode-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding: 6px 10px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-sizing: border-box;

    /deep/ .el-radio-button__inner {
        font-size: 12px;
        font-weight: 500;
        padding: 6px 11px;
        border-color: #e2e8f0;
        color: #475569;
        background-color: #ffffff;
    }

    /deep/ .el-radio-button__orig-radio:checked + .el-radio-button__inner {
        background-color: #4f46e5;
        border-color: #4f46e5;
        color: #ffffff;
        box-shadow: -1px 0 0 0 #4f46e5;
    }

    /deep/ .el-button--text {
        margin-left: auto;
        padding: 4px 6px;
        font-size: 12px;
        color: #4f46e5;

        &:hover,
        &:focus {
            color: #4338ca;
        }
    }
}

.scatter-cache-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background-color: #eef2ff;
    border: 1px solid #c7d2fe;
    color: #4f46e5;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
}

@media only screen and (max-width: 480px) {
    .scatter-mode-bar {
        padding: 5px 8px;
        gap: 6px;

        /deep/ .el-radio-button__inner {
            padding: 5px 8px;
            font-size: 11.5px;
        }

        /deep/ .el-button--text {
            margin-left: 0;
        }
    }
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
</style>
