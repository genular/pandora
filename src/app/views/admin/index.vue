<template>
    <div v-if="isGlobalAdmin" class="app-container admin-center-shell" data-testid="admin-center-root">
        <!-- Command Header -->
        <header class="admin-hero">
            <div class="admin-hero__left">
                <span class="admin-hero__shield" aria-hidden="true">
                    <i class="fa fa-shield" aria-hidden="true"></i>
                </span>
                <div class="admin-hero__titles">
                    <div class="admin-hero__heading">
                        <h1>{{ $t("views.admin.shell.title") }}</h1>
                        <span class="admin-hero__badge">{{ $t("views.admin.shell.badge") }}</span>
                    </div>
                    <p class="admin-hero__subtitle">
                        {{ $t("views.admin.shell.subtitle") }}
                    </p>
                </div>
            </div>
            <div class="admin-hero__right">
                <span class="worker-pill" :class="workersHealthy ? 'is-ok' : 'is-warn'">
                    <span class="worker-pill__dot" aria-hidden="true"></span>
                    {{ $t("views.admin.shell.r_pool_status", { online: workersOnlineCount, total: workersTotalCount }) }}
                </span>
                <el-button size="small" class="hero-refresh-btn" icon="el-icon-refresh" :loading="overviewLoading" @click="refreshActiveView">
                    {{ $t("globals.common.refresh") }}
                </el-button>
            </div>
        </header>

        <!-- Responsive Pill Navigation Bar -->
        <nav class="admin-tab-nav" :aria-label="$t('views.admin.shell.nav_aria')">
            <button
                v-for="tab in tabs"
                :key="tab.key"
                type="button"
                class="admin-tab-btn"
                :class="{ 'is-active': activeTab === tab.key }"
                :data-testid="'admin-tab-' + tab.key"
                @click="selectTab(tab.key)"
            >
                <i :class="tab.icon" aria-hidden="true"></i>
                <span>{{ tab.label }}</span>
                <span v-if="tabCount(tab.key) !== null" class="admin-tab-count">{{ tabCount(tab.key) }}</span>
            </button>
        </nav>

        <!-- Active Module Body -->
        <section class="admin-tab-body">
            <overview-tab
                v-if="activeTab === 'overview'"
                :overview="overview"
                :loading="overviewLoading"
                @navigate-tab="selectTab"
                @inspect-queue="jumpToInspectQueue"
            ></overview-tab>

            <users-tab
                v-else-if="activeTab === 'users'"
                ref="usersTab"
                @mutated="fetchOverview(true)"
            ></users-tab>

            <queues-tab
                v-else-if="activeTab === 'queues'"
                ref="queuesTab"
                :initial-inspect-queue-id="pendingInspectQueueId"
                @mutated="fetchOverview(true)"
            ></queues-tab>

            <storage-tab
                v-else-if="activeTab === 'storage'"
                ref="storageTab"
                @mutated="fetchOverview(true)"
            ></storage-tab>

            <catalog-tab
                v-else-if="activeTab === 'catalog'"
                ref="catalogTab"
                @mutated="fetchOverview(true)"
            ></catalog-tab>

            <system-tab
                v-else-if="activeTab === 'system'"
                ref="systemTab"
            ></system-tab>
        </section>
    </div>
</template>

<script>
import { mapGetters } from "vuex";
import { adminFetchOverview } from "@/api/backend";
import OverviewTab from "./components/OverviewTab";
import UsersTab from "./components/UsersTab";
import QueuesTab from "./components/QueuesTab";
import StorageTab from "./components/StorageTab";
import CatalogTab from "./components/CatalogTab";
import SystemTab from "./components/SystemTab";

const VALID_TABS = ["overview", "users", "queues", "storage", "catalog", "system"];

export default {
    name: "AdministrationCenter",
    components: {
        OverviewTab,
        UsersTab,
        QueuesTab,
        StorageTab,
        CatalogTab,
        SystemTab,
    },
    data: function () {
        return {
            activeTab: "overview",
            overviewLoading: false,
            overview: {},
            pendingInspectQueueId: 0,
        };
    },
    computed: Object.assign({}, mapGetters(["user_role"]), {
        tabs: function () {
            return [
                { key: "overview", label: this.$t("views.admin.shell.tabs.overview"), icon: "el-icon-data-board" },
                { key: "users", label: this.$t("views.admin.shell.tabs.users"), icon: "el-icon-user-solid" },
                { key: "queues", label: this.$t("views.admin.shell.tabs.queues"), icon: "el-icon-cpu" },
                { key: "storage", label: this.$t("views.admin.shell.tabs.storage"), icon: "el-icon-coin" },
                { key: "catalog", label: this.$t("views.admin.shell.tabs.catalog"), icon: "el-icon-collection" },
                { key: "system", label: this.$t("views.admin.shell.tabs.system"), icon: "el-icon-document-checked" },
            ];
        },
        isGlobalAdmin: function () {
            return parseInt(this.user_role, 10) === 1;
        },
        workersOnlineCount: function () {
            return (this.overview && this.overview.workers && this.overview.workers.online_count) || 0;
        },
        workersTotalCount: function () {
            var workers = this.overview && this.overview.workers;
            if (!workers) {
                return 0;
            }
            if (workers.total_count !== undefined && workers.total_count !== null) {
                return Number(workers.total_count) || 0;
            }
            return Array.isArray(workers.nodes) ? workers.nodes.length : 0;
        },
        workersHealthy: function () {
            return this.workersOnlineCount > 0 && this.workersOnlineCount === this.workersTotalCount;
        },
    }),
    watch: {
        "$route.query.tab": function (nextTab) {
            if (nextTab && VALID_TABS.indexOf(nextTab) !== -1 && nextTab !== this.activeTab) {
                this.activeTab = nextTab;
            }
        },
    },
    created: function () {
        if (!this.isGlobalAdmin) {
            this.$router.replace("/401");
            return;
        }
        var qTab = this.$route && this.$route.query ? this.$route.query.tab : "";
        if (qTab && VALID_TABS.indexOf(qTab) !== -1) {
            this.activeTab = qTab;
        }
    },
    mounted: function () {
        if (this.isGlobalAdmin) {
            this.fetchOverview(false);
        }
    },
    methods: {
        selectTab: function (tabKey) {
            if (VALID_TABS.indexOf(tabKey) === -1) {
                return;
            }
            if (tabKey !== "queues") {
                this.pendingInspectQueueId = 0;
            }
            this.activeTab = tabKey;
            var curQuery = (this.$route && this.$route.query) || {};
            if (curQuery.tab !== tabKey) {
                this.$router.replace({
                    path: "/admin/index",
                    query: Object.assign({}, curQuery, { tab: tabKey }),
                });
            }
        },
        jumpToInspectQueue: function (queueID) {
            this.pendingInspectQueueId = Number(queueID) || 0;
            this.selectTab("queues");
        },
        fetchOverview: function (silent) {
            if (!silent) {
                this.overviewLoading = true;
            }
            adminFetchOverview()
                .then((res) => {
                    this.overviewLoading = false;
                    if (res && res.data && res.data.data) {
                        this.overview = res.data.data;
                    }
                })
                .catch(() => {
                    this.overviewLoading = false;
                });
        },
        refreshActiveView: function () {
            this.fetchOverview(false);
            if (this.activeTab === "users" && this.$refs.usersTab) {
                this.$refs.usersTab.refreshAll();
            } else if (this.activeTab === "queues" && this.$refs.queuesTab) {
                this.$refs.queuesTab.fetchQueues();
            } else if (this.activeTab === "storage" && this.$refs.storageTab) {
                this.$refs.storageTab.fetchFiles();
            } else if (this.activeTab === "catalog" && this.$refs.catalogTab) {
                this.$refs.catalogTab.fetchPackages();
                this.$refs.catalogTab.fetchPublicDatasets();
            } else if (this.activeTab === "system" && this.$refs.systemTab) {
                this.$refs.systemTab.refreshAll();
            }
        },
        tabCount: function (key) {
            if (!this.overview) {
                return null;
            }
            if (key === "users" && this.overview.users) {
                return this.overview.users.total;
            }
            if (key === "queues" && this.overview.compute) {
                return this.overview.compute.total_queues;
            }
            if (key === "storage" && this.overview.storage) {
                return this.overview.storage.total_files;
            }
            if (key === "catalog" && this.overview.catalog) {
                return this.overview.catalog.installed_packages;
            }
            return null;
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.admin-center-shell {
    max-width: 1600px;
    margin: 0 auto;
    padding: 14px 16px 28px;
}

.admin-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding: 16px 18px;
    border-radius: 14px;
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    color: #f8fafc;
    margin-bottom: 14px;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);

    &__left {
        display: flex;
        align-items: center;
        gap: 13px;
        min-width: 0;
    }

    &__shield {
        flex: 0 0 42px;
        width: 42px;
        height: 42px;
        border-radius: 11px;
        background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 19px;
        color: #ffffff;
        box-shadow: 0 3px 10px rgba(37, 99, 235, 0.4);
    }

    &__titles {
        min-width: 0;
    }

    &__heading {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;

        h1 {
            margin: 0;
            font-size: 18px;
            font-weight: 800;
            color: #ffffff;
            letter-spacing: -0.01em;
            line-height: 1.25;
        }
    }

    &__badge {
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        background: rgba(56, 189, 248, 0.18);
        border: 1px solid rgba(56, 189, 248, 0.4);
        color: #bae6fd;
    }

    &__subtitle {
        margin: 3px 0 0;
        font-size: 12.5px;
        color: #cbd5e1;
        line-height: 1.4;
    }

    &__right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }
}

.worker-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #e2e8f0;

    &__dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #94a3b8;
    }

    &.is-ok .worker-pill__dot {
        background: #4ade80;
        box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.22);
    }

    &.is-warn .worker-pill__dot {
        background: #fbbf24;
    }
}

.hero-refresh-btn {
    background: rgba(255, 255, 255, 0.12) !important;
    border-color: rgba(255, 255, 255, 0.22) !important;
    color: #ffffff !important;
    font-weight: 600;

    &:hover {
        background: rgba(255, 255, 255, 0.2) !important;
    }
}

.admin-tab-nav {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    padding: 5px;
    margin-bottom: 14px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 11px;
    scrollbar-width: none;

    &::-webkit-scrollbar {
        display: none;
    }
}

.admin-tab-btn {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border-radius: 8px;
    border: 0;
    background: transparent;
    color: #475569;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;

    &:hover {
        color: #0f172a;
        background: rgba(255, 255, 255, 0.6);
    }

    &.is-active {
        background: #ffffff;
        color: #1d4ed8;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.09);
    }
}

.admin-tab-count {
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: #e2e8f0;
    color: #334155;
}

.admin-tab-btn.is-active .admin-tab-count {
    background: #dbeafe;
    color: #1d4ed8;
}

@media (max-width: 767px) {
    .admin-center-shell {
        padding: 10px 10px 22px;
    }
    .admin-hero {
        padding: 13px 14px;

        &__heading h1 {
            font-size: 16px;
        }
    }
}
</style>
