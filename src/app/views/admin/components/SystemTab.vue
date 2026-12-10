<template>
    <div class="admin-system-tab">
        <!-- Host, Database, Workers & Git Telemetry -->
        <div class="sys-grid" v-loading="healthLoading">
            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-monitor" aria-hidden="true"></i>
                        <span>{{ $t("views.admin.system.telemetry_title") }}</span>
                    </div>
                    <el-button size="mini" icon="el-icon-refresh" @click="fetchHealth">{{ $t("views.admin.system.probe_btn") }}</el-button>
                </div>
                <div class="kv-list">
                    <div class="kv-row">
                        <span class="kv-label-with-help">
                            <span>{{ $t("views.admin.system.load_average_label") }}</span>
                            <help-tooltip
                                :content="$t('views.admin.system.load_average_tooltip')"
                                :aria-label="$t('views.admin.system.load_average_label')"
                                placement="top"
                            />
                        </span>
                        <strong>{{ loadSummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>{{ $t("views.admin.system.memory_label") }}</span>
                        <strong>{{ memorySummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>{{ $t("views.admin.system.storage_label") }}</span>
                        <strong>{{ diskSummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>{{ $t("views.admin.system.mysql_label") }}</span>
                        <strong>{{ $t("views.admin.system.mysql_value", { version: host.mysql_version || "—", latency: host.mysql_latency_ms || 0 }) }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>{{ $t("views.admin.system.php_label") }}</span>
                        <strong>{{ $t("views.admin.system.php_value", { version: host.php_version || "—", timezone: host.timezone || "UTC" }) }}</strong>
                    </div>
                    <div class="kv-row">
                        <span class="kv-label-with-help">
                            <span>{{ $t("views.admin.system.cron_label") }}</span>
                            <help-tooltip
                                :content="$t('views.admin.system.cron_tooltip')"
                                :aria-label="$t('views.admin.system.cron_label')"
                                placement="top"
                            />
                        </span>
                        <strong>
                            {{ cron.log_exists ? formatBytes(cron.log_size_bytes) : $t("views.admin.system.cron_idle") }}
                            &middot; {{ $tc("views.admin.system.cron_flags_count", (cron.active_stop_flags || []).length, { count: (cron.active_stop_flags || []).length }) }}
                        </strong>
                    </div>
                </div>
            </div>

            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-set-up" aria-hidden="true"></i>
                        <span>{{ $t("views.admin.system.repos_ops_title") }}</span>
                    </div>
                </div>
                <div class="git-box">
                    <div v-for="repoName in repoKeys" :key="repoName" class="git-repo-row">
                        <div>
                            <strong>{{ repoDisplayName(repoName) }}</strong>
                            <span v-if="git[repoName] && git[repoName].available" class="git-sha">
                                {{ git[repoName].branch }} @ {{ git[repoName].commit }}
                            </span>
                        </div>
                        <div>
                            <help-tooltip
                                v-if="git[repoName] && git[repoName].is_dirty"
                                :content="$t('views.admin.system.uncommitted_tooltip')"
                                :wrap-focusable="true"
                                placement="top"
                            >
                                <el-tag size="mini" type="warning">
                                    {{ $tc("views.admin.system.uncommitted_count", git[repoName].modified_files || 0, { count: git[repoName].modified_files || 0 }) }}
                                </el-tag>
                            </help-tooltip>
                            <el-tag v-else size="mini" type="success">{{ $t("views.admin.system.clean_tree") }}</el-tag>
                        </div>
                    </div>
                </div>

                <div class="ops-buttons">
                    <el-button size="small" plain icon="fa fa-terminal" @click="openLiveTerminal">
                        {{ $t("views.admin.system.open_terminal_btn") }}
                    </el-button>
                    <el-button size="small" plain icon="el-icon-download" :loading="exportingLogs" @click="exportSystemLogs">
                        {{ $t("views.admin.system.export_logs_btn") }}
                    </el-button>
                    <help-tooltip :content="$t('views.admin.system.check_updates_tooltip')" placement="top">
                        <el-button size="small" plain icon="el-icon-refresh" :loading="checkingRemote" @click="checkRemoteUpdates">
                            {{ $t("views.admin.system.check_updates_btn") }}
                        </el-button>
                    </help-tooltip>
                    <help-tooltip
                        :content="hasDirtyRepos ? $t('views.admin.system.run_update_dirty_tooltip') : $t('views.admin.system.run_update_tooltip')"
                        :wrap-focusable="true"
                        placement="top"
                    >
                        <el-button size="small" type="primary" icon="el-icon-upload" :disabled="hasDirtyRepos" @click="triggerGuardedUpdate">
                            {{ $t("views.admin.system.run_update_btn") }}
                        </el-button>
                    </help-tooltip>
                </div>
                <p v-if="hasDirtyRepos" class="dirty-guard-hint">
                    <i class="el-icon-lock" aria-hidden="true"></i>
                    {{ $t("views.admin.system.dirty_guard_prefix") }} <code>git checkout .</code> {{ $t("views.admin.system.dirty_guard_suffix") }}
                </p>
            </div>
        </div>

        <!-- Persistent Admin Audit Trail -->
        <div class="panel-card" v-loading="auditLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-document-checked" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.system.audit_title", { count: auditTotal }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="auditFilters.search"
                        size="small"
                        clearable
                        :placeholder="$t('views.admin.system.audit_search_placeholder')"
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleAuditFilter"
                        @clear="handleAuditFilter"
                    ></el-input>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchAuditLogs">{{ $t("globals.common.refresh") }}</el-button>
                    <el-button size="small" plain icon="el-icon-download" :disabled="auditItems.length === 0" @click="exportAuditCsv">
                        {{ $t("globals.buttons.export_csv") }}
                    </el-button>
                </div>
            </div>

            <div v-if="auditItems.length === 0" class="empty-state-mini">
                {{ $t("views.admin.system.audit_empty") }}
            </div>
            <div v-else class="responsive-table-wrap">
                <el-table :data="auditItems" size="small" stripe style="width: 100%">
                    <el-table-column prop="ts" :label="$t('views.admin.system.col_timestamp')" width="160"></el-table-column>
                    <el-table-column :label="$t('views.admin.system.col_administrator')" width="145">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.actor_username }}</strong>
                            <div class="sub-muted">{{ $t("views.admin.common.uid_tag", { uid: scope.row.actor_uid }) }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.system.col_action')" width="195">
                        <template slot-scope="scope">
                            <span class="action-code-wrap">
                                <span class="action-code">{{ auditActionInfo(scope.row.action).label }}</span>
                                <help-tooltip
                                    v-if="auditActionInfo(scope.row.action).description"
                                    :content="auditActionInfo(scope.row.action).description"
                                    :aria-label="auditActionInfo(scope.row.action).label"
                                    placement="top"
                                />
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column prop="target" :label="$t('views.admin.system.col_target')" width="165"></el-table-column>
                    <el-table-column prop="summary" :label="$t('globals.common.summary')" min-width="260"></el-table-column>
                    <el-table-column prop="ip" :label="$t('views.admin.system.col_source_ip')" width="130"></el-table-column>
                </el-table>
            </div>

            <div v-if="auditTotal > auditFilters.limit" class="pagination-bar">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :current-page.sync="auditFilters.page"
                    :page-size="auditFilters.limit"
                    :total="auditTotal"
                    @current-change="fetchAuditLogs"
                ></el-pagination>
            </div>
        </div>
    </div>
</template>

<script>
import {
    adminFetchSystemHealth,
    adminFetchAuditLogs,
    checkUpdates,
    systemUpdate,
    generateSystemLogFileDownloadLink,
} from "@/api/backend";
import { translateAdminAction } from "@/utils/i18n";
import { downloadItemsTemplate } from "@/utils/templates.js";
import { downloadTextBlob } from "@/utils/plotMedia";
import { formatBytes } from "../adminUtils";

export default {
    name: "AdminSystemTab",
    data: function () {
        return {
            repoKeys: ["Frontend", "Backend"],
            healthLoading: false,
            exportingLogs: false,
            checkingRemote: false,
            health: {},
            auditLoading: false,
            auditItems: [],
            auditTotal: 0,
            auditFilters: {
                search: "",
                page: 1,
                limit: 30,
            },
        };
    },
    computed: {
        host: function () {
            return (this.health && this.health.host) || {};
        },
        cron: function () {
            return (this.health && this.health.cron) || {};
        },
        git: function () {
            return (this.health && this.health.git) || {};
        },
        hasDirtyRepos: function () {
            var feDirty = Boolean(this.git.Frontend && this.git.Frontend.is_dirty);
            var beDirty = Boolean(this.git.Backend && this.git.Backend.is_dirty);
            return feDirty || beDirty;
        },
        loadSummary: function () {
            var l = this.host.load || {};
            if (l.cpu_load_1m === null || typeof l.cpu_load_1m === "undefined") {
                return "—";
            }
            return l.cpu_load_1m + " / " + l.cpu_load_5m + " / " + l.cpu_load_15m;
        },
        memorySummary: function () {
            if (!this.host.mem_total_bytes) {
                return "—";
            }
            return formatBytes(this.host.mem_available_bytes || 0) + " / " + formatBytes(this.host.mem_total_bytes);
        },
        diskSummary: function () {
            if (!this.host.disk_total_bytes) {
                return "—";
            }
            return formatBytes(this.host.disk_free_bytes || 0) + " / " + formatBytes(this.host.disk_total_bytes);
        },
    },
    mounted: function () {
        this.refreshAll();
    },
    methods: {
        formatBytes: formatBytes,
        auditActionInfo: function (action) {
            return translateAdminAction(action);
        },
        repoDisplayName: function (repoName) {
            if (repoName === "Frontend") {
                return this.$t("views.admin.system.repo_frontend");
            }
            if (repoName === "Backend") {
                return this.$t("views.admin.system.repo_backend");
            }
            return repoName;
        },
        refreshAll: function () {
            this.fetchHealth();
            this.fetchAuditLogs();
        },
        fetchHealth: function () {
            this.healthLoading = true;
            adminFetchSystemHealth()
                .then((res) => {
                    this.healthLoading = false;
                    this.health = (res && res.data && res.data.data) || {};
                })
                .catch(() => {
                    this.healthLoading = false;
                });
        },
        handleAuditFilter: function () {
            this.auditFilters.page = 1;
            this.fetchAuditLogs();
        },
        fetchAuditLogs: function () {
            this.auditLoading = true;
            adminFetchAuditLogs(this.auditFilters)
                .then((res) => {
                    this.auditLoading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.auditItems = Array.isArray(d.items) ? d.items : [];
                        this.auditTotal = Number(d.total) || 0;
                    }
                })
                .catch(() => {
                    this.auditLoading = false;
                });
        },
        openLiveTerminal: function () {
            this.$store.commit("SET_TERMINAL_OPEN", true);
        },
        exportSystemLogs: function () {
            var self = this;
            self.exportingLogs = true;
            generateSystemLogFileDownloadLink({})
                .then(function (res) {
                    self.exportingLogs = false;
                    if (res && res.data && res.data.success && Array.isArray(res.data.message) && res.data.message.length > 0) {
                        self.$alert(downloadItemsTemplate(res.data.message), self.$t("views.admin.system.toasts.log_archives_title"), {
                            dangerouslyUseHTMLString: true,
                        });
                    } else {
                        self.$message.warning(self.$t("views.admin.system.toasts.log_archives_empty"));
                    }
                })
                .catch(function () {
                    self.exportingLogs = false;
                    self.$message.error(self.$t("views.admin.system.toasts.log_archives_error"));
                });
        },
        checkRemoteUpdates: function () {
            var self = this;
            self.checkingRemote = true;
            checkUpdates({ silentError: true })
                .then(function (res) {
                    self.checkingRemote = false;
                    var u = res && res.data && res.data.updates ? res.data.updates : null;
                    if (u) {
                        var fe = u.Frontend ? u.Frontend.message : self.$t("globals.common.unknown");
                        var be = u.Backend ? u.Backend.message : self.$t("globals.common.unknown");
                        self.$message.info(self.$t("views.admin.system.toasts.remote_updates_summary", { frontend: fe, backend: be }));
                    } else {
                        self.$message.info(self.$t("views.admin.system.toasts.remote_updates_unavailable"));
                    }
                })
                .catch(function () {
                    self.checkingRemote = false;
                    self.$message.info(self.$t("views.admin.system.toasts.remote_updates_unreachable"));
                });
        },
        triggerGuardedUpdate: function () {
            var self = this;
            self.$confirm(
                self.$t("views.admin.system.toasts.update_confirm"),
                self.$t("views.admin.system.toasts.update_confirm_title"),
                {
                    confirmButtonText: self.$t("views.admin.system.toasts.update_now_btn"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    self.$store.dispatch("setSystemUpdate", true);
                    systemUpdate()
                        .then(function (res) {
                            self.$store.dispatch("setSystemUpdate", false);
                            var ok = Boolean(res && res.data && res.data.success);
                            self.$message({
                                type: ok ? "success" : "error",
                                message:
                                    (res && res.data && res.data.message) ||
                                    self.$t(ok ? "views.admin.system.toasts.update_complete" : "views.admin.system.toasts.update_failed"),
                            });
                            self.refreshAll();
                        })
                        .catch(function (err) {
                            self.$store.dispatch("setSystemUpdate", false);
                            var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.system.toasts.system_update_failed");
                            self.$message.error(msg);
                        });
                })
                .catch(function () {});
        },
        exportAuditCsv: function () {
            var lines = ["timestamp,actor_uid,actor_username,action,target,summary,ip"];
            for (var i = 0; i < this.auditItems.length; i++) {
                var r = this.auditItems[i];
                var cols = [r.ts, r.actor_uid, r.actor_username, r.action, r.target, r.summary, r.ip].map(function (val) {
                    var s = String(val === null || typeof val === "undefined" ? "" : val).replace(/"/g, '""');
                    return '"' + s + '"';
                });
                lines.push(cols.join(","));
            }
            downloadTextBlob(lines.join("\n"), "pandora_admin_audit.csv", "text/csv;charset=utf-8");
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sys-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 14px;
}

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

.kv-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.kv-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 10px;
    border-radius: 7px;
    background: #f8fafc;
    font-size: 12.5px;
    color: #475569;

    strong {
        color: #0f172a;
        text-align: right;
    }
}

.git-box {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 12px;
}

.git-repo-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 12.5px;
}

.git-sha {
    margin-left: 8px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    color: #2563eb;
}

.ops-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    .el-button + .el-button {
        margin-left: 0;
    }
}

.dirty-guard-hint {
    margin: 10px 0 0;
    font-size: 11.5px;
    color: #b45309;
    background: #fffbeb;
    border: 1px solid #fde68a;
    padding: 6px 10px;
    border-radius: 7px;
}

.filter-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.toolbar-search {
    width: 260px;
}

.responsive-table-wrap {
    width: 100%;
    overflow-x: auto;
}

.kv-label-with-help,
.action-code-wrap {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.action-code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    color: #4338ca;
    background: #eef2ff;
    padding: 2px 6px;
    border-radius: 4px;
}

.sub-muted {
    font-size: 11px;
    color: #64748b;
}

.pagination-bar {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

.empty-state-mini {
    padding: 24px;
    text-align: center;
    font-size: 12.5px;
    color: #64748b;
}

@media (max-width: 1023px) {
    .sys-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 767px) {
    .toolbar-search {
        width: 100%;
    }
}
</style>
