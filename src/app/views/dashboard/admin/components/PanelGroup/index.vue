<template>
    <el-row class="dashboard-inner-panel-group" :gutter="15" justify="center" v-loading="listLoading" :element-loading-text="$t('globals.page_loading')">
        <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
            <div class="card-panel">
                <div class="card-panel-icon-wrapper icon-1">
                    <i class="fa fa-icon fa-database card-panel-icon"></i>
                </div>
                <div class="card-panel-description">
                    <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.tasks.title") }}</div>
                    <count-to class="card-panel-num" :startVal="prevStatistics.total_queue" :endVal="statistics.total_queue" :duration="800"></count-to>
                </div>
            </div>
        </el-col>
        <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
            <div class="card-panel">
                <div class="card-panel-icon-wrapper icon-2">
                    <i class="fa fa-icon fa-filter card-panel-icon"></i>
                </div>
                <div class="card-panel-description">
                    <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.datasets.title") }}</div>
                    <count-to class="card-panel-num" :startVal="prevStatistics.total_resamples" :endVal="statistics.total_resamples" :duration="800"></count-to>
                </div>
            </div>
        </el-col>
        <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
            <div class="card-panel">
                <div class="card-panel-icon-wrapper icon-3">
                    <i class="fa fa-icon fa-area-chart card-panel-icon"></i>
                </div>
                <div class="card-panel-description">
                    <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.models.title") }}</div>
                    <count-to class="card-panel-num" :startVal="prevStatistics.total_models" :endVal="statistics.total_models" :duration="800"></count-to>
                </div>
            </div>
        </el-col>
        <el-col :xs="12" :sm="12" :md="6" :lg="6" class="card-panel-col">
            <div class="card-panel">
                <div class="card-panel-icon-wrapper icon-4">
                    <i class="fa fa-icon fa-cog card-panel-icon"></i>
                </div>
                <div class="card-panel-description">
                    <div class="card-panel-text">{{ $t("views.dashboard.admin.components.PanelGroup.features.title") }}</div>
                    <count-to class="card-panel-num" :startVal="prevStatistics.total_features" :endVal="statistics.total_features" :duration="800"></count-to>
                </div>
            </div>
        </el-col>
    </el-row>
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
                    if (this.listLoading === true) {
                        this.listLoading = false;
                    }
                })
                .catch(error => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    console.log("==> Cannot get server stats: " + error);
                    this.listLoading = false;
                });
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.dashboard-inner-panel-group {
    margin-bottom: 4px;

    .card-panel-col {
        margin-bottom: 10px;
    }

    .card-panel {
        min-height: 70px;
        cursor: default;
        font-size: 12px;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        gap: 10px;
        box-sizing: border-box;
        background: #ffffff;
        border: 1px solid #e6e8f0;
        border-radius: 8px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        transition: border-color 0.2s ease, box-shadow 0.2s ease;

        &:hover {
            border-color: #cfd4e4;
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.06);
        }

        .card-panel-icon-wrapper {
            flex: 0 0 auto;
            width: 44px;
            height: 44px;
            transition: all 0.25s ease-out;
            border-radius: 8px;
            background-color: #f2f3f9;
            color: $ui-background;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .card-panel-icon {
            font-size: 22px;
            line-height: 1;
        }

        .card-panel-description {
            flex: 1 1 auto;
            min-width: 0;
            text-align: right;

            .card-panel-text {
                line-height: 1.2;
                font-size: 12px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.4px;
                color: #7c8296;
                margin-bottom: 3px;
                text-align: right;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .card-panel-num {
                font-size: 21px;
                font-weight: 700;
                line-height: 1.15;
                text-align: right;
                width: 100%;
                display: block;
                color: $ui-background-secondary;
            }
        }
    }
}

@media (max-width: 767px) {
    .dashboard-inner-panel-group {
        .card-panel-col {
            margin-bottom: 8px;
        }

        .card-panel {
            min-height: 58px;
            padding: 8px 10px;
            gap: 8px;

            .card-panel-icon-wrapper {
                width: 34px;
                height: 34px;
                border-radius: 6px;
            }

            .card-panel-icon {
                font-size: 16px;
            }

            .card-panel-description {
                .card-panel-text {
                    font-size: 10.5px;
                    margin-bottom: 2px;
                }

                .card-panel-num {
                    font-size: 17px;
                }
            }
        }
    }
}
</style>
