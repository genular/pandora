<template>
    <div class="admin-queues-tab">
        <div class="panel-card" v-loading="loading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-cpu" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.queues.title", { count: total }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        :placeholder="$t('views.admin.queues.search_placeholder')"
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <span class="filter-with-help">
                        <el-select v-model="filters.status" size="small" clearable :placeholder="$t('views.admin.queues.all_statuses')" class="toolbar-select" @change="handleFilterChange">
                            <el-option :label="$t('views.admin.queues.opt_queued')" :value="1"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_running_3')" :value="3"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_running_4')" :value="4"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_completed')" :value="5"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_failed')" :value="6"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_paused')" :value="7"></el-option>
                            <el-option :label="$t('views.admin.queues.opt_canceled')" :value="2"></el-option>
                        </el-select>
                        <help-tooltip
                            :content="$t('views.admin.queues.status_filter_help')"
                            :aria-label="$t('globals.common.status')"
                            placement="top"
                            :max-width="340"
                        />
                    </span>
                    <el-select v-model="filters.outcome_mode" size="small" clearable :placeholder="$t('views.admin.queues.all_modes')" class="toolbar-select" @change="handleFilterChange">
                        <el-option :label="$t('globals.common.classification')" value="classification"></el-option>
                        <el-option :label="$t('globals.common.regression')" value="regression"></el-option>
                        <el-option :label="$t('globals.common.survival')" value="survival"></el-option>
                    </el-select>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchQueues">{{ $t("globals.common.refresh") }}</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="queues" size="small" stripe style="width: 100%">
                    <el-table-column :label="$t('views.admin.queues.col_task')" min-width="210">
                        <template slot-scope="scope">
                            <div class="q-title-row">
                                <span class="qid-pill">#{{ scope.row.queueID }}</span>
                                <strong>{{ scope.row.queueName }}</strong>
                            </div>
                            <div class="sub-muted">
                                {{ $t("views.admin.queues.dataset_label", { name: scope.row.datasetFilename || $t("views.admin.common.file_fallback", { id: scope.row.ufid }) }) }} &middot; {{ $t("views.admin.common.created_at", { date: scope.row.created }) }}
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.common.owner')" width="135">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.username }}</strong>
                            <div class="sub-muted">{{ $t("views.admin.common.uid_tag", { uid: scope.row.uid }) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.queues.col_mode_design')" min-width="170">
                        <template slot-scope="scope">
                            <div class="mode-pills">
                                <span class="mode-tag">{{ outcomeModeLabel(scope.row.outcomeMode) }}</span>
                                <help-tooltip
                                    v-if="scope.row.permuteLabels"
                                    :content="$t('views.admin.queues.permuted_null_tooltip')"
                                    :wrap-focusable="true"
                                    placement="top"
                                >
                                    <span class="mode-tag is-null">{{ $t("views.admin.queues.permuted_null") }}</span>
                                </help-tooltip>
                            </div>
                            <div class="sub-muted">
                                {{ $tc("views.admin.queues.target_pkgs", scope.row.packagesCount || 0, { target: scope.row.outcomeLabel || "—", count: scope.row.packagesCount || 0 }) }}
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.status')" width="135">
                        <template slot="header">
                            <span class="th-with-help">
                                <span>{{ $t("globals.common.status") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.queues.status_filter_help')"
                                    :aria-label="$t('globals.common.status')"
                                    placement="top"
                                    :max-width="340"
                                />
                            </span>
                        </template>
                        <template slot-scope="scope">
                            <span class="status-pill" :class="'is-' + queueStatusMeta(scope.row.status).tone">
                                {{ queueStatusMeta(scope.row.status).label }}
                            </span>
                            <div v-if="scope.row.hasStopFlag" class="lock-flag">
                                <help-tooltip
                                    :content="$t('views.admin.queues.stop_lock_tooltip', { id: scope.row.queueID })"
                                    :wrap-focusable="true"
                                    placement="top"
                                >
                                    <span class="lock-flag__inner">
                                        <i class="el-icon-lock" aria-hidden="true"></i> {{ $t("views.admin.queues.stop_lock") }}
                                    </span>
                                </help-tooltip>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.queues.col_splits_models')" width="135">
                        <template slot-scope="scope">
                            <div><strong>{{ scope.row.modelsSuccess }}</strong> / {{ scope.row.modelsTotal }} {{ $t("views.admin.queues.models_suffix") }}</div>
                            <div class="sub-muted">{{ $tc("views.admin.queues.splits_count", scope.row.resamplesTotal || 0, { count: scope.row.resamplesTotal || 0 }) }} &middot; {{ formatDuration(scope.row.processingTime) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.queues.col_governance')" min-width="295" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" type="primary" plain @click="openInspector(scope.row.queueID)">
                                    {{ $t("views.admin.common.inspect") }}
                                </el-button>
                                <help-tooltip v-if="scope.row.modelsSuccess > 0" :content="$t('views.admin.queues.explore_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        plain
                                        icon="el-icon-data-analysis"
                                        @click="openInExploration(scope.row.queueID)"
                                    >
                                        {{ $t("views.admin.queues.explore_btn") }}
                                    </el-button>
                                </help-tooltip>
                                <el-button
                                    v-if="[0, 1, 3, 4, 8].indexOf(scope.row.status) !== -1"
                                    size="mini"
                                    plain
                                    @click="runAction(scope.row, 'pause')"
                                >
                                    {{ $t("views.admin.queues.pause_btn") }}
                                </el-button>
                                <el-button
                                    v-if="scope.row.status === 7"
                                    size="mini"
                                    plain
                                    @click="runAction(scope.row, 'resume')"
                                >
                                    {{ $t("views.admin.queues.resume_btn") }}
                                </el-button>
                                <el-button
                                    v-if="[1, 3, 4, 7, 8].indexOf(scope.row.status) !== -1"
                                    size="mini"
                                    type="warning"
                                    plain
                                    @click="runAction(scope.row, 'cancel')"
                                >
                                    {{ $t("globals.buttons.cancel") }}
                                </el-button>
                                <help-tooltip
                                    v-if="scope.row.hasStopFlag"
                                    :content="$t('views.admin.queues.unlock_tooltip', { id: scope.row.queueID })"
                                    placement="top"
                                >
                                    <el-button
                                        size="mini"
                                        plain
                                        @click="runAction(scope.row, 'clear_locks')"
                                    >
                                        {{ $t("views.admin.queues.unlock_btn") }}
                                    </el-button>
                                </help-tooltip>
                                <help-tooltip :content="$t('views.admin.queues.delete_task_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        type="danger"
                                        plain
                                        icon="el-icon-delete"
                                        :aria-label="$t('views.admin.queues.delete_task_tooltip')"
                                        @click="confirmDeleteQueue(scope.row)"
                                    ></el-button>
                                </help-tooltip>
                            </div>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <div v-if="total > filters.limit" class="pagination-bar">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :current-page.sync="filters.page"
                    :page-size="filters.limit"
                    :total="total"
                    @current-change="fetchQueues"
                ></el-pagination>
            </div>
        </div>

        <!-- Deep Scientific Queue Inspector Dialog -->
        <el-dialog
            :title="inspector.data && inspector.data.queue ? $t('views.admin.queues.inspector_title_task', { id: inspector.data.queue.queueID, name: inspector.data.queue.queueName }) : $t('views.admin.queues.inspector_title_default')"
            :visible.sync="inspector.visible"
            width="880px"
            top="4vh"
            append-to-body
        >
            <div v-loading="inspector.loading">
                <div v-if="inspector.data && inspector.data.queue" class="inspector-content">
                    <div class="inspector-top-bar">
                        <div class="inspector-meta-grid">
                            <div><strong>{{ $t("views.admin.queues.meta_owner") }}</strong> @{{ inspector.data.queue.username }} (#{{ inspector.data.queue.uid }})</div>
                            <div><strong>{{ $t("views.admin.queues.meta_dataset") }}</strong> {{ inspector.data.queue.datasetFilename || $t("views.admin.common.file_fallback", { id: inspector.data.queue.ufid }) }}</div>
                            <div><strong>{{ $t("views.admin.queues.meta_mode_outcome") }}</strong> {{ outcomeModeLabel(inspector.data.queue.outcomeMode) }} &rarr; <code>{{ inspector.data.queue.outcomeLabel || "—" }}</code></div>
                            <div><strong>{{ $t("views.admin.queues.meta_partition_preprocess") }}</strong> {{ $t("views.admin.queues.train_pct", { pct: inspector.data.queue.partitionSplit }) }} &middot; {{ (inspector.data.queue.preProcess || []).join(", ") || $t("views.admin.queues.none_lower") }}</div>
                        </div>
                        <div class="inspector-cta">
                            <el-button
                                v-if="inspector.data.models && inspector.data.models.length > 0"
                                size="small"
                                type="primary"
                                icon="el-icon-data-analysis"
                                @click="openInExploration(inspector.data.queue.queueID)"
                            >
                                {{ $t("views.admin.queues.open_in_exploration") }}
                            </el-button>
                        </div>
                    </div>

                    <el-tabs v-model="inspector.activeSection" type="card">
                        <el-tab-pane :label="$t('views.admin.queues.tab_models', { count: inspector.data.models_total_count })" name="models">
                            <el-table :data="inspector.data.models" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column prop="modelID" :label="$t('views.admin.queues.col_id_hash')" width="70"></el-table-column>
                                <el-table-column :label="$t('views.admin.queues.col_algorithm')" min-width="155">
                                    <template slot-scope="scope">
                                        <strong>{{ scope.row.modelLabel || scope.row.modelName }}</strong>
                                        <help-tooltip
                                            v-if="Number(scope.row.dataSource) === 3"
                                            :content="$t('views.admin.queues.permuted_null_tooltip')"
                                            :wrap-focusable="true"
                                            placement="top"
                                        >
                                            <span class="null-badge">{{ $t("views.admin.queues.permuted_null") }}</span>
                                        </help-tooltip>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="resampleID" :label="$t('globals.common.split')" width="75"></el-table-column>
                                <el-table-column :label="$t('globals.common.status')" width="90">
                                    <template slot-scope="scope">
                                        <el-tag size="mini" :type="Number(scope.row.status) > 0 ? 'success' : 'danger'">
                                            {{ Number(scope.row.status) > 0 ? $t("views.admin.queues.status_trained") : $t("views.admin.common.statuses.failed") }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.admin.queues.col_primary_metrics')" min-width="240">
                                    <template slot-scope="scope">
                                        <span class="metrics-inline">{{ formatModelMetrics(scope.row.performance) }}</span>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane :label="$t('views.admin.queues.tab_resamples', { count: inspector.data.resamples.length })" name="resamples">
                            <el-table :data="inspector.data.resamples" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column prop="resampleID" :label="$t('views.admin.queues.col_split_id')" width="90"></el-table-column>
                                <el-table-column :label="$t('globals.common.type')" width="150">
                                    <template slot-scope="scope">
                                        <help-tooltip
                                            v-if="scope.row.isPermutedNull"
                                            :content="$t('views.admin.queues.permuted_null_tooltip')"
                                            :wrap-focusable="true"
                                            placement="top"
                                        >
                                            <span class="null-badge">{{ $t("views.admin.queues.permuted_null_parent", { id: scope.row.parentResampleID }) }}</span>
                                        </help-tooltip>
                                        <span v-else>{{ $t("views.admin.queues.observed_split") }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.admin.queues.col_samples_split')" width="165">
                                    <template slot-scope="scope">
                                        {{ scope.row.samplesTotal }} ({{ scope.row.samplesTraining }} / {{ scope.row.samplesTesting }})
                                    </template>
                                </el-table-column>
                                <el-table-column prop="featuresTotal" :label="$t('globals.common.features')" width="95"></el-table-column>
                                <el-table-column :label="$t('globals.common.models')" width="105">
                                    <template slot-scope="scope">
                                        {{ scope.row.modelsSuccess }} / {{ scope.row.modelsTotal }}
                                    </template>
                                </el-table-column>
                                <el-table-column prop="error" :label="$t('views.admin.queues.col_error_notes')" min-width="150"></el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane :label="$t('views.admin.queues.tab_features', { count: inspector.data.top_features.length })" name="features">
                            <div v-if="inspector.data.top_features.length === 0" class="empty-state-mini">
                                {{ $t("views.admin.queues.no_features") }}
                            </div>
                            <el-table v-else :data="inspector.data.top_features" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column :label="$t('views.admin.queues.col_feature_biomarker')" min-width="220">
                                    <template slot-scope="scope">
                                        <strong>{{ scope.row.original || scope.row.feature_name }}</strong>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="score" :label="$t('views.admin.queues.col_importance_score')" width="150"></el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane :label="$t('views.admin.queues.tab_logs')" name="logs">
                            <pre class="inspector-log-pre">{{ inspector.data.logs || $t("views.admin.queues.no_logs") }}</pre>
                        </el-tab-pane>
                    </el-tabs>
                </div>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import { adminFetchQueues, adminInspectQueue, adminQueueAction } from "@/api/backend";
import { formatDuration, queueStatusMeta } from "../adminUtils";

export default {
    name: "AdminQueuesTab",
    props: {
        initialInspectQueueId: {
            type: Number,
            default: 0,
        },
    },
    data: function () {
        return {
            loading: false,
            queues: [],
            total: 0,
            filters: {
                search: "",
                status: "",
                outcome_mode: "",
                page: 1,
                limit: 25,
            },
            inspector: {
                visible: false,
                loading: false,
                activeSection: "models",
                data: null,
            },
        };
    },
    watch: {
        initialInspectQueueId: function (qid) {
            if (qid && qid > 0) {
                this.openInspector(qid);
            }
        },
    },
    mounted: function () {
        this.fetchQueues();
        if (this.initialInspectQueueId > 0) {
            this.openInspector(this.initialInspectQueueId);
        }
    },
    methods: {
        formatDuration: formatDuration,
        queueStatusMeta: queueStatusMeta,
        outcomeModeLabel: function (mode) {
            var token = String(mode || "").trim().toLowerCase();
            if (token === "classification" || token === "regression" || token === "survival") {
                return this.$t("globals.common." + token);
            }
            return mode || "";
        },
        handleFilterChange: function () {
            this.filters.page = 1;
            this.fetchQueues();
        },
        fetchQueues: function () {
            this.loading = true;
            adminFetchQueues(this.filters)
                .then((res) => {
                    this.loading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.queues = Array.isArray(d.items) ? d.items : [];
                        this.total = Number(d.total) || 0;
                    }
                })
                .catch(() => {
                    this.loading = false;
                });
        },
        openInspector: function (queueID) {
            this.inspector.visible = true;
            this.inspector.loading = true;
            this.inspector.activeSection = "models";
            this.inspector.data = null;
            adminInspectQueue(queueID)
                .then((res) => {
                    this.inspector.loading = false;
                    this.inspector.data = res && res.data && res.data.data ? res.data.data : null;
                })
                .catch(() => {
                    this.inspector.loading = false;
                });
        },
        openInExploration: function (queueID) {
            this.inspector.visible = false;
            this.$store.dispatch("setPandoraExplorationSelectedQueueID", queueID);
            this.$router.push({
                path: "/explore/index",
                query: { queue: String(queueID) },
            });
        },
        runAction: function (row, action) {
            var self = this;
            adminQueueAction({ queue_id: row.queueID, action: action })
                .then(function (res) {
                    var msg = (res && res.data && res.data.data && res.data.data.message) || self.$t("views.admin.queues.toasts.queue_updated");
                    self.$message.success(msg);
                    self.fetchQueues();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.queues.toasts.queue_action_failed");
                    self.$message.error(msg);
                });
        },
        confirmDeleteQueue: function (row) {
            var self = this;
            self.$confirm(
                self.$t("views.admin.queues.toasts.delete_confirm", {
                    id: row.queueID,
                    name: row.queueName,
                    username: row.username,
                }),
                self.$t("views.admin.queues.toasts.delete_title"),
                {
                    confirmButtonText: self.$t("views.admin.queues.toasts.delete_confirm_btn"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "error",
                }
            )
                .then(function () {
                    self.runAction(row, "delete");
                })
                .catch(function () {});
        },
        formatModelMetrics: function (perf) {
            if (!perf || typeof perf !== "object") {
                return "—";
            }
            var parts = [];
            var keys = ["PredictAUC", "Accuracy", "BalancedAccuracy", "F1", "prAUC", "RMSE", "Rsquared", "CIndex"];
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (typeof perf[k] !== "undefined" && perf[k] !== null && Number(perf[k]) !== 0) {
                    parts.push(k + ": " + Number(perf[k]).toFixed(3));
                }
                if (parts.length >= 4) {
                    break;
                }
            }
            return parts.length > 0 ? parts.join(" · ") : "—";
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
    }

    &__title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }
}

.filter-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.toolbar-search {
    width: 240px;
}

.toolbar-select {
    width: 145px;
}

.responsive-table-wrap {
    width: 100%;
    overflow-x: auto;
}

.q-title-row {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #0f172a;
}

.qid-pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    font-weight: 700;
    color: #2563eb;
    background: #eff6ff;
    padding: 1px 6px;
    border-radius: 5px;
}

.sub-muted {
    font-size: 11.5px;
    color: #64748b;
}

.mode-pills {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
}

.mode-tag {
    padding: 1px 7px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    font-size: 11px;
    font-weight: 700;
    text-transform: capitalize;

    &.is-null {
        background: #ede9fe;
        color: #6d28d9;
    }
}

.status-pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;

    &.is-success {
        background: #dcfce7;
        color: #15803d;
    }
    &.is-running,
    &.is-info {
        background: #dbeafe;
        color: #1d4ed8;
    }
    &.is-warning {
        background: #fef3c7;
        color: #b45309;
    }
    &.is-danger {
        background: #ffe4e6;
        color: #be123c;
    }
    &.is-muted {
        background: #f1f5f9;
        color: #64748b;
    }
}

.lock-flag {
    margin-top: 3px;
    font-size: 11px;
    color: #b45309;
    font-weight: 600;

    &__inner {
        cursor: help;
    }
}

.filter-with-help,
.th-with-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.row-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    justify-content: flex-end;

    .el-button + .el-button {
        margin-left: 0;
    }
}

.inspector-top-bar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    margin-bottom: 12px;
    flex-wrap: wrap;
}

.inspector-meta-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px 16px;
    font-size: 12.5px;
    flex: 1 1 480px;
}

.null-badge {
    margin-left: 6px;
    padding: 1px 6px;
    border-radius: 999px;
    background: #ede9fe;
    color: #6d28d9;
    font-size: 10.5px;
    font-weight: 700;
}

.metrics-inline {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    color: #0f172a;
}

.inspector-log-pre {
    margin: 0;
    max-height: 320px;
    overflow: auto;
    padding: 10px 12px;
    border-radius: 8px;
    background: #0f172a;
    color: #e2e8f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
}

.pagination-bar {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

.empty-state-mini {
    padding: 20px;
    text-align: center;
    color: #64748b;
    font-size: 12.5px;
}

@media (max-width: 767px) {
    .toolbar-search,
    .toolbar-select {
        width: 100%;
    }
    .inspector-meta-grid {
        grid-template-columns: 1fr;
    }
}
</style>
