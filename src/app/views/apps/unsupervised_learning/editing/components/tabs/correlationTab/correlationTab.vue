<template>
    <div class="editing-correlation-tab">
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
                        <!-- Column Selection Section -->
                        <el-collapse-item title="Column Selection" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.description") }}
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
                                    :option-disabled-fn="isColumnDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <div v-if="naWarningCount > 0 && !hasImputation" class="inline-na-badge" role="status">
                                <i class="el-icon-warning-outline"></i>
                                <span>
                                    {{ naWarningCount }} {{ naWarningCount === 1 ? "column has" : "columns have" }} missing (NA) values with no imputation method selected.
                                    <template v-if="settingsForm.na_action === 'everything' || settingsForm.na_action === 'all.obs'">
                                        Use an imputation method or switch NA action to <code>pairwise.complete.obs</code>.
                                    </template>
                                    <template v-else>
                                        Handled via <code>{{ settingsForm.na_action }}</code>.
                                    </template>
                                </span>
                            </div>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.first_n_columns.title") }}</span>
                                            <el-tooltip placement="top">
                                                <div slot="content">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.first_n_columns.description") }}
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="10000"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.correlation_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.correlation_method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.correlation_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.correlation_method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.correlation_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.correlation_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Preprocessing Section -->
                        <el-collapse-item title="Preprocessing" name="preprocessing">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title") }}</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Apply caret preprocessing (imputation, center/scale, zero-/near-zero-variance, high-correlation filter) before correlation. Incompatible pairs (knnImpute vs center/scale, bagImpute vs medianImpute) are disabled automatically.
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
                        </el-collapse-item>

                        <!-- Correlation and Plot Settings Section -->
                        <el-collapse-item title="Correlation Settings" name="correlationPlotSettings">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.na_action.label')">
                                <el-select
                                    size="small"
                                    v-model="settingsForm.na_action"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.na_action.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingOptions.na_action"
                                        :key="item.id"
                                        :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.na_action.options.', item.id].join(''))"
                                        :value="item.id"
                                    >
                                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.na_action.options." + item.id) }}</span>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-row class="settings-mini-grid">
                                <el-col :span="settingsForm.plot_method !== 'mixed' ? 12 : 24" v-if="settingsForm.confidence.enable === false">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.plot_method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.plot_method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="settingsForm.confidence.enable === false ? 12 : 24" v-if="settingsForm.plot_method !== 'mixed'">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_type.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.plot_type"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_type.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.plot_type"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_type.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_type.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-row v-if="settingsForm.plot_method === 'mixed' && settingsForm.confidence.enable === false" class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.plot_method_mixed.lower_method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.plot_method_mixed.lower_method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.plot_method_mixed.upper_method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.plot_method_mixed.upper_method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.reorder_correlation"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.reorder_correlation"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.text_size')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.text_size.value"
                                            :min="settingOptions.text_size.min"
                                            :max="settingOptions.text_size.max"
                                            :step="settingOptions.text_size.step"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-row v-if="settingsForm.reorder_correlation === 'hclust'" class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.reorder_correlation_hclust.method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.reorder_correlation_hclust.method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.number_of_rectangles')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.reorder_correlation_hclust.number_of_rectangles"
                                            :min="1"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Significance and Confidence Section -->
                        <el-collapse-item title="Significance & CI" name="significanceConfidence">
                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.enable") }}</span>
                                    <el-checkbox v-model="settingsForm.significance.enable"></el-checkbox>
                                </div>
                            </el-form-item>

                            <template v-if="settingsForm.significance.enable === true">
                                <el-row class="settings-mini-grid">
                                    <el-col :span="12">
                                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.level')">
                                            <el-input-number
                                                size="small"
                                                v-model="settingsForm.significance.level.value"
                                                :min="settingOptions.significance.level.min"
                                                :max="settingOptions.significance.level.max"
                                                :step="settingOptions.significance.level.step"
                                            ></el-input-number>
                                        </el-form-item>
                                    </el-col>
                                    <el-col :span="12">
                                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.label')">
                                            <el-select
                                                size="small"
                                                v-model="settingsForm.significance.insignificant_action"
                                                :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.placeholder')"
                                            >
                                                <el-option
                                                    v-for="item in settingOptions.significance.insignificant_action"
                                                    :key="item.id"
                                                    :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.options.', item.id].join(''))"
                                                    :value="item.id"
                                                >
                                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.options." + item.id) }}</span>
                                                </el-option>
                                            </el-select>
                                        </el-form-item>
                                    </el-col>
                                </el-row>

                                <el-form-item>
                                    <div class="switch-row">
                                        <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.adjust_p_value") }}</span>
                                        <el-checkbox v-model="settingsForm.significance.adjust_p_value"></el-checkbox>
                                    </div>
                                </el-form-item>
                            </template>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.enable") }}</span>
                                    <el-checkbox v-model="settingsForm.confidence.enable"></el-checkbox>
                                </div>
                            </el-form-item>

                            <el-row v-if="settingsForm.confidence.enable === true" class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.level')">
                                        <el-input-number
                                            size="small"
                                            v-model="settingsForm.confidence.level.value"
                                            :min="settingOptions.confidence.level.min"
                                            :max="settingOptions.confidence.level.max"
                                            :step="settingOptions.confidence.level.step"
                                        ></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.confidence.ploting_method"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.confidence.ploting_method"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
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
                            <el-button size="small" type="danger" plain round @click="downloadRawData">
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
                    :src="plot_data.correlation_plot_url"
                    title="Correlation Matrix"
                    :caption="plot_data.correlation_plot_url ? ('Method: ' + settingsForm.correlation_method + ' · NA action: ' + settingsForm.na_action + ' · Order: ' + settingsForm.reorder_correlation) : ''"
                    :filename="getBaseFilename() + '_correlation_plot'"
                    :loading="loadingPlot"
                    loading-text="Computing correlation matrix..."
                    :error-message="plotError"
                    :show-svg-download="Boolean(plot_data.correlation_plot_has_svg)"
                    :cached="isPlotCached"
                    :cached-at="plotCachedAt"
                    empty-icon="el-icon-s-operation"
                    empty-title="No correlation matrix generated yet"
                    empty-description="Visualizes pairwise Pearson, Spearman, or Kendall correlation coefficients across numeric features with optional significance testing."
                    empty-hint="Leave Columns empty to automatically evaluate up to First (n) columns using pairwise complete observations."
                    :show-empty-action="true"
                    :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                    @generate="redrawImage"
                    @rerender="handleForceRerender"
                    @cancel="cancelActiveRequest(false)"
                    @download-svg="downloadSvgKey('correlation_plot', getBaseFilename() + '_correlation_plot')"
                />
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchEditingCorrPlotImage } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, sanitizeScalarObject } from "@/utils/viewState";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const CANCEL_NOTICE =
    "Plot request canceled. Note: the R plot server finishes its current background computation before starting the next request.";
const PLOT_CACHE_ENDPOINT = "/plots/editing/correlation/render-plot";
const TAB_STATE_KEY = "correlation";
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

function createDefaultSettings() {
    return {
        selectedColumns: [],
        cutOffColumnSize: 100,
        correlation_method: "pearson",
        preProcessDataset: [],
        na_action: "pairwise.complete.obs",
        // Only if confidence.enable is false
        plot_method: "circle",
        plot_method_mixed: {
            lower_method: "circle",
            upper_method: "circle",
        },
        // Only if plot_method is not mixed
        plot_type: "full",
        reorder_correlation: "original",
        reorder_correlation_hclust: {
            method: "complete",
            number_of_rectangles: 3,
        },
        text_size: {
            value: 0.4,
        },
        significance: {
            enable: false,
            adjust_p_value: false,
            level: {
                value: 0.05,
            },
            insignificant_action: "pch",
        },
        confidence: {
            enable: false,
            ploting_method: "square",
            level: {
                value: 0.95,
            },
        },
    };
}

function createEmptyPlotData() {
    return Object.freeze({
        correlation_plot_url: "",
        correlation_plot_has_svg: false,
        saveObjectHash: false,
    });
}

export default {
    name: "correlationTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
        ColumnSelect,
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
            plotError: "",
            plot_data: createEmptyPlotData(),

            settingOptions: {
                correlation_method: [{ id: "pearson" }, { id: "kendall" }, { id: "spearman" }],
                na_action: [{ id: "everything" }, { id: "all.obs" }, { id: "complete.obs" }, { id: "na.or.complete" }, { id: "pairwise.complete.obs" }],
                plot_method: [{ id: "mixed" }, { id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                plot_method_mixed: {
                    lower_method: [{ id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                    upper_method: [{ id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                },
                plot_type: [{ id: "full" }, { id: "lower" }, { id: "upper" }],
                reorder_correlation: [{ id: "original" }, { id: "AOE" }, { id: "FPC" }, { id: "hclust" }, { id: "alphabet" }],
                reorder_correlation_hclust: {
                    method: [
                        { id: "complete" },
                        { id: "ward" },
                        { id: "ward.D" },
                        { id: "ward.D2" },
                        { id: "single" },
                        { id: "average" },
                        { id: "mcquitty" },
                        { id: "median" },
                        { id: "centroid" },
                    ],
                    number_of_rectangles: 3,
                },
                text_size: {
                    min: 0.2,
                    max: 3,
                    step: 0.2,
                },
                significance: {
                    level: {
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                    insignificant_action: [{ id: "pch" }, { id: "p-value" }, { id: "blank" }, { id: "n" }],
                },
                confidence: {
                    ploting_method: [{ id: "square" }, { id: "circle" }, { id: "rect" }],
                    level: {
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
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
        hasImputation() {
            var list = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : [];
            return list.some(function (m) {
                return IMPUTATION_METHODS.indexOf(m) !== -1;
            });
        },
        effectiveColumns() {
            if (Array.isArray(this.settingsForm.selectedColumns) && this.settingsForm.selectedColumns.length > 0) {
                return this.settingsForm.selectedColumns;
            }
            var cutoff = Math.max(2, Number(this.settingsForm.cutOffColumnSize) || 100);
            var sorted = this.availableColumns.slice().sort(function (a, b) {
                var ua = Number(a.unique_count) || 0;
                var ub = Number(b.unique_count) || 0;
                if (ub !== ua) {
                    return ub - ua;
                }
                return (Number(a.position) || 0) - (Number(b.position) || 0);
            });
            return sorted
                .slice(0, cutoff)
                .sort(function (a, b) {
                    return (Number(a.position) || 0) - (Number(b.position) || 0);
                })
                .filter(function (c) {
                    return c && c.valid_numeric === 1;
                });
        },
        naWarningCount() {
            var cols = this.effectiveColumns;
            var count = 0;
            for (var i = 0; i < cols.length; i++) {
                if (cols[i] && Number(cols[i].na_percentage) > 0) {
                    count += 1;
                }
            }
            return count;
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
            var form = this.settingsForm || createDefaultSettings();
            var textSizeVal = form.text_size && isFinite(Number(form.text_size.value)) ? Number(form.text_size.value) : 0.4;
            var sigLevelVal =
                form.significance && form.significance.level && isFinite(Number(form.significance.level.value))
                    ? Number(form.significance.level.value)
                    : 0.05;
            var confLevelVal =
                form.confidence && form.confidence.level && isFinite(Number(form.confidence.level.value))
                    ? Number(form.confidence.level.value)
                    : 0.95;
            return {
                settings: sanitizeScalarObject(form, 80),
                plot_method_mixed: sanitizeScalarObject(form.plot_method_mixed, 10),
                reorder_correlation_hclust: sanitizeScalarObject(form.reorder_correlation_hclust, 10),
                text_size_value: textSizeVal,
                significance: {
                    enable: Boolean(form.significance && form.significance.enable),
                    adjust_p_value: Boolean(form.significance && form.significance.adjust_p_value),
                    insignificant_action:
                        form.significance && typeof form.significance.insignificant_action === "string"
                            ? form.significance.insignificant_action
                            : "pch",
                    level_value: sigLevelVal,
                },
                confidence: {
                    enable: Boolean(form.confidence && form.confidence.enable),
                    ploting_method:
                        form.confidence && typeof form.confidence.ploting_method === "string"
                            ? form.confidence.ploting_method
                            : "square",
                    level_value: confLevelVal,
                },
                selectedColumnKeys: extractColumnKeys(form.selectedColumns, 80),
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
                var scalarKeys = ["cutOffColumnSize", "correlation_method", "na_action", "plot_method", "plot_type", "reorder_correlation"];
                for (var i = 0; i < scalarKeys.length; i++) {
                    var k = scalarKeys[i];
                    var sv = saved.settings[k];
                    if (typeof sv !== "undefined" && sv !== null && typeof sv === typeof defaults[k]) {
                        if (typeof sv === "number" && !isFinite(sv)) {
                            continue;
                        }
                        nextSettings[k] = sv;
                    }
                }
            }
            if (saved.plot_method_mixed && typeof saved.plot_method_mixed === "object") {
                if (typeof saved.plot_method_mixed.lower_method === "string") {
                    nextSettings.plot_method_mixed.lower_method = saved.plot_method_mixed.lower_method;
                }
                if (typeof saved.plot_method_mixed.upper_method === "string") {
                    nextSettings.plot_method_mixed.upper_method = saved.plot_method_mixed.upper_method;
                }
            }
            if (saved.reorder_correlation_hclust && typeof saved.reorder_correlation_hclust === "object") {
                if (typeof saved.reorder_correlation_hclust.method === "string") {
                    nextSettings.reorder_correlation_hclust.method = saved.reorder_correlation_hclust.method;
                }
                if (typeof saved.reorder_correlation_hclust.number_of_rectangles === "number" && isFinite(saved.reorder_correlation_hclust.number_of_rectangles)) {
                    nextSettings.reorder_correlation_hclust.number_of_rectangles = saved.reorder_correlation_hclust.number_of_rectangles;
                }
            }
            if (typeof saved.text_size_value === "number" && isFinite(saved.text_size_value)) {
                nextSettings.text_size.value = saved.text_size_value;
            }
            if (saved.significance && typeof saved.significance === "object") {
                if (typeof saved.significance.enable === "boolean") {
                    nextSettings.significance.enable = saved.significance.enable;
                }
                if (typeof saved.significance.adjust_p_value === "boolean") {
                    nextSettings.significance.adjust_p_value = saved.significance.adjust_p_value;
                }
                if (typeof saved.significance.insignificant_action === "string") {
                    nextSettings.significance.insignificant_action = saved.significance.insignificant_action;
                }
                if (typeof saved.significance.level_value === "number" && isFinite(saved.significance.level_value)) {
                    nextSettings.significance.level.value = saved.significance.level_value;
                }
            }
            if (saved.confidence && typeof saved.confidence === "object") {
                if (typeof saved.confidence.enable === "boolean") {
                    nextSettings.confidence.enable = saved.confidence.enable;
                }
                if (typeof saved.confidence.ploting_method === "string") {
                    nextSettings.confidence.ploting_method = saved.confidence.ploting_method;
                }
                if (typeof saved.confidence.level_value === "number" && isFinite(saved.confidence.level_value)) {
                    nextSettings.confidence.level.value = saved.confidence.level_value;
                }
            }
            if (Array.isArray(saved.selectedColumnKeys)) {
                nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
            }

            this._suppressSave = true;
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
        isColumnDisabled(item) {
            return !item || item.valid_zv !== 1;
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
            return Boolean(this.plot_data && this.plot_data.correlation_plot_url);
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
            const downloadFilename = this.getBaseFilename() + "_correlation";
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
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const selectedCols = Array.isArray(this.settingsForm.selectedColumns)
                ? this.settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];

            if (selectedCols.length === 1) {
                if (!silent) {
                    this.$message({
                        message: "Please select at least two numeric columns for correlation analysis.",
                        type: "error",
                    });
                }
                return null;
            }

            const preProcessList = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            if (this.naWarningCount > 0 && !this.hasImputation && this.settingsForm.na_action === "all.obs") {
                if (!silent) {
                    this.$message({
                        message: "Missing (NA) values detected in selected columns. Add an imputation method (medianImpute/knnImpute/bagImpute) or change NA action from 'all.obs'.",
                        type: "error",
                    });
                }
                return null;
            }

            // Strip UI slider metadata (min/max/step) while preserving .value structure expected by R correlation/api/index.R
            const settingsPayload = {
                selectedColumns: selectedCols,
                cutOffColumnSize: this.settingsForm.cutOffColumnSize,
                correlation_method: this.settingsForm.correlation_method,
                preProcessDataset: preProcessList,
                na_action: this.settingsForm.na_action,
                plot_method: this.settingsForm.plot_method,
                plot_method_mixed: {
                    lower_method: this.settingsForm.plot_method_mixed.lower_method,
                    upper_method: this.settingsForm.plot_method_mixed.upper_method,
                },
                plot_type: this.settingsForm.plot_type,
                reorder_correlation: this.settingsForm.reorder_correlation,
                reorder_correlation_hclust: {
                    method: this.settingsForm.reorder_correlation_hclust.method,
                    number_of_rectangles: this.settingsForm.reorder_correlation_hclust.number_of_rectangles,
                },
                text_size: {
                    value: Number(this.settingsForm.text_size.value),
                },
                significance: {
                    enable: Boolean(this.settingsForm.significance.enable),
                    adjust_p_value: Boolean(this.settingsForm.significance.adjust_p_value),
                    level: {
                        value: Number(this.settingsForm.significance.level.value),
                    },
                    insignificant_action: this.settingsForm.significance.insignificant_action,
                },
                confidence: {
                    enable: Boolean(this.settingsForm.confidence.enable),
                    ploting_method: this.settingsForm.confidence.ploting_method,
                    level: {
                        value: Number(this.settingsForm.confidence.level.value),
                    },
                },
            };

            return { selectedFileID: this.primaryFileId, settings: settingsPayload };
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
            const rawPng = respData.correlation_plot_png;
            const rawSvg = respData.correlation_plot;
            const hasPng = isValidPlotPayload(rawPng) && typeof rawPng === "string" && rawPng.length >= 15;
            if (isSilentPeek && !hasPng) {
                return false;
            }

            this._blobRegistry.revokeAll();
            this._svgStore = Object.create(null);

            const pngUrl = hasPng ? this._blobRegistry.fromBase64(rawPng, "image/png") : "";
            const hasSvg = isValidPlotPayload(rawSvg) && typeof rawSvg === "string" && rawSvg.length >= 15;
            if (hasSvg) {
                this._svgStore.correlation_plot = rawSvg;
            }
            const saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                ? respData.saveObjectHash
                : false;

            this.plot_data = Object.freeze({
                correlation_plot_url: pngUrl,
                correlation_plot_has_svg: hasSvg,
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
                () => fetchEditingCorrPlotImage(effectiveParams, { cancelToken: source.token }),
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

.inline-na-badge {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin: 4px 0 8px;
    padding: 6px 8px;
    border-radius: 4px;
    background-color: #fdf6ec;
    border: 1px solid #f5dab1;
    color: #b88230;
    font-size: 11.5px;
    line-height: 1.4;

    i {
        margin-top: 2px;
        flex-shrink: 0;
        font-size: 13px;
    }

    code {
        font-family: monospace;
        font-size: 11px;
        background: rgba(184, 130, 48, 0.12);
        padding: 0 3px;
        border-radius: 2px;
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
