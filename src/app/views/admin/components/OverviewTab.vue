<template>
    <div class="admin-overview" v-loading="loading">
        <!-- Primary KPI Grid -->
        <div class="kpi-grid">
            <div class="kpi-card is-clickable" @click="$emit('navigate-tab', 'users')">
                <div class="kpi-card__top">
                    <span class="kpi-card__label">{{ $t("views.admin.overview.kpi_users") }}</span>
                    <span class="kpi-card__icon is-indigo"><i class="el-icon-user-solid" aria-hidden="true"></i></span>
                </div>
                <div class="kpi-card__value">{{ users.total || 0 }}</div>
                <div class="kpi-card__meta">
                    <span class="meta-pill is-indigo">{{ $tc("views.admin.overview.admins_count", users.global_admins || 0, { count: users.global_admins || 0 }) }}</span>
                    <span class="meta-pill is-emerald">{{ $tc("views.admin.overview.active_sessions_count", users.active_sessions || 0, { count: users.active_sessions || 0 }) }}</span>
                    <span v-if="users.suspended > 0" class="meta-pill is-rose">{{ $t("views.admin.overview.suspended_count", { count: users.suspended }) }}</span>
                </div>
            </div>

            <div class="kpi-card is-clickable" @click="$emit('navigate-tab', 'queues')">
                <div class="kpi-card__top">
                    <span class="kpi-card__label">{{ $t("views.admin.overview.kpi_tasks") }}</span>
                    <span class="kpi-card__icon is-blue"><i class="el-icon-cpu" aria-hidden="true"></i></span>
                </div>
                <div class="kpi-card__value">{{ compute.total_queues || 0 }}</div>
                <div class="kpi-card__meta">
                    <span v-if="compute.active_queues > 0" class="meta-pill is-blue">{{ $t("views.admin.overview.active_count", { count: compute.active_queues }) }}</span>
                    <span class="meta-pill is-emerald">{{ $t("views.admin.overview.done_count", { count: compute.completed_queues || 0 }) }}</span>
                    <span class="meta-pill is-slate">{{ $t("views.admin.overview.models_ratio", { succeeded: compute.succeeded_models || 0, total: compute.total_models || 0 }) }}</span>
                </div>
            </div>

            <div class="kpi-card is-clickable" @click="$emit('navigate-tab', 'storage')">
                <div class="kpi-card__top">
                    <span class="kpi-card__label">{{ $t("views.admin.overview.kpi_storage") }}</span>
                    <span class="kpi-card__icon is-amber"><i class="el-icon-coin" aria-hidden="true"></i></span>
                </div>
                <div class="kpi-card__value">{{ formatBytes(storage.total_bytes || 0) }}</div>
                <div class="kpi-card__meta">
                    <span class="meta-pill is-slate">{{ $tc("views.admin.overview.csvs_summary", storage.uploaded_files || 0, { count: storage.uploaded_files || 0, size: formatBytes(storage.uploaded_bytes || 0) }) }}</span>
                    <span class="meta-pill is-slate">{{ $tc("views.admin.overview.artifacts_count", storage.artifact_files || 0, { count: storage.artifact_files || 0 }) }}</span>
                </div>
                <help-tooltip v-if="diskUsedPercent !== null" :content="diskTooltip" :inline="false" placement="top">
                    <div class="kpi-disk-bar">
                        <div class="kpi-disk-bar__fill" :style="{ width: diskUsedPercent + '%' }"></div>
                    </div>
                </help-tooltip>
            </div>

            <div class="kpi-card is-clickable" @click="$emit('navigate-tab', 'catalog')">
                <div class="kpi-card__top">
                    <span class="kpi-card__label">{{ $t("views.admin.overview.kpi_catalog") }}</span>
                    <span class="kpi-card__icon is-emerald"><i class="el-icon-collection" aria-hidden="true"></i></span>
                </div>
                <div class="kpi-card__value">{{ catalog.installed_packages || 0 }} <small>/ {{ catalog.total_packages || 0 }}</small></div>
                <div class="kpi-card__meta">
                    <span class="meta-pill is-slate">{{ $t("views.admin.overview.cls_count", { count: catalog.classification_packages || 0 }) }}</span>
                    <span class="meta-pill is-slate">{{ $t("views.admin.overview.reg_count", { count: catalog.regression_packages || 0 }) }}</span>
                    <span class="meta-pill is-slate">{{ $t("views.admin.overview.surv_count", { count: catalog.survival_packages || 0 }) }}</span>
                    <span class="meta-pill is-indigo">{{ $tc("views.admin.overview.public_dbs_count", catalog.public_datasets || 0, { count: catalog.public_datasets || 0 }) }}</span>
                </div>
            </div>
        </div>

        <!-- Live Dynamic R Plumber Pool Strip -->
        <div class="panel-card worker-strip-card">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-connection" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.overview.worker_pool_title") }}</span>
                    <help-tooltip
                        :content="$t('views.admin.overview.worker_pool_tooltip')"
                        :aria-label="$t('views.admin.overview.worker_pool_title')"
                        placement="top"
                    />
                    <span class="worker-summary-pill" :class="workersOnlineAll ? 'is-ok' : 'is-warn'">
                        {{ $t("views.admin.overview.worker_online_ratio", { online: workers.online_count || 0, total: workersTotalCount }) }}
                    </span>
                </div>
                <el-button size="mini" plain icon="el-icon-setting" @click="$emit('navigate-tab', 'system')">
                    {{ $t("views.admin.overview.system_diagnostics") }}
                </el-button>
            </div>
            <div class="worker-grid">
                <div
                    v-for="node in workerNodes"
                    :key="node.name"
                    class="worker-chip"
                    :class="node.online ? 'is-online' : 'is-offline'"
                >
                    <span class="worker-chip__dot" aria-hidden="true"></span>
                    <div class="worker-chip__body">
                        <div class="worker-chip__name">
                            <help-tooltip v-if="node.max_cores" :content="workerChipTooltip(node)" placement="top">
                                <span>{{ node.name }}</span>
                            </help-tooltip>
                            <span v-else>{{ node.name }}</span>
                        </div>
                        <div class="worker-chip__sub">
                            <span>:{{ node.port }} &middot; {{ node.service }}</span>
                            <span v-if="node.tier && node.tier !== node.service" class="worker-chip__tier">
                                &middot;
                                <help-tooltip :content="workerTierTooltip(node)" :wrap-focusable="true" placement="top">
                                    <span class="worker-chip__tier-label">{{ node.tier }}</span>
                                </help-tooltip>
                            </span>
                            <help-tooltip
                                v-else-if="node.service"
                                :content="workerTierTooltip(node)"
                                :aria-label="node.tier || node.service"
                                placement="top"
                            />
                            <span v-if="node.online && node.latency_ms !== null">&middot; {{ $t("views.admin.overview.worker_latency", { ms: node.latency_ms }) }}</span>
                            <span v-else-if="!node.online">&middot; {{ $t("views.admin.overview.worker_unreachable") }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Two-Column Insights: Per-User Footprint & Recent Queues + Audit -->
        <div class="overview-split">
            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-pie-chart" aria-hidden="true"></i>
                        <span>{{ $t("views.admin.overview.footprint_title") }}</span>
                    </div>
                    <el-button size="mini" type="text" @click="$emit('navigate-tab', 'users')">{{ $t("views.admin.overview.manage_users") }}</el-button>
                </div>
                <div v-if="perUserStorage.length === 0" class="empty-state-mini">{{ $t("views.admin.overview.no_users") }}</div>
                <div v-else class="user-footprint-list">
                    <div v-for="u in perUserStorage" :key="u.uid" class="footprint-row">
                        <div class="footprint-row__info">
                            <span class="footprint-row__name">@{{ u.username }}</span>
                            <span class="role-badge" :class="'is-' + roleMeta(u.account_type).tone">{{ roleMeta(u.account_type).label }}</span>
                            <span class="footprint-row__stats">{{ $tc("views.admin.overview.tasks_count", u.queues_count || 0, { count: u.queues_count || 0 }) }} &middot; {{ $tc("views.admin.overview.files_count", u.files_count || 0, { count: u.files_count || 0 }) }}</span>
                            <strong class="footprint-row__bytes">{{ formatBytes(u.storage_bytes) }}</strong>
                        </div>
                        <div class="footprint-bar">
                            <div class="footprint-bar__fill" :style="{ width: userStoragePct(u.storage_bytes) + '%' }"></div>
                        </div>
                    </div>
                </div>

                <div class="panel-divider"></div>
                <div class="panel-card__subheader">
                    <span>{{ $t("views.admin.overview.recent_tasks_title") }}</span>
                    <el-button size="mini" type="text" @click="$emit('navigate-tab', 'queues')">{{ $t("views.admin.overview.all_tasks") }}</el-button>
                </div>
                <div v-if="recentQueues.length === 0" class="empty-state-mini">{{ $t("views.admin.overview.no_tasks") }}</div>
                <div v-else class="recent-list">
                    <div v-for="q in recentQueues" :key="q.queueID" class="recent-item">
                        <div class="recent-item__main">
                            <span class="recent-item__id">#{{ q.queueID }}</span>
                            <span class="recent-item__title">{{ q.queueName }}</span>
                            <span class="recent-item__owner">@{{ q.username }}</span>
                        </div>
                        <div class="recent-item__right">
                            <span class="status-pill" :class="'is-' + queueStatusMeta(q.status).tone">{{ queueStatusMeta(q.status).label }}</span>
                            <el-button size="mini" plain @click="$emit('inspect-queue', q.queueID)">{{ $t("views.admin.common.inspect") }}</el-button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-document-checked" aria-hidden="true"></i>
                        <span>{{ $t("views.admin.overview.audit_title") }}</span>
                    </div>
                    <el-button size="mini" type="text" @click="$emit('navigate-tab', 'system')">{{ $t("views.admin.overview.full_audit_log") }}</el-button>
                </div>
                <div v-if="recentAudit.length === 0" class="empty-state-mini">
                    {{ $t("views.admin.overview.no_audit") }}
                </div>
                <div v-else class="audit-feed">
                    <div v-for="ev in recentAudit" :key="ev.id || ev.ts_iso" class="audit-feed__item">
                        <div class="audit-feed__top">
                            <span class="audit-feed__action-wrap">
                                <span class="audit-feed__action">{{ auditActionInfo(ev.action).label }}</span>
                                <help-tooltip
                                    v-if="auditActionInfo(ev.action).description"
                                    :content="auditActionInfo(ev.action).description"
                                    :aria-label="auditActionInfo(ev.action).label"
                                    placement="top"
                                />
                            </span>
                            <span class="audit-feed__time">{{ ev.ts }}</span>
                        </div>
                        <div class="audit-feed__summary">{{ ev.summary }}</div>
                        <div class="audit-feed__actor">
                            {{ $t("views.admin.overview.audit_actor") }} <strong>@{{ ev.actor_username }}</strong> &middot; {{ $t("views.admin.overview.audit_target") }} {{ ev.target }}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { translateAdminAction } from "@/utils/i18n";
import { formatBytes, formatDuration, roleMeta, queueStatusMeta } from "../adminUtils";

export default {
    name: "AdminOverviewTab",
    props: {
        overview: {
            type: Object,
            default: function () {
                return {};
            },
        },
        loading: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        users: function () {
            return (this.overview && this.overview.users) || {};
        },
        compute: function () {
            return (this.overview && this.overview.compute) || {};
        },
        storage: function () {
            return (this.overview && this.overview.storage) || {};
        },
        catalog: function () {
            return (this.overview && this.overview.catalog) || {};
        },
        workers: function () {
            return (this.overview && this.overview.workers) || {};
        },
        workerNodes: function () {
            return Array.isArray(this.workers.nodes) ? this.workers.nodes : [];
        },
        workersTotalCount: function () {
            if (this.workers.total_count !== undefined && this.workers.total_count !== null) {
                return Number(this.workers.total_count) || 0;
            }
            return this.workerNodes.length;
        },
        workersOnlineAll: function () {
            var total = this.workersTotalCount;
            return total > 0 && Number(this.workers.online_count) === total;
        },
        perUserStorage: function () {
            return Array.isArray(this.storage.per_user) ? this.storage.per_user : [];
        },
        recentQueues: function () {
            return Array.isArray(this.overview && this.overview.recent_queues) ? this.overview.recent_queues : [];
        },
        recentAudit: function () {
            return Array.isArray(this.overview && this.overview.recent_audit) ? this.overview.recent_audit : [];
        },
        diskUsedPercent: function () {
            var free = Number(this.storage.disk_free_bytes);
            var total = Number(this.storage.disk_total_bytes);
            if (!isFinite(free) || !isFinite(total) || total <= 0) {
                return null;
            }
            return Math.min(100, Math.max(1, Math.round(((total - free) / total) * 100)));
        },
        diskTooltip: function () {
            var free = Number(this.storage.disk_free_bytes);
            var total = Number(this.storage.disk_total_bytes);
            if (!isFinite(free) || !isFinite(total) || total <= 0) {
                return "";
            }
            return this.$t("views.admin.overview.disk_tooltip", {
                free: formatBytes(free),
                total: formatBytes(total),
            });
        },
    },
    methods: {
        formatBytes: formatBytes,
        formatDuration: formatDuration,
        roleMeta: roleMeta,
        queueStatusMeta: queueStatusMeta,
        auditActionInfo: function (action) {
            return translateAdminAction(action);
        },
        workerChipTooltip: function (node) {
            if (!node) {
                return "";
            }
            return node.max_cores
                ? this.$t("views.admin.overview.worker_chip_tooltip_cores", { name: node.name, cores: node.max_cores })
                : node.name;
        },
        workerTierTooltip: function (node) {
            if (!node) {
                return "";
            }
            var rawTier = node.tier || node.service || "";
            var svc = String(node.service || rawTier).toLowerCase();
            if (svc.indexOf("analysis") !== -1) {
                return this.$t("views.admin.overview.worker_tier_analysis_tooltip", { tier: rawTier });
            }
            if (svc.indexOf("plot") !== -1) {
                return this.$t("views.admin.overview.worker_tier_plots_tooltip", { tier: rawTier });
            }
            return this.$t("views.admin.overview.worker_tier_generic_tooltip", { tier: rawTier });
        },
        userStoragePct: function (bytes) {
            var total = Number(this.storage.total_bytes) || 0;
            var val = Number(bytes) || 0;
            if (total <= 0 || val <= 0) {
                return 3;
            }
            return Math.min(100, Math.max(4, Math.round((val / total) * 100)));
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
}

.kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;

    &.is-clickable {
        cursor: pointer;

        &:hover {
            border-color: #93c5fd;
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.08);
            transform: translateY(-1px);
        }
    }

    &__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    &__label {
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
    }

    &__icon {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;

        &.is-indigo {
            background: #eef2ff;
            color: #4f46e5;
        }
        &.is-blue {
            background: #eff6ff;
            color: #2563eb;
        }
        &.is-amber {
            background: #fffbeb;
            color: #d97706;
        }
        &.is-emerald {
            background: #ecfdf5;
            color: #059669;
        }
    }

    &__value {
        margin-top: 8px;
        font-size: 24px;
        font-weight: 800;
        color: #0f172a;
        line-height: 1.15;

        small {
            font-size: 14px;
            font-weight: 600;
            color: #64748b;
        }
    }

    &__meta {
        margin-top: 10px;
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
    }
}

.kpi-disk-bar {
    margin-top: 8px;
    height: 5px;
    border-radius: 999px;
    background: #f1f5f9;
    overflow: hidden;

    &__fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #3b82f6 0%, #0ea5e9 100%);
    }
}

.meta-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;

    &.is-indigo {
        background: #eef2ff;
        color: #4338ca;
    }
    &.is-blue {
        background: #dbeafe;
        color: #1d4ed8;
    }
    &.is-emerald {
        background: #d1fae5;
        color: #047857;
    }
    &.is-rose {
        background: #ffe4e6;
        color: #be123c;
    }
    &.is-slate {
        background: #f1f5f9;
        color: #475569;
    }
}

.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 14px;

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 12px;
        flex-wrap: wrap;
    }

    &__title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }

    &__subheader {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12.5px;
        font-weight: 700;
        color: #334155;
        margin-bottom: 8px;
    }
}

.panel-divider {
    height: 1px;
    background: #f1f5f9;
    margin: 14px 0 10px;
}

.worker-summary-pill {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;

    &.is-ok {
        background: #dcfce7;
        color: #15803d;
    }
    &.is-warn {
        background: #fef3c7;
        color: #b45309;
    }
}

.worker-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
    gap: 8px;
}

.worker-chip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    min-width: 0;

    &__dot {
        flex: 0 0 8px;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #94a3b8;
    }

    &.is-online {
        border-color: #bbf7d0;
        background: #f0fdf4;
        .worker-chip__dot {
            background: #16a34a;
            box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.16);
        }
    }

    &.is-offline {
        border-color: #fecdd3;
        background: #fff1f2;
        .worker-chip__dot {
            background: #e11d48;
        }
    }

    &__body {
        min-width: 0;
    }

    &__name {
        font-size: 12px;
        font-weight: 700;
        color: #0f172a;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__sub {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 2px;
        font-size: 11px;
        color: #64748b;
    }

    &__tier-label {
        border-bottom: 1px dotted #94a3b8;
        cursor: help;
    }
}

.overview-split {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 14px;
}

.user-footprint-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.footprint-row {
    &__info {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12.5px;
        margin-bottom: 4px;
    }

    &__name {
        font-weight: 700;
        color: #0f172a;
    }

    &__stats {
        color: #64748b;
        font-size: 11.5px;
    }

    &__bytes {
        margin-left: auto;
        color: #0f172a;
        font-size: 12px;
    }
}

.footprint-bar {
    height: 6px;
    border-radius: 999px;
    background: #f1f5f9;
    overflow: hidden;

    &__fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #4f46e5 0%, #0ea5e9 100%);
    }
}

.role-badge {
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;

    &.is-admin {
        background: #eef2ff;
        color: #4338ca;
    }
    &.is-org-admin {
        background: #e0f2fe;
        color: #0369a1;
    }
    &.is-org-user,
    &.is-user {
        background: #f1f5f9;
        color: #475569;
    }
}

.recent-list {
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.recent-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    flex-wrap: wrap;

    &__main {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        flex-wrap: wrap;
    }

    &__id {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11.5px;
        font-weight: 700;
        color: #2563eb;
    }

    &__title {
        font-size: 12.5px;
        font-weight: 600;
        color: #0f172a;
    }

    &__owner {
        font-size: 11.5px;
        color: #64748b;
    }

    &__right {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }
}

.status-pill {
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

.audit-feed {
    display: flex;
    flex-direction: column;
    gap: 9px;

    &__item {
        padding: 9px 11px;
        border-radius: 8px;
        border: 1px solid #f1f5f9;
        background: #f8fafc;
    }

    &__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 3px;
    }

    &__action-wrap {
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    &__action {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        color: #4338ca;
        background: #eef2ff;
        padding: 1px 6px;
        border-radius: 4px;
    }

    &__time {
        font-size: 11px;
        color: #64748b;
    }

    &__summary {
        font-size: 12.5px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.4;
    }

    &__actor {
        margin-top: 3px;
        font-size: 11.5px;
        color: #64748b;
    }
}

.empty-state-mini {
    padding: 16px 10px;
    text-align: center;
    font-size: 12.5px;
    color: #64748b;
}

@media (max-width: 1199px) {
    .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .worker-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .overview-split {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 767px) {
    .kpi-grid {
        grid-template-columns: 1fr;
    }
    .worker-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
