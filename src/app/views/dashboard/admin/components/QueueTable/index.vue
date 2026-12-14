<template>
    <div class="queue-list-container">
        <div class="queue-card-shell">
        <div class="filter-container queue-filter-container">
            <div class="queue-filter-controls">
                <el-input
                    @keyup.enter.native="handleFilter"
                    @clear="handleFilter"
                    class="filter-item queue-search-input"
                    prefix-icon="el-icon-search"
                    :placeholder="$t('views.dashboard.admin.components.QueueTable.filters.queue_id.placeholder')"
                    size="small"
                    clearable
                    v-model="queueFilterQuery.queueID"
                ></el-input>
                <el-select @change="handleFilter" size="small" class="filter-item queue-sort-select" v-model="queueFilterQuery.sort">
                    <el-option v-for="item in sortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
                </el-select>
                <el-button class="filter-item queue-action-btn queue-search-btn" size="small" type="primary" v-waves icon="el-icon-search" @click="handleFilter">
                    {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.search") }}
                </el-button>
                <el-button
                    class="filter-item queue-action-btn"
                    size="small"
                    plain
                    :loading="manualRefreshing"
                    icon="el-icon-refresh"
                    :title="$t('views.dashboard.admin.components.QueueTable.filters.buttons.refresh')"
                    @click="handleManualRefresh"
                >
                    {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.refresh") }}
                </el-button>
                <el-button class="filter-item queue-action-btn" size="small" type="primary" plain :loading="downloadLoading" v-waves icon="el-icon-download" @click="handleDownload">
                    {{ $t("views.dashboard.admin.components.QueueTable.filters.buttons.export") }}
                </el-button>
                <el-button
                    v-if="selectedQueueIDs.length > 0"
                    :title="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                    :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.delete.title')"
                    class="filter-item queue-bulk-delete-btn"
                    type="danger"
                    size="small"
                    v-waves
                    icon="el-icon-delete"
                    @click="handleOperationsMultiple('delete')"
                >{{ selectedQueueIDs.length }}</el-button>
            </div>
            <div class="queue-toolbar-right">
                <span v-if="lastUpdatedLabel" class="queue-poll-status" :class="{ 'is-live': hasActiveQueueTasks }" :title="pollStatusTooltip">
                    <span class="poll-dot" aria-hidden="true"></span>
                    <span>{{ lastUpdatedLabel }}</span>
                </span>
                <slot name="toolbar-extra"></slot>
            </div>
        </div>
        <div class="queue-table-stage">
        <pandora-skeleton
            v-if="queueListLoading && queueList.length === 0"
            variant="table"
            :rows="6"
            :columns="6"
            class="queue-initial-skeleton"
            :aria-label="$t('globals.page_loading')"
        />
        <template v-else>
        <div v-if="queueListLoading && queueList.length > 0" class="pandora-refresh-overlay" role="status" aria-live="polite">
            <span class="pandora-refresh-pill">
                <i class="el-icon-loading" aria-hidden="true"></i>
                <span>{{ $t("globals.page_loading") }}</span>
            </span>
        </div>
        <!-- Mobile Card View (< 768px) -->
        <div v-if="isMobile" class="mobile-queue-cards" :class="{ 'pandora-stage-refreshing': queueListLoading && queueList.length > 0 }">
            <div v-if="selectedQueueIDs.length > 0" class="mqc-selection-bar">
                <span>{{ $t("views.dashboard.admin.components.QueueTable.mobile.selected_count", { count: selectedQueueIDs.length }) }}</span>
                <button type="button" class="mqc-clear-sel-btn" @click="clearMobileSelection">{{ $t("globals.common.clear") }}</button>
            </div>
            <div v-if="queueList.length === 0" class="mobile-queue-empty">
                <span class="mqe-icon" aria-hidden="true">
                    <i :class="hasActiveFilter ? 'el-icon-search' : 'el-icon-tickets'"></i>
                </span>
                <p class="mqe-text">{{ emptyTableText }}</p>
                <el-button
                    v-if="hasActiveFilter"
                    size="small"
                    plain
                    icon="el-icon-close"
                    @click="clearFilter"
                >{{ $t("views.dashboard.admin.components.QueueTable.mobile.clear_filter") }}</el-button>
                <el-button
                    v-else
                    size="small"
                    type="primary"
                    class="mqe-workspace-btn"
                    icon="el-icon-folder-opened"
                    @click="goToWorkspace"
                >{{ $t("views.dashboard.admin.components.QueueTable.mobile.go_to_workspace") }}</el-button>
            </div>
            <article
                v-for="row in queueList"
                :key="'mqc-' + row.queueID"
                class="mobile-queue-card"
                :class="[
                    getCardAccentClass(row),
                    {
                        'is-selected': isQueueRowSelected(row),
                        'is-current': hasMetricValue(selectedQueueID) && String(selectedQueueID) === String(getRowQueueID(row)),
                    },
                ]"
                @click="selectWorkingQueueID(row)"
            >
                <!-- Row 1: Checkbox + #ID + Name (or inline rename) + Status Pill -->
                <div class="mqc-header" :class="{ 'is-editing': row.edit && row.edit.queueName }">
                    <div class="mqc-title-group">
                        <el-checkbox
                            class="mqc-checkbox"
                            :value="isQueueRowSelected(row)"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.mobile.select_task_aria', { id: row.queueID })"
                            @click.native.stop
                            @change="toggleMobileRowSelection(row, $event)"
                        ></el-checkbox>
                        <span class="mqc-id">#{{ row.queueID }}</span>
                        <template v-if="row.edit && row.edit.queueName">
                            <div class="mqc-rename-editor" @click.stop>
                                <el-input
                                    size="mini"
                                    v-model="row.queueName"
                                    :ref="'queueNameInput_' + row.queueID"
                                    @click.native.stop
                                    @keyup.enter.native.stop="saveTableField(row, 'queueName')"
                                    @keyup.esc.native.stop="cancelTableFieldEdit(row, 'queueName')"
                                ></el-input>
                                <el-button
                                    size="mini"
                                    type="success"
                                    plain
                                    :title="$t('globals.buttons.save')"
                                    :aria-label="$t('globals.buttons.save')"
                                    @click.stop="saveTableField(row, 'queueName')"
                                    icon="el-icon-check"
                                    circle
                                ></el-button>
                                <el-button
                                    size="mini"
                                    type="info"
                                    plain
                                    :title="$t('globals.buttons.cancel')"
                                    :aria-label="$t('globals.buttons.cancel')"
                                    @click.stop="cancelTableFieldEdit(row, 'queueName')"
                                    icon="el-icon-close"
                                    circle
                                ></el-button>
                            </div>
                        </template>
                        <template v-else>
                            <span class="mqc-name" :title="row.queueName">{{ row.queueName }}</span>
                            <button
                                v-if="row.edit && typeof row.edit.queueName !== 'undefined'"
                                type="button"
                                class="mqc-rename-btn"
                                :title="$t('views.dashboard.admin.components.QueueTable.table.operations.rename.title')"
                                :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.rename.title')"
                                @click.stop="startTableFieldEdit(row, 'queueName')"
                            >
                                <i class="el-icon-edit" aria-hidden="true"></i>
                            </button>
                        </template>
                    </div>
                    <el-tag
                        v-if="!(row.edit && row.edit.queueName)"
                        size="mini"
                        :type="getRowStatusTagType(row)"
                        class="queue-status-tag mqc-status-tag"
                        :class="{ 'is-queued-waiting': isWaitingInServerQueue(row) }"
                    >
                        <i v-if="isWaitingInServerQueue(row)" class="el-icon-time status-queue-icon" aria-hidden="true"></i>
                        <span v-else-if="isActiveRunningStatus(row.status)" class="status-pulse-dot" aria-hidden="true"></span>
                        <span>{{ getRowStatusLabel(row) }}</span>
                        <small v-if="shouldShowProgress(row)"> {{ computeProgressPercent(row) }}%</small>
                    </el-tag>
                </div>

                <!-- Optional slim 3px progress bar for active running tasks (or partially completed fair-share queued tasks) -->
                <div
                    v-if="isActivelyClaimedRunningRow(row) || (isWaitingInServerQueue(row) && computeProgressPercent(row) > 0)"
                    class="mqc-progress-track"
                    :class="{ 'is-queued': isWaitingInServerQueue(row) }"
                    aria-hidden="true"
                >
                    <div class="mqc-progress-fill" :style="{ width: computeProgressPercent(row) + '%' }"></div>
                </div>
                <div v-if="isWaitingInServerQueue(row)" class="queue-waiting-sub mqc-waiting-sub" @click.stop>
                    <span class="queue-waiting-caption" :title="formatServerQueueCaption(row)">{{ formatServerQueueCaption(row) }}</span>
                    <help-tooltip
                        class="queue-waiting-help"
                        :title="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_title')"
                        :content="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_content')"
                        :aria-label="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_title')"
                        placement="top"
                        :max-width="300"
                    />
                </div>
                <div
                    v-else-if="row.progressSummary && row.progressSummary.activeModelLabel && isActivelyClaimedRunningRow(row)"
                    class="queue-active-sub mqc-active-sub"
                    :title="formatActiveProgressSubtitle(row.progressSummary)"
                >{{ formatActiveProgressSubtitle(row.progressSummary) }}</div>

                <!-- Row 2: Compact muted metadata chips -->
                <div class="mqc-meta">
                    <span class="mqc-chip">
                        <i class="el-icon-time" aria-hidden="true"></i>
                        <span>{{ row.created | parseTime("{y}-{m}-{d} {h}:{i}") }}</span>
                    </span>
                    <span class="mqc-chip">
                        <i class="el-icon-timer" aria-hidden="true"></i>
                        <span v-if="row.queueProcessingTime">{{ row.queueProcessingTime | millisecondsToStr }}</span>
                        <span v-else>N/A</span>
                    </span>
                    <span class="mqc-chip" :title="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.sparsity')">
                        <span v-if="Number(row.sparsity) < 0.5" class="el-icon-success" aria-hidden="true"></span>
                        <span v-else-if="Number(row.sparsity) >= 0.5 && Number(row.sparsity) < 0.75" class="el-icon-warning" aria-hidden="true"></span>
                        <span v-else class="el-icon-error" aria-hidden="true"></span>
                        <span>{{ $t("views.dashboard.admin.components.QueueTable.mobile.sparsity_value", { percent: Math.round((Number(row.sparsity) || 0) * 100).toFixed(0) }) }}</span>
                    </span>
                    <span class="mqc-chip">
                        <span>{{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.title") }}:
                            {{ row.queueExtraction < 1
                                ? $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.no")
                                : $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.yes")
                            }}</span>
                    </span>
                    <span v-if="getExpectedModelsCount(row) > 0" class="mqc-chip">
                        <span>{{ $tc("views.dashboard.admin.components.QueueTable.mobile.models_progress", getExpectedModelsCount(row), { done: row.modelsTotal || 0, total: getExpectedModelsCount(row) }) }}</span>
                    </span>
                </div>

                <!-- Row 3: Full-width thumb-friendly action strip -->
                <div class="mqc-actions" @click.stop>
                    <el-button
                        v-if="Number(row.status) === 5"
                        size="mini"
                        type="success"
                        class="mqc-btn mqc-btn-explore"
                        icon="el-icon-data-analysis"
                        @click.stop="handleOperations('explore', row)"
                    >{{ $t("views.dashboard.admin.components.QueueTable.mobile.actions.explore") }}</el-button>
                    <help-tooltip
                        class="mqc-btn-help"
                        :content="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.tooltip')"
                        :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.title')"
                        placement="top"
                        :max-width="260"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            class="mqc-btn"
                            icon="el-icon-document-copy"
                            :loading="isCloningQueue(row.queueID)"
                            :disabled="cloningQueueId !== null && !isCloningQueue(row.queueID)"
                            @click.stop="handleCloneQueue(row)"
                        >{{ $t("views.dashboard.admin.components.QueueTable.mobile.actions.clone") }}</el-button>
                    </help-tooltip>
                    <el-button
                        v-if="canPauseRow(row)"
                        size="mini"
                        type="warning"
                        plain
                        class="mqc-btn"
                        icon="el-icon-video-pause"
                        @click.stop="handleOperations('pause', row)"
                    >{{ $t("views.dashboard.admin.components.QueueTable.mobile.actions.pause") }}</el-button>
                    <el-button
                        v-if="canResumeRow(row)"
                        size="mini"
                        type="primary"
                        plain
                        class="mqc-btn"
                        icon="el-icon-video-play"
                        @click.stop="handleOperations('resume', row)"
                    >{{ $t("views.dashboard.admin.components.QueueTable.mobile.actions.resume") }}</el-button>
                    <el-button
                        v-if="canCancelRow(row)"
                        size="mini"
                        type="danger"
                        plain
                        class="mqc-btn"
                        icon="el-icon-close"
                        @click.stop="handleOperations('cancel', row)"
                    >{{ $t("globals.buttons.cancel") }}</el-button>
                    <el-button
                        size="mini"
                        plain
                        class="mqc-btn"
                        icon="el-icon-info"
                        @click.stop="handleOperations('info', row)"
                    >{{ $t("globals.common.info") }}</el-button>
                    <el-button
                        size="mini"
                        plain
                        class="mqc-btn"
                        icon="el-icon-download"
                        @click.stop="handleOperations('download', row)"
                    >{{ $t("globals.common.download") }}</el-button>
                    <el-button
                        size="mini"
                        type="danger"
                        plain
                        class="mqc-btn mqc-btn-delete"
                        icon="el-icon-delete"
                        @click.stop="handleOperations('delete', row)"
                    >{{ $t("globals.common.delete") }}</el-button>
                </div>

                <!-- Row 4: Expandable Live Telemetry toggle and drawer -->
                <div class="mqc-telemetry-bar" @click.stop>
                    <el-button
                        size="mini"
                        type="text"
                        class="mqc-telemetry-toggle"
                        :icon="isQueueExpanded(row.queueID) ? 'el-icon-arrow-up' : 'el-icon-arrow-down'"
                        @click.stop="toggleMobileTelemetry(row.queueID)"
                    >{{ isQueueExpanded(row.queueID) ? $t("views.dashboard.admin.components.QueueTable.mobile.hide_telemetry") : $t("views.dashboard.admin.components.QueueTable.mobile.live_telemetry") }}</el-button>
                </div>
                <div v-if="isQueueExpanded(row.queueID)" class="mqc-telemetry-wrap" @click.stop>
                    <queue-telemetry-drawer
                        :queue-id="row.queueID"
                        :telemetry="getTelemetryEntry(row.queueID).data"
                        :loading="getTelemetryEntry(row.queueID).loading"
                        :error-message="getTelemetryEntry(row.queueID).error"
                        :telemetry-error="getTelemetryEntry(row.queueID).errorObj || getTelemetryEntry(row.queueID).error"
                        :fetched-at-ms="getTelemetryEntry(row.queueID).fetchedAtMs"
                        :server-queue="row.serverQueue || null"
                        :cloning="isCloningQueue(row.queueID)"
                        @refresh="loadQueueTelemetry(row.queueID, { silent: false })"
                        @clone-tweak="handleDrawerCloneTweak(row.queueID, $event)"
                    />
                </div>
            </article>
        </div>
        <!-- Desktop / Tablet Queue Table (>= 768px) -->
        <el-table
            v-else
            :data="queueList"
            ref="queueTable"
            :empty-text="emptyTableText"
            row-key="queueID"
            stripe
            :border="true"
            size="small"
            fit
            class="queue-list-container-table"
            :class="{ 'pandora-stage-refreshing': queueListLoading && queueList.length > 0 }"
            highlight-current-row
            @current-change="selectWorkingQueueID"
            @selection-change="selectQueueSelection"
            @expand-change="handleQueueExpandChange"
            :row-class-name="queueTableRowClassName"
            style="width: 100%"
        >
            <el-table-column
                type="expand"
                width="38"
                align="center"
            >
                <template slot="header">
                    <span class="queue-expand-header-help">
                        <help-tooltip
                            icon="el-icon-data-line"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.header.telemetry')"
                            :content="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.expand')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.expand')"
                            placement="top"
                        />
                    </span>
                </template>
                <template slot-scope="scope">
                    <div class="queue-telemetry-expand-wrap">
                        <queue-telemetry-drawer
                            :queue-id="scope.row.queueID"
                            :telemetry="getTelemetryEntry(scope.row.queueID).data"
                            :loading="getTelemetryEntry(scope.row.queueID).loading"
                            :error-message="getTelemetryEntry(scope.row.queueID).error"
                            :telemetry-error="getTelemetryEntry(scope.row.queueID).errorObj || getTelemetryEntry(scope.row.queueID).error"
                            :fetched-at-ms="getTelemetryEntry(scope.row.queueID).fetchedAtMs"
                            :server-queue="scope.row.serverQueue || null"
                            :cloning="isCloningQueue(scope.row.queueID)"
                            @refresh="loadQueueTelemetry(scope.row.queueID, { silent: false })"
                            @clone-tweak="handleDrawerCloneTweak(scope.row.queueID, $event)"
                        />
                    </div>
                </template>
            </el-table-column>
            <el-table-column type="selection" reserve-selection width="36" align="center" :fixed="isCompact ? false : true"></el-table-column>
            <el-table-column align="center" :label="$t('views.dashboard.admin.components.QueueTable.table.header.queue_id')" :show-overflow-tooltip="true" width="44">
                <template slot-scope="scope">
                    <span class="queue-tabular-val queue-id-val">{{ scope.row.queueID }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="left"
                min-width="124"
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
                                :title="$t('views.dashboard.admin.components.QueueTable.table.operations.rename.title')"
                                :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.rename.title')"
                                @click.stop="startTableFieldEdit(scope.row, 'queueName')"
                                icon="el-icon-edit"
                                circle
                            ></el-button>
                            <template v-else>
                                <el-button
                                    size="mini"
                                    type="success"
                                    plain
                                    :title="$t('globals.buttons.save')"
                                    :aria-label="$t('globals.buttons.save')"
                                    @click.stop="saveTableField(scope.row, 'queueName')"
                                    icon="el-icon-check"
                                    circle
                                ></el-button>
                                <el-button
                                    size="mini"
                                    type="info"
                                    plain
                                    :title="$t('globals.buttons.cancel')"
                                    :aria-label="$t('globals.buttons.cancel')"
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
                min-width="126"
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
                    <span class="queue-tabular-val queue-date-val">{{ scope.row.created | parseTime("{y}-{m}-{d} {h}:{i}") }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="74"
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
                    <span class="queue-tabular-val" v-if="scope.row.queueProcessingTime">{{ scope.row.queueProcessingTime | millisecondsToStr }}</span>
                    <span class="queue-muted-val" v-else>N/A</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                class-name="status-col"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.status')"
                :show-overflow-tooltip="false"
                min-width="144"
                prop="status"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <div class="queue-status-cell">
                        <el-tag
                            size="mini"
                            :type="getRowStatusTagType(scope.row)"
                            class="queue-status-tag"
                            :class="{ 'is-queued-waiting': isWaitingInServerQueue(scope.row) }"
                        >
                            <i v-if="isWaitingInServerQueue(scope.row)" class="el-icon-time status-queue-icon" aria-hidden="true"></i>
                            <span v-else-if="isActiveRunningStatus(scope.row.status)" class="status-pulse-dot" aria-hidden="true"></span>
                            <span>{{ getRowStatusLabel(scope.row) }}</span>
                            <small v-if="shouldShowProgress(scope.row)"> ({{ computeProgressPercent(scope.row) }}%)</small>
                        </el-tag>
                        <div v-if="isWaitingInServerQueue(scope.row)" class="queue-waiting-sub" @click.stop>
                            <span class="queue-waiting-caption" :title="formatServerQueueCaption(scope.row)">{{ formatServerQueueCaption(scope.row) }}</span>
                            <help-tooltip
                                class="queue-waiting-help"
                                :title="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_title')"
                                :content="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_content')"
                                :aria-label="$t('views.dashboard.admin.components.QueueTable.server_queue.tooltip_title')"
                                placement="top"
                                :max-width="300"
                            />
                        </div>
                        <div
                            v-else-if="scope.row.progressSummary && scope.row.progressSummary.activeModelLabel && isActivelyClaimedRunningRow(scope.row)"
                            class="queue-active-sub"
                            :title="formatActiveProgressSubtitle(scope.row.progressSummary)"
                        >{{ formatActiveProgressSubtitle(scope.row.progressSummary) }}</div>
                    </div>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="66"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.extraction.title')"
                prop="queueExtraction"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span v-if="scope.row.queueExtraction < 1" class="queue-muted-val">
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.no") }}
                    </span>
                    <span v-else>
                        {{ $t("views.dashboard.admin.components.QueueTable.table.header.extraction.options.yes") }}
                    </span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="76"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.sparsity')"
                prop="sparsity"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span class="queue-tabular-val" :title="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.sparsity')" v-if="scope.row.sparsity < 0.5">
                        <span class="el-icon-success" aria-hidden="true"></span>
                        {{ Math.round((Number(scope.row.sparsity) || 0) * 100).toFixed(0) }}%
                    </span>
                    <span class="queue-tabular-val" :title="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.sparsity')" v-else-if="scope.row.sparsity >= 0.5 && scope.row.sparsity < 0.75">
                        <span class="el-icon-warning" aria-hidden="true"></span>
                        {{ Math.round((Number(scope.row.sparsity) || 0) * 100).toFixed(0) }}%
                    </span>
                    <span class="queue-tabular-val" :title="$t('views.dashboard.admin.components.QueueTable.table.header_tooltips.sparsity')" v-else>
                        <span class="el-icon-error" aria-hidden="true"></span>
                        {{ Math.round((Number(scope.row.sparsity) || 0) * 100).toFixed(0) }}%
                    </span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="60"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.resamples')"
                prop="resamplesTotal"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span class="queue-tabular-val">{{ scope.row.resamplesTotal }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="74"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsTotal')"
                prop="modelsTotal"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span class="queue-tabular-val">{{ scope.row.modelsTotal }} / {{ (scope.row.packages ? scope.row.packages.length : 0) * (scope.row.resamplesTotal || 0) }}</span>
                </template>
            </el-table-column>
            <el-table-column
                align="center"
                min-width="68"
                :label="$t('views.dashboard.admin.components.QueueTable.table.header.modelsSuccess')"
                prop="modelsSuccess"
                :render-header="
                    (h, { column, store }) => {
                        return renderHeader(h, { column, store }, 'queueTable');
                    }
                "
            >
                <template slot-scope="scope">
                    <span class="queue-tabular-val">{{ scope.row.modelsSuccess }}</span>
                </template>
            </el-table-column>
            <el-table-column class-name="settings" :fixed="isCompact ? false : 'right'" :label="$t('views.dashboard.admin.components.QueueTable.table.header.operations')" width="174" align="center">
                <template slot-scope="scope">
                    <div class="queue-ops-group">
                        <el-button
                            v-if="Number(scope.row.status) === 5"
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.explore.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.explore.title')"
                            type="success"
                            plain
                            circle
                            icon="el-icon-data-analysis"
                            @click.stop="handleOperations('explore', scope.row)"
                        ></el-button>
                        <help-tooltip
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.title')"
                            :content="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.tooltip')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.title')"
                            placement="top"
                            :max-width="260"
                            :wrap-focusable="true"
                        >
                            <el-button
                                size="mini"
                                :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.title')"
                                type="primary"
                                plain
                                circle
                                icon="el-icon-document-copy"
                                :loading="isCloningQueue(scope.row.queueID)"
                                :disabled="cloningQueueId !== null && !isCloningQueue(scope.row.queueID)"
                                @click.stop="handleCloneQueue(scope.row)"
                            ></el-button>
                        </help-tooltip>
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
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.resume.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.resume.title')"
                            type="primary"
                            plain
                            circle
                            icon="el-icon-video-play"
                            @click.stop="handleOperations('resume', scope.row)"
                        ></el-button>
                        <el-button
                            v-if="canCancelRow(scope.row)"
                            size="mini"
                            :title="$t('views.dashboard.admin.components.QueueTable.table.operations.cancel.title')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.cancel.title')"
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
        </template>
        </div>
        <div class="pagination-container queue-pagination-container">
            <el-pagination
                ref="queuePagination"
                background
                :small="isMobile"
                @size-change="handleSizeChange"
                @current-change="handleCurrentChange"
                :current-page="queueFilterQuery.page"
                :page-sizes="[10, 20, 30, 50]"
                :page-size="queueFilterQuery.limit"
                :layout="paginationLayout"
                :total="queueTotalItems || 0"
            ></el-pagination>
        </div>
        </div>
        <!-- Queue Details Inspector Dialog -->
        <el-dialog
            :visible.sync="dialogQueueDetails"
            :before-close="closeQueueDetailsDialog"
            :show-close="false"
            :width="isMobile ? '95%' : (isCompact ? '92%' : '880px')"
            append-to-body
            custom-class="queue-details-dialog"
        >
            <!-- Dark Hero Header -->
            <div slot="title" class="qdd-hero">
                <div class="qdd-hero__top">
                    <div class="qdd-hero__identity">
                        <span class="qdd-hero__icon" aria-hidden="true">
                            <i class="el-icon-data-analysis"></i>
                        </span>
                        <div class="qdd-hero__titles">
                            <div class="qdd-hero__title-row">
                                <span v-if="hasMetricValue(activeQueueDisplay.queueID)" class="qdd-hero__id">#{{ activeQueueDisplay.queueID }}</span>
                                <span class="qdd-hero__name" :title="activeQueueDisplay.queueName">{{ activeQueueDisplay.queueName || $t("views.dashboard.admin.components.QueueTable.dialog.title") }}</span>
                                <span
                                    v-if="hasMetricValue(activeQueueDisplay.status)"
                                    class="qdd-status-pill"
                                    :class="'is-' + (getRowStatusTagType(activeQueueDisplay) || 'active')"
                                >
                                    <i v-if="isWaitingInServerQueue(activeQueueDisplay)" class="el-icon-time status-queue-icon" aria-hidden="true"></i>
                                    <span v-else-if="isActiveRunningStatus(activeQueueDisplay.status)" class="status-pulse-dot" aria-hidden="true"></span>
                                    <span>{{ getRowStatusLabel(activeQueueDisplay) }}</span>
                                </span>
                                <span class="qdd-mode-pill" :class="'is-' + activeQueueDisplay.outcomeMode">
                                    {{ activeQueueDisplay.outcomeModeLabel }}
                                </span>
                            </div>
                            <div class="qdd-hero__meta">
                                <span v-if="activeQueueDisplay.created" class="qdd-hero__meta-item">
                                    <i class="el-icon-time" aria-hidden="true"></i>
                                    <span>{{ activeQueueDisplay.created | parseTime("{y}-{m}-{d} {h}:{i}") }}</span>
                                </span>
                                <span class="qdd-hero__meta-item">
                                    <i class="el-icon-timer" aria-hidden="true"></i>
                                    <span v-if="activeQueueDisplay.queueProcessingTime > 0">{{ activeQueueDisplay.queueProcessingTime | millisecondsToStr }}</span>
                                    <span v-else>{{ $t("views.dashboard.admin.components.QueueTable.dialog.runtime_pending") }}</span>
                                </span>
                                <span class="qdd-hero__meta-item">
                                    <span>{{ $t("views.dashboard.admin.components.QueueTable.mobile.sparsity_value", { percent: Math.round((Number(activeQueueDisplay.sparsity) || 0) * 100).toFixed(0) }) }}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        class="qdd-hero__close"
                        :aria-label="$t('globals.buttons.close')"
                        :title="$t('globals.buttons.close')"
                        @click="closeQueueDetailsDialog"
                    >
                        <i class="el-icon-close" aria-hidden="true"></i>
                    </button>
                </div>

                <!-- Pipeline Configuration Strip -->
                <div v-if="activeQueueConfigChips.length > 0" class="qdd-config-strip">
                    <span
                        v-for="(chip, cIdx) in activeQueueConfigChips"
                        :key="'qcfg-' + cIdx"
                        class="qdd-config-chip"
                        :class="chip.tone ? 'is-' + chip.tone : ''"
                    >
                        <strong v-if="chip.label">{{ chip.label }}:</strong>
                        <span>{{ chip.value }}</span>
                    </span>
                </div>
            </div>

            <!-- Inspector Body -->
            <div class="qdd-body">
                <!-- 4-Card At-a-Glance KPI Summary -->
                <div class="qdd-kpi-grid">
                    <div class="qdd-kpi-card is-highlight">
                        <div class="qdd-kpi__eyebrow">{{ dialogKpiSummary.bestEyebrow }}</div>
                        <div class="qdd-kpi__value">{{ dialogKpiSummary.bestValue }}</div>
                        <div class="qdd-kpi__sub" :title="dialogKpiSummary.bestSub">{{ dialogKpiSummary.bestSub }}</div>
                    </div>
                    <div class="qdd-kpi-card">
                        <div class="qdd-kpi__eyebrow">{{ $t("views.dashboard.admin.components.QueueTable.dialog.kpi.cohort_features") }}</div>
                        <div class="qdd-kpi__value">{{ dialogKpiSummary.cohortValue }}</div>
                        <div class="qdd-kpi__sub">{{ dialogKpiSummary.cohortSub }}</div>
                    </div>
                    <div class="qdd-kpi-card">
                        <div class="qdd-kpi__eyebrow">{{ $t("views.dashboard.admin.components.QueueTable.dialog.kpi.model_execution") }}</div>
                        <div class="qdd-kpi__value" :class="dialogKpiSummary.modelsToneClass">{{ dialogKpiSummary.modelsValue }}</div>
                        <div class="qdd-kpi__sub">{{ dialogKpiSummary.modelsSub }}</div>
                    </div>
                    <div class="qdd-kpi-card">
                        <div class="qdd-kpi__eyebrow">{{ dialogKpiSummary.benchEyebrow }}</div>
                        <div class="qdd-kpi__value" :class="dialogKpiSummary.benchToneClass">{{ dialogKpiSummary.benchValue }}</div>
                        <div class="qdd-kpi__sub">{{ dialogKpiSummary.benchSub }}</div>
                    </div>
                </div>

                <!-- Section 1: Data Splits (Resamples) -->
                <section class="qdd-section">
                    <div class="qdd-section__header">
                        <div class="qdd-section__title-group">
                            <h4 class="qdd-section__title">{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.title") }}</h4>
                            <span class="qdd-count-pill">
                                <template v-if="currentQueueResamples.length > 1">{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.selected_ratio", { selected: selectedResampleIDs.length, total: currentQueueResamples.length }) }}</template>
                                <template v-else>{{ currentQueueResamples.length }}</template>
                            </span>
                        </div>
                        <div v-if="currentQueueResamples.length > 1" class="qdd-section__actions">
                            <button
                                v-if="hasPermutedNullResamples"
                                type="button"
                                class="qdd-mini-link"
                                @click="selectResamplePreset('real')"
                            >{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.real_only") }}</button>
                            <button
                                type="button"
                                class="qdd-mini-link"
                                @click="selectResamplePreset('all')"
                            >{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.select_all") }}</button>
                        </div>
                    </div>

                    <!-- Empty state when queue was stopped/queued before partitions were generated -->
                    <div v-if="!resamplesListLoading && currentQueueResamples.length === 0" class="qdd-empty-box">
                        <div class="qdd-empty-box__title">
                            <i class="el-icon-info" aria-hidden="true"></i>
                            <span>{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.empty_title") }}</span>
                        </div>
                        <p v-if="activeQueueDisplay.configuredPackages.length > 0" class="qdd-empty-box__sub">
                            {{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.configured_algorithms", { count: activeQueueDisplay.configuredPackages.length }) }}
                            <span
                                v-for="pkg in activeQueueDisplay.configuredPackages"
                                :key="'cfgp-' + pkg.id + '-' + pkg.internal_id"
                                class="qdd-pkg-chip"
                            >{{ pkg.label }} <code>{{ pkg.internal_id }}</code></span>
                        </p>
                    </div>

                    <!-- Mobile Split Cards (< 768px) — zero horizontal overflow -->
                    <div
                        v-else-if="isMobile"
                        v-loading="resamplesListLoading"
                        class="qdd-mobile-splits"
                    >
                        <div
                            v-for="split in currentQueueResamples"
                            :key="'msplit-' + split.resampleID"
                            class="qdd-split-card"
                            :class="{
                                'is-selected': isResampleSelected(split.resampleID),
                                'is-null': isPermutedNullRow(split),
                            }"
                            @click="toggleMobileResampleRow(split)"
                        >
                            <div class="qdd-split-card__top">
                                <div class="qdd-split-card__left">
                                    <el-checkbox
                                        :value="isResampleSelected(split.resampleID)"
                                        :aria-label="$t('views.dashboard.admin.components.QueueTable.dialog.splits.select_split_aria', { id: split.resampleID })"
                                        @click.native.stop
                                        @change="setMobileResampleChecked(split, $event)"
                                    ></el-checkbox>
                                    <span class="qdd-mono-id">{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.split_number", { id: split.resampleID }) }}</span>
                                    <span class="qdd-source-badge" :class="getResampleSourceClass(split)">
                                        {{ getResampleSourceLabel(split) }}
                                    </span>
                                    <span v-if="split.outcomeLabel" class="qdd-target-pill">{{ split.outcomeLabel }}</span>
                                </div>
                                <span class="qdd-split-card__time">
                                    <template v-if="hasMetricValue(split.processing_time) && Number(split.processing_time) > 0">
                                        {{ split.processing_time | millisecondsToStr }}
                                    </template>
                                    <template v-else>0s</template>
                                </span>
                            </div>
                            <div class="qdd-split-card__stats">
                                <span class="qdd-stat-pill">
                                    <strong>{{ hasMetricValue(split.samplesTotal) ? split.samplesTotal : "N/A" }}</strong> {{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.samples_unit") }}
                                    <template v-if="Number(split.samplesTraining) > 0 || Number(split.samplesTesting) > 0">
                                        {{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.train_test_paren", { train: split.samplesTraining, test: split.samplesTesting }) }}
                                    </template>
                                </span>
                                <span class="qdd-stat-pill">
                                    <strong>{{ hasMetricValue(split.featuresTotal) ? split.featuresTotal : "N/A" }}</strong> {{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.features_unit") }}
                                </span>
                                <span class="qdd-stat-pill">
                                    <strong>{{ Number(split.models_success || 0) }}/{{ Number(split.modelsTotal || 0) }}</strong> {{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.models_unit") }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Desktop / Tablet Splits Table (>= 768px) -->
                    <el-table
                        v-else
                        ref="resamplesDetailsTable"
                        v-loading="resamplesListLoading"
                        :data="currentQueueResamples"
                        :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')"
                        @selection-change="getDatasetResamplesModels"
                        :row-class-name="resampleDetailsRowClassName"
                        row-key="resampleID"
                        :border="true"
                        fit
                        size="small"
                        class="qdd-splits-table"
                        style="width: 100%"
                        :max-height="210"
                    >
                        <el-table-column type="selection" reserve-selection width="40" align="center"></el-table-column>
                        <el-table-column align="center" width="70" :label="$t('globals.common.split')" prop="resampleID">
                            <template slot-scope="scope">
                                <span class="qdd-mono-id">#{{ scope.row.resampleID }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column align="center" width="116" :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.title')">
                            <template slot-scope="scope">
                                <span class="qdd-source-badge" :class="getResampleSourceClass(scope.row)">
                                    {{ getResampleSourceLabel(scope.row) }}
                                </span>
                            </template>
                        </el-table-column>
                        <el-table-column align="left" min-width="104" :label="$t('views.dashboard.admin.components.QueueTable.dialog.splits.col_target')" :show-overflow-tooltip="true">
                            <template slot-scope="scope">
                                <span class="qdd-target-text">{{ scope.row.outcomeLabel || activeQueueDisplay.primaryOutcome || "—" }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column align="center" min-width="184" prop="samplesTotal" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.splits.col_samples_split')">
                            <template slot-scope="scope">
                                <span v-if="hasMetricValue(scope.row.samplesTotal)" class="queue-tabular-val">
                                    <strong>{{ scope.row.samplesTotal }}</strong>
                                    <span v-if="Number(scope.row.samplesTraining) > 0 || Number(scope.row.samplesTesting) > 0" class="qdd-muted-inline">
                                        ({{ scope.row.samplesTraining }} / {{ scope.row.samplesTesting }})
                                    </span>
                                </span>
                                <span v-else class="queue-muted-val">N/A</span>
                            </template>
                        </el-table-column>
                        <el-table-column align="center" width="92" prop="featuresTotal" sortable :label="$t('views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.total_features')">
                            <template slot-scope="scope">
                                <span v-if="hasMetricValue(scope.row.featuresTotal)" class="queue-tabular-val">{{ scope.row.featuresTotal }}</span>
                                <span v-else class="queue-muted-val">N/A</span>
                            </template>
                        </el-table-column>
                        <el-table-column align="center" width="86" prop="modelsTotal" :label="$t('globals.common.models')">
                            <template slot-scope="scope">
                                <span class="queue-tabular-val">
                                    <strong>{{ Number(scope.row.models_success || 0) }}</strong>
                                    <span class="qdd-muted-inline">/ {{ Number(scope.row.modelsTotal || 0) }}</span>
                                </span>
                            </template>
                        </el-table-column>
                        <el-table-column align="center" width="102" prop="processing_time" :label="$t('globals.common.duration')">
                            <template slot-scope="scope">
                                <span v-if="hasMetricValue(scope.row.processing_time) && Number(scope.row.processing_time) > 0" class="queue-tabular-val">
                                    {{ scope.row.processing_time | millisecondsToStr }}
                                </span>
                                <span v-else class="queue-muted-val">0s</span>
                            </template>
                        </el-table-column>
                    </el-table>
                </section>

                <!-- Section 2: Models Performance Leaderboard -->
                <section v-if="currentQueueResamples.length > 0" class="qdd-section qdd-models-section">
                    <div class="qdd-models-toolbar">
                        <div class="qdd-models-toolbar__top">
                            <div class="qdd-section__title-group">
                                <h4 class="qdd-section__title">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.title") }}</h4>
                                <span class="qdd-count-pill">{{ displayedModelsList.length }}</span>
                                <div v-if="failedModelsCount > 0" class="qdd-status-filter-pills">
                                    <button
                                        type="button"
                                        class="qdd-filter-pill"
                                        :class="{ 'is-active': modelStatusFilter === 'all' }"
                                        @click="modelStatusFilter = 'all'"
                                    >{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.filter_all", { count: modelsList.length }) }}</button>
                                    <button
                                        type="button"
                                        class="qdd-filter-pill"
                                        :class="{ 'is-active': modelStatusFilter === 'success' }"
                                        @click="modelStatusFilter = 'success'"
                                    >{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.filter_passed", { count: succeededModelsCount }) }}</button>
                                    <button
                                        type="button"
                                        class="qdd-filter-pill is-danger"
                                        :class="{ 'is-active': modelStatusFilter === 'failed' }"
                                        @click="modelStatusFilter = 'failed'"
                                    >{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.filter_failed", { count: failedModelsCount }) }}</button>
                                </div>
                            </div>

                            <div class="qdd-metrics-picker" v-if="availablePerformanceVars.length > 0">
                                <span class="qdd-metrics-picker__label">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.metrics_label") }}</span>
                                <el-select
                                    class="qdd-metrics-select"
                                    v-model="selectedPerformace"
                                    multiple
                                    filterable
                                    :collapse-tags="isMobile && selectedPerformace.length > 2"
                                    size="small"
                                    :placeholder="$t('globals.performanceVariables.placeholder')"
                                >
                                    <el-option
                                        v-for="item in availablePerformanceVars"
                                        :key="item"
                                        :value="item"
                                        :label="getPerformanceVariableTitle(item)"
                                    >
                                        <span>{{ getPerformanceVariableTitle(item) }}</span>
                                    </el-option>
                                </el-select>
                            </div>
                        </div>

                        <!-- 1-Tap Quick Metric Chips + Optional Search -->
                        <div v-if="quickMetricChips.length > 0 || modelsList.length > 1" class="qdd-models-toolbar__sub">
                            <div v-if="quickMetricChips.length > 0" class="qdd-quick-chips">
                                <button
                                    v-for="mKey in quickMetricChips"
                                    :key="'qm-' + mKey"
                                    type="button"
                                    class="qdd-metric-chip"
                                    :class="{
                                        'is-active': selectedPerformace.indexOf(mKey) !== -1,
                                        'is-primary': primaryMetricKey === mKey,
                                    }"
                                    @click="toggleQuickMetric(mKey)"
                                >
                                    <span>{{ getPerformanceVariableShortTitle(mKey) }}</span>
                                </button>
                            </div>
                            <el-input
                                v-if="modelsList.length > 1"
                                v-model="modelSearchQuery"
                                size="mini"
                                clearable
                                prefix-icon="el-icon-search"
                                :placeholder="$t('views.dashboard.admin.components.QueueTable.dialog.leaderboard.filter_placeholder')"
                                class="qdd-model-search"
                            ></el-input>
                        </div>
                    </div>

                    <!-- Empty Models State -->
                    <div v-if="!modelsListLoading && displayedModelsList.length === 0" class="qdd-empty-box is-compact">
                        <div class="qdd-empty-box__title">
                            <i class="el-icon-tickets" aria-hidden="true"></i>
                            <span v-if="selectedResampleIDs.length === 0">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.empty_no_split") }}</span>
                            <span v-else-if="modelsList.length === 0">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.empty_no_models") }}</span>
                            <span v-else>{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.empty_no_matches") }}</span>
                        </div>
                    </div>

                    <!-- Mobile Ranked Model Cards (< 768px) — scores immediately visible without horizontal scrolling -->
                    <div
                        v-else-if="isMobile"
                        v-loading="modelsListLoading"
                        class="qdd-mobile-models"
                    >
                        <article
                            v-for="(mRow, mIdx) in pagedModelsList"
                            :key="'mcard-' + mRow.modelID + '-' + mIdx"
                            class="qdd-model-card"
                            :class="{
                                'is-top': mRow.rank === 1 && Number(mRow.status) > 0 && !mRow.isPermutedNull,
                                'is-failed': Number(mRow.status) <= 0,
                                'is-null': Boolean(mRow.isPermutedNull),
                            }"
                        >
                            <div class="qdd-model-card__head">
                                <div class="qdd-model-card__title-wrap">
                                    <span v-if="Number(mRow.status) <= 0" class="qdd-rank-badge is-failed" :title="$t('views.dashboard.admin.components.QueueTable.dialog.leaderboard.status_failed')">
                                        <i class="el-icon-warning" aria-hidden="true"></i>
                                    </span>
                                    <span v-else-if="mRow.isPermutedNull" class="qdd-rank-badge is-null" :title="$t('views.dashboard.admin.components.QueueTable.dialog.leaderboard.permuted_null_control')">
                                        NULL
                                    </span>
                                    <span v-else class="qdd-rank-badge" :class="{ 'is-first': (mRow.rank || (modelsPageOffset + mIdx + 1)) === 1 }">
                                        #{{ mRow.rank || (modelsPageOffset + mIdx + 1) }}
                                    </span>
                                    <div class="qdd-model-card__names">
                                        <span class="qdd-model-card__label">{{ getModelDisplayLabel(mRow) }}</span>
                                        <div class="qdd-model-card__codes">
                                            <code v-if="mRow.modelName" class="qdd-code-tag">{{ mRow.modelName }}</code>
                                            <span class="qdd-meta-dot">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.model_number", { id: mRow.modelID }) }}</span>
                                            <span v-if="selectedResampleIDs.length > 1" class="qdd-meta-dot">{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.split_number", { id: mRow.resampleID }) }}</span>
                                        </div>
                                    </div>
                                </div>
                                <span class="qdd-model-card__runtime">
                                    <i class="el-icon-timer" aria-hidden="true"></i>
                                    <span v-if="hasMetricValue(mRow.training_time) && Number(mRow.training_time) > 0">{{ mRow.training_time | millisecondsToStr }}</span>
                                    <span v-else-if="hasMetricValue(mRow.processing_time) && Number(mRow.processing_time) > 0">{{ mRow.processing_time | millisecondsToStr }}</span>
                                    <span v-else>&lt;1s</span>
                                </span>
                            </div>

                            <!-- Prominent Selected Metrics Grid (zero horizontal scroll!) -->
                            <div
                                v-if="selectedPerformace.length > 0 && canShowModelMetrics(mRow)"
                                class="qdd-model-metrics-grid"
                                :class="{ 'is-single': selectedPerformace.length === 1 }"
                            >
                                <div
                                    v-for="pKey in selectedPerformace"
                                    :key="'mmet-' + mRow.modelID + '-' + pKey"
                                    class="qdd-metric-tile"
                                    :class="{ 'is-primary': pKey === primaryMetricKey }"
                                >
                                    <div class="qdd-metric-tile__row">
                                        <span class="qdd-metric-tile__name">{{ getPerformanceVariableShortTitle(pKey) }}</span>
                                        <span class="qdd-metric-tile__score">
                                            {{ formatInspectorMetric(pKey, mRow.performance ? mRow.performance[pKey] : null) }}
                                            <small v-if="formatInspectorMetricPct(pKey, mRow.performance ? mRow.performance[pKey] : null)" class="qdd-metric-tile__pct">
                                                {{ formatInspectorMetricPct(pKey, mRow.performance ? mRow.performance[pKey] : null) }}
                                            </small>
                                        </span>
                                    </div>
                                    <div v-if="getMetricBarPercent(pKey, mRow.performance ? mRow.performance[pKey] : null) !== null" class="qdd-score-bar">
                                        <div
                                            class="qdd-score-bar__fill"
                                            :class="{ 'is-top': mRow.rank === 1 && !mRow.isPermutedNull }"
                                            :style="{ width: getMetricBarPercent(pKey, mRow.performance ? mRow.performance[pKey] : null) + '%' }"
                                        ></div>
                                    </div>
                                </div>
                            </div>

                            <!-- Touch-accessible inline error box when a model failed or was skipped -->
                            <div
                                v-if="hasModelDiagnostic(mRow)"
                                class="qdd-model-error-box"
                                :class="{ 'is-skipped': Number(mRow.status) === 3 }"
                            >
                                <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                <div class="qdd-model-error-box__body">
                                    <div class="qdd-model-error-box__summary">
                                        <span v-if="mRow.errorCode && (getModelDiagnostic(mRow).summary || getModelDiagnostic(mRow).hint)" class="qdd-err-code is-inline-start">{{ mRow.errorCode }}</span>
                                        <span>{{ getModelErrorText(mRow) }}</span>
                                    </div>
                                    <div v-if="getModelDiagnostic(mRow).hint" class="qdd-remediation-hint">
                                        <i class="el-icon-info" aria-hidden="true"></i>
                                        <span>{{ getModelDiagnostic(mRow).hint }}</span>
                                    </div>
                                </div>
                            </div>
                        </article>
                    </div>

                    <!-- Desktop / Tablet Ranked Leaderboard Table (>= 768px) -->
                    <el-table
                        v-else
                        ref="modelDetailsTable"
                        v-loading="modelsListLoading"
                        @sort-change="handleModelsTableSort"
                        :data="pagedModelsList"
                        :empty-text="$t('views.dashboard.admin.components.QueueTable.dialog.no_data')"
                        :row-class-name="modelDetailsTableRowClassName"
                        row-key="modelID"
                        :border="true"
                        size="small"
                        class="qdd-models-table"
                        style="width: 100%"
                        :max-height="310"
                    >
                        <el-table-column align="center" width="68" :label="$t('globals.common.rank')">
                            <template slot-scope="scope">
                                <div v-if="Number(scope.row.status) <= 0 || Number(scope.row.status) === 3">
                                    <el-tooltip effect="dark" placement="top-start">
                                        <div slot="content">
                                            <span v-if="scope.row.errorCode && (getModelDiagnostic(scope.row).summary || getModelDiagnostic(scope.row).hint)">[{{ scope.row.errorCode }}] </span>
                                            <span v-else>{{ $t("views.dashboard.admin.components.QueueTable.dialog.models_table.header.status.options.error") }}: </span>
                                            <span>{{ getModelTooltipErrorText(scope.row) }}</span>
                                            <div v-if="getModelDiagnostic(scope.row).hint" class="qdd-tooltip-hint">{{ getModelDiagnostic(scope.row).hint }}</div>
                                        </div>
                                        <span class="qdd-rank-badge is-failed"><i class="el-icon-warning"></i></span>
                                    </el-tooltip>
                                </div>
                                <span v-else-if="scope.row.isPermutedNull" class="qdd-rank-badge is-null" :title="$t('views.dashboard.admin.components.QueueTable.dialog.leaderboard.permuted_null_control')">NULL</span>
                                <span v-else class="qdd-rank-badge" :class="{ 'is-first': (scope.row.rank || (modelsPageOffset + scope.$index + 1)) === 1 }">
                                    #{{ scope.row.rank || (modelsPageOffset + scope.$index + 1) }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column
                            align="left"
                            min-width="220"
                            prop="modelName"
                            sortable="custom"
                            :label="$t('views.dashboard.admin.components.QueueTable.dialog.models_table.header.analasys_method')"
                        >
                            <template slot-scope="scope">
                                <div class="qdd-algo-cell">
                                    <div class="qdd-algo-cell__main">
                                        <span class="qdd-algo-cell__label">{{ getModelDisplayLabel(scope.row) }}</span>
                                        <code v-if="scope.row.modelName" class="qdd-code-tag">{{ scope.row.modelName }}</code>
                                        <span v-if="scope.row.isPermutedNull" class="qdd-null-tag">{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.permuted_null") }}</span>
                                    </div>
                                    <div class="qdd-algo-cell__sub">
                                        <span>{{ $t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.model_number", { id: scope.row.modelID }) }}</span>
                                        <template v-if="hasModelDiagnostic(scope.row)">
                                            <span v-if="scope.row.errorCode && (getModelDiagnostic(scope.row).summary || getModelDiagnostic(scope.row).hint)" class="qdd-err-code">{{ scope.row.errorCode }}</span>
                                            <span
                                                v-if="getModelDiagnostic(scope.row).summary"
                                                class="qdd-algo-cell__err"
                                                :title="getModelDiagnostic(scope.row).summary"
                                            >
                                                · {{ getModelDiagnostic(scope.row).summary }}
                                            </span>
                                        </template>
                                    </div>
                                    <div
                                        v-if="hasModelDiagnostic(scope.row) && getModelDiagnostic(scope.row).hint"
                                        class="qdd-remediation-hint"
                                        :title="getModelDiagnostic(scope.row).hint"
                                    >
                                        <i class="el-icon-info" aria-hidden="true"></i>
                                        <span>{{ getModelDiagnostic(scope.row).hint }}</span>
                                    </div>
                                </div>
                            </template>
                        </el-table-column>

                        <el-table-column v-if="currentQueueResamples.length > 1" align="center" width="76" :label="$t('globals.common.split')">
                            <template slot-scope="scope">
                                <span class="qdd-mono-id">#{{ scope.row.resampleID }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column
                            align="center"
                            width="112"
                            prop="training_time"
                            sortable="custom"
                            :label="$t('views.dashboard.admin.components.QueueTable.dialog.leaderboard.col_runtime')"
                        >
                            <template slot-scope="scope">
                                <span v-if="hasMetricValue(scope.row.training_time) && Number(scope.row.training_time) > 0" class="queue-tabular-val">
                                    {{ scope.row.training_time | millisecondsToStr }}
                                </span>
                                <span v-else-if="hasMetricValue(scope.row.processing_time) && Number(scope.row.processing_time) > 0" class="queue-tabular-val">
                                    {{ scope.row.processing_time | millisecondsToStr }}
                                </span>
                                <span v-else class="queue-muted-val">&lt;1s</span>
                            </template>
                        </el-table-column>

                        <el-table-column
                            min-width="136"
                            align="right"
                            v-for="(performanceItem, performanceIndex) in selectedPerformace"
                            :prop="'performance|' + performanceItem"
                            :key="performanceItem + '_' + performanceIndex"
                            :label="getPerformanceVariableShortTitle(performanceItem)"
                            sortable="custom"
                            :sort-orders="['descending', 'ascending']"
                        >
                            <template slot-scope="scope">
                                <div v-if="canShowModelMetrics(scope.row) && scope.row.performance && hasMetricValue(scope.row.performance[performanceItem])" class="qdd-table-metric">
                                    <div class="qdd-table-metric__nums">
                                        <strong class="queue-tabular-val">{{ formatInspectorMetric(performanceItem, scope.row.performance[performanceItem]) }}</strong>
                                        <small v-if="formatInspectorMetricPct(performanceItem, scope.row.performance[performanceItem])" class="qdd-table-metric__pct">
                                            {{ formatInspectorMetricPct(performanceItem, scope.row.performance[performanceItem]) }}
                                        </small>
                                    </div>
                                    <div v-if="getMetricBarPercent(performanceItem, scope.row.performance[performanceItem]) !== null" class="qdd-score-bar is-table">
                                        <div
                                            class="qdd-score-bar__fill"
                                            :class="{ 'is-top': scope.row.rank === 1 && !scope.row.isPermutedNull }"
                                            :style="{ width: getMetricBarPercent(performanceItem, scope.row.performance[performanceItem]) + '%' }"
                                        ></div>
                                    </div>
                                </div>
                                <span v-else class="queue-muted-val">—</span>
                            </template>
                        </el-table-column>
                    </el-table>

                    <div v-if="!modelsListLoading && displayedModelsList.length > 25" class="qdd-models-pagination">
                        <el-pagination
                            background
                            small
                            :current-page.sync="modelsPage"
                            :page-size.sync="modelsPageSize"
                            :page-sizes="[25, 50, 100]"
                            :total="displayedModelsList.length"
                            :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                            @size-change="modelsPage = 1"
                        ></el-pagination>
                    </div>
                </section>
            </div>

            <!-- Dedicated Action Footer -->
            <div slot="footer" class="qdd-footer">
                <div class="qdd-footer__ids">
                    <button
                        type="button"
                        class="qdd-copy-chip"
                        :disabled="!hasMetricValue(selectedQueueID)"
                        :title="$t('globals.buttons.copy')"
                        @click="copyBadgeText(selectedQueueID, $event)"
                    >
                        <i class="el-icon-document-copy" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTable.dialog.footer.queue_number", { id: hasMetricValue(selectedQueueID) ? selectedQueueID : "—" }) }}</span>
                    </button>
                    <button
                        v-if="selectedResampleIDs.length > 0"
                        type="button"
                        class="qdd-copy-chip"
                        :title="$t('globals.buttons.copy')"
                        @click="copyBadgeText(selectedResampleIDs.join(', '), $event)"
                    >
                        <i class="el-icon-document-copy" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTable.dialog.splits.split_number", { id: selectedResampleIDs.join(", ") }) }}</span>
                    </button>
                </div>
                <div class="qdd-footer__actions">
                    <help-tooltip
                        v-if="hasMetricValue(activeQueueDisplay.queueID)"
                        :content="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.tooltip')"
                        :aria-label="$t('views.dashboard.admin.components.QueueTable.table.operations.clone.title')"
                        placement="top"
                        :max-width="260"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="small"
                            type="primary"
                            plain
                            icon="el-icon-document-copy"
                            :loading="isCloningQueue(activeQueueDisplay.queueID)"
                            :disabled="cloningQueueId !== null && !isCloningQueue(activeQueueDisplay.queueID)"
                            @click="handleDialogOperation('clone')"
                        >{{ $t("views.dashboard.admin.components.QueueTable.table.operations.clone.title") }}</el-button>
                    </help-tooltip>
                    <el-button
                        v-if="activeQueueRow"
                        size="small"
                        plain
                        icon="el-icon-download"
                        @click="handleDialogOperation('download')"
                    >{{ $t("views.dashboard.admin.components.QueueTable.table.operations.download.title") }}</el-button>
                    <el-button
                        v-if="Number(activeQueueDisplay.status) === 5"
                        size="small"
                        type="success"
                        class="qdd-explore-cta"
                        icon="el-icon-data-analysis"
                        @click="handleDialogOperation('explore')"
                    >{{ $t("views.dashboard.admin.components.QueueTable.table.operations.explore.title") }}</el-button>
                    <el-button
                        size="small"
                        @click="closeQueueDetailsDialog"
                    >{{ $t("globals.buttons.close") }}</el-button>
                </div>
            </div>
        </el-dialog>
    </div>
</template>
<script>
import axios from "axios";
import {
    fetchQueueList as apiFetchQueueList,
    fetchQueueTelemetry,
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
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { translateTelemetryError, translateTelemetryStage } from "@/utils/i18n";
import { cloneAndTweakQueue } from "@/utils/cloneQueueAction";
import QueueTelemetryDrawer from "./QueueTelemetryDrawer.vue";

var TERMINAL_TELEMETRY_STATUSES = [2, 5, 6, 7];
var EMPTY_TELEMETRY_ENTRY = Object.freeze({
    data: null,
    loading: false,
    error: "",
    errorObj: null,
    fetchedAtMs: 0
});

const ACTIVE_POLL_STATUSES = [0, 1, 3, 4, 8];
const ACTIVE_RUNNING_STATUSES = [3, 4, 8];
const WAITING_ELIGIBLE_STATUSES = [1, 3, 4, 8];
const CANCELABLE_STATUSES = [0, 1, 3, 7];
const ALLOWED_PAGE_SIZES = [10, 20, 30, 50];
const DASH_SESSION_SCOPE = "dash";
const DASH_QUERY_DEFAULTS = { page: "1", limit: "20", sort: "desc" };

function parseSortToken(raw) {
    if (raw === "asc" || raw === "+") {
        return "+";
    }
    if (raw === "desc" || raw === "-") {
        return "-";
    }
    return null;
}

function parseNumericMetric(val) {
    if (val === null || typeof val === "undefined" || val === "") {
        return null;
    }
    const num = Number(val);
    return isFinite(num) ? num : null;
}

export default {
    name: "QueueTable",
    components: {
        QueueTelemetryDrawer: QueueTelemetryDrawer
    },
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    data() {
        return {
            queueList: [],
            queueListHash: "",
            expandedQueueIds: [],
            telemetryByQueueId: {},
            dialogQueueDetails: false,
            queueListLoading: true,
            manualRefreshing: false,

            // Plain object maps keyed by queueID / resamplesIDsHash (replaces sparse arrays)
            resamplesList: {},
            queueSummaries: {},
            resamplesListLoading: false,

            selectedResampleIDs: [],
            selectedResampleIDsHash: "",
            // Array of frozen objects holding all models for selected resamples
            modelsList: [],
            modelsListLoading: false,

            performaceVariables: {},
            selectedPerformace: [],
            modelStatusFilter: "all",
            modelSearchQuery: "",
            modelsPage: 1,
            modelsPageSize: 25,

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
            cloningQueueId: null,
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
        hasActiveTelemetryTargets: function() {
            var i;
            var row;
            for (i = 0; i < this.expandedQueueIds.length; i++) {
                row = this.findQueueRowById(this.expandedQueueIds[i]);
                if (row && ACTIVE_POLL_STATUSES.indexOf(Number(row.status)) !== -1) {
                    return true;
                }
            }
            if (this.dialogQueueDetails) {
                var detailsRow = this.activeQueueRow;
                if (!detailsRow && this._activeDetailsQueueID !== null) {
                    detailsRow = this.findQueueRowById(this._activeDetailsQueueID);
                }
                if (detailsRow && ACTIVE_POLL_STATUSES.indexOf(Number(detailsRow.status)) !== -1) {
                    return true;
                }
            }
            return false;
        },
        hasClaimedActiveTelemetryTargets: function() {
            var i;
            var qid;
            var row;
            for (i = 0; i < this.expandedQueueIds.length; i++) {
                qid = this.expandedQueueIds[i];
                row = this.findQueueRowById(qid);
                if (row && ACTIVE_POLL_STATUSES.indexOf(Number(row.status)) !== -1 && !this.isRowTelemetryUnclaimed(row, qid)) {
                    return true;
                }
            }
            if (this.dialogQueueDetails) {
                var detailsRow = this.activeQueueRow;
                if (!detailsRow && this._activeDetailsQueueID !== null) {
                    detailsRow = this.findQueueRowById(this._activeDetailsQueueID);
                }
                var detailsQid = detailsRow ? this.getRowQueueID(detailsRow) : this._activeDetailsQueueID;
                if (
                    detailsRow &&
                    ACTIVE_POLL_STATUSES.indexOf(Number(detailsRow.status)) !== -1 &&
                    !this.isRowTelemetryUnclaimed(detailsRow, detailsQid)
                ) {
                    return true;
                }
            }
            return false;
        },
        isAnyRowEditing() {
            return this.queueList.some(function (row) {
                return Boolean(row && row.edit && row.edit.queueName === true);
            });
        },
        hasActiveFilter() {
            return Boolean(this.queueFilterQuery.queueID && String(this.queueFilterQuery.queueID).trim().length > 0);
        },
        emptyTableText: function () {
            if (this.hasActiveFilter) {
                return this.$t("views.dashboard.admin.components.QueueTable.table.no_filter_matches");
            }
            return this.$t("views.dashboard.admin.components.QueueTable.table.no_data");
        },
        currentQueueResamples() {
            if (!this.hasMetricValue(this.selectedQueueID)) {
                return [];
            }
            return this.resamplesList[this.selectedQueueID] || [];
        },
        activeQueueRow() {
            if (!this.hasMetricValue(this.selectedQueueID)) {
                return null;
            }
            const target = String(this.selectedQueueID);
            for (let i = 0; i < this.queueList.length; i++) {
                const r = this.queueList[i];
                if (r && String(this.getRowQueueID(r)) === target) {
                    return r;
                }
            }
            return null;
        },
        activeQueueSummary() {
            if (!this.hasMetricValue(this.selectedQueueID)) {
                return null;
            }
            return this.queueSummaries[this.selectedQueueID] || null;
        },
        activeQueueDisplay() {
            const sum = this.activeQueueSummary;
            const row = this.activeQueueRow;
            const qid = sum && this.hasMetricValue(sum.queueID)
                ? sum.queueID
                : (row ? this.getRowQueueID(row) : this.selectedQueueID);
            var rawMode = sum && sum.outcomeMode ? String(sum.outcomeMode).toLowerCase() : "classification";
            var modeMap = {
                classification: this.$t("globals.common.classification"),
                regression: this.$t("globals.common.regression"),
                survival: this.$t("globals.common.survival"),
            };
            const outcomes = sum && Array.isArray(sum.outcomes) ? sum.outcomes : [];
            let primaryOutcome = "";
            if (outcomes.length > 0 && outcomes[0] && outcomes[0].original) {
                primaryOutcome = outcomes[0].original;
            }
            return {
                queueID: qid,
                queueName: (sum && sum.queueName) ? sum.queueName : (row && row.queueName ? row.queueName : ""),
                status: sum && this.hasMetricValue(sum.status) ? Number(sum.status) : (row ? Number(row.status) : null),
                created: (sum && sum.created) ? sum.created : (row ? row.created : null),
                queueProcessingTime: sum && this.hasMetricValue(sum.queueProcessingTime)
                    ? Number(sum.queueProcessingTime)
                    : (row ? Number(row.queueProcessingTime || 0) : 0),
                sparsity: sum && this.hasMetricValue(sum.sparsity)
                    ? Number(sum.sparsity)
                    : (row ? Number(row.sparsity || 0) : 0),
                queueExtraction: sum && this.hasMetricValue(sum.queueExtraction)
                    ? Number(sum.queueExtraction)
                    : (row ? Number(row.queueExtraction || 0) : 0),
                backwardSelection: sum ? Number(sum.backwardSelection || 0) : 0,
                impute: sum ? Number(sum.impute || 0) : 0,
                outcomeMode: modeMap[rawMode] ? rawMode : "classification",
                outcomeModeLabel: modeMap[rawMode] || this.$t("globals.common.classification"),
                outcomes: outcomes,
                primaryOutcome: primaryOutcome,
                survivalTimeColumn: sum && sum.survivalTimeColumn ? sum.survivalTimeColumn : null,
                groupColumn: sum && sum.groupColumn ? sum.groupColumn : null,
                imbalanceSampling: sum && sum.imbalanceSampling ? String(sum.imbalanceSampling) : "none",
                permuteLabels: Boolean(sum && sum.permuteLabels),
                partitionSplit: sum && this.hasMetricValue(sum.partitionSplit) ? Number(sum.partitionSplit) : null,
                preProcess: sum && Array.isArray(sum.preProcess) ? sum.preProcess : [],
                featuresCount: sum && this.hasMetricValue(sum.featuresCount) ? Number(sum.featuresCount) : 0,
                packagesCount: sum && this.hasMetricValue(sum.packagesCount)
                    ? Number(sum.packagesCount)
                    : (row && Array.isArray(row.packages) ? row.packages.length : 0),
                configuredPackages: sum && Array.isArray(sum.configuredPackages) ? sum.configuredPackages : [],
                modelsTotal: sum && this.hasMetricValue(sum.modelsTotal)
                    ? Number(sum.modelsTotal)
                    : (row ? Number(row.modelsTotal || 0) : 0),
                modelsSuccess: sum && this.hasMetricValue(sum.modelsSuccess)
                    ? Number(sum.modelsSuccess)
                    : (row ? Number(row.modelsSuccess || 0) : 0),
                serverQueue: (sum && sum.serverQueue) ? sum.serverQueue : (row && row.serverQueue ? row.serverQueue : null),
                progressSummary: (sum && sum.progressSummary) ? sum.progressSummary : (row && row.progressSummary ? row.progressSummary : null),
            };
        },
        activeQueueConfigChips: function () {
            var d = this.activeQueueDisplay;
            var chips = [];
            if (d.outcomes && d.outcomes.length > 0) {
                var oNames = [];
                for (var i = 0; i < d.outcomes.length; i++) {
                    var o = d.outcomes[i];
                    if (o && o.original) {
                        var lbl = o.original;
                        if (d.outcomeMode === "classification" && o.uniqueCount && Number(o.uniqueCount) >= 2) {
                            var classCount = Number(o.uniqueCount);
                            lbl += " " + this.$tc(
                                "views.dashboard.admin.components.QueueTable.dialog.config.classes_paren",
                                classCount,
                                { count: classCount }
                            );
                        }
                        oNames.push(lbl);
                    }
                }
                if (d.outcomeMode === "survival" && d.survivalTimeColumn) {
                    chips.push({ label: this.$t("globals.common.survival"), value: d.survivalTimeColumn + " / " + oNames.join(", "), tone: "primary" });
                } else if (oNames.length > 0) {
                    chips.push({ label: this.$t("views.dashboard.admin.components.QueueTable.dialog.splits.col_target"), value: oNames.join(", "), tone: "primary" });
                }
            }
            if (d.partitionSplit && d.partitionSplit > 0 && d.partitionSplit < 100) {
                chips.push({
                    label: this.$t("globals.common.split"),
                    value: d.partitionSplit + "% / " + (100 - d.partitionSplit) + "%",
                    tone: "",
                });
            }
            if (d.groupColumn) {
                chips.push({ label: this.$t("views.dashboard.admin.components.QueueTable.dialog.config.donor_cv"), value: d.groupColumn, tone: "accent" });
            }
            if (d.preProcess && d.preProcess.length > 0) {
                var ppMap = {
                    asinh5: "Arcsinh (/5)",
                    asinh150: "Arcsinh (/150)",
                    log2_lod: "log2(x+LOD)",
                    clr: "CLR",
                    pareto: "Pareto",
                    YeoJohnson: "Yeo-Johnson",
                    BoxCox: "Box-Cox",
                };
                var ppFormatted = d.preProcess.map(function (p) {
                    return ppMap[p] || p;
                });
                chips.push({ label: this.$t("views.dashboard.admin.components.QueueTable.dialog.config.prep"), value: ppFormatted.join(", "), tone: "" });
            }
            if (d.imbalanceSampling && d.imbalanceSampling !== "none") {
                chips.push({ label: this.$t("views.dashboard.admin.components.QueueTable.dialog.config.sampling"), value: d.imbalanceSampling.toUpperCase(), tone: "accent" });
            }
            if (d.backwardSelection > 0) {
                chips.push({ label: "", value: this.$t("views.dashboard.admin.components.QueueTable.dialog.config.rfe_active"), tone: "accent" });
            }
            if (d.queueExtraction > 0) {
                chips.push({ label: "", value: this.$t("views.dashboard.admin.components.QueueTable.dialog.config.feature_extraction"), tone: "" });
            }
            if (d.permuteLabels || this.hasPermutedNullResamples) {
                chips.push({ label: "", value: this.$t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.permuted_null_control"), tone: "warn" });
            }
            return chips;
        },
        hasPermutedNullResamples() {
            const rows = this.currentQueueResamples;
            for (let i = 0; i < rows.length; i++) {
                if (this.isPermutedNullRow(rows[i])) {
                    return true;
                }
            }
            return false;
        },
        selectedResampleRows() {
            const rows = this.currentQueueResamples;
            if (!Array.isArray(rows) || rows.length === 0) {
                return [];
            }
            const idMap = {};
            for (let i = 0; i < this.selectedResampleIDs.length; i++) {
                idMap[String(this.selectedResampleIDs[i])] = true;
            }
            const matched = [];
            for (let j = 0; j < rows.length; j++) {
                if (rows[j] && idMap[String(rows[j].resampleID)]) {
                    matched.push(rows[j]);
                }
            }
            return matched.length > 0 ? matched : [rows[0]];
        },
        availablePerformanceVars() {
            const vars = this.performaceVariables[this.selectedResampleIDsHash];
            return Array.isArray(vars) ? vars : [];
        },
        quickMetricChips() {
            const avail = this.availablePerformanceVars;
            if (!avail || avail.length === 0) {
                return [];
            }
            const mode = this.activeQueueDisplay.outcomeMode;
            let preferred = ["Accuracy", "PredictAUC", "BalancedAccuracy", "F1", "Sensitivity", "Specificity", "Recall", "Precision", "Kappa"];
            if (mode === "regression") {
                preferred = ["RMSE", "Rsquared", "MAE", "PearsonR", "SpearmanRho", "TrainRMSE"];
            } else if (mode === "survival") {
                preferred = ["CIndex", "LogRankPValue", "HazardRatio", "TrainCIndex"];
            }
            const chips = [];
            for (let i = 0; i < preferred.length; i++) {
                if (avail.indexOf(preferred[i]) !== -1 && chips.length < 6) {
                    chips.push(preferred[i]);
                }
            }
            if (chips.length === 0) {
                for (let j = 0; j < avail.length && chips.length < 5; j++) {
                    chips.push(avail[j]);
                }
            }
            return chips;
        },
        primaryMetricKey() {
            if (this.selectedPerformace.length > 0) {
                return this.selectedPerformace[0];
            }
            if (this.availablePerformanceVars.length > 0) {
                return this.availablePerformanceVars[0];
            }
            const mode = this.activeQueueDisplay.outcomeMode;
            if (mode === "regression") {
                return "RMSE";
            }
            if (mode === "survival") {
                return "CIndex";
            }
            return "Accuracy";
        },
        succeededModelsCount() {
            let count = 0;
            for (let i = 0; i < this.modelsList.length; i++) {
                if (this.modelsList[i] && Number(this.modelsList[i].status) > 0) {
                    count += 1;
                }
            }
            return count;
        },
        failedModelsCount() {
            let count = 0;
            for (let i = 0; i < this.modelsList.length; i++) {
                if (this.modelsList[i] && Number(this.modelsList[i].status) <= 0) {
                    count += 1;
                }
            }
            return count;
        },
        displayedModelsList() {
            const list = Array.isArray(this.modelsList) ? this.modelsList : [];
            const filterMode = this.modelStatusFilter;
            const query = typeof this.modelSearchQuery === "string" ? this.modelSearchQuery.trim().toLowerCase() : "";
            if (filterMode === "all" && !query) {
                return list;
            }
            const out = [];
            for (let i = 0; i < list.length; i++) {
                const m = list[i];
                if (!m) {
                    continue;
                }
                const ok = Number(m.status) > 0;
                if (filterMode === "success" && !ok) {
                    continue;
                }
                if (filterMode === "failed" && ok) {
                    continue;
                }
                if (query) {
                    var code = m.modelName ? String(m.modelName).toLowerCase() : "";
                    var lbl = this.getModelDisplayLabel(m).toLowerCase();
                    var idStr = m.modelID !== null && typeof m.modelID !== "undefined" ? String(m.modelID) : "";
                    var splitStr = m.resampleID !== null && typeof m.resampleID !== "undefined" ? String(m.resampleID) : "";
                    if (
                        code.indexOf(query) === -1 &&
                        lbl.indexOf(query) === -1 &&
                        idStr.indexOf(query) === -1 &&
                        splitStr.indexOf(query) === -1
                    ) {
                        continue;
                    }
                }
                out.push(m);
            }
            return out;
        },
        modelsPageOffset: function () {
            return (this.modelsPage - 1) * this.modelsPageSize;
        },
        pagedModelsList: function () {
            var list = this.displayedModelsList;
            var start = this.modelsPageOffset;
            return list.slice(start, start + this.modelsPageSize);
        },
        dialogKpiSummary() {
            const d = this.activeQueueDisplay;
            const pKey = this.primaryMetricKey;
            const pTitle = this.getPerformanceVariableShortTitle(pKey);
            const lowerBetter = this.isLowerBetterMetric(pKey);

            // 1. Best Model KPI
            let bestModel = null;
            let bestNum = null;
            for (let i = 0; i < this.modelsList.length; i++) {
                const m = this.modelsList[i];
                if (!m || Number(m.status) <= 0 || m.isPermutedNull || !this.canShowModelMetrics(m)) {
                    continue;
                }
                const val = m.performance ? parseNumericMetric(m.performance[pKey]) : null;
                if (val === null) {
                    if (!bestModel) {
                        bestModel = m;
                    }
                    continue;
                }
                if (bestNum === null || (lowerBetter ? val < bestNum : val > bestNum)) {
                    bestNum = val;
                    bestModel = m;
                }
            }

            var bestEyebrow = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.top_metric", { metric: pTitle });
            var bestValue = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.pending");
            var bestSub = d.packagesCount > 0
                ? this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.configured_algorithms_count", d.packagesCount, { count: d.packagesCount })
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.no_models_evaluated");
            if (bestModel && bestNum !== null) {
                var pctStr = this.formatInspectorMetricPct(pKey, bestNum);
                bestValue = pctStr ? pctStr : this.formatInspectorMetric(pKey, bestNum);
                bestSub = this.getModelDisplayLabel(bestModel) + (bestModel.modelName ? " (" + bestModel.modelName + ")" : "");
            } else if (Number(d.status) === 2) {
                bestEyebrow = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.configured");
                bestValue = d.packagesCount > 0
                    ? this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.algorithms_count", d.packagesCount, { count: d.packagesCount })
                    : this.$t("views.dashboard.admin.components.QueueTable.status_map.2");
                if (d.configuredPackages.length > 0) {
                    bestSub = d.configuredPackages
                        .slice(0, 3)
                        .map(function (p) {
                            return p.internal_id || p.label;
                        })
                        .join(", ") + (d.configuredPackages.length > 3 ? " +" + (d.configuredPackages.length - 3) : "");
                } else {
                    bestSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.stopped_before_training");
                }
            }

            // 2. Cohort & Features KPI
            var activeSplit = this.selectedResampleRows.length > 0 ? this.selectedResampleRows[0] : null;
            var cohortValue = "—";
            var cohortSub = d.featuresCount > 0
                ? this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.selected_features_count", d.featuresCount, { count: d.featuresCount })
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.awaiting_split_meta");
            if (activeSplit) {
                var nTot = Number(activeSplit.samplesTotal || 0);
                var nTr = Number(activeSplit.samplesTraining || 0);
                var nTe = Number(activeSplit.samplesTesting || 0);
                var fTot = Number(activeSplit.featuresTotal || d.featuresCount || 0);
                var samplesText = nTot > 0
                    ? this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.samples_count", nTot, { count: nTot })
                    : "N/A";
                cohortValue = fTot > 0
                    ? this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.cohort_with_feat", { samples: samplesText, features: fTot })
                    : samplesText;
                if (nTr > 0 || nTe > 0) {
                    cohortSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.train_test_ratio", { train: nTr, test: nTe });
                    if (this.selectedResampleRows.length > 1) {
                        var extraSplits = this.selectedResampleRows.length - 1;
                        cohortSub += " " + this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.extra_splits_suffix", extraSplits, { count: extraSplits });
                    }
                } else if (d.partitionSplit) {
                    cohortSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.planned_split", { train: d.partitionSplit, test: 100 - d.partitionSplit });
                }
            } else if (d.featuresCount > 0) {
                cohortValue = this.$tc("views.dashboard.admin.components.QueueTable.dialog.kpi.features_count", d.featuresCount, { count: d.featuresCount });
                cohortSub = d.partitionSplit
                    ? this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.planned_train_test_pct", { train: d.partitionSplit, test: 100 - d.partitionSplit })
                    : d.outcomeModeLabel;
            }

            // 3. Model Execution KPI
            var totalM = this.modelsList.length > 0 ? this.modelsList.length : d.modelsTotal;
            var succM = this.modelsList.length > 0 ? this.succeededModelsCount : d.modelsSuccess;
            var failM = Math.max(0, totalM - succM);
            var modelsValue = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.models_passed", { passed: succM, total: totalM });
            var modelsToneClass = succM > 0 && failM === 0 ? "is-emerald" : (failM > 0 ? "is-amber" : "");
            var modelsSub = d.queueProcessingTime > 0
                ? this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.task_runtime", { duration: this.$options.filters.millisecondsToStr(d.queueProcessingTime) })
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.no_active_runtime");
            if (totalM === 0) {
                var expected = d.packagesCount * Math.max(1, this.currentQueueResamples.length || 1);
                modelsValue = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.models_run", { run: 0, total: expected });
                modelsToneClass = "";
            } else if (failM > 0) {
                modelsSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.models_failed_hint", { count: failM });
            }

            // 4. Statistical Benchmark KPI
            var benchEyebrow = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.benchmark");
            var benchValue = d.outcomeModeLabel;
            var benchSub = d.partitionSplit
                ? this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.holdout_split", { train: d.partitionSplit, test: 100 - d.partitionSplit })
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.standard_evaluation");
            var benchToneClass = "";
            var cs = activeSplit && activeSplit.chanceStats ? activeSplit.chanceStats : null;
            if (cs && cs.thresholds && cs.thresholds.theoretical && typeof cs.thresholds.theoretical.alpha05 === "number") {
                var thr05 = Number(cs.thresholds.theoretical.alpha05);
                var theo = Number(cs.theoreticalChance || 0.5);
                var nir = Number(cs.majorityClassNIR || theo);
                benchEyebrow = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.chance_eyebrow", { n: cs.nTest });
                benchValue = (thr05 * 100).toFixed(1) + "%";
                var topAcc = null;
                for (var k = 0; k < this.modelsList.length; k++) {
                    var cand = this.modelsList[k];
                    if (cand && Number(cand.status) > 0 && !cand.isPermutedNull && cand.performance) {
                        var aVal = parseNumericMetric(cand.performance.Accuracy);
                        if (aVal !== null && (topAcc === null || aVal > topAcc)) {
                            topAcc = aVal;
                        }
                    }
                }
                if (topAcc !== null) {
                    if (topAcc >= thr05) {
                        benchToneClass = "is-emerald";
                        benchSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.chance_above", { nir: (nir * 100).toFixed(0) });
                    } else {
                        benchToneClass = "is-amber";
                        benchSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.chance_below_small_n", { base: (theo * 100).toFixed(0), nir: (nir * 100).toFixed(1) });
                    }
                } else {
                    benchSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.chance_base", { base: (theo * 100).toFixed(0), nir: (nir * 100).toFixed(1) });
                }
            } else if (d.groupColumn) {
                benchValue = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.donor_group_kfold");
                benchSub = this.$t("views.dashboard.admin.components.QueueTable.dialog.kpi.grouped_by", { column: d.groupColumn });
            }

            return {
                bestEyebrow: bestEyebrow,
                bestValue: bestValue,
                bestSub: bestSub,
                cohortValue: cohortValue,
                cohortSub: cohortSub,
                modelsValue: modelsValue,
                modelsSub: modelsSub,
                modelsToneClass: modelsToneClass,
                benchEyebrow: benchEyebrow,
                benchValue: benchValue,
                benchSub: benchSub,
                benchToneClass: benchToneClass,
            };
        },
        lastUpdatedLabel: function () {
            if (!this.lastUpdatedAt) {
                return "";
            }
            var diffSec = Math.max(0, Math.floor((this.nowTick - this.lastUpdatedAt) / 1000));
            var prefix = this.hasActiveQueueTasks
                ? this.$t("views.dashboard.admin.components.QueueTable.poll.live")
                : this.$t("views.dashboard.admin.components.QueueTable.poll.idle");
            if (diffSec < 10) {
                return this.$t("views.dashboard.admin.components.QueueTable.poll.updated_just_now", { status: prefix });
            }
            if (diffSec < 60) {
                return this.$t("views.dashboard.admin.components.QueueTable.poll.updated_seconds_ago", { status: prefix, seconds: diffSec });
            }
            var mins = Math.floor(diffSec / 60);
            return this.$t("views.dashboard.admin.components.QueueTable.poll.updated_minutes_ago", { status: prefix, minutes: mins });
        },
        pollStatusTooltip: function () {
            return this.hasActiveQueueTasks
                ? this.$t("views.dashboard.admin.components.QueueTable.poll.tooltip_live")
                : this.$t("views.dashboard.admin.components.QueueTable.poll.tooltip_idle");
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
        this._pendingDetailsQueueID = null;
        this._activeDetailsQueueID = null;
        this._telemetryCancelTokens = {};
        this._telemetryReqSeqByQueueId = {};
        this._telemetryPoller = null;
        this._telemetryPollTick = 0;
        this._silentInspectorSync = false;
        this.hydrateDashboardState();
    },
    mounted() {
        // Reflect hydrated state into URL/sessionStorage while on /dashboard
        this.syncDashboardState();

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

        // Live 2.5s telemetry polling while claimed (throttled to 8s while waiting unclaimed in queue)
        var self = this;
        this._telemetryPoller = createVisibilityPoller({
            fn: function() {
                return self.pollActiveTelemetry();
            },
            getInterval: function() {
                return self.hasClaimedActiveTelemetryTargets ? 2500 : 8000;
            },
            shouldRun: function() {
                return self.hasActiveTelemetryTargets;
            },
            immediate: false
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
        if (this._telemetryPoller) {
            this._telemetryPoller.stop();
            this._telemetryPoller = null;
        }
        this.cancelAllTelemetryRequests();
        this.cancelRequestSource("_queueListCancelSource");
        this.cancelRequestSource("_resamplesCancelSource");
        this.cancelRequestSource("_modelsCancelSource");
    },
    methods: {
        hydrateDashboardState() {
            var rawSaved = readSessionState(DASH_SESSION_SCOPE, {});
            var saved = rawSaved && typeof rawSaved === "object" && !Array.isArray(rawSaved) ? rawSaved : {};
            var isDash = Boolean(this.$route && this.$route.path === "/dashboard");
            var q = isDash && this.$route.query && typeof this.$route.query === "object" ? this.$route.query : {};

            var hasUrlQ = Object.prototype.hasOwnProperty.call(q, "q");
            var resolvedQ = "";
            if (hasUrlQ && typeof q.q === "string") {
                resolvedQ = q.q.trim();
            } else if (!hasUrlQ && typeof saved.q === "string") {
                resolvedQ = saved.q.trim();
            }

            var urlSort = parseSortToken(q.sort);
            var savedSort = parseSortToken(saved.sort);
            var resolvedSort = urlSort !== null ? urlSort : (savedSort !== null ? savedSort : "-");

            var urlPage = parsePositiveInt(q.page);
            var savedPage = parsePositiveInt(saved.page);
            var resolvedPage = urlPage !== null ? urlPage : (savedPage !== null ? savedPage : 1);

            var urlLimit = parsePositiveInt(q.limit);
            var savedLimit = parsePositiveInt(saved.limit);
            var resolvedLimit = 20;
            if (urlLimit !== null && ALLOWED_PAGE_SIZES.indexOf(urlLimit) !== -1) {
                resolvedLimit = urlLimit;
            } else if (savedLimit !== null && ALLOWED_PAGE_SIZES.indexOf(savedLimit) !== -1) {
                resolvedLimit = savedLimit;
            }

            this.queueFilterQuery.queueID = resolvedQ !== "" ? resolvedQ : undefined;
            this.queueFilterQuery.sort = resolvedSort;
            this.queueFilterQuery.page = resolvedPage;
            this.queueFilterQuery.limit = resolvedLimit;

            var hasUrlDetails = Object.prototype.hasOwnProperty.call(q, "details");
            var urlDetails = hasUrlDetails ? parsePositiveInt(q.details) : null;
            var savedDetails = parsePositiveInt(saved.detailsQueueID);
            this._pendingDetailsQueueID = urlDetails !== null ? urlDetails : (!hasUrlDetails ? savedDetails : null);
        },
        syncDashboardState(detailsOverride) {
            var detailsVal = null;
            if (typeof detailsOverride !== "undefined") {
                detailsVal = parsePositiveInt(detailsOverride);
            } else if (this.dialogQueueDetails && this._activeDetailsQueueID !== null) {
                detailsVal = this._activeDetailsQueueID;
            } else if (this._pendingDetailsQueueID !== null) {
                detailsVal = this._pendingDetailsQueueID;
            }

            var trimmedQ = typeof this.queueFilterQuery.queueID === "string"
                ? this.queueFilterQuery.queueID.trim()
                : (this.hasMetricValue(this.queueFilterQuery.queueID) ? String(this.queueFilterQuery.queueID).trim() : "");
            var sortStr = this.queueFilterQuery.sort === "+" ? "asc" : "desc";
            var pageNum = parsePositiveInt(this.queueFilterQuery.page) || 1;
            var rawLimit = parsePositiveInt(this.queueFilterQuery.limit);
            var limitNum = rawLimit !== null && ALLOWED_PAGE_SIZES.indexOf(rawLimit) !== -1 ? rawLimit : 20;

            writeSessionState(DASH_SESSION_SCOPE, {
                q: trimmedQ,
                sort: sortStr,
                page: pageNum,
                limit: limitNum,
                detailsQueueID: detailsVal,
            });

            if (this.$route && this.$route.path === "/dashboard") {
                replaceRouteQuery(
                    this.$router,
                    this.$route,
                    {
                        q: trimmedQ || null,
                        sort: sortStr,
                        page: String(pageNum),
                        limit: String(limitNum),
                        details: detailsVal !== null ? String(detailsVal) : null,
                    },
                    DASH_QUERY_DEFAULTS
                );
            }
        },
        syncPaginationControl() {
            this.$nextTick(() => {
                var pager = this.$refs.queuePagination;
                if (pager && typeof pager.getValidCurrentPage === "function") {
                    pager.internalCurrentPage = pager.getValidCurrentPage(this.queueFilterQuery.page);
                }
            });
        },
        hasMetricValue(val) {
            return val !== null && typeof val !== "undefined" && val !== "";
        },
        hasModelDiagnostic: function (mRow) {
            if (!mRow) {
                return false;
            }
            return Boolean(Number(mRow.status) <= 0 || Number(mRow.status) === 3 || mRow.errorCode || mRow.errorSummary || mRow.remediationHint);
        },
        getModelDiagnostic: function (mRow) {
            if (!mRow) {
                return { summary: "", hint: "" };
            }
            var rawFallback = mRow.errorSummary || mRow.error || "";
            return translateTelemetryError(mRow.errorCode, rawFallback, mRow.remediationHint || "");
        },
        getModelErrorText: function (mRow) {
            var diag = this.getModelDiagnostic(mRow);
            if (diag.summary) {
                return diag.summary;
            }
            return Number(mRow && mRow.status) === 3
                ? this.$t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.model_skipped")
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.model_incomplete");
        },
        getModelTooltipErrorText: function (mRow) {
            var diag = this.getModelDiagnostic(mRow);
            if (diag.summary) {
                return diag.summary;
            }
            return Number(mRow && mRow.status) === 3
                ? this.$t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.status_skipped")
                : this.$t("views.dashboard.admin.components.QueueTable.dialog.leaderboard.status_failed");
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
        isWaitingInServerQueue: function(row) {
            if (!row) {
                return false;
            }
            var st = Number(row.status);
            if (WAITING_ELIGIBLE_STATUSES.indexOf(st) === -1) {
                return false;
            }
            return Boolean(row.serverQueue && row.serverQueue.isClaimed === false);
        },
        isActivelyClaimedRunningRow: function(row) {
            return Boolean(row && this.isActiveRunningStatus(row.status) && !this.isWaitingInServerQueue(row));
        },
        isRowTelemetryUnclaimed: function(row, queueId) {
            if (this.isWaitingInServerQueue(row)) {
                return true;
            }
            var entry = this.hasMetricValue(queueId) ? this.getTelemetryEntry(queueId) : null;
            var tData = entry && entry.data ? entry.data : null;
            return Boolean(tData && tData.serverQueue && tData.serverQueue.isClaimed === false);
        },
        getRowStatusTagType: function(row) {
            if (this.isWaitingInServerQueue(row)) {
                return "warning";
            }
            return this.statusFilter(row ? row.status : null, "class");
        },
        getRowStatusLabel: function(row) {
            if (this.isWaitingInServerQueue(row)) {
                return this.$t("views.dashboard.admin.components.QueueTable.server_queue.queued_label");
            }
            return this.statusFilter(row ? row.status : null, "value");
        },
        formatServerQueueCaption: function(row) {
            var sq = row && row.serverQueue ? row.serverQueue : null;
            if (!sq) {
                return "";
            }
            var pos = Math.max(1, Number(sq.queuePosition) || 1);
            var slots = Math.max(1, Number(sq.configuredSlots) || 1);
            var active = Math.max(0, Number(sq.activeLeases) || 0);
            var hasPartial = this.computeProgressPercent(row) > 0;
            if (pos <= 1) {
                return hasPartial
                    ? this.$t("views.dashboard.admin.components.QueueTable.server_queue.yielded_next_in_line", {
                          active: active,
                          slots: slots,
                      })
                    : this.$t("views.dashboard.admin.components.QueueTable.server_queue.next_in_line", {
                          active: active,
                          slots: slots,
                      });
            }
            return hasPartial
                ? this.$t("views.dashboard.admin.components.QueueTable.server_queue.yielded_position_in_line", {
                      position: pos,
                      active: active,
                      slots: slots,
                  })
                : this.$t("views.dashboard.admin.components.QueueTable.server_queue.position_in_line", {
                      position: pos,
                      active: active,
                      slots: slots,
                  });
        },
        formatActiveProgressSubtitle: function (summary) {
            if (!summary || !summary.activeModelLabel) {
                return "";
            }
            if (summary.activeStage) {
                return this.$t("views.dashboard.admin.components.QueueTable.progress.running_stage", {
                    model: summary.activeModelLabel,
                    stage: translateTelemetryStage(summary.activeStage),
                });
            }
            return this.$t("views.dashboard.admin.components.QueueTable.progress.running_only", {
                model: summary.activeModelLabel,
            });
        },
        findQueueRowById: function(queueId) {
            if (!this.hasMetricValue(queueId) || !Array.isArray(this.queueList)) {
                return null;
            }
            var target = String(queueId);
            for (var i = 0; i < this.queueList.length; i++) {
                var row = this.queueList[i];
                if (row && String(this.getRowQueueID(row)) === target) {
                    return row;
                }
            }
            return null;
        },
        getTelemetryEntry: function(queueId) {
            var key = String(queueId);
            return this.telemetryByQueueId[key] || EMPTY_TELEMETRY_ENTRY;
        },
        isQueueExpanded: function(queueId) {
            return this.expandedQueueIds.indexOf(Number(queueId)) !== -1;
        },
        cancelTelemetryRequest: function(queueId) {
            var key = String(queueId);
            if (
                this._telemetryCancelTokens &&
                this._telemetryCancelTokens[key] &&
                typeof this._telemetryCancelTokens[key].cancel === "function"
            ) {
                this._telemetryCancelTokens[key].cancel("Telemetry request cancelled");
                delete this._telemetryCancelTokens[key];
            }
        },
        cancelAllTelemetryRequests: function() {
            if (!this._telemetryCancelTokens) {
                return;
            }
            var keys = Object.keys(this._telemetryCancelTokens);
            for (var i = 0; i < keys.length; i++) {
                this.cancelTelemetryRequest(keys[i]);
            }
            this._telemetryCancelTokens = {};
        },
        handleQueueExpandChange: function(row, expandedRows) {
            var list = Array.isArray(expandedRows) ? expandedRows : [];
            var prevIds = Array.isArray(this.expandedQueueIds) ? this.expandedQueueIds : [];
            var nextIds = [];
            var i;
            var id;
            for (i = 0; i < list.length; i++) {
                id = Number(this.getRowQueueID(list[i]));
                if (isFinite(id) && nextIds.indexOf(id) === -1) {
                    nextIds.push(id);
                }
            }
            for (i = 0; i < prevIds.length; i++) {
                if (nextIds.indexOf(prevIds[i]) === -1) {
                    this.cancelTelemetryRequest(prevIds[i]);
                }
            }
            this.expandedQueueIds = nextIds;
            for (i = 0; i < nextIds.length; i++) {
                if (prevIds.indexOf(nextIds[i]) === -1) {
                    this.loadQueueTelemetry(nextIds[i], { silent: false });
                }
            }
            if (this._telemetryPoller) {
                this._telemetryPoller.reschedule();
            }
        },
        toggleMobileTelemetry: function(queueId) {
            var numId = Number(queueId);
            if (!isFinite(numId)) {
                return;
            }
            var idx = this.expandedQueueIds.indexOf(numId);
            if (idx === -1) {
                this.expandedQueueIds = this.expandedQueueIds.concat([numId]);
                this.loadQueueTelemetry(numId, { silent: false });
            } else {
                var nextIds = this.expandedQueueIds.slice();
                nextIds.splice(idx, 1);
                this.expandedQueueIds = nextIds;
                this.cancelTelemetryRequest(numId);
            }
            if (this._telemetryPoller) {
                this._telemetryPoller.reschedule();
            }
        },
        loadQueueTelemetry: function(queueId, opts) {
            var options = opts || {};
            var isSilent = Boolean(options.silent);
            var key = String(queueId);
            var self = this;

            if (!this._telemetryCancelTokens) {
                this._telemetryCancelTokens = {};
            }
            if (!this._telemetryReqSeqByQueueId) {
                this._telemetryReqSeqByQueueId = {};
            }

            this.cancelTelemetryRequest(key);
            var source = axios.CancelToken.source();
            this._telemetryCancelTokens[key] = source;
            var reqSeq = (this._telemetryReqSeqByQueueId[key] || 0) + 1;
            this._telemetryReqSeqByQueueId[key] = reqSeq;

            var prev = this.getTelemetryEntry(queueId);
            if (!isSilent || !prev.data) {
                this.$set(this.telemetryByQueueId, key, {
                    data: prev.data,
                    loading: true,
                    error: isSilent ? prev.error : "",
                    errorObj: isSilent ? prev.errorObj : null,
                    fetchedAtMs: prev.fetchedAtMs
                });
            }

            var extraConfig = {
                cancelToken: source.token
            };
            if (isSilent) {
                extraConfig.silentError = true;
            }

            return fetchQueueTelemetry(queueId, extraConfig)
                .then(function(response) {
                    if (!self._telemetryReqSeqByQueueId || self._telemetryReqSeqByQueueId[key] !== reqSeq) {
                        return;
                    }
                    if (self._telemetryCancelTokens && self._telemetryCancelTokens[key] === source) {
                        delete self._telemetryCancelTokens[key];
                    }
                    var payload = response && response.data ? response.data : null;
                    if (payload && payload.success === true && payload.message && typeof payload.message === "object") {
                        self.$set(self.telemetryByQueueId, key, {
                            data: payload.message,
                            loading: false,
                            error: "",
                            errorObj: null,
                            fetchedAtMs: Date.now()
                        });
                        return;
                    }
                    var current = self.getTelemetryEntry(queueId);
                    var errMsg =
                        payload && typeof payload.message === "string" && payload.message
                            ? payload.message
                            : self.$t("views.dashboard.admin.components.QueueTable.messages.telemetry_load_failed");
                    self.$set(self.telemetryByQueueId, key, {
                        data: current.data,
                        loading: false,
                        error: isSilent && current.data ? current.error : errMsg,
                        errorObj: isSilent && current.data ? current.errorObj : { response: response, message: errMsg },
                        fetchedAtMs: current.fetchedAtMs
                    });
                })
                .catch(function(err) {
                    if (axios.isCancel(err)) {
                        return;
                    }
                    if (!self._telemetryReqSeqByQueueId || self._telemetryReqSeqByQueueId[key] !== reqSeq) {
                        return;
                    }
                    if (self._telemetryCancelTokens && self._telemetryCancelTokens[key] === source) {
                        delete self._telemetryCancelTokens[key];
                    }
                    var current = self.getTelemetryEntry(queueId);
                    var errMsg = err && err.message ? err.message : self.$t("views.dashboard.admin.components.QueueTable.messages.telemetry_load_unable");
                    self.$set(self.telemetryByQueueId, key, {
                        data: current.data,
                        loading: false,
                        error: isSilent && current.data ? current.error : errMsg,
                        errorObj: isSilent && current.data ? current.errorObj : err,
                        fetchedAtMs: current.fetchedAtMs
                    });
                });
        },
        refreshActiveInspectorSilently: function(queueId) {
            var self = this;
            if (!this.dialogQueueDetails || !this.hasMetricValue(queueId) || String(this.selectedQueueID) !== String(queueId)) {
                return Promise.resolve();
            }
            var preservedIds = Array.isArray(this.selectedResampleIDs) ? this.selectedResampleIDs.slice() : [];
            this.cancelRequestSource("_resamplesCancelSource");
            var source = axios.CancelToken.source();
            this._resamplesCancelSource = source;
            var reqSeq = ++this._resamplesReqSeq;

            return ApiFetchQueueResamples(
                { queueIDs: [queueId] },
                { cancelToken: source.token, silentError: true }
            )
                .then(function(response) {
                    if (reqSeq !== self._resamplesReqSeq || !self.dialogQueueDetails || String(self.selectedQueueID) !== String(queueId)) {
                        return null;
                    }
                    if (response && response.data && response.data.success === true) {
                        if (response.data.queueSummary && typeof response.data.queueSummary === "object") {
                            var prevSummary = self.queueSummaries[queueId];
                            if (!prevSummary || JSON.stringify(prevSummary) !== JSON.stringify(response.data.queueSummary)) {
                                self.$set(self.queueSummaries, queueId, Object.freeze(response.data.queueSummary));
                            }
                        }
                        var rows = Array.isArray(response.data.message)
                            ? response.data.message.map(function(r) {
                                return r && typeof r === "object" ? Object.freeze(r) : r;
                            })
                            : [];
                        var prevRows = self.resamplesList[queueId];
                        if (!prevRows || JSON.stringify(prevRows) !== JSON.stringify(rows)) {
                            self._silentInspectorSync = true;
                            self.$set(self.resamplesList, queueId, Object.freeze(rows));
                            self.$nextTick(function() {
                                self._silentInspectorSync = false;
                            });
                        }
                        var currentIds = Array.isArray(self.selectedResampleIDs) && self.selectedResampleIDs.length > 0
                            ? self.selectedResampleIDs.slice()
                            : preservedIds;
                        if (currentIds.length > 0) {
                            return self.refreshResampleModelsSilently(currentIds);
                        }
                        if (rows.length > 0) {
                            self.selectFirstResampleRow(queueId);
                        }
                    }
                    return null;
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || reqSeq !== self._resamplesReqSeq) {
                        return;
                    }
                });
        },
        refreshResampleModelsSilently: function(resampleIds) {
            var self = this;
            if (!this.dialogQueueDetails || !Array.isArray(resampleIds) || resampleIds.length === 0) {
                return Promise.resolve();
            }
            var targetIds = resampleIds.slice();
            var resamplesIDsHash = md5String(JSON.stringify(targetIds));
            this.cancelRequestSource("_modelsCancelSource");
            var reqSeq = ++this._modelsReqSeq;
            var source = axios.CancelToken.source();
            this._modelsCancelSource = source;

            return ApiFetchResampleModels(
                { resampleIDs: targetIds, measurements: [] },
                { cancelToken: source.token, silentError: true }
            )
                .then(function(response) {
                    if (reqSeq !== self._modelsReqSeq || !self.dialogQueueDetails) {
                        return;
                    }
                    if (md5String(JSON.stringify(self.selectedResampleIDs)) !== resamplesIDsHash) {
                        return;
                    }
                    if (response && response.data && response.data.success === true && response.data.data) {
                        var respData = response.data.data;
                        var prevVars = self.performaceVariables[resamplesIDsHash];
                        var nextVars = Array.isArray(respData.performaceVariables)
                            ? respData.performaceVariables.slice()
                            : [];
                        if (typeof prevVars === "undefined" || (prevVars.length === 0 && nextVars.length > 0)) {
                            self.$set(self.performaceVariables, resamplesIDsHash, Object.freeze(nextVars));
                        }
                        if (self.selectedPerformace.length < 1) {
                            var availableVars = self.performaceVariables[resamplesIDsHash] || [];
                            if (availableVars.indexOf("Accuracy") !== -1) {
                                if (availableVars.indexOf("PredictAUC") !== -1) {
                                    self.selectedPerformace = ["Accuracy", "PredictAUC"];
                                } else if (availableVars.indexOf("BalancedAccuracy") !== -1) {
                                    self.selectedPerformace = ["Accuracy", "BalancedAccuracy"];
                                } else {
                                    self.selectedPerformace = ["Accuracy"];
                                }
                            } else if (availableVars.indexOf("CIndex") !== -1) {
                                self.selectedPerformace =
                                    availableVars.indexOf("LogRankPValue") !== -1
                                        ? ["CIndex", "LogRankPValue"]
                                        : ["CIndex"];
                            } else if (availableVars.indexOf("RMSE") !== -1) {
                                self.selectedPerformace =
                                    availableVars.indexOf("Rsquared") !== -1
                                        ? ["RMSE", "Rsquared"]
                                        : ["RMSE"];
                            } else if (availableVars.length > 0) {
                                self.selectedPerformace = [availableVars[0]];
                            }
                        }
                        var rawModels = Array.isArray(respData.modelsList) ? respData.modelsList : [];
                        if (self.selectedResampleIDsHash !== resamplesIDsHash || JSON.stringify(self.modelsList) !== JSON.stringify(rawModels)) {
                            var frozenModels = Object.freeze(
                                rawModels.map(function(m) {
                                    return m && typeof m === "object" ? Object.freeze(m) : m;
                                })
                            );
                            self.selectedResampleIDsHash = resamplesIDsHash;
                            self.modelsList = frozenModels;
                            self.$nextTick(function() {
                                if (self.$refs.modelDetailsTable) {
                                    self.$refs.modelDetailsTable.doLayout();
                                }
                            });
                        }
                    }
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || reqSeq !== self._modelsReqSeq) {
                        return;
                    }
                });
        },
        pollActiveTelemetry: function() {
            this._telemetryPollTick = (this._telemetryPollTick || 0) + 1;
            var isThirdTick = this._telemetryPollTick % 3 === 0;
            var now = Date.now();
            var promises = [];
            var i;
            var qid;
            var row;
            for (i = 0; i < this.expandedQueueIds.length; i++) {
                qid = this.expandedQueueIds[i];
                row = this.findQueueRowById(qid);
                if (row && ACTIVE_POLL_STATUSES.indexOf(Number(row.status)) !== -1) {
                    if (this.isRowTelemetryUnclaimed(row, qid)) {
                        var entry = this.getTelemetryEntry(qid);
                        var sinceFetch = entry && entry.fetchedAtMs ? now - entry.fetchedAtMs : 8000;
                        if (!isThirdTick && sinceFetch < 7500) {
                            continue;
                        }
                    }
                    promises.push(this.loadQueueTelemetry(qid, { silent: true }));
                }
            }
            if (this.dialogQueueDetails) {
                var detailsRow = this.activeQueueRow;
                if (!detailsRow && this._activeDetailsQueueID !== null) {
                    detailsRow = this.findQueueRowById(this._activeDetailsQueueID);
                }
                if (detailsRow && ACTIVE_POLL_STATUSES.indexOf(Number(detailsRow.status)) !== -1) {
                    var detailsQid = this.getRowQueueID(detailsRow);
                    if (!this.isRowTelemetryUnclaimed(detailsRow, detailsQid) || isThirdTick) {
                        promises.push(this.refreshActiveInspectorSilently(detailsQid));
                    }
                }
            }
            return Promise.all(promises);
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
            if (this.isWaitingInServerQueue(row)) {
                return pct > 0;
            }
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
            if (this.isWaitingInServerQueue(row)) {
                statusClass = "queued-waiting-row";
            } else {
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
                    message: this.$t("views.dashboard.admin.components.QueueTable.messages.name_empty"),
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

        syncExpandToggleA11y: function () {
            var self = this;
            this.$nextTick(function () {
                var table = self.$refs.queueTable;
                var tableEl = table && table.$el ? table.$el : null;
                if (!tableEl || typeof tableEl.querySelectorAll !== "function") {
                    return;
                }
                var label = self.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.expand_row_toggle");
                var icons = tableEl.querySelectorAll(".el-table__expand-icon");
                for (var i = 0; i < icons.length; i++) {
                    icons[i].setAttribute("title", label);
                    icons[i].setAttribute("aria-label", label);
                }
            });
        },
        /**
         * Used to render header tooltips on main queue table columns
         * @param  {Function} h
         * @param  {Object}   ctx
         * @param  {string}   tableKey
         * @return {*}
         */
        renderHeader: function (h, ctx, tableKey) {
            var column = ctx.column;
            var element = column.label;
            var compactLabels = tableKey === "queueTable"
                ? {
                      queueProcessingTime: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.queueProcessingTime"),
                      queueExtraction: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.queueExtraction"),
                      sparsity: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.sparsity"),
                      resamplesTotal: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.resamplesTotal"),
                      modelsTotal: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.modelsTotal"),
                      modelsSuccess: this.$t("views.dashboard.admin.components.QueueTable.table.header_compact.modelsSuccess"),
                  }
                : null;
            var headerTooltips = tableKey === "queueTable"
                ? {
                      queueName: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.queueName"),
                      created: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.created"),
                      queueProcessingTime: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.queueProcessingTime"),
                      status: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.status"),
                      queueExtraction: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.queueExtraction"),
                      sparsity: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.sparsity"),
                      resamplesTotal: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.resamplesTotal"),
                      modelsTotal: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.modelsTotal"),
                      modelsSuccess: this.$t("views.dashboard.admin.components.QueueTable.table.header_tooltips.modelsSuccess"),
                  }
                : null;

            if (typeof column.property !== "undefined") {
                var sortable = column.sortable ? "-sortable" : "";
                var hasCompact = compactLabels && Object.prototype.hasOwnProperty.call(compactLabels, column.property);
                var displayLabel = hasCompact ? compactLabels[column.property] : column.label;
                var hasTooltip = headerTooltips && Object.prototype.hasOwnProperty.call(headerTooltips, column.property);
                var tooltipContent = hasTooltip ? headerTooltips[column.property] : column.label;
                var tooltipTitle = hasTooltip ? column.label : "";
                element = h("span", { class: "custom-table-header-labels" + sortable }, [
                    h("span", { class: "custom-table-header-labels-text" }, [
                        h(
                            "help-tooltip",
                            {
                                props: {
                                    content: tooltipContent,
                                    title: tooltipTitle,
                                    placement: "top",
                                    maxWidth: 280,
                                    inline: true,
                                    wrapFocusable: true,
                                },
                            },
                            [
                                h(
                                    "span",
                                    {
                                        class: "custom-table-header-text-" + column.property + (hasTooltip ? " custom-table-header-trigger" : ""),
                                    },
                                    displayLabel
                                ),
                            ]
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
            // Reset models & filters
            this.modelsList = [];
            this.selectedPerformace = [];
            this.modelStatusFilter = "all";
            this.modelSearchQuery = "";
            // Close dialog
            this.dialogQueueDetails = false;
            this._activeDetailsQueueID = null;
            this._pendingDetailsQueueID = null;
            this.syncDashboardState(null);

            if (typeof done === "function") {
                done();
            }
        },
        isCloningQueue: function (queueId) {
            return this.cloningQueueId !== null && String(this.cloningQueueId) === String(queueId);
        },
        handleCloneQueue: function (rowOrId, extraOpts) {
            var qid = typeof rowOrId === "object" && rowOrId !== null ? this.getRowQueueID(rowOrId) : rowOrId;
            if (!this.hasMetricValue(qid)) {
                return Promise.resolve({ ok: false });
            }
            if (this.cloningQueueId !== null) {
                return Promise.resolve({ ok: false });
            }
            var opts = extraOpts && typeof extraOpts === "object" ? extraOpts : {};
            this.cloningQueueId = String(qid);
            var self = this;
            return cloneAndTweakQueue({
                queueID: qid,
                router: this.$router,
                store: this.$store,
                message: this.$message,
                fixPatch: opts.fixPatch || null,
                fixSummary: opts.fixSummary || "",
            })
                .then(function (result) {
                    self.cloningQueueId = null;
                    return result;
                })
                .catch(function (err) {
                    self.cloningQueueId = null;
                    return { ok: false, error: err };
                });
        },
        handleDrawerCloneTweak: function (queueId, payload) {
            var opts = payload && typeof payload === "object" ? payload : {};
            var targetId = this.hasMetricValue(opts.queueID) ? opts.queueID : queueId;
            this.handleCloneQueue(targetId, {
                fixPatch: opts.fixPatch || null,
                fixSummary: opts.fixSummary || "",
            });
        },
        handleDialogOperation(action) {
            const row = this.activeQueueRow || {
                queueID: this.selectedQueueID,
                status: this.activeQueueDisplay.status,
            };
            if (action === "clone") {
                var self = this;
                this.handleCloneQueue(row).then(function (res) {
                    if (res && res.ok) {
                        self.closeQueueDetailsDialog();
                    }
                });
                return;
            }
            if (action === "explore") {
                this.closeQueueDetailsDialog();
            }
            this.handleOperations(action, row);
        },
        isPermutedNullRow(row) {
            if (!row) {
                return false;
            }
            return Boolean(row.isPermutedNull) || Number(row.dataSource) === 3;
        },
        getResampleSourceLabel: function (row) {
            if (!row) {
                return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.initial");
            }
            if (row.dataSourceLabel) {
                if (this.isPermutedNullRow(row) && row.parentResampleID) {
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.permuted_null_of", { id: row.parentResampleID });
                }
                switch (row.dataSourceLabel) {
                    case "Initial":
                        return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.initial");
                    case "Predicted":
                        return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.predicted");
                    case "Permuted Null":
                        return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.permuted_null");
                    case "Original RFE":
                        return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.original_rfe");
                    case "RFE":
                        return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.rfe");
                    default:
                        return row.dataSourceLabel;
                }
            }
            var ds = Number(row.dataSource);
            if (ds === 3) {
                return row.parentResampleID
                    ? this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.permuted_null_of", { id: row.parentResampleID })
                    : this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.permuted_null");
            }
            if (ds === 2) {
                return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.original_rfe");
            }
            if (ds === 0) {
                return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.rfe");
            }
            return this.$t("views.dashboard.admin.components.QueueTable.dialog.resamples_table.header.source.options.initial");
        },
        getResampleSourceClass(row) {
            const ds = row ? Number(row.dataSource) : 1;
            if (ds === 3 || (row && row.isPermutedNull)) {
                return "is-null";
            }
            if (ds === 2 || ds === 0) {
                return "is-rfe";
            }
            return "is-initial";
        },
        resampleDetailsRowClassName({ row }) {
            if (this.isPermutedNullRow(row)) {
                return "is-null-resample-row";
            }
            return "";
        },
        isResampleSelected(resampleID) {
            const target = String(resampleID);
            for (let i = 0; i < this.selectedResampleIDs.length; i++) {
                if (String(this.selectedResampleIDs[i]) === target) {
                    return true;
                }
            }
            return false;
        },
        toggleMobileResampleRow(splitRow) {
            if (!splitRow) {
                return;
            }
            const currentlyChecked = this.isResampleSelected(splitRow.resampleID);
            if (currentlyChecked && this.selectedResampleIDs.length === 1) {
                return;
            }
            this.setMobileResampleChecked(splitRow, !currentlyChecked);
        },
        setMobileResampleChecked(splitRow, checked) {
            if (!splitRow) {
                return;
            }
            const rows = this.currentQueueResamples;
            const target = String(splitRow.resampleID);
            const selectedMap = {};
            for (let i = 0; i < this.selectedResampleIDs.length; i++) {
                selectedMap[String(this.selectedResampleIDs[i])] = true;
            }
            if (checked) {
                selectedMap[target] = true;
            } else {
                delete selectedMap[target];
            }
            const nextRows = [];
            for (let j = 0; j < rows.length; j++) {
                if (rows[j] && selectedMap[String(rows[j].resampleID)]) {
                    nextRows.push(rows[j]);
                }
            }
            this.getDatasetResamplesModels(nextRows);
        },
        selectResamplePreset(preset) {
            const rows = this.currentQueueResamples;
            if (!Array.isArray(rows) || rows.length === 0) {
                return;
            }
            let targetRows = rows.slice();
            if (preset === "real") {
                const realOnly = rows.filter((r) => !this.isPermutedNullRow(r));
                if (realOnly.length > 0) {
                    targetRows = realOnly;
                }
            }
            const table = this.$refs.resamplesDetailsTable;
            if (table) {
                table.clearSelection();
                for (let i = 0; i < targetRows.length; i++) {
                    table.toggleRowSelection(targetRows[i], true);
                }
                table.doLayout();
            } else {
                this.getDatasetResamplesModels(targetRows);
            }
        },
        getModelDisplayLabel(mRow) {
            if (!mRow) {
                return "N/A";
            }
            if (mRow.packageDetails && mRow.packageDetails.label) {
                return mRow.packageDetails.label;
            }
            if (mRow.modelLabel) {
                return mRow.modelLabel;
            }
            return mRow.modelName || "N/A";
        },
        canShowModelMetrics(mRow) {
            if (!mRow) {
                return false;
            }
            if (typeof mRow.hasRecordedMetrics === "boolean") {
                return mRow.hasRecordedMetrics;
            }
            return Number(mRow.status) > 0;
        },
        isLowerBetterMetric(metricKey) {
            const lowerList = [
                "TrainlogLoss",
                "PredictLogLoss",
                "RMSE",
                "TrainRMSE",
                "MAE",
                "TrainMAE",
                "MedAE",
                "LogRankPValue",
                "IntegratedBrier",
            ];
            return lowerList.indexOf(String(metricKey)) !== -1;
        },
        getPerformanceVariableTitle: function (item) {
            var key = "globals.performanceVariables.options." + String(item) + ".title";
            if (item && this.$te && (this.$te(key) || this.$te(key, "en"))) {
                return this.$t(key);
            }
            return String(item || "");
        },
        getPerformanceVariableShortTitle: function (item) {
            var normalized = item === "Balanced Accuracy" ? "BalancedAccuracy" : item;
            switch (normalized) {
                case "BalancedAccuracy":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.BalancedAccuracy");
                case "PredictAUC":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.PredictAUC");
                case "TrainAUC":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainAUC");
                case "TrainprAUC":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainprAUC");
                case "Kappa":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.Kappa");
                case "PosPredValue":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.PosPredValue");
                case "NegPredValue":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.NegPredValue");
                case "TrainRMSE":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainRMSE");
                case "Rsquared":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.Rsquared");
                case "TrainRsquared":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainRsquared");
                case "TrainMAE":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainMAE");
                case "PearsonR":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.PearsonR");
                case "SpearmanRho":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.SpearmanRho");
                case "CIndex":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.CIndex");
                case "TrainCIndex":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.TrainCIndex");
                case "LogRankPValue":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.LogRankPValue");
                case "HazardRatio":
                    return this.$t("views.dashboard.admin.components.QueueTable.dialog.metric_short.HazardRatio");
                default:
                    return this.getPerformanceVariableTitle(item);
            }
        },
        formatInspectorMetric(metricKey, val) {
            const num = parseNumericMetric(val);
            if (num === null) {
                return this.hasMetricValue(val) ? String(val) : "N/A";
            }
            if (metricKey === "LogRankPValue" || metricKey === "AccuracyPValue" || metricKey === "McnemarPValue") {
                if (num > 0 && num < 0.0001) {
                    return num.toExponential(2);
                }
                return num.toFixed(4);
            }
            if (Math.abs(num) >= 100) {
                return num.toFixed(2);
            }
            return num.toFixed(4).replace(/\.?0+$/, function (m) {
                return m.indexOf(".") === 0 ? ".00" : "";
            });
        },
        formatInspectorMetricPct(metricKey, val) {
            const pctMetrics = [
                "Accuracy",
                "AccuracyLower",
                "AccuracyNull",
                "AccuracyUpper",
                "BalancedAccuracy",
                "Balanced Accuracy",
                "Sensitivity",
                "Specificity",
                "Precision",
                "Recall",
                "PosPredValue",
                "NegPredValue",
                "DetectionRate",
                "TrainAccuracy",
                "TrainBalanced_Accuracy",
                "TrainSensitivity",
                "TrainSpecificity",
                "TrainPrecision",
                "TrainRecall",
            ];
            if (pctMetrics.indexOf(String(metricKey)) === -1) {
                return "";
            }
            const num = parseNumericMetric(val);
            if (num === null || num < 0 || num > 1.0001) {
                return "";
            }
            return (num * 100).toFixed(1) + "%";
        },
        getMetricBarPercent(metricKey, val) {
            const barMetrics = [
                "Accuracy",
                "BalancedAccuracy",
                "Balanced Accuracy",
                "PredictAUC",
                "TrainAUC",
                "prAUC",
                "TrainprAUC",
                "F1",
                "TrainF1",
                "Sensitivity",
                "Specificity",
                "Precision",
                "Recall",
                "PosPredValue",
                "NegPredValue",
                "Kappa",
                "TrainAccuracy",
                "TrainBalanced_Accuracy",
                "Rsquared",
                "TrainRsquared",
                "CIndex",
                "TrainCIndex",
            ];
            if (barMetrics.indexOf(String(metricKey)) === -1) {
                return null;
            }
            const num = parseNumericMetric(val);
            if (num === null) {
                return null;
            }
            const clamped = Math.max(0, Math.min(1, num));
            return Math.round(clamped * 100);
        },
        toggleQuickMetric(metricKey) {
            const idx = this.selectedPerformace.indexOf(metricKey);
            if (idx !== -1) {
                if (this.selectedPerformace.length <= 1) {
                    return;
                }
                const next = this.selectedPerformace.slice();
                next.splice(idx, 1);
                this.selectedPerformace = next;
            } else {
                this.selectedPerformace = this.selectedPerformace.concat([metricKey]);
            }
        },
        handleModelsTableSort: function (sortEvent) {
            var prop = sortEvent ? sortEvent.prop : null;
            var order = sortEvent ? sortEvent.order : null;
            this.modelsPage = 1;
            if (!prop || !order) {
                return;
            }
            if (typeof prop === "string" && prop.indexOf("performance|") === 0) {
                this.deepSort({ prop: prop, order: order }, "modelsList", null, null, null);
                return;
            }
            if (!Array.isArray(this.modelsList) || this.modelsList.length <= 1) {
                return;
            }
            var isDesc = order === "descending";
            var self = this;
            var sorted = this.modelsList.slice().sort(function (a, b) {
                if (prop === "modelName") {
                    var s1 = String(self.getModelDisplayLabel(a) || (a && a.modelName) || "").toLowerCase();
                    var s2 = String(self.getModelDisplayLabel(b) || (b && b.modelName) || "").toLowerCase();
                    if (s1 === s2) return 0;
                    return isDesc ? (s1 > s2 ? -1 : 1) : (s1 < s2 ? -1 : 1);
                }
                if (prop === "training_time") {
                    var t1 = parseNumericMetric(a && a.training_time > 0 ? a.training_time : (a ? a.processing_time : null));
                    var t2 = parseNumericMetric(b && b.training_time > 0 ? b.training_time : (b ? b.processing_time : null));
                    if (t1 === null && t2 === null) return 0;
                    if (t1 === null) return 1;
                    if (t2 === null) return -1;
                    if (t1 === t2) return 0;
                    return isDesc ? (t1 > t2 ? -1 : 1) : (t1 < t2 ? -1 : 1);
                }
                return 0;
            });
            this.modelsList = Object.freeze(sorted);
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
                    message: this.$t(
                        "views.dashboard.admin.components.QueueTable.messages.bulk_delete_all_running",
                        { ids: runningIds.join(", ") }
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
            var description = this.$t("views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.description");
            if (Array.isArray(skippedRunningIds) && skippedRunningIds.length > 0) {
                description +=
                    " (" +
                    this.$tc(
                        "views.dashboard.admin.components.QueueTable.table.operations.delete.dialog.skip_running_note",
                        idsToDelete.length,
                        {
                            skippedIds: skippedRunningIds.join(", "),
                            count: idsToDelete.length,
                        }
                    ) +
                    ")";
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
                                        message: this.$tc(
                                            "views.dashboard.admin.components.QueueTable.messages.bulk_delete_partial_skipped",
                                            idsToDelete.length,
                                            {
                                                count: idsToDelete.length,
                                                skippedIds: skippedRunningIds.join(", "),
                                            }
                                        ),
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
                            if (action === "resume") {
                                queueWatcherBus.notifyTaskActive(qid, rowInfo && rowInfo.queueName ? rowInfo.queueName : "");
                            }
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
                    this.$t(
                        "views.dashboard.admin.components.QueueTable.table.operations.cancel.dialog.description",
                        { id: qid }
                    ),
                    this.$t("views.dashboard.admin.components.QueueTable.table.operations.cancel.dialog.title"),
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
                    this.$t(
                        "views.dashboard.admin.components.QueueTable.table.operations.pause.dialog.description",
                        { id: qid }
                    ),
                    this.$t("views.dashboard.admin.components.QueueTable.table.operations.pause.dialog.title"),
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
                        query: { queue: String(qid) },
                    });
                });
            } else if (clickAction === "clone") {
                this.handleCloneQueue(rowInfo);
            } else if (clickAction === "download") {
                this.queueListLoading = true;
                ApiGenarateFileDownloadLink({ downloadType: "queue", recordID: qid })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && Array.isArray(response.data.message) && response.data.message.length > 0) {
                            this.$alert(
                                downloadItemsTemplate(response.data.message),
                                this.$t("views.dashboard.admin.components.QueueTable.dialog.download_links_title"),
                                {
                                    dangerouslyUseHTMLString: true,
                                    callback: () => {},
                                }
                            );
                        } else {
                            this.$message({
                                type: "info",
                                message: this.$t("views.dashboard.admin.components.QueueTable.messages.no_downloads"),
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
                value: this.$t("views.dashboard.admin.components.QueueTable.status_map.unknown") + " (" + status + ")",
            };
            return entry[type];
        },
        computeProgressPercent(row) {
            if (
                row &&
                row.progressSummary &&
                typeof row.progressSummary.percent === "number" &&
                isFinite(row.progressSummary.percent)
            ) {
                return Math.max(0, Math.min(100, Math.round(row.progressSummary.percent)));
            }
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

                    var prevStatusById = {};
                    for (var pi = 0; pi < this.queueList.length; pi++) {
                        var prevRow = this.queueList[pi];
                        if (prevRow) {
                            prevStatusById[String(this.getRowQueueID(prevRow))] = Number(prevRow.status);
                        }
                    }

                    if (!hasRows) {
                        // If we just deleted the last row on a later page, step back to page 1 once
                        if (fallbackToFirstPage && this.queueFilterQuery.page > 1) {
                            this.queueFilterQuery.page = 1;
                            this.syncDashboardState();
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

                    if (this.queueList.length > 0 && (this.expandedQueueIds.length > 0 || this.dialogQueueDetails)) {
                        var nextStatusById = {};
                        for (var ni = 0; ni < this.queueList.length; ni++) {
                            var nextRow = this.queueList[ni];
                            if (nextRow) {
                                nextStatusById[String(this.getRowQueueID(nextRow))] = Number(nextRow.status);
                            }
                        }
                        for (var ei = 0; ei < this.expandedQueueIds.length; ei++) {
                            var expId = this.expandedQueueIds[ei];
                            var expKey = String(expId);
                            if (
                                Object.prototype.hasOwnProperty.call(prevStatusById, expKey) &&
                                Object.prototype.hasOwnProperty.call(nextStatusById, expKey) &&
                                ACTIVE_POLL_STATUSES.indexOf(prevStatusById[expKey]) !== -1 &&
                                TERMINAL_TELEMETRY_STATUSES.indexOf(nextStatusById[expKey]) !== -1
                            ) {
                                this.loadQueueTelemetry(expId, { silent: true });
                            }
                        }
                        if (this.dialogQueueDetails && this.hasMetricValue(this.selectedQueueID)) {
                            var detKey = String(this.selectedQueueID);
                            if (
                                Object.prototype.hasOwnProperty.call(prevStatusById, detKey) &&
                                Object.prototype.hasOwnProperty.call(nextStatusById, detKey) &&
                                ACTIVE_POLL_STATUSES.indexOf(prevStatusById[detKey]) !== -1 &&
                                TERMINAL_TELEMETRY_STATUSES.indexOf(nextStatusById[detKey]) !== -1
                            ) {
                                this.refreshActiveInspectorSilently(this.selectedQueueID);
                            }
                        }
                    }

                    if (payload && payload.success === true) {
                        queueWatcherBus.updateSnapshot(this.queueList, {
                            complete: !this.hasActiveFilter && this.queueFilterQuery.page === 1 && this.queueFilterQuery.sort === "-",
                            total: this.queueTotalItems,
                        });
                    }

                    this.syncPaginationControl();
                    this.syncExpandToggleA11y();

                    // Reopen Queue Details modal once on mount if requested via ?details= or sessionStorage
                    if (this._pendingDetailsQueueID !== null) {
                        var pendingId = this._pendingDetailsQueueID;
                        this._pendingDetailsQueueID = null;
                        var matchRow = null;
                        for (var ri = 0; ri < this.queueList.length; ri++) {
                            var candidateRow = this.queueList[ri];
                            if (candidateRow && String(this.getRowQueueID(candidateRow)) === String(pendingId)) {
                                matchRow = candidateRow;
                                break;
                            }
                        }
                        if (matchRow) {
                            this.getDatasetResamples(this.getRowQueueID(matchRow), matchRow.status);
                        } else {
                            this._activeDetailsQueueID = null;
                            this.syncDashboardState(null);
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
                const rows = this.resamplesList[pqid];
                if (!Array.isArray(rows) || rows.length === 0) {
                    this.selectedResampleIDs = [];
                    this.selectedResampleIDsHash = "";
                    this.modelsList = [];
                    this.modelsListLoading = false;
                    return;
                }
                let defaultRow = rows[0];
                for (let i = 0; i < rows.length; i++) {
                    if (rows[i] && !this.isPermutedNullRow(rows[i])) {
                        defaultRow = rows[i];
                        break;
                    }
                }
                const table = this.$refs.resamplesDetailsTable;
                if (table) {
                    table.clearSelection();
                    table.toggleRowSelection(defaultRow, true);
                    table.doLayout();
                } else {
                    this.getDatasetResamplesModels([defaultRow]);
                }
            });
        },
        getDatasetResamples(pqid, status) {
            const numericStatus = Number(status);

            this.selectedQueueID = pqid;
            this.selectedResampleIDs = [];
            this.selectedResampleIDsHash = "";
            this.modelsList = [];
            this.selectedPerformace = [];
            this.modelStatusFilter = "all";
            this.modelSearchQuery = "";
            this.dialogQueueDetails = true;
            this._activeDetailsQueueID = parsePositiveInt(pqid);
            this._pendingDetailsQueueID = null;
            this.syncDashboardState(this._activeDetailsQueueID);

            const shouldRefetch =
                ACTIVE_RUNNING_STATUSES.indexOf(numericStatus) !== -1 ||
                typeof this.resamplesList[pqid] === "undefined" ||
                typeof this.queueSummaries[pqid] === "undefined";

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
                        if (response.data.queueSummary && typeof response.data.queueSummary === "object") {
                            this.$set(this.queueSummaries, pqid, Object.freeze(response.data.queueSummary));
                        }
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
            const nextIds = safeSelection.map((selectionItem) => {
                return selectionItem.resampleID;
            });

            if (nextIds.length === 0) {
                this.cancelRequestSource("_modelsCancelSource");
                this._modelsReqSeq += 1;
                this.selectedResampleIDs = [];
                this.modelsListLoading = false;
                this.modelsList = [];
                this.selectedPerformace = [];
                this.selectedResampleIDsHash = "";
                return;
            }

            const resamplesIDsHash = md5String(JSON.stringify(nextIds));
            if (
                resamplesIDsHash === this.selectedResampleIDsHash &&
                (this._silentInspectorSync || this.modelsList.length > 0 || this.modelsListLoading)
            ) {
                this.selectedResampleIDs = nextIds;
                return;
            }

            this.selectedResampleIDs = nextIds;
            // Cancel prior request & bump monotonic sequence token to prevent checkbox race conditions
            this.cancelRequestSource("_modelsCancelSource");
            const reqSeq = ++this._modelsReqSeq;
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

                        // Preselect mode-appropriate primary + secondary metric pair on first open
                        if (this.selectedPerformace.length < 1) {
                            const availableVars = this.performaceVariables[resamplesIDsHash] || [];
                            if (availableVars.indexOf("Accuracy") !== -1) {
                                if (availableVars.indexOf("PredictAUC") !== -1) {
                                    this.selectedPerformace = ["Accuracy", "PredictAUC"];
                                } else if (availableVars.indexOf("BalancedAccuracy") !== -1) {
                                    this.selectedPerformace = ["Accuracy", "BalancedAccuracy"];
                                } else {
                                    this.selectedPerformace = ["Accuracy"];
                                }
                            } else if (availableVars.indexOf("CIndex") !== -1) {
                                this.selectedPerformace =
                                    availableVars.indexOf("LogRankPValue") !== -1
                                        ? ["CIndex", "LogRankPValue"]
                                        : ["CIndex"];
                            } else if (availableVars.indexOf("RMSE") !== -1) {
                                this.selectedPerformace =
                                    availableVars.indexOf("Rsquared") !== -1
                                        ? ["RMSE", "Rsquared"]
                                        : ["RMSE"];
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
        getCardAccentClass(rowOrStatus) {
            if (rowOrStatus && typeof rowOrStatus === "object") {
                if (this.isWaitingInServerQueue(rowOrStatus)) {
                    return "is-warning";
                }
                rowOrStatus = rowOrStatus.status;
            }
            const code = Number(rowOrStatus);
            if (code === 5) {
                return "is-completed";
            }
            if (code === 0 || code === 1 || code === 3 || code === 4 || code === 8) {
                return "is-active";
            }
            if (code === 2 || code === 7) {
                return "is-warning";
            }
            if (code === 6) {
                return "is-error";
            }
            return "is-neutral";
        },
        getExpectedModelsCount(row) {
            const pkgCount = row && Array.isArray(row.packages) ? row.packages.length : 0;
            const resamples = row && row.resamplesTotal ? Number(row.resamplesTotal) : 0;
            return pkgCount * resamples;
        },
        isQueueRowSelected(row) {
            const qid = this.getRowQueueID(row);
            if (!this.hasMetricValue(qid) || !Array.isArray(this.selectedQueueIDs)) {
                return false;
            }
            const targetKey = String(qid);
            return this.selectedQueueIDs.some(function (id) {
                return String(id) === targetKey;
            });
        },
        toggleMobileRowSelection(row, checked) {
            const qid = this.getRowQueueID(row);
            if (!this.hasMetricValue(qid)) {
                return;
            }
            const targetKey = String(qid);
            const isChecked = Boolean(checked);
            const nextRows = (this.selectedQueueRows || []).filter(function (item) {
                return item && String(item.queueID) !== targetKey;
            });
            if (isChecked) {
                nextRows.push({
                    queueID: qid,
                    status: Number(row.status),
                });
            }
            this.selectedQueueRows = nextRows;
            this.selectedQueueIDs = nextRows.map(function (item) {
                return item.queueID;
            });
        },
        clearMobileSelection() {
            this.selectedQueueRows = [];
            this.selectedQueueIDs = [];
            if (this.$refs.queueTable) {
                this.$refs.queueTable.clearSelection();
            }
        },
        clearFilter() {
            this.queueFilterQuery.queueID = "";
            this.handleFilter();
        },
        goToWorkspace() {
            if (this.$router && (!this.$route || this.$route.path !== "/workspace/index")) {
                this.$router.push("/workspace/index");
            }
        },
        modelDetailsTableRowClassName({ row }) {
            if (!row || Number(row.status) <= 0) {
                return "warning-row";
            }
            if (row.isPermutedNull) {
                return "is-null-resample-row";
            }
            if (row.rank === 1) {
                return "success-row is-top-model-row";
            }
            return "success-row";
        },
        handleFilter() {
            this.queueFilterQuery.page = 1;
            this.queueListHash = "";
            this.syncDashboardState();
            this.getDatasetQueueList({ silent: false });
        },
        handleSizeChange(val) {
            this.queueFilterQuery.limit = val;
            this.queueFilterQuery.page = 1;
            this.queueListHash = "";
            this.syncDashboardState();
            this.getDatasetQueueList({ silent: false });
        },
        handleCurrentChange(val) {
            this.queueFilterQuery.page = val;
            this.queueListHash = "";
            this.syncDashboardState();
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
        "$i18n.locale": function () {
            this.syncExpandToggleA11y();
        },
        modelStatusFilter: function () {
            this.modelsPage = 1;
        },
        modelSearchQuery: function () {
            this.modelsPage = 1;
        },
        modelsList: function () {
            this.modelsPage = 1;
        },
        dialogQueueDetails: function (isOpen) {
            if (!isOpen) {
                this.modelsPage = 1;
            }
        },

        selectedQueueID: function (newVal) {
            if (newVal === "" && this.$refs.queueTable) {
                this.$refs.queueTable.setCurrentRow();
            }
        },

        hasActiveTelemetryTargets: function() {
            if (this._telemetryPoller) {
                this._telemetryPoller.reschedule();
            }
        },

        selectedPerformace: function () {
            this.$nextTick(() => {
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            });
        },

        isMobile: function (nowMobile) {
            if (!nowMobile) {
                const preservedIds = Array.isArray(this.selectedQueueIDs) ? this.selectedQueueIDs.slice() : [];
                const preservedSplitIds = Array.isArray(this.selectedResampleIDs) ? this.selectedResampleIDs.slice() : [];
                this.$nextTick(() => {
                    const table = this.$refs.queueTable;
                    if (table) {
                        if (preservedIds.length > 0) {
                            const keySet = {};
                            for (let i = 0; i < preservedIds.length; i++) {
                                keySet[String(preservedIds[i])] = true;
                            }
                            this.queueList.forEach((row) => {
                                if (keySet[String(this.getRowQueueID(row))]) {
                                    table.toggleRowSelection(row, true);
                                }
                            });
                        }
                        table.doLayout();
                        this.syncExpandToggleA11y();
                    }
                    const splitsTable = this.$refs.resamplesDetailsTable;
                    if (this.dialogQueueDetails && splitsTable && preservedSplitIds.length > 0) {
                        const splitSet = {};
                        for (let s = 0; s < preservedSplitIds.length; s++) {
                            splitSet[String(preservedSplitIds[s])] = true;
                        }
                        splitsTable.clearSelection();
                        this.currentQueueResamples.forEach((rRow) => {
                            if (rRow && splitSet[String(rRow.resampleID)]) {
                                splitsTable.toggleRowSelection(rRow, true);
                            }
                        });
                        splitsTable.doLayout();
                    }
                    if (this.dialogQueueDetails && this.$refs.modelDetailsTable) {
                        this.$refs.modelDetailsTable.doLayout();
                    }
                });
            }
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
    .queue-card-shell {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 14px 16px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        transition: border-color 0.25s ease, box-shadow 0.25s ease;
    }

    .queue-table-stage {
        position: relative;
        min-height: 220px;
    }

    .queue-initial-skeleton {
        margin-bottom: 4px;
    }

    .queue-filter-container {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-bottom: 12px;
        margin-bottom: 12px;
        border-bottom: 1px solid #f1f5f9;

        .queue-filter-controls {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 7px;
            flex: 1 1 auto;
            min-width: 0;
        }

        .filter-item {
            margin: 0 !important;
        }

        .queue-search-input {
            width: 240px;
            max-width: 100%;
            flex: 0 1 240px;
        }

        .queue-sort-select {
            width: 132px;
            flex: 0 0 auto;
        }

        .queue-search-btn {
            background-color: #0f172a;
            border-color: #0f172a;

            &:hover,
            &:focus {
                background-color: #1e293b;
                border-color: #1e293b;
            }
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
            font-size: 11.5px;
            font-weight: 500;
            line-height: 1;
            color: #64748b;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 999px;
            padding: 6px 10px;
            white-space: nowrap;

            .poll-dot {
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background-color: #94a3b8;
                flex: 0 0 auto;
            }

            &.is-live {
                color: #1d4ed8;
                background: #eff6ff;
                border-color: #bfdbfe;

                .poll-dot {
                    background-color: #2563eb;
                    animation: pandoraStatusPulse 1.8s ease-in-out infinite;
                }
            }
        }
    }

    .queue-pagination-container {
        margin-top: 14px;
        display: flex;
        justify-content: flex-end;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    .queue-tabular-val {
        font-variant-numeric: tabular-nums;
    }

    .queue-id-val {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 12px;
        font-weight: 600;
        color: #475569;
    }

    .queue-date-val {
        font-size: 12px;
        white-space: nowrap;
    }

    .queue-muted-val {
        color: #94a3b8;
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
        gap: 3px;
        flex: 0 0 auto;

        &.is-editing {
            flex: 1 1 auto;
            min-width: 0;
        }

        .el-button {
            margin-left: 0 !important;
            padding: 4px !important;
        }
    }

    .queue-status-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        vertical-align: middle;
        border-radius: 999px;
        padding: 0 7px;
        font-weight: 600;
        font-size: 11px;
        line-height: 20px;
        height: 22px;

        &.is-queued-waiting {
            background-color: #fef3c7;
            border-color: #fcd34d;
            color: #92400e;
        }

        .status-queue-icon {
            font-size: 11.5px;
            line-height: 1;
            flex: 0 0 auto;
        }

        .status-pulse-dot {
            display: inline-block;
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background-color: #2563eb;
            flex: 0 0 auto;
            animation: pandoraStatusPulse 1.6s ease-in-out infinite;
        }
    }

    /* Mobile task cards (< 768px) */
    .mobile-queue-cards {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .mqc-selection-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 10px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        color: #1d4ed8;
    }

    .mqc-clear-sel-btn {
        border: 0;
        background: transparent;
        color: #1d4ed8;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: underline;
        padding: 0 4px;
    }

    .mobile-queue-empty {
        text-align: center;
        padding: 28px 16px;
        border: 1px dashed #cbd5e1;
        border-radius: 10px;
        background: #f8fafc;

        .mqe-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 42px;
            height: 42px;
            border-radius: 10px;
            background: #e2e8f0;
            color: #475569;
            font-size: 20px;
            margin-bottom: 10px;
        }

        .mqe-text {
            margin: 0 0 12px;
            font-size: 13px;
            line-height: 1.5;
            color: #475569;
        }

        .mqe-workspace-btn {
            background-color: #0f172a;
            border-color: #0f172a;
        }
    }

    .mobile-queue-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-left-width: 3.5px;
        border-radius: 10px;
        padding: 11px 12px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        max-width: 100%;
        box-sizing: border-box;
        transition: border-color 0.18s ease, box-shadow 0.18s ease;

        &.is-completed {
            border-left-color: #10b981;
        }

        &.is-active {
            border-left-color: #3b82f6;
        }

        &.is-warning {
            border-left-color: #f59e0b;
        }

        &.is-error {
            border-left-color: #ef4444;
        }

        &.is-neutral {
            border-left-color: #94a3b8;
        }

        &.is-selected {
            background: #f8fbff;
            border-color: #93c5fd;
        }

        &.is-current {
            box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.14);
        }
    }

    .mqc-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;

        &.is-editing {
            align-items: stretch;
        }
    }

    .mqc-title-group {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .mqc-checkbox {
        flex: 0 0 auto;
        margin-right: 0;
    }

    .mqc-id {
        flex: 0 0 auto;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 11px;
        font-weight: 600;
        color: #64748b;
        background: #f1f5f9;
        padding: 2px 6px;
        border-radius: 5px;
        font-variant-numeric: tabular-nums;
    }

    .mqc-name {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        flex: 0 1 auto;
    }

    .mqc-rename-btn {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: #64748b;
        font-size: 12px;
        cursor: pointer;
        padding: 0;

        &:hover,
        &:focus {
            background: #f1f5f9;
            color: #0f172a;
            outline: none;
        }
    }

    .mqc-rename-editor {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 1 1 auto;
        min-width: 0;

        .el-input {
            flex: 1 1 auto;
            min-width: 0;
        }

        .el-button {
            margin-left: 0 !important;
            padding: 5px !important;
            flex: 0 0 auto;
        }
    }

    .mqc-status-tag {
        flex: 0 0 auto;
        white-space: nowrap;
    }

    .mqc-progress-track {
        width: 100%;
        height: 3px;
        border-radius: 999px;
        background: #e2e8f0;
        overflow: hidden;

        .mqc-progress-fill {
            height: 100%;
            border-radius: 999px;
            background: linear-gradient(90deg, #2563eb 0%, #3b82f6 100%);
            transition: width 0.3s ease;
        }

        &.is-queued .mqc-progress-fill {
            background: linear-gradient(90deg, #d97706 0%, #f59e0b 100%);
        }
    }

    .mqc-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
    }

    .mqc-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
        line-height: 1.3;
        color: #475569;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 2px 7px;
        font-variant-numeric: tabular-nums;

        i {
            color: #64748b;
            font-size: 11px;
        }
    }

    .mqc-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        padding-top: 8px;
        border-top: 1px solid #f1f5f9;

        .mqc-btn-help {
            flex: 1 1 auto;
            display: inline-flex;

            .mqc-btn {
                width: 100%;
            }
        }

        .mqc-btn {
            margin-left: 0 !important;
            min-height: 30px;
            padding: 5px 9px;
            font-size: 11.5px;
            font-weight: 600;
            border-radius: 7px;
            flex: 1 1 auto;
        }

        .mqc-btn-explore {
            background-color: #059669;
            border-color: #059669;
            color: #ffffff;
            flex: 1 1 100%;

            &:hover,
            &:focus {
                background-color: #047857;
                border-color: #047857;
            }
        }
    }

    /* Desktop / Tablet Table (>= 768px) */
    .queue-list-container-table {
        border-radius: 8px;
        overflow: hidden;
        border-color: #e2e8f0;
        font-size: 12.5px;

        th.el-table__cell,
        th {
            background-color: #f8fafc !important;
            color: #475569;
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: 0.015em;
            border-color: #e2e8f0;
            padding: 8px 0;
        }

        td.el-table__cell,
        td {
            border-color: #eef2f6;
            padding: 6px 0;
        }

        .cell {
            padding-left: 6px;
            padding-right: 6px;
            line-height: 20px;
        }

        .queue-name {
            line-height: 24px;
            font-weight: 600;
            color: #0f172a;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
            min-width: 0;
            flex: 1 1 auto;
        }

        /* Base styling for all rows */
        .el-table__body tr.queue-row {
            border-bottom: 1px solid #e2e8f0;
            transition: background-color 0.2s ease;

            &:hover > td {
                background-color: #f1f5f9 !important;
            }
        }

        // Specific status styles scoped strictly to queue table rows
        $success-color: #14532d;
        $error-color: #991b1b;

        .el-table__body tr.queue-row {
            &.created-row > td {
                background-color: #f8fafc;
            }

            &.confirmed-active-row > td {
                background-color: #f0fdf4;
            }

            &.canceled-inactive-row > td {
                background-color: #fffbeb;
            }

            &.marked-processing-row > td {
                background-color: #eff6ff;
            }

            &.processing-row > td {
                background-color: #eff6ff;
            }

            &.success-row {
                color: $success-color;
                cursor: pointer;

                > td {
                    background-color: #f0fdf4;
                }
            }

            &.error-row {
                color: $error-color;

                > td {
                    background-color: #fef2f2;
                }
            }

            &.paused-row > td {
                background-color: #fefce8;
            }

            &.queued-waiting-row > td {
                background-color: #fffdf5;
            }

            &.resumed-row > td {
                background-color: #eff6ff;
            }

            &.unknown-status-row > td {
                background-color: #f8fafc;
            }
        }
    }

    .queue-expand-header-help {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;

        .pandora-help-trigger {
            margin-left: 0;
        }
    }

    .custom-table-header-trigger {
        border-bottom: 1px dotted #94a3b8;
        cursor: help;
    }

    .queue-telemetry-expand-wrap {
        padding: 8px 12px;
    }

    .queue-status-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
        max-width: 100%;
    }

    .queue-active-sub {
        display: block;
        max-width: 100%;
        margin-top: 2px;
        font-size: 11px;
        line-height: 1.3;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .queue-waiting-sub {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 3px;
        max-width: 100%;
        margin-top: 3px;
        font-size: 10.5px;
        line-height: 1.3;
        color: #92400e;
        font-variant-numeric: tabular-nums;
    }

    .queue-waiting-caption {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
    }

    .queue-waiting-help /deep/ .pandora-help-trigger {
        width: 14px;
        height: 14px;
        margin-left: 1px;
        font-size: 11px;
        color: #b45309;
    }

    .mqc-waiting-sub {
        justify-content: flex-start;
        margin-top: -1px;
    }

    .mqc-active-sub {
        margin-top: -2px;
    }

    .mqc-telemetry-bar {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        padding-top: 2px;
    }

    .mqc-telemetry-toggle {
        padding: 2px 0;
        font-size: 11.5px;
        font-weight: 600;
    }

    .mqc-telemetry-wrap {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        overflow-x: auto;
        box-sizing: border-box;
    }

    .el-dialog__body {
        padding: 0 20px;
    }
}

.el-dialog.queue-details-dialog {
    display: flex;
    flex-direction: column;
    max-height: 90vh;
    max-height: 90dvh;
    margin-top: 5vh !important;
    margin-bottom: 5vh !important;
    border-radius: 14px;
    overflow: hidden;
    background: #ffffff;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28), 0 4px 16px rgba(15, 23, 42, 0.12);
    border: 1px solid rgba(148, 163, 184, 0.22);
    max-width: 940px;

    > .el-dialog__header {
        flex: 0 0 auto;
        padding: 0 !important;
        margin: 0;
        border-bottom: none;
        text-align: left;
    }

    > .el-dialog__body {
        flex: 1 1 auto;
        min-height: 0;
        max-height: none !important;
        padding: 14px 18px 16px !important;
        background: #f8fafc;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        text-align: left;
    }

    > .el-dialog__footer {
        flex: 0 0 auto;
        padding: 10px 18px 12px !important;
        background: #ffffff;
        border-top: 1px solid #e2e8f0;
        text-align: left;
    }

    .qdd-hero {
        padding: 15px 18px 13px;
        background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
        color: #f8fafc;
    }

    .qdd-hero__top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
    }

    .qdd-hero__identity {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .qdd-hero__icon {
        flex: 0 0 36px;
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #ffffff;
        font-size: 18px;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
    }

    .qdd-hero__titles {
        min-width: 0;
        flex: 1 1 auto;
    }

    .qdd-hero__title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
    }

    .qdd-hero__id {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #93c5fd;
        background: rgba(59, 130, 246, 0.18);
        border: 1px solid rgba(96, 165, 250, 0.32);
        border-radius: 6px;
        padding: 1px 7px;
        line-height: 1.45;
        font-variant-numeric: tabular-nums;
    }

    .qdd-hero__name {
        font-size: 16.5px;
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: -0.01em;
        line-height: 1.25;
        word-break: break-word;
    }

    .qdd-status-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 600;
        border-radius: 999px;
        padding: 2px 9px;
        line-height: 1.35;
        background: rgba(148, 163, 184, 0.18);
        color: #e2e8f0;
        border: 1px solid rgba(148, 163, 184, 0.3);

        &.is-success {
            background: rgba(16, 185, 129, 0.2);
            color: #6ee7b7;
            border-color: rgba(52, 211, 153, 0.38);
        }

        &.is-warning {
            background: rgba(245, 158, 11, 0.2);
            color: #fcd34d;
            border-color: rgba(251, 191, 36, 0.38);
        }

        &.is-danger {
            background: rgba(239, 68, 68, 0.22);
            color: #fca5a5;
            border-color: rgba(248, 113, 113, 0.4);
        }

        &.is-active {
            background: rgba(59, 130, 246, 0.22);
            color: #93c5fd;
            border-color: rgba(96, 165, 250, 0.4);
        }
    }

    .qdd-mode-pill {
        display: inline-flex;
        align-items: center;
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        border-radius: 999px;
        padding: 2px 8px;
        line-height: 1.35;
        background: rgba(148, 163, 184, 0.14);
        color: #cbd5e1;
        border: 1px solid rgba(148, 163, 184, 0.24);

        &.is-regression {
            background: rgba(168, 85, 247, 0.2);
            color: #d8b4fe;
            border-color: rgba(192, 132, 252, 0.35);
        }

        &.is-survival {
            background: rgba(14, 165, 233, 0.2);
            color: #7dd3fc;
            border-color: rgba(56, 189, 248, 0.35);
        }
    }

    .qdd-hero__meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 4px;
        font-size: 11.5px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
    }

    .qdd-hero__meta-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .qdd-hero__close {
        flex: 0 0 32px;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.22);
        background: rgba(255, 255, 255, 0.06);
        color: #cbd5e1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;

        &:hover,
        &:focus {
            background: rgba(255, 255, 255, 0.14);
            color: #ffffff;
            border-color: rgba(148, 163, 184, 0.4);
            outline: none;
        }
    }

    .qdd-config-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 11px;
        padding-top: 10px;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
    }

    .qdd-config-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 11.5px;
        line-height: 1.35;
        padding: 3px 9px;
        border-radius: 6px;
        background: rgba(15, 23, 42, 0.52);
        border: 1px solid rgba(148, 163, 184, 0.22);
        color: #e2e8f0;

        strong {
            color: #94a3b8;
            font-weight: 600;
        }

        &.is-primary {
            background: rgba(37, 99, 235, 0.22);
            border-color: rgba(96, 165, 250, 0.35);
            color: #eff6ff;

            strong {
                color: #93c5fd;
            }
        }

        &.is-accent {
            background: rgba(16, 185, 129, 0.18);
            border-color: rgba(52, 211, 153, 0.34);
            color: #ecfdf5;

            strong {
                color: #6ee7b7;
            }
        }

        &.is-warn {
            background: rgba(245, 158, 11, 0.18);
            border-color: rgba(251, 191, 36, 0.35);
            color: #fef3c7;
        }
    }

    .qdd-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    /* 4-Card KPI Strip */
    .qdd-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 9px;
    }

    .qdd-kpi-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 10px 11px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
        min-width: 0;

        &.is-highlight {
            background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%);
            border-color: #a7f3d0;
        }
    }

    .qdd-kpi__eyebrow {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.035em;
        color: #64748b;
        line-height: 1.25;
        margin-bottom: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .qdd-kpi__value {
        font-size: 16px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        &.is-emerald {
            color: #047857;
        }

        &.is-amber {
            color: #b45309;
        }
    }

    .qdd-kpi__sub {
        margin-top: 2px;
        font-size: 11px;
        color: #64748b;
        line-height: 1.35;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* Section containers */
    .qdd-section {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 11px 13px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
    }

    .qdd-section__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 9px;
        flex-wrap: wrap;
    }

    .qdd-section__title-group {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
    }

    .qdd-section__title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        letter-spacing: -0.01em;
    }

    .qdd-count-pill {
        display: inline-flex;
        align-items: center;
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 1px 8px;
        line-height: 1.4;
        font-variant-numeric: tabular-nums;
    }

    .qdd-section__actions {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .qdd-mini-link {
        border: 0;
        background: #eff6ff;
        color: #1d4ed8;
        font-size: 11.5px;
        font-weight: 600;
        border-radius: 6px;
        padding: 3px 8px;
        cursor: pointer;

        &:hover,
        &:focus {
            background: #dbeafe;
            outline: none;
        }
    }

    .qdd-empty-box {
        padding: 14px 12px;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px dashed #cbd5e1;
        color: #475569;

        &.is-compact {
            padding: 12px;
        }
    }

    .qdd-empty-box__title {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12.5px;
        font-weight: 600;
        color: #334155;

        i {
            color: #3b82f6;
            font-size: 15px;
        }
    }

    .qdd-empty-box__sub {
        margin: 8px 0 0;
        font-size: 12px;
        line-height: 1.6;
        color: #475569;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .qdd-pkg-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 2px 8px;
        font-size: 11.5px;
        font-weight: 600;
        color: #0f172a;

        code {
            font-size: 10.5px;
            color: #2563eb;
            background: #eff6ff;
            padding: 0 5px;
            border-radius: 4px;
        }
    }

    .qdd-mono-id {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #334155;
        font-variant-numeric: tabular-nums;
    }

    .qdd-source-badge {
        display: inline-flex;
        align-items: center;
        font-size: 11px;
        font-weight: 600;
        border-radius: 999px;
        padding: 2px 8px;
        line-height: 1.35;
        white-space: nowrap;

        &.is-initial {
            background: #eff6ff;
            color: #1d4ed8;
            border: 1px solid #bfdbfe;
        }

        &.is-rfe {
            background: #f5f3ff;
            color: #6d28d9;
            border: 1px solid #ddd6fe;
        }

        &.is-null {
            background: #fef3c7;
            color: #92400e;
            border: 1px solid #fde68a;
        }
    }

    .qdd-target-pill {
        display: inline-flex;
        align-items: center;
        font-size: 11px;
        font-weight: 600;
        color: #0f172a;
        background: #f1f5f9;
        border-radius: 6px;
        padding: 2px 7px;
        max-width: 130px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .qdd-target-text {
        font-weight: 600;
        color: #1e293b;
        font-size: 12.5px;
    }

    .qdd-muted-inline {
        color: #64748b;
        font-weight: 400;
        font-size: 11.5px;
        margin-left: 2px;
    }

    /* Mobile Split Cards */
    .qdd-mobile-splits {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .qdd-split-card {
        border: 1px solid #e2e8f0;
        border-radius: 9px;
        padding: 9px 10px;
        background: #f8fafc;
        cursor: pointer;
        transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;

        &.is-selected {
            background: #f0f7ff;
            border-color: #60a5fa;
            box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.18);
        }

        &.is-null {
            border-style: dashed;
        }
    }

    .qdd-split-card__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 6px;
    }

    .qdd-split-card__left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;

        .el-checkbox {
            margin-right: 0;
        }
    }

    .qdd-split-card__time {
        flex: 0 0 auto;
        font-size: 11.5px;
        font-weight: 600;
        color: #64748b;
        font-variant-numeric: tabular-nums;
    }

    .qdd-split-card__stats {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
    }

    .qdd-stat-pill {
        font-size: 11px;
        color: #475569;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 2px 7px;
        font-variant-numeric: tabular-nums;

        strong {
            color: #0f172a;
            font-weight: 700;
        }
    }

    /* Models Toolbar */
    .qdd-models-toolbar {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 10px;
    }

    .qdd-models-toolbar__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
    }

    .qdd-status-filter-pills {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .qdd-filter-pill {
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        color: #475569;
        font-size: 11px;
        font-weight: 600;
        border-radius: 999px;
        padding: 2px 8px;
        cursor: pointer;

        &.is-active {
            background: #0f172a;
            border-color: #0f172a;
            color: #ffffff;
        }

        &.is-danger.is-active {
            background: #dc2626;
            border-color: #dc2626;
        }
    }

    .qdd-metrics-picker {
        display: flex;
        align-items: center;
        gap: 7px;
        flex: 1 1 280px;
        justify-content: flex-end;
        min-width: 0;
    }

    .qdd-metrics-picker__label {
        font-size: 11.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #64748b;
        white-space: nowrap;
    }

    .qdd-metrics-select {
        width: 100%;
        max-width: 340px;
    }

    .qdd-models-toolbar__sub {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
    }

    .qdd-quick-chips {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 5px;
    }

    .qdd-metric-chip {
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        color: #475569;
        font-size: 11.5px;
        font-weight: 600;
        border-radius: 999px;
        padding: 3px 10px;
        line-height: 1.35;
        cursor: pointer;
        transition: all 0.14s ease;

        &:hover {
            border-color: #cbd5e1;
            color: #0f172a;
        }

        &.is-active {
            background: #eff6ff;
            border-color: #93c5fd;
            color: #1d4ed8;
        }

        &.is-primary {
            background: #1d4ed8;
            border-color: #1d4ed8;
            color: #ffffff;
        }
    }

    .qdd-model-search {
        width: 180px;
        max-width: 100%;
    }

    /* Rank & Code Badges */
    .qdd-rank-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        height: 22px;
        padding: 0 6px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;

        &.is-first {
            background: #ecfdf5;
            color: #047857;
            border-color: #6ee7b7;
        }

        &.is-null {
            background: #fef3c7;
            color: #92400e;
            border-color: #fde68a;
            font-size: 10px;
            letter-spacing: 0.03em;
        }

        &.is-failed {
            background: #fef2f2;
            color: #dc2626;
            border-color: #fecaca;
        }
    }

    .qdd-code-tag {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-weight: 600;
        color: #2563eb;
        background: #eff6ff;
        border: 1px solid #dbeafe;
        border-radius: 5px;
        padding: 1px 6px;
    }

    .qdd-null-tag {
        font-size: 10.5px;
        font-weight: 600;
        color: #92400e;
        background: #fef3c7;
        border-radius: 5px;
        padding: 1px 6px;
    }

    /* Score Bar */
    .qdd-score-bar {
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: #e2e8f0;
        overflow: hidden;
        margin-top: 5px;

        &.is-table {
            height: 3.5px;
            margin-top: 4px;
        }
    }

    .qdd-score-bar__fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #3b82f6 0%, #2563eb 100%);
        transition: width 0.22s ease;

        &.is-top {
            background: linear-gradient(90deg, #10b981 0%, #059669 100%);
        }
    }

    /* Mobile Ranked Model Cards */
    .qdd-mobile-models {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .qdd-model-card {
        border: 1px solid #e2e8f0;
        border-left-width: 3px;
        border-left-color: #3b82f6;
        border-radius: 9px;
        padding: 10px 11px;
        background: #ffffff;
        display: flex;
        flex-direction: column;
        gap: 8px;

        &.is-top {
            border-left-color: #10b981;
            background: linear-gradient(180deg, #ffffff 0%, #f7fee7 0%, #f0fdf4 100%);
            border-color: #a7f3d0;
            border-left-color: #059669;
        }

        &.is-failed {
            border-left-color: #ef4444;
            background: #fffafa;
        }

        &.is-null {
            border-left-color: #f59e0b;
            background: #fcfcfd;
        }
    }

    .qdd-model-card__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
    }

    .qdd-model-card__title-wrap {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .qdd-model-card__names {
        min-width: 0;
        flex: 1 1 auto;
    }

    .qdd-model-card__label {
        display: block;
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.3;
        word-break: break-word;
    }

    .qdd-model-card__codes {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 3px;
    }

    .qdd-meta-dot {
        font-size: 11px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
    }

    .qdd-model-card__runtime {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        font-weight: 600;
        color: #64748b;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 2px 7px;
        font-variant-numeric: tabular-nums;
    }

    .qdd-model-metrics-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;

        &.is-single {
            grid-template-columns: minmax(0, 1fr);
        }
    }

    .qdd-metric-tile {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 7px 9px;
        min-width: 0;

        &.is-primary {
            background: #ffffff;
            border-color: #cbd5e1;
        }
    }

    .qdd-metric-tile__row {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
    }

    .qdd-metric-tile__name {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.025em;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    .qdd-metric-tile__score {
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        line-height: 1.25;
    }

    .qdd-metric-tile__pct {
        margin-left: 3px;
        font-size: 11px;
        font-weight: 600;
        color: #059669;
    }

    .qdd-model-error-box {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        padding: 7px 9px;
        border-radius: 7px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #991b1b;
        font-size: 11.5px;
        line-height: 1.4;
        word-break: break-word;

        i {
            margin-top: 2px;
            flex: 0 0 auto;
        }

        &.is-skipped {
            background: #fffbeb;
            border-color: #fde68a;
            color: #92400e;
        }
    }

    .qdd-model-error-box__body {
        min-width: 0;
        flex: 1 1 auto;
    }

    .qdd-model-error-box__summary {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 5px;
    }

    .qdd-err-code {
        display: inline-block;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 10px;
        font-weight: 600;
        line-height: 1.35;
        padding: 0 5px;
        margin-left: 4px;
        border-radius: 4px;
        background: #fee2e2;
        border: 1px solid #fecaca;
        color: #991b1b;
        vertical-align: middle;

        &.is-inline-start {
            margin-left: 0;
        }
    }

    .qdd-remediation-hint {
        display: flex;
        align-items: flex-start;
        gap: 4px;
        margin-top: 2px;
        font-size: 11px;
        line-height: 1.35;
        color: #1d4ed8;
        white-space: normal;
        word-break: break-word;

        i {
            margin-top: 2px;
            flex: 0 0 auto;
            color: #2563eb;
        }
    }

    /* Desktop Leaderboard Table */
    .qdd-algo-cell {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 2px 0;
    }

    .qdd-algo-cell__main {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .qdd-algo-cell__label {
        font-weight: 700;
        color: #0f172a;
        font-size: 13px;
    }

    .qdd-algo-cell__sub {
        font-size: 11px;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .qdd-algo-cell__err {
        color: #dc2626;
    }

    .qdd-table-metric {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
    }

    .qdd-table-metric__nums {
        display: inline-flex;
        align-items: baseline;
        gap: 5px;
    }

    .qdd-table-metric__pct {
        font-size: 11px;
        font-weight: 600;
        color: #059669;
    }

    .el-table .warning-row > td {
        background-color: #fffafa !important;
    }

    .el-table .is-top-model-row > td {
        background-color: #f0fdf4 !important;
    }

    /* Dedicated Dialog Footer */
    .qdd-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
    }

    .qdd-footer__ids {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .qdd-copy-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #334155;
        font-size: 11.5px;
        font-weight: 600;
        border-radius: 999px;
        padding: 4px 10px;
        cursor: copy;
        font-variant-numeric: tabular-nums;
        transition: all 0.14s ease;

        i {
            color: #64748b;
            font-size: 12px;
        }

        &:hover:not(:disabled) {
            background: #eff6ff;
            border-color: #93c5fd;
            color: #1d4ed8;

            i {
                color: #2563eb;
            }
        }

        &:disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }
    }

    .qdd-footer__actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin-left: auto;

        .el-button + .el-button {
            margin-left: 0;
        }
    }

    .qdd-explore-cta {
        background-color: #059669;
        border-color: #059669;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #047857;
            border-color: #047857;
        }
    }
}

.queue-list-container .el-icon-success,
.queue-details-dialog .el-icon-success {
    color: #10b981;
}

.queue-list-container .el-icon-warning,
.queue-details-dialog .el-icon-warning {
    color: #d97706;
}

.queue-list-container .el-icon-error,
.queue-details-dialog .el-icon-error {
    color: #ef4444;
}

.qdd-tooltip-hint {
    margin-top: 4px;
    max-width: 320px;
    opacity: 0.9;
}

.queue-ops-group {
    display: inline-flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: center;
    gap: 3px;

    .el-button {
        margin-left: 0 !important;
        padding: 4px !important;
        width: 24px;
        height: 24px;
        font-size: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }
}

@media (prefers-reduced-motion: reduce) {
    .queue-list-container {
        .queue-card-shell,
        .mobile-queue-card,
        .mqc-progress-track .mqc-progress-fill {
            transition: none !important;
        }

        .queue-filter-container .queue-poll-status.is-live .poll-dot,
        .queue-status-tag .status-pulse-dot {
            animation: none;
        }
    }
}

@media (max-width: 767px) {
    .queue-list-container {
        .queue-card-shell {
            padding: 10px;
            border-radius: 10px;
            background: #f8fafc;
        }

        .queue-filter-container {
            gap: 6px;
            padding-bottom: 10px;
            margin-bottom: 10px;
            border-bottom-color: #e2e8f0;

            .queue-filter-controls {
                width: 100%;
                gap: 6px;
            }

            .queue-search-input {
                flex: 1 1 calc(58% - 3px);
                min-width: 130px;
                width: auto;
            }

            .queue-sort-select {
                flex: 1 1 calc(42% - 3px);
                min-width: 100px;
                width: auto;
            }

            .queue-action-btn {
                flex: 1 1 auto;
                padding-left: 8px;
                padding-right: 8px;
            }

            .queue-toolbar-right {
                margin-left: 0;
                width: 100%;
                justify-content: space-between;
            }

            .queue-poll-status {
                font-size: 11px;
                padding: 5px 8px;
                background: #ffffff;
            }
        }

        .queue-pagination-container {
            justify-content: center;
            margin-top: 12px;
        }
    }

    .el-dialog.queue-details-dialog {
        width: 95vw !important;
        max-width: 95vw !important;
        max-height: 94vh;
        max-height: 94dvh;
        margin-top: 3vh !important;
        margin-bottom: 3vh !important;

        > .el-dialog__body {
            padding: 10px 10px 12px !important;
            max-height: none !important;
        }

        > .el-dialog__footer {
            padding: 8px 10px 10px !important;
        }

        .qdd-hero {
            padding: 12px 12px 10px;
        }

        .qdd-hero__icon {
            flex: 0 0 32px;
            width: 32px;
            height: 32px;
            font-size: 16px;
            border-radius: 8px;
        }

        .qdd-hero__name {
            font-size: 15px;
        }

        .qdd-config-strip {
            margin-top: 9px;
            padding-top: 8px;
            gap: 5px;
        }

        .qdd-config-chip {
            font-size: 11px;
            padding: 2px 7px;
        }

        .qdd-kpi-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 7px;
        }

        .qdd-kpi-card {
            padding: 8px 9px;
        }

        .qdd-kpi__value {
            font-size: 14.5px;
        }

        .qdd-section {
            padding: 9px 10px;
        }

        .qdd-metrics-picker {
            flex: 1 1 100%;
            justify-content: flex-start;
        }

        .qdd-metrics-select {
            max-width: 100%;
        }

        .qdd-model-search {
            width: 100%;
        }

        .qdd-footer {
            gap: 8px;
        }

        .qdd-footer__ids {
            width: 100%;
        }

        .qdd-footer__actions {
            width: 100%;
            margin-left: 0;
            justify-content: flex-end;

            .el-button {
                flex: 1 1 auto;
            }
        }
    }

    .qdd-models-pagination {
        margin-top: 10px;
        display: flex;
        justify-content: flex-end;
    }
}
</style>
