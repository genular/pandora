<template>
    <div class="queue-list-container" v-loading="queueListLoading" :element-loading-text="$t('globals.page_loading')">
        <div class="filter-container queue-filter-container">
            <el-input
                @keyup.enter.native="handleFilter"
                @clear="handleFilter"
                class="filter-item queue-search-input"
                :placeholder="$t('views.dashboard.admin.components.QueueTable.filters.queue_id.placeholder')"
                size="small"
                clearable
                v-model="queueFilterQuery.queueID"
            ></el-input>
            <el-select @change="handleFilter" size="small" class="filter-item queue-sort-select" v-model="queueFilterQuery.sort">
                <el-option v-for="item in sortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
            </el-select>
            <el-button class="filter-item queue-action-btn" size="small" type="primary" v-waves icon="el-icon-search" @click="handleFilter">
                {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.search") }}
            </el-button>
            <el-button
                class="filter-item queue-action-btn"
                size="small"
                plain
                :loading="manualRefreshing"
                icon="el-icon-refresh"
                :title="tOr('views.dashboard.admin.components.QueueTable.filters.buttons.refresh', 'Refresh')"
                @click="handleManualRefresh"
            >
                {{ tOr("views.dashboard.admin.components.QueueTable.filters.buttons.refresh", "Refresh") }}
            </el-button>
            <el-button class="filter-item queue-action-btn" size="small" type="primary" plain :loading="downloadLoading" v-waves icon="el-icon-download" @click="handleDownload">
                {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.export") }}
            </el-button>
            <el-button
                v-if="selectedQueueIDs.length > 0"
                :title="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                class="filter-item"
                type="danger"
                size="small"
                v-waves
                icon="el-icon-delete"
                @click="handleOperationsMultiple('delete')"
            >{{ selectedQueueIDs.length }}</el-button>
            <div class="queue-toolbar-right">
                <span v-if="lastUpdatedLabel" class="queue-poll-status" :class="{ 'is-live': hasActiveQueueTasks }" :title="pollStatusTooltip">
                    <span class="poll-dot" aria-hidden="true"></span>
                    <span>{{ lastUpdatedLabel }}</span>
                </span>
                <slot name="toolbar-extra"></slot>
            </div>
        </div>
        <!-- Queue Table -->
        <el-table
            :data="queueList"
            ref="queueTable"
            :empty-text="emptyTableText"
            row-key="queueID"
            stripe
            :border="true"
            :size="isMobile ? 'mini' : 'small'"
            fit
            class="queue-list-container-table"
            highlight-current-row
            @current-change="selectWorkingQueueID"
            @selection-change="selectQueueSelection"
            :row-class-name="queueTableRowClassName"
            style="width: 100%"
        >
            <el-table-column type="selection" reserve-selection width="42" :fixed="isMobile ? false : true"></el-table-column>
            <el-table-column align="center" :label="$t('views.dashboard.admin.components.QueueTable.table.header.queue_id')" :show-overflow-tooltip="true" width="65">
                <template slot-scope="scope">
                    <span>{{ scope.row.queueID }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="left"
                min-width="200"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.queue_name')"
                :show-overflow-tooltip="true"
                prop="queueName"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <div class="queue-name-cell">
                        <span class="queue-name" :title="scope.row.queueName" v-show="!(scope.row.edit && scope.row.edit.queueName)">
                            {{ scope.row.queueName }}
                        </span>
                        <div v-if="scope.row.edit && typeof scope.row.edit.queueName !== 'undefined'" class="queue-name-editor" :class="{ 'is-editing': scope.row.edit.queueName }" @click.stop>
                            <!-- update users_files.display_filename -->
                            <el-input
                                v-if="scope.row.edit.queueName"
                                size="mini"
                                v-model="scope.row.queueName"
                                :ref="'queueNameInput_' + scope.row.queueID"
                                @click.native.stop
                                @keyup.enter.native.stop="saveTableField(scope.row, 'queueName')"
                                @keyup.esc.native.stop="cancelTableFieldEdit(scope.row, 'queueName')"
                            ></el-input>
                            <el-button
                                v-if="!scope.row.edit.queueName"
                                size="mini"
                                :title="tOr('views.dashboard.admin.components.QueueTable.table.operations.rename.title', 'Rename task')"
                                :aria-label="tOr('views.dashboard.admin.components.QueueTable.table.operations.rename.title', 'Rename task')"
                                @click.stop="startTableFieldEdit(scope.row, 'queueName')"
                                icon="el-icon-edit"
                                circle
                            ></el-button>
                            <template v-else>
                                <el-button
                                    size="mini"
                                    type="success"
                                    plain
                                    :title="tOr('globals.buttons.save', 'Save')"
                                    :aria-label="tOr('globals.buttons.save', 'Save')"
                                    @click.stop="saveTableField(scope.row, 'queueName')"
                                    icon="el-icon-check"
                                    circle
                                ></el-button>
                                <el-button
                                    size="mini"
                                    type="info"
                                    plain
                                    :title="tOr('globals.buttons.cancel', 'Cancel')"
                                    :aria-label="tOr('globals.buttons.cancel', 'Cancel')"
                                    @click.stop="cancelTableFieldEdit(scope.row, 'queueName')"
                                    icon="el-icon-close"
                                    circle
                                ></el-button>
                            </template>
                        </div>
                    </div>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="135"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.created')"
                :show-overflow-tooltip="true"
                prop="created"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span>{{ scope.row.created | parseTime("{y}-{m}-{d} {h}:{i}") }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="142"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.queueProcessingTime')"
                :show-overflow-tooltip="true"
                prop="queueProcessingTime"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span v-if="scope.row.queueProcessingTime">{{ scope.row.queueProcessingTime | millisecondsToStr }}</span>
                    <span v-else>N/A</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                class-name="status-col"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.status')"
                :show-overflow-tooltip="true"
                min-width="164"
                prop="status"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <el-tag size="small" :type="statusFilter(scope.row.status, 'class')" class="queue-status-tag">
                        <span v-if="isActiveRunningStatus(scope.row.status)" class="status-pulse-dot" aria-hidden="true"></span>
                        <span>{{ statusFilter(scope.row.status, "value") }}</span>
                        <small v-if="shouldShowProgress(scope.row)"> ({{ computeProgressPercent(scope.row) }}%)</small>
                    </el-tag>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="118"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.extraction.title')"
                prop="queueExtraction"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span v-if="scope.row.queueExtraction < 1">
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.no") }}
                    </span>
                    <span v-else>
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.yes") }}
                    </span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="126"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.sparsity')"
                prop="sparsity"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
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
            <el-table-column
                align="center"
                min-width="120"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.resamples')"
                prop="resamplesTotal"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span>{{ scope.row.resamplesTotal }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="148"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsTotal')"
                prop="modelsTotal"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span>{{ scope.row.modelsTotal }} / {{ (scope.row.packages ? scope.row.packages.length : 0) * (scope.row.resamplesTotal || 0) }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="152"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsSuccess')"
                prop="modelsSuccess"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span>{{ scope.row.modelsSuccess }}</span>
                </template>
            </el-table-column>
            <el-table-column class-name="settings" :fixed="isCompact ? false : 'right'" :label="$t('views.dashboard.admin.components.QueueTable.table.header.operations')" width="192" align="center">
                <template slot-scope="scope">
                    <div class="queue-ops-group">
                        <el-button
                            v-if="Number(scope.row.status) === 5"
                            size="mini"
                            :title="tOr('views.dashboard.admin.components.QueueTable.table.operations.explore.title', 'Explore results')"
                            :aria-label="tOr('views.dashboard.admin.components.QueueTable.table.operations.explore.title', 'Explore results')"
                            type="success"
                            plain
                            circle
                            icon="el-icon-data-analysis"
                            @click.stop="handleOperations('explore', scope.row)"
                        ></el-button>
                        <el-button
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.info.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.info.title')"
                            type="success"
                            plain
                            circle
                            icon="el-icon-info"
                            @click.stop="handleOperations('info', scope.row)"
                        ></el-button>
                        <el-button
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.download.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.download.title')"
                            type="success"
                            circle
                            icon="el-icon-download"
                            @click.stop="handleOperations('download', scope.row)"
                        ></el-button>
                        <el-button
                            v-if="canPauseRow(scope.row)"
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.pause.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.pause.title')"
                            type="warning"
                            plain
                            circle
                            icon="el-icon-video-pause"
                            @click.stop="handleOperations('pause', scope.row)"
                        ></el-button>
                        <el-button
                            v-if="canResumeRow(scope.row)"
                            size="mini"
                            :title="tOr('views.dashboard.admin.components.QueueTable.table.operations.resume.title', 'Resume queue')"
                            :aria-label="tOr('views.dashboard.admin.components.QueueTable.table.operations.resume.title', 'Resume queue')"
                            type="primary"
                            plain
                            circle
                            icon="el-icon-video-play"
                            @click.stop="handleOperations('resume', scope.row)"
                        ></el-button>
                        <el-button
                            v-if="canCancelRow(scope.row)"
                            size="mini"
                            :title="tOr('views.dashboard.admin.components.QueueTable.table.operations.cancel.title', 'Cancel queue')"
                            :aria-label="tOr('views.dashboard.admin.components.QueueTable.table.operations.cancel.title', 'Cancel queue')"
                            type="danger"
                            plain
                            circle
                            icon="el-icon-close"
                            @click.stop="handleOperations('cancel', scope.row)"
                        ></el-button>
                        <el-button
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                            type="danger"
                            circle
                            icon="el-icon-delete"
                            @click.stop="handleOperations('delete', scope.row)"
                        ></el-button>
                    </div>
                </template>
            </el-table-column>
        </el-table>
        <div class="pagination-container">
            <el-pagination
                background
                :small="isMobile"
                @size-change="handleSizeChange"
                @current-change="handleCurrentChange"
                :current-page.sync="queueFilterQuery.page"
                :page-sizes="[10, 20, 30, 50]"
                :page-size="queueFilterQuery.limit"
                :layout="paginationLayout"
                :total="queueTotalItems || 0"
            ></el-pagination>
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
                    <el-button
                        style="cursor: copy"
                        type="success"
                        plain
                        round
                        size="mini"
                        :disabled="!hasMetricValue(selectedQueueID)"
                        :title="tOr('globals.buttons.copy', 'Click to copy')"
                        @click="copyBadgeText(selectedQueueID, $event)"
                    >
                        {{ $t("views.dashboard.admin.components.QueueTable.dialog.selected_queue_id") }}<template v-if="hasMetricValue(selectedQueueID)">: {{ selectedQueueID }}</template>
                    </el-button>
                    <el-button
                        style="cursor: copy"
                        type="success"
                        plain
                        round
                        size="mini"
                        :disabled="selectedResampleIDs.length === 0"
                        :title="tOr('globals.buttons.copy', 'Click to copy')"
                        @click="copyBadgeText(selectedResampleIDs.join(', '), $event)"
                    >
                        {{ $t("views.dashboard.admin.components.QueueTable.dialog.selected_resamples_ids") }}<template v-if="selectedResampleIDs.length > 0">: {{ selectedResampleIDs.join(", ") }}</template>
                    </el-button>
                </div>
            </span>
            <span>
                <!-- Resample data -->
                <el-row align="top">
                    <el-col :span="24">
                        <el-table
                            ref="resamplesDetailsTable"
                            v-loading="resamplesListLoading"
                            :data="currentQueueResamples"
                            :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')"
                            @selection-change="getDatasetResamplesModels"
                            row-key="resampleID"
                            :border="true"
                            fit
                            style="width: 100%"
                            :size="isMobile ? 'mini' : 'small'"
                            :max-height="isMobile ? 190 : 220"
                        >
                            <el-table-column type="selection" reserve-selection width="42" :fixed="isMobile ? false : true"></el-table-column>
                            <el-table-column
                                align="center"
                                min-width="122"
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.resample_id')"
                                prop="resampleID"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span>{{ scope.row.resampleID }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                align="center"
                                min-width="148"
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.processingTime')"
                                prop="processing_time"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span v-if="hasMetricValue(scope.row.processing_time) && Number(scope.row.processing_time) > 0">{{ scope.row.processing_time | millisecondsToStr }}</span>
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
                            <el-table-column
                                align="center"
                                min-width="132"
                                prop="samplesTotal"
                                sortable
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples')"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span v-if="hasMetricValue(scope.row.samplesTotal)">{{ scope.row.samplesTotal }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                align="center"
                                min-width="132"
                                prop="featuresTotal"
                                sortable
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_features')"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span v-if="hasMetricValue(scope.row.featuresTotal)">{{ scope.row.featuresTotal }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                align="center"
                                min-width="178"
                                prop="samplesTraining"
                                sortable
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples_training')"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span v-if="hasMetricValue(scope.row.samplesTraining)">{{ scope.row.samplesTraining }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                align="center"
                                min-width="172"
                                prop="samplesTesting"
                                sortable
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_samples_testing')"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
                                <template slot-scope="scope">
                                    <span v-if="hasMetricValue(scope.row.samplesTesting)">{{ scope.row.samplesTesting }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                align="center"
                                min-width="168"
                                :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_models_processed')"
                                prop="modelsTotal"
                                :render-header="
                                    (h, { column, store }) => {
                                        return renderHeader(h, { column, store }, 'resamplesDetailsTable');
                                    }
                                "
                            >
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
                        <el-table
                            ref="modelDetailsTable"
                            v-loading="modelsListLoading"
                            @sort-change="
                                ({ column, prop, order }) => {
                                    deepSort({ column, prop, order }, 'modelsList', null, null, null);
                                }
                            "
                            :data="modelsList"
                            :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')"
                            :row-class-name="modelDetailsTableRowClassName"
                            row-key="modelID"
                            style="width: 100%"
                            :max-height="isMobile ? 260 : 320"
                            :size="isMobile ? 'mini' : 'small'"
                        >
                            <el-table-column
                                :fixed="isMobile ? false : true"
                                align="center"
                                width="50"
                                prop="status"
                                :filters="[
                                    { text: 'Failed', value: 0 },
                                    { text: 'Success', value: 1 },
                                ]"
                                :filter-method="filterModelStatus"
                                filter-placement="bottom-end"
                            >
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
                                    <span v-if="hasMetricValue(scope.row.training_time)">{{ scope.row.training_time | millisecondsToStr }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column
                                min-width="115"
                                v-for="(performanceItem, performanceIndex) in selectedPerformace"
                                :prop="'performance|' + performanceItem"
                                :key="performanceItem + '_' + performanceIndex"
                                :label="$t(['globals.performanceVariables.options.', performanceItem, '.title'].join(''))"
                                sortable="custom"
                                :sort-orders="['ascending', 'descending']"
                            >
                                <template slot-scope="scope">
                                    <span v-if="scope.row.performance && hasMetricValue(scope.row.performance[performanceItem])">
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
import axios from "axios";
import {
    fetchQueueList as apiFetchQueueList,
    updateQueueName as apiUpdateQueueName,
    fetchQueueResamples as ApiFetchQueueResamples,
    fetchResampleModels as ApiFetchResampleModels,
    deleteDatasetQueueTask as ApiDeleteDatasetQueueTask,
    cancelDatasetQueueTask as ApiCancelDatasetQueueTask,
    pauseDatasetQueueTask as ApiPauseDatasetQueueTask,
    resumeDatasetQueueTask as ApiResumeDatasetQueueTask,
    genarateFileDownloadLink as ApiGenarateFileDownloadLink,
} from "@/api/backend";

import waves from "@/directive/waves";

import { md5String } from "@/utils";
import { parseTime } from "@/filters";
import { downloadItemsTemplate } from "@/utils/templates.js";
import { createVisibilityPoller } from "@/utils/visibilityPoll";
import handleClipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";

const ACTIVE_POLL_STATUSES = [0, 1, 3, 4, 8];
const ACTIVE_RUNNING_STATUSES = [3, 4, 8];
const CANCELABLE_STATUSES = [0, 1, 3, 7];

function parseNumericMetric(val) {
    if (val === null || typeof val === "undefined" || val === "") {
        return null;
    }
    const num = Number(val);
    return isFinite(num) ? num : null;
}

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
            manualRefreshing: false,

            // Plain object maps keyed by queueID / resamplesIDsHash (replaces sparse arrays)
            resamplesList: {},
            resamplesListLoading: false,

            selectedResampleIDs: [],
            selectedResampleIDsHash: "",
            // Array of frozen objects holding all models for selected resamples
            modelsList: [],
            modelsListLoading: false,

            performaceVariables: {},
            selectedPerformace: [],

            selectedQueueRows: [],
            lastUpdatedAt: 0,
            nowTick: Date.now(),

            queueTotalItems: 0,
            queueFilterQuery: {
                page: 1,
                limit: 20,
                queueID: undefined,
                sort: "-",
            },

            downloadLoading: false,
        };
    },
    computed: {
        sortOptions() {
            return [
                {
                    label: this.$t("views.dashboard.admin.components.QueueTable.filters.queue_id.sorting.descending"),
                    key: "-",
                },
                {
                    label: this.$t("views.dashboard.admin.components.QueueTable.filters.queue_id.sorting.ascending"),
                    key: "+",
                },
            ];
        },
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
        hasActiveQueueTasks() {
            return this.queueList.some(function (row) {
                return row && ACTIVE_POLL_STATUSES.indexOf(Number(row.status)) !== -1;
            });
        },
        isAnyRowEditing() {
            return this.queueList.some(function (row) {
                return Boolean(row && row.edit && row.edit.queueName === true);
            });
        },
        hasActiveFilter() {
            return Boolean(this.queueFilterQuery.queueID && String(this.queueFilterQuery.queueID).trim().length > 0);
        },
        emptyTableText() {
            if (this.hasActiveFilter) {
                return this.tOr(
                    "views.dashboard.admin.components.QueueTable.table.no_filter_matches",
                    "No tasks match the current filter"
                );
            }
            return this.tOr(
                "views.dashboard.admin.components.QueueTable.table.no_data",
                "No analysis tasks yet — select a dataset in Workspace to start"
            );
        },
        currentQueueResamples() {
            if (!this.hasMetricValue(this.selectedQueueID)) {
                return [];
            }
            return this.resamplesList[this.selectedQueueID] || [];
        },
        lastUpdatedLabel() {
            if (!this.lastUpdatedAt) {
                return "";
            }
            const diffSec = Math.max(0, Math.floor((this.nowTick - this.lastUpdatedAt) / 1000));
            const prefix = this.hasActiveQueueTasks
                ? this.tOr("views.dashboard.admin.components.QueueTable.poll.live", "Live")
                : this.tOr("views.dashboard.admin.components.QueueTable.poll.idle", "Idle");
            if (diffSec < 10) {
                return prefix + " \u00B7 updated just now";
            }
            if (diffSec < 60) {
                return prefix + " \u00B7 updated " + diffSec + "s ago";
            }
            const mins = Math.floor(diffSec / 60);
            return prefix + " \u00B7 updated " + mins + "m ago";
        },
        pollStatusTooltip() {
            return this.hasActiveQueueTasks
                ? "Auto-refreshing every 5s while tasks are active"
                : "Auto-refreshing every 60s when all tasks are idle";
        },
    },
    created() {
        this._editingOriginals = {};
        this._queueListReqSeq = 0;
        this._queueListCancelSource = null;
        this._resamplesReqSeq = 0;
        this._resamplesCancelSource = null;
        this._modelsReqSeq = 0;
        this._modelsCancelSource = null;
    },
    mounted() {
        // Initial Items request
        if (this.queueListHash === "") {
            this.selectedQueueIDs = [];
            this.selectedQueueRows = [];
            this.getDatasetQueueList({ silent: false });
        }

        // Adaptive visibility-aware polling: 5s when active tasks exist, 60s when idle/empty
        this._queuePoller = createVisibilityPoller({
            fn: () => this.getDatasetQueueList({ silent: true }),
            getInterval: () => (this.hasActiveQueueTasks ? 5000 : 60000),
            shouldRun: () => !this.isAnyRowEditing,
            immediate: false,
        });

        // Lightweight 10s label tick paused automatically while tab is hidden
        this._labelTicker = createVisibilityPoller({
            fn: () => {
                if (this.lastUpdatedAt) {
                    this.nowTick = Date.now();
                }
            },
            interval: 10000,
            immediate: false,
        });
    },
    beforeDestroy: function () {
        if (this._queuePoller) {
            this._queuePoller.stop();
            this._queuePoller = null;
        }
        if (this._labelTicker) {
            this._labelTicker.stop();
            this._labelTicker = null;
        }
        this.cancelRequestSource("_queueListCancelSource");
        this.cancelRequestSource("_resamplesCancelSource");
        this.cancelRequestSource("_modelsCancelSource");
    },
    methods: {
        tOr(key, fallback) {
            return this.$te && this.$te(key) ? this.$t(key) : fallback;
        },
        hasMetricValue(val) {
            return val !== null && typeof val !== "undefined" && val !== "";
        },
        cancelRequestSource(propName) {
            if (this[propName] && typeof this[propName].cancel === "function") {
                this[propName].cancel("Request cancelled");
                this[propName] = null;
            }
        },
        getRowQueueID(row) {
            if (!row) {
                return null;
            }
            return typeof row.queueID !== "undefined" && row.queueID !== null ? row.queueID : row.id;
        },
        isActiveRunningStatus(status) {
            return ACTIVE_RUNNING_STATUSES.indexOf(Number(status)) !== -1;
        },
        canPauseRow(row) {
            return row && ACTIVE_RUNNING_STATUSES.indexOf(Number(row.status)) !== -1;
        },
        canResumeRow(row) {
            return row && Number(row.status) === 7;
        },
        canCancelRow(row) {
            return row && CANCELABLE_STATUSES.indexOf(Number(row.status)) !== -1;
        },
        shouldShowProgress(row) {
            if (!row) {
                return false;
            }
            const status = Number(row.status);
            if (status === 2) {
                return false;
            }
            const pct = this.computeProgressPercent(row);
            if (status === 6 && pct === 0) {
                return false;
            }
            return true;
        },
        copyBadgeText(text, event) {
            const str = this.hasMetricValue(text) ? String(text).trim() : "";
            if (!str) {
                return;
            }
            handleClipboard(str, event);
        },
        queueTableRowClassName({ row }) {
            // Base class for all rows
            const baseClass = "queue-row";

            // Determine additional class based on status using a switch statement for clarity
            let statusClass = "";
            const status = Number(row.status);
            switch (status) {
                case 0: // Created
                    statusClass = "created-row";
                    break;
                case 1: // User confirmed - and resamples active
                    statusClass = "confirmed-active-row";
                    break;
                case 2: // User canceled - Inactive
                    statusClass = "canceled-inactive-row";
                    break;
                case 3: // Marked for processing - cron job must pick it up
                    statusClass = "marked-processing-row";
                    break;
                case 4: // R Processing
                    statusClass = "processing-row";
                    break;
                case 5: // R Finished - Success
                    statusClass = "success-row";
                    break;
                case 6: // R Finished - Errors
                    statusClass = "error-row";
                    break;
                case 7: // User Paused
                    statusClass = "paused-row";
                    break;
                case 8: // User resumed
                    statusClass = "resumed-row";
                    break;
                default:
                    statusClass = "unknown-status-row";
                    break;
            }

            if ([4, 5, 6].indexOf(status) !== -1 && row.modelsSuccess > 0) {
                statusClass += " models-success";
            }
            // Combine base class with status class
            return `${baseClass} ${statusClass}`;
        },

        startTableFieldEdit(row, columnName) {
            if (this.$config.isDemoServer) {
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
                return;
            }
            const qid = this.getRowQueueID(row);
            this._editingOriginals[qid] = row[columnName];
            this.$set(row.edit, columnName, true);
            this.$nextTick(() => {
                const inputRef = this.$refs["queueNameInput_" + qid];
                const el = Array.isArray(inputRef) ? inputRef[0] : inputRef;
                if (el && typeof el.focus === "function") {
                    el.focus();
                }
            });
        },

        cancelTableFieldEdit(row, columnName) {
            const qid = this.getRowQueueID(row);
            if (Object.prototype.hasOwnProperty.call(this._editingOriginals, qid)) {
                row[columnName] = this._editingOriginals[qid];
                delete this._editingOriginals[qid];
            }
            if (row.edit) {
                this.$set(row.edit, columnName, false);
            }
        },

        /**
         * Save inline-edited queue name with unchanged/empty/demo guards and rollback on failure
         * @param  {object} row
         * @param  {string} columnName
         */
        saveTableField(row, columnName) {
            if (this.$config.isDemoServer) {
                this.cancelTableFieldEdit(row, columnName);
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
                return;
            }
            const qid = this.getRowQueueID(row);
            const originalValue = Object.prototype.hasOwnProperty.call(this._editingOriginals, qid)
                ? this._editingOriginals[qid]
                : row[columnName];
            const trimmedValue = typeof row[columnName] === "string" ? row[columnName].trim() : "";
            const trimmedOriginal = typeof originalValue === "string" ? originalValue.trim() : "";

            if (trimmedValue.length === 0) {
                this.$message({
                    type: "warning",
                    message: this.tOr(
                        "views.dashboard.admin.components.QueueTable.messages.name_empty",
                        "Task name cannot be empty."
                    ),
                });
                this.cancelTableFieldEdit(row, columnName);
                return;
            }

            // Skip API call if trimmed name is unchanged (avoids Medoo rowCount === 0 false error)
            if (trimmedValue === trimmedOriginal) {
                row[columnName] = trimmedOriginal;
                delete this._editingOriginals[qid];
                this.$set(row.edit, columnName, false);
                return;
            }

            this.$set(row.edit, columnName, false);
            this.queueListLoading = true;
            apiUpdateQueueName({ updateID: qid, updateAction: columnName, updateValue: trimmedValue })
                .then((response) => {
                    this.queueListLoading = false;
                    if (response && response.data && response.data.success === true) {
                        row[columnName] = trimmedValue;
                        delete this._editingOriginals[qid];
                        this.queueListHash = "";
                        this.$message({
                            type: "success",
                            message: this.$t("globals.messages.success"),
                        });
                    } else {
                        row[columnName] = originalValue;
                        delete this._editingOriginals[qid];
                        this.$message({
                            type: "error",
                            message: this.$t("globals.messages.failed"),
                        });
                    }
                })
                .catch((error) => {
                    console.log(error);
                    row[columnName] = originalValue;
                    delete this._editingOriginals[qid];
                    this.queueListLoading = false;
                    this.$message({
                        type: "error",
                        message: this.$t("globals.messages.failed"),
                    });
                });
        },

        /**
         * Used to render header filters on 1st main datasets table
         * @param  {[type]} h              [description]
         * @param  {[type]} options.column [description]
         * @param  {[type]} options.store  [description]
         * @param  {[type]} tableReference [description]
         * @return {[type]}                [description]
         */
        renderHeader(h, { column }) {
            let element = column.label;

            if (typeof column.property !== "undefined") {
                let sortable = "";
                if (column.sortable) {
                    sortable = "-sortable";
                }
                element = h("span", { class: "custom-table-header-labels" + sortable }, [
                    h("span", { class: "custom-table-header-labels-text" }, [
                        h(
                            "el-tooltip",
                            {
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
            // Cancel any in-flight resample or model details requests
            this._resamplesReqSeq += 1;
            this._modelsReqSeq += 1;
            this.cancelRequestSource("_resamplesCancelSource");
            this.cancelRequestSource("_modelsCancelSource");
            this.resamplesListLoading = false;
            this.modelsListLoading = false;

            // Reset resamples selection safely
            this.selectedResampleIDs = [];
            this.selectedResampleIDsHash = "";
            if (this.$refs.resamplesDetailsTable) {
                this.$refs.resamplesDetailsTable.setCurrentRow();
                this.$refs.resamplesDetailsTable.clearSelection();
            }
            // Reset models
            this.modelsList = [];
            this.selectedPerformace = [];
            // Close dialog
            this.dialogQueueDetails = false;

            if (typeof done === "function") {
                done();
            }
        },
        deepSort({ prop, order }, dataArray, dataArrayID, dataProp, dataPropID) {
            if (prop !== null && typeof prop === "string" && prop.indexOf("performance|") === 0) {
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

                if (!Array.isArray(arrayData)) {
                    return;
                }

                const isDesc = order === "descending";
                // Non-mutating copy (safe with Object.freeze arrays) & NaN-safe numeric compare
                const arraySorted = arrayData.slice().sort(function (obj1, obj2) {
                    const n1 = obj1 && obj1.performance ? parseNumericMetric(obj1.performance[pref]) : null;
                    const n2 = obj2 && obj2.performance ? parseNumericMetric(obj2.performance[pref]) : null;
                    if (n1 === null && n2 === null) {
                        return 0;
                    }
                    if (n1 === null) {
                        return 1;
                    }
                    if (n2 === null) {
                        return -1;
                    }
                    if (n1 === n2) {
                        return 0;
                    }
                    return isDesc ? (n1 > n2 ? -1 : 1) : (n1 < n2 ? -1 : 1);
                });

                const frozenSorted = Object.freeze(arraySorted);
                if (dataArrayID !== null) {
                    this.$set(this[dataArray], this[dataArrayID], frozenSorted);
                } else if (dataProp !== null && dataPropID === null) {
                    this.$set(this[dataArray], dataProp, frozenSorted);
                } else if (dataProp !== null && dataPropID !== null) {
                    this.$set(this[dataArray][dataProp], this[dataPropID], frozenSorted);
                } else {
                    this[dataArray] = frozenSorted;
                }
            }
        },
        handleOperationsMultiple(clickAction) {
            if (clickAction !== "delete") {
                return;
            }
            // Build lookup of current row statuses to catch tasks that started running during polls
            const liveStatusById = {};
            for (let i = 0; i < this.queueList.length; i++) {
                const r = this.queueList[i];
                if (r) {
                    liveStatusById[String(this.getRowQueueID(r))] = Number(r.status);
                }
            }
            const cachedStatusById = {};
            for (let j = 0; j < this.selectedQueueRows.length; j++) {
                const sr = this.selectedQueueRows[j];
                if (sr) {
                    cachedStatusById[String(sr.queueID)] = Number(sr.status);
                }
            }

            const runningIds = [];
            const deletableIds = [];
            for (let k = 0; k < this.selectedQueueIDs.length; k++) {
                const id = this.selectedQueueIDs[k];
                const key = String(id);
                const status = Object.prototype.hasOwnProperty.call(liveStatusById, key)
                    ? liveStatusById[key]
                    : cachedStatusById[key];
                if (status === 4) {
                    runningIds.push(id);
                } else {
                    deletableIds.push(id);
                }
            }

            if (runningIds.length > 0 && deletableIds.length === 0) {
                this.$message({
                    message: this.tOr(
                        "views.dashboard.admin.components.QueueTable.messages.bulk_delete_all_running",
                        "Cannot delete running tasks (ID: " + runningIds.join(", ") + "). Pause or wait for completion first."
                    ),
                    type: "warning",
                    duration: 5000,
                    showClose: true,
                });
                return;
            }

            this.confirmAndDeleteQueues(deletableIds, runningIds, true);
        },
        confirmAndDeleteQueues(idsToDelete, skippedRunningIds, isBulk) {
            let description = this.$t("views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.description");
            if (Array.isArray(skippedRunningIds) && skippedRunningIds.length > 0) {
                description +=
                    " (Note: running task(s) " +
                    skippedRunningIds.join(", ") +
                    " will be skipped. " +
                    idsToDelete.length +
                    " task(s) will be deleted.)";
            }

            this.$confirm(
                description,
                this.$t("views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.title"),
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
                    this.queueListLoading = true;
                    const payloadId = isBulk ? idsToDelete : idsToDelete[0];

                    ApiDeleteDatasetQueueTask({ queueID: payloadId })
                        .then((response) => {
                            this.queueListLoading = false;
                            if (response && response.data && response.data.success === true) {
                                const deletedKeySet = {};
                                for (let i = 0; i < idsToDelete.length; i++) {
                                    deletedKeySet[String(idsToDelete[i])] = true;
                                }

                                // Clear selected exploration queue if it was deleted
                                if (
                                    this.hasMetricValue(this.selectedQueueID) &&
                                    deletedKeySet[String(this.selectedQueueID)]
                                ) {
                                    this.$store.dispatch("resetPandoraSelectedQueue");
                                }

                                // Drop cached resamples for deleted queues
                                for (let i = 0; i < idsToDelete.length; i++) {
                                    if (Object.prototype.hasOwnProperty.call(this.resamplesList, idsToDelete[i])) {
                                        this.$delete(this.resamplesList, idsToDelete[i]);
                                    }
                                }

                                // Clear checkbox selection cleanly after bulk delete (or if deleted row was selected)
                                if (isBulk) {
                                    if (this.$refs.queueTable) {
                                        this.$refs.queueTable.clearSelection();
                                    }
                                    this.selectedQueueIDs = [];
                                    this.selectedQueueRows = [];
                                } else if (this.selectedQueueIDs.some((id) => deletedKeySet[String(id)])) {
                                    this.selectedQueueIDs = this.selectedQueueIDs.filter((id) => !deletedKeySet[String(id)]);
                                    this.selectedQueueRows = this.selectedQueueRows.filter((r) => !deletedKeySet[String(r.queueID)]);
                                    if (this.$refs.queueTable) {
                                        const matchRow = this.queueList.find((r) => deletedKeySet[String(this.getRowQueueID(r))]);
                                        if (matchRow) {
                                            this.$refs.queueTable.toggleRowSelection(matchRow, false);
                                        }
                                    }
                                }

                                if (Array.isArray(skippedRunningIds) && skippedRunningIds.length > 0) {
                                    this.$message({
                                        type: "warning",
                                        message:
                                            "Deleted " +
                                            idsToDelete.length +
                                            " task(s). Skipped running task(s): " +
                                            skippedRunningIds.join(", ") +
                                            ".",
                                        duration: 5000,
                                        showClose: true,
                                    });
                                } else {
                                    this.$message({
                                        type: "success",
                                        message: this.$t("globals.messages.success"),
                                    });
                                }

                                this.$nextTick(() => {
                                    this.queueListHash = "";
                                    this.getDatasetQueueList({ silent: false, fallbackToFirstPage: true });
                                    if (this.$refs.queueTable) {
                                        this.$refs.queueTable.doLayout();
                                    }
                                });
                            } else {
                                this.$message({
                                    type: "error",
                                    message:
                                        (response && response.data && typeof response.data.message === "string" && response.data.message) ||
                                        this.$t("globals.messages.failed"),
                                });
                            }
                        })
                        .catch((error) => {
                            this.queueListLoading = false;
                            console.log(error);
                            this.$message({
                                type: "error",
                                message: this.$t("globals.messages.failed"),
                            });
                        });
                })
                .catch(() => {
                    this.$message({
                        type: "info",
                        message: this.$t("globals.messages.canceled"),
                    });
                });
        },
        handleQueueStateTransition(action, rowInfo) {
            const qid = this.getRowQueueID(rowInfo);
            if (!this.hasMetricValue(qid)) {
                return;
            }

            const performCall = () => {
                if (this.$config.isDemoServer) {
                    this.$message({
                        type: "warning",
                        message: this.$t("globals.demo_server.function_disabled"),
                    });
                    return;
                }
                let reqPromise;
                if (action === "cancel") {
                    reqPromise = ApiCancelDatasetQueueTask({ queueID: qid });
                } else if (action === "pause") {
                    reqPromise = ApiPauseDatasetQueueTask({ queueID: qid });
                } else if (action === "resume") {
                    reqPromise = ApiResumeDatasetQueueTask({ queueID: qid });
                } else {
                    return;
                }

                this.queueListLoading = true;
                reqPromise
                    .then((response) => {
                        this.queueListLoading = false;
                        if (response && response.data && response.data.success === true) {
                            this.$message({
                                type: "success",
                                message:
                                    (typeof response.data.message === "string" && response.data.message) ||
                                    this.$t("globals.messages.success"),
                            });
                            this.queueListHash = "";
                            this.getDatasetQueueList({ silent: false });
                        } else {
                            this.$message({
                                type: "error",
                                message:
                                    (response && response.data && typeof response.data.message === "string" && response.data.message) ||
                                    this.$t("globals.messages.failed"),
                            });
                        }
                    })
                    .catch((error) => {
                        this.queueListLoading = false;
                        console.log(error);
                    });
            };

            if (action === "cancel") {
                this.$confirm(
                    this.tOr(
                        "views.dashboard.admin.components.QueueTable.table.operations.cancel.dialog.description",
                        "Cancel task #" + qid + "? Queued work will be marked inactive."
                    ),
                    this.tOr(
                        "views.dashboard.admin.components.QueueTable.table.operations.cancel.dialog.title",
                        "Cancel task"
                    ),
                    { type: "warning" }
                )
                    .then(performCall)
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled"),
                        });
                    });
            } else if (action === "pause") {
                this.$confirm(
                    this.tOr(
                        "views.dashboard.admin.components.QueueTable.table.operations.pause.dialog.description",
                        "Request cooperative pause for task #" + qid + "? Running models will stop after the current checkpoint."
                    ),
                    this.tOr(
                        "views.dashboard.admin.components.QueueTable.table.operations.pause.dialog.title",
                        "Pause task"
                    ),
                    { type: "warning" }
                )
                    .then(performCall)
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled"),
                        });
                    });
            } else {
                performCall();
            }
        },
        handleOperations(clickAction, rowInfo) {
            const qid = this.getRowQueueID(rowInfo);
            if (clickAction === "explore") {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", qid).then(() => {
                    this.$router.push({
                        path: "/apps/supervised-learning/start-exploration",
                    });
                });
            } else if (clickAction === "download") {
                this.queueListLoading = true;
                ApiGenarateFileDownloadLink({ downloadType: "queue", recordID: qid })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && Array.isArray(response.data.message) && response.data.message.length > 0) {
                            this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                                dangerouslyUseHTMLString: true,
                                callback: () => {},
                            });
                        } else {
                            this.$message({
                                type: "info",
                                message: this.tOr(
                                    "views.dashboard.admin.components.QueueTable.messages.no_downloads",
                                    "No downloadable files available for this task yet."
                                ),
                            });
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
                if (Number(rowInfo.status) === 4) {
                    this.$message({
                        message: this.$t("views.dashboard.admin.components.QueueTable.messages.in_progress"),
                        type: "warning",
                    });
                } else {
                    this.confirmAndDeleteQueues([qid], [], false);
                }
            } else if (clickAction === "cancel" || clickAction === "pause" || clickAction === "resume") {
                this.handleQueueStateTransition(clickAction, rowInfo);
            } else if (clickAction === "info") {
                if (this.canSelectQueue(rowInfo) === true) {
                    this.getDatasetResamples(qid, rowInfo.status);
                } else {
                    this.$message({
                        message: this.$t("views.dashboard.admin.components.QueueTable.messages.in_progress"),
                        type: "warning",
                    });
                }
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
            const code = Number(status);
            const statusMap = {
                0: {
                    class: "info",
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
                    class: "",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.3"),
                }, // Queued / marked for processing
                4: {
                    class: "",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.4"),
                }, // R Processing
                5: {
                    class: "success",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.5"),
                }, // Finished - Success
                6: {
                    class: "danger",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.6"),
                }, // Finished - Errors
                7: {
                    class: "warning",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.7"),
                }, // Paused
                8: {
                    class: "",
                    value: this.$t("views.dashboard.admin.components.QueueTable.status_map.8"),
                }, // Resumed
            };
            const entry = statusMap[code] || {
                class: "info",
                value: this.tOr("views.dashboard.admin.components.QueueTable.status_map.unknown", "Unknown") + " (" + status + ")",
            };
            return entry[type];
        },
        computeProgressPercent(row) {
            const pkgCount = row && Array.isArray(row.packages) ? row.packages.length : 0;
            const resamples = row && row.resamplesTotal ? Number(row.resamplesTotal) : 0;
            const denom = pkgCount * resamples;
            if (!denom || denom <= 0) {
                return 0;
            }
            const pct = Math.round(((Number(row.modelsTotal) || 0) / denom) * 100);
            if (!isFinite(pct)) {
                return 0;
            }
            return Math.max(0, Math.min(100, pct));
        },
        getDatasetQueueList(options) {
            const opts = options || {};
            const isSilent = Boolean(opts.silent);
            const fallbackToFirstPage = Boolean(opts.fallbackToFirstPage);

            // Display loading only for initial or non-silent requests when no hash cached
            if (!isSilent && this.queueListHash === "") {
                this.queueListLoading = true;
            }

            // Cancel previous in-flight list request so stale polls never overwrite filters
            this.cancelRequestSource("_queueListCancelSource");
            const source = axios.CancelToken.source();
            this._queueListCancelSource = source;
            const reqSeq = ++this._queueListReqSeq;

            const prevHasActive = this.hasActiveQueueTasks;
            const extraConfig = {
                cancelToken: source.token,
            };
            if (isSilent) {
                extraConfig.silentError = true;
            }

            return apiFetchQueueList(this.queueFilterQuery, extraConfig)
                .then((response) => {
                    if (reqSeq !== this._queueListReqSeq) {
                        return;
                    }
                    // Never clobber an active inline rename during background polling
                    if (isSilent && this.isAnyRowEditing) {
                        return;
                    }

                    const payload = response && response.data ? response.data : null;
                    const queueData = payload ? payload.message : undefined;
                    const hasRows =
                        payload &&
                        payload.success === true &&
                        queueData &&
                        Array.isArray(queueData.queueList) &&
                        queueData.queueList.length > 0;

                    if (!hasRows) {
                        // If we just deleted the last row on a later page, step back to page 1 once
                        if (fallbackToFirstPage && this.queueFilterQuery.page > 1) {
                            this.queueFilterQuery.page = 1;
                            return this.getDatasetQueueList({ silent: false, fallbackToFirstPage: false });
                        }
                        // Explicitly clear stale rows on empty search or after deleting last row
                        this.queueList = [];
                        this.queueTotalItems = 0;
                        this.queueListHash = "";
                    } else {
                        const queueListHash = md5String(JSON.stringify(queueData));
                        if (this.queueListHash !== queueListHash) {
                            this.queueListHash = queueListHash;
                            this.queueList = queueData.queueList;
                            this.queueTotalItems = Number(queueData.queueTotalItems) || queueData.queueList.length;
                        }
                    }

                    this.lastUpdatedAt = Date.now();
                    this.nowTick = this.lastUpdatedAt;

                    if (this.queueListLoading === true) {
                        this.queueListLoading = false;
                    }
                    if (this.manualRefreshing === true) {
                        this.manualRefreshing = false;
                    }
                    if (this._queuePoller && prevHasActive !== this.hasActiveQueueTasks) {
                        this._queuePoller.reschedule();
                    }
                })
                .catch((error) => {
                    if (axios.isCancel(error) || reqSeq !== this._queueListReqSeq) {
                        return;
                    }
                    console.log("==> Cannot get dashboard queue stats: " + error);
                    this.queueListLoading = false;
                    this.manualRefreshing = false;
                });
        },
        handleManualRefresh() {
            this.manualRefreshing = true;
            this.queueListHash = "";
            this.getDatasetQueueList({ silent: false }).then(() => {
                if (this._queuePoller) {
                    this._queuePoller.reschedule();
                }
            });
        },
        selectFirstResampleRow(pqid) {
            this.$nextTick(() => {
                const table = this.$refs.resamplesDetailsTable;
                const rows = this.resamplesList[pqid];
                if (!table) {
                    return;
                }
                table.clearSelection();
                if (Array.isArray(rows) && rows.length > 0) {
                    table.toggleRowSelection(rows[0], true);
                }
                table.doLayout();
            });
        },
        getDatasetResamples(pqid, status) {
            const numericStatus = Number(status);
            if (numericStatus < 3) {
                this.$message({
                    type: "info",
                    message: this.tOr(
                        "views.dashboard.admin.components.QueueTable.messages.details_not_ready",
                        "Task details are available once processing begins."
                    ),
                });
                return;
            }

            this.selectedQueueID = pqid;
            this.selectedResampleIDs = [];
            this.selectedResampleIDsHash = "";
            this.modelsList = [];
            this.selectedPerformace = [];
            this.dialogQueueDetails = true;

            const shouldRefetch =
                ACTIVE_RUNNING_STATUSES.indexOf(numericStatus) !== -1 ||
                typeof this.resamplesList[pqid] === "undefined";

            if (!shouldRefetch) {
                this.resamplesListLoading = false;
                this.selectFirstResampleRow(pqid);
                return;
            }

            this.cancelRequestSource("_resamplesCancelSource");
            const source = axios.CancelToken.source();
            this._resamplesCancelSource = source;
            const reqSeq = ++this._resamplesReqSeq;
            this.resamplesListLoading = true;

            ApiFetchQueueResamples({ queueIDs: [pqid] }, { cancelToken: source.token })
                .then((response) => {
                    if (reqSeq !== this._resamplesReqSeq) {
                        return;
                    }
                    this.resamplesListLoading = false;
                    if (response && response.data && response.data.success === true) {
                        const rows = Array.isArray(response.data.message)
                            ? response.data.message.map(function (r) {
                                  return r && typeof r === "object" ? Object.freeze(r) : r;
                              })
                            : [];
                        this.$set(this.resamplesList, pqid, Object.freeze(rows));
                        this.selectFirstResampleRow(pqid);
                    } else {
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                            duration: 5000,
                            showClose: true,
                        });
                        console.log(response && response.data);
                    }
                })
                .catch((error) => {
                    if (axios.isCancel(error) || reqSeq !== this._resamplesReqSeq) {
                        return;
                    }
                    this.resamplesListLoading = false;
                    console.log(error);
                });
        },
        getDatasetResamplesModels(selection) {
            const safeSelection = Array.isArray(selection) ? selection : [];
            this.selectedResampleIDs = safeSelection.map((selectionItem) => {
                return selectionItem.resampleID;
            });

            // Cancel prior request & bump monotonic sequence token to prevent checkbox race conditions
            this.cancelRequestSource("_modelsCancelSource");
            const reqSeq = ++this._modelsReqSeq;

            if (this.selectedResampleIDs.length === 0) {
                // Everything is deselected: clear leftovers without wiping cached map to Array
                this.modelsListLoading = false;
                this.modelsList = [];
                this.selectedPerformace = [];
                this.selectedResampleIDsHash = "";
                return;
            }

            const resamplesIDsHash = md5String(JSON.stringify(this.selectedResampleIDs));
            const source = axios.CancelToken.source();
            this._modelsCancelSource = source;
            this.modelsListLoading = true;

            ApiFetchResampleModels(
                { resampleIDs: this.selectedResampleIDs, measurements: [] },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._modelsReqSeq) {
                        return;
                    }
                    if (response && response.data && response.data.success === true && response.data.data) {
                        const respData = response.data.data;
                        // Save performance vars in plain object via $set + Object.freeze
                        if (typeof this.performaceVariables[resamplesIDsHash] === "undefined") {
                            const vars = Array.isArray(respData.performaceVariables)
                                ? Object.freeze(respData.performaceVariables.slice())
                                : Object.freeze([]);
                            this.$set(this.performaceVariables, resamplesIDsHash, vars);
                        }

                        // Preselect if nothing selected.. eg. first run
                        if (this.selectedPerformace.length < 1) {
                            const availableVars = this.performaceVariables[resamplesIDsHash] || [];
                            if (availableVars.indexOf("Accuracy") !== -1) {
                                this.selectedPerformace = ["Accuracy"];
                            } else if (availableVars.length > 0) {
                                this.selectedPerformace = [availableVars[0]];
                            }
                        }

                        const rawModels = Array.isArray(respData.modelsList) ? respData.modelsList : [];
                        const frozenModels = Object.freeze(
                            rawModels.map(function (m) {
                                return m && typeof m === "object" ? Object.freeze(m) : m;
                            })
                        );
                        this.selectedResampleIDsHash = resamplesIDsHash;
                        this.modelsList = frozenModels;
                        this.$nextTick(() => {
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
                        console.log(response && response.data);
                    }
                    this.modelsListLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error) || reqSeq !== this._modelsReqSeq) {
                        return;
                    }
                    console.log(error);
                    this.modelsListLoading = false;
                });
        },
        filterModelStatus(value, row) {
            return row.status === value;
        },
        canSelectQueue() {
            return true;
        },
        selectWorkingQueueID(row) {
            if (row !== null && typeof row !== "undefined") {
                this.selectedQueueID = this.getRowQueueID(row);
            }
        },
        selectQueueSelection(selection) {
            const safeSelection = Array.isArray(selection) ? selection : [];
            this.selectedQueueRows = safeSelection.map((item) => ({
                queueID: this.getRowQueueID(item),
                status: Number(item.status),
            }));
            this.selectedQueueIDs = this.selectedQueueRows.map((item) => item.queueID);
        },
        modelDetailsTableRowClassName({ row }) {
            if (row.status === 0) {
                return "warning-row";
            } else {
                return "success-row";
            }
        },
        handleFilter() {
            this.queueFilterQuery.page = 1;
            this.queueListHash = "";
            this.getDatasetQueueList({ silent: false });
        },
        handleSizeChange(val) {
            this.queueFilterQuery.limit = val;
            this.queueFilterQuery.page = 1;
            this.queueListHash = "";
            this.getDatasetQueueList({ silent: false });
        },
        handleCurrentChange(val) {
            this.queueFilterQuery.page = val;
            this.queueListHash = "";
            this.getDatasetQueueList({ silent: false });
        },
        handleDownload() {
            this.downloadLoading = true;
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    const tHeader = [
                        "queueID",
                        "queueName",
                        "created",
                        "modelsSuccess",
                        "modelsTotal",
                        "queueExtraction",
                        "queueProcessingTime",
                        "resamplesTotal",
                        "sparsity",
                        "status",
                    ];
                    const filterVal = [
                        "queueID",
                        "queueName",
                        "created",
                        "modelsSuccess",
                        "modelsTotal",
                        "queueExtraction",
                        "queueProcessingTime",
                        "resamplesTotal",
                        "sparsity",
                        "status",
                    ];
                    const data = this.formatJson(filterVal, this.queueList);
                    excel.export_json_to_excel(tHeader, data, "table-list");
                    this.downloadLoading = false;
                })
                .catch((error) => {
                    console.error("Failed to export queue table:", error);
                    this.downloadLoading = false;
                    this.$message({
                        type: "error",
                        message: this.$t("globals.errors.request_general"),
                    });
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "created") {
                        return parseTime(v[j]);
                    }
                    if (j === "status") {
                        return this.statusFilter(v[j], "value");
                    }
                    return v[j];
                })
            );
        },
    },
    watch: {
        selectedQueueID: function (newVal) {
            if (newVal === "" && this.$refs.queueTable) {
                this.$refs.queueTable.setCurrentRow();
            }
        },

        selectedPerformace: function () {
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
@keyframes pandoraStatusPulse {
    0% {
        opacity: 1;
        transform: scale(1);
    }
    50% {
        opacity: 0.35;
        transform: scale(0.75);
    }
    100% {
        opacity: 1;
        transform: scale(1);
    }
}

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
            width: 260px;
            max-width: 100%;
            flex: 0 1 260px;
        }

        .queue-sort-select {
            width: 136px;
            flex: 0 0 auto;
        }

        .queue-toolbar-right {
            margin-left: auto;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px;
        }

        .queue-poll-status {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            line-height: 1;
            color: #7c8296;
            background: #f4f5f9;
            border: 1px solid #e6e8f0;
            border-radius: 12px;
            padding: 6px 10px;
            white-space: nowrap;

            .poll-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background-color: #909399;
                flex: 0 0 auto;
            }

            &.is-live {
                color: #2f6db8;
                background: #ecf5ff;
                border-color: #c6e2ff;

                .poll-dot {
                    background-color: #409eff;
                    animation: pandoraStatusPulse 1.8s ease-in-out infinite;
                }
            }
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

        &.is-editing {
            flex: 1 1 auto;
            min-width: 0;
        }

        .el-button {
            margin-left: 0 !important;
            padding: 5px !important;
        }
    }

    .queue-status-tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        vertical-align: middle;

        .status-pulse-dot {
            display: inline-block;
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background-color: #409eff;
            flex: 0 0 auto;
            animation: pandoraStatusPulse 1.6s ease-in-out infinite;
        }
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
            transition: background-color 0.25s ease; // Smooth transition for hover effects

            &:hover {
                background-color: #f5f5f5; // Lighter grey on hover
            }
        }

        // Specific status styles scoped strictly to queue table rows
        $success-color: #2a662a;
        $error-color: #d32f2f;

        .queue-row {
            &.created-row {
                background-color: #f4f6fa;
            }

            &.confirmed-active-row {
                background-color: #edf7f0;
            }

            &.canceled-inactive-row {
                background-color: #fdf5ec;
            }

            &.marked-processing-row {
                background-color: #f0f7ff;
            }

            &.processing-row {
                background-color: #e6f2ff;
            }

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

            &.resumed-row {
                background-color: #e6f6ff;
            }

            &.unknown-status-row {
                background-color: #f0f0f0;
            }
        }
    }

    .el-dialog__body {
        padding: 0 20px;
    }
}

.queue-details-dialog {
    .el-table .warning-row {
        background-color: rgba(53, 34, 74, 0.05);
    }

    .el-table .success-row {
        background-color: #ffffff;
    }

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

.queue-list-container .el-icon-success,
.queue-details-dialog .el-icon-success {
    color: #67c23a;
}

.queue-list-container .el-icon-warning,
.queue-details-dialog .el-icon-warning {
    color: #e3006e;
}

.queue-ops-group {
    display: inline-flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: center;
    gap: 4px;

    .el-button {
        margin-left: 0 !important;
        padding: 5px !important;
        width: 26px;
        height: 26px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }
}

@media (prefers-reduced-motion: reduce) {
    .queue-list-container {
        .queue-filter-container .queue-poll-status.is-live .poll-dot,
        .queue-status-tag .status-pulse-dot {
            animation: none;
        }
    }
}

@media (max-width: 767px) {
    .queue-list-container {
        .queue-filter-container {
            gap: 6px;
            margin-bottom: 8px;

            .queue-search-input {
                flex: 1 1 calc(60% - 3px);
                min-width: 130px;
                width: auto;
            }

            .queue-sort-select {
                flex: 1 1 calc(40% - 3px);
                min-width: 100px;
                width: auto;
            }

            .queue-action-btn {
                flex: 1 1 auto;
            }

            .queue-toolbar-right {
                margin-left: 0;
                width: 100%;
                justify-content: space-between;
            }

            .queue-poll-status {
                font-size: 11px;
                padding: 5px 8px;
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
