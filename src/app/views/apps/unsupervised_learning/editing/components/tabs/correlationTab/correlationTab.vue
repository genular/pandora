<template>
    <div class="editing-correlation-tab" v-loading.fullscreen.lock="loadingPlot" :element-loading-text="$t('globals.page_loading')">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.alert.function_disabled.title')"
                    description="Tab is currently disabled. Please try to refresh or choose another file from Workspace."
                    type="warning"
                    style="margin-top: 20px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <el-row v-else :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" class="pandora-settings-form">

                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <!-- Column Selection Section -->
                        <el-collapse-item title="Column Selection" name="columnSelection">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.title')">

                                <el-button size="medium" class="filter-item" type="success" style="padding: 0" v-waves icon="el-icon-download" @click="downloadTable" round></el-button>
                                <el-tooltip placement="top" style="padding-left: 5px">
                                    <div slot="content">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.description") }}</div>
                                    <i class="el-icon-question"></i>
                                </el-tooltip>
                                <br />

                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.selectedColumns"
                                    multiple
                                    filterable
                                    remote
                                    default-first-option
                                    reserve-keyword
                                    value-key="remapped"
                                    clearable
                                    collapse-tags
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.columns.placeholder')"
                                    :remote-method="
                                        (userInput) => {
                                            querySearch(userInput);
                                        }
                                    "
                                >
                                    <el-option v-for="item in selectedFileDetailsDisplay" :key="item.remapped" :label="item.original" :value="item" :disabled="item.valid_zv !== 1">
                                        <el-row>
                                            <el-col :span="16" style="float: left; text-overflow: ellipsis; overflow: hidden;  white-space: nowrap" :title="item.original">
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

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.first_n_columns.title')">
                                <el-tooltip placement="top" style="padding-left: 5px">
                                    <div slot="content">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.first_n_columns.description") }}
                                    </div>
                                    <i class="el-icon-question"></i>
                                </el-tooltip>
                                <br />

                                <el-input-number style="float: left;width: 100%;" v-model="settingsForm.cutOffColumnSize" 
                                :step="10" 
                                :min="2" 
                                :max="10000"></el-input-number>
                            </el-form-item>

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.correlation_method.label')">
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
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
                        </el-collapse-item>
                        <!-- Preprocessing Section -->
                        <el-collapse-item title="Preprocessing" name="preprocessing">

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title')">
                                <el-tooltip placement="top">
                                    <div slot="content">
                                        Should we apply preprocessing ("medianImpute", "center", "scale") and remove zero-variance, near-zero-variance and highly correlated features
                                        before any calculation?
                                    </div>
                                    <i class="el-icon-question"></i>
                                </el-tooltip>
                                <el-select
                                    style="float: left; width: 100%"
                                    v-model="selectedPreProcess"
                                    clearable
                                    collapse-tags
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.placeholder')"
                                    multiple
                                >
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
                        </el-collapse-item>
                        <!-- Correlation and Plot Settings Section -->
                        <el-collapse-item title="Correlation Settings" name="correlationPlotSettings">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.na_action.label')">
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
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

                            <el-form-item
                                v-if="settingsForm.confidence.enable === false"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method.label')"
                            >
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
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

                            <el-form-item
                                v-if="settingsForm.plot_method === 'mixed' && settingsForm.confidence.enable === false"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.label')"
                            >
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.plot_method_mixed.lower_method"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingOptions.plot_method_mixed.lower_method"
                                        :key="item.id"
                                        :label="
                                            $t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options.', item.id].join(''))
                                        "
                                        :value="item.id"
                                    >
                                        <span>
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options." + item.id) }}
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.plot_method === 'mixed' && settingsForm.confidence.enable === false"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.label')"
                            >
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.plot_method_mixed.upper_method"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingOptions.plot_method_mixed.upper_method"
                                        :key="item.id"
                                        :label="
                                            $t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options.', item.id].join(''))
                                        "
                                        :value="item.id"
                                    >
                                        <span>
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options." + item.id) }}
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.plot_method !== 'mixed'"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.plot_type.label')"
                            >
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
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

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation.label')">
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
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
                            <el-form-item
                                v-if="settingsForm.reorder_correlation === 'hclust'"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')"
                            >
                                <br />
                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.reorder_correlation_hclust.method"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')"
                                >
                                    <el-option
                                        v-for="item in settingOptions.reorder_correlation_hclust.method"
                                        :key="item.id"
                                        :label="
                                            $t(
                                                ['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options.', item.id].join(
                                                    ''
                                                )
                                            )
                                        "
                                        :value="item.id"
                                    >
                                        <span>
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options." + item.id) }}
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>
                            <el-form-item
                                v-if="settingsForm.reorder_correlation === 'hclust'"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.reorder_correlation_hclust.number_of_rectangles')"
                            >
                                <el-input-number style="float: right" v-model="settingsForm.reorder_correlation_hclust.number_of_rectangles" :min="1"></el-input-number>
                            </el-form-item>
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.text_size')">
                                <el-input-number
                                    style="float: right"
                                    v-model="settingsForm.text_size.value"
                                    :value="settingsForm.text_size.value"
                                    :min="settingOptions.text_size.min"
                                    :max="settingOptions.text_size.max"
                                    :step="settingOptions.text_size.step"
                                ></el-input-number>
                            </el-form-item>
                        </el-collapse-item>
                        <!-- Significance and Confidence Section -->
                        <el-collapse-item title="Significance" name="significanceConfidence">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.enable')">
                                <el-checkbox style="float: right" v-model="settingsForm.significance.enable"></el-checkbox>
                            </el-form-item>

                            <el-form-item
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.level')"
                                v-if="settingsForm.significance.enable === true"
                            >
                                <el-input-number
                                    style="float: right"
                                    v-model="settingsForm.significance.level.value"
                                    :value="settingsForm.significance.level.value"
                                    :min="settingOptions.significance.level.min"
                                    :max="settingOptions.significance.level.max"
                                    :step="settingOptions.significance.level.step"
                                ></el-input-number>
                            </el-form-item>
                            <el-form-item
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.label')"
                                v-if="settingsForm.significance.enable === true"
                            >
                                <br />

                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.significance.insignificant_action"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingOptions.significance.insignificant_action"
                                        :key="item.id"
                                        :label="
                                            $t(
                                                ['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.options.', item.id].join(
                                                    ''
                                                )
                                            )
                                        "
                                        :value="item.id"
                                    >
                                        <span>
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.significance.insignificant_action.options." + item.id) }}
                                        </span>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.significance.enable === true"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.adjust_p_value')"
                            >
                                <el-checkbox style="float: right" v-model="settingsForm.significance.adjust_p_value"></el-checkbox>
                            </el-form-item>

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.enable')">
                                <el-checkbox style="float: right" v-model="settingsForm.confidence.enable"></el-checkbox>
                            </el-form-item>

                            <el-form-item
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.level')"
                                v-if="settingsForm.confidence.enable === true"
                            >
                                <el-input-number
                                    style="float: right"
                                    v-model="settingsForm.confidence.level.value"
                                    :min="settingOptions.confidence.level.min"
                                    :max="settingOptions.confidence.level.max"
                                    :step="settingOptions.confidence.level.step"
                                ></el-input-number>
                            </el-form-item>
                            <el-form-item
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.label')"
                                v-if="settingsForm.confidence.enable === true"
                            >
                                <br />

                                <el-select
                                    style="float: left;width: 100%;"
                                    v-model="settingsForm.confidence.ploting_method"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.placeholder')"
                                >
                                    <el-option
                                        v-for="(item, index) in settingOptions.confidence.ploting_method"
                                        :key="item.id"
                                        :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.options.', item.id].join(''))"
                                        :value="item.id"
                                    >
                                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.form.confidence.ploting_method.options." + item.id) }}</span>
                                    </el-option>
                                </el-select>
                            </el-form-item>
                        </el-collapse-item>
                    </el-collapse>
                    <div class="pandora-action-buttons">
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button size="small" type="danger" round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>

                        <el-button type="primary" size="small" round @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>
            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19">
                <el-row v-if="plot_data.correlation_plot_png !== false" style="text-align: center">
                    <div class="plot-action-bar">
                        <el-button size="mini" type="primary" plain icon="el-icon-download" @click="downloadPlotImage('correlation_plot')">
                            {{ $t("views.apps.unsupervised_learning.editing.index.button.download_svg_plot.title") }}
                        </el-button>
                    </div>
                    <div class="plot-image-wrapper">
                        <img
                            class="animated fadeIn analysis_images_corolation"
                            :src="'data:image/png;base64,' + plot_data.correlation_plot_png"
                        />
                    </div>
                </el-row>
                <el-row v-else class="plot-placeholder">
                    <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                </el-row>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import { fetchEditingCorrPlotImage } from "@/api/plots";
import { md5String } from "@/utils";
import { debounce } from "@/utils/helpers";

import Fuse from "fuse.js";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "correlationTab",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    data() {
        return {
            activeSections: [],
            fuseIndex: null,
            // This tab is disabled and we will enable it on initialization if there is no too much data
            tabEnabled: false,
            loadingOptions: true,

            loadingPlot: false,

            selectedPreProcessOptions: [
                {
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
            plot_data: {
                correlation_plot: false,
                correlation_plot_png: false,

                saveObjectHash: false,
            },
            selectedFileDetailsDisplay: [],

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
            settingsForm: {
                selectedColumns: [],
                cutOffColumnSize: 100,
                correlation_method: "pearson",
                preProcessDataset: [],
                na_action: "everything",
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
                    min: 0.2,
                    max: 3,
                    step: 0.2,
                },
                significance: {
                    enable: false,
                    adjust_p_value: false,
                    level: {
                        value: 0.05,
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                    insignificant_action: "pch",
                },
                confidence: {
                    enable: false,
                    ploting_method: "square",
                    level: {
                        value: 0.95,
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                },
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
        downloadTable() {
            const exportData = this.selectedFileDetails.columns;
            import("@/vendor/Export2Excel").then((excel) => {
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
                keys: [
                    {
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
        redrawImage() {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis();
            }
        },
        downloadRawData() {
            const downloadLink = this.$store.getters.user_settings_server_address_plots + "/plots/general/download-saved-object?objectHash=" + this.plot_data.saveObjectHash;
            window.open(downloadLink, "_blank");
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
        downloadPlotImage(imageType) {
            if (typeof this.plot_data[imageType] === "undefined" || !this.plot_data[imageType]) {
                return;
            }
            const svgImage = "data:image/svg+xml;base64," + this.plot_data[imageType];
            const svgBlob = new Blob([window.atob(decodeURIComponent(svgImage.substring(26))) + "<!-- created by PANDORA: https://atomic-lab.org -->"], {
                type: "image/svg+xml;charset=utf-8",
            });
            const svgUrl = URL.createObjectURL(svgBlob);
            const downloadLink = document.createElement("a");
            downloadLink.href = svgUrl;
            downloadLink.download = this.$options.name + "_" + imageType + ".svg";
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            setTimeout(() => URL.revokeObjectURL(svgUrl), 1000);
        },
        fetchRemoteAnalysis() {
            this.loadingPlot = true;

            this.settingsForm.preProcessDataset = this.selectedPreProcess;

            // Clone objects as an simple object
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            // If any columns are selected make remapping
            if (settingsForm.selectedColumns.length > 0) {
                settingsForm.selectedColumns = settingsForm.selectedColumns.map((x) => x.remapped);
            }

            fetchEditingCorrPlotImage({ selectedFileID: this.selectedFiles[0].id, settings: settingsForm })
                .then((response) => {
                    let respData = response.data.message;
                    // Update the image data.
                    for (let respIndex in respData) {
                        if (typeof this.plot_data[respIndex] !== "undefined") {
                            this.plot_data[respIndex] = false;
                            let respItem = respData[respIndex];
                            if (typeof respItem === "undefined" || respItem === null || respItem === false || (typeof respItem === "string" && respItem.length < 15)) {
                                this.plot_data[respIndex] = false;
                                if (respIndex !== "saveObjectHash") {
                                    this.$message({
                                        message: this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title"),
                                        type: "error",
                                    });
                                }
                            } else {
                                this.plot_data[respIndex] = typeof respItem === "string" ? encodeURIComponent(respItem) : respItem;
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

                    // Loop this.plot_data and set all keys to false
                    for (let plotIndex in this.plot_data) {
                        this.plot_data[plotIndex] = false;
                    }
                });
        },
        resetVariables() {
            this.fuseIndex = null;
            this.plot_data = {
                correlation_plot: false,
                correlation_plot_png: false,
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
.analysis_images_corolation {
    max-width: 80%;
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
    .analysis_images_corolation {
        width: 100%;
        max-width: 100%;
        height: auto;
    }
}
</style>
