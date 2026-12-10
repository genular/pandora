<template>
    <div class="admin-queues-tab">
        <div class="panel-card" v-loading="loading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-cpu" aria-hidden="true"></i>
                    <span>Global SIMON Analysis Tasks ({{ total }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        placeholder="Search #ID, task name, user, or CSV..."
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <el-select v-model="filters.status" size="small" clearable placeholder="All statuses" class="toolbar-select" @change="handleFilterChange">
                        <el-option label="Queued (1)" :value="1"></el-option>
                        <el-option label="Running (3)" :value="3"></el-option>
                        <el-option label="Running Cron (4)" :value="4"></el-option>
                        <el-option label="Completed (5)" :value="5"></el-option>
                        <el-option label="Failed (6)" :value="6"></el-option>
                        <el-option label="Paused (7)" :value="7"></el-option>
                        <el-option label="Canceled (2)" :value="2"></el-option>
                    </el-select>
                    <el-select v-model="filters.outcome_mode" size="small" clearable placeholder="All modes" class="toolbar-select" @change="handleFilterChange">
                        <el-option label="Classification" value="classification"></el-option>
                        <el-option label="Regression" value="regression"></el-option>
                        <el-option label="Survival" value="survival"></el-option>
                    </el-select>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchQueues">Refresh</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="queues" size="small" stripe style="width: 100%">
                    <el-table-column label="Task" min-width="210">
                        <template slot-scope="scope">
                            <div class="q-title-row">
                                <span class="qid-pill">#{{ scope.row.queueID }}</span>
                                <strong>{{ scope.row.queueName }}</strong>
                            </div>
                            <div class="sub-muted">
                                Dataset: {{ scope.row.datasetFilename || ("File #" + scope.row.ufid) }} &middot; Created {{ scope.row.created }}
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Owner" width="135">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.username }}</strong>
                            <div class="sub-muted">UID #{{ scope.row.uid }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Mode &amp; Design" min-width="170">
                        <template slot-scope="scope">
                            <div class="mode-pills">
                                <span class="mode-tag">{{ scope.row.outcomeMode }}</span>
                                <span v-if="scope.row.permuteLabels" class="mode-tag is-null" title="Paired permuted-label null baseline">Permuted Null</span>
                            </div>
                            <div class="sub-muted">
                                Target: {{ scope.row.outcomeLabel || "—" }} &middot; {{ scope.row.packagesCount }} pkgs
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Status" width="130">
                        <template slot-scope="scope">
                            <span class="status-pill" :class="'is-' + queueStatusMeta(scope.row.status).tone">
                                {{ queueStatusMeta(scope.row.status).label }}
                            </span>
                            <div v-if="scope.row.hasStopFlag" class="lock-flag" title="Stop flag exists in runtime locks directory (stop_cron_analysis_<id>)">
                                <i class="el-icon-lock" aria-hidden="true"></i> stop-lock
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Splits &amp; Models" width="135">
                        <template slot-scope="scope">
                            <div><strong>{{ scope.row.modelsSuccess }}</strong> / {{ scope.row.modelsTotal }} models</div>
                            <div class="sub-muted">{{ scope.row.resamplesTotal }} split{{ scope.row.resamplesTotal === 1 ? "" : "s" }} &middot; {{ formatDuration(scope.row.processingTime) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Governance &amp; Scientific Inspection" min-width="295" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" type="primary" plain @click="openInspector(scope.row.queueID)">
                                    Inspect
                                </el-button>
                                <el-button
                                    v-if="scope.row.modelsSuccess > 0"
                                    size="mini"
                                    plain
                                    icon="el-icon-data-analysis"
                                    title="Open in full scientific Exploration suite"
                                    @click="openInExploration(scope.row.queueID)"
                                >
                                    Explore
                                </el-button>
                                <el-button
                                    v-if="[0, 1, 3, 4, 8].indexOf(scope.row.status) !== -1"
                                    size="mini"
                                    plain
                                    @click="runAction(scope.row, 'pause')"
                                >
                                    Pause
                                </el-button>
                                <el-button
                                    v-if="scope.row.status === 7"
                                    size="mini"
                                    plain
                                    @click="runAction(scope.row, 'resume')"
                                >
                                    Resume
                                </el-button>
                                <el-button
                                    v-if="[1, 3, 4, 7, 8].indexOf(scope.row.status) !== -1"
                                    size="mini"
                                    type="warning"
                                    plain
                                    @click="runAction(scope.row, 'cancel')"
                                >
                                    Cancel
                                </el-button>
                                <el-button
                                    v-if="scope.row.hasStopFlag"
                                    size="mini"
                                    plain
                                    title="Remove stale lock in runtime locks directory (stop_cron_analysis_<id>)"
                                    @click="runAction(scope.row, 'clear_locks')"
                                >
                                    Unlock
                                </el-button>
                                <el-button
                                    size="mini"
                                    type="danger"
                                    plain
                                    icon="el-icon-delete"
                                    title="Delete task and trained model artifacts"
                                    @click="confirmDeleteQueue(scope.row)"
                                ></el-button>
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
            :title="inspector.data && inspector.data.queue ? 'SIMON Task Inspector — #' + inspector.data.queue.queueID + ' ' + inspector.data.queue.queueName : 'SIMON Task Inspector'"
            :visible.sync="inspector.visible"
            width="880px"
            top="4vh"
            append-to-body
        >
            <div v-loading="inspector.loading">
                <div v-if="inspector.data && inspector.data.queue" class="inspector-content">
                    <div class="inspector-top-bar">
                        <div class="inspector-meta-grid">
                            <div><strong>Owner:</strong> @{{ inspector.data.queue.username }} (#{{ inspector.data.queue.uid }})</div>
                            <div><strong>Dataset:</strong> {{ inspector.data.queue.datasetFilename || ("File #" + inspector.data.queue.ufid) }}</div>
                            <div><strong>Mode &amp; Outcome:</strong> {{ inspector.data.queue.outcomeMode }} &rarr; <code>{{ inspector.data.queue.outcomeLabel || "—" }}</code></div>
                            <div><strong>Partition / PreProcess:</strong> {{ inspector.data.queue.partitionSplit }}% train &middot; {{ (inspector.data.queue.preProcess || []).join(", ") || "none" }}</div>
                        </div>
                        <div class="inspector-cta">
                            <el-button
                                v-if="inspector.data.models && inspector.data.models.length > 0"
                                size="small"
                                type="primary"
                                icon="el-icon-data-analysis"
                                @click="openInExploration(inspector.data.queue.queueID)"
                            >
                                Open in Exploration &rarr;
                            </el-button>
                        </div>
                    </div>

                    <el-tabs v-model="inspector.activeSection" type="card">
                        <el-tab-pane :label="'Trained Models (' + inspector.data.models_total_count + ')'" name="models">
                            <el-table :data="inspector.data.models" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column prop="modelID" label="#ID" width="70"></el-table-column>
                                <el-table-column label="Algorithm" min-width="155">
                                    <template slot-scope="scope">
                                        <strong>{{ scope.row.modelLabel || scope.row.modelName }}</strong>
                                        <span v-if="Number(scope.row.dataSource) === 3" class="null-badge">Permuted Null</span>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="resampleID" label="Split" width="75"></el-table-column>
                                <el-table-column label="Status" width="90">
                                    <template slot-scope="scope">
                                        <el-tag size="mini" :type="Number(scope.row.status) > 0 ? 'success' : 'danger'">
                                            {{ Number(scope.row.status) > 0 ? "Trained" : "Failed" }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Primary Metrics" min-width="240">
                                    <template slot-scope="scope">
                                        <span class="metrics-inline">{{ formatModelMetrics(scope.row.performance) }}</span>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane :label="'Dataset Splits (' + inspector.data.resamples.length + ')'" name="resamples">
                            <el-table :data="inspector.data.resamples" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column prop="resampleID" label="Split #ID" width="90"></el-table-column>
                                <el-table-column label="Type" width="130">
                                    <template slot-scope="scope">
                                        <span v-if="scope.row.isPermutedNull" class="null-badge">Permuted Null (#{{ scope.row.parentResampleID }})</span>
                                        <span v-else>Observed Split</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Samples (Train / Test)" width="165">
                                    <template slot-scope="scope">
                                        {{ scope.row.samplesTotal }} ({{ scope.row.samplesTraining }} / {{ scope.row.samplesTesting }})
                                    </template>
                                </el-table-column>
                                <el-table-column prop="featuresTotal" label="Features" width="95"></el-table-column>
                                <el-table-column label="Models" width="105">
                                    <template slot-scope="scope">
                                        {{ scope.row.modelsSuccess }} / {{ scope.row.modelsTotal }}
                                    </template>
                                </el-table-column>
                                <el-table-column prop="error" label="Error / Notes" min-width="150"></el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane :label="'Top Predictors (' + inspector.data.top_features.length + ')'" name="features">
                            <div v-if="inspector.data.top_features.length === 0" class="empty-state-mini">
                                No variable importance scores recorded for this task.
                            </div>
                            <el-table v-else :data="inspector.data.top_features" size="mini" border max-height="320" style="width: 100%">
                                <el-table-column label="Feature / Biomarker" min-width="220">
                                    <template slot-scope="scope">
                                        <strong>{{ scope.row.original || scope.row.feature_name }}</strong>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="score" label="Importance Score" width="150"></el-table-column>
                            </el-table>
                        </el-tab-pane>

                        <el-tab-pane label="Execution Logs" name="logs">
                            <pre class="inspector-log-pre">{{ inspector.data.logs || "No execution log entries recorded for this queue." }}</pre>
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
            adminQueueAction({ queue_id: row.queueID, action: action })
                .then((res) => {
                    var msg = (res && res.data && res.data.data && res.data.data.message) || "Queue updated.";
                    this.$message.success(msg);
                    this.fetchQueues();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    var msg = (err && err.response && err.response.data && err.response.data.message) || "Queue action failed.";
                    this.$message.error(msg);
                });
        },
        confirmDeleteQueue: function (row) {
            this.$confirm(
                'Permanently delete SIMON Task #' +
                    row.queueID +
                    ' "' +
                    row.queueName +
                    '" (@' +
                    row.username +
                    ") and all trained models?",
                "Delete SIMON Task",
                {
                    confirmButtonText: "Delete Task",
                    cancelButtonText: "Cancel",
                    type: "error",
                }
            )
                .then(() => {
                    this.runAction(row, "delete");
                })
                .catch(() => {});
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
