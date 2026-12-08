<template>
    <div class="editing-clustering-tab">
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
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.description") }}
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
                                    :option-disabled-fn="isAnnotationColumnDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rows.title") }}</span>
                                </div>
                                <column-select
                                    v-model="settingsForm.selectedRows"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isRowColumnDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rows.placeholder')"
                                />
                            </el-form-item>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_columns.title") }}</span>
                                            <el-tooltip placement="top">
                                                <div slot="content">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_columns.description") }}
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="1" :min="1" :max="15"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_rows.title") }}</span>
                                            <el-tooltip placement="top">
                                                <div slot="content">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_rows.description") }}
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.cutOffRowSize" :step="10" :min="2" :max="10000"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Preprocessing -->
                        <el-collapse-item title="Preprocessing" name="preprocessingOptions">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title") }}</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Apply caret preprocessing (imputation, center/scale, zero-/near-zero-variance, high-correlation filter) to numeric rows before clustering. Incompatible pairs (knnImpute vs center/scale, bagImpute vs medianImpute) are disabled automatically.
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
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.remove_na.title") }}
                                        <el-tooltip placement="top">
                                            <div slot="content">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.remove_na.description") }}</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>
                        </el-collapse-item>

                        <!-- Clustering Settings -->
                        <el-collapse-item title="Clustering Settings" name="clusteringSettings">
                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.label')">
                                        <el-select size="small" v-model="settingsForm.scale" placeholder="Select">
                                            <el-option
                                                v-for="item in settingOptions.scale"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustDistance"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustDistance"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustLinkage"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustLinkage"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustOrdering"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustOrdering"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Display & Layout -->
                        <el-collapse-item title="Display & Layout" name="displayOptions">
                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        Grouped display
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                Aggregate numeric values by group mean on the heatmap (scales by row when enabled).
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisGrouped"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item label="Grouped column" v-if="settingsForm.datasetAnalysisGrouped">
                                <column-select
                                    v-model="settingsForm.datasetAnalysisGroupedColumn"
                                    :columns="availableColumns"
                                    :multiple="false"
                                    :emit-object="true"
                                    :collapse-tags="false"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <!-- ["numbers", "legend", "colnames", "rownames"] -->
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.display.label')">
                                <el-checkbox-group class="checkbox_group" v-model="settingsForm.displayOptions" size="small">
                                    <el-checkbox v-for="item in settingOptions.displayOptions" :key="item.id" :label="item.id">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.display.options." + item.id) }}
                                    </el-checkbox>
                                </el-checkbox-group>
                            </el-form-item>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.plot_width')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.plotWidth"
                                            :min="settingOptions.plotWidth.min"
                                            :max="settingOptions.plotWidth.max"
                                            :step="settingOptions.plotWidth.step"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.plot_ratio')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.plotRatio"
                                            :min="settingOptions.plotRatio.min"
                                            :max="settingOptions.plotRatio.max"
                                            :step="settingOptions.plotRatio.step"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.font_size')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.fontSizeGeneral"
                                            :min="settingOptions.fontSizeGeneral.min"
                                            :max="settingOptions.fontSizeGeneral.max"
                                            :step="settingOptions.fontSizeGeneral.step"
                                            @change="markManualFontSizes"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('numbers') !== -1">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.numbers_size')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.fontSizeNumbers"
                                            :min="settingOptions.fontSizeNumbers.min"
                                            :max="settingOptions.fontSizeNumbers.max"
                                            :step="settingOptions.fontSizeNumbers.step"
                                            @change="markManualFontSizes"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('colnames') !== -1">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.colnames_size')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.fontSizeCol"
                                            :min="settingOptions.fontSizeCol.min"
                                            :max="settingOptions.fontSizeCol.max"
                                            :step="settingOptions.fontSizeCol.step"
                                            @change="markManualFontSizes"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('rownames') !== -1">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rownames_size')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.fontSizeRow"
                                            :min="settingOptions.fontSizeRow.min"
                                            :max="settingOptions.fontSizeRow.max"
                                            :step="settingOptions.fontSizeRow.step"
                                            @change="markManualFontSizes"
                                        ></el-input-number>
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

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19">
                <plot-viewer
                    :src="plot_data.clustering_plot_url"
                    title="Hierarchical Clustering Heatmap"
                    :caption="plot_data.clustering_plot_url ? ('Distance: ' + settingsForm.clustDistance + ' · Linkage: ' + settingsForm.clustLinkage + ' · Scale: ' + settingsForm.scale) : ''"
                    :filename="getBaseFilename() + '_clustering_heatmap'"
                    :loading="loadingPlot"
                    loading-text="Computing hierarchical clustering heatmap..."
                    :error-message="plotError"
                    :show-svg-download="Boolean(plot_data.clustering_plot_has_svg)"
                    :cached="isPlotCached"
                    :cached-at="plotCachedAt"
                    empty-icon="el-icon-share"
                    empty-title="No clustering heatmap generated yet"
                    empty-description="Groups samples and numeric features into dendrograms using pheatmap with categorical column annotations."
                    empty-hint="Click Plot image to auto-select low-NA categorical annotations and numeric rows, or pick exact columns on the left."
                    :show-empty-action="true"
                    :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                    @generate="redrawImage"
                    @rerender="handleForceRerender"
                    @cancel="cancelActiveRequest(false)"
                    @download-svg="downloadSvgKey('clustering_plot', getBaseFilename() + '_clustering_heatmap')"
                />
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchEditingClusteringPlotImage } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, sanitizeScalarObject } from "@/utils/viewState";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const CANCEL_NOTICE =
    "Plot request canceled. Note: the R plot server finishes its current background computation before starting the next request.";
const PLOT_CACHE_ENDPOINT = "/plots/editing/heatmap/render-plot";
const TAB_STATE_KEY = "clustering";
const IMPUTATION_METHODS = ["medianImpute", "knnImpute", "bagImpute"];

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

function extractSingleColumnKey(val) {
    if (val && typeof val === "object" && typeof val.remapped === "string" && val.remapped) {
        return val.remapped;
    }
    if (typeof val === "string" && val) {
        return val;
    }
    return null;
}

function resolveSingleColumnByKey(key, availableColumns) {
    if (typeof key !== "string" || !key || !Array.isArray(availableColumns) || availableColumns.length === 0) {
        return null;
    }
    for (var i = 0; i < availableColumns.length; i++) {
        if (availableColumns[i] && availableColumns[i].remapped === key) {
            return availableColumns[i];
        }
    }
    return null;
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

function roundToHalf(value) {
    return Math.round(value * 2) / 2;
}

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
        selectedRows: [],

        cutOffColumnSize: 5,
        cutOffRowSize: 25,

        removeNA: true,
        preProcessDataset: [],
        scale: "column",
        datasetAnalysisGrouped: false,
        datasetAnalysisGroupedColumn: null,

        displayOptions: ["legend", "colnames", "rownames"],

        plotWidth: 20,
        plotRatio: 0.8,

        clustDistance: "correlation",
        clustLinkage: "ward.D2",
        clustOrdering: 1,

        fontSizeGeneral: 10,
        fontSizeRow: 9,
        fontSizeCol: 9,
        fontSizeNumbers: 7,
    };
}

function createEmptyPlotData() {
    return Object.freeze({
        clustering_plot_url: "",
        clustering_plot_has_svg: false,
        saveObjectHash: false,
    });
}

export default {
    name: "clusteringTab",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    components: {
        PlotViewer,
        ColumnSelect,
    },
    data() {
        return {
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            plotError: "",
            plot_data: createEmptyPlotData(),

            settingOptions: {
                scale: [{ id: "row" }, { id: "column" }, { id: "none" }],
                displayOptions: [{ id: "numbers" }, { id: "legend" }, { id: "colnames" }, { id: "rownames" }],

                plotWidth: {
                    min: 5,
                    max: 50,
                    step: 1,
                },
                plotRatio: {
                    min: 0.1,
                    max: 3,
                    step: 0.05,
                },
                clustDistance: [{ id: "correlation" }, { id: "euclidean" }, { id: "maximum" }, { id: "manhattan" }, { id: "canberra" }, { id: "binary" }, { id: "minkowski" }],
                clustLinkage: [
                    { id: "single" },
                    { id: "complete" },
                    { id: "average" },
                    { id: "mcquitty" },
                    { id: "median" },
                    { id: "centroid" },
                    { id: "ward.D2" },
                    { id: "ward.D" },
                ],
                // Canonical 1-based tree ordering options matching heatmap.R header contract & i18n keys 1..6:
                // 1: Tightest cluster first, 2: Higher median first, 3: Higher mean first,
                // 4: Lower median first, 5: Original, 6: Reverse original
                clustOrdering: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],

                fontSizeGeneral: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeRow: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeCol: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeNumbers: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
            },
            settingsForm: createDefaultSettings(),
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
        this._fontSizesManual = false;
        if (this.selectedFileId !== null) {
            this.restoreTabState(this.selectedFileId);
        }
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isActive = true;
        this._skipNextActivate = true;
        this.isTabEnabled();
        if (this.tabEnabled) {
            this.tryRestoreCachedPlot();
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
        clearSaveTimer() {
            if (this._saveTimer) {
                clearTimeout(this._saveTimer);
                this._saveTimer = null;
            }
            this._pendingSaveFileId = null;
        },
        buildSessionSnapshot() {
            return {
                settings: sanitizeScalarObject(this.settingsForm, 80),
                selectedColumnKeys: extractColumnKeys(this.settingsForm.selectedColumns, 80),
                selectedRowKeys: extractColumnKeys(this.settingsForm.selectedRows, 80),
                groupedColumnKey: extractSingleColumnKey(this.settingsForm.datasetAnalysisGroupedColumn),
                fontSizesManual: Boolean(this._fontSizesManual),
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
        restoreTabState(fileId) {
            var scope = this.getSessionScope(fileId);
            var saved = scope ? readSessionState(scope, null) : null;
            if (!saved || typeof saved !== "object") {
                return;
            }
            var defaults = createDefaultSettings();
            var nextSettings = createDefaultSettings();

            if (saved.settings && typeof saved.settings === "object") {
                var keys = Object.keys(defaults);
                for (var i = 0; i < keys.length; i++) {
                    var k = keys[i];
                    if (k === "selectedColumns" || k === "selectedRows" || k === "datasetAnalysisGroupedColumn" || k === "preProcessDataset") {
                        continue;
                    }
                    var sv = saved.settings[k];
                    if (typeof sv === "undefined" || sv === null) {
                        continue;
                    }
                    if (Array.isArray(defaults[k])) {
                        if (Array.isArray(sv)) {
                            nextSettings[k] = sv.slice();
                        }
                    } else if (typeof sv === typeof defaults[k]) {
                        if (typeof sv === "number" && !isFinite(sv)) {
                            continue;
                        }
                        nextSettings[k] = sv;
                    }
                }
            }
            if (Array.isArray(saved.selectedColumnKeys)) {
                nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
            }
            if (Array.isArray(saved.selectedRowKeys)) {
                nextSettings.selectedRows = resolveColumnsByKeys(saved.selectedRowKeys, this.availableColumns);
            }
            if (typeof saved.groupedColumnKey === "string") {
                nextSettings.datasetAnalysisGroupedColumn = resolveSingleColumnByKey(saved.groupedColumnKey, this.availableColumns);
            }

            this._suppressSave = true;
            this._fontSizesManual = Boolean(saved.fontSizesManual);
            this.settingsForm = nextSettings;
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
                this.$nextTick(() => {
                    this._suppressSave = false;
                });
                this.isTabEnabled();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            this.isTabEnabled();
        },
        getBaseFilename() {
            var base =
                Array.isArray(this.selectedFiles) && this.selectedFiles[0] && this.selectedFiles[0].basename
                    ? this.selectedFiles[0].basename
                    : "dataset";
            return String(base).replace(/\.[^/.]+$/, "");
        },
        isAnnotationColumnDisabled(item) {
            return !item || item.valid_10p !== 1;
        },
        isRowColumnDisabled(item) {
            return !item || item.valid_numeric !== 1;
        },
        markManualFontSizes() {
            this._fontSizesManual = true;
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
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    const tHeader = [
                        "Feature",
                        "Remapped",
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.unique_count.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_numeric.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_zv.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_10p.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.na_percentage.title"),
                    ];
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
            return Boolean(this.plot_data && this.plot_data.clustering_plot_url);
        },
        clearPlots() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.plot_data = createEmptyPlotData();
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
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
            const downloadFilename = this.getBaseFilename() + "_clustering";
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
        isTabEnabled() {
            if (this.availableColumns.length >= 1 && this.selectedFileId !== null && this.selectedFileId === this.primaryFileId) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }
            return this.tabEnabled;
        },
        calculateDynamicFontSizes(selectedColumns, selectedRows) {
            const columnCount = selectedColumns.length || 1;
            const rowCount = selectedRows.length || 1;

            // Dynamically set font sizes based on column and row count, rounded to nearest 0.5 step
            const fontSizeGeneral = roundToHalf(Math.max(6, Math.min(12, 16 - Math.log(columnCount) * 1.2)));
            const fontSizeRow = roundToHalf(Math.max(6, Math.min(12, 14 - Math.sqrt(rowCount) * 0.5)));
            const fontSizeCol = roundToHalf(Math.max(6, Math.min(12, 14 - Math.sqrt(columnCount) * 0.5)));
            const fontSizeNumbers = roundToHalf(Math.max(5, Math.min(10, 10 - Math.sqrt(columnCount + rowCount) * 0.15)));

            return {
                fontSizeGeneral,
                fontSizeRow,
                fontSizeCol,
                fontSizeNumbers,
            };
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const preProcessList = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            const sortedCols = this.availableColumns.slice().sort(function (a, b) {
                return (Number(a.na_percentage) || 0) - (Number(b.na_percentage) || 0);
            });

            const colByRemapped = Object.create(null);
            for (var i = 0; i < sortedCols.length; i++) {
                if (sortedCols[i] && sortedCols[i].remapped) {
                    colByRemapped[sortedCols[i].remapped] = sortedCols[i];
                }
            }

            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;

            // Resolve annotation columns (auto-select lowest-NA categorical columns if none picked)
            if (!Array.isArray(settingsForm.selectedColumns) || settingsForm.selectedColumns.length < 1) {
                settingsForm.selectedColumns = sortedCols
                    .filter((x) => x.valid_10p === 1)
                    .map((x) => x.remapped)
                    .slice(0, settingsForm.cutOffColumnSize);
            } else {
                settingsForm.selectedColumns = settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);
            }

            if (
                settingsForm.datasetAnalysisGrouped === true &&
                settingsForm.datasetAnalysisGroupedColumn &&
                settingsForm.datasetAnalysisGroupedColumn.remapped
            ) {
                settingsForm.datasetAnalysisGroupedColumn = settingsForm.datasetAnalysisGroupedColumn.remapped;
                if (settingsForm.selectedColumns.indexOf(settingsForm.datasetAnalysisGroupedColumn) === -1) {
                    settingsForm.selectedColumns.push(settingsForm.datasetAnalysisGroupedColumn);
                }
                settingsForm.scale = "row";
            } else if (settingsForm.datasetAnalysisGrouped === false) {
                settingsForm.datasetAnalysisGroupedColumn = null;
            }

            // Resolve numeric row features (auto-select lowest-NA numeric columns if none picked)
            if (!Array.isArray(settingsForm.selectedRows) || settingsForm.selectedRows.length < 1) {
                settingsForm.selectedRows = sortedCols
                    .filter((x) => x.valid_numeric === 1)
                    .map((x) => x.remapped)
                    .slice(0, settingsForm.cutOffRowSize);
            } else {
                settingsForm.selectedRows = settingsForm.selectedRows.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);
            }

            settingsForm.selectedRows = settingsForm.selectedRows.filter((x) => settingsForm.selectedColumns.indexOf(x) === -1);

            if (settingsForm.selectedColumns.length < 1) {
                if (!silent) {
                    this.$message({
                        message: "Cannot generate plot with current selection of columns. Not enough columns were found that have valid categorical values or no columns are selected.",
                        type: "error",
                    });
                }
                return null;
            }
            if (settingsForm.selectedRows.length < 1) {
                if (!silent) {
                    this.$message({
                        message: "Cannot generate plot with current selection of rows. Not enough rows were found that have valid numerical values or no row/columns were selected.",
                        type: "error",
                    });
                }
                return null;
            }

            // Verify NA handling for both annotation columns and numeric rows (including auto-selected)
            const hasAnnNA = settingsForm.selectedColumns.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasAnnNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in annotation columns. Please enable 'Remove NA'.",
                        type: "error",
                    });
                }
                return null;
            }

            const hasRowNA = settingsForm.selectedRows.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasRowNA && settingsForm.removeNA === false && !hasImputationMethod(preProcessList)) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in selected rows. Enable 'Remove NA' or select an imputation method (medianImpute, knnImpute, or bagImpute).",
                        type: "error",
                    });
                }
                return null;
            }

            // Recompute rounded dynamic font sizes until user manually overrides them
            if (!this._fontSizesManual) {
                const dyn = this.calculateDynamicFontSizes(settingsForm.selectedColumns, settingsForm.selectedRows);
                settingsForm.fontSizeGeneral = dyn.fontSizeGeneral;
                settingsForm.fontSizeRow = dyn.fontSizeRow;
                settingsForm.fontSizeCol = dyn.fontSizeCol;
                settingsForm.fontSizeNumbers = dyn.fontSizeNumbers;

                if (!silent) {
                    this.settingsForm.fontSizeGeneral = dyn.fontSizeGeneral;
                    this.settingsForm.fontSizeRow = dyn.fontSizeRow;
                    this.settingsForm.fontSizeCol = dyn.fontSizeCol;
                    this.settingsForm.fontSizeNumbers = dyn.fontSizeNumbers;
                }
            }

            return { selectedFileID: this.primaryFileId, settings: settingsForm };
        },
        applyPlotResponse(responseData, cached, cachedAt, signature, isSilentPeek) {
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
            const rawPng = respData.clustering_plot_png;
            const rawSvg = respData.clustering_plot;
            const hasPng = isValidPlotPayload(rawPng) && typeof rawPng === "string" && rawPng.length >= 15;
            if (isSilentPeek && !hasPng) {
                return false;
            }

            this._blobRegistry.revokeAll();
            this._svgStore = Object.create(null);

            const pngUrl = hasPng ? this._blobRegistry.fromBase64(rawPng, "image/png") : "";
            const hasSvg = isValidPlotPayload(rawSvg) && typeof rawSvg === "string" && rawSvg.length >= 15;
            if (hasSvg) {
                this._svgStore.clustering_plot = rawSvg;
            }
            const saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                ? respData.saveObjectHash
                : false;

            this.plot_data = Object.freeze({
                clustering_plot_url: pngUrl,
                clustering_plot_has_svg: hasSvg,
                saveObjectHash: saveHash,
            });
            this.isPlotCached = Boolean(cached);
            this.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
            this._activePlotKey = signature || "";

            if (!pngUrl) {
                this.isPlotCached = false;
                this.plotCachedAt = 0;
                this._activePlotKey = "";
                if (!isSilentPeek) {
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return false;
            }

            this.plotError = "";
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
                () => fetchEditingClusteringPlotImage(effectiveParams, { cancelToken: source.token }),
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
            this._fontSizesManual = false;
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
            this._fontSizesManual = false;
            this.plotError = "";
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        },
    },
    watch: {
        settingsForm: {
            handler() {
                this.scheduleSaveTabState();
            },
            deep: true,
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

.editing-clustering-tab {
    /deep/ .checkbox_group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        width: 100%;

        .el-checkbox {
            margin-right: 0;
            margin-left: 0;
            flex: 1 1 45%;
            min-width: 110px;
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
