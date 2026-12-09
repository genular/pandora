<template>
    <div class="admin-system-tab">
        <!-- Host, Database, Workers & Git Telemetry -->
        <div class="sys-grid" v-loading="healthLoading">
            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-monitor" aria-hidden="true"></i>
                        <span>Host &amp; Runtime Telemetry</span>
                    </div>
                    <el-button size="mini" icon="el-icon-refresh" @click="fetchHealth">Probe</el-button>
                </div>
                <div class="kv-list">
                    <div class="kv-row">
                        <span>Load Average (1m / 5m / 15m)</span>
                        <strong>{{ loadSummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>System Memory (Available / Total)</span>
                        <strong>{{ memorySummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>Storage Volume (Free / Total)</span>
                        <strong>{{ diskSummary }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>MySQL Engine &amp; Ping</span>
                        <strong>v{{ host.mysql_version || "—" }} &middot; {{ host.mysql_latency_ms || 0 }} ms</strong>
                    </div>
                    <div class="kv-row">
                        <span>PHP Runtime &amp; Timezone</span>
                        <strong>PHP {{ host.php_version || "—" }} &middot; {{ host.timezone || "UTC" }}</strong>
                    </div>
                    <div class="kv-row">
                        <span>SIMON Cron Log &amp; Stop Flags</span>
                        <strong>
                            {{ cron.log_exists ? formatBytes(cron.log_size_bytes) : "Idle" }}
                            &middot; {{ (cron.active_stop_flags || []).length }} flag(s)
                        </strong>
                    </div>
                </div>
            </div>

            <div class="panel-card">
                <div class="panel-card__header">
                    <div class="panel-card__title">
                        <i class="el-icon-set-up" aria-hidden="true"></i>
                        <span>Repositories &amp; Privileged System Operations</span>
                    </div>
                </div>
                <div class="git-box">
                    <div v-for="repoName in ['Frontend', 'Backend']" :key="repoName" class="git-repo-row">
                        <div>
                            <strong>{{ repoName }}</strong>
                            <span v-if="git[repoName] && git[repoName].available" class="git-sha">
                                {{ git[repoName].branch }} @ {{ git[repoName].commit }}
                            </span>
                        </div>
                        <div>
                            <el-tag
                                v-if="git[repoName] && git[repoName].is_dirty"
                                size="mini"
                                type="warning"
                                title="Uncommitted local modifications detected"
                            >
                                {{ git[repoName].modified_files }} uncommitted file(s)
                            </el-tag>
                            <el-tag v-else size="mini" type="success">Clean tree</el-tag>
                        </div>
                    </div>
                </div>

                <div class="ops-buttons">
                    <el-button size="small" plain icon="fa fa-terminal" @click="openLiveTerminal">
                        Open Live System Terminal
                    </el-button>
                    <el-button size="small" plain icon="el-icon-download" :loading="exportingLogs" @click="exportSystemLogs">
                        Export Server Log Archives
                    </el-button>
                    <el-button size="small" plain icon="el-icon-refresh" :loading="checkingRemote" @click="checkRemoteUpdates">
                        Check Git Updates
                    </el-button>
                    <el-button size="small" type="primary" icon="el-icon-upload" :disabled="hasDirtyRepos" :title="hasDirtyRepos ? 'Uncommitted local changes exist — commit or stash before automated git pull' : 'Pull latest commits and rebuild'" @click="triggerGuardedUpdate">
                        Run System Update
                    </el-button>
                </div>
                <p v-if="hasDirtyRepos" class="dirty-guard-hint">
                    <i class="el-icon-lock" aria-hidden="true"></i>
                    Automated <code>git checkout .</code> update is safely locked while uncommitted local changes are present on this server.
                </p>
            </div>
        </div>

        <!-- Persistent Admin Audit Trail -->
        <div class="panel-card" v-loading="auditLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-document-checked" aria-hidden="true"></i>
                    <span>Persistent Administrator Audit Trail ({{ auditTotal }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="auditFilters.search"
                        size="small"
                        clearable
                        placeholder="Search actor, action, target, or summary..."
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleAuditFilter"
                        @clear="handleAuditFilter"
                    ></el-input>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchAuditLogs">Refresh</el-button>
                    <el-button size="small" plain icon="el-icon-download" :disabled="auditItems.length === 0" @click="exportAuditCsv">
                        Export CSV
                    </el-button>
                </div>
            </div>

            <div v-if="auditItems.length === 0" class="empty-state-mini">
                No audit entries match the current filter.
            </div>
            <div v-else class="responsive-table-wrap">
                <el-table :data="auditItems" size="small" stripe style="width: 100%">
                    <el-table-column prop="ts" label="Timestamp" width="160"></el-table-column>
                    <el-table-column label="Administrator" width="145">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.actor_username }}</strong>
                            <div class="sub-muted">UID #{{ scope.row.actor_uid }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column label="Action" width="175">
                        <template slot-scope="scope">
                            <code class="action-code">{{ scope.row.action }}</code>
                        </template>
                    </el-table-column>
                    <el-table-column prop="target" label="Target" width="165"></el-table-column>
                    <el-table-column prop="summary" label="Summary" min-width="260"></el-table-column>
                    <el-table-column prop="ip" label="Source IP" width="130"></el-table-column>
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
import { downloadItemsTemplate } from "@/utils/templates.js";
import { downloadTextBlob } from "@/utils/plotMedia";
import { formatBytes } from "../adminUtils";

export default {
    name: "AdminSystemTab",
    data: function () {
        return {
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
            this.exportingLogs = true;
            generateSystemLogFileDownloadLink({})
                .then((res) => {
                    this.exportingLogs = false;
                    if (res && res.data && res.data.success && Array.isArray(res.data.message) && res.data.message.length > 0) {
                        this.$alert(downloadItemsTemplate(res.data.message), "Server Diagnostic Archives", {
                            dangerouslyUseHTMLString: true,
                        });
                    } else {
                        this.$message.warning("No server log archives were generated.");
                    }
                })
                .catch(() => {
                    this.exportingLogs = false;
                    this.$message.error("Could not generate server log archives.");
                });
        },
        checkRemoteUpdates: function () {
            this.checkingRemote = true;
            checkUpdates({ silentError: true })
                .then((res) => {
                    this.checkingRemote = false;
                    var u = res && res.data && res.data.updates ? res.data.updates : null;
                    if (u) {
                        var fe = u.Frontend ? u.Frontend.message : "unknown";
                        var be = u.Backend ? u.Backend.message : "unknown";
                        this.$message.info("Frontend: " + fe + " | Backend: " + be);
                    } else {
                        this.$message.info("Remote update check unavailable.");
                    }
                })
                .catch(() => {
                    this.checkingRemote = false;
                    this.$message.info("Could not reach remote Git origin.");
                });
        },
        triggerGuardedUpdate: function () {
            this.$confirm(
                "Pull latest commits from origin, rebuild frontend production bundle, and restart PM2 services?",
                "Run PANDORA System Update",
                {
                    confirmButtonText: "Update Now",
                    cancelButtonText: "Cancel",
                    type: "warning",
                }
            )
                .then(() => {
                    this.$store.dispatch("setSystemUpdate", true);
                    systemUpdate()
                        .then((res) => {
                            this.$store.dispatch("setSystemUpdate", false);
                            var ok = Boolean(res && res.data && res.data.success);
                            this.$message({
                                type: ok ? "success" : "error",
                                message: (res && res.data && res.data.message) || (ok ? "Update complete." : "Update failed."),
                            });
                            this.refreshAll();
                        })
                        .catch((err) => {
                            this.$store.dispatch("setSystemUpdate", false);
                            var msg = (err && err.response && err.response.data && err.response.data.message) || "System update failed.";
                            this.$message.error(msg);
                        });
                })
                .catch(() => {});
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
