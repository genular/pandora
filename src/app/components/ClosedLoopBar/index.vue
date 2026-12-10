<template>
    <div v-if="shouldRender" class="closed-loop-bar-host" role="navigation" :aria-label="$t('components.ClosedLoopBar.nav_aria')">
        <!-- Collapsed micro-strip so users can restore without overlapping page headers -->
        <div v-if="isCollapsed" class="closed-loop-bar is-collapsed">
            <help-tooltip :content="$t('components.ClosedLoopBar.expand_tooltip')" placement="bottom" :wrap-focusable="true">
                <button
                    type="button"
                    class="clb-expand-chip"
                    :aria-label="$t('components.ClosedLoopBar.expand_tooltip')"
                    @click="toggleCollapsed(false)"
                >
                    <span v-if="isTrainingRunning" class="clb-pulse-dot" aria-hidden="true"></span>
                    <span v-else-if="isTrainingJustCompleted" class="clb-done-dot" aria-hidden="true"></span>
                    <i class="el-icon-arrow-down" aria-hidden="true"></i>
                    <span>{{ $t("components.ClosedLoopBar.workflow_label") }}</span>
                    <span v-if="isTrainingRunning" class="clb-mini-timer">{{ formattedElapsed }}</span>
                    <span v-else-if="isTrainingJustCompleted" class="clb-mini-ready">{{ $t("components.ClosedLoopBar.models_ready") }}</span>
                </button>
            </help-tooltip>
            <div class="clb-actions is-compact-actions">
                <help-tooltip :content="$t('components.ClosedLoopBar.figure_pack_tooltip')" placement="bottom" :wrap-focusable="true">
                    <button
                        type="button"
                        class="clb-pack-btn is-micro"
                        :class="{ 'has-items': figureCount > 0 }"
                        @click="openFigurePack"
                    >
                        <i class="el-icon-collection-tag" aria-hidden="true"></i>
                        <span>{{ $t("components.ClosedLoopBar.figure_pack_label", { count: figureCount }) }}</span>
                    </button>
                </help-tooltip>
            </div>
        </div>

        <!-- Expanded 5-stage closed-loop strip -->
        <div v-else class="closed-loop-bar">
            <div class="clb-stages">
                <!-- Stage 1: Discover -->
                <help-tooltip :content="discoverTooltip" placement="bottom" :wrap-focusable="true">
                    <button
                        type="button"
                        class="clb-pill"
                        :class="discoverStateClass"
                        @click="goToDiscover"
                    >
                        <span class="clb-step-num">
                            <i v-if="discoverStateClass === 'is-done'" class="el-icon-check" aria-hidden="true"></i>
                            <span v-else>1</span>
                        </span>
                        <span class="clb-label">{{ $t("components.ClosedLoopBar.stages.discover") }}</span>
                        <span v-if="discoverBadge" class="clb-meta-badge">{{ discoverBadge }}</span>
                    </button>
                </help-tooltip>

                <i class="el-icon-arrow-right clb-sep" aria-hidden="true"></i>

                <!-- Stage 2: AutoML -->
                <help-tooltip :content="automlTooltip" placement="bottom" :wrap-focusable="true">
                    <button
                        type="button"
                        class="clb-pill"
                        :class="automlStateClass"
                        @click="goToAutoML"
                    >
                        <span v-if="isTrainingRunning" class="clb-step-num is-spinner" aria-hidden="true">
                            <i class="el-icon-loading"></i>
                        </span>
                        <span v-else-if="isTrainingJustCompleted" class="clb-step-num is-emerald" aria-hidden="true">
                            <i class="el-icon-check"></i>
                        </span>
                        <span v-else-if="isTrainingError" class="clb-step-num is-error" aria-hidden="true">
                            <i class="el-icon-warning-outline"></i>
                        </span>
                        <span v-else class="clb-step-num">
                            <i v-if="automlStateClass === 'is-done'" class="el-icon-check" aria-hidden="true"></i>
                            <span v-else>2</span>
                        </span>
                        <span v-if="isTrainingJustCompleted" class="clb-label">{{ $t("components.ClosedLoopBar.stages.explore_models") }}</span>
                        <span v-else-if="isTrainingRunning" class="clb-label">{{ $t("components.ClosedLoopBar.stages.automl") }}</span>
                        <span v-else-if="isTrainingError" class="clb-label">{{ $t("components.ClosedLoopBar.stages.automl_error") }}</span>
                        <span v-else class="clb-label">{{ $t("components.ClosedLoopBar.stages.automl") }}</span>
                        <span v-if="isTrainingRunning" class="clb-timer-badge">
                            <span class="clb-pulse-dot" aria-hidden="true"></span>
                            <span>{{ formattedElapsed }}</span>
                        </span>
                    </button>
                </help-tooltip>

                <i class="el-icon-arrow-right clb-sep" aria-hidden="true"></i>

                <!-- Stage 3: ROC & VarImp -->
                <help-tooltip
                    :content="rocTooltip"
                    placement="bottom"
                    :wrap-focusable="true"
                    :class="{ 'is-disabled-wrap': !effectiveQueueId }"
                >
                    <button
                        type="button"
                        class="clb-pill"
                        :class="rocStateClass"
                        :disabled="!effectiveQueueId"
                        @click="goToExplorationSubTab('rocAnalysisTab')"
                    >
                        <span class="clb-step-num">
                            <i v-if="rocStateClass === 'is-done'" class="el-icon-check" aria-hidden="true"></i>
                            <span v-else>3</span>
                        </span>
                        <span class="clb-label">{{ $t("components.ClosedLoopBar.stages.roc_varimp") }}</span>
                        <span v-if="cvBadge" class="clb-meta-badge">{{ cvBadge }}</span>
                    </button>
                </help-tooltip>

                <i class="el-icon-arrow-right clb-sep" aria-hidden="true"></i>

                <!-- Stage 4: IML / PDP -->
                <help-tooltip
                    :content="imlTooltip"
                    placement="bottom"
                    :wrap-focusable="true"
                    :class="{ 'is-disabled-wrap': !effectiveQueueId }"
                >
                    <button
                        type="button"
                        class="clb-pill"
                        :class="imlStateClass"
                        :disabled="!effectiveQueueId"
                        @click="goToExplorationSubTab('modelInterpretationTab')"
                    >
                        <span class="clb-step-num">
                            <i v-if="imlStateClass === 'is-done'" class="el-icon-check" aria-hidden="true"></i>
                            <span v-else>4</span>
                        </span>
                        <span class="clb-label">{{ $t("components.ClosedLoopBar.stages.iml_pdp") }}</span>
                    </button>
                </help-tooltip>

                <i class="el-icon-arrow-right clb-sep" aria-hidden="true"></i>

                <!-- Stage 5: Validate CSV -->
                <help-tooltip
                    :content="validateTooltip"
                    placement="bottom"
                    :wrap-focusable="true"
                    :class="{ 'is-disabled-wrap': !effectiveQueueId }"
                >
                    <button
                        type="button"
                        class="clb-pill"
                        :class="validateStateClass"
                        :disabled="!effectiveQueueId"
                        @click="goToValidateCsv"
                    >
                        <span class="clb-step-num">
                            <i v-if="validateStateClass === 'is-done'" class="el-icon-check" aria-hidden="true"></i>
                            <span v-else>5</span>
                        </span>
                        <span class="clb-label">{{ $t("components.ClosedLoopBar.stages.validate_csv") }}</span>
                        <span v-if="validationBadge" class="clb-meta-badge is-val">{{ validationBadge }}</span>
                    </button>
                </help-tooltip>
            </div>

            <div class="clb-actions">
                <help-tooltip :content="$t('components.ClosedLoopBar.figure_pack_expanded_tooltip')" placement="bottom" :wrap-focusable="true">
                    <button
                        type="button"
                        class="clb-pack-btn"
                        :class="{ 'has-items': figureCount > 0 }"
                        @click="openFigurePack"
                    >
                        <i class="el-icon-collection-tag" aria-hidden="true"></i>
                        <span>{{ $t("components.ClosedLoopBar.figure_pack_label", { count: figureCount }) }}</span>
                    </button>
                </help-tooltip>
                <help-tooltip :content="$t('components.ClosedLoopBar.minimize_tooltip')" placement="bottom" :wrap-focusable="true">
                    <button
                        type="button"
                        class="clb-collapse-btn"
                        :aria-label="$t('components.ClosedLoopBar.minimize_tooltip')"
                        @click="toggleCollapsed(true)"
                    >
                        <i class="el-icon-arrow-up" aria-hidden="true"></i>
                    </button>
                </help-tooltip>
            </div>
        </div>
    </div>
</template>

<script>
import { mapGetters } from "vuex";
import {
    getSessionState,
    subscribeSession,
    setBarCollapsed,
    requestOpenFigurePack,
} from "@/utils/closedLoopSession";
import {
    initFigurePack,
    getFigureCount,
    subscribeFigurePack,
} from "@/utils/figurePack";
import queueWatcherBus, {
    ACTIVE_POLL_STATUSES,
    TERMINAL_SUCCESS,
    TERMINAL_ERROR,
} from "@/utils/queueWatcherBus";

var AUTH_PATH_PREFIXES = ["/login", "/auth", "/register", "/reset", "/401", "/404", "/setup"];

function normalizeId(raw) {
    if (raw === null || typeof raw === "undefined") {
        return "";
    }
    var s = String(raw).trim();
    return s && s !== "0" ? s : "";
}

function firstQuery(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? String(val[0] || "") : "";
    }
    return val === null || typeof val === "undefined" ? "" : String(val);
}

export default {
    name: "ClosedLoopBar",
    data: function () {
        return {
            session: getSessionState(),
            figureCount: getFigureCount(),
            activeQueueIds: queueWatcherBus.getActiveTaskIds(),
            nowMs: Date.now(),
            fallbackStartMs: 0,
        };
    },
    computed: Object.assign(mapGetters(["selectedFiles", "pandoraExplorationSelectedQueueID", "auth_token"]), {
        isAuthenticated: function () {
            return Boolean(this.auth_token);
        },
        currentPath: function () {
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path : "";
            return p.replace(/\/+$/, "");
        },
        isAuthRoute: function () {
            var p = this.currentPath.toLowerCase();
            if (!p) {
                return false;
            }
            for (var i = 0; i < AUTH_PATH_PREFIXES.length; i++) {
                if (p === AUTH_PATH_PREFIXES[i] || p.indexOf(AUTH_PATH_PREFIXES[i] + "/") === 0) {
                    return true;
                }
            }
            return false;
        },
        isCollapsed: function () {
            return Boolean(this.session && this.session.collapsed);
        },
        primarySelectedFileId: function () {
            if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]) {
                return normalizeId(this.selectedFiles[0].id);
            }
            return "";
        },
        effectiveFileId: function () {
            var d = this.session && this.session.discovery ? this.session.discovery : {};
            var t = this.session && this.session.training ? this.session.training : {};
            return this.primarySelectedFileId || normalizeId(d.fileId) || normalizeId(t.derivedFileId);
        },
        effectiveQueueId: function () {
            var e = this.session && this.session.exploration ? this.session.exploration : {};
            var t = this.session && this.session.training ? this.session.training : {};
            var fromStore = normalizeId(this.pandoraExplorationSelectedQueueID);
            if (fromStore) {
                return fromStore;
            }
            var fromExp = normalizeId(e.queueId);
            if (fromExp) {
                return fromExp;
            }
            if (Number(t.status) === TERMINAL_SUCCESS) {
                return normalizeId(t.queueId);
            }
            return "";
        },
        trainingStatus: function () {
            var t = this.session && this.session.training ? this.session.training : {};
            if (t.status === null || typeof t.status === "undefined") {
                return null;
            }
            var n = Number(t.status);
            return isFinite(n) ? n : null;
        },
        isTrainingRunning: function () {
            if (Array.isArray(this.activeQueueIds) && this.activeQueueIds.length > 0) {
                return true;
            }
            return this.trainingStatus !== null && ACTIVE_POLL_STATUSES.indexOf(this.trainingStatus) !== -1;
        },
        isOnDiscovery: function () {
            return this.currentPath.indexOf("/apps/unsupervised-learning") === 0;
        },
        isOnAnalysis: function () {
            return this.currentPath.indexOf("/apps/supervised-learning/start-analysis") === 0;
        },
        isOnExploration: function () {
            return this.currentPath.indexOf("/apps/supervised-learning/start-exploration") === 0;
        },
        currentExpSubTab: function () {
            var q = this.$route && this.$route.query ? this.$route.query : {};
            return firstQuery(q.subTab) || firstQuery(q.tab);
        },
        isOpenPredictQuery: function () {
            var q = this.$route && this.$route.query ? this.$route.query : {};
            return firstQuery(q.openPredict) === "1";
        },
        completedTrainingQueueId: function () {
            var t = this.session && this.session.training ? this.session.training : {};
            return !this.isTrainingRunning && this.trainingStatus === TERMINAL_SUCCESS ? normalizeId(t.queueId) : "";
        },
        isTrainingJustCompleted: function () {
            var qid = this.completedTrainingQueueId;
            if (!qid) {
                return false;
            }
            // Highlight prominent emerald CTA until user opens that queue in Exploration
            if (this.isOnExploration && this.effectiveQueueId === qid) {
                return false;
            }
            return true;
        },
        isTrainingError: function () {
            return !this.isTrainingRunning && this.trainingStatus === TERMINAL_ERROR;
        },
        hasSessionContext: function () {
            var s = this.session;
            if (!s) {
                return false;
            }
            return Boolean(
                normalizeId(s.discovery.fileId) ||
                    s.discovery.cohortACount > 0 ||
                    normalizeId(s.training.queueId) ||
                    normalizeId(s.training.derivedFileId) ||
                    normalizeId(s.exploration.queueId) ||
                    normalizeId(s.validation.targetFileId) ||
                    s.validation.totalRows > 0
            );
        },
        shouldRender: function () {
            if (!this.isAuthenticated || this.isAuthRoute) {
                return false;
            }
            return Boolean(
                (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0) ||
                    (Array.isArray(this.activeQueueIds) && this.activeQueueIds.length > 0) ||
                    normalizeId(this.pandoraExplorationSelectedQueueID) ||
                    this.hasSessionContext ||
                    this.figureCount > 0
            );
        },
        elapsedStartMs: function () {
            var t = this.session && this.session.training ? this.session.training : {};
            if (typeof t.startedAt === "number" && isFinite(t.startedAt) && t.startedAt > 0) {
                return t.startedAt;
            }
            if (typeof queueWatcherBus.getEarliestActivatedAt === "function") {
                var busTs = queueWatcherBus.getEarliestActivatedAt();
                if (busTs > 0) {
                    return busTs;
                }
            }
            return this.fallbackStartMs || this.nowMs;
        },
        formattedElapsed: function () {
            var diffSec = Math.max(0, Math.floor((this.nowMs - this.elapsedStartMs) / 1000));
            var mins = Math.floor(diffSec / 60);
            var secs = diffSec % 60;
            return (mins < 10 ? "0" + mins : String(mins)) + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        discoverBadge: function () {
            var d = this.session && this.session.discovery ? this.session.discovery : {};
            if (d.cohortACount > 0) {
                if (d.mode === "dual" && d.cohortBCount > 0) {
                    return this.$t("components.ClosedLoopBar.badges.dual_cohort", {
                        countA: d.cohortACount,
                        countB: d.cohortBCount,
                    });
                }
                return this.$t("components.ClosedLoopBar.badges.single_cohort", { count: d.cohortACount });
            }
            return "";
        },
        cvBadge: function () {
            var e = this.session && this.session.exploration ? this.session.exploration : {};
            var val = Number(e.cvBestMetricValue);
            if (e.cvBestMetricValue !== null && typeof e.cvBestMetricValue !== "undefined" && isFinite(val)) {
                return val.toFixed(2);
            }
            return "";
        },
        validationBadge: function () {
            var v = this.session && this.session.validation ? this.session.validation : {};
            var auc = Number(v.ensembleAuroc);
            if (v.ensembleAuroc !== null && typeof v.ensembleAuroc !== "undefined" && isFinite(auc)) {
                return this.$t("components.ClosedLoopBar.badges.auc", { value: auc.toFixed(2) });
            }
            if (v.totalRows > 0 && !v.hasGroundTruth) {
                return this.$t("components.ClosedLoopBar.badges.blind", { count: v.totalRows });
            }
            return "";
        },
        discoverStateClass: function () {
            if (this.isOnDiscovery) {
                return "is-current";
            }
            var d = this.session && this.session.discovery ? this.session.discovery : {};
            if (d.cohortACount > 0 || normalizeId(d.fileId)) {
                return "is-done";
            }
            return "is-ready";
        },
        automlStateClass: function () {
            if (this.isTrainingRunning) {
                return "is-running";
            }
            if (this.isTrainingJustCompleted) {
                return "is-done is-completed-cta";
            }
            if (this.isTrainingError) {
                return "is-error-state";
            }
            if (this.isOnAnalysis) {
                return "is-current";
            }
            if (this.completedTrainingQueueId) {
                return "is-done";
            }
            return this.effectiveFileId ? "is-ready" : "is-disabled-soft";
        },
        rocStateClass: function () {
            if (!this.effectiveQueueId) {
                return "is-disabled";
            }
            if (this.isOnExploration && this.currentExpSubTab !== "modelInterpretationTab" && !this.isOpenPredictQuery) {
                return "is-current";
            }
            var e = this.session && this.session.exploration ? this.session.exploration : {};
            if (e.cvBestMetricValue !== null && typeof e.cvBestMetricValue !== "undefined") {
                return "is-done";
            }
            return "is-ready";
        },
        imlStateClass: function () {
            if (!this.effectiveQueueId) {
                return "is-disabled";
            }
            if (this.isOnExploration && this.currentExpSubTab === "modelInterpretationTab") {
                return "is-current";
            }
            var e = this.session && this.session.exploration ? this.session.exploration : {};
            if (Array.isArray(e.topFeatures) && e.topFeatures.length > 0) {
                return "is-done";
            }
            return "is-ready";
        },
        validateStateClass: function () {
            if (!this.effectiveQueueId) {
                return "is-disabled";
            }
            if (this.isOnExploration && this.isOpenPredictQuery) {
                return "is-current";
            }
            var v = this.session && this.session.validation ? this.session.validation : {};
            if (v.ensembleAuroc !== null || v.totalRows > 0 || normalizeId(v.targetFileId)) {
                return "is-done";
            }
            return "is-ready";
        },
        discoverTooltip: function () {
            var d = this.session && this.session.discovery ? this.session.discovery : {};
            if (d.fileName) {
                return this.$t("components.ClosedLoopBar.tooltips.discover_file", { fileName: d.fileName });
            }
            return this.effectiveFileId
                ? this.$t("components.ClosedLoopBar.tooltips.discover_ready")
                : this.$t("components.ClosedLoopBar.tooltips.discover_select_csv");
        },
        automlTooltip: function () {
            if (this.isTrainingRunning) {
                return this.$t("components.ClosedLoopBar.tooltips.automl_running", { elapsed: this.formattedElapsed });
            }
            if (this.isTrainingJustCompleted) {
                return this.$t("components.ClosedLoopBar.tooltips.automl_completed", { queueId: this.completedTrainingQueueId });
            }
            if (this.isTrainingError) {
                return this.$t("components.ClosedLoopBar.tooltips.automl_error");
            }
            return this.effectiveFileId
                ? this.$t("components.ClosedLoopBar.tooltips.automl_ready")
                : this.$t("components.ClosedLoopBar.tooltips.automl_select_csv");
        },
        rocTooltip: function () {
            return this.effectiveQueueId
                ? this.$t("components.ClosedLoopBar.tooltips.roc_ready", { queueId: this.effectiveQueueId })
                : this.$t("components.ClosedLoopBar.tooltips.select_queue_first");
        },
        imlTooltip: function () {
            return this.effectiveQueueId
                ? this.$t("components.ClosedLoopBar.tooltips.iml_ready", { queueId: this.effectiveQueueId })
                : this.$t("components.ClosedLoopBar.tooltips.select_queue_first");
        },
        validateTooltip: function () {
            return this.effectiveQueueId
                ? this.$t("components.ClosedLoopBar.tooltips.validate_ready", { queueId: this.effectiveQueueId })
                : this.$t("components.ClosedLoopBar.tooltips.select_queue_first");
        },
    }),
    watch: {
        isTrainingRunning: {
            immediate: true,
            handler: function (running) {
                this.stopTimer();
                if (running) {
                    var now = Date.now();
                    this.nowMs = now;
                    if (!this.fallbackStartMs) {
                        this.fallbackStartMs = now;
                    }
                    var self = this;
                    this._elapsedTimer = setInterval(function () {
                        if (typeof document === "undefined" || !document.hidden) {
                            self.nowMs = Date.now();
                        }
                    }, 1000);
                } else {
                    this.fallbackStartMs = 0;
                }
            },
        },
    },
    created: function () {
        this._elapsedTimer = null;
        this._unsubSession = null;
        this._unsubPack = null;
        this._unsubQueue = null;
    },
    mounted: function () {
        var self = this;
        this._unsubSession = subscribeSession(function (nextState) {
            self.session = nextState;
        });
        this._unsubPack = subscribeFigurePack(function (figs) {
            self.figureCount = Array.isArray(figs) ? figs.length : getFigureCount();
        });
        this._unsubQueue = queueWatcherBus.subscribe(function (evt) {
            self.activeQueueIds = evt && Array.isArray(evt.activeIds)
                ? evt.activeIds.slice()
                : queueWatcherBus.getActiveTaskIds();
            self.nowMs = Date.now();
        });
        initFigurePack().then(function (figs) {
            self.figureCount = Array.isArray(figs) ? figs.length : getFigureCount();
        });
    },
    beforeDestroy: function () {
        this.stopTimer();
        if (this._unsubSession) {
            this._unsubSession();
            this._unsubSession = null;
        }
        if (this._unsubPack) {
            this._unsubPack();
            this._unsubPack = null;
        }
        if (this._unsubQueue) {
            this._unsubQueue();
            this._unsubQueue = null;
        }
    },
    methods: {
        stopTimer: function () {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        safePush: function (location) {
            if (!this.$router) {
                return;
            }
            var res = this.$router.push(location);
            if (res && typeof res.catch === "function") {
                res.catch(function () {});
            }
        },
        toggleCollapsed: function (collapsed) {
            setBarCollapsed(collapsed);
        },
        openFigurePack: function () {
            requestOpenFigurePack();
        },
        goToDiscover: function () {
            var fid = this.effectiveFileId;
            if (fid) {
                this.safePush({
                    path: "/apps/unsupervised-learning/start-exploration",
                    query: { file: fid },
                });
                return;
            }
            this.safePush({ path: "/apps/unsupervised-learning/start-exploration" });
        },
        goToAutoML: function () {
            if (this.isTrainingRunning) {
                this.safePush({ path: "/dashboard" });
                return;
            }
            if (this.isTrainingJustCompleted && this.completedTrainingQueueId) {
                this.navigateExploration(this.completedTrainingQueueId, {
                    queue: this.completedTrainingQueueId,
                    tab: "rocAnalysisTab",
                });
                return;
            }
            if (this.isTrainingError) {
                var errId = this.session && this.session.training ? normalizeId(this.session.training.queueId) : "";
                this.safePush(errId ? { path: "/dashboard", query: { details: errId } } : { path: "/dashboard" });
                return;
            }
            var fid = this.effectiveFileId;
            if (fid) {
                this.safePush({
                    path: "/apps/supervised-learning/start-analysis",
                    query: { file: fid },
                });
                return;
            }
            if (this.$message) {
                this.$message.info(this.$t("components.ClosedLoopBar.messages.select_csv_automl"));
            }
            this.safePush({ path: "/workspace/index" });
        },
        buildExplorationQuery: function (queueId, patch) {
            var qid = normalizeId(queueId);
            var cur = this.isOnExploration && this.$route && this.$route.query ? this.$route.query : {};
            var sameQueue = cur.queue && normalizeId(firstQuery(cur.queue)) === qid;
            var base = sameQueue ? Object.assign({}, cur) : {};
            base.queue = qid;
            delete base.subTab;
            return Object.assign(base, patch || {});
        },
        navigateExploration: function (queueId, queryObj) {
            var self = this;
            var qid = normalizeId(queueId);
            if (!qid) {
                return;
            }
            var finalQuery = this.buildExplorationQuery(qid, queryObj);
            if (this.$store) {
                Promise.resolve(this.$store.dispatch("setSimonExplorationSelectedQueueID", qid)).then(function () {
                    self.$store.dispatch("setSimonExplorationnActiveTabName", "datasetsTab");
                    self.safePush({
                        path: "/apps/supervised-learning/start-exploration",
                        query: finalQuery,
                    });
                });
                return;
            }
            this.safePush({
                path: "/apps/supervised-learning/start-exploration",
                query: finalQuery,
            });
        },
        goToExplorationSubTab: function (subTab) {
            var qid = this.effectiveQueueId;
            if (!qid) {
                return;
            }
            this.navigateExploration(qid, {
                tab: subTab,
            });
        },
        goToValidateCsv: function () {
            var qid = this.effectiveQueueId;
            if (!qid) {
                return;
            }
            this.navigateExploration(qid, {
                openPredict: "1",
            });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.closed-loop-bar-host {
    flex: 0 0 auto;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    box-sizing: border-box;
    background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
    border-bottom: 1px solid #e2e8f0;
    z-index: 9;
}

.closed-loop-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    height: 38px;
    padding: 0 12px;
    box-sizing: border-box;
    gap: 8px;

    &.is-collapsed {
        height: 24px;
        padding: 0 10px;
        background: #f8fafc;
    }
}

.clb-stages {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    white-space: nowrap;
    padding: 2px 0;

    &::-webkit-scrollbar {
        display: none;
    }
}

.clb-sep {
    flex: 0 0 auto;
    font-size: 10px;
    color: #cbd5e1;
    margin: 0 1px;
}

.clb-pill {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
    outline: none;

    &:hover:not(:disabled) {
        background: #f1f5f9;
        border-color: #cbd5e1;
        color: #0f172a;
    }

    &:focus-visible {
        box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.35);
    }

    &.is-current {
        background: #0f172a;
        border-color: #0f172a;
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.18);

        &:hover:not(:disabled) {
            background: #1e293b;
            border-color: #1e293b;
            color: #ffffff;
        }

        .clb-step-num {
            background: #4f46e5;
            color: #ffffff;
        }

        .clb-meta-badge {
            background: rgba(255, 255, 255, 0.16);
            color: #e2e8f0;
        }
    }

    &.is-done {
        background: #f0fdf4;
        border-color: #bbf7d0;
        color: #166534;

        &:hover:not(:disabled) {
            background: #dcfce7;
            border-color: #86efac;
            color: #14532d;
        }

        .clb-step-num {
            background: #10b981;
            color: #ffffff;
        }
    }

    &.is-completed-cta {
        background: #059669;
        border-color: #047857;
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 1px 4px rgba(5, 150, 105, 0.3);

        &:hover:not(:disabled) {
            background: #047857;
            border-color: #065f46;
            color: #ffffff;
        }

        .clb-step-num {
            background: rgba(255, 255, 255, 0.22);
            color: #ffffff;
        }
    }

    &.is-running {
        background: #eef2ff;
        border-color: #a5b4fc;
        color: #312e81;
        font-weight: 600;

        &:hover:not(:disabled) {
            background: #e0e7ff;
            border-color: #818cf8;
        }

        .clb-step-num {
            background: #4f46e5;
            color: #ffffff;
        }
    }

    &.is-error-state {
        background: #fef2f2;
        border-color: #fecaca;
        color: #991b1b;

        .clb-step-num {
            background: #ef4444;
            color: #ffffff;
        }
    }

    &.is-disabled,
    &:disabled {
        background: #f8fafc;
        border-color: #e2e8f0;
        color: #94a3b8;
        cursor: not-allowed;
        opacity: 0.72;
        pointer-events: none;

        .clb-step-num {
            background: #e2e8f0;
            color: #94a3b8;
        }
    }
}

.closed-loop-bar /deep/ .pandora-help-wrap {
    flex: 0 0 auto;

    &.is-disabled-wrap {
        cursor: not-allowed;
    }
}

.clb-step-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #e2e8f0;
    color: #475569;
    font-size: 10px;
    font-weight: 700;
    flex: 0 0 auto;
}

.clb-label {
    white-space: nowrap;
}

.clb-meta-badge {
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.25;

    &.is-val {
        background: #dcfce7;
        color: #065f46;
    }
}

.clb-timer-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 6px;
    border-radius: 999px;
    background: #4f46e5;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
}

.clb-pulse-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #a5f3fc;
    animation: clbPulse 1.4s ease-in-out infinite;
    flex: 0 0 auto;
}

.clb-expand-chip .clb-pulse-dot {
    background: #4f46e5;
}

.clb-done-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #10b981;
    flex: 0 0 auto;
}

@keyframes clbPulse {
    0%,
    100% {
        opacity: 1;
        transform: scale(1);
    }
    50% {
        opacity: 0.38;
        transform: scale(0.75);
    }
}

.clb-actions {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding-left: 8px;
    border-left: 1px solid #e2e8f0;

    &.is-compact-actions {
        border-left: 0;
        padding-left: 0;
    }
}

.clb-pack-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;

    &:hover {
        background: #f1f5f9;
        border-color: #94a3b8;
        color: #0f172a;
    }

    &.has-items {
        background: #4f46e5;
        border-color: #4338ca;
        color: #ffffff;
        box-shadow: 0 1px 3px rgba(79, 70, 229, 0.28);

        &:hover {
            background: #4338ca;
            border-color: #3730a3;
            color: #ffffff;
        }
    }

    &.is-micro {
        height: 19px;
        padding: 0 7px;
        font-size: 11px;
        border-radius: 4px;
    }
}

.clb-collapse-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 5px;
    background: transparent;
    color: #64748b;
    cursor: pointer;
    font-size: 12px;
    transition: background-color 0.12s ease, color 0.12s ease;

    &:hover {
        background: #e2e8f0;
        color: #0f172a;
    }
}

.clb-expand-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 19px;
    padding: 0 8px;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    background: #ffffff;
    color: #475569;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
        background: #f1f5f9;
        color: #0f172a;
    }

    .clb-mini-timer {
        color: #4338ca;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .clb-mini-ready {
        color: #047857;
        font-weight: 600;
    }
}

@media (max-width: 767px) {
    .closed-loop-bar {
        padding: 0 8px;
        gap: 6px;
        height: 36px;
    }

    .clb-pill {
        height: 25px;
        padding: 0 8px;
        font-size: 11.5px;
    }

    .clb-pack-btn {
        height: 25px;
        padding: 0 8px;
        font-size: 11.5px;
    }

    .clb-meta-badge {
        display: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .clb-pulse-dot {
        animation: none;
    }
    .clb-pill,
    .clb-pack-btn {
        transition: none;
    }
}
</style>
