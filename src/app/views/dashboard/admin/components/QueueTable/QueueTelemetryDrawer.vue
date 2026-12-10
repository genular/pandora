<template>
    <div class="qtd-root">
        <div v-if="loading && !telemetry" class="qtd-loading">
            <i class="el-icon-loading"></i>
            <span>Loading live queue telemetry...</span>
        </div>

        <div v-else-if="errorMessage && !telemetry" class="qtd-error-banner">
            <i class="el-icon-warning-outline"></i>
            <span>{{ errorMessage }}</span>
            <el-button size="mini" type="text" @click="$emit('refresh')">Retry</el-button>
        </div>

        <template v-else-if="telemetry">
            <!-- Header bar: Study-design chips + live active model strip + refresh -->
            <div class="qtd-header">
                <div class="qtd-chips">
                    <span v-if="studyDesign.outcomeMode" class="qtd-chip is-mode">
                        {{ formatMode(studyDesign.outcomeMode) }}
                    </span>
                    <span v-if="studyDesign.groupColumn" class="qtd-chip is-indigo" title="Donor / subject-disjoint train/test and CV folds">
                        <i class="el-icon-user"></i> Group: {{ studyDesign.groupColumn }}
                    </span>
                    <span v-if="studyDesign.timeColumn" class="qtd-chip is-blue" title="Longitudinal timepoint column (excluded from predictors)">
                        <i class="el-icon-time"></i> Time: {{ studyDesign.timeColumn }}
                    </span>
                    <span v-if="studyDesign.batchColumn && studyDesign.batchMethod && studyDesign.batchMethod !== 'none'" class="qtd-chip is-teal" title="Strictly train-only batch / covariate adjustment">
                        <i class="el-icon-set-up"></i> {{ formatBatchMethod(studyDesign.batchMethod) }} ({{ studyDesign.batchColumn }})
                    </span>
                    <span v-else-if="studyDesign.batchMethod === 'ols_residualize'" class="qtd-chip is-teal">
                        <i class="el-icon-set-up"></i> OLS Residualize (train-only)
                    </span>
                    <span v-if="cvSummary" class="qtd-chip is-slate">
                        CV: {{ cvSummary }}
                    </span>
                    <span v-if="studyDesign.permuteLabels" class="qtd-chip is-purple">
                        Permuted Null Twin
                    </span>
                </div>
                <div class="qtd-meta-right">
                    <span v-if="telemetry.elapsedMs !== null && telemetry.elapsedMs !== undefined" class="qtd-timing tabular-num">
                        Elapsed: <strong>{{ formatDuration(displayQueueElapsedMs) }}</strong>
                    </span>
                    <span v-if="isQueueActive" class="qtd-timing tabular-num">
                        ETA: <strong>{{ telemetry.etaMs !== null && telemetry.etaMs !== undefined ? formatDuration(telemetry.etaMs) : "Estimating after 1st model..." }}</strong>
                    </span>
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-refresh"
                        :loading="loading"
                        @click="$emit('refresh')"
                    >Refresh</el-button>
                </div>
            </div>

            <!-- Active Model Pulse Banner -->
            <div v-if="telemetry.active" class="qtd-active-strip">
                <span class="qtd-pulse-dot" aria-hidden="true"></span>
                <span class="qtd-active-text">
                    Running <strong>{{ telemetry.active.label || telemetry.active.internalId }}</strong>
                    <span v-if="telemetry.active.internalId" class="qtd-mono">({{ telemetry.active.internalId }})</span>
                    <span v-if="telemetry.active.attempt && Number(telemetry.active.attempt) > 1" class="qtd-attempt-tag">(attempt {{ telemetry.active.attempt }})</span>
                    &middot; stage: <strong>{{ telemetry.active.stage || "training" }}</strong>
                    <span v-if="telemetry.active.resampleId"> &middot; split #{{ telemetry.active.resampleId }}</span>
                    <span v-if="telemetry.active.rssMb !== null && telemetry.active.rssMb !== undefined && Number(telemetry.active.rssMb) > 0" class="qtd-active-mem tabular-num">
                        &middot; RAM: <strong>{{ formatMemoryMb(telemetry.active.rssMb) }}</strong><template v-if="telemetry.active.memoryLimitMb && Number(telemetry.active.memoryLimitMb) > 0"> / {{ formatMemoryMb(telemetry.active.memoryLimitMb) }}</template>
                    </span>
                </span>
                <span class="qtd-active-elapsed tabular-num">{{ formatDuration(displayActiveElapsedMs) }}</span>
            </div>

            <!-- Stale Heartbeat Advisory -->
            <div v-if="telemetry.staleHeartbeat" class="qtd-stale-banner">
                <i class="el-icon-warning"></i>
                <span>
                    No worker heartbeat received since <strong>{{ telemetry.heartbeatAt || "last update" }}</strong>.
                    If this queue was interrupted externally, the next cron cycle will automatically mark stranded running slots and resume queued algorithms.
                </span>
            </div>

            <!-- Segmented Progress Bar + Count Pills -->
            <div class="qtd-progress-wrap">
                <div class="qtd-progress-bar" role="progressbar" :aria-valuenow="counts.percent" aria-valuemin="0" aria-valuemax="100">
                    <div v-if="pctSucceeded > 0" class="qtd-seg is-succeeded" :style="{ width: pctSucceeded + '%' }" :title="'Succeeded: ' + counts.succeeded"></div>
                    <div v-if="pctFailed > 0" class="qtd-seg is-failed" :style="{ width: pctFailed + '%' }" :title="'Failed: ' + counts.failed"></div>
                    <div v-if="pctSkipped > 0" class="qtd-seg is-skipped" :style="{ width: pctSkipped + '%' }" :title="'Skipped: ' + counts.skipped"></div>
                    <div v-if="pctRunning > 0" class="qtd-seg is-running" :style="{ width: pctRunning + '%' }" :title="'Running: ' + counts.running"></div>
                </div>
                <div class="qtd-progress-legend">
                    <span class="qtd-pct tabular-num">{{ counts.percent }}% ({{ counts.completed }}/{{ counts.totalPlanned }})</span>
                    <div class="qtd-pills">
                        <button
                            v-for="pill in statusPills"
                            :key="pill.key"
                            type="button"
                            class="qtd-pill"
                            :class="[pill.cls, { 'is-selected': statusFilter === pill.key }]"
                            @click="statusFilter = pill.key"
                        >
                            <span class="qtd-pill-dot"></span>
                            <span>{{ pill.label }}</span>
                            <span class="tabular-num qtd-pill-count">{{ pill.count }}</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Resample selector when > 1 active split -->
            <div v-if="resamples.length > 1" class="qtd-resample-tabs">
                <el-radio-group v-model="selectedResampleKey" size="mini">
                    <el-radio-button label="__all__">All Splits ({{ resamples.length }})</el-radio-button>
                    <el-radio-button
                        v-for="rs in resamples"
                        :key="'rs-' + rs.resampleId"
                        :label="String(rs.resampleId)"
                    >
                        #{{ rs.resampleId }} {{ rs.outcomeLabel || "" }}<span v-if="rs.isPermutedNull"> (Null)</span>
                    </el-radio-button>
                </el-radio-group>
            </div>

            <!-- Per-Model Roster Table -->
            <div class="qtd-table-scroll">
                <table class="qtd-table">
                    <thead>
                        <tr>
                            <th>Algorithm</th>
                            <th v-if="resamples.length > 1">Split</th>
                            <th>Status</th>
                            <th>Stage</th>
                            <th class="is-right">Duration</th>
                            <th class="qtd-diag-col">Diagnostic / Remediation</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="filteredModels.length === 0">
                            <td :colspan="resamples.length > 1 ? 6 : 5" class="qtd-empty-cell">
                                No algorithms match the "{{ statusFilter }}" filter.
                            </td>
                        </tr>
                        <tr
                            v-for="(row, rIdx) in filteredModels"
                            :key="'m-' + row.resampleId + '-' + (row.packageId || row.mpid || row.internalId || rIdx)"
                            :class="'is-row-' + row.statusLabel"
                        >
                            <td>
                                <span class="qtd-model-name">{{ row.label || row.internalId }}</span>
                                <span v-if="row.internalId && row.label && row.label !== row.internalId" class="qtd-mono qtd-model-id">{{ row.internalId }}</span>
                            </td>
                            <td v-if="resamples.length > 1" class="tabular-num">
                                #{{ row.resampleId }}<span v-if="row.isPermutedNull" class="qtd-null-tag">null</span>
                            </td>
                            <td>
                                <span class="qtd-badge" :class="'is-' + row.statusLabel">
                                    <i v-if="row.statusLabel === 'running'" class="el-icon-loading"></i>
                                    {{ formatStatusLabel(row.statusLabel) }}
                                </span>
                            </td>
                            <td class="qtd-stage-cell">{{ row.stage || (row.statusLabel === "queued" ? "queued" : "—") }}</td>
                            <td class="is-right tabular-num">
                                <div>{{ formatModelDuration(row) }}</div>
                                <div v-if="row.peakRssMb && Number(row.peakRssMb) > 0" class="qtd-row-rss">peak {{ formatMemoryMb(row.peakRssMb) }}</div>
                            </td>
                            <td class="qtd-diag-cell">
                                <template v-if="row.statusLabel === 'failed' || row.statusLabel === 'skipped'">
                                    <div class="qtd-diag-summary">
                                        <span v-if="row.errorCode" class="qtd-err-code">{{ row.errorCode }}</span>
                                        <span>{{ row.errorSummary || row.rawError || "Model did not produce a valid fit." }}</span>
                                    </div>
                                    <div v-if="row.remediationHint" class="qtd-diag-hint">
                                        <i class="el-icon-info"></i> {{ row.remediationHint }}
                                    </div>
                                    <div v-if="row.rawError && row.rawError !== row.errorSummary" class="qtd-raw-toggle">
                                        <button type="button" class="qtd-link-btn" @click="toggleRaw(row.resampleId + '_' + (row.packageId || row.mpid || row.internalId))">
                                            {{ expandedRaw[row.resampleId + '_' + (row.packageId || row.mpid || row.internalId)] ? "Hide detail" : "Show detail" }}
                                        </button>
                                        <pre v-if="expandedRaw[row.resampleId + '_' + (row.packageId || row.mpid || row.internalId)]" class="qtd-raw-pre">{{ row.rawError }}</pre>
                                    </div>
                                </template>
                                <span v-else class="qtd-muted">—</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </template>
    </div>
</template>

<script>
var BATCH_METHOD_LABELS = {
    eb_combat: "EB ComBat",
    location_only: "Batch Centering",
    ols_residualize: "OLS Residualize",
    combat_plus_ols: "ComBat + OLS"
};

var STATUS_ORDER = {
    running: 0,
    failed: 1,
    skipped: 2,
    queued: 3,
    succeeded: 4,
    not_run: 5
};

export default {
    name: "QueueTelemetryDrawer",
    props: {
        telemetry: {
            type: Object,
            default: null
        },
        loading: {
            type: Boolean,
            default: false
        },
        errorMessage: {
            type: String,
            default: ""
        },
        fetchedAtMs: {
            type: Number,
            default: 0
        }
    },
    data: function() {
        return {
            statusFilter: "all",
            selectedResampleKey: "__all__",
            expandedRaw: {},
            nowMs: Date.now()
        };
    },
    computed: {
        studyDesign: function() {
            return (this.telemetry && this.telemetry.studyDesign) ? this.telemetry.studyDesign : {};
        },
        cvSummary: function() {
            var cv = this.studyDesign.cvConfig;
            if (!cv || !cv.method) {
                return "";
            }
            var folds = Number(cv.folds) || 10;
            var reps = Number(cv.repeats) || 1;
            return cv.method === "cv" ? (folds + "-fold CV") : (folds + "-fold × " + reps + " repeated CV");
        },
        counts: function() {
            var c = (this.telemetry && this.telemetry.counts) ? this.telemetry.counts : {};
            return {
                totalPlanned: Number(c.totalPlanned) || 0,
                completed: Number(c.completed) || 0,
                succeeded: Number(c.succeeded) || 0,
                failed: Number(c.failed) || 0,
                skipped: Number(c.skipped) || 0,
                running: Number(c.running) || 0,
                queued: Number(c.queued) || 0,
                notRun: Number(c.notRun) || 0,
                percent: Math.max(0, Math.min(100, Number(c.percent) || 0))
            };
        },
        denom: function() {
            return Math.max(1, this.counts.totalPlanned);
        },
        pctSucceeded: function() {
            return (this.counts.succeeded / this.denom) * 100;
        },
        pctFailed: function() {
            return (this.counts.failed / this.denom) * 100;
        },
        pctSkipped: function() {
            return (this.counts.skipped / this.denom) * 100;
        },
        pctRunning: function() {
            return (this.counts.running / this.denom) * 100;
        },
        isQueueActive: function() {
            var st = this.telemetry ? Number(this.telemetry.status) : -1;
            return st === 0 || st === 1 || st === 3 || st === 4 || st === 8;
        },
        tickDriftMs: function() {
            if (!this.isQueueActive || !this.fetchedAtMs) {
                return 0;
            }
            return Math.max(0, Math.min(30000, this.nowMs - this.fetchedAtMs));
        },
        displayQueueElapsedMs: function() {
            var base = this.telemetry ? (Number(this.telemetry.elapsedMs) || 0) : 0;
            var st = this.telemetry ? Number(this.telemetry.status) : -1;
            return (st === 3 || st === 4 || st === 8) ? base + this.tickDriftMs : base;
        },
        displayActiveElapsedMs: function() {
            var base = (this.telemetry && this.telemetry.active) ? (Number(this.telemetry.active.elapsedMs) || 0) : 0;
            return base + this.tickDriftMs;
        },
        resamples: function() {
            return (this.telemetry && Array.isArray(this.telemetry.resamples)) ? this.telemetry.resamples : [];
        },
        flatModels: function() {
            var out = [];
            for (var i = 0; i < this.resamples.length; i++) {
                var rs = this.resamples[i];
                if (this.selectedResampleKey !== "__all__" && String(rs.resampleId) !== this.selectedResampleKey) {
                    continue;
                }
                var list = Array.isArray(rs.models) ? rs.models : [];
                for (var j = 0; j < list.length; j++) {
                    out.push(Object.assign({}, list[j], {
                        resampleId: rs.resampleId,
                        isPermutedNull: Boolean(rs.isPermutedNull)
                    }));
                }
            }
            out.sort(function(a, b) {
                var oa = STATUS_ORDER[a.statusLabel] !== undefined ? STATUS_ORDER[a.statusLabel] : 9;
                var ob = STATUS_ORDER[b.statusLabel] !== undefined ? STATUS_ORDER[b.statusLabel] : 9;
                if (oa !== ob) {
                    return oa - ob;
                }
                return String(a.internalId || "").localeCompare(String(b.internalId || ""));
            });
            return out;
        },
        filteredModels: function() {
            var flt = this.statusFilter;
            if (flt === "all") {
                return this.flatModels;
            }
            return this.flatModels.filter(function(m) {
                return m.statusLabel === flt;
            });
        },
        statusPills: function() {
            var pills = [
                { key: "all", label: "All", count: this.counts.totalPlanned, cls: "is-all" },
                { key: "running", label: "Running", count: this.counts.running, cls: "is-running" },
                { key: "succeeded", label: "Succeeded", count: this.counts.succeeded, cls: "is-succeeded" },
                { key: "failed", label: "Failed", count: this.counts.failed, cls: "is-failed" },
                { key: "skipped", label: "Skipped", count: this.counts.skipped, cls: "is-skipped" },
                { key: "queued", label: "Queued", count: this.counts.queued, cls: "is-queued" }
            ];
            if (this.counts.notRun > 0) {
                pills.push({ key: "not_run", label: "Not run", count: this.counts.notRun, cls: "is-not_run" });
            }
            return pills;
        }
    },
    mounted: function() {
        var self = this;
        this._ticker = setInterval(function() {
            if (self.isQueueActive) {
                self.nowMs = Date.now();
            }
        }, 1000);
    },
    beforeDestroy: function() {
        if (this._ticker) {
            clearInterval(this._ticker);
            this._ticker = null;
        }
    },
    methods: {
        toggleRaw: function(key) {
            this.$set(this.expandedRaw, key, !this.expandedRaw[key]);
        },
        formatMode: function(mode) {
            if (mode === "regression") {
                return "Regression";
            }
            if (mode === "survival") {
                return "Survival (Cox)";
            }
            return "Classification";
        },
        formatBatchMethod: function(method) {
            return BATCH_METHOD_LABELS[method] || method;
        },
        formatStatusLabel: function(st) {
            var map = {
                running: "Running",
                succeeded: "Succeeded",
                failed: "Failed",
                skipped: "Skipped",
                queued: "Queued",
                not_run: "Not run"
            };
            return map[st] || st;
        },
        formatDuration: function(ms) {
            var n = Number(ms);
            if (!isFinite(n) || n < 0) {
                return "—";
            }
            if (n < 1000) {
                return Math.round(n) + " ms";
            }
            var totalSec = Math.floor(n / 1000);
            var h = Math.floor(totalSec / 3600);
            var m = Math.floor((totalSec % 3600) / 60);
            var s = totalSec % 60;
            if (h > 0) {
                return h + "h " + (m < 10 ? "0" : "") + m + "m " + (s < 10 ? "0" : "") + s + "s";
            }
            if (m > 0) {
                return m + "m " + (s < 10 ? "0" : "") + s + "s";
            }
            return s + "s";
        },
        formatMemoryMb: function(mb) {
            var n = Number(mb);
            if (!isFinite(n) || n <= 0) {
                return "—";
            }
            if (n < 1024) {
                return Math.round(n) + " MB";
            }
            return (n / 1024).toFixed(1) + " GB";
        },
        formatModelDuration: function(row) {
            if (row.statusLabel === "running") {
                var base = Number(row.elapsedMs) || 0;
                return this.formatDuration(base + this.tickDriftMs);
            }
            var ms = Number(row.processingTimeMs) || Number(row.trainingTimeMs) || 0;
            return ms > 0 ? this.formatDuration(ms) : "—";
        }
    }
};
</script>

<style scoped>
.qtd-root {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.qtd-loading,
.qtd-error-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #475569;
    padding: 6px 2px;
}
.qtd-error-banner {
    color: #b91c1c;
}
.qtd-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
}
.qtd-chips,
.qtd-meta-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}
.qtd-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
}
.qtd-chip.is-mode {
    background: #eff6ff;
    border-color: #bfdbfe;
    color: #1d4ed8;
}
.qtd-chip.is-indigo {
    background: #eef2ff;
    border-color: #c7d2fe;
    color: #4338ca;
}
.qtd-chip.is-blue {
    background: #f0f9ff;
    border-color: #bae6fd;
    color: #0369a1;
}
.qtd-chip.is-teal {
    background: #f0fdfa;
    border-color: #99f6e4;
    color: #0f766e;
}
.qtd-chip.is-purple {
    background: #faf5ff;
    border-color: #e9d5ff;
    color: #7e22ce;
}
.qtd-timing {
    font-size: 12px;
    color: #475569;
    margin-right: 4px;
}
.qtd-active-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: #eef2ff;
    border: 1px solid #c7d2fe;
    border-radius: 6px;
    font-size: 12px;
    color: #312e81;
}
.qtd-active-text {
    flex: 1;
    min-width: 0;
}
.qtd-active-elapsed {
    font-weight: 700;
    color: #4338ca;
    white-space: nowrap;
}
.qtd-attempt-tag {
    font-weight: 600;
    color: #92400e;
    margin-left: 2px;
}
.qtd-active-mem {
    color: #3730a3;
}
.qtd-row-rss {
    font-size: 11px;
    color: #64748b;
    line-height: 1.25;
}
.qtd-pulse-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #4f46e5;
    flex-shrink: 0;
    animation: qtdPulse 1.4s ease-in-out infinite;
}
@keyframes qtdPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.8); }
}
.qtd-stale-banner {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 10px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    font-size: 12px;
    color: #92400e;
}
.qtd-progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.qtd-progress-bar {
    height: 8px;
    width: 100%;
    background: #e2e8f0;
    border-radius: 999px;
    overflow: hidden;
    display: flex;
}
.qtd-seg {
    height: 100%;
    transition: width 0.3s ease;
}
.qtd-seg.is-succeeded { background: #10b981; }
.qtd-seg.is-failed { background: #ef4444; }
.qtd-seg.is-skipped { background: #94a3b8; }
.qtd-seg.is-running {
    background: #6366f1;
    animation: qtdPulse 1.4s ease-in-out infinite;
}
.qtd-progress-legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
}
.qtd-pct {
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
}
.qtd-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}
.qtd-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    cursor: pointer;
}
.qtd-pill.is-selected {
    background: #0f172a;
    border-color: #0f172a;
    color: #ffffff;
}
.qtd-pill-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #64748b;
}
.qtd-pill.is-succeeded .qtd-pill-dot { background: #10b981; }
.qtd-pill.is-failed .qtd-pill-dot { background: #ef4444; }
.qtd-pill.is-skipped .qtd-pill-dot { background: #94a3b8; }
.qtd-pill.is-running .qtd-pill-dot { background: #6366f1; }
.qtd-pill.is-queued .qtd-pill-dot { background: #cbd5e1; }
.qtd-pill-count {
    font-weight: 700;
}
.qtd-resample-tabs {
    overflow-x: auto;
}
.qtd-table-scroll {
    width: 100%;
    overflow-x: auto;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    max-height: 290px;
    overflow-y: auto;
}
.qtd-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}
.qtd-table th {
    position: sticky;
    top: 0;
    background: #f1f5f9;
    color: #334155;
    font-weight: 600;
    text-align: left;
    padding: 7px 10px;
    border-bottom: 1px solid #e2e8f0;
    white-space: nowrap;
}
.qtd-table td {
    padding: 6px 10px;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: top;
    color: #1e293b;
}
.qtd-table th.is-right,
.qtd-table td.is-right {
    text-align: right;
    white-space: nowrap;
    padding-right: 24px;
    width: 112px;
}
.qtd-table th.qtd-diag-col,
.qtd-table td.qtd-diag-cell {
    padding-left: 16px;
}
.qtd-model-name {
    font-weight: 600;
    color: #0f172a;
}
.qtd-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    color: #64748b;
}
.qtd-model-id {
    display: inline-block;
    margin-left: 5px;
}
.qtd-null-tag {
    display: inline-block;
    margin-left: 4px;
    font-size: 10px;
    padding: 0 5px;
    border-radius: 4px;
    background: #f3e8ff;
    color: #7e22ce;
}
.qtd-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 999px;
    white-space: nowrap;
}
.qtd-badge.is-succeeded { background: #d1fae5; color: #065f46; }
.qtd-badge.is-failed { background: #fee2e2; color: #991b1b; }
.qtd-badge.is-skipped { background: #e2e8f0; color: #334155; }
.qtd-badge.is-running { background: #e0e7ff; color: #3730a3; }
.qtd-badge.is-queued,
.qtd-badge.is-not_run { background: #f1f5f9; color: #64748b; }
.qtd-stage-cell {
    color: #475569;
    white-space: nowrap;
}
.qtd-diag-cell {
    min-width: 220px;
    max-width: 440px;
}
.qtd-diag-summary {
    color: #1e293b;
    line-height: 1.35;
}
.qtd-err-code {
    display: inline-block;
    margin-right: 5px;
    padding: 1px 5px;
    font-size: 10px;
    font-weight: 700;
    border-radius: 3px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.qtd-diag-hint {
    margin-top: 3px;
    font-size: 11px;
    color: #0369a1;
    line-height: 1.35;
}
.qtd-link-btn {
    background: none;
    border: none;
    padding: 0;
    margin-top: 2px;
    font-size: 11px;
    color: #4f46e5;
    cursor: pointer;
    text-decoration: underline;
}
.qtd-raw-pre {
    margin: 4px 0 0;
    padding: 6px 8px;
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 4px;
    font-size: 10.5px;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 120px;
    overflow-y: auto;
}
.qtd-empty-cell,
.qtd-muted {
    color: #94a3b8;
}
.qtd-empty-cell {
    text-align: center;
    padding: 14px;
}
.tabular-num {
    font-variant-numeric: tabular-nums;
}
</style>
