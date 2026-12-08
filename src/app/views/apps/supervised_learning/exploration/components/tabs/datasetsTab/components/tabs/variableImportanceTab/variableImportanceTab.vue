<template>
    <div class="variableImportanceTab-container" v-loading="listLoading" element-loading-text="Processing...">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :lg="10" class="varimp-table-col">
                    <div class="filter-and-tags-container">
                        <!-- Inline Form for filters -->
                        <el-form :inline="true" size="small" class="filter-form">
                            <el-form-item label="Class" class="filter-select-item">
                                <el-select v-model="paginateVariableImpData.selectedOutcomeOptionsIDs" collapse-tags size="small" multiple placeholder="Outcome class" @change="handleOutcomeFilterChange">
                                    <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="'Outcome: ' + item.class_original" :value="item.id">
                                    </el-option>
                                </el-select>
                            </el-form-item>
                            <el-form-item label="Order" class="filter-select-item">
                                <el-select @change="handleTableFilter" class="filter-item" v-model="paginateVariableImpData.sort_by" size="small">
                                    <el-option v-for="item in tableSortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
                                </el-select>
                            </el-form-item>
                            <el-form-item class="filter-inline-action">
                                <el-switch v-model="paginateVariableImpData.sort" @change="handleTableFilter" active-color="#13ce66" inactive-color="#ff4949" active-text="ASC" inactive-text="DESC"></el-switch>
                            </el-form-item>
                            <el-form-item class="filter-inline-action filter-export-item">
                                <el-button size="mini" round class="filter-item" type="success" :loading="downloadLoading" v-waves icon="el-icon-download" title="Export table" @click="downloadTable"></el-button>
                            </el-form-item>
                        </el-form>
                    </div>

                    <!-- Selected Features Counter & Tags (only rendered when features are checked) -->
                    <div v-if="selectedVariableImp.length > 0" class="selected-features-bar">
                        <div class="selected-features-meta">
                            <span
                                class="selected-count-pill"
                                :class="{ 'is-over-limit': selectedVariableImp.length > 25 }"
                            >
                                {{ selectedVariableImp.length }} selected for dotplot
                            </span>
                            <el-button
                                type="text"
                                size="mini"
                                class="clear-features-btn"
                                @click="clearSelectedFeatures"
                            >
                                Clear
                            </el-button>
                        </div>
                        <div class="feature-tag-container">
                            <el-tag
                                size="mini"
                                :key="feature.id"
                                v-for="feature in selectedVariableImp"
                                :disable-transitions="true"
                                type="success"
                                closable
                                :title="feature.original"
                                @close="deselectVariableImp(feature)"
                            >
                                {{ feature.original | truncateString(18) }}
                            </el-tag>
                        </div>
                    </div>

                    <div class="var-imp-table-wrap">
                        <el-table
                            ref="variableImpTable"
                            class="var-imp-table"
                            :data="displayVariableImportance"
                            :row-class-name="tableVariableImpClass"
                            row-key="id"
                            @select-all="handleVarImpSelection"
                            @select="handleVarImpSelection"
                            style="width: 100%"
                            :size="isMobile ? 'mini' : 'small'"
                            border
                        >
                            <el-table-column type="selection" width="44" align="center" :fixed="isMobile ? false : true" reserve-selection></el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="74" label="Model" prop="model_internal_id" show-overflow-tooltip>
                                <template slot-scope="scope">
                                    <span class="cell-model-code">{{ scope.row.model_internal_id }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="88" label="Outcome" show-overflow-tooltip>
                                <template slot-scope="scope">
                                    <span>{{ scope.row.class_original ? scope.row.class_original : "Overall" }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="106" label="Feature" prop="original" show-overflow-tooltip>
                                <template slot-scope="scope">
                                    <span
                                        class="feature-name-ellipsis"
                                        :title="scope.row.original + ' (' + scope.row.score_perc + '% variance for selected class)'"
                                    >{{ scope.row.original }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column min-width="56" align="center" label="Rank" prop="rank">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.rank !== undefined && scope.row.rank !== null && scope.row.rank !== ''">{{ scope.row.rank }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                            <el-table-column min-width="64" align="center" label="Score" prop="score_perc">
                                <template slot-scope="scope">
                                    <span v-if="scope.row.score_perc !== undefined && scope.row.score_perc !== null && scope.row.score_perc !== ''">{{ scope.row.score_perc }}</span>
                                    <span v-else>N/A</span>
                                </template>
                            </el-table-column>
                        </el-table>
                        <div
                            v-if="paginateVariableImpData.total_items > paginateVariableImpData.page_size"
                            class="pagination-container"
                        >
                            <el-pagination
                                background
                                :small="isMobile"
                                @size-change="handlePaginationPageSizeChange"
                                @current-change="handlePaginationPageChange"
                                :current-page.sync="paginateVariableImpData.page"
                                :page-sizes="[10, 20, 30, 50]"
                                :page-size="paginateVariableImpData.page_size"
                                :layout="compactPaginationLayout"
                                :total="paginateVariableImpData.total_items"
                            ></el-pagination>
                        </div>
                    </div>
                </el-col>
                <el-col :xs="24" :lg="14" class="varimp-chart-col">
                    <div v-if="displayVariableImportance.length > 0">
                        <el-tabs v-model="activeChartTab">
                            <el-tab-pane label="Features across dataset" name="features_across_dataset">
                                <div v-if="selectedVariableImp.length > 0 && selectedVariableImp.length <= 25">
                                    <var-imp-chart :selectedVariableImp="selectedVariableImp" :selectedOutcomeOptionsIDs="paginateVariableImpData.selectedOutcomeOptionsIDs"></var-imp-chart>
                                </div>
                                <div v-else-if="selectedVariableImp.length > 25" class="varimp-empty-prompt is-warning">
                                    <div class="prompt-body">
                                        <i class="el-icon-warning-outline prompt-icon" aria-hidden="true"></i>
                                        <div class="prompt-copy">
                                            <div class="prompt-title">Too many features selected ({{ selectedVariableImp.length }}/25).</div>
                                            <div class="prompt-desc">Select at least one feature to display graphs (up to 25).</div>
                                        </div>
                                    </div>
                                    <div class="prompt-actions">
                                        <el-button size="mini" type="primary" round @click="selectTopFeatures(3)">
                                            Select top {{ topFeatureSelectCount }} {{ topFeatureSelectCount === 1 ? "feature" : "features" }}
                                        </el-button>
                                        <el-button size="mini" plain round @click="clearSelectedFeatures">
                                            Clear
                                        </el-button>
                                    </div>
                                </div>
                                <div v-else class="varimp-empty-prompt">
                                    <div class="prompt-body">
                                        <i class="el-icon-s-data prompt-icon" aria-hidden="true"></i>
                                        <div class="prompt-copy">
                                            <div class="prompt-title">Select at least one feature to display graphs (up to 25).</div>
                                            <div class="prompt-desc">Check rows in the importance table or preview the top ranked features in one click.</div>
                                        </div>
                                    </div>
                                    <div class="prompt-actions">
                                        <el-button
                                            v-if="topFeatureSelectCount > 0"
                                            size="mini"
                                            type="primary"
                                            round
                                            icon="el-icon-magic-stick"
                                            @click="selectTopFeatures(3)"
                                        >
                                            Select top {{ topFeatureSelectCount }} {{ topFeatureSelectCount === 1 ? "feature" : "features" }}
                                        </el-button>
                                    </div>
                                </div>
                            </el-tab-pane>
                            <el-tab-pane label="Variable Importance" name="variable_importance_chart">
                                <div class="varimp-chart-toolbar">
                                    <div class="toolbar-control">
                                        <span class="toolbar-label">{{ $te("views.apps.supervised_learning.exploration.varimp.top_n") ? $t("views.apps.supervised_learning.exploration.varimp.top_n") : "Top features" }}:</span>
                                        <el-radio-group v-model="chartTopN" size="mini" @change="rebuildChartFromCache">
                                            <el-radio-button :label="10">10</el-radio-button>
                                            <el-radio-button :label="20">20</el-radio-button>
                                            <el-radio-button :label="25">25</el-radio-button>
                                            <el-radio-button :label="0">All</el-radio-button>
                                        </el-radio-group>
                                    </div>
                                    <div v-if="selectedModelsIDs.length > 1 || distinctChartModelCount > 1" class="toolbar-control">
                                        <span class="toolbar-label">{{ $te("views.apps.supervised_learning.exploration.varimp.group_by") ? $t("views.apps.supervised_learning.exploration.varimp.group_by") : "Group by" }}:</span>
                                        <el-radio-group v-model="chartGroupBy" size="mini" @change="rebuildChartFromCache">
                                            <el-radio-button label="class">Class</el-radio-button>
                                            <el-radio-button label="model">Model</el-radio-button>
                                        </el-radio-group>
                                    </div>
                                    <span v-if="totalChartFeatureCount > 0" class="toolbar-note">
                                        {{ visibleChartFeatureCount }} / {{ totalChartFeatureCount }} features
                                        <template v-if="selectedModelsIDs.length > 1 && chartGroupBy === 'class'">(mean across models)</template>
                                    </span>
                                </div>
                                <div v-loading="chartLoading" element-loading-text="Loading chart data..." class="varimp-chart-surface">
                                    <category-stack
                                        v-if="activeChartTab === 'variable_importance_chart' && visibleChartFeatureCount > 0"
                                        className="variable-importance-features-chart"
                                        :categoryStackData="categoryStackData"
                                        :exportFilename="'varImp_resample_' + selectedFeatureSetId"
                                        width="100%"
                                        :height="dynamicChartHeight"
                                    ></category-stack>
                                    <el-alert
                                        v-else-if="!chartLoading"
                                        title="No variable importance scores available for this selection."
                                        type="info"
                                        show-icon
                                        :closable="false"
                                    ></el-alert>
                                </div>
                            </el-tab-pane>
                        </el-tabs>
                    </div>
                </el-col>
            </el-row>
        </div>
        <!-- ELSE if Tab is DISABLED -->
        <div v-else>
            <el-alert title="Notification" description="Unfortunately this function is currently disabled." type="warning" style="margin-top: 12px" show-icon :closable="false"></el-alert>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { getVariableImportance } from "@/api/backend";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { parseTime } from "@/filters";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";

import varImpChart from "./charts/varImpChart";
import categoryStack from "@/components/Charts/categoryStack";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";
var VALID_CHART_TABS = ["features_across_dataset", "variable_importance_chart"];
var VALID_CHART_TOP_N = [10, 20, 25, 0];
var VALID_CHART_GROUP_BY = ["class", "model"];
var VALID_PAGE_SIZES = [10, 20, 30, 50];
var VALID_SORT_BY = ["feature_name", "rank", "score_perc", "model_internal_id", "class_original"];
var MAX_PERSISTED_FEATURES = 25;

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function arraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function (v) {
            return String(v);
        })
        .join(",");
}

function toCompactFeatureSnapshot(entry) {
    if (!entry || typeof entry !== "object") {
        return null;
    }
    if (typeof entry.id === "undefined" && !entry.feature_name && !entry.original) {
        return null;
    }
    return {
        id: entry.id,
        feature_name: entry.feature_name || entry.original || "",
        original: entry.original || entry.feature_name || "",
        model_id: entry.model_id,
        model_internal_id: entry.model_internal_id || "",
        drm_id: entry.drm_id,
        class_original: entry.class_original || "",
        score_perc: entry.score_perc,
        rank: entry.rank,
    };
}

var EMPTY_CHART_DATA = Object.freeze({
    yAxis: { type: "category", data: [] },
    series: [],
    breakdownByFeature: {},
    groupBy: "class",
});

export default {
    name: "variableImportanceTab",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    components: { varImpChart, categoryStack },
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        jobDetailsData: {
            type: Object,
            default: function () {
                return {};
            },
        },
    },
    data() {
        return {
            activeChartTab: "features_across_dataset",
            listLoading: false,
            chartLoading: false,
            selectedVariableImp: [],

            chartTopN: 20,
            chartGroupBy: "class",
            totalChartFeatureCount: 0,
            visibleChartFeatureCount: 0,
            distinctChartModelCount: 0,
            categoryStackData: EMPTY_CHART_DATA,

            paginateVariableImpData: {
                page: 1,
                page_size: 20,
                sort: false,
                sort_by: "score_perc",
                total_items: 0,
                selectedOutcomeOptionsIDs: [],
            },
            tableSortOptions: [
                {
                    label: "Feature name",
                    key: "feature_name",
                },
                {
                    label: "Rank",
                    key: "rank",
                },
                {
                    label: "Score",
                    key: "score_perc",
                },
                {
                    label: "Model",
                    key: "model_internal_id",
                },
                {
                    label: "Outcome",
                    key: "class_original",
                },
            ],
            downloadLoading: false,
        };
    },
    computed: {
        topFeatureSelectCount() {
            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var seen = Object.create(null);
            var count = 0;
            for (var i = 0; i < rows.length; i++) {
                var entry = rows[i];
                if (!entry) {
                    continue;
                }
                var key = entry.feature_name || entry.original || String(entry.id);
                if (!seen[key]) {
                    seen[key] = true;
                    count += 1;
                    if (count >= 3) {
                        return 3;
                    }
                }
            }
            return count;
        },
        dynamicChartHeight() {
            var count = this.visibleChartFeatureCount || 0;
            var px = Math.max(260, Math.min(860, count * 30 + 100));
            return px + "px";
        },
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.selectedQueueID) || 0;
        },
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            },
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            },
        },
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            },
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            },
        },
        displayVariableImportance: {
            get() {
                return this.$store.getters.pandoraExplorationDisplayVariableImportance;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDisplayVariableImportance", value);
            },
        },
    },
    created() {
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._tableCancelSource = null;
        this._chartCancelSource = null;
        this._tableSeq = 0;
        this._chartSeq = 0;
        this._chartCacheKey = "";
        this._chartInFlightKey = "";
        this._rawChartRows = null;
        this._pendingFeatureIds = [];
        this._pendingFeatureSnapshots = [];
        this._isHydratingVarImp = false;
        this._didClampPageRetry = false;
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedRefresh = debounce(() => {
            if (!this._isViewActive || this.isTabDisabled) {
                this._isDirty = true;
                return;
            }
            this._isDirty = false;
            this.handleFetchVariableImp(true);
        }, 250);
        this.hydrateVarImpState(true);
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.paginateVariableImpData.selectedOutcomeOptionsIDs.length === 0 && this.selectedOutcomeOptionsIDs.length > 0) {
            this.paginateVariableImpData.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs.slice();
        }
        if (!this.isTabDisabled && this._isViewActive) {
            this.syncChartRouteQuery();
            this.handleFetchVariableImp(true);
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
        } else if (!this.isTabDisabled) {
            this._isDirty = true;
        }
    },
    activated() {
        this._isViewActive = true;
        this.syncChartRouteQuery();
        if (this._isDirty && !this.isTabDisabled) {
            this._isDirty = false;
            this.handleFetchVariableImp(true);
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
        } else if (this.activeChartTab === "variable_importance_chart" && !this.isTabDisabled) {
            this.ensureChartDataLoaded();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        if (this._debouncedRefresh && typeof this._debouncedRefresh.clear === "function") {
            this._debouncedRefresh.clear();
        }
        this.cancelTableRequest();
        this.cancelChartRequest();
        this._rawChartRows = null;
    },
    methods: {
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":varImp";
        },
        syncChartRouteQuery() {
            if (!this._isViewActive || this.isTabDisabled) {
                return;
            }
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            if (p !== EXPLORATION_ROUTE_PATH) {
                return;
            }
            replaceRouteQuery(
                this.$router,
                this.$route,
                {
                    chart: this.activeChartTab || "features_across_dataset",
                },
                {
                    chart: "features_across_dataset",
                }
            );
        },
        hydrateVarImpState(includeUrlQuery) {
            this._isHydratingVarImp = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var hasSaved = saved !== null && typeof saved === "object" && !Array.isArray(saved);

            var rawUrlChart = includeUrlQuery && this.$route && this.$route.query ? firstQueryScalar(this.$route.query.chart) : undefined;
            if (typeof rawUrlChart === "string" && VALID_CHART_TABS.indexOf(rawUrlChart) !== -1) {
                this.activeChartTab = rawUrlChart;
            } else if (hasSaved && typeof saved.activeChartTab === "string" && VALID_CHART_TABS.indexOf(saved.activeChartTab) !== -1) {
                this.activeChartTab = saved.activeChartTab;
            } else {
                this.activeChartTab = "features_across_dataset";
            }

            if (hasSaved && saved.chartTopN === "all") {
                this.chartTopN = 0;
            } else if (hasSaved && typeof saved.chartTopN === "number" && VALID_CHART_TOP_N.indexOf(saved.chartTopN) !== -1) {
                this.chartTopN = saved.chartTopN;
            } else {
                this.chartTopN = 20;
            }

            if (hasSaved && typeof saved.chartGroupBy === "string" && VALID_CHART_GROUP_BY.indexOf(saved.chartGroupBy) !== -1) {
                this.chartGroupBy = saved.chartGroupBy;
            } else {
                this.chartGroupBy = "class";
            }

            var nextPage = hasSaved ? parsePositiveInt(saved.page) : null;
            this.paginateVariableImpData.page = nextPage !== null ? nextPage : 1;

            var nextPageSize = hasSaved ? parsePositiveInt(saved.page_size) : null;
            this.paginateVariableImpData.page_size = nextPageSize !== null && VALID_PAGE_SIZES.indexOf(nextPageSize) !== -1 ? nextPageSize : 20;

            this.paginateVariableImpData.sort = hasSaved && typeof saved.sort === "boolean" ? saved.sort : false;
            this.paginateVariableImpData.sort_by =
                hasSaved && typeof saved.sort_by === "string" && VALID_SORT_BY.indexOf(saved.sort_by) !== -1 ? saved.sort_by : "score_perc";

            var fallbackOutcomes = Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                ? this.selectedOutcomeOptionsIDs.slice()
                : [];
            if (hasSaved && Array.isArray(saved.selectedOutcomeOptionsIDs) && saved.selectedOutcomeOptionsIDs.length > 0) {
                var validOptMap = Object.create(null);
                var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
                for (var o = 0; o < opts.length; o++) {
                    if (opts[o] && typeof opts[o].id !== "undefined") {
                        validOptMap[String(Number(opts[o].id))] = opts[o].id;
                    }
                }
                var hasOpts = Object.keys(validOptMap).length > 0;
                var restoredOutcomes = [];
                var seenOut = Object.create(null);
                for (var i = 0; i < saved.selectedOutcomeOptionsIDs.length; i++) {
                    var numId = Number(saved.selectedOutcomeOptionsIDs[i]);
                    if (!isFinite(numId) || numId < 0 || Math.floor(numId) !== numId) {
                        continue;
                    }
                    var oKey = String(numId);
                    if (seenOut[oKey]) {
                        continue;
                    }
                    if (!hasOpts || Object.prototype.hasOwnProperty.call(validOptMap, oKey)) {
                        seenOut[oKey] = true;
                        restoredOutcomes.push(hasOpts ? validOptMap[oKey] : numId);
                    }
                }
                this.paginateVariableImpData.selectedOutcomeOptionsIDs = restoredOutcomes.length > 0 ? restoredOutcomes : fallbackOutcomes;
            } else {
                this.paginateVariableImpData.selectedOutcomeOptionsIDs = fallbackOutcomes;
            }

            this._pendingFeatureIds =
                hasSaved && Array.isArray(saved.selectedFeatureIds)
                    ? saved.selectedFeatureIds.slice(0, MAX_PERSISTED_FEATURES).filter(function (id) {
                          return id !== null && typeof id !== "undefined" && id !== "";
                      })
                    : [];
            this._pendingFeatureSnapshots =
                hasSaved && Array.isArray(saved.selectedFeatures)
                    ? saved.selectedFeatures
                          .slice(0, MAX_PERSISTED_FEATURES)
                          .map(toCompactFeatureSnapshot)
                          .filter(function (item) {
                              return item !== null;
                          })
                    : [];
            this._isHydratingVarImp = false;
        },
        persistVarImpState() {
            if (this._isHydratingVarImp) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var hasPending =
                (Array.isArray(this._pendingFeatureIds) && this._pendingFeatureIds.length > 0) ||
                (Array.isArray(this._pendingFeatureSnapshots) && this._pendingFeatureSnapshots.length > 0);
            var featureIds = [];
            var featureSnapshots = [];
            if (hasPending && this.selectedVariableImp.length === 0) {
                featureIds = this._pendingFeatureIds.slice(0, MAX_PERSISTED_FEATURES);
                featureSnapshots = this._pendingFeatureSnapshots.slice(0, MAX_PERSISTED_FEATURES);
            } else {
                var sel = Array.isArray(this.selectedVariableImp) ? this.selectedVariableImp.slice(0, MAX_PERSISTED_FEATURES) : [];
                for (var i = 0; i < sel.length; i++) {
                    var snap = toCompactFeatureSnapshot(sel[i]);
                    if (snap) {
                        featureSnapshots.push(snap);
                        if (typeof snap.id !== "undefined" && snap.id !== null && snap.id !== "") {
                            featureIds.push(snap.id);
                        }
                    }
                }
            }
            writeSessionState(scope, {
                activeChartTab: this.activeChartTab || "features_across_dataset",
                chartTopN: this.chartTopN,
                chartGroupBy: this.chartGroupBy || "class",
                page: this.paginateVariableImpData.page || 1,
                page_size: this.paginateVariableImpData.page_size || 20,
                sort: Boolean(this.paginateVariableImpData.sort),
                sort_by: this.paginateVariableImpData.sort_by || "score_perc",
                selectedOutcomeOptionsIDs: Array.isArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs)
                    ? this.paginateVariableImpData.selectedOutcomeOptionsIDs.slice()
                    : [],
                selectedFeatureIds: featureIds,
                selectedFeatures: featureSnapshots,
            });
        },
        restorePendingFeatureSelection() {
            var pendingIds = Array.isArray(this._pendingFeatureIds) ? this._pendingFeatureIds : [];
            var pendingSnaps = Array.isArray(this._pendingFeatureSnapshots) ? this._pendingFeatureSnapshots : [];
            if (pendingIds.length === 0 && pendingSnaps.length === 0) {
                return;
            }
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];

            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var rowsById = Object.create(null);
            var rowsByName = Object.create(null);
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r) {
                    continue;
                }
                if (typeof r.id !== "undefined" && r.id !== null) {
                    rowsById[String(r.id)] = r;
                }
                if (r.feature_name && !rowsByName[r.feature_name]) {
                    rowsByName[r.feature_name] = r;
                }
            }

            var activeModelMap = Object.create(null);
            var modelIds = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs : [];
            for (var m = 0; m < modelIds.length; m++) {
                activeModelMap[String(modelIds[m])] = true;
            }

            var restored = [];
            var seenFeature = Object.create(null);
            var pushIfNew = function (item) {
                if (!item || restored.length >= MAX_PERSISTED_FEATURES) {
                    return;
                }
                var key = item.feature_name || item.original || String(item.id);
                if (!key || seenFeature[key]) {
                    return;
                }
                seenFeature[key] = true;
                restored.push(item);
            };

            // Match by ID on the loaded page first
            for (var p = 0; p < pendingIds.length; p++) {
                var liveById = rowsById[String(pendingIds[p])];
                if (liveById) {
                    pushIfNew(liveById);
                }
            }

            // Reconcile compact snapshots (prefer live row if present, else retain snapshot for multi-page selection)
            for (var s = 0; s < pendingSnaps.length; s++) {
                var snap = pendingSnaps[s];
                if (!snap) {
                    continue;
                }
                var live = typeof snap.id !== "undefined" && snap.id !== null ? rowsById[String(snap.id)] : null;
                if (!live && snap.feature_name) {
                    live = rowsByName[snap.feature_name] || null;
                }
                if (live) {
                    pushIfNew(live);
                } else {
                    var modelValid =
                        typeof snap.model_id === "undefined" ||
                        snap.model_id === null ||
                        modelIds.length === 0 ||
                        Boolean(activeModelMap[String(snap.model_id)]);
                    if (modelValid && snap.feature_name) {
                        pushIfNew(snap);
                    }
                }
            }

            this.selectedVariableImp = restored;
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.clearSelection();
                    for (var j = 0; j < restored.length; j++) {
                        this.$refs.variableImpTable.toggleRowSelection(restored[j], true);
                    }
                }
            });
            this.persistVarImpState();
        },
        cancelTableRequest() {
            this._tableSeq += 1;
            if (this._tableCancelSource) {
                this._tableCancelSource.cancel("Variable importance table request cancelled");
                this._tableCancelSource = null;
            }
        },
        cancelChartRequest() {
            this._chartSeq += 1;
            this._chartInFlightKey = "";
            if (this._chartCancelSource) {
                this._chartCancelSource.cancel("Variable importance chart request cancelled");
                this._chartCancelSource = null;
            }
        },
        buildChartCacheKey() {
            var models = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.join(",") : "";
            var outcomes = Array.isArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs)
                ? this.paginateVariableImpData.selectedOutcomeOptionsIDs.join(",")
                : "";
            return String(this.effectiveQueueId) + "|" + String(this.selectedFeatureSetId) + "|" + models + "|" + outcomes;
        },
        scheduleDirtyOrRefresh(preserveHydratedPagination) {
            this.selectedVariableImp = [];
            this._chartCacheKey = "";
            this._chartInFlightKey = "";
            this._rawChartRows = null;
            this.categoryStackData = EMPTY_CHART_DATA;
            this.totalChartFeatureCount = 0;
            this.visibleChartFeatureCount = 0;
            this.distinctChartModelCount = 0;

            if (preserveHydratedPagination !== true) {
                this._pendingFeatureIds = [];
                this._pendingFeatureSnapshots = [];
                this.paginateVariableImpData.page = 1;
                this.persistVarImpState();
            }

            if (this.$refs.variableImpTable) {
                this.$refs.variableImpTable.clearSelection();
            }

            if (this.isTabDisabled) {
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this.cancelTableRequest();
                this.cancelChartRequest();
                return;
            }
            this._debouncedRefresh();
        },
        deselectVariableImp(feature) {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = this.selectedVariableImp.filter((item) => {
                return item.feature_name !== feature.feature_name;
            });
            if (this.$refs.variableImpTable) {
                var liveRow = (this.displayVariableImportance || []).find(function (r) {
                    return r && (String(r.id) === String(feature.id) || r.feature_name === feature.feature_name);
                });
                this.$refs.variableImpTable.toggleRowSelection(liveRow || feature, false);
            }
            this.persistVarImpState();
        },
        clearSelectedFeatures() {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = [];
            if (this.$refs.variableImpTable) {
                this.$refs.variableImpTable.clearSelection();
            }
            this.persistVarImpState();
        },
        selectTopFeatures(maxCount) {
            var limit = typeof maxCount === "number" && maxCount > 0 ? maxCount : 3;
            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var seen = Object.create(null);
            var picked = [];
            for (var i = 0; i < rows.length; i++) {
                var entry = rows[i];
                if (!entry) {
                    continue;
                }
                var key = entry.feature_name || entry.original || String(entry.id);
                if (seen[key]) {
                    continue;
                }
                seen[key] = true;
                picked.push(entry);
                if (picked.length >= limit) {
                    break;
                }
            }
            if (picked.length === 0) {
                return;
            }
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = picked;
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.clearSelection();
                    for (var j = 0; j < picked.length; j++) {
                        this.$refs.variableImpTable.toggleRowSelection(picked[j], true);
                    }
                }
            });
            this.persistVarImpState();
        },
        handleVarImpSelection(selection) {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            const seen = Object.create(null);
            const uniqueSelection = [];
            for (var i = 0; i < selection.length; i++) {
                var entry = selection[i];
                if (!entry || seen[entry.feature_name]) {
                    continue;
                }
                seen[entry.feature_name] = true;
                uniqueSelection.push(entry);
            }
            this.selectedVariableImp = uniqueSelection;
            this.persistVarImpState();
        },
        handleOutcomeFilterChange() {
            this.paginateVariableImpData.page = 1;
            this._chartCacheKey = "";
            this._chartInFlightKey = "";
            this._rawChartRows = null;
            this.persistVarImpState();
            this.handleFetchVariableImp(true);
        },
        handleTableFilter() {
            this.paginateVariableImpData.page = 1;
            this.persistVarImpState();
            // Table sorting/filtering does NOT refetch the 100k chart dataset
            this.handleFetchVariableImp(false);
        },
        handlePaginationPageSizeChange(val) {
            this.paginateVariableImpData.page_size = val;
            this.paginateVariableImpData.page = 1;
            this.persistVarImpState();
            this.handleFetchVariableImp(false);
        },
        handlePaginationPageChange(val) {
            this.paginateVariableImpData.page = val;
            this.persistVarImpState();
            this.handleFetchVariableImp(false);
        },
        handleFetchVariableImp(allowChartRefresh, isPageClampRetry) {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                this.displayVariableImportance = [];
                this.paginateVariableImpData.total_items = 0;
                this.listLoading = false;
                return;
            }
            if (isPageClampRetry !== true) {
                this._didClampPageRetry = false;
            }

            this.cancelTableRequest();
            var source = axios.CancelToken.source();
            this._tableCancelSource = source;
            var reqSeq = this._tableSeq;

            this.listLoading = true;
            var query = Object.assign(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs,
                },
                this.paginateVariableImpData
            );

            getVariableImportance(query, { cancelToken: source.token })
                .then((response) => {
                    if (reqSeq !== this._tableSeq) {
                        return;
                    }
                    this._tableCancelSource = null;
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        var total = Number(response.data.total) || 0;
                        var maxPage = Math.max(1, Math.ceil(total / (this.paginateVariableImpData.page_size || 20)));
                        if (total > 0 && this.paginateVariableImpData.page > maxPage && !this._didClampPageRetry) {
                            this._didClampPageRetry = true;
                            this.paginateVariableImpData.page = maxPage;
                            this.persistVarImpState();
                            this.handleFetchVariableImp(allowChartRefresh, true);
                            return;
                        }

                        this.displayVariableImportance = rows;
                        this.paginateVariableImpData.total_items = total;
                        this.restorePendingFeatureSelection();

                        // Only load the full 100k chart dataset when the user is actually on the chart tab
                        if (allowChartRefresh !== false && this.activeChartTab === "variable_importance_chart") {
                            this.ensureChartDataLoaded();
                        }
                    } else {
                        console.log(response ? response.data : null);
                    }
                    this.listLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._tableSeq) {
                        return;
                    }
                    this._tableCancelSource = null;
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.listLoading = false;
                });
        },
        ensureChartDataLoaded() {
            var nextKey = this.buildChartCacheKey();
            if (this._chartCacheKey === nextKey && Array.isArray(this._rawChartRows)) {
                this.rebuildChartFromCache();
                return;
            }
            if (this._chartInFlightKey === nextKey && this._chartCancelSource) {
                return;
            }
            this.prepareDataForChart(nextKey);
        },
        prepareDataForChart(cacheKey) {
            var targetKey = cacheKey || this.buildChartCacheKey();
            this.cancelChartRequest();
            var source = axios.CancelToken.source();
            this._chartCancelSource = source;
            this._chartInFlightKey = targetKey;
            var reqSeq = this._chartSeq;

            this.chartLoading = true;
            getVariableImportance(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs,
                    selectedOutcomeOptionsIDs: this.paginateVariableImpData.selectedOutcomeOptionsIDs,
                    page: 1,
                    page_size: 100000,
                    sort: false,
                    sort_by: "score_perc",
                    total_items: 100000,
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._chartSeq) {
                        return;
                    }
                    this._chartCancelSource = null;
                    this._chartInFlightKey = "";
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        this._rawChartRows = Object.freeze(rows);
                        this._chartCacheKey = targetKey;
                        this.rebuildChartFromCache();
                    }
                    this.chartLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._chartSeq) {
                        return;
                    }
                    this._chartCancelSource = null;
                    this._chartInFlightKey = "";
                    console.error("Error fetching variable importance:", error);
                    this.$message({
                        message: "Error fetching variable importance data.",
                        type: "error",
                    });
                    this.chartLoading = false;
                });
        },
        /**
         * O(N) mean-aggregated builder using Object.create(null) maps.
         * Fixes multi-model overwrite bug where later models clobbered earlier model scores.
         */
        rebuildChartFromCache() {
            var rows = Array.isArray(this._rawChartRows) ? this._rawChartRows : [];
            if (rows.length === 0) {
                this.totalChartFeatureCount = 0;
                this.visibleChartFeatureCount = 0;
                this.distinctChartModelCount = 0;
                this.categoryStackData = EMPTY_CHART_DATA;
                return;
            }

            // O(1) lookup map from drm_id -> class_original
            var outcomeLabelMap = Object.create(null);
            var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
            for (var o = 0; o < opts.length; o++) {
                if (opts[o] && typeof opts[o].id !== "undefined") {
                    outcomeLabelMap[String(opts[o].id)] = opts[o].class_original || "Overall";
                }
            }

            var distinctModels = Object.create(null);
            var distinctModelCount = 0;
            for (var m = 0; m < rows.length; m++) {
                var r0 = rows[m];
                if (!r0) {
                    continue;
                }
                var mKey = String(r0.model_id || r0.model_internal_id || "model");
                if (!distinctModels[mKey]) {
                    distinctModels[mKey] = true;
                    distinctModelCount += 1;
                }
            }
            this.distinctChartModelCount = distinctModelCount;

            var groupBy = distinctModelCount <= 1 && this.chartGroupBy === "model" ? "class" : this.chartGroupBy;

            // Accumulate sum & count per (feature, seriesName) so multi-model values compute MEAN instead of overwriting
            var aggMap = Object.create(null);
            var seriesOrder = [];
            var seriesSeen = Object.create(null);
            var breakdownMap = Object.create(null);

            for (var i = 0; i < rows.length; i++) {
                var item = rows[i];
                if (!item) {
                    continue;
                }
                var feature = item.original || item.feature_name || "Unknown";
                var score = parseFloat(item.score_perc);
                if (!isFinite(score)) {
                    score = 0;
                }

                var drmKey = String(item.drm_id);
                var className = item.class_original || outcomeLabelMap[drmKey] || (item.drm_id === 0 || drmKey === "0" ? "Overall" : "Class " + drmKey);
                var modelLabel = item.model_internal_id
                    ? (item.model_id ? item.model_internal_id + " (#" + item.model_id + ")" : String(item.model_internal_id))
                    : "Model #" + String(item.model_id || "");

                var seriesName = groupBy === "model" ? modelLabel : className;

                if (!seriesSeen[seriesName]) {
                    seriesSeen[seriesName] = true;
                    seriesOrder.push(seriesName);
                }

                if (!aggMap[feature]) {
                    aggMap[feature] = Object.create(null);
                }
                if (!aggMap[feature][seriesName]) {
                    aggMap[feature][seriesName] = { sum: 0, count: 0 };
                }
                aggMap[feature][seriesName].sum += score;
                aggMap[feature][seriesName].count += 1;

                if (!breakdownMap[feature]) {
                    breakdownMap[feature] = [];
                }
                breakdownMap[feature].push({
                    label: modelLabel + " · " + className,
                    score: score,
                });
            }

            // Compute total mean score per feature and sort descending (highest importance at top with yAxis.inverse = true)
            var featureNames = Object.keys(aggMap);
            var featureTotals = Object.create(null);
            for (var f = 0; f < featureNames.length; f++) {
                var fname = featureNames[f];
                var bySeries = aggMap[fname];
                var totalMean = 0;
                var sKeys = Object.keys(bySeries);
                for (var sk = 0; sk < sKeys.length; sk++) {
                    var bucket = bySeries[sKeys[sk]];
                    totalMean += bucket.count > 0 ? bucket.sum / bucket.count : 0;
                }
                featureTotals[fname] = totalMean;
            }

            featureNames.sort(function (a, b) {
                var diff = featureTotals[b] - featureTotals[a];
                if (diff !== 0) {
                    return diff;
                }
                return a < b ? -1 : a > b ? 1 : 0;
            });

            this.totalChartFeatureCount = featureNames.length;
            var limit = this.chartTopN > 0 ? Math.min(this.chartTopN, featureNames.length) : featureNames.length;
            var yAxisData = featureNames.slice(0, limit);
            this.visibleChartFeatureCount = yAxisData.length;

            // O(1) feature index map
            var visibleBreakdown = Object.create(null);
            for (var v = 0; v < yAxisData.length; v++) {
                var vf = yAxisData[v];
                var entries = breakdownMap[vf] ? breakdownMap[vf].slice() : [];
                entries.sort(function (a, b) {
                    return b.score - a.score;
                });
                visibleBreakdown[vf] = entries;
            }

            var series = seriesOrder.map(function (sName) {
                var dataArr = new Array(yAxisData.length);
                for (var idx = 0; idx < yAxisData.length; idx++) {
                    var feat = yAxisData[idx];
                    var b = aggMap[feat] && aggMap[feat][sName];
                    var meanVal = b && b.count > 0 ? Math.round((b.sum / b.count) * 100) / 100 : 0;
                    dataArr[idx] = meanVal;
                }
                return {
                    name: sName,
                    type: "bar",
                    stack: "total",
                    data: dataArr,
                };
            });

            this.categoryStackData = Object.freeze({
                yAxis: {
                    type: "category",
                    inverse: true,
                    data: yAxisData,
                },
                series: series,
                breakdownByFeature: visibleBreakdown,
                groupBy: groupBy,
            });
        },
        tableVariableImpClass({ row }) {
            if (row.score_perc > 50) {
                return "success-row";
            } else if (row.t_auc < 0.2) {
                return "warning-row";
            }
            return "";
        },
        // Export all features for selected models in Excel table
        downloadTable() {
            this.downloadLoading = true;

            getVariableImportance({
                pqid: this.selectedQueueID,
                resampleID: this.selectedFeatureSetId,
                modelsID: this.selectedModelsIDs,
                selectedOutcomeOptionsIDs: this.selectedOutcomeOptions.map((item) => item.id),
                page: 1,
                page_size: 100000,
                sort: false,
                sort_by: "score_perc",
                total_items: 100000,
            })
                .then((response) => {
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        return import("@/vendor/Export2Excel").then((excel) => {
                            const filterVal = ["model_id", "model_internal_id", "original", "score_perc", "score_no"];
                            const tHeader = ["model_id", "model_name", "feature", "score_percentage", "score_numeric"];

                            const seenModels = Object.create(null);
                            const uniqueModels = [];
                            for (var i = 0; i < rows.length; i++) {
                                var mName = rows[i] && rows[i].model_internal_id;
                                if (mName && !seenModels[mName]) {
                                    seenModels[mName] = true;
                                    uniqueModels.push(mName);
                                }
                            }

                            excel.export_json_to_excel(
                                tHeader,
                                this.formatJson(filterVal, rows),
                                "varImp_resampleID_" + this.selectedFeatureSetId + "_" + uniqueModels.join("_")
                            );
                            this.downloadLoading = false;
                        });
                    }
                    this.downloadLoading = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.downloadLoading = false;
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "submitted") {
                        return parseTime(v[j]);
                    }
                    return v[j];
                })
            );
        },
    },
    watch: {
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (active) {
                this.syncChartRouteQuery();
            }
            if (active && this._isDirty && !this.isTabDisabled) {
                this._isDirty = false;
                this.handleFetchVariableImp(true);
                if (this.activeChartTab === "variable_importance_chart") {
                    this.ensureChartDataLoaded();
                }
            }
        },
        activeChartTab(nextTab) {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
                this.syncChartRouteQuery();
            }
            if (nextTab === "variable_importance_chart" && !this.isTabDisabled && this._isViewActive) {
                this.ensureChartDataLoaded();
            }
        },
        chartTopN() {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
            }
        },
        chartGroupBy() {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
            }
        },
        isMobile() {
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.doLayout();
                }
            });
        },
        /** Watch for model selection change (gated by active-tab dirty flag + 250ms debounce) */
        selectedModelsIDs(newVal) {
            var prevSig = this._lastModelsSig;
            var nextSig = arraySig(newVal);
            if (nextSig === prevSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            var preserveHydrated = !prevSig || !nextSig;
            this.scheduleDirtyOrRefresh(preserveHydrated);
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this.hydrateVarImpState(false);
            this.syncChartRouteQuery();
            this.scheduleDirtyOrRefresh(true);
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.syncChartRouteQuery();
                this.scheduleDirtyOrRefresh(true);
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.filter-and-tags-container {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-sizing: border-box;
}

.selected-features-bar {
    margin-top: 10px;
    padding: 8px 10px;
    background-color: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 8px;
}

.selected-features-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;

    .selected-count-pill {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 999px;
        background-color: #dcfce7;
        color: #166534;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.3;

        &.is-over-limit {
            background-color: #fef3c7;
            color: #92400e;
        }
    }

    .clear-features-btn {
        padding: 0 4px;
        font-size: 12px;
        font-weight: 600;
        color: #475569;

        &:hover {
            color: #dc2626;
        }
    }
}

.feature-tag-container {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    overflow: auto;

    .el-tag {
        margin: 0;
    }
}

.filter-form {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    width: 100%;

    /deep/ .el-form-item {
        margin-bottom: 0;
        margin-right: 0;
        max-width: 100%;
    }
}

.var-imp-table-wrap {
    margin-top: 10px;
}

.var-imp-table {
    min-height: 0;
    border-radius: 8px;
    overflow: hidden;

    /deep/ th.el-table__cell,
    /deep/ th {
        background-color: #f8fafc;
        color: #475569;
        font-size: 11.5px;
        font-weight: 600;
        padding: 6px 0;
    }

    /deep/ td.el-table__cell,
    /deep/ td {
        padding: 5px 0;
        font-size: 12px;
    }

    /deep/ .el-table__empty-block {
        min-height: 88px;
    }
}

.cell-model-code {
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 11.5px;
    color: #334155;
}

.feature-name-ellipsis {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: #0f172a;
}

.pagination-container {
    margin-top: 10px;
}

.varimp-empty-prompt {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px;
    background-color: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    color: #334155;

    &.is-warning {
        background-color: #fffbeb;
        border-color: #fcd34d;

        .prompt-icon {
            color: #d97706;
            background-color: #fef3c7;
        }
    }

    .prompt-body {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        flex: 1 1 240px;
        min-width: 0;
    }

    .prompt-icon {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 17px;
        color: #2563eb;
        background-color: #eff6ff;
    }

    .prompt-copy {
        min-width: 0;
    }

    .prompt-title {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.35;
    }

    .prompt-desc {
        margin-top: 2px;
        font-size: 12px;
        color: #64748b;
        line-height: 1.4;
    }

    .prompt-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }
}

.varimp-chart-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-bottom: 10px;
    padding: 6px 10px;
    background-color: #f8fafc;
    border: 1px solid #e6e8f0;
    border-radius: 8px;

    .toolbar-control {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    .toolbar-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
    }

    .toolbar-note {
        margin-left: auto;
        font-size: 11.5px;
        color: #64748b;
    }
}

.varimp-chart-surface {
    min-height: 260px;
    background: #ffffff;
    border: 1px solid #e6e8f0;
    border-radius: 8px;
    padding: 8px;
    box-sizing: border-box;
}

@media only screen and (max-width: 1199px) {
    .varimp-table-col {
        margin-bottom: 12px;
    }
    .varimp-chart-col {
        margin-bottom: 0;
    }
}

@media only screen and (max-width: 767px) {
    .varimp-table-col {
        margin-bottom: 10px;
    }
    .var-imp-table {
        min-height: 0;
    }
    .varimp-empty-prompt {
        padding: 12px 14px;

        .prompt-actions {
            width: 100%;

            .el-button {
                width: 100%;
            }
        }
    }
    .varimp-chart-toolbar .toolbar-note {
        margin-left: 0;
        width: 100%;
    }
    .filter-form {
        gap: 6px;
        /deep/ .el-form-item.filter-select-item {
            flex: 1 1 calc(50% - 3px);
            min-width: 130px;
            .el-form-item__label {
                padding: 0 0 2px;
                line-height: 1.25;
                font-size: 12px;
            }
            .el-form-item__content,
            .el-select {
                width: 100%;
            }
        }
        /deep/ .el-form-item.filter-inline-action {
            width: auto;
            flex: 0 0 auto;
        }
        /deep/ .el-form-item.filter-export-item {
            margin-left: auto;
        }
    }
}
</style>
