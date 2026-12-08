<template>
    <div class="datasetsTab-container">
        <el-row align="top">
            <el-col :span="24">
                <el-card class="box-card" shadow="hover">
                    <div slot="header" class="card-header-flex">
                        <div class="card_intro">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.title") }}</div>
                        <div v-if="selectedFeatureSetId > 0 && hasDynamicDistributionTabs && queueClassesDisplay.length > 0" class="models_actions_wrap">
                            <div class="models_actions">
                                <el-select
                                    class="classes-select"
                                    v-model="selectedClasses"
                                    multiple
                                    filterable
                                    remote
                                    default-first-option
                                    :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.filters.exploration_classes.placeholder')"
                                    size="small"
                                    :remote-method="filterAvaliableClasses"
                                    @change="selectChangeClasses"
                                    @focus="selectSuggestClasses"
                                >
                                    <el-option v-for="classItem in queueClassesDisplay" :key="classItem.remapped" :label="classItem.original" :value="classItem.remapped" :disabled="classItem.unique < 2"></el-option>
                                </el-select>
                            </div>
                        </div>
                    </div>

                    <!-- Main queue Resamples Table -->
                    <el-table ref="resamplesTable" v-loading="tableLoading.resamples" :data="displayResamples" :row-class-name="resamplesTableRowClass" @select-all="selectResample" @select="selectResample" row-key="resampleID" :border="false" style="width: 100%" size="medium">
                        <el-table-column type="selection" width="48" :fixed="isMobile ? false : true" reserve-selection></el-table-column>

                        <el-table-column :fixed="isMobile ? false : true" min-width="115" :label="'IDs'" prop="dataSource" :show-overflow-tooltip="true">
                            <template slot-scope="scope">
                                <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.title')">
                                    <span v-if="scope.row.dataSource == 1">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.initial") }}
                                    </span>
                                    <span v-else-if="scope.row.dataSource == 2">Original RFE</span>
                                    <span v-else>
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.predicted") }}
                                    </span>
                                </span>
                                <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.resample_id')">-{{ scope.row.resampleID }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column
                            v-for="(performanceItem, performanceIndex) in jobDetailsData.performance"
                            :prop="'performance|' + performanceItem"
                            :key="performanceItem + '_' + performanceIndex"
                            min-width="120"
                            :label="$t(['globals.performanceVariables.options.', performanceItem, '.title'].join(''))"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'resamplesTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="typeof scope.row.performance !== 'undefined' && scope.row.performance !== null && scope.row.performance[performanceItem] !== undefined && scope.row.performance[performanceItem] !== null && scope.row.performance[performanceItem] !== ''">
                                    {{ scope.row.performance[performanceItem] }}
                                </span>
                                <span v-else style="font-weight: bold; color: red;">N/A</span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="'Details'" prop="samplesTotal" min-width="150">
                            <template slot-scope="scope">
                                <span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_total')" v-if="scope.row.samplesTotal">{{ scope.row.samplesTotal }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_training')" v-if="scope.row.samplesTotal"> - {{ scope.row.samplesTraining }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_testing')" v-if="scope.row.samplesTotal"> - {{ scope.row.samplesTesting }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.total_models')" v-if="scope.row.samplesTotal"> | {{ scope.row.modelsTotal }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.total_features')" v-if="scope.row.featuresTotal"> - {{ scope.row.featuresTotal }}</span>
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column align="center" class-name="settings" :fixed="isMobile ? false : 'right'" min-width="140" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.actions')">
                            <template slot="header">
                                <el-popover v-if="tableFiltersOrder['resamplesTable'].length > 0" placement="left" :trigger="isCompact ? 'click' : 'hover'">
                                    <el-card class="box-card">
                                        <div slot="header" class="clearfix">
                                            <el-button @click="clearTableFilter('resamplesTable')" type="text">Clear all filters</el-button>
                                        </div>
                                        <div v-for="(item, index) in tableFiltersOrder['resamplesTable']" :key="item" class="text item">
                                            {{ index + 1 + ". " + item }}
                                        </div>
                                    </el-card>
                                    <el-button slot="reference" type="primary" size="mini">
                                        Filters ({{ tableFiltersOrder['resamplesTable'].length }})
                                    </el-button>
                                </el-popover>
                                <span v-else>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.actions") }}</span>
                            </template>
                            <template slot-scope="scope">
                                <el-button-group>
                                    <el-button size="mini" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.download.title')" style="float: left" type="success" icon="el-icon-download" @click="handleOperations('downloadResample', scope.row)"></el-button>
                                    <el-button size="mini" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.title')" style="float: right" type="danger" icon="el-icon-delete" @click="handleOperations('deleteResample', scope.row)"></el-button>
                                </el-button-group>
                            </template>
                        </el-table-column>
                    </el-table>
                    <el-pagination background :small="isMobile" @size-change="paginateResamplesSizeChange" @current-change="paginateResamples" :current-page.sync="paginateResamplesData.currentPage" :page-sizes="[5, 10, 25, 50]" :page-size="paginateResamplesData.page_size" :layout="paginationLayout" :total="paginateResamplesData.total_items" :disabled="paginateResamplesData.total_items <= 5"></el-pagination>
                </el-card>
            </el-col>
        </el-row>
        <el-row align="top" style="margin-top: 15px">
            <el-col :span="24">
                <el-card class="box-card" shadow="hover">
                    <div slot="header" class="card-header-flex">
                        <div class="card_intro">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.title") }}</div>
                        <div class="models_actions models-header-actions">
                            <el-button
                                v-if="tableFiltersOrder['modelDetailsTable'].length > 0"
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-refresh-left"
                                @click="clearTableFilter('modelDetailsTable')"
                            >
                                {{ $te("globals.buttons.clear_all_filters") ? $t("globals.buttons.clear_all_filters") : "Clear all filters" }} ({{ tableFiltersOrder['modelDetailsTable'].length }})
                            </el-button>
                            <el-button-group v-if="selectedModelsIDs.length > 0">
                                <el-button size="small" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.download.title')" type="success" icon="el-icon-download" @click="handleOperations('downloadModels', null)"></el-button>
                                <!-- TODO
                                <el-button
                                    size="small"
                                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.deploy.title')"
                                    type="success"
                                    icon="el-icon-share"
                                    @click="handleOperations('deployModels', null)"
                                ></el-button>
                                <el-button
                                    size="small"
                                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.title')"
                                    type="danger"
                                    icon="el-icon-delete"
                                    @click="handleOperations('deleteModels', null)"
                                ></el-button>
                                -->
                            </el-button-group>
                        </div>
                    </div>
                    <!-- Model Details data -->
                    <el-table ref="modelDetailsTable" v-loading="tableLoading.models" :data="displayModels" @select-all="handleModelsSelectionChange" @select="handleModelsSelectionChange" row-key="modelID" :empty-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.no_data')" :border="false" style="width: 100%" size="medium">
                        <el-table-column type="selection" width="48" :fixed="isMobile ? false : true" reserve-selection :selectable="checkModelsSelectionChange"></el-table-column>
                        <el-table-column
                            :fixed="isMobile ? false : true"
                            align="center"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.resample_id')"
                            prop="modelID"
                            width="100"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span>{{ scope.row.modelID }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            :fixed="isMobile ? false : true"
                            min-width="150"
                            prop="modelName"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.header.model_name')"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <div v-if="scope.row.status > 0" style="float: left">
                                    <span class="el-icon-success"></span>
                                </div>
                                <div v-else style="float: left">
                                    <el-tooltip class="item" effect="dark" placement="top-start">
                                        <div slot="content">
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.messages.failed_model") }}
                                        </div>
                                        <span class="el-icon-warning"></span>
                                    </el-tooltip>
                                </div>
                                <span v-if="scope.row.modelName" style="padding-left: 10px">{{ scope.row.modelName }}</span>
                                <span v-else style="padding-left: 10px">N/A</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            v-for="(performanceItem, performanceIndex) in jobDetailsData.performance"
                            :prop="'performance|' + performanceItem"
                            :key="performanceItem + '_' + performanceIndex"
                            min-width="120"
                            :label="$t(['globals.performanceVariables.options.', performanceItem, '.title'].join(''))"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="typeof scope.row.performance !== 'undefined' && scope.row.performance !== null && scope.row.performance[performanceItem] !== undefined && scope.row.performance[performanceItem] !== null && scope.row.performance[performanceItem] !== ''">
                                    {{ scope.row.performance[performanceItem] }}
                                </span>
                                <span v-else style="font-weight: bold; color: red;">N/A</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            align="center"
                            prop="processing_time"
                            min-width="125"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.header.processing_time')"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="scope.row.processing_time">{{ scope.row.processing_time | millisecondsToStr }}</span>
                                <span v-else>N/A</span>
                            </template>
                        </el-table-column>
                    </el-table>
                    <el-pagination background :small="isMobile" @current-change="paginateModels" :current-page.sync="paginateModelsData.currentPage" :page-size="paginateModelsData.page_size" :layout="compactPaginationLayout" :total="paginateModelsData.total_items" :disabled="paginateModelsData.total_items <= 5"></el-pagination>
                </el-card>
            </el-col>
        </el-row>
        <el-row>
            <el-col :span="24" style="margin-top: 15px">
                <el-tabs v-model="activeDatasetSubTabName" v-if="selectedFeatureSetId > 0" type="card">
                    <!-- Don't display Tab Pane if it doesn't satisfy display criteria -->
                    <el-tab-pane v-for="item in visibleDatasetSubTabs" :label="item.label" :key="item.key" :name="item.key" :disabled="isTabDisabled(item)">
                        <span slot="label">
                            <i :class="item.icon"></i>
                            {{ item.label }}
                        </span>
                        <keep-alive>
                            <sub-tab-pane
                                v-if="activeDatasetSubTabName === item.key"
                                :currentView="item.view"
                                :columnName="item.key"
                                :isTabDisabled="isTabDisabled(item)"
                                :isActive="activeDatasetSubTabName === item.key"
                                :jobDetailsData="jobDetailsData"
                            ></sub-tab-pane>
                            <!-- inactive components will be cached! -->
                        </keep-alive>
                    </el-tab-pane>
                </el-tabs>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import { deleteDatasetResampleTask as ApiDeleteDatasetResampleTask, genarateFileDownloadLink as ApiGenarateFileDownloadLink } from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { parseTime } from "@/filters";
import { tableSorting } from "@/utils/helpers";

import subTabPane from "./components/subTabPane";
import { downloadItemsTemplate } from "@/utils/templates.js";

import { firstBy } from "thenby";

function computeNonMutatingMinMax(rows, propName, isPerformance, decimalPoint) {
    if (!Array.isArray(rows) || rows.length === 0) {
        return [0, 0, 0];
    }
    var min = Infinity;
    var max = -Infinity;
    var found = false;

    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if (!row || typeof row !== "object") {
            continue;
        }
        var raw = isPerformance ? (row.performance && typeof row.performance === "object" ? row.performance[propName] : undefined) : row[propName];
        if (raw === undefined || raw === null || raw === "") {
            continue;
        }
        var num = parseFloat(raw);
        if (!isNaN(num) && isFinite(num)) {
            if (num < min) {
                min = num;
            }
            if (num > max) {
                max = num;
            }
            found = true;
        }
    }

    if (!found) {
        return [0, 0, 0];
    }

    min = Number(min.toFixed(decimalPoint));
    max = Number(max.toFixed(decimalPoint));

    var step = Number(((max - min) / 10).toFixed(decimalPoint));
    if (!isFinite(step) || step <= 0 || min === max) {
        step = decimalPoint > 0 ? 0.01 : 1;
    }

    return [min, max, step];
}

function isNumericMetricValid(value) {
    if (value === undefined || value === null || value === "") {
        return false;
    }
    var num = Number(value);
    return !isNaN(num) && isFinite(num) && num !== 0;
}

export default {
    name: "datasetsTab",
    mixins: [responsiveMixin],
    props: {
        jobDetailsData: {
            type: Object,
            default: function () {
                return {};
            },
        },
    },
    components: { subTabPane },
    data() {
        return {
            datasetsTabLoading: false,
            tableLoading: {
                resamples: false,
                models: false,
            },

            tableFilters: {
                resamplesTable: {},
                modelDetailsTable: {},
            },
            tableFiltersOrder: {
                resamplesTable: [],
                modelDetailsTable: [],
            },
            tableFiltersLocked: {
                resamplesTable: [],
                modelDetailsTable: [],
            },
            activeDatasetSubTabName: "varImp",
            paginateResamplesData: {
                currentPage: 1,
                page_size: 5,
                total_items: 0,
            },
            paginateModelsData: {
                currentPage: 1,
                page_size: 5,
                total_items: 0,
            },
            // Copy of this.jobDetailsData.resamplesList
            activeResamplesList: [],
            // Holder for only rows on current table page
            displayResamples: [],
            // Filtered copy of models for selected resample
            activeModelsList: [],
            displayModels: [],

            selectedModels: [],
            datasetsTabMapOptionsTemplate: [
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.variableImportanceTab.title"),
                    view: "variableImportanceTab",
                    key: "varImp",
                    icon: "fa fa-balance-scale",
                    restriction: "selectedModels",
                    restriction_details: -1,
                    // If restriction (selectedModels) is array this is more or eq.. >=1 it will pass
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.summaryTab.title"),
                    view: "summaryTab",
                    key: "summaryTab",
                    icon: "fa fa-balance-scale",
                    restriction: "selectedModels",
                    restriction_details: 2,
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.rocAnalysisTab.title"),
                    view: "rocAnalysisTab",
                    key: "rocAnalysisTab",
                    icon: "fa fa-balance-scale",
                    restriction: "selectedModels",
                    restriction_details: 1,
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.modelInterpretationTab.title"),
                    view: "modelInterpretationTab",
                    key: "modelInterpretationTab",
                    icon: "fa fa-balance-scale",
                    restriction: "selectedModels",
                    restriction_details: 1,
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.samrAnalysisTab.title"),
                    view: "samrAnalysisTab",
                    key: "samrAnalysisTab",
                    icon: "fa fa-balance-scale",
                    restriction: "selectedFeatureSetId",
                },
                // {
                //     label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.catBoostTab.title"),
                //     view: "catBoostTab",
                //     key: "catBoostTab",
                //     icon: "fa fa-balance-scale",
                //     restriction: "selectedModels",
                //     restriction_details: 10000,
                // },
            ],
            queueClassesDisplay: [],
            selectedClasses: [],
        };
    },
    computed: {
        /** Hide exploration class selector unless dynamic distribution tab components are registered */
        hasDynamicDistributionTabs() {
            var comps = subTabPane && subTabPane.components ? subTabPane.components : null;
            return Boolean(comps && (comps.booleanDistributionTab || comps.otherDistributionTab));
        },
        visibleDatasetSubTabs() {
            var list = Array.isArray(this.datasetsTabMapOptions) ? this.datasetsTabMapOptions : [];
            var self = this;
            return list.filter(function (item) {
                return !self.isTabDisabled(item);
            });
        },
        currentResampleModels() {
            var models = this.jobDetailsData && Array.isArray(this.jobDetailsData.modelsList) ? this.jobDetailsData.modelsList : [];
            var targetId = this.selectedFeatureSetId;
            if (!targetId) {
                return [];
            }
            return models.filter(function (model) {
                return model && model.resampleID === targetId;
            });
        },
        /** Precomputed min/max/step per table + column property (zero render-time cloning or $set) */
        columnMinMaxMap() {
            var resamples = this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList : [];
            var models = this.currentResampleModels;
            var perfMetrics = this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];

            var resamplesMap = Object.create(null);
            var modelsMap = Object.create(null);

            for (var i = 0; i < perfMetrics.length; i++) {
                var metric = perfMetrics[i];
                var propKey = "performance|" + metric;
                resamplesMap[propKey] = computeNonMutatingMinMax(resamples, metric, true, 2);
                modelsMap[propKey] = computeNonMutatingMinMax(models, metric, true, 2);
            }

            modelsMap.modelID = computeNonMutatingMinMax(models, "modelID", false, 0);
            modelsMap.modelName = [0, 0, 0];
            modelsMap.processing_time = computeNonMutatingMinMax(models, "processing_time", false, 0);

            return {
                resamplesTable: resamplesMap,
                modelDetailsTable: modelsMap,
            };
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
        datasetsTabMapOptions: {
            get() {
                return this.$store.getters.datasetsTabMapOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDatasetsTabMapOptions", value);
            },
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        if (!Array.isArray(this.datasetsTabMapOptions) || this.datasetsTabMapOptions.length === 0) {
            this.datasetsTabMapOptions = this.datasetsTabMapOptionsTemplate.map(function (item) {
                return Object.assign({}, item);
            });
        }
        if (this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) && this.jobDetailsData.resamplesList.length > 0) {
            this.activeResamplesList = this.jobDetailsData.resamplesList.slice();
            this.paginateResamples(1);
        }
    },
    activated() {
        console.log("activated: " + this.$options.name);
    },
    methods: {
        ensureTableFilterEntry(tableReference, columnProperty, minMax) {
            if (!this.tableFilters[tableReference][columnProperty]) {
                var bounds = Array.isArray(minMax) && minMax.length >= 2 ? [minMax[0], minMax[1]] : [0, 0];
                this.$set(this.tableFilters[tableReference], columnProperty, {
                    range: bounds,
                    sortby: "",
                    locked: true,
                });
            }
            return this.tableFilters[tableReference][columnProperty];
        },
        // Download and delete resample actions
        handleOperations(clickAction, rowInfo) {
            if (clickAction === "downloadResample") {
                this.tableLoading.resamples = true;
                ApiGenarateFileDownloadLink({ downloadType: "resample", recordID: rowInfo.resampleID })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && response.data.message.length > 0) {
                            this.$alert(downloadItemsTemplate(response.data.message), "Download links (partitions are preprocessed)", {
                                dangerouslyUseHTMLString: true,
                                callback: () => {},
                            });
                        }
                        this.tableLoading.resamples = false;
                    })
                    .catch((error) => {
                        console.log(error);
                        this.tableLoading.resamples = false;
                    });
            } else if (clickAction === "deleteResample") {
                this.$confirm(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.dialog.description"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.dialog.title"),
                    {
                        type: "warning",
                    }
                )
                    .then(() => {
                        if (this.$config.isDemoServer) {
                            this.$message({
                                type: "warning",
                                message: this.$t("globals.demo_server.function_disabled"),
                            });
                            return;
                        }

                        this.tableLoading.resamples = true;
                        ApiDeleteDatasetResampleTask({ resampleID: rowInfo.resampleID })
                            .then((response) => {
                                if (response && response.data && response.data.success === true) {
                                    this.$emit("refresh-queue");
                                    this.$message({
                                        type: "success",
                                        message: this.$t("globals.messages.success"),
                                    });
                                }
                                this.tableLoading.resamples = false;
                            })
                            .catch((error) => {
                                console.log(error);
                                this.tableLoading.resamples = false;
                            });
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled"),
                        });
                    });
            } else if (clickAction === "deleteModels") {
                this.$confirm(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.dialog.description"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.dialog.title"),
                    {
                        type: "warning",
                    }
                )
                    .then(() => {
                        ApiDeleteDatasetResampleTask({ modelIDs: this.selectedModelsIDs })
                            .then((response) => {
                                if (response && response.data && response.data.success === true) {
                                    this.$emit("refresh-queue");
                                    this.$message({
                                        type: "success",
                                        message: this.$t("globals.messages.success"),
                                    });
                                }
                            })
                            .catch((error) => {
                                console.log(error);
                            });
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled"),
                        });
                    });
            } else if (clickAction === "downloadModels") {
                this.tableLoading.models = true;
                ApiGenarateFileDownloadLink({ downloadType: "models", recordID: this.selectedModelsIDs })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && response.data.message.length > 0) {
                            this.$confirm(downloadItemsTemplate(response.data.message), "Download links", {
                                dangerouslyUseHTMLString: true,
                                distinguishCancelAndClose: true,
                                confirmButtonText: "Close",
                                cancelButtonText: "Export table",
                                callback: (action) => {
                                    // Export table is clicked, make the export!
                                    if (action === "cancel") {
                                        this.exportTableToCSV("models");
                                    }
                                },
                            });
                        }
                        this.tableLoading.models = false;
                    })
                    .catch((error) => {
                        console.log(error);
                        this.tableLoading.models = false;
                    });
            } else if (clickAction === "deployModels") {
                this.$message({
                    type: "info",
                    message: this.$t("globals.messages.not_implemented"),
                });
            }
        },
        // Filter and display classes on user typing!
        filterAvaliableClasses(userInput) {
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];
            if (userInput && userInput.length >= 2) {
                var lower = userInput.toLowerCase();
                this.queueClassesDisplay = classes.filter(function (item) {
                    return item && item.original && item.original.toLowerCase().indexOf(lower) > -1;
                });
            } else {
                this.queueClassesDisplay = [];
            }
        },
        // Display first five items (classes) on user click/focus
        selectSuggestClasses() {
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];
            if (this.queueClassesDisplay.length === 0 && classes.length > 0) {
                this.queueClassesDisplay = classes.slice(0, Math.min(5, classes.length));
            }
        },
        // When some class is selected create a dynamic distribution tab (never remove static core tabs!)
        selectChangeClasses(selected) {
            if (!this.hasDynamicDistributionTabs) {
                return;
            }
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];

            var currentTabs = Array.isArray(this.datasetsTabMapOptions) ? this.datasetsTabMapOptions.slice() : [];

            if (Array.isArray(selected) && selected.length > 0) {
                if (selected.length > 5) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.max_classes"),
                        type: "warning",
                    });
                    return;
                }
                // STEP 1: Add newly selected dynamic class tabs
                var selectedClassesDetails = classes.filter(function (item) {
                    return selected.indexOf(item.remapped) > -1;
                });

                for (var i = 0; i < selectedClassesDetails.length; i++) {
                    var selectedClass = selectedClassesDetails[i];
                    var exists = currentTabs.some(function (e) {
                        return e.key === selectedClass.remapped;
                    });
                    if (!exists && selectedClass.unique >= 2) {
                        var isMulti = selectedClass.unique > 2;
                        var template = {
                            restriction: "selectedClasses",
                            label: (isMulti ? "Other: " : "Boolean: ") + selectedClass.original,
                            view: isMulti ? "otherDistributionTab" : "booleanDistributionTab",
                            icon: isMulti ? "fa fa-bar-chart" : "fa fa-area-chart",
                            key: selectedClass.remapped,
                            isDynamicClass: true,
                        };
                        currentTabs.push(template);
                        this.activeDatasetSubTabName = template.key;
                    }
                }

                // STEP 2: Only clean up dynamic class tabs (isDynamicClass === true) so core tabs are NEVER deleted
                var filteredTabs = currentTabs.filter(function (tabClass) {
                    if (!tabClass) {
                        return false;
                    }
                    if (tabClass.isDynamicClass === true && selected.indexOf(tabClass.key) === -1) {
                        return false;
                    }
                    return true;
                });

                this.datasetsTabMapOptions = filteredTabs;
                var activeStillPresent = filteredTabs.some((t) => t.key === this.activeDatasetSubTabName);
                if (!activeStillPresent && filteredTabs.length > 0) {
                    this.activeDatasetSubTabName = filteredTabs[0].key;
                }
            } else {
                // Remove only dynamic class tabs while preserving built-in tabs
                var baseTabs = currentTabs.filter(function (tabClass) {
                    return tabClass && tabClass.isDynamicClass !== true;
                });
                this.datasetsTabMapOptions =
                    baseTabs.length > 0
                        ? baseTabs
                        : this.datasetsTabMapOptionsTemplate.map(function (item) {
                              return Object.assign({}, item);
                          });
                var stillValid = this.datasetsTabMapOptions.some((t) => t.key === this.activeDatasetSubTabName);
                if (!stillValid && this.datasetsTabMapOptions.length > 0) {
                    this.activeDatasetSubTabName = this.datasetsTabMapOptions[0].key;
                }
            }
        },
        // Restore user selection of models for specific feature set!
        initSelectedModels() {
            if (this.selectedModelsIDs.length > 0 && this.selectedModels.length === 0 && this.selectedFeatureSetId > 0) {
                if (this.activeModelsList.length > 0 && this.$refs.modelDetailsTable) {
                    var selectedIdSet = this.selectedModelsIDs;
                    this.selectedModels = this.activeModelsList.filter(function (model) {
                        return selectedIdSet.indexOf(model.modelID) !== -1;
                    });
                    this.selectedModels.forEach((row) => {
                        this.$refs.modelDetailsTable.toggleRowSelection(row, true);
                    });
                }
            }
        },
        /**
         * Check if Tab should be disabled based on restriction property in datasetsTabMapOptions
         * Returns true if tab is disabled and false if tab is enabled
         */
        isTabDisabled(item) {
            let check = false;
            if (item && item.restriction !== undefined) {
                let restrictionVariable = false;
                if (Array.isArray(item.restriction)) {
                    let varCount = 0;
                    item.restriction.forEach((element) => {
                        if (varCount === 0) {
                            if (this[element] !== undefined) {
                                restrictionVariable = this[element];
                            }
                        } else if (restrictionVariable !== false && restrictionVariable !== null && typeof restrictionVariable === "object") {
                            if (restrictionVariable[element] !== undefined) {
                                restrictionVariable = restrictionVariable[element];
                            } else {
                                restrictionVariable = false;
                            }
                        }
                        varCount++;
                    });
                } else if (this[item.restriction] !== undefined) {
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false) {
                    if (Number.isInteger(restrictionVariable)) {
                        if (restrictionVariable < 1) {
                            check = true;
                        }
                    } else if (Array.isArray(restrictionVariable)) {
                        if (restrictionVariable.length < 1) {
                            check = true;
                            return check;
                        }
                        if (item.restriction_details !== undefined) {
                            if (restrictionVariable.length < item.restriction_details) {
                                check = true;
                                return check;
                            }
                        }
                    } else {
                        check = restrictionVariable === 0;
                    }
                }
            }
            return check;
        },
        checkModelsSelectionChange(row) {
            return Boolean(row && row.status > 0);
        },
        // Selects models on user check-box click
        handleModelsSelectionChange(selection) {
            var prevCount = this.selectedModels.length;

            var isPerformanceValid = function (performance) {
                if (!performance || typeof performance !== "object") {
                    return false;
                }
                return Object.keys(performance).some(function (key) {
                    return isNumericMetricValid(performance[key]);
                });
            };

            var isValidModel = function (model) {
                return Boolean(model && model.status > 0 && model.performance && isPerformanceValid(model.performance));
            };

            var filteredSelection = [];
            var invalidSelection = [];
            for (var i = 0; i < selection.length; i++) {
                if (isValidModel(selection[i])) {
                    filteredSelection.push(selection[i]);
                } else {
                    invalidSelection.push(selection[i]);
                }
            }

            this.selectedModels = filteredSelection;
            this.selectedModelsIDs = filteredSelection.map(function (model) {
                return model.modelID;
            });

            // Deselect invalid models
            if (invalidSelection.length > 0 && this.$refs.modelDetailsTable) {
                invalidSelection.forEach((model) => {
                    this.$refs.modelDetailsTable.toggleRowSelection(model, false);
                });
            }

            // Keep user on current sub-tab if still valid; switch only if disabled or coming from 0 selected models
            var activeTabObj = this.datasetsTabMapOptions.find((tab) => tab.key === this.activeDatasetSubTabName);
            if (!activeTabObj || this.isTabDisabled(activeTabObj)) {
                var firstEnabledTab = this.datasetsTabMapOptions.find((tab) => !this.isTabDisabled(tab));
                if (firstEnabledTab) {
                    this.activeDatasetSubTabName = firstEnabledTab.key;
                }
            } else if (prevCount === 0 && this.selectedModels.length >= 1 && this.activeDatasetSubTabName === "samrAnalysisTab") {
                this.activeDatasetSubTabName = "varImp";
            }
        },
        paginateResamplesSizeChange(val) {
            this.paginateResamplesData.page_size = val;
            this.paginateResamples(1);
        },
        // Initialize Pagination of Resamples
        paginateResamples(pageNumber) {
            if (this.selectedFeatureSetId <= 0 && this.$refs.resamplesTable) {
                this.$refs.resamplesTable.clearSelection();
            }
            this.paginateResamplesData.currentPage = pageNumber;
            // because pages logically start with 1, but technically with 0
            var zeroIdx = pageNumber - 1;
            this.paginateResamplesData.total_items = this.activeResamplesList.length;

            this.displayResamples = this.activeResamplesList.slice(
                zeroIdx * this.paginateResamplesData.page_size,
                (zeroIdx + 1) * this.paginateResamplesData.page_size
            );
        },
        // Initialize Pagination of Models
        paginateModels(pageNumber) {
            this.paginateModelsData.currentPage = pageNumber;
            // because pages logically start with 1, but technically with 0
            var zeroIdx = pageNumber - 1;
            this.paginateModelsData.total_items = this.activeModelsList.length;

            this.displayModels = this.activeModelsList.slice(
                zeroIdx * this.paginateModelsData.page_size,
                (zeroIdx + 1) * this.paginateModelsData.page_size
            );
        },
        selectResample(selection, row, init = false) {
            // In-case "select all" check-box is pressed, row is undefined
            if (typeof row === "undefined") {
                this.selectedFeatureSetId = 0;
                this.activeModelsList = [];
                this.displayModels = [];
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.paginateModelsData.total_items = 0;

                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow();
                    this.$refs.resamplesTable.clearSelection();
                }
                return;
            }

            if (row.modelsTotal === 0) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, false);
                }
                this.$message({
                    message: this.$t("views.dashboard.admin.components.QueueTable.messages.missing_models"),
                    type: "warning",
                });
                return;
            }

            if (row.dataSource === 2) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, false);
                }
                this.$message({
                    message: "No models processed in this resample since it was used for Recursive Feature Elimination",
                    type: "warning",
                });
                return;
            }

            // If someone selects multiple rows keep only last one
            if (selection.length > 1) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.clearSelection();
                }
                row = selection[selection.length - 1];
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, true);
                }
            } else if (selection.length === 1) {
                row = selection[0];
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, true);
                }
            }

            if (row.resampleID !== this.selectedFeatureSetId || init === true) {
                this.selectedFeatureSetId = row.resampleID;
                this.$set(this.tableFilters, "modelDetailsTable", {});
                this.$set(this.tableFiltersOrder, "modelDetailsTable", []);

                if (init === false) {
                    this.selectedModels = [];
                    this.selectedModelsIDs = [];
                    if (this.$refs.modelDetailsTable) {
                        this.$refs.modelDetailsTable.clearSelection();
                    }
                }

                // Select only models with that feature set ID
                this.activeModelsList = (this.jobDetailsData.modelsList || []).filter((model) => model.resampleID === this.selectedFeatureSetId);

                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow(row);
                }
                this.paginateModels(1);

                this.$nextTick(() => {
                    this.initSelectedModels();
                    if (this.$refs.modelDetailsTable) {
                        this.$refs.modelDetailsTable.doLayout();
                    }
                });
            } else {
                // Nothing is selected
                this.selectedFeatureSetId = 0;
                this.activeModelsList = [];
                this.displayModels = [];
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.paginateModelsData.total_items = 0;
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow();
                }
            }
        },
        resamplesTableRowClass({ row }) {
            const perfValues = ["Accuracy"];
            let cssClass = "";
            if (!row || typeof row.performance === "undefined" || row.performance === null) {
                return cssClass;
            }

            perfValues.forEach(function (pref) {
                if (typeof row.performance[pref] !== "undefined" && row.performance[pref] !== null && row.performance[pref] !== "") {
                    if (Number(row.performance[pref]) > 0.6) {
                        cssClass = "success-row";
                    }
                }
            });

            return cssClass;
        },
        /**
         * Render header filter popovers using precomputed columnMinMaxMap (zero render-time cloning or $set)
         */
        renderFilterHeader(h, { column }, tableReference) {
            let element = column.label;
            var sourceRows = tableReference === "resamplesTable" ? this.jobDetailsData.resamplesList : this.currentResampleModels;
            if (!Array.isArray(sourceRows) || sourceRows.length < 1) {
                return element;
            }

            if (typeof column.property !== "undefined") {
                var tableMinMax = this.columnMinMaxMap[tableReference] || {};
                var minMax = tableMinMax[column.property] || [0, 0, 0];
                var rangeDisabled = minMax[0] === minMax[1] || (minMax[0] === 0 && minMax[1] === 0 && minMax[2] === 0);

                // Read-only lookup during render (NEVER call $set inside render function)
                var existing = this.tableFilters[tableReference][column.property];
                var currentRange = existing && Array.isArray(existing.range) ? existing.range : [minMax[0], minMax[1]];
                var currentSortby = existing ? existing.sortby : "";
                var currentLocked = existing ? existing.locked : true;

                element = h("span", { class: "custom-table-header-labels" }, [
                    h("span", { class: "custom-table-header-labels-text" }, [
                        h(
                            "el-tooltip",
                            {
                                props: { content: column.label, placement: "top" },
                            },
                            [h("span", { class: "custom-table-header-text-" + column.property }, column.label)]
                        ),
                    ]),
                    h("el-popover", { props: { placement: "top-start", title: column.label + " filters", trigger: "click" } }, [
                        h("div", {}, [
                            h("el-slider", {
                                props: {
                                    value: currentRange,
                                    range: true,
                                    "show-stops": true,
                                    min: minMax[0],
                                    max: minMax[1],
                                    step: minMax[2],
                                    disabled: rangeDisabled,
                                },
                                style: "width: 90%;margin: 0 auto;",
                                on: {
                                    input: (value) => {
                                        var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                        this.$set(entry, "range", Array.isArray(value) ? value.slice() : [minMax[0], minMax[1]]);
                                    },
                                    change: (value) => {
                                        var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                        var key = column.property + "|range";
                                        var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                        if (index !== -1) {
                                            this.tableFiltersOrder[tableReference].splice(index, 1);
                                        }
                                        this.$set(entry, "range", Array.isArray(value) ? value.slice() : [minMax[0], minMax[1]]);
                                        if (value[0] !== minMax[0] || value[1] !== minMax[1]) {
                                            this.tableFiltersOrder[tableReference].push(key);
                                        }
                                        this.tableFilter(tableReference);
                                    },
                                },
                            }),
                            h(
                                "el-select",
                                {
                                    props: {
                                        value: currentSortby,
                                        placeholder: "Sort by",
                                        size: "mini",
                                        clearable: true,
                                    },
                                    style: "width: 100%;",
                                    on: {
                                        input: (value) => {
                                            var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                            var key = column.property + "|sortby";
                                            var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                            if (index !== -1) {
                                                this.tableFiltersOrder[tableReference].splice(index, 1);
                                            }
                                            if (!value) {
                                                this.$set(entry, "sortby", "");
                                            } else {
                                                this.$set(entry, "sortby", value);
                                                this.tableFiltersOrder[tableReference].push(key);
                                            }
                                            this.tableFilter(tableReference);
                                        },
                                    },
                                },
                                [
                                    h("el-option", {
                                        props: {
                                            label: "Descending",
                                            value: "descending",
                                        },
                                    }),
                                    h("el-option", {
                                        props: {
                                            label: "Ascending",
                                            value: "ascending",
                                        },
                                    }),
                                ]
                            ),
                            h(
                                "el-checkbox",
                                {
                                    props: {
                                        value: currentLocked,
                                        size: "mini",
                                        border: true,
                                    },
                                    style: "float: right; clear: left; margin-top: 10px;",
                                    on: {
                                        change: (value) => {
                                            var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                            var key = column.property + "|locked";
                                            var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                            if (index !== -1) {
                                                this.tableFiltersOrder[tableReference].splice(index, 1);
                                            }
                                            this.$set(entry, "locked", value);
                                            this.tableFiltersOrder[tableReference].push(key);
                                            this.tableFilter(tableReference);
                                        },
                                    },
                                },
                                [h("i", { class: "el-icon-lock" }, "")]
                            ),
                        ]),
                        h("i", { slot: "reference", class: "el-icon-s-operation", style: "margin-left: 5px; cursor: pointer;" }, ""),
                    ]),
                ]);

                element.fnScopeId = this.$options._scopeId;
                element.fnContext = this;
            }

            return element;
        },
        /**
         * Non-mutating table filter & sort pipeline
         */
        tableFilter(tableReference) {
            let sort_stack = null;

            let sortData = [];
            if (tableReference === "resamplesTable") {
                sortData = Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList.slice() : [];
            } else if (tableReference === "modelDetailsTable") {
                sortData = this.currentResampleModels.slice();
            }

            let lockSorting = true;
            this.tableFiltersOrder[tableReference].forEach((value) => {
                const columnIds = value.split("|");
                const actionType = columnIds.pop();
                // Remove last array item since that is only sorting identifier
                const columnIdentifier = columnIds.join("|");
                const filterObj = this.tableFilters[tableReference][columnIdentifier];
                if (!filterObj) {
                    return;
                }
                const action = filterObj[actionType];

                let sortDirection = 1;
                let sortType = columnIds.length === 2 ? "subkey" : "normal";

                if (actionType === "sortby" && action === "descending") {
                    sortDirection = -1;
                } else if (actionType === "locked" && lockSorting === true) {
                    lockSorting = action;
                }
                // If filter is not locked reset any previously declared sorting stack
                if (lockSorting === false) {
                    sort_stack = null;
                }

                if (actionType === "sortby" && action) {
                    if (sortType === "normal") {
                        if (sort_stack === null) {
                            sort_stack = firstBy(columnIdentifier, { ignoreCase: false, direction: sortDirection });
                        } else {
                            sort_stack = sort_stack.thenBy(columnIdentifier, { ignoreCase: false, direction: sortDirection });
                        }
                    } else if (sortType === "subkey") {
                        if (sort_stack === null) {
                            sort_stack = firstBy(
                                (v1, v2) => {
                                    return tableSorting(v1, v2, columnIds);
                                },
                                { ignoreCase: false, direction: sortDirection }
                            );
                        } else {
                            sort_stack = sort_stack.thenBy(
                                (v1, v2) => {
                                    return tableSorting(v1, v2, columnIds);
                                },
                                { ignoreCase: false, direction: sortDirection }
                            );
                        }
                    }
                } else if (actionType === "range" && Array.isArray(action) && action.length === 2) {
                    // Never mutate rows or turn missing cells into 0
                    if (sortType === "normal") {
                        sortData = sortData.filter((item) => {
                            var raw = item ? item[columnIdentifier] : undefined;
                            if (raw === undefined || raw === null || raw === "") {
                                return false;
                            }
                            var num = parseFloat(raw);
                            return !isNaN(num) && isFinite(num) && num >= action[0] && num <= action[1];
                        });
                    } else if (sortType === "subkey") {
                        sortData = sortData.filter(function (item) {
                            var sub = item && item[columnIds[0]] && typeof item[columnIds[0]] === "object" ? item[columnIds[0]] : null;
                            var raw = sub ? sub[columnIds[1]] : undefined;
                            if (raw === undefined || raw === null || raw === "") {
                                return false;
                            }
                            var num = parseFloat(raw);
                            return !isNaN(num) && isFinite(num) && num >= action[0] && num <= action[1];
                        });
                    }
                }
            });
            if (sort_stack !== null) {
                sortData = sortData.slice().sort(sort_stack);
            }
            if (tableReference === "resamplesTable") {
                this.activeResamplesList = sortData;
                this.paginateResamples(1);
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
            } else if (tableReference === "modelDetailsTable") {
                this.activeModelsList = sortData;
                this.paginateModels(1);
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            }
        },
        /**
         * Reset all active filters and restore slider ranges to [min, max] (not [0, 0])
         */
        clearTableFilter(tableReference) {
            let sortData = [];
            if (tableReference === "resamplesTable") {
                sortData = Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList.slice() : [];
            } else if (tableReference === "modelDetailsTable") {
                sortData = this.currentResampleModels.slice();
            }

            var tableMinMax = this.columnMinMaxMap[tableReference] || {};
            var existingKeys = Object.keys(this.tableFilters[tableReference] || {});
            for (var i = 0; i < existingKeys.length; i++) {
                var colKey = existingKeys[i];
                var bounds = tableMinMax[colKey] || [0, 0, 0];
                this.$set(this.tableFilters[tableReference], colKey, {
                    range: [bounds[0], bounds[1]],
                    sortby: "",
                    locked: true,
                });
            }

            this.$set(this.tableFiltersOrder, tableReference, []);

            if (tableReference === "resamplesTable") {
                this.activeResamplesList = sortData;
                this.paginateResamples(1);
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
            } else if (tableReference === "modelDetailsTable") {
                this.activeModelsList = sortData;
                this.paginateModels(1);
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            }
        },
        /**
         * Export table to Excel via lazy dynamic import of Export2Excel
         * @param  {string} tableType models or resamples
         */
        exportTableToCSV(tableType) {
            this.tableLoading[tableType] = true;

            let downloadFilename = "";
            let exportData = [];

            if (tableType === "models") {
                exportData = JSON.parse(JSON.stringify(this.currentResampleModels));
                downloadFilename = tableType + "_resampleID_" + this.selectedFeatureSetId;
            } else if (tableType === "resamples") {
                exportData = JSON.parse(JSON.stringify(this.jobDetailsData.resamplesList || []));
                downloadFilename = tableType + "_" + this.jobDetailsData.queueDetails.id;
            }

            if (exportData.length === 0) {
                this.tableLoading[tableType] = false;
                return;
            }

            // Map performance and packageDetails variables to root column node
            const flattenData = exportData.map(function (item) {
                let itemFlat = item;
                if (typeof item.performance !== "undefined" && item.performance !== null) {
                    itemFlat = Object.assign(itemFlat, item.performance);
                    delete itemFlat.performance;
                }
                if (typeof item.packageDetails !== "undefined" && item.packageDetails !== null) {
                    itemFlat = Object.assign(itemFlat, item.packageDetails);
                    delete itemFlat.packageDetails;
                }
                return itemFlat;
            });
            const filterVal = Object.keys(flattenData[0]);
            const tHeader = filterVal;
            const formattedData = this.formatJson(filterVal, flattenData);

            import("@/vendor/Export2Excel")
                .then((excel) => {
                    excel.export_json_to_excel(tHeader, formattedData, downloadFilename);
                    this.tableLoading[tableType] = false;
                })
                .catch((error) => {
                    console.error("Failed to export Excel:", error);
                    this.$message({
                        type: "error",
                        message: "Unable to export table.",
                    });
                    this.tableLoading[tableType] = false;
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "submitted") {
                        return parseTime(v[j]);
                    }
                    return v[j];
                })
            );
        },
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
    },
    watch: {
        isMobile() {
            this.$nextTick(() => {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            });
        },
        "jobDetailsData.queueDetails": function (newVal) {
            if (newVal && typeof newVal.selectedOptions !== "undefined") {
                this.queueClassesDisplay = Array.isArray(newVal.selectedOptions.classes) ? newVal.selectedOptions.classes : [];
                this.$set(this.tableFilters, "resamplesTable", {});
                this.$set(this.tableFiltersOrder, "resamplesTable", []);

                this.$nextTick(() => {
                    this.datasetsTabMapOptions = this.datasetsTabMapOptionsTemplate.map(function (item) {
                        return Object.assign({}, item);
                    });
                    if (this.selectedModelsIDs.length === 0 && this.selectedFeatureSetId <= 0) {
                        this.activeModelsList = [];
                        this.displayModels = [];
                        this.selectedModels = [];
                        if (this.$refs.resamplesTable) {
                            this.$refs.resamplesTable.setCurrentRow();
                            this.$refs.resamplesTable.clearSelection();
                        }
                    }
                });
            }
        },
        "jobDetailsData.resamplesList": function (newVal) {
            var list = Array.isArray(newVal) ? newVal.slice() : [];
            this.activeResamplesList = list;

            this.paginateResamples(1);
            if (this.$refs.resamplesTable) {
                this.$refs.resamplesTable.doLayout();
            }
            if (this.$refs.modelDetailsTable) {
                this.$refs.modelDetailsTable.doLayout();
            }

            this.$nextTick(() => {
                // If we have selectedFeatureSetId preselect its matching row
                if (this.selectedFeatureSetId > 0) {
                    const selectedRow = list.filter((item) => item.resampleID === this.selectedFeatureSetId);
                    if (selectedRow.length === 1) {
                        this.$nextTick(() => {
                            if (this.$refs.resamplesTable) {
                                this.$refs.resamplesTable.toggleRowSelection(selectedRow[0], true);
                            }
                            this.selectResample([], selectedRow[0], true);
                        });
                    }
                }
            });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss">
.datasetsTab-container {
    /* Mark active tab in bold */
    .el-tabs--card > .el-tabs__header .el-tabs__item.is-active {
        font-weight: bold;
    }

    .card-header-flex {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
    }

    .card_intro {
        line-height: 1.4;
        font-weight: 500;
    }

    .models_actions_wrap {
        flex: 0 1 350px;
        max-width: 100%;
        min-width: 0;
    }

    .models_actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        max-width: 100%;

        .classes-select {
            width: 100%;
            max-width: 350px;
            min-width: 0;
        }
    }

    .el-table__expanded-cell[class*="cell"] {
        padding: 5px 0;
    }

    .el-table .warning-row {
        background: oldlace;
    }

    .el-table .success-row {
        background: #f0f9eb;
    }

    .flud-selects {
        width: 100%;
    }
}

@media only screen and (max-width: 767px) {
    .datasetsTab-container {
        .models_actions_wrap {
            flex: 1 1 100%;
            width: 100%;
        }
        .models_actions {
            justify-content: flex-start;
            width: 100%;

            .classes-select {
                max-width: 100%;
            }
        }
    }
}
</style>
