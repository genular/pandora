<template>
    <div class="dashboard-panel-group-wrap">
        <pandora-skeleton
            v-if="listLoading && !hasLoadedOnce"
            variant="kpi"
            :aria-label="$t('globals.page_loading')"
        />
        <el-row v-else class="dashboard-inner-panel-group" :gutter="12" justify="center">
            <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
                <div class="card-panel">
                    <div class="card-panel-icon-wrapper icon-1 icon-tasks">
                        <i class="fa fa-icon fa-database card-panel-icon" aria-hidden="true"></i>
                    </div>
                    <div class="card-panel-description">
                        <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.tasks.title") }}</div>
                        <count-to class="card-panel-num" :startVal="prevStatistics.total_queue" :endVal="statistics.total_queue" :duration="800"></count-to>
                        <div class="card-panel-sub">{{ $t("views.dashboard.admin.components.PanelGroup.tasks.subtitle") }}</div>
                    </div>
                </div>
            </el-col>
            <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
                <div class="card-panel">
                    <div class="card-panel-icon-wrapper icon-2 icon-datasets">
                        <i class="fa fa-icon fa-filter card-panel-icon" aria-hidden="true"></i>
                    </div>
                    <div class="card-panel-description">
                        <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.datasets.title") }}</div>
                        <count-to class="card-panel-num" :startVal="prevStatistics.total_resamples" :endVal="statistics.total_resamples" :duration="800"></count-to>
                        <div class="card-panel-sub">{{ $t("views.dashboard.admin.components.PanelGroup.datasets.subtitle") }}</div>
                    </div>
                </div>
            </el-col>
            <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
                <div class="card-panel">
                    <div class="card-panel-icon-wrapper icon-3 icon-models">
                        <i class="fa fa-icon fa-area-chart card-panel-icon" aria-hidden="true"></i>
                    </div>
                    <div class="card-panel-description">
                        <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.models.title") }}</div>
                        <count-to class="card-panel-num" :startVal="prevStatistics.total_models" :endVal="statistics.total_models" :duration="800"></count-to>
                        <div class="card-panel-sub">{{ $t("views.dashboard.admin.components.PanelGroup.models.subtitle") }}</div>
                    </div>
                </div>
            </el-col>
            <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
                <div class="card-panel">
                    <div class="card-panel-icon-wrapper icon-4 icon-features">
                        <i class="fa fa-icon fa-cog card-panel-icon" aria-hidden="true"></i>
                    </div>
                    <div class="card-panel-description">
                        <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.features.title") }}</div>
                        <count-to class="card-panel-num" :startVal="prevStatistics.total_features" :endVal="statistics.total_features" :duration="800"></count-to>
                        <div class="card-panel-sub">{{ $t("views.dashboard.admin.components.PanelGroup.features.subtitle") }}</div>
                    </div>
                </div>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import CountTo from "vue-count-to";
import { fetchServerStats } from "@/api/backend";
import { createVisibilityPoller } from "@/utils/visibilityPoll";

import { md5String } from "@/utils";

function normalizeStats(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
        total_queue: parseInt(src.total_queue, 10) || 0,
        total_resamples: parseInt(src.total_resamples, 10) || 0,
        total_models: parseInt(src.total_models, 10) || 0,
        total_features: parseInt(src.total_features, 10) || 0
    };
}

export default {
    components: {
        CountTo
    },
    data() {
        return {
            listLoading: true,
            hasLoadedOnce: false,
            prevStatistics: {
                total_queue: 0,
                total_resamples: 0,
                total_models: 0,
                total_features: 0
            },
            statistics: {
                total_queue: 0,
                total_resamples: 0,
                total_models: 0,
                total_features: 0
            },
            statsHash: ""
        };
    },
    mounted() {
        // Initial Items request
        if (this.statsHash === "") {
            this.getServerStats();
        }
        this._statsPoller = createVisibilityPoller({
            fn: () => this.getServerStats(),
            interval: 30000,
            immediate: false
        });
    },
    beforeDestroy: function() {
        if (this._statsPoller) {
            this._statsPoller.stop();
            this._statsPoller = null;
        }
        if (this._statsCancelSource) {
            this._statsCancelSource.cancel("Component destroyed");
            this._statsCancelSource = null;
        }
    },
    methods: {
        getServerStats() {
            // Display loading only for initial request
            if (this.statsHash === "") {
                this.listLoading = true;
            }
            if (this._statsCancelSource) {
                this._statsCancelSource.cancel("Superseded stats request");
            }
            const source = axios.CancelToken.source();
            this._statsCancelSource = source;

            return fetchServerStats({ silentError: true, cancelToken: source.token })
                .then(response => {
                    const rawStats = response && response.data ? response.data.message : undefined;
                    if (rawStats && typeof rawStats === "object") {
                        const normalized = normalizeStats(rawStats);
                        const statsHash = md5String(JSON.stringify(normalized));
                        if (this.statsHash !== statsHash) {
                            this.prevStatistics = {
                                total_queue: this.statistics.total_queue,
                                total_resamples: this.statistics.total_resamples,
                                total_models: this.statistics.total_models,
                                total_features: this.statistics.total_features
                            };
                            this.statsHash = statsHash;
                            this.statistics = normalized;
                        }
                    }
                    this.hasLoadedOnce = true;
                    if (this.listLoading === true) {
                        this.listLoading = false;
                    }
                })
                .catch(error => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    console.log("==> Cannot get server stats: " + error);
                    this.hasLoadedOnce = true;
                    this.listLoading = false;
                });
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.dashboard-inner-panel-group {
    margin-bottom: 2px;

    .card-panel-col {
        margin-bottom: 12px;
    }

    .card-panel {
        min-height: 78px;
        cursor: default;
        font-size: 12px;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        padding: 13px 15px;
        gap: 13px;
        box-sizing: border-box;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        transition: border-color 0.2s ease, box-shadow 0.2s ease;

        &:hover {
            border-color: #cbd5e1;
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
        }

        .card-panel-icon-wrapper {
            flex: 0 0 auto;
            width: 44px;
            height: 44px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.2s ease;

            &.icon-tasks {
                background-color: #eff6ff;
                color: #2563eb;
                border: 1px solid #dbeafe;
            }

            &.icon-datasets {
                background-color: #ecfdf5;
                color: #059669;
                border: 1px solid #d1fae5;
            }

            &.icon-models {
                background-color: #f5f3ff;
                color: #7c3aed;
                border: 1px solid #ede9fe;
            }

            &.icon-features {
                background-color: #fffbeb;
                color: #d97706;
                border: 1px solid #fef3c7;
            }
        }

        .card-panel-icon {
            font-size: 19px;
            line-height: 1;
        }

        .card-panel-description {
            flex: 1 1 auto;
            min-width: 0;
            text-align: left;

            .card-panel-text {
                line-height: 1.2;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                color: #64748b;
                margin-bottom: 3px;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .card-panel-num {
                font-size: 24px;
                font-weight: 700;
                line-height: 1.15;
                letter-spacing: -0.02em;
                font-variant-numeric: tabular-nums;
                width: 100%;
                display: block;
                color: #0f172a;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .card-panel-sub {
                margin-top: 2px;
                font-size: 11px;
                line-height: 1.25;
                color: #94a3b8;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
        }
    }
}

@media (max-width: 767px) {
    .dashboard-inner-panel-group {
        .card-panel-col {
            margin-bottom: 9px;
        }

        .card-panel {
            min-height: 66px;
            padding: 10px 11px;
            gap: 10px;
            border-radius: 10px;

            .card-panel-icon-wrapper {
                width: 36px;
                height: 36px;
                border-radius: 9px;
            }

            .card-panel-icon {
                font-size: 15px;
            }

            .card-panel-description {
                .card-panel-text {
                    font-size: 10.5px;
                    margin-bottom: 2px;
                }

                .card-panel-num {
                    font-size: 20px;
                }

                .card-panel-sub {
                    font-size: 10px;
                }
            }
        }
    }
}

@media (max-width: 359px) {
    .dashboard-inner-panel-group {
        .card-panel {
            padding: 8px 9px;
            gap: 8px;

            .card-panel-icon-wrapper {
                width: 32px;
                height: 32px;
            }

            .card-panel-description {
                .card-panel-num {
                    font-size: 18px;
                }

                .card-panel-sub {
                    display: none;
                }
            }
        }
    }
}

@media (prefers-reduced-motion: reduce) {
    .dashboard-inner-panel-group .card-panel,
    .dashboard-inner-panel-group .card-panel .card-panel-icon-wrapper {
        transition: none !important;
    }
}
</style>
