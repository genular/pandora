<template>
    <div class="qtd-root">
        <div v-if="loading && !telemetry" class="qtd-loading">
            <i class="el-icon-loading" aria-hidden="true"></i>
            <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.loading") }}</span>
        </div>

        <pandora-recovery-card
            v-else-if="effectiveTelemetryError && !telemetry"
            :error="effectiveTelemetryError"
            :context="telemetryErrorContext"
            :compact="true"
            @action="handleTelemetryErrorAction"
        />

        <template v-else-if="telemetry">
            <!-- Header bar: Study-design chips + live active model strip + refresh -->
            <div class="qtd-header">
                <div class="qtd-chips">
                    <span v-if="studyDesign.outcomeMode" class="qtd-chip is-mode">
                        {{ formatMode(studyDesign.outcomeMode) }}
                    </span>
                    <span v-if="studyDesign.groupColumn" class="qtd-chip is-indigo">
                        <i class="el-icon-user" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.group", { column: studyDesign.groupColumn }) }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.group_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                    <span v-if="studyDesign.timeColumn" class="qtd-chip is-blue">
                        <i class="el-icon-time" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.time", { column: studyDesign.timeColumn }) }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.time_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                    <span v-if="studyDesign.batchColumn && studyDesign.batchMethod && studyDesign.batchMethod !== 'none'" class="qtd-chip is-teal">
                        <i class="el-icon-set-up" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.batch", { method: formatBatchMethod(studyDesign.batchMethod), column: studyDesign.batchColumn }) }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.batch_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                    <span v-else-if="studyDesign.batchMethod === 'ols_residualize'" class="qtd-chip is-teal">
                        <i class="el-icon-set-up" aria-hidden="true"></i>
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.ols_train_only", { method: formatBatchMethod(studyDesign.batchMethod) }) }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.batch_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                    <span v-if="cvSummary" class="qtd-chip is-slate">
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.cv", { summary: cvSummary }) }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.cv_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                    <span v-if="studyDesign.permuteLabels" class="qtd-chip is-purple">
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.chips.permuted_null") }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.chips.permuted_null_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                </div>
                <div class="qtd-meta-right">
                    <span v-if="telemetry.elapsedMs !== null && telemetry.elapsedMs !== undefined" class="qtd-timing tabular-num">
                        {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.meta.elapsed_label") }} <strong>{{ formatDuration(displayQueueElapsedMs) }}</strong>
                    </span>
                    <span v-if="isQueueActive" class="qtd-timing qtd-timing-inline tabular-num">
                        <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.meta.eta_label") }} <strong>{{ telemetry.etaMs !== null && telemetry.etaMs !== undefined ? formatDuration(telemetry.etaMs) : $t("views.dashboard.admin.components.QueueTelemetryDrawer.meta.eta_estimating") }}</strong></span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.meta.eta_tooltip')"
                            placement="top"
                            :max-width="250"
                        />
                    </span>
                    <help-tooltip
                        v-if="resolvedQueueId"
                        :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.clone.tooltip')"
                        :aria-label="$t('views.dashboard.admin.components.QueueTelemetryDrawer.clone.button')"
                        placement="top"
                        :max-width="260"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            icon="el-icon-document-copy"
                            :loading="isCloning"
                            :disabled="isCloning"
                            @click="triggerCloneTweak(null, '')"
                        >{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.clone.button") }}</el-button>
                    </help-tooltip>
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-refresh"
                        :loading="loading"
                        @click="$emit('refresh')"
                    >{{ $t("globals.common.refresh") }}</el-button>
                </div>
            </div>

            <!-- Active Model Pulse Banner -->
            <div v-if="telemetry.active" class="qtd-active-strip">
                <span class="qtd-pulse-dot" aria-hidden="true"></span>
                <span class="qtd-active-text">
                    {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.active.running") }}
                    <strong>{{ telemetry.active.label || telemetry.active.internalId }}</strong>
                    <span v-if="telemetry.active.internalId" class="qtd-mono">({{ telemetry.active.internalId }})</span>
                    <span v-if="telemetry.active.attempt && Number(telemetry.active.attempt) > 1" class="qtd-attempt-tag">
                        {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.active.attempt", { count: telemetry.active.attempt }) }}
                    </span>
                    &middot; {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.active.stage_label") }}
                    <strong>{{ formatStage(telemetry.active.stage || "training") }}</strong>
                    <span v-if="telemetry.active.resampleId">
                        &middot; {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.active.split", { id: telemetry.active.resampleId }) }}
                    </span>
                    <span v-if="telemetry.active.rssMb !== null && telemetry.active.rssMb !== undefined && Number(telemetry.active.rssMb) > 0" class="qtd-active-mem tabular-num">
                        &middot; <strong>{{ formatActiveRam(telemetry.active) }}</strong>
                        <help-tooltip
                            class="qtd-help-compact"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.active.ram_tooltip')"
                            placement="top"
                            :max-width="260"
                        />
                    </span>
                </span>
                <span class="qtd-active-elapsed tabular-num">{{ formatDuration(displayActiveElapsedMs) }}</span>
            </div>

            <!-- Waiting-in-Queue Position Banner -->
            <div v-else-if="isWaitingInServerQueue" class="qtd-waiting-strip" role="status">
                <i class="el-icon-time qtd-waiting-icon" aria-hidden="true"></i>
                <div class="qtd-waiting-body">
                    <div class="qtd-waiting-headline">
                        <strong>{{ waitingBannerHeadline }}</strong>
                        <span class="qtd-waiting-slots tabular-num">{{ waitingSlotsSummary }}</span>
                        <help-tooltip
                            class="qtd-help-compact"
                            :title="$t('views.dashboard.admin.components.QueueTelemetryDrawer.waiting.tooltip_title')"
                            :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.waiting.tooltip_content')"
                            :aria-label="$t('views.dashboard.admin.components.QueueTelemetryDrawer.waiting.tooltip_title')"
                            placement="top"
                            :max-width="300"
                        />
                    </div>
                    <div class="qtd-waiting-sub">
                        {{ counts.completed > 0
                            ? $t("views.dashboard.admin.components.QueueTelemetryDrawer.waiting.sub_yielded", { completed: counts.completed, total: counts.totalPlanned })
                            : $t("views.dashboard.admin.components.QueueTelemetryDrawer.waiting.sub_initial")
                        }}
                    </div>
                </div>
            </div>

            <!-- Stale Heartbeat Advisory -->
            <div v-if="telemetry.staleHeartbeat" class="qtd-stale-banner">
                <i class="el-icon-warning" aria-hidden="true"></i>
                <span>
                    {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.stale_heartbeat.message", { timestamp: telemetry.heartbeatAt || $t("views.dashboard.admin.components.QueueTelemetryDrawer.stale_heartbeat.last_update") }) }}
                </span>
            </div>

            <!-- Segmented Progress Bar + Count Pills -->
            <div class="qtd-progress-wrap">
                <div
                    class="qtd-progress-bar"
                    role="progressbar"
                    :aria-label="$t('views.dashboard.admin.components.QueueTelemetryDrawer.progress.aria_label')"
                    :aria-valuenow="counts.percent"
                    aria-valuemin="0"
                    aria-valuemax="100"
                >
                    <div
                        v-if="pctSucceeded > 0"
                        class="qtd-seg is-succeeded"
                        :style="{ width: pctSucceeded + '%' }"
                        :title="$t('views.dashboard.admin.components.QueueTelemetryDrawer.progress.segment_title', { status: formatStatusLabel('succeeded'), count: counts.succeeded })"
                    ></div>
                    <div
                        v-if="pctFailed > 0"
                        class="qtd-seg is-failed"
                        :style="{ width: pctFailed + '%' }"
                        :title="$t('views.dashboard.admin.components.QueueTelemetryDrawer.progress.segment_title', { status: formatStatusLabel('failed'), count: counts.failed })"
                    ></div>
                    <div
                        v-if="pctSkipped > 0"
                        class="qtd-seg is-skipped"
                        :style="{ width: pctSkipped + '%' }"
                        :title="$t('views.dashboard.admin.components.QueueTelemetryDrawer.progress.segment_title', { status: formatStatusLabel('skipped'), count: counts.skipped })"
                    ></div>
                    <div
                        v-if="pctRunning > 0"
                        class="qtd-seg is-running"
                        :style="{ width: pctRunning + '%' }"
                        :title="$t('views.dashboard.admin.components.QueueTelemetryDrawer.progress.segment_title', { status: formatStatusLabel('running'), count: counts.running })"
                    ></div>
                </div>
                <div class="qtd-progress-legend">
                    <span class="qtd-pct tabular-num">{{ counts.percent }}% ({{ counts.completed }}/{{ counts.totalPlanned }})</span>
                    <div class="qtd-pills">
                        <help-tooltip
                            v-for="pill in statusPills"
                            :key="pill.key"
                            :content="pill.tooltip || ''"
                            :disabled="!pill.tooltip"
                            placement="top"
                            :max-width="240"
                        >
                            <button
                                type="button"
                                class="qtd-pill"
                                :class="[pill.cls, { 'is-selected': statusFilter === pill.key }]"
                                @click="statusFilter = pill.key"
                            >
                                <span class="qtd-pill-dot" aria-hidden="true"></span>
                                <span>{{ pill.label }}</span>
                                <span class="tabular-num qtd-pill-count">{{ pill.count }}</span>
                                <i v-if="pill.tooltip" class="el-icon-info qtd-pill-info" aria-hidden="true"></i>
                            </button>
                        </help-tooltip>
                    </div>
                </div>
            </div>

            <!-- Dominant Failure Recovery Card -->
            <pandora-recovery-card
                v-if="dominantFailureDescriptor"
                class="qtd-failure-recovery"
                :descriptor="dominantFailureDescriptor"
                :context="telemetryErrorContext"
                :compact="true"
                :busy-action-id="isCloning ? 'clone_with_fix' : ''"
                @action="handleFailureRecoveryAction"
            />

            <!-- Resample selector when > 1 active split -->
            <div v-if="resamples.length > 1" class="qtd-resample-tabs">
                <el-radio-group v-model="selectedResampleKey" size="mini">
                    <el-radio-button :label="allResamplesKey">
                        {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.resamples.all", { count: resamples.length }) }}
                    </el-radio-button>
                    <el-radio-button
                        v-for="rs in resamples"
                        :key="'rs-' + rs.resampleId"
                        :label="String(rs.resampleId)"
                    >
                        #{{ rs.resampleId }} {{ rs.outcomeLabel || "" }}<span v-if="rs.isPermutedNull"> {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.resamples.null_suffix") }}</span>
                    </el-radio-button>
                </el-radio-group>
            </div>

            <!-- Per-Model Roster Table -->
            <div class="qtd-table-scroll">
                <table class="qtd-table">
                    <thead>
                        <tr>
                            <th>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.table.algorithm") }}</th>
                            <th v-if="resamples.length > 1">{{ $t("globals.common.split") }}</th>
                            <th>{{ $t("globals.common.status") }}</th>
                            <th>
                                <span class="qtd-th-inner">
                                    <span>{{ $t("globals.common.stage") }}</span>
                                    <help-tooltip
                                        class="qtd-help-compact"
                                        :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.table.stage_tooltip')"
                                        placement="top"
                                        :max-width="260"
                                    />
                                </span>
                            </th>
                            <th class="is-right">
                                <span class="qtd-th-inner is-right">
                                    <span>{{ $t("globals.common.duration") }}</span>
                                    <help-tooltip
                                        class="qtd-help-compact"
                                        :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.table.duration_tooltip')"
                                        placement="top"
                                        :max-width="260"
                                    />
                                </span>
                            </th>
                            <th class="qtd-diag-col">
                                <span class="qtd-th-inner">
                                    <span>{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.table.diagnostic") }}</span>
                                    <help-tooltip
                                        class="qtd-help-compact"
                                        :content="$t('views.dashboard.admin.components.QueueTelemetryDrawer.table.diagnostic_tooltip')"
                                        placement="top"
                                        :max-width="260"
                                    />
                                </span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="filteredModels.length === 0">
                            <td :colspan="resamples.length > 1 ? 6 : 5" class="qtd-empty-cell">
                                {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.table.empty_filter", { filter: activeStatusFilterLabel }) }}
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
                                #{{ row.resampleId }}<span v-if="row.isPermutedNull" class="qtd-null-tag">{{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.table.null_tag") }}</span>
                            </td>
                            <td>
                                <span class="qtd-badge" :class="'is-' + row.statusLabel">
                                    <i v-if="row.statusLabel === 'running'" class="el-icon-loading" aria-hidden="true"></i>
                                    {{ formatStatusLabel(row.statusLabel) }}
                                </span>
                            </td>
                            <td class="qtd-stage-cell">{{ formatRowStage(row) }}</td>
                            <td class="is-right tabular-num">
                                <div>{{ formatModelDuration(row) }}</div>
                                <div v-if="row.peakRssMb && Number(row.peakRssMb) > 0" class="qtd-row-rss">
                                    {{ $t("views.dashboard.admin.components.QueueTelemetryDrawer.table.peak_mem", { mem: formatMemoryMb(row.peakRssMb) }) }}
                                </div>
                            </td>
                            <td class="qtd-diag-cell">
                                <template v-if="row.statusLabel === 'failed' || row.statusLabel === 'skipped'">
                                    <div class="qtd-diag-summary">
                                        <span v-if="row.errorCode" class="qtd-err-code">{{ row.errorCode }}</span>
                                        <span>{{ getRowDiagnosticSummary(row) }}</span>
                                    </div>
                                    <div v-if="getRowDiagnosticHint(row)" class="qtd-diag-hint">
                                        <i class="el-icon-info" aria-hidden="true"></i> {{ getRowDiagnosticHint(row) }}
                                    </div>
                                    <div v-if="shouldShowRawToggle(row)" class="qtd-raw-toggle">
                                        <button type="button" class="qtd-link-btn" @click="toggleRaw(getRawRowKey(row))">
                                            {{ expandedRaw[getRawRowKey(row)] ? $t("globals.help.hide_detail") : $t("globals.help.show_detail") }}
                                        </button>
                                        <pre v-if="expandedRaw[getRawRowKey(row)]" class="qtd-raw-pre">{{ row.rawError }}</pre>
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
import {
    translateBatchMethod,
    translateTelemetryError,
    translateTelemetryStage
} from "@/utils/i18n";
import { cloneAndTweakQueue } from "@/utils/cloneQueueAction";
import { extractStructuredError } from "@/utils/errorRecovery";

var ALL_RESAMPLES_KEY = "__all__";

var STATUS_ORDER = {
    running: 0,
    failed: 1,
    skipped: 2,
    queued: 3,
    succeeded: 4,
    not_run: 5
};

var FIXABLE_MODEL_ERROR_MAP = {
    TIMEOUT: {
        fixPatch: { timeLimitMultiplier: 2 },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.TIMEOUT"
    },
    ZERO_VARIANCE: {
        fixPatch: { addPreProcess: ["nzv"] },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.ZERO_VARIANCE"
    },
    FEATURE_NA: {
        fixPatch: { addPreProcess: ["medianImpute"] },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.FEATURE_NA"
    },
    UNSUPPORTED: {
        fixPatch: { addPreProcess: ["medianImpute"] },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.UNSUPPORTED"
    },
    TOO_MANY_FEATURES: {
        fixPatch: { capTopFeatures: 200 },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.TOO_MANY_FEATURES"
    },
    WIDE_MATRIX_CORR_CAP: {
        fixPatch: { capTopFeatures: 200 },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.TOO_MANY_FEATURES"
    },
    MEMORY: {
        fixPatch: { capTopFeatures: 200 },
        fixSummaryKey: "views.dashboard.admin.components.QueueTelemetryDrawer.recovery.fix_summary.TOO_MANY_FEATURES"
    }
};

function cloneFixPatchSafe(patch) {
    if (!patch || typeof patch !== "object") {
        return null;
    }
    var out = {};
    var keys = Object.keys(patch);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        out[k] = Array.isArray(patch[k]) ? patch[k].slice() : patch[k];
    }
    return out;
}

export default {
    name: "QueueTelemetryDrawer",
    props: {
        queueId: {
            type: [Number, String],
            default: null
        },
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
        telemetryError: {
            default: null
        },
        fetchedAtMs: {
            type: Number,
            default: 0
        },
        serverQueue: {
            type: Object,
            default: null
        },
        cloning: {
            type: Boolean,
            default: false
        }
    },
    data: function() {
        return {
            allResamplesKey: ALL_RESAMPLES_KEY,
            statusFilter: "all",
            selectedResampleKey: ALL_RESAMPLES_KEY,
            expandedRaw: {},
            nowMs: Date.now(),
            localCloning: false
        };
    },
    computed: {
        resolvedQueueId: function() {
            if (this.queueId !== null && typeof this.queueId !== "undefined" && String(this.queueId).trim() !== "") {
                return this.queueId;
            }
            if (this.telemetry && (this.telemetry.queueId || this.telemetry.queueID)) {
                return this.telemetry.queueId || this.telemetry.queueID;
            }
            return null;
        },
        isCloning: function() {
            return Boolean(this.cloning || this.localCloning);
        },
        effectiveTelemetryError: function() {
            if (this.telemetryError !== null && typeof this.telemetryError !== "undefined" && this.telemetryError !== "") {
                return this.telemetryError;
            }
            return this.errorMessage || null;
        },
        telemetryErrorContext: function() {
            return {
                view: "queue_telemetry",
                queueId: this.resolvedQueueId,
                allowRetry: true,
                allowAskAssistant: true
            };
        },
        dominantFailureDescriptor: function() {
            var models = Array.isArray(this.flatModels) ? this.flatModels : [];
            if (models.length === 0) {
                return null;
            }
            var buckets = Object.create(null);
            var order = [];
            for (var i = 0; i < models.length; i++) {
                var m = models[i];
                if (!m || (m.statusLabel !== "failed" && m.statusLabel !== "skipped")) {
                    continue;
                }
                var rawCode = typeof m.errorCode === "string" ? m.errorCode.trim().toUpperCase() : "";
                if (!rawCode || rawCode === "UNKNOWN") {
                    var inferred = extractStructuredError(m.rawError || m.errorSummary || "");
                    if (inferred && inferred.errorCode && inferred.errorCode !== "UNKNOWN") {
                        rawCode = inferred.errorCode;
                    }
                }
                if (!rawCode || rawCode === "UNKNOWN" || rawCode === "WORKER_INTERRUPTED") {
                    continue;
                }
                if (!buckets[rawCode]) {
                    buckets[rawCode] = {
                        code: rawCode,
                        count: 0,
                        sampleRow: m,
                        hasFix: Object.prototype.hasOwnProperty.call(FIXABLE_MODEL_ERROR_MAP, rawCode)
                    };
                    order.push(rawCode);
                }
                buckets[rawCode].count += 1;
            }
            if (order.length === 0) {
                return null;
            }

            var best = null;
            for (var b = 0; b < order.length; b++) {
                var entry = buckets[order[b]];
                if (!best) {
                    best = entry;
                    continue;
                }
                if (entry.hasFix && !best.hasFix) {
                    best = entry;
                } else if (entry.hasFix === best.hasFix && entry.count > best.count) {
                    best = entry;
                }
            }
            if (!best) {
                return null;
            }

            var sample = best.sampleRow || {};
            var diag = translateTelemetryError(best.code, sample.errorSummary || "", sample.remediationHint || "");
            var fixMeta = FIXABLE_MODEL_ERROR_MAP[best.code] || null;
            var fixSummary = fixMeta ? this.$t(fixMeta.fixSummaryKey) : "";
            var hintText = diag.hint || "";
            if (fixSummary && hintText) {
                hintText = this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.recovery.hint_with_fix", {
                    fix: fixSummary,
                    hint: hintText
                });
            } else if (fixSummary) {
                hintText = fixSummary;
            }

            var actions = [];
            if (this.resolvedQueueId && fixMeta) {
                actions.push({
                    id: "clone_with_fix",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.recovery.clone_with_fix"),
                    type: "primary",
                    icon: "el-icon-magic-stick",
                    primary: true,
                    fixPatch: cloneFixPatchSafe(fixMeta.fixPatch),
                    fixSummary: fixSummary
                });
            }
            if (this.resolvedQueueId) {
                actions.push({
                    id: "clone_tweak",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.clone.button"),
                    type: fixMeta ? "default" : "primary",
                    icon: "el-icon-document-copy",
                    primary: !fixMeta,
                    fixPatch: null
                });
            }
            actions.push({
                id: "ask_assistant",
                label: this.$t("utils.error_recovery.actions.ask_assistant"),
                type: "default",
                icon: "el-icon-chat-dot-round",
                primary: false,
                fixPatch: null
            });

            return {
                code: best.code,
                severity: "warning",
                title: this.$tc("views.dashboard.admin.components.QueueTelemetryDrawer.recovery.title", best.count, {
                    count: best.count,
                    code: best.code
                }),
                message: diag.summary || sample.errorSummary || sample.rawError || "",
                hint: hintText,
                rawDetail: sample.rawError && sample.rawError !== diag.summary ? sample.rawError : "",
                status: 0,
                actions: actions
            };
        },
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
            if (cv.method === "cv") {
                return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.cv.k_fold", { folds: folds });
            }
            return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.cv.repeated", { folds: folds, repeats: reps });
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
        effectiveServerQueue: function() {
            if (this.telemetry && this.telemetry.serverQueue && typeof this.telemetry.serverQueue === "object") {
                return this.telemetry.serverQueue;
            }
            if (this.serverQueue && typeof this.serverQueue === "object") {
                return this.serverQueue;
            }
            return null;
        },
        isWaitingInServerQueue: function() {
            var st = this.telemetry ? Number(this.telemetry.status) : -1;
            var sq = this.effectiveServerQueue;
            return Boolean(
                (st === 1 || st === 3 || st === 4 || st === 8) &&
                sq &&
                sq.isClaimed === false &&
                !(this.telemetry && this.telemetry.active)
            );
        },
        waitingBannerHeadline: function() {
            var sq = this.effectiveServerQueue;
            var pos = sq ? Math.max(1, Number(sq.queuePosition) || 1) : 1;
            if (pos <= 1) {
                return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.waiting.headline_next");
            }
            return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.waiting.headline_position", {
                position: pos
            });
        },
        waitingSlotsSummary: function() {
            var sq = this.effectiveServerQueue;
            var slots = sq ? Math.max(1, Number(sq.configuredSlots) || 1) : 1;
            var active = sq ? Math.max(0, Number(sq.activeLeases) || 0) : 0;
            return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.waiting.slots_busy", {
                active: active,
                slots: slots
            });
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
            if (this.isWaitingInServerQueue) {
                return base;
            }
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
                if (this.selectedResampleKey !== ALL_RESAMPLES_KEY && String(rs.resampleId) !== this.selectedResampleKey) {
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
        activeStatusFilterLabel: function() {
            return this.formatStatusLabel(this.statusFilter);
        },
        statusPills: function() {
            var pills = [
                {
                    key: "all",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.all"),
                    count: this.counts.totalPlanned,
                    cls: "is-all",
                    tooltip: ""
                },
                {
                    key: "running",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.running"),
                    count: this.counts.running,
                    cls: "is-running",
                    tooltip: ""
                },
                {
                    key: "succeeded",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.succeeded"),
                    count: this.counts.succeeded,
                    cls: "is-succeeded",
                    tooltip: ""
                },
                {
                    key: "failed",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.failed"),
                    count: this.counts.failed,
                    cls: "is-failed",
                    tooltip: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status_tooltips.failed")
                },
                {
                    key: "skipped",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.skipped"),
                    count: this.counts.skipped,
                    cls: "is-skipped",
                    tooltip: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status_tooltips.skipped")
                },
                {
                    key: "queued",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.queued"),
                    count: this.counts.queued,
                    cls: "is-queued",
                    tooltip: ""
                }
            ];
            if (this.counts.notRun > 0) {
                pills.push({
                    key: "not_run",
                    label: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.not_run"),
                    count: this.counts.notRun,
                    cls: "is-not_run",
                    tooltip: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status_tooltips.not_run")
                });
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
        triggerCloneTweak: function(fixPatch, fixSummary) {
            var qid = this.resolvedQueueId;
            if (!qid || this.isCloning) {
                return;
            }
            if (this.$listeners && this.$listeners["clone-tweak"]) {
                this.$emit("clone-tweak", {
                    queueID: qid,
                    fixPatch: fixPatch || null,
                    fixSummary: fixSummary || ""
                });
                return;
            }
            this.localCloning = true;
            var self = this;
            cloneAndTweakQueue({
                queueID: qid,
                router: this.$router,
                store: this.$store,
                message: this.$message,
                fixPatch: fixPatch || null,
                fixSummary: fixSummary || ""
            })
                .then(function() {
                    self.localCloning = false;
                })
                .catch(function() {
                    self.localCloning = false;
                });
        },
        handleTelemetryErrorAction: function(action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "retry") {
                action.handled = true;
                this.$emit("refresh");
            }
        },
        handleFailureRecoveryAction: function(action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "clone_with_fix") {
                action.handled = true;
                this.triggerCloneTweak(action.fixPatch || null, action.fixSummary || "");
            } else if (action.id === "clone_tweak") {
                action.handled = true;
                this.triggerCloneTweak(null, "");
            }
        },
        getRawRowKey: function(row) {
            return row.resampleId + "_" + (row.packageId || row.mpid || row.internalId);
        },
        toggleRaw: function(key) {
            this.$set(this.expandedRaw, key, !this.expandedRaw[key]);
        },
        formatMode: function(mode) {
            if (mode === "regression") {
                return this.$t("globals.common.regression");
            }
            if (mode === "survival") {
                return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.modes.survival_cox");
            }
            return this.$t("globals.common.classification");
        },
        formatBatchMethod: function(method) {
            return translateBatchMethod(method);
        },
        formatStage: function(stage) {
            return translateTelemetryStage(stage);
        },
        formatRowStage: function(row) {
            var token = row.stage || (row.statusLabel === "queued" ? "queued" : "");
            if (!token) {
                return "—";
            }
            return translateTelemetryStage(token) || token;
        },
        formatActiveRam: function(active) {
            var rss = this.formatMemoryMb(active.rssMb);
            if (active.memoryLimitMb && Number(active.memoryLimitMb) > 0) {
                return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.active.ram_with_limit", {
                    rss: rss,
                    limit: this.formatMemoryMb(active.memoryLimitMb)
                });
            }
            return this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.active.ram", { rss: rss });
        },
        getRowDiagnostic: function(row) {
            return translateTelemetryError(row.errorCode, row.errorSummary, row.remediationHint);
        },
        getRowDiagnosticSummary: function(row) {
            var diag = this.getRowDiagnostic(row);
            return diag.summary || row.rawError || this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.table.default_error");
        },
        getRowDiagnosticHint: function(row) {
            return this.getRowDiagnostic(row).hint;
        },
        shouldShowRawToggle: function(row) {
            if (!row.rawError) {
                return false;
            }
            var summary = this.getRowDiagnosticSummary(row);
            return row.rawError !== summary && row.rawError !== row.errorSummary;
        },
        formatStatusLabel: function(st) {
            var map = {
                all: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.all"),
                running: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.running"),
                succeeded: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.succeeded"),
                failed: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.failed"),
                skipped: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.skipped"),
                queued: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.queued"),
                not_run: this.$t("views.dashboard.admin.components.QueueTelemetryDrawer.status.not_run")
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
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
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
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
    color: #475569;
    padding: 6px 2px;
    min-width: 0;
    max-width: 100%;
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
    min-width: 0;
    max-width: 100%;
}
.qtd-chips,
.qtd-meta-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
}
.qtd-chip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    max-width: 100%;
    overflow-wrap: anywhere;
    box-sizing: border-box;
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
.qtd-help-compact /deep/ .pandora-help-trigger {
    width: 15px;
    height: 15px;
    margin-left: 2px;
    font-size: 11.5px;
}
.qtd-timing {
    font-size: 12px;
    color: #475569;
    margin-right: 4px;
    max-width: 100%;
}
.qtd-timing-inline {
    display: inline-flex;
    align-items: center;
    gap: 2px;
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
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
}
.qtd-active-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    line-height: 1.4;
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
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px;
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
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
    box-sizing: border-box;
}
.qtd-waiting-strip {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 9px 12px;
    background: linear-gradient(180deg, #fffdf5 0%, #fefce8 100%);
    border: 1px solid #fde68a;
    border-left: 3px solid #f59e0b;
    border-radius: 6px;
    font-size: 12px;
    color: #78350f;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
}
.qtd-waiting-icon {
    font-size: 14px;
    color: #d97706;
    margin-top: 2px;
    flex-shrink: 0;
}
.qtd-waiting-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.qtd-waiting-headline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    line-height: 1.35;
}
.qtd-waiting-slots {
    color: #92400e;
    font-weight: 500;
}
.qtd-waiting-sub {
    font-size: 11.5px;
    color: #92400e;
    line-height: 1.4;
    overflow-wrap: anywhere;
}
.qtd-progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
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
    min-width: 0;
    max-width: 100%;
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
    min-width: 0;
    max-width: 100%;
}
.qtd-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    cursor: pointer;
    line-height: 1.35;
}
.qtd-pill.is-selected {
    background: #0f172a;
    border-color: #0f172a;
    color: #ffffff;
}
.qtd-pill-info {
    font-size: 10.5px;
    opacity: 0.65;
}
.qtd-pill-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #64748b;
    flex-shrink: 0;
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
    width: 100%;
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}
.qtd-table-scroll {
    width: 100%;
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    max-height: 290px;
    overflow-y: auto;
    box-sizing: border-box;
}
.qtd-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}
.qtd-table th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: #f1f5f9;
    color: #334155;
    font-weight: 600;
    text-align: left;
    padding: 7px 10px;
    border-bottom: 1px solid #e2e8f0;
    white-space: nowrap;
}
.qtd-th-inner {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}
.qtd-th-inner.is-right {
    justify-content: flex-end;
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
    padding-right: 18px;
    min-width: 96px;
}
.qtd-table th.qtd-diag-col,
.qtd-table td.qtd-diag-cell {
    padding-left: 14px;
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
@media (max-width: 600px) {
    .qtd-root {
        padding: 10px;
        gap: 8px;
    }
    .qtd-active-strip {
        flex-wrap: wrap;
        padding: 7px 9px;
        font-size: 11.5px;
    }
    .qtd-timing {
        font-size: 11.5px;
        margin-right: 2px;
    }
    .qtd-pill {
        font-size: 10.5px;
        padding: 2px 6px;
    }
    .qtd-diag-cell {
        min-width: 180px;
        max-width: 260px;
    }
}
</style>
