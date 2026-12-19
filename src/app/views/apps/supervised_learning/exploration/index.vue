<template>
    <div class="app-container">
        <div class="exploration-context-bar">
            <div class="context-bar-top">
                <div class="context-title-block">
                    <h2 class="context-heading">{{ $t("views.apps.supervised_learning.exploration.header.title") }}</h2>
                    <p class="context-subtitle">
                        {{ $t("views.apps.supervised_learning.exploration.header.subtitle") }}
                    </p>
                </div>
                <div class="header-badges">
                    <span v-if="hasSelectedQueue" class="context-pill is-mode">
                        <i class="el-icon-data-analysis" aria-hidden="true"></i>
                        <span>{{ outcomeModeLabel }}</span>
                    </span>
                    <el-tooltip placement="top" v-if="selectedQueueID">
                        <div slot="content">{{ $t("views.apps.supervised_learning.exploration.header.copy_tooltip", { action: $t("globals.buttons.copy"), label: $t("views.apps.supervised_learning.exploration.header.selected_queue"), value: selectedQueueID }) }}</div>
                        <button type="button" class="context-pill is-queue" @click="copyToClipboard(selectedQueueID, $event)">
                            <i class="el-icon-collection-tag" aria-hidden="true"></i>
                            <span>{{ $t("views.apps.supervised_learning.exploration.header.queue_pill", { id: selectedQueueID }) }}</span>
                        </button>
                    </el-tooltip>
                    <el-tooltip placement="top" v-if="selectedFeatureSetId > 0">
                        <div slot="content">{{ $t("views.apps.supervised_learning.exploration.header.copy_tooltip", { action: $t("globals.buttons.copy"), label: $t("views.apps.supervised_learning.exploration.header.selected_dataset"), value: selectedFeatureSetId }) }}</div>
                        <button type="button" class="context-pill is-split" @click="copyToClipboard(selectedFeatureSetId, $event)">
                            <i class="el-icon-files" aria-hidden="true"></i>
                            <span>{{ $t("views.apps.supervised_learning.exploration.header.split_pill", { id: selectedFeatureSetId }) }}</span>
                        </button>
                    </el-tooltip>
                    <el-tooltip placement="top" v-if="selectedModelsIDs.length > 0">
                        <div slot="content">{{ $t("views.apps.supervised_learning.exploration.header.copy_ids_tooltip", { action: $t("globals.buttons.copy"), ids: selectedModelsIDs.join(", ") }) }}</div>
                        <button type="button" class="context-pill is-models" @click="copyToClipboard(JSON.stringify(selectedModelsIDs), $event)">
                            <i class="el-icon-cpu" aria-hidden="true"></i>
                            <span>{{ $tc("views.apps.supervised_learning.exploration.header.models_selected", selectedModelsIDs.length, { count: selectedModelsIDs.length }) }}</span>
                        </button>
                    </el-tooltip>
                    <span v-else-if="selectedFeatureSetId > 0" class="context-pill is-neutral">
                        {{ $tc("views.apps.supervised_learning.exploration.header.models_selected", 0, { count: 0 }) }}
                    </span>
                    <help-tooltip
                        v-if="hasSelectedQueue && !loadError"
                        :content="$t('views.apps.supervised_learning.exploration.header.clone_tweak_tooltip')"
                        :aria-label="$t('views.apps.supervised_learning.exploration.header.clone_tweak')"
                        placement="top"
                        :max-width="280"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="mini"
                            plain
                            icon="el-icon-document-copy"
                            :loading="cloningQueue"
                            :disabled="cloningQueue"
                            @click="handleCloneAndTweak"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.header.clone_tweak") }}
                        </el-button>
                    </help-tooltip>
                    <el-button
                        v-if="hasSelectedQueue && !loadError"
                        size="mini"
                        type="primary"
                        plain
                        icon="el-icon-document"
                        :disabled="selectedFeatureSetId < 1"
                        @click="manuscriptDialogVisible = true"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.header.manuscript_report") }}
                    </el-button>
                </div>
            </div>

            <div v-if="hasSelectedQueue" class="context-bar-controls">
                <div class="control-group">
                    <label class="control-label">{{ $t("views.apps.supervised_learning.exploration.controls.outcome_label") }}</label>
                    <el-select
                        class="header-select"
                        v-model="selectedOutcomeOptionsIDs"
                        collapse-tags
                        size="small"
                        multiple
                        :placeholder="$t('views.apps.supervised_learning.exploration.controls.outcome_placeholder')"
                        @change="handleOutcomeSelectionChange"
                    >
                        <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="$t('views.apps.supervised_learning.exploration.controls.outcome_option', { name: getOutcomeOptionLabel(item) })" :value="item.id">
                        </el-option>
                    </el-select>
                </div>
                <div class="control-group">
                    <label class="control-label">{{ $t("views.apps.supervised_learning.exploration.controls.performance_label") }}</label>
                    <el-select
                        class="header-select"
                        v-model="jobDetailsData.performance"
                        multiple
                        filterable
                        collapse-tags
                        size="small"
                        :loading="explorationLoading"
                        :placeholder="$t('globals.performanceVariables.placeholder')"
                    >
                        <el-option v-for="item in jobDetailsData.performaceVariables" :key="item" :value="item" :label="getPerformanceVariableTitle(item)">
                            <span>{{ getPerformanceVariableTitle(item) }}</span>
                        </el-option>
                    </el-select>
                </div>
            </div>
        </div>

        <div v-if="!hasSelectedQueue" class="exploration-state-alert">
            <el-alert
                type="warning"
                :title="$t('views.apps.supervised_learning.exploration.alerts.no_queue_title')"
                show-icon
                :closable="false"
            >
                <div class="alert-body-content">
                    <span>{{ $t("views.apps.supervised_learning.exploration.alerts.no_queue_description") }}</span>
                    <div class="alert-action-row">
                        <el-button type="primary" size="small" icon="el-icon-back" @click="goToDashboard">
                            {{ $t("views.apps.supervised_learning.exploration.alerts.go_to_dashboard") }}
                        </el-button>
                    </div>
                </div>
            </el-alert>
        </div>

        <div v-else-if="loadError" class="exploration-state-alert">
            <el-alert
                type="error"
                :title="$t('views.apps.supervised_learning.exploration.alerts.load_error_title')"
                show-icon
                :closable="false"
            >
                <div class="alert-body-content">
                    <span>{{ loadError }}</span>
                    <div class="alert-action-row">
                        <el-button type="primary" size="small" icon="el-icon-back" @click="goToDashboard">
                            {{ $t("views.apps.supervised_learning.exploration.alerts.back_to_dashboard") }}
                        </el-button>
                    </div>
                </div>
            </el-alert>
        </div>

        <div v-else-if="showInitialSkeleton" class="exploration-skeleton-stack">
            <pandora-skeleton variant="table" :rows="4" :columns="6" :aria-label="$t('globals.page_loading')" />
            <pandora-skeleton variant="panel" :rows="4" :aria-label="$t('globals.page_loading')" />
        </div>

        <div v-else class="exploration-stage-wrap">
            <div v-if="explorationLoading" class="pandora-refresh-overlay" role="status" aria-live="polite">
                <span class="pandora-refresh-pill">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("globals.page_loading") }}</span>
                </span>
            </div>
            <div :class="{ 'pandora-stage-refreshing': explorationLoading }">
                <div v-if="tabMapOptions.length <= 1" class="exploration-single-pane">
                    <keep-alive>
                        <tab-pane
                            v-if="tabMapOptions.length === 1"
                            :currentView="tabMapOptions[0].key"
                            :jobDetailsData="jobDetailsData"
                            :outcomeMode="outcomeMode"
                            @refresh-queue="getDatasetResamples"
                            @external-cohort-complete="handleExternalCohortComplete"
                        ></tab-pane>
                    </keep-alive>
                </div>
                <el-tabs v-else v-model="activeTabName" type="border-card" class="tab-container">
                    <el-tab-pane v-for="item in tabMapOptions" :label="$t(item.labelKey)" :key="item.key" :name="item.key" :disabled="isTabDisabled(item)">
                        <span slot="label">
                            <i :class="item.icon"></i>
                            {{ $t(item.labelKey) }}
                        </span>
                        <keep-alive>
                            <tab-pane
                                v-if="activeTabName == item.key"
                                :currentView="item.key"
                                :jobDetailsData="jobDetailsData"
                                :outcomeMode="outcomeMode"
                                @refresh-queue="getDatasetResamples"
                                @external-cohort-complete="handleExternalCohortComplete"
                            ></tab-pane>
                            <!-- inactive components will be cached! -->
                        </keep-alive>
                    </el-tab-pane>
                </el-tabs>
            </div>
        </div>

        <manuscript-modal
            :visible.sync="manuscriptDialogVisible"
            :queueID="selectedQueueID"
            :resampleID="selectedFeatureSetId"
            :modelsIDs="selectedModelsIDs"
            :externalCohortResult="lastExternalCohortResult"
        ></manuscript-modal>
    </div>
</template>
<script>
import axios from "axios";
import clipboard from "@/utils/clipboard";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt, parseIntList } from "@/utils/viewState";
import { cloneAndTweakQueue } from "@/utils/cloneQueueAction";
import { dismissAllTooltips } from "@/utils/tooltipGuard";

import { fetchQueueExplorationDetails as ApiFetchQueueExplorationDetails } from "@/api/backend";

import tabPane from "./components/tabPane";
import ManuscriptModal from "./components/ManuscriptModal";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";

function createEmptyJobDetailsData() {
    return {
        // Returned from server
        resamplesList: [],
        modelsList: [],
        queueDetails: {},
        performaceVariables: [],
        // In the JS
        resampleModels: [],
        // Array of selected performaceVariables
        performance: []
    };
}

function patchQueueSessionState(queueId, patch) {
    if (!queueId || !patch || typeof patch !== "object") {
        return;
    }
    var scope = "exp:q" + String(queueId);
    var existing = readSessionState(scope, {});
    var base = existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
    writeSessionState(scope, Object.assign({}, base, patch));
}

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function queryToCsv(val) {
    if (Array.isArray(val)) {
        return val.join(",");
    }
    return val;
}

export default {
    name: "exploration",
    components: { tabPane, ManuscriptModal },
    data() {
        return {
            explorationLoading: true,
            loadError: "",
            cloningQueue: false,
            manuscriptDialogVisible: false,
            lastExternalCohortResult: null,
            tabMapOptions: [
                { labelKey: "views.apps.supervised_learning.exploration.tabs.datasets", key: "datasetsTab", icon: "el-icon-date", restriction: ["jobDetailsData", "resamplesList"] }
            ],

            initialMeasurements: [],

            jobDetailsData: createEmptyJobDetailsData()
        };
    },
    computed: {
        hasSelectedQueue() {
            return Boolean(this.selectedQueueID && String(this.selectedQueueID).trim() !== "");
        },
        hasLoadedExplorationData() {
            return Boolean(
                this.jobDetailsData &&
                    Array.isArray(this.jobDetailsData.resamplesList) &&
                    this.jobDetailsData.resamplesList.length > 0
            );
        },
        showInitialSkeleton() {
            return Boolean(this.explorationLoading && !this.hasLoadedExplorationData);
        },
        outcomeMode() {
            var qd = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails : null;
            var selMode = qd && qd.selectedOptions && qd.selectedOptions.outcomeMode ? String(qd.selectedOptions.outcomeMode) : "";
            if (selMode === "regression" || selMode === "survival" || selMode === "classification") {
                return selMode;
            }
            var resamples = this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList : [];
            if (resamples.length > 0 && resamples[0]) {
                var pType = Number(resamples[0].problemType);
                if (pType === 4) {
                    return "survival";
                }
                if (pType === 2) {
                    return "regression";
                }
            }
            return "classification";
        },
        outcomeModeLabel() {
            if (this.outcomeMode === "survival") {
                return this.$t("views.apps.supervised_learning.exploration.outcome_modes.survival");
            }
            if (this.outcomeMode === "regression") {
                return this.$t("views.apps.supervised_learning.exploration.outcome_modes.regression");
            }
            return this.$t("views.apps.supervised_learning.exploration.outcome_modes.classification");
        },
        activeTabName: {
            get() {
                return this.$store.getters.pandoraExplorationActiveTabName;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationnActiveTabName", value);
            },
        },
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            },
        },
        lastLoadedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationLastLoadedQueueID;
            },
            set(value) {
                this.$store.dispatch("setPandoraExplorationLastLoadedQueueID", value);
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
    },
    created() {
        this._loadedQueueID = null;
        this._activeQueueID = null;
        this._reqSeq = 0;
        this._cancelSource = null;
        this._hasMounted = false;
        this._isActiveView = false;
        this._isHydratingState = false;
        this._didRetryInvalidOutcomes = false;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._hasMounted = true;
        this._isActiveView = true;
        this.resolveQueueFromRoute();
        this.resetExploration();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this._isActiveView = true;
        if (this._hasMounted) {
            this._hasMounted = false;
            return;
        }
        this.resolveQueueFromRoute();
        if (!this.hasSelectedQueue) {
            this._activeQueueID = null;
            this._loadedQueueID = null;
            this.loadError = "";
            this.explorationLoading = false;
            return;
        }
        // Preserve scroll, selected models & cached charts when hopping back to the same loaded queue
        if (this._loadedQueueID !== null && String(this.selectedQueueID) === String(this._loadedQueueID) && !this.loadError) {
            this.syncExplorationRouteQuery(this._loadedQueueID);
            return;
        }
        this.resetExploration();
    },
    deactivated() {
        dismissAllTooltips();
        this._hasMounted = false;
        this._isActiveView = false;
    },
    beforeDestroy() {
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
    },
    methods: {
        isOnExplorationRoute() {
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            return p === EXPLORATION_ROUTE_PATH;
        },
        goToDashboard() {
            if (this.$router) {
                this.$router.push({ path: "/dashboard" });
            }
        },
        handleCloneAndTweak: function () {
            if (!this.hasSelectedQueue || this.cloningQueue) {
                return;
            }
            this.cloningQueue = true;
            var self = this;
            cloneAndTweakQueue({
                queueID: this.selectedQueueID,
                router: this.$router,
                store: this.$store,
                message: this.$message,
            })
                .then(function () {
                    self.cloningQueue = false;
                })
                .catch(function () {
                    self.cloningQueue = false;
                });
        },
        resolveQueueFromRoute() {
            var rawQueue = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            var urlQueueId = parsePositiveInt(rawQueue);
            if (urlQueueId !== null && String(urlQueueId) !== String(this.selectedQueueID || "")) {
                this.selectedQueueID = urlQueueId;
            }
            return urlQueueId;
        },
        syncExplorationRouteQuery(queueId) {
            if (!this._isActiveView || !this.isOnExplorationRoute()) {
                return;
            }
            var qid = queueId || this.selectedQueueID;
            if (!qid) {
                return;
            }
            var outcomeIds = Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                ? this.selectedOutcomeOptionsIDs
                : [0];
            var outcomeParam = outcomeIds
                .map(function (id) {
                    return String(id);
                })
                .join(",");
            replaceRouteQuery(
                this.$router,
                this.$route,
                {
                    queue: String(qid),
                    outcome: outcomeParam,
                },
                {
                    outcome: "0",
                }
            );
        },
        prepareDatasetsTabForQueueSwitch() {
            var stack = Array.isArray(this.$children) ? this.$children.slice() : [];
            while (stack.length > 0) {
                var child = stack.shift();
                if (!child) {
                    continue;
                }
                if (child.$options && child.$options.name === "datasetsTab" && typeof child.resetForQueueSwitch === "function") {
                    child.resetForQueueSwitch();
                }
                if (Array.isArray(child.$children) && child.$children.length > 0) {
                    stack = stack.concat(child.$children);
                }
            }
        },
        resetExploration() {
            this._loadedQueueID = null;
            this.loadError = "";
            this._didRetryInvalidOutcomes = false;

            if (!this.hasSelectedQueue) {
                this._activeQueueID = null;
                this.explorationLoading = false;
                if (this._cancelSource) {
                    this._cancelSource.cancel("No queue selected");
                    this._cancelSource = null;
                }
                return;
            }

            var currentQid = String(this.selectedQueueID);
            this._activeQueueID = currentQid;
            var prevLoadedQid = String(this.lastLoadedQueueID || "");
            var savedQueueState = readSessionState("exp:q" + currentQid, null);
            var hasSavedState = savedQueueState !== null && typeof savedQueueState === "object" && !Array.isArray(savedQueueState);

            var query = this.$route && this.$route.query ? this.$route.query : {};
            var urlQueueId = parsePositiveInt(firstQueryScalar(query.queue));
            var urlMatchesCurrentQueue = urlQueueId !== null && String(urlQueueId) === currentQid;

            var urlSplit = parsePositiveInt(firstQueryScalar(query.split));
            var rawUrlModels = queryToCsv(query.models);
            var urlModelsIsNone = rawUrlModels === "none";
            var urlModelsParsed = !urlModelsIsNone ? parseIntList(rawUrlModels, false) : null;
            var urlHasExplicitModels = urlModelsIsNone || (urlModelsParsed !== null && urlModelsParsed.length > 0);
            var urlOutcomeParsed = parseIntList(queryToCsv(query.outcome), true);
            var urlHasExplicitOutcome = urlOutcomeParsed !== null && urlOutcomeParsed.length > 0;
            var urlHasExplicitSplitOrModels = urlSplit !== null || urlHasExplicitModels;

            var isFirstMount = typeof this.jobDetailsData.queueDetails.id === "undefined";
            var isSameQueueInMemory = !isFirstMount && String(this.jobDetailsData.queueDetails.id) === currentQid;
            var isSameQueueAsVuex = prevLoadedQid !== "" && prevLoadedQid === currentQid;

            // Clear stale in-memory rows and child queue tracking when switching away from a different loaded queue
            if (!isSameQueueInMemory) {
                this.prepareDatasetsTabForQueueSwitch();
            }
            if (!isFirstMount && !isSameQueueInMemory) {
                this.jobDetailsData = createEmptyJobDetailsData();
            }

            var isSameQueueReload = isFirstMount && (isSameQueueAsVuex || hasSavedState || urlHasExplicitSplitOrModels);
            var shouldHydrate = isSameQueueReload || isSameQueueInMemory || hasSavedState || urlHasExplicitSplitOrModels || urlHasExplicitOutcome;

            this._isHydratingState = true;

            if (shouldHydrate) {
                // Hydrate selectedFeatureSetId: URL -> sessionStorage -> (existing Vuex if same queue) -> 0
                var nextSplit = 0;
                if (urlSplit !== null) {
                    nextSplit = urlSplit;
                } else if (hasSavedState && parsePositiveInt(savedQueueState.split) !== null) {
                    nextSplit = parsePositiveInt(savedQueueState.split);
                } else if ((isSameQueueAsVuex || isSameQueueInMemory) && parsePositiveInt(this.selectedFeatureSetId) !== null) {
                    nextSplit = parsePositiveInt(this.selectedFeatureSetId);
                }
                this.selectedFeatureSetId = nextSplit;

                // Hydrate selectedModelsIDs: URL ("none" or numeric list) -> sessionStorage -> (existing Vuex if same queue) -> []
                var nextModels = [];
                if (urlModelsIsNone) {
                    nextModels = [];
                    patchQueueSessionState(currentQid, {
                        modelsExplicitlyCleared: true,
                        models: [],
                    });
                } else if (urlModelsParsed !== null && urlModelsParsed.length > 0) {
                    nextModels = urlModelsParsed.slice();
                } else if (hasSavedState && savedQueueState.modelsExplicitlyCleared === true) {
                    nextModels = [];
                } else if (hasSavedState && Array.isArray(savedQueueState.models) && savedQueueState.models.length > 0) {
                    nextModels = savedQueueState.models
                        .map(function (m) {
                            return parsePositiveInt(m);
                        })
                        .filter(function (m) {
                            return m !== null;
                        });
                } else if ((isSameQueueAsVuex || isSameQueueInMemory) && Array.isArray(this.selectedModelsIDs) && this.selectedModelsIDs.length > 0) {
                    nextModels = this.selectedModelsIDs
                        .map(function (m) {
                            return parsePositiveInt(m);
                        })
                        .filter(function (m) {
                            return m !== null;
                        });
                }
                this.selectedModelsIDs = nextModels;

                // Hydrate selectedOutcomeOptionsIDs: URL -> sessionStorage -> (existing Vuex if same queue) -> [0]
                var nextOutcomes = [0];
                if (urlHasExplicitOutcome) {
                    nextOutcomes = urlOutcomeParsed.slice();
                } else if (hasSavedState && Array.isArray(savedQueueState.outcome) && savedQueueState.outcome.length > 0) {
                    nextOutcomes = savedQueueState.outcome
                        .map(function (id) {
                            return Number(id);
                        })
                        .filter(function (id) {
                            return isFinite(id) && id >= 0 && Math.floor(id) === id;
                        });
                    if (nextOutcomes.length === 0) {
                        nextOutcomes = [0];
                    }
                } else if ((isSameQueueAsVuex || isSameQueueInMemory) && Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0) {
                    nextOutcomes = this.selectedOutcomeOptionsIDs.slice();
                }
                if (nextOutcomes.length > 1 && nextOutcomes.some(function (id) { return Number(id) === 0; })) {
                    nextOutcomes = nextOutcomes.filter(function (id) {
                        return Number(id) !== 0;
                    });
                }
                this.selectedOutcomeOptionsIDs = nextOutcomes;

                // Hydrate jobDetailsData.performance from per-tab sessionStorage if available
                if (hasSavedState && Array.isArray(savedQueueState.performance) && savedQueueState.performance.length > 0) {
                    this.jobDetailsData.performance = savedQueueState.performance.filter(function (item) {
                        return typeof item === "string" && item.length > 0;
                    });
                }

                if (!this.activeTabName) {
                    this.activeTabName = "datasetsTab";
                }
            } else {
                // Switching to a genuinely different queue without URL/session state for it
                this.selectedFeatureSetId = 0;
                this.selectedModelsIDs = [];
                this.selectedOutcomeOptionsIDs = [0];
                this.jobDetailsData.performance = [];
                this.activeTabName = "datasetsTab";

                if (this._isActiveView && this.isOnExplorationRoute()) {
                    if (isFirstMount && urlMatchesCurrentQueue) {
                        // Preserve deep-linked tab/chart/view on first-mount URL (e.g. ?queue=6&tab=summaryTab)
                        replaceRouteQuery(this.$router, this.$route, {
                            queue: currentQid,
                            split: "",
                            models: "",
                            outcome: "",
                        });
                    } else {
                        replaceRouteQuery(this.$router, this.$route, {
                            queue: currentQid,
                            split: "",
                            models: "",
                            tab: "",
                            chart: "",
                            view: "",
                            outcome: "",
                        });
                    }
                }
            }

            this.$nextTick(() => {
                this._isHydratingState = false;
                this.getDatasetResamples(false);
            });
        },
        handleOutcomeSelectionChange(val) {
            var list = Array.isArray(val) ? val.slice() : [];
            var nextList = list;
            if (list.length === 0) {
                nextList = [0];
            } else if (list.length > 1 && Number(list[list.length - 1]) === 0) {
                // User explicitly clicked "Outcome: Overall" -> clear specific classes
                nextList = [0];
            } else if (list.length > 1 && list.some(function (id) { return Number(id) === 0; })) {
                // "Overall" was active and user picked specific class(es) -> drop 0
                nextList = list.filter(function (id) {
                    return Number(id) !== 0;
                });
            }
            this.selectedOutcomeOptionsIDs = nextList;
            if (this.hasSelectedQueue) {
                patchQueueSessionState(this.selectedQueueID, { outcome: nextList.slice() });
                this.syncExplorationRouteQuery(this.selectedQueueID);
            }
            this.getDatasetResamples(false);
        },
        getDatasetResamples(isOutcomeFallbackRetry) {
            if (!this.hasSelectedQueue) {
                this.explorationLoading = false;
                return;
            }
            if (isOutcomeFallbackRetry !== true) {
                this._didRetryInvalidOutcomes = false;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded exploration details request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;
            var requestedQueueID = this.selectedQueueID;
            var requestedOutcomes = Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                ? this.selectedOutcomeOptionsIDs.slice()
                : [0];

            this.loadError = "";
            this.explorationLoading = true;
            ApiFetchQueueExplorationDetails(
                {
                    queueID: requestedQueueID,
                    measurements: this.initialMeasurements,
                    selectedOutcomeOptionsIDs: requestedOutcomes,
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    if (response && response.data && response.data.success === true) {
                        var msg = response.data.message || {};
                        var nextQueueDetails = msg.queueDetails || {};
                        var availVars = Array.isArray(msg.performaceVariables) ? msg.performaceVariables : [];

                        var mappedOptions = [
                            {
                                id: 0,
                                drid: 0,
                                class_column: "",
                                class_type: 2,
                                class_original: "Overall",
                                class_remapped: "overall",
                            },
                        ];
                        if (nextQueueDetails.outcomeMappings && nextQueueDetails.outcomeMappings.length > 0) {
                            // Copy the first outcomeMapping and modify it as needed
                            var newOutcomeOption = Object.assign({}, nextQueueDetails.outcomeMappings[0], {
                                id: 0,
                                class_original: "Overall",
                                class_remapped: "overall",
                            });

                            // Prepare selectedOutcomeOptions by mapping outcomeMappings
                            mappedOptions = nextQueueDetails.outcomeMappings.map(function (mapping) {
                                return {
                                    id: mapping.id,
                                    drid: mapping.drid,
                                    class_column: mapping.class_column,
                                    class_type: mapping.class_type,
                                    class_original: mapping.class_original,
                                    class_remapped: mapping.class_remapped,
                                };
                            });

                            mappedOptions.unshift(newOutcomeOption);
                        }
                        this.selectedOutcomeOptions = mappedOptions;

                        // Validate selectedOutcomeOptionsIDs against returned mappedOptions IDs; re-fetch once if invalid
                        var validIdMap = Object.create(null);
                        for (var oi = 0; oi < mappedOptions.length; oi++) {
                            var optIdNum = Number(mappedOptions[oi].id);
                            if (isFinite(optIdNum)) {
                                validIdMap[String(optIdNum)] = mappedOptions[oi].id;
                            }
                        }
                        var validatedOutcomes = [];
                        var seenOutcome = Object.create(null);
                        for (var ro = 0; ro < requestedOutcomes.length; ro++) {
                            var key = String(Number(requestedOutcomes[ro]));
                            if (Object.prototype.hasOwnProperty.call(validIdMap, key) && !seenOutcome[key]) {
                                seenOutcome[key] = true;
                                validatedOutcomes.push(validIdMap[key]);
                            }
                        }
                        if (validatedOutcomes.length === 0) {
                            validatedOutcomes = [0];
                        } else if (validatedOutcomes.length > 1 && validatedOutcomes.some(function (id) { return Number(id) === 0; })) {
                            validatedOutcomes = validatedOutcomes.filter(function (id) {
                                return Number(id) !== 0;
                            });
                        }
                        var hadInvalidOutcome =
                            validatedOutcomes.length !== requestedOutcomes.length ||
                            validatedOutcomes.some(function (id, idx) {
                                return Number(id) !== Number(requestedOutcomes[idx]);
                            });
                        if (hadInvalidOutcome) {
                            this.selectedOutcomeOptionsIDs = validatedOutcomes;
                            patchQueueSessionState(requestedQueueID, { outcome: validatedOutcomes.slice() });
                            this.syncExplorationRouteQuery(requestedQueueID);
                            if (!this._didRetryInvalidOutcomes) {
                                this._didRetryInvalidOutcomes = true;
                                this.getDatasetResamples(true);
                                return;
                            }
                        }

                        // Keep still-valid chosen performance variables; preselect defaults when empty
                        var keptPerformance = (this.jobDetailsData.performance || []).filter(function (item) {
                            return availVars.indexOf(item) !== -1;
                        });
                        var nextPerformance = keptPerformance;
                        if (keptPerformance.length < 1) {
                            var resolvedMode =
                                nextQueueDetails &&
                                nextQueueDetails.selectedOptions &&
                                nextQueueDetails.selectedOptions.outcomeMode
                                    ? String(nextQueueDetails.selectedOptions.outcomeMode)
                                    : "";
                            if (!resolvedMode && Array.isArray(msg.resamplesList) && msg.resamplesList.length > 0 && msg.resamplesList[0]) {
                                var pt = Number(msg.resamplesList[0].problemType);
                                resolvedMode = pt === 4 ? "survival" : (pt === 2 ? "regression" : "classification");
                            }
                            var preferredVariables = ["Accuracy", "PredictAUC", "Sensitivity", "Specificity", "Recall"];
                            if (resolvedMode === "survival") {
                                preferredVariables = ["CIndex", "LogRankPValue", "HazardRatio", "IntegratedBrier", "PredictAUC"];
                            } else if (resolvedMode === "regression") {
                                preferredVariables = ["RMSE", "Rsquared", "MAE", "PearsonR", "SpearmanRho"];
                            }
                            var defaults = [];
                            for (var i = 0; i < preferredVariables.length; i++) {
                                if (availVars.indexOf(preferredVariables[i]) !== -1) {
                                    defaults.push(preferredVariables[i]);
                                }
                            }
                            var neededVars = 5 - defaults.length;
                            if (neededVars > 0) {
                                var additionalVars = availVars
                                    .filter(function (item) {
                                        return defaults.indexOf(item) === -1;
                                    })
                                    .slice(0, neededVars);
                                defaults = defaults.concat(additionalVars);
                            }
                            nextPerformance = defaults;
                        }

                        this._isHydratingState = true;
                        this.jobDetailsData.queueDetails = nextQueueDetails;
                        this.jobDetailsData.modelsList = Array.isArray(msg.modelsList) ? msg.modelsList : [];
                        this.jobDetailsData.performaceVariables = availVars;
                        this.jobDetailsData.performance = nextPerformance;
                        this.jobDetailsData.resamplesList = Array.isArray(msg.resamplesList) ? msg.resamplesList : [];
                        this._loadedQueueID = requestedQueueID;
                        this._activeQueueID = String(requestedQueueID);
                        this.lastLoadedQueueID = requestedQueueID;
                        this.loadError = "";

                        patchQueueSessionState(requestedQueueID, {
                            outcome: validatedOutcomes.slice(),
                            performance: nextPerformance.slice(),
                        });
                        this.syncExplorationRouteQuery(requestedQueueID);
                        this.$nextTick(() => {
                            this._isHydratingState = false;
                        });
                    } else {
                        this._loadedQueueID = null;
                        this.jobDetailsData = createEmptyJobDetailsData();
                        var serverMsg = response && response.data && typeof response.data.message === "string" ? response.data.message.trim() : "";
                        this.loadError = serverMsg || this.$t("views.apps.supervised_learning.exploration.errors.load_unavailable", { id: String(requestedQueueID) });
                        // Something went wrong, cannot fetch details from Server
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                            duration: 10000,
                            showClose: true,
                        });
                    }
                    this.explorationLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this._loadedQueueID = null;
                    this.jobDetailsData = createEmptyJobDetailsData();
                    this.loadError = this.$t("views.apps.supervised_learning.exploration.errors.load_connection", { id: String(requestedQueueID) });
                    console.log(error);
                    this.explorationLoading = false;
                });
        },
        isTabDisabled(item) {
            let check = false;
            if (item.restriction !== undefined) {
                let restrictionVariable = false;

                if (Array.isArray(item.restriction)) {
                    let varCount = 0;
                    item.restriction.forEach((element) => {
                        if (varCount === 0) {
                            if (this[element] !== undefined) {
                                restrictionVariable = this[element];
                            }
                        } else if (restrictionVariable !== false && restrictionVariable !== null && typeof restrictionVariable === "object") {
                            if (restrictionVariable[element] !== undefined) {
                                restrictionVariable = restrictionVariable[element];
                            } else {
                                restrictionVariable = false;
                            }
                        }
                        varCount++;
                    });
                } else if (this[item.restriction] !== undefined) {
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false) {
                    if (Number.isInteger(restrictionVariable)) {
                        if (restrictionVariable < 1) {
                            check = true;
                        }
                    } else if (Array.isArray(restrictionVariable)) {
                        // If there is nothing in array TAB is always disabled
                        if (restrictionVariable.length < 1) {
                            check = true;
                            return check;
                        }
                        if (item.restriction_details !== undefined) {
                            if (restrictionVariable.length < item.restriction_details) {
                                check = true;
                                return check;
                            }
                        }
                    } else {
                        check = restrictionVariable === 0;
                    }
                }
            }
            return check;
        },
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
        getOutcomeOptionLabel(item) {
            if (!item) {
                return "";
            }
            if (Number(item.id) === 0 || item.class_remapped === "overall") {
                return this.$t("views.apps.supervised_learning.exploration.controls.outcome_overall");
            }
            return item.class_original || "";
        },
        getPerformanceVariableTitle(item) {
            var key = "globals.performanceVariables.options." + String(item) + ".title";
            if (item && this.$te(key)) {
                return this.$t(key);
            }
            return String(item || "");
        },
        handleExternalCohortComplete(payload) {
            this.lastExternalCohortResult = payload || null;
        }
    },
    watch: {
        activeTabName: function () {
            dismissAllTooltips();
        },
        "$route.query.queue": function () {
            if (!this._isActiveView || !this.isOnExplorationRoute()) {
                return;
            }
            var urlQueueId = this.resolveQueueFromRoute();
            if (urlQueueId === null) {
                return;
            }
            if (String(urlQueueId) !== String(this._activeQueueID || "")) {
                this.resetExploration();
            }
        },
        "jobDetailsData.performance": function (newVal) {
            if (this._isHydratingState || this._loadedQueueID === null) {
                return;
            }
            var qid = this.jobDetailsData && this.jobDetailsData.queueDetails && this.jobDetailsData.queueDetails.id
                ? this.jobDetailsData.queueDetails.id
                : this._loadedQueueID;
            if (!qid) {
                return;
            }
            var cleaned = Array.isArray(newVal)
                ? newVal.filter(function (item) {
                      return typeof item === "string" && item.length > 0;
                  })
                : [];
            patchQueueSessionState(qid, { performance: cleaned });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.exploration-context-bar {
    background-color: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 14px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    box-sizing: border-box;
}

.context-bar-top {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px 16px;
    margin-bottom: 12px;
}

.context-title-block {
    min-width: 0;
    flex: 1 1 280px;

    .context-heading {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        line-height: 1.3;
        color: #0f172a;
        letter-spacing: -0.01em;
    }

    .context-subtitle {
        margin: 3px 0 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: #64748b;
    }
}

.header-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    max-width: 100%;

    .context-pill {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        line-height: 1.3;
        white-space: nowrap;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: background-color 0.14s ease, border-color 0.14s ease;

        i {
            font-size: 12px;
            flex-shrink: 0;
        }

        &.is-mode {
            background-color: #f0f9ff;
            border: 1px solid #bae6fd;
            color: #0369a1;
        }

        &.is-queue {
            cursor: copy;
            background-color: #eef2ff;
            border: 1px solid #c7d2fe;
            color: #3730a3;

            &:hover {
                background-color: #e0e7ff;
                border-color: #a5b4fc;
            }
        }

        &.is-split {
            cursor: copy;
            background-color: #ecfdf5;
            border: 1px solid #a7f3d0;
            color: #065f46;

            &:hover {
                background-color: #d1fae5;
                border-color: #6ee7b7;
            }
        }

        &.is-models {
            cursor: copy;
            background-color: #f0f9ff;
            border: 1px solid #bae6fd;
            color: #0369a1;

            &:hover {
                background-color: #e0f2fe;
                border-color: #7dd3fc;
            }
        }

        &.is-neutral {
            cursor: default;
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            color: #64748b;
            font-weight: 500;
        }
    }
}

.context-bar-controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 14px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;

    .control-group {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .control-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #475569;
        line-height: 1.2;
        margin-bottom: 4px;
    }

    .header-select {
        width: 100%;
        min-width: 0;
    }
}

.exploration-state-alert {
    margin-bottom: 14px;

    /deep/ .el-alert {
        border-radius: 10px;
        padding: 14px 16px;
        align-items: flex-start;
    }

    .alert-body-content {
        margin-top: 4px;
        font-size: 13px;
        line-height: 1.5;
    }

    .alert-action-row {
        margin-top: 10px;
    }
}

.exploration-skeleton-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.exploration-stage-wrap {
    position: relative;
}

.exploration-single-pane {
    min-height: 360px;
}

.tab-container {
    min-height: 420px;
    height: 100%;
    border-radius: 10px;
    border-color: #e2e8f0;

    /deep/ .el-tabs__item.is-disabled {
        opacity: 0.45;
        cursor: not-allowed !important;
    }
}

@media only screen and (max-width: 991px) {
    .header-badges {
        justify-content: flex-start;
    }
}

@media only screen and (max-width: 767px) {
    .exploration-context-bar {
        padding: 12px;
        margin-bottom: 12px;
    }

    .context-bar-top {
        gap: 8px;
        margin-bottom: 10px;
    }

    .context-title-block {
        .context-heading {
            font-size: 15px;
        }
        .context-subtitle {
            font-size: 12px;
        }
    }

    .header-badges {
        gap: 5px;

        .context-pill {
            font-size: 11.5px;
            padding: 3px 9px;
        }
    }

    .context-bar-controls {
        grid-template-columns: 1fr;
        gap: 8px;
    }
}
</style>
