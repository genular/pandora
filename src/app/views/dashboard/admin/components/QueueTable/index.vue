<template>
    <div class="queue-list-container" v-loading="queueListLoading" :element-loading-text="$t('globals.page_loading')">
        <div class="filter-container queue-filter-container">
            <el-input @keyup.enter.native="handleFilter" class="filter-item queue-search-input" :placeholder="$t('views.dashboard.admin.components.QueueTable.filters.queue_id.placeholder')" size="small" clearable v-model="queueFilterQuery.queueID"></el-input>
            <el-select @change="handleFilter" size="small" class="filter-item queue-sort-select" v-model="queueFilterQuery.sort">
                <el-option v-for="item in sortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
            </el-select>
            <el-button class="filter-item queue-action-btn" size="small" type="primary" v-waves icon="el-icon-search" @click="handleFilter">
                {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.search") }}
            </el-button>
            <el-button class="filter-item queue-action-btn" size="small" type="primary" plain :loading="downloadLoading" v-waves icon="el-icon-download" @click="handleDownload">
                {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.export") }}
            </el-button>
            <el-button v-if="selectedQueueIDs.length > 0" :title="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')" class="filter-item" type="danger" size="small" v-waves icon="el-icon-delete" @click="handleOperationsMultiple('delete')"></el-button>
        </div>
        <!-- Queue Table -->
        <el-table :data="queueList" ref="queueTable" :empty-text="$t('views.dashboard.admin.components.QueueTable.table.no_data')" row-key="queueID" stripe :border="true" :size="isMobile ? 'mini' : 'small'" fit class="queue-list-container-table" highlight-current-row @current-change="selectWorkingQueueID" @selection-change="selectQueueSelection" :row-class-name="queueTableRowClassName" style="width: 100%">
            <el-table-column type="selection" reserve-selection width="42" :fixed="isMobile ? false : true"></el-table-column>
            <el-table-column align="center" :label="$t('views.dashboard.admin.components.QueueTable.table.header.queue_id')" :show-overflow-tooltip="true" width="65">
                <template slot-scope="scope">
                    <span>{{ scope.row.queueID }}</span>
                </template>
            </el-table-column>
            <el-table-column align="left" min-width="180" :label="$t('views.dashboard.admin.components.QueueTable.table.header.queue_name')" :show-overflow-tooltip="true" prop="queueName" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <div class="queue-name-cell">
                        <span class="queue-name" :title="scope.row.queueName" v-show="!scope.row.edit['queueName']">
                            {{ scope.row.queueName }}
                        </span>
                        <div v-if="typeof scope.row.edit['queueName'] !== 'undefined'" class="queue-name-editor">
                            <!-- update users_files.display_filename -->
                            <el-input size="mini" v-model="scope.row.queueName" v-show="scope.row.edit['queueName']"></el-input>
                            <el-button size="mini" @click.stop="editTableField(scope.row, 'queueName')" :icon="scope.row.edit['queueName'] ? 'el-icon-check' : 'el-icon-edit'" circle></el-button>
                        </div>
                    </div>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="135" :label="$t('views.dashboard.admin.components.QueueTable.table.header.created')" :show-overflow-tooltip="true" prop="created" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span>{{ scope.row.created | parseTime("{y}-{m}-{d} {h}:{i}") }}</span>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="142" :label="$t('views.dashboard.admin.components.QueueTable.table.header.queueProcessingTime')" :show-overflow-tooltip="true" prop="queueProcessingTime" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span v-if="scope.row.queueProcessingTime">{{ scope.row.queueProcessingTime | millisecondsToStr }}</span>
                    <span v-else>N/A</span>
                </template>
            </el-table-column>
            <el-table-column align="center" class-name="status-col" :label="$t('views.dashboard.admin.components.QueueTable.table.header.status')" :show-overflow-tooltip="true" min-width="156" prop="status" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <el-tag :type="statusFilter(scope.row.status, 'class')">
                        {{ statusFilter(scope.row.status, "value") }}
                        <small>({{ computeProgressPercent(scope.row) }}%)</small>
                    </el-tag>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="118" :label="$t('views.dashboard.admin.components.QueueTable.table.header.extraction.title')" prop="queueExtraction" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span v-if="scope.row.queueExtraction < 1">
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.no") }}
                    </span>
                    <span v-else>
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.yes") }}
                    </span>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="126" :label="$t('views.dashboard.admin.components.QueueTable.table.header.sparsity')" prop="sparsity" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span v-if="scope.row.sparsity < 0.5">
                        <span class="el-icon-success"></span>
                        {{ Math.round(scope.row.sparsity * 100).toFixed(0) }}%
                    </span>
                    <span v-else-if="scope.row.sparsity >= 0.5 && scope.row.sparsity < 0.75">
                        <span class="el-icon-warning"></span>
                        {{ Math.round(scope.row.sparsity * 100).toFixed(0) }}%
                    </span>
                    <span v-else>
                        <span class="el-icon-error"></span>
                        {{ Math.round(scope.row.sparsity * 100).toFixed(0) }}%
                    </span>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="120" :label="$t('views.dashboard.admin.components.QueueTable.table.header.resamples')" prop="resamplesTotal" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span>{{ scope.row.resamplesTotal }}</span>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="148" :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsTotal')" prop="modelsTotal" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span>{{ scope.row.modelsTotal }} / {{ (scope.row.packages ? scope.row.packages.length : 0) * (scope.row.resamplesTotal || 0) }}</span>
                </template>
            </el-table-column>
            <el-table-column align="center" min-width="152" :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsSuccess')" prop="modelsSuccess" :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                ">
                <template slot-scope="scope">
                    <span>{{ scope.row.modelsSuccess }}</span>
                </template>
            </el-table-column>
            <el-table-column class-name="settings" :fixed="isCompact ? false : 'right'" :label="$t('views.dashboard.admin.components.QueueTable.table.header.operations')" width="164" align="center">
                <template slot-scope="scope">
                    <div class="queue-ops-group">
                        <el-button size="mini" :title="$t('views.dashboard.admin.components.QueueTable.table.operations.info.title')" type="success" plain circle icon="el-icon-info" @click.stop="handleOperations('info', scope.row)"></el-button>
                        <el-button size="mini" :title="$t('views.dashboard.admin.components.QueueTable.table.operations.download.title')" type="success" circle icon="el-icon-download" @click.stop="handleOperations('download', scope.row)"></el-button>
                        <el-button size="mini" :title="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')" type="danger" circle icon="el-icon-delete" @click.stop="handleOperations('delete', scope.row)"></el-button>
                        <el-button size="mini" :title="$t('views.dashboard.admin.components.QueueTable.table.operations.pause.title')" type="warning" plain circle icon="el-icon-refresh" disabled @click.stop="handleOperations('toggle', scope.row)"></el-button>
                    </div>
                </template>
            </el-table-column>
        </el-table>
        <div class="pagination-container">
            <el-pagination background :small="isMobile" @size-change="handleSizeChange" @current-change="handleCurrentChange" :current-page.sync="queueFilterQuery.page" :page-sizes="[10, 20, 30, 50]" :page-size="queueFilterQuery.limit" :layout="paginationLayout" :total="queueTotalItems || 0"></el-pagination>
        </div>
        <!-- Queue Details Info Dialog -->
        <el-dialog :visible.sync="dialogQueueDetails" :before-close="closeQueueDetailsDialog" :width="isCompact ? '96%' : '78%'" append-to-body center custom-class="queue-details-dialog">
            <span slot="title" class="queue-details-header">
                <el-row :gutter="12" align="top" style="line-height: 32px; padding-right: 28px;">
                    <el-col :xs="24" :md="12" style="text-align: left">
                        <span>{{ $t("views.dashboard.admin.components.QueueTable.dialog.title") }}</span>
                    </el-col>
                    <el-col :xs="24" :md="12" style="text-align: right" v-if="performaceVariables[selectedResampleIDsHash]">
                        <el-select style="width: 100%" v-model="selectedPerformace" multiple filterable size="medium" :placeholder="$t('globals.performanceVariables.placeholder')">
                            <el-option v-for="item in performaceVariables[selectedResampleIDsHash]" :key="item" :value="item" :label="$t(['globals.performanceVariables.options.', item, '.title'].join(''))">
                                <span>{{ $t("globals.performanceVariables.options." + item + ".title") }}</span>
                            </el-option>
                        </el-select>
                    </el-col>
                </el-row>
                <div class="queue-id-badges">
                    <el-button style="cursor: copy" type="success" plain round class="animated flipInX" size="mini">
                        {{ $t("views.dashboard.admin.components.QueueTable.dialog.selected_queue_id") }}: {{ selectedQueueID }}
                    </el-button>
                    <el-button style="cursor: copy" type="success" plain round class="animated flipInX" size="mini">
                        {{ $t("views.dashboard.admin.components.QueueTable.dialog.selected_resamples_ids") }}: {{ selectedResampleIDs.join(", ") }}
                    </el-button>
                </div>
            </span>
            <span>
                <!-- Resample data -->
                <el-row align="top">
                    <el-col :span="24">
                        <el-table ref="resamplesDetailsTable" :data="resamplesList[selectedQueueID]" :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')" @selection-change="getDatasetResamplesModels" row-key="resampleID" :border="true" fit style="width: 100%" :size="isMobile ? 'mini' : 'small'" :max-height="isMobile ? 190 : 220">
                            <el-table-column type="selection" reserve-selection width="42" :fixed="isMobile ? false : true"></el-table-column>
                            <el-table-column align="center" min-width="122" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.resample_id')" prop="resampleID" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span>{{ scope.row.resampleID }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="148" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.processingTime')" prop="processing_time" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.processing_time">{{ scope.row.processing_time | millisecondsToStr }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" align="center" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.title')" width="78">
                                <template slot-scope="scope">
                                    <div v-if="scope.row.dataSource === 1">
                                        <el-tooltip class="item" effect="dark" placement="top-start">
                                            <div slot="content">{{ $t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.initial") }}</div>
                                            <span class="el-icon-more"></span>
                                        </el-tooltip>
                                    </div>
                                    <div v-else-if="scope.row.dataSource === 2">
                                        <el-tooltip class="item" effect="dark" placement="top-start">
                                            <div slot="content">Original RFE</div>
                                            <span class="el-icon-more"></span>
                                        </el-tooltip>
                                    </div>
                                    <div v-else>
                                        <el-tooltip class="item" effect="dark" placement="top-start">
                                            <div slot="content">{{ $t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.predicted") }}</div>
                                            <span class="el-icon-more-outline"></span>
                                        </el-tooltip>
                                    </div>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="132" prop="samplesTotal" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples')" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.samplesTotal">{{ scope.row.samplesTotal }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="132" prop="featuresTotal" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_features')" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.featuresTotal">{{ scope.row.featuresTotal }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="178" prop="samplesTraining" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples_training')" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.samplesTraining">{{ scope.row.samplesTraining }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="172" prop="samplesTesting" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples_testing')" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.samplesTesting">{{ scope.row.samplesTesting }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="168" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_models_processed')" prop="modelsTotal" :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                ">
                                <template slot-scope="scope">
                                    <span>{{ scope.row.modelsTotal }}</span>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-col>
                </el-row>
                <!-- Model Details data -->
                <el-row style="margin-top: 12px;">
                    <el-col :span="24">
                        <el-table ref="modelDetailsTable" v-loading="modelsListLoading" @sort-change="
                                ({ column, prop, order }) => {
                                    deepSort({ column, prop, order }, 'modelsList', null, null, null);
                                }
                            " :data="modelsList" :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')" :row-class-name="modelDetailsTableRowClassName" row-key="modelID" style="width: 100%" :max-height="isMobile ? 260 : 320" :size="isMobile ? 'mini' : 'small'">
                            <el-table-column :fixed="isMobile ? false : true" align="center" width="50" prop="status" :filters="[
                                    { text: 'Failed', value: 0 },
                                    { text: 'Success', value: 1 },
                                ]" :filter-method="filterModelStatus" filter-placement="bottom-end">
                                <template slot-scope="scope">
                                    <div v-if="scope.row.status > 0"><span class="el-icon-success"></span></div>
                                    <div v-else>
                                        <el-tooltip class="item" effect="dark" placement="top-start">
                                            <div slot="content">
                                                {{ $t("views.dashboard.admin.components.QueueTable.dialog.models_table.header.status.options.error") }}:
                                                {{ scope.row.error }}
                                            </div>
                                            <span class="el-icon-warning"></span>
                                        </el-tooltip>
                                    </div>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" width="115" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.resample_id')">
                                <template slot-scope="scope">
                                    <span>{{ scope.row.resampleID }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" width="115" :label="$t('views.dashboard.admin.components.QueueTable.dialog.models_table.header.model_id')">
                                <template slot-scope="scope">
                                    <span>{{ scope.row.modelID }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="left" min-width="150" prop="modelName" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.models_table.header.analasys_method')">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.modelName">{{ scope.row.modelName }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column align="center" min-width="120" prop="training_time" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.models_table.header.processing_time')">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.training_time">{{ scope.row.training_time | millisecondsToStr }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column min-width="115" v-for="(performanceItem, performanceIndex) in selectedPerformace" :prop="'performance|' + performanceItem" :key="performanceItem + '_' + performanceIndex" :label="$t(['globals.performanceVariables.options.', performanceItem, '.title'].join(''))" sortable="custom" @sort-orders="['ascending', 'descending']">
                                <template slot-scope="scope">
                                    <span v-if="typeof scope.row.performance !== 'undefined' && scope.row.performance[performanceItem]">
                                        {{ scope.row.performance[performanceItem] }}
                                    </span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-col>
                </el-row>
            </span>
        </el-dialog>
    </div>
</template>
<script>
import {
    fetchQueueList as apiFetchQueueList,
    updateQueueName as apiUpdateQueueName,
    fetchQueueResamples as ApiFetchQueueResamples,
    fetchResampleModels as ApiFetchResampleModels,
    deleteDatasetQueueTask as ApiDeleteDatasetQueueTask,
    genarateFileDownloadLink as ApiGenarateFileDownloadLink,
} from "@/api/backend";

import waves from "@/directive/waves";

import { md5String } from "@/utils";
import { parseTime } from "@/filters";
import { sortAlphaNum } from "@/utils/helpers.js";
import { downloadItemsTemplate } from "@/utils/templates.js";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "QueueTable",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    data() {
        return {
            queueList: [],
            queueListHash: "",
            dialogQueueDetails: false,
            queueListLoading: true,

            resamplesList: [],

            selectedResampleIDs: [],
            selectedResampleIDsHash: "",
            // Array of objects holding all models for selected resamples
            modelsList: [],
            modelsListLoading: false,

            performaceVariables: [],
            selectedPerformace: [],
            // Timer to update queue table
            updateInterval: null,
            queueTotalItems: null,
            queueFilterQuery: {
                page: 1,
                limit: 20,
                queueID: undefined,
                sort: "+",
            },
            sortOptions: [{
                    label: this.$t("views.dashboard.admin.components.QueueTable.filters.queue_id.sorting.ascending"),
                    key: "+",
                },
                {
                    label: this.$t("views.dashboard.admin.components.QueueTable.filters.queue_id.sorting.descending"),
                    key: "-",
                },
            ],

            downloadLoading: false,
        };
    },
    computed: {
        selectedQueueIDs: {
            get() {
                return this.$store.getters.pandoraExplorationQueueIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationQueueIDs", value);
            },
        },
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            },
        },
    },
    mounted() {
        // Initial Items request
        if (this.queueListHash === "") {
            this.selectedQueueIDs = [];
            this.getDatasetQueueList();
        }
        // Set the timer to get new data each 60 seconds
        if (this.updateInterval === null) {
            this.updateInterval = setInterval(
                function() {
                    this.getDatasetQueueList();
                }.bind(this),
                10000
            );
        }
    },
    beforeDestroy: function() {
        clearInterval(this.updateInterval);
        this.updateInterval = null;
    },
    methods: {
        queueTableRowClassName({ row, rowIndex }) {
            // Base class for all rows
            const baseClass = 'queue-row';

            // Determine additional class based on status using a switch statement for clarity
            let statusClass = '';
            switch (row.status) {
                case 0: // Created
                    statusClass = 'created-row';
                    break;
                case 1: // User confirmed - and resamples active
                    statusClass = 'confirmed-active-row';
                    break;
                case 2: // User canceled - Inactive
                    statusClass = 'canceled-inactive-row';
                    break;
                case 3: // Marked for processing - cron job must pick it up
                    statusClass = 'marked-processing-row';
                    break;
                case 4: // R Processing
                    statusClass = 'processing-row';
                    break;
                case 5: // R Finished - Success
                    statusClass = 'success-row';
                    break;
                case 6: // R Finished - Errors
                    statusClass = 'error-row';
                    break;
                case 7: // User Paused
                    statusClass = 'paused-row';
                    break;
                case 8: // User resumed
                    statusClass = 'resumed-row';
                    break;
                default:
                    statusClass = 'unknown-status-row';
                    break;
            }

            if ([4, 5, 6].includes(row.status) && row.modelsSuccess > 0) {
                statusClass += ' models-success';
            }
            // Combine base class with status class
            return `${baseClass} ${statusClass}`;
        },

        /**
         * Update value in the table
         * @param  {[type]} row        [description]
         * @param  {[type]} columnName [description]
         * @return {[type]}            [description]
         */
        editTableField(row, columnName) {
            const clickAction = (row.edit[columnName] = !row.edit[columnName]);
            const fieldValue = row[columnName];

            if (clickAction === false) {
                if (fieldValue !== null && fieldValue.length > 0) {
                    this.queueListLoading = true;
                    apiUpdateQueueName({ updateID: row["queueID"], updateAction: columnName, updateValue: fieldValue })
                        .then((response) => {
                            this.queueListLoading = false;
                            this.$message({
                                type: response.data.success ? "success" : "error",
                                message: response.data.success ? this.$t("globals.messages.success") : this.$t("globals.messages.failed"),
                            });
                        })
                        .catch((error) => {
                            console.log(error);
                            this.queueListLoading = false;
                        });
                } else {
                    console.log("Name is too sort!");
                }
            }
        },

        /**
         * Used to render header filters on 1st main datasets table
         * @param  {[type]} h              [description]
         * @param  {[type]} options.column [description]
         * @param  {[type]} options.store  [description]
         * @param  {[type]} tableReference [description]
         * @return {[type]}                [description]
         */
        renderHeader(h, { column, store }, tableReference) {
            // console.log("====> renderHeader for: " + tableReference);
            let element = column.label;

            if (typeof column.property !== "undefined") {
                let sortable = "";
                if (column.sortable) {
                    sortable = "-sortable";
                }
                element = h("span", { class: "custom-table-header-labels" + sortable }, [
                    h("span", { class: "custom-table-header-labels-text" }, [
                        h(
                            "el-tooltip", {
                                props: { content: column.label, placement: "top" },
                            },
                            [h("span", { class: "custom-table-header-text-" + column.property }, column.label)]
                        ),
                    ]),
                ]);
                element.fnScopeId = this.$options._scopeId;
                element.fnContext = this;
            }
            return element;
        },
        // Called when user closed queue details Dialog
        closeQueueDetailsDialog(done) {
            console.log("closeQueueDetailsDialog: " + this.selectedResampleIDs);
            // Reset if any resample was selected on some previous screen
            // Reset resamples
            this.selectedResampleIDs = [];
            this.$refs.resamplesDetailsTable.setCurrentRow();
            this.$refs.resamplesDetailsTable.clearSelection();
            // Reset models
            this.selectedPerformace = [];
            // Close dialog
            this.dialogQueueDetails = false;

            done();
        },
        deepSort({ column, prop, order }, dataArray, dataArrayID, dataProp, dataPropID) {
            if (prop !== null && prop.startsWith("performance")) {
                const pref = prop.split("|")[1];
                let arrayData = [];

                if (dataArrayID !== null) {
                    arrayData = this[dataArray][this[dataArrayID]];
                } else if (dataProp !== null && dataPropID === null) {
                    arrayData = this[dataArray][dataProp];
                } else if (dataProp !== null && dataPropID !== null) {
                    arrayData = this[dataArray][dataProp][this[dataPropID]];
                } else {
                    arrayData = this[dataArray];
                }

                let arraySorted = arrayData.sort(function(obj1, obj2) {
                    if (typeof obj1.performance !== "undefined" && typeof obj2.performance !== "undefined") {
                        // Ascending
                        return obj1.performance[pref] - obj2.performance[pref];
                    } else if (typeof obj1.performance === "undefined" && typeof obj2.performance !== "undefined") {
                        return -1;
                    } else {
                        return 1;
                    }
                });

                if (order === "descending") {
                    arraySorted = arraySorted.reverse();
                }

                if (dataArrayID !== null) {
                    this[dataArray][this[dataArrayID]] = arraySorted;
                } else if (dataProp !== null && dataPropID === null) {
                    this[dataArray][dataProp] = arraySorted;
                } else if (dataProp !== null && dataPropID !== null) {
                    this[dataArray][dataProp][this[dataPropID]] = arraySorted;
                } else {
                    this[dataArray] = arraySorted;
                }
            }
        },
        handleOperationsMultiple(clickAction) {
            this.handleOperations(clickAction, { queueID: this.selectedQueueIDs });
        },
        handleOperations(clickAction, rowInfo) {
            if (clickAction === "download" || clickAction === "delete") {
                if (clickAction === "download") {
                    this.queueListLoading = true;
                    ApiGenarateFileDownloadLink({ downloadType: "queue", recordID: rowInfo.queueID })
                        .then((response) => {
                            if (response.data.success === true && response.data.message.length > 0) {
                                this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                                    dangerouslyUseHTMLString: true,
                                    callback: (action) => {},
                                });
                            } else {
                                console.log(response.data);
                            }
                            this.queueListLoading = false;
                        })
                        .catch((error) => {
                            console.log(error);
                            this.queueListLoading = false;
                        });
                } else if (clickAction === "delete") {
                    // 0 Created
                    // 1 User confirmed - and resamples active
                    // 2 User canceled - Inactive
                    // 3 Marked for processing - cron job must pick it up
                    // 4 R Processing
                    // 5 R Finished - Sucess
                    // 6 R Finished - Errors
                    // 7 User Paused
                    // 8 User resumed
                    if (rowInfo.status === 4) {
                        this.$message({
                            message: this.$t("views.dashboard.admin.components.QueueTable.messages.in_progress"),
                            type: "warning",
                        });
                    } else {
                        const queueID = rowInfo.queueID;

                        this.$confirm(
                                this.$t("views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.description"),
                                this.$t("views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.title"), {
                                    type: "warning",
                                }
                            )
                            .then((_) => {
                                if (this.$config.isDemoServer) {
                                    this.$message({
                                        type: "warning",
                                        message: this.$t("globals.demo_server.function_disabled"),
                                    });
                                    return;
                                }
                                this.queueListLoading = true;

                                ApiDeleteDatasetQueueTask({ queueID: queueID })
                                    .then((response) => {
                                        this.$message({
                                            type: "success",
                                            message: this.$t("globals.messages.success"),
                                        });
                                        this.queueListLoading = false;

                                        this.$nextTick(() => {
                                            // Force update of the table
                                            this.queueListHash = "";
                                            this.getDatasetQueueList();
                                            this.$refs.queueTable.doLayout()
                                        });

                                        console.log(response);
                                    })
                                    .catch((error) => {
                                        this.queueListLoading = false;
                                        console.log(error);
                                    });
                            })
                            .catch((_) => {
                                this.$message({
                                    type: "info",
                                    message: this.$t("globals.messages.canceled"),
                                });
                            });
                    }
                }
            } else if (clickAction === "info") {
                const queueID = rowInfo.queueID;
                if (this.canSelectQueue(rowInfo) === true) {
                    this.getDatasetResamples(queueID, rowInfo.status);
                } else {
                    this.$message({
                        message: this.$t("views.dashboard.admin.components.QueueTable.messages.in_progress"),
                        type: "warning",
                    });
                }
            } else if (clickAction === "toggle") {
                const queueID = rowInfo.queueID;
                console.log(rowInfo.queueID);
                console.log(rowInfo.status);
            }
        },
        statusFilter(status, type) {
            // 0 Created
            // 1 User confirmed - and resamples active
            // 2 User canceled - Inactive
            // 3 Marked for processing - cron job must pick it up
            // 4 R Processing
            // 5 R Finished - Sucess
            // 6 R Finished - Errors
            // 7 User Paused
            // 8 User resumed
            const statusMap = {
                0: {
                    class: "success",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.0"),
                }, // User created
                1: {
                    class: "info",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.1"),
                }, // User confirmed waiting to process
                2: {
                    class: "warning",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.2"),
                }, // User canceled
                3: {
                    class: "danger",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.3"),
                }, // Processing
                4: {
                    class: "info",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.4"),
                },
                5: {
                    class: "success",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.5"),
                }, // Finished
                6: {
                    class: "danger",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.6"),
                }, // Finished
                7: {
                    class: "success",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.7"),
                }, // Paused
                8: {
                    class: "danger",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.8"),
                }, // Resumed
            };
            return statusMap[status][type];
        },
        computeProgressPercent(row) {
            const pkgCount = row && Array.isArray(row.packages) ? row.packages.length : 0;
            const resamples = row && row.resamplesTotal ? Number(row.resamplesTotal) : 0;
            const denom = pkgCount * resamples;
            if (!denom || denom <= 0) {
                return 0;
            }
            const pct = Math.round(((Number(row.modelsTotal) || 0) / denom) * 100);
            return isFinite(pct) ? pct : 0;
        },
        getDatasetQueueList() {
            // Display loading only for initial request
            if (this.queueListHash === "") {
                this.queueListLoading = true;
            }

            apiFetchQueueList(this.queueFilterQuery)
                .then((response) => {
                    // Make sure response.data and response.data.message are valid
                    const queueData = response && response.data ? response.data.message : undefined;

                    if (!queueData || !queueData.queueList) {
                        // If we do not have the data shape we expect, handle it gracefully:
                        console.warn("No queue data or queueList found in response.");
                        // You could set a default or return early
                        this.queueListLoading = false;
                        return;
                    }

                    // If the data is valid, proceed as usual
                    const queueListHash = md5String(JSON.stringify(queueData));
                    if (this.queueListHash !== queueListHash) {
                        this.queueListHash = queueListHash;
                        this.queueList = queueData.queueList;
                        this.queueTotalItems = queueData.queueTotalItems;
                    }

                    // Turn off the loading indicator if it was on
                    if (this.queueListLoading === true) {
                        this.queueListLoading = false;
                    }
                })
                .catch((error) => {
                    console.log("==> Cannot get dashboard queue stats: " + error);
                    this.queueListLoading = false;
                });
        },
        getDatasetResamples(pqid, status) {
            if (status >= 3) {
                this.dialogQueueDetails = false;
                if (typeof this.resamplesList[pqid] !== "undefined") {
                    this.selectedQueueID = pqid;
                    this.dialogQueueDetails = true;
                } else {
                    ApiFetchQueueResamples({ queueIDs: [pqid] })
                        .then((response) => {
                            if (response.data.success === true) {
                                this.selectedQueueID = pqid;
                                this.resamplesList[pqid] = response.data.message;
                                this.dialogQueueDetails = true;
                                // Toggle selection status of first row
                                this.$nextTick(() => {
                                    if (!this.$refs.resamplesDetailsTable) {
                                        return;
                                    }
                                    this.resamplesList[pqid].forEach((resampleRow, resampleIndex) => {
                                        if (resampleIndex === 0) {
                                            this.$refs.resamplesDetailsTable.toggleRowSelection(resampleRow);
                                        }
                                    });
                                    this.$refs.resamplesDetailsTable.doLayout();
                                });
                            } else {
                                this.$message({
                                    message: this.$t("globals.errors.request_general"),
                                    type: "error",
                                    duration: 5000,
                                    showClose: true,
                                });
                                console.log(response.data);
                            }
                        })
                        .catch((error) => {
                            console.log(error);
                        });
                }
            } else {
                console.log(status);
            }
        },
        getDatasetResamplesModels(selection) {
            this.selectedResampleIDs = selection.map((selectionItem) => {
                return selectionItem.resampleID;
            });

            const resamplesIDsHash = md5String(JSON.stringify(this.selectedResampleIDs));

            if (this.selectedResampleIDs.length !== 0) {
                this.modelsListLoading = true;
                ApiFetchResampleModels({ resampleIDs: this.selectedResampleIDs, measurements: [] })
                    .then((response) => {
                        if (response.data.success === true) {
                            // Save performance vars on first run
                            if (typeof this.performaceVariables[resamplesIDsHash] === "undefined") {
                                this.performaceVariables[resamplesIDsHash] = response.data.data.performaceVariables;
                            }

                            // Preselect if nothing selected.. eg. first run
                            if (this.selectedPerformace.length < 1) {
                                this.selectedPerformace = ["Accuracy"];
                            }
                            this.$nextTick(() => {
                                this.modelsList = response.data.data.modelsList;
                                if (this.$refs.modelDetailsTable) {
                                    this.$refs.modelDetailsTable.doLayout();
                                }
                            });
                        } else {
                            this.$message({
                                message: this.$t("globals.errors.request_general"),
                                type: "error",
                                duration: 5000,
                                showClose: true,
                            });
                            console.log(response.data);
                        }
                        this.selectedResampleIDsHash = resamplesIDsHash;
                        this.modelsListLoading = false;
                    })
                    .catch((error) => {
                        console.log(error);
                        this.modelsListLoading = false;
                    });
            } else {
                // Everything is deselected clear leftovers
                this.modelsList = [];
                this.performaceVariables = [];
                this.selectedPerformace = [];
                this.selectedResampleIDsHash = resamplesIDsHash;
            }
        },
        filterModelStatus(value, row) {
            return row.status === value;
        },
        canSelectQueue(row, index) {
            return true;
        },
        selectWorkingQueueID(row) {
            if (row !== null) {
                this.selectedQueueID = row.queueID;
            }
        },
        selectQueueSelection(selection) {
            this.selectedQueueIDs = selection.map((item) => item.queueID);
        },
        modelDetailsTableRowClassName({ row, rowIndex }) {
            if (row.status === 0) {
                return "warning-row";
            } else {
                return "success-row";
            }
        },
        handleFilter() {
            this.queueFilterQuery.page = 1;
            this.getDatasetQueueList();
        },
        handleSizeChange(val) {
            this.queueFilterQuery.limit = val;
            this.getDatasetQueueList();
        },
        handleCurrentChange(val) {
            this.queueFilterQuery.page = val;
            this.getDatasetQueueList();
        },
        handleDownload() {
            this.downloadLoading = true;
            import("@/vendor/Export2Excel").then((excel) => {
                const tHeader = ["queueID", "created", "modelsSuccess", "modelsTotal", "queueExtraction", "queueProcessingTime", "resamplesTotal", "sparsity", "status"];
                const filterVal = ["queueID", "created", "modelsSuccess", "modelsTotal", "queueExtraction", "queueProcessingTime", "resamplesTotal", "sparsity", "status"];
                const data = this.formatJson(filterVal, this.queueList);
                excel.export_json_to_excel(tHeader, data, "table-list");
                this.downloadLoading = false;
            });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "created") {
                        return parseTime(v[j]);
                    } else {
                        return v[j];
                    }
                })
            );
        },
    },
    watch: {
        selectedQueueID: function(newVal, oldVal) {
            if (newVal === "" && this.$refs.queueTable) {
                this.$refs.queueTable.setCurrentRow();
            }
        },

        selectedPerformace: function(newVal, oldVal) {
            this.$nextTick(() => {
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            });
        },
    },
};

</script>
<style rel="stylesheet/scss" lang="scss">
.queue-list-container {
    .queue-filter-container {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;

        .filter-item {
            margin: 0 !important;
        }

        .queue-search-input {
            width: 300px;
            max-width: 100%;
            flex: 0 1 300px;
        }

        .queue-sort-select {
            width: 150px;
            flex: 0 0 auto;
        }
    }

    .queue-name-cell {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        min-width: 0;
    }

    .queue-name-editor {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
    }

    .queue-list-container-table {
        .queue-name {
            line-height: 28px;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
            min-width: 0;
            flex: 1 1 auto;
        }

        /* Base styling for all rows */
        .queue-row {
            border-bottom: 1px solid #e0e0e0; // Light grey border for separation
            transition: background-color 0.3s ease; // Smooth transition for hover effects

            &:hover {
                background-color: #f5f5f5; // Lighter grey on hover
            }
        }

        // Specific status styles using nested rules for clarity and maintainability
        $success-color: #2a662a;
        $error-color: #d32f2f;

        .queue-row {
            &.created-row {
                background-color: #e7f4ff;
            }

            // Very light blue for created rows
            &.confirmed-active-row {
                background-color: #d9f7be;
            }

            // Soft green for active confirmations
            &.canceled-inactive-row {
                background-color: #ffdce0;
            }

            // Light pink for canceled
            &.marked-processing-row {
                background-color: #fff5c4;
            }

            // Light yellow for pending processing
            &.processing-row {
                background-color: #cceeff;
            }

            // Lighter blue for processing
            &.success-row {
                background-color: #e6ffed; // Light green for success
                color: $success-color; // Darker green text for better contrast and readability
                cursor: pointer; // Change cursor to pointer on hover for better UX
            }

            &.error-row {
                background-color: #ffebee; // Very light red for errors
                color: $error-color; // Dark red text for visibility
            }

            &.paused-row {
                background-color: #fef7e0;
            }

            // Pale yellow for paused
            &.resumed-row {
                background-color: #e0f7ff;
            }

            // Very light cyan for resumed
            &.unknown-status-row {
                background-color: #e0e0e0;
            }

            // Grey indicating an unknown status
        }
    }

    .el-dialog__body {
        padding: 0 20px;
    }
}

.el-table .warning-row {
    background-color: rgba(53, 34, 74, 0.05);
}

.el-table .success-row {
    background-color: #ffffff;
}

.queue-list-container .el-icon-success,
.queue-details-dialog .el-icon-success {
    color: #67c23a;
}

.queue-list-container .el-icon-warning,
.queue-details-dialog .el-icon-warning {
    color: #e3006e;
}

.queue-details-dialog {
    .el-dialog__body {
        padding: 10px 20px 20px;
    }

    .queue-id-badges {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        padding-top: 12px;

        .el-button {
            margin-left: 0 !important;
            white-space: normal;
            text-align: left;
            word-break: break-word;
            max-width: 100%;
        }
    }
}

.queue-ops-group {
    display: inline-flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: center;
    gap: 5px;

    .el-button {
        margin-left: 0 !important;
        padding: 6px !important;
    }
}

@media (max-width: 767px) {
    .queue-list-container {
        .queue-filter-container {
            gap: 6px;
            margin-bottom: 8px;

            .queue-search-input {
                flex: 1 1 calc(60% - 3px);
                min-width: 140px;
                width: auto;
            }

            .queue-sort-select {
                flex: 1 1 calc(40% - 3px);
                min-width: 105px;
                width: auto;
            }

            .queue-action-btn {
                flex: 1 1 calc(50% - 3px);
            }
        }
    }

    .queue-details-dialog {
        .el-dialog__header {
            padding: 12px 14px 6px;
            font-size: 15px;
        }

        .el-dialog__body {
            padding: 8px 12px 14px;
        }

        .queue-id-badges {
            justify-content: flex-start;
            padding-top: 8px;
            gap: 6px;
        }
    }
}

</style>
