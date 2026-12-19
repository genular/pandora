<template>
    <div class="authenticate-container" v-loading="loadingWizard" :element-loading-text="$t('globals.page_loading')">
        <vue-particles
            v-if="showParticles"
            color="#ffffff"
            :particleOpacity="0.12"
            :particlesNumber="30"
            shapeType="polygon"
            :particleSize="4"
            linesColor="#ffffff"
            :linesWidth="1"
            :lineLinked="true"
            :lineOpacity="0.08"
            :linesDistance="150"
            :moveSpeed="1.5"
            :hoverEffect="false"
            hoverMode="bubble"
            :clickEffect="false"
        >
        </vue-particles>
        <lang-select class="set-language"></lang-select>
        <div class="tabs-container" :class="containerSizeClass">
            <header class="brand-header">
                <img :src="brandLogo" alt="" class="brand-logo" width="58" height="58" aria-hidden="true" />
                <div class="brand-header__copy">
                    <span class="logo-text">PANDORA</span>
                    <p class="logo-subtitle">{{ $t("views.authenticate.index.subtitle") }}</p>
                </div>
            </header>
            <div class="action-views">
                <div
                    class="auth-tablist"
                    role="tablist"
                    :aria-label="$t('views.authenticate.index.tablist_aria')"
                    @keydown="handleTablistKeydown"
                >
                    <button
                        v-for="tab in authTabs"
                        :key="tab.id"
                        :ref="'authTab_' + tab.id"
                        :id="'auth-tab-' + tab.id"
                        type="button"
                        role="tab"
                        class="auth-tab"
                        :class="{ 'is-active': activeAction === tab.id, 'is-disabled': isTabDisabled(tab.id) }"
                        :aria-selected="activeAction === tab.id ? 'true' : 'false'"
                        :aria-disabled="isTabDisabled(tab.id) ? 'true' : 'false'"
                        :aria-controls="isWaitingForBackend ? null : 'auth-panel-' + tab.id"
                        :tabindex="activeAction === tab.id ? 0 : -1"
                        :title="getTabDisabledTitle(tab.id)"
                        :data-auth-tab="tab.id"
                        @click="selectTab(tab.id)"
                    >
                        {{ tab.label }}
                    </button>
                </div>

                <div v-if="isWaitingForBackend" class="startup-gate" role="status" aria-live="polite" data-testid="startup-readiness-gate">
                    <div class="startup-gate-header">
                        <div class="startup-spinner" aria-hidden="true"></div>
                        <div class="startup-gate-titles">
                            <h2 class="startup-gate-title">{{ $t("views.authenticate.index.startup.title") }}</h2>
                            <p class="startup-gate-subtitle">{{ displayReadinessLabel }}</p>
                        </div>
                    </div>

                    <ul class="startup-checklist" :aria-label="$t('views.authenticate.index.startup.checklist_aria')">
                        <li
                            v-for="item in readinessChecklist"
                            :key="item.key"
                            class="startup-check-item"
                            :class="'is-' + item.state"
                        >
                            <span class="startup-check-icon" aria-hidden="true">
                                <i v-if="item.state === 'done'" class="el-icon-circle-check"></i>
                                <i v-else-if="item.state === 'active'" class="el-icon-loading"></i>
                                <span v-else class="startup-check-dot"></span>
                            </span>
                            <span class="startup-check-label">{{ item.label }}</span>
                            <span class="startup-check-meta">{{ item.meta }}</span>
                        </li>
                    </ul>

                    <div class="startup-gate-footer">
                        <div class="startup-gate-hint">
                            <span>{{ $t("views.authenticate.index.startup.hint") }}</span>
                            <span class="startup-gate-elapsed">{{ $t("views.authenticate.index.startup.elapsed", { time: formattedReadinessElapsed }) }}</span>
                        </div>
                        <el-button
                            size="mini"
                            class="startup-check-btn"
                            :loading="readinessManualChecking"
                            @click="manualCheckReadiness"
                        >
                            {{ $t("views.authenticate.index.startup.check_now") }}
                        </el-button>
                    </div>
                </div>

                <template v-else>
                    <div v-if="isDemoServer" class="demo-mode-strip" role="status" aria-live="polite">
                        <i class="el-icon-info" aria-hidden="true"></i>
                        <span>{{ demoNoticeText || demoDisabledMessage }}</span>
                    </div>
                    <div
                        v-else-if="needsInitialSetup && activeAction === 'register'"
                        class="demo-mode-strip"
                        role="status"
                        aria-live="polite"
                        data-testid="first-run-setup-notice"
                    >
                        <i class="el-icon-info" aria-hidden="true"></i>
                        <span>{{ $t("views.authenticate.index.first_run_setup_notice") }}</span>
                    </div>

                    <div
                        :id="'auth-panel-' + activeAction"
                        role="tabpanel"
                        :aria-labelledby="'auth-tab-' + activeAction"
                        class="auth-tabpanel"
                    >
                        <login :action="activeAction" v-if="activeAction === 'login'"></login>
                        <register :usertype="usertype" :step="step" :action="activeAction" v-if="activeAction === 'register'"></register>
                        <reset :action="activeAction" v-if="activeAction === 'reset'"></reset>
                    </div>
                </template>
            </div>
        </div>
        <el-dialog
            :title="$t('views.authenticate.index.dialog.title')"
            :visible.sync="backendServersError"
            :before-close="redirectToHomepage"
            center
            :close-on-click-modal="false"
        >
            <span>{{ $t("views.authenticate.index.dialog.description") }}</span>
            <div slot="footer" class="dialog-footer">
                <el-button @click="retryConfigureServers" :loading="loadingWizard">
                    {{ $t("views.authenticate.index.dialog.retry") }}
                </el-button>
                <el-button type="primary" @click="redirectToHomepage">{{ $t("views.authenticate.index.dialog.button") }}</el-button>
            </div>
        </el-dialog>
    </div>
</template>
<script>
import LangSelect from "@/components/LangSelect";
import responsiveMixin from "@/utils/responsiveMixin";
import { getSafeRedirect } from "@/utils/viewState";
import { translateReadinessStage } from "@/utils/i18n";
import { systemReady as ApiBackendSystemReady } from "@/api/backend";
import brandLogo from "@/assets/logo/png/logo-mark-128.png";

import { Login, Register, Reset } from "./components";

var READINESS_GATE_DELAY_MS = 400;
var READINESS_POLL_BASE_MS = 2500;
var READINESS_POLL_MAX_MS = 20000;

function hasOpenOverlay() {
    if (typeof document === "undefined") {
        return false;
    }
    var selectors = [
        ".el-dialog__wrapper",
        ".el-message-box__wrapper",
        ".el-dropdown-menu",
        ".el-select-dropdown",
    ];
    for (var i = 0; i < selectors.length; i++) {
        var nodes = document.querySelectorAll(selectors[i]);
        for (var j = 0; j < nodes.length; j++) {
            var el = nodes[j];
            if (el && el.style && el.style.display !== "none" && el.offsetParent !== null) {
                return true;
            }
        }
    }
    return false;
}

export default {
    name: "authenticate",
    mixins: [responsiveMixin],
    props: {
        action: {
            default: "login",
            type: String,
        },
        usertype: {
            default: "",
            type: String,
        },
        step: {
            default: 0,
            type: Number,
        },
    },
    components: {
        "lang-select": LangSelect,
        login: Login,
        register: Register,
        reset: Reset,
        "vue-particles": function () {
            return import(/* webpackChunkName: "vue-particles" */ "vue-particles").then(function (m) {
                var plugin = m && m.default ? m.default : m;
                if (plugin && typeof plugin.install === "function") {
                    var extracted = null;
                    plugin.install({
                        component: function (_name, comp) {
                            extracted = comp;
                        },
                    });
                    if (extracted) {
                        return extracted;
                    }
                }
                return plugin;
            });
        },
    },
    data: function () {
        return {
            brandLogo: brandLogo,
            loadingWizard: false,
            backendServersError: false,
            prefersReducedMotion: false,
            isPageHidden: typeof document !== "undefined" ? Boolean(document.hidden) : false,
            demoNoticeText: "",
            backendReady: false,
            readinessChecked: false,
            showStartupGate: false,
            readinessStage: "connecting",
            readinessLabel: "",
            readinessServices: null,
            readinessWorkers: null,
            readinessStartedAt: 0,
            readinessElapsedSec: 0,
            readinessChecking: false,
            readinessManualChecking: false,
            readinessConsecutivePending: 0,
            needsInitialSetup: false,
        };
    },
    computed: {
        authTabs: function () {
            return [
                { id: "login", label: this.$t("views.authenticate.index.tabs.login") },
                { id: "register", label: this.$t("views.authenticate.index.tabs.register") },
                { id: "reset", label: this.$t("views.authenticate.index.tabs.reset") },
            ];
        },
        displayReadinessLabel: function () {
            // Read $i18n.locale so stage label updates reactively on language switches
            var _locale = this.$i18n ? this.$i18n.locale : "";
            return _locale ? translateReadinessStage(this.readinessStage, this.readinessLabel) : translateReadinessStage(this.readinessStage, this.readinessLabel);
        },
        isConfigured: {
            get: function () {
                return this.$store.getters.is_configured;
            },
            set: function (value) {
                this.$store.dispatch("setIsConfigured", value);
            },
        },
        isDemoServer: function () {
            return Boolean(this.$config && this.$config.isDemoServer === true);
        },
        demoDisabledMessage: function () {
            return this.$t("globals.demo_server.function_disabled");
        },
        activeAction() {
            if (this.action === "register") {
                return "register";
            }
            if (this.action === "reset") {
                return "reset";
            }
            return "login";
        },
        isWaitingForBackend() {
            return this.showStartupGate && !this.backendReady;
        },
        containerSizeClass() {
            if (this.isWaitingForBackend) {
                return "is-login";
            }
            return "is-" + this.activeAction;
        },
        formattedReadinessElapsed() {
            var total = this.readinessElapsedSec > 0 ? this.readinessElapsedSec : 0;
            var mins = Math.floor(total / 60);
            var secs = total % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        readinessChecklist() {
            var svc = this.readinessServices;
            var workers = this.readinessWorkers;
            var stage = this.readinessStage || "connecting";

            var dbDone = Boolean(svc && svc.database === true);
            var migDone = Boolean(svc && svc.migrations === true);
            var analysisDone = Boolean(svc && svc.analysis === true);
            var plotsDone = Boolean(svc && svc.plots === true);

            var dbState = dbDone ? "done" : stage === "database" || stage === "connecting" || stage === "starting" || stage === "storage" || stage === "config" || stage === "frontend_build" ? "active" : "pending";
            var migState = migDone ? "done" : dbDone && !migDone ? "active" : "pending";
            var analysisState = analysisDone ? "done" : dbDone && migDone && !analysisDone ? "active" : "pending";
            var plotsState = plotsDone ? "done" : dbDone && migDone && !plotsDone ? "active" : "pending";

            var readyLabel = this.$t("views.authenticate.index.startup.states.ready");
            var startingLabel = this.$t("views.authenticate.index.startup.states.starting");
            var waitingLabel = this.$t("views.authenticate.index.startup.states.waiting");
            var connectingLabel = this.$t("views.authenticate.index.startup.states.connecting");
            var runningLabel = this.$t("views.authenticate.index.startup.states.running");

            var analysisMeta = analysisDone ? readyLabel : startingLabel;
            if (workers && typeof workers.analysis_total === "number" && workers.analysis_total > 0) {
                var aOnline = typeof workers.analysis_online === "number" ? workers.analysis_online : 0;
                analysisMeta = this.$t("views.authenticate.index.startup.workers_ratio", {
                    online: aOnline,
                    total: workers.analysis_total,
                });
            } else if (!dbDone || !migDone) {
                analysisMeta = waitingLabel;
            }

            var plotsMeta = plotsDone ? readyLabel : startingLabel;
            if (workers && typeof workers.plots_total === "number" && workers.plots_total > 0) {
                var pOnline = typeof workers.plots_online === "number" ? workers.plots_online : 0;
                plotsMeta = this.$t("views.authenticate.index.startup.workers_ratio", {
                    online: pOnline,
                    total: workers.plots_total,
                });
            } else if (!dbDone || !migDone) {
                plotsMeta = waitingLabel;
            }

            return [
                {
                    key: "database",
                    label: this.$t("views.authenticate.index.startup.services.database"),
                    state: dbState,
                    meta: dbDone ? readyLabel : svc ? startingLabel : connectingLabel,
                },
                {
                    key: "migrations",
                    label: this.$t("views.authenticate.index.startup.services.migrations"),
                    state: migState,
                    meta: migDone ? readyLabel : dbDone ? runningLabel : waitingLabel,
                },
                {
                    key: "analysis",
                    label: this.$t("views.authenticate.index.startup.services.analysis"),
                    state: analysisState,
                    meta: analysisMeta,
                },
                {
                    key: "plots",
                    label: this.$t("views.authenticate.index.startup.services.plots"),
                    state: plotsState,
                    meta: plotsMeta,
                },
            ];
        },
        showParticles() {
            return !this.isMobile && !this.prefersReducedMotion && !this.isPageHidden;
        },
    },
    watch: {
        showParticles() {
            // node_modules/vue-particles has no beforeDestroy hook; stop any running RAF loop
            // both when hiding AND immediately before mounting a fresh instance.
            this.destroyParticles();
        },
    },
    created() {
        if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
            this._reducedMotionMql = window.matchMedia("(prefers-reduced-motion: reduce)");
            this.prefersReducedMotion = Boolean(this._reducedMotionMql.matches);
        }
    },
    mounted() {
        var self = this;
        this._isDestroyed = false;
        this._readinessPollTimer = null;
        this._readinessGateTimer = null;
        this._readinessElapsedTimer = null;
        this._cancelReadinessProbe = null;
        this._readinessProbeSeq = 0;
        this._didAutoOpenSetup = false;

        this._onVisibilityChange = function () {
            var hidden = typeof document !== "undefined" ? Boolean(document.hidden) : false;
            self.isPageHidden = hidden;
            if (hidden) {
                if (self._readinessPollTimer !== null) {
                    clearTimeout(self._readinessPollTimer);
                    self._readinessPollTimer = null;
                }
                return;
            }
            if (!self.backendReady && !self.readinessChecking && self.readinessChecked) {
                if (self._readinessPollTimer !== null) {
                    clearTimeout(self._readinessPollTimer);
                    self._readinessPollTimer = null;
                }
                var wakeJitter = 150 + Math.floor(Math.random() * 1350);
                self._readinessPollTimer = setTimeout(function () {
                    self._readinessPollTimer = null;
                    if (!self._isDestroyed && !self.isPageHidden && !self.backendReady && !self.readinessChecking) {
                        self.probeBackendReadiness(false);
                    }
                }, wakeJitter);
            }
        };
        this._onGlobalKeydown = function (event) {
            if (!event || event.defaultPrevented) {
                return;
            }
            if (event.key === "Escape" || event.key === "Esc") {
                if (self.isWaitingForBackend) {
                    return;
                }
                if (self.activeAction === "register" || self.activeAction === "reset") {
                    if (self.backendServersError || hasOpenOverlay()) {
                        return;
                    }
                    event.preventDefault();
                    self.navigateTo("login", true);
                }
            }
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", this._onVisibilityChange);
            document.addEventListener("keydown", this._onGlobalKeydown);
        }

        if (this._reducedMotionMql) {
            this._onReducedMotionChange = function (e) {
                self.prefersReducedMotion = Boolean(e && e.matches);
            };
            if (typeof this._reducedMotionMql.addEventListener === "function") {
                this._reducedMotionMql.addEventListener("change", this._onReducedMotionChange);
            } else if (typeof this._reducedMotionMql.addListener === "function") {
                this._reducedMotionMql.addListener(this._onReducedMotionChange);
            }
        }

        this.startReadinessMonitor(false);
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this.stopReadinessMonitor();
        if (typeof document !== "undefined") {
            if (this._onVisibilityChange) {
                document.removeEventListener("visibilitychange", this._onVisibilityChange);
                this._onVisibilityChange = null;
            }
            if (this._onGlobalKeydown) {
                document.removeEventListener("keydown", this._onGlobalKeydown);
                this._onGlobalKeydown = null;
            }
        }
        if (this._reducedMotionMql && this._onReducedMotionChange) {
            if (typeof this._reducedMotionMql.removeEventListener === "function") {
                this._reducedMotionMql.removeEventListener("change", this._onReducedMotionChange);
            } else if (typeof this._reducedMotionMql.removeListener === "function") {
                this._reducedMotionMql.removeListener(this._onReducedMotionChange);
            }
            this._onReducedMotionChange = null;
            this._reducedMotionMql = null;
        }
        this.destroyParticles();
    },
    methods: {
        isTabDisabled(tabId) {
            if (this.isWaitingForBackend) {
                return true;
            }
            return this.isDemoServer && tabId !== "login";
        },
        getTabDisabledTitle: function (tabId) {
            if (this.isWaitingForBackend) {
                return this.$t("views.authenticate.index.tabs.starting_title");
            }
            return this.isDemoServer && tabId !== "login" ? this.demoDisabledMessage : "";
        },
        getBackendReadinessBaseUrl() {
            if (this.$config && this.$config.server && typeof this.$config.server.backend === "string" && this.$config.server.backend.trim() !== "") {
                return this.$config.server.backend.trim();
            }
            if (
                this.$store &&
                this.$store.getters &&
                typeof this.$store.getters.user_settings_server_address_backend === "string" &&
                this.$store.getters.user_settings_server_address_backend.trim() !== ""
            ) {
                return this.$store.getters.user_settings_server_address_backend.trim();
            }
            return "";
        },
        clearReadinessTimers() {
            if (this._readinessPollTimer !== null) {
                clearTimeout(this._readinessPollTimer);
                this._readinessPollTimer = null;
            }
            if (this._readinessGateTimer !== null) {
                clearTimeout(this._readinessGateTimer);
                this._readinessGateTimer = null;
            }
            if (this._readinessElapsedTimer !== null) {
                clearInterval(this._readinessElapsedTimer);
                this._readinessElapsedTimer = null;
            }
        },
        abortInFlightReadinessProbe() {
            if (typeof this._cancelReadinessProbe === "function") {
                try {
                    this._cancelReadinessProbe();
                } catch (e) {
                    // Ignore abort errors on teardown
                }
                this._cancelReadinessProbe = null;
            }
        },
        stopReadinessMonitor() {
            this.clearReadinessTimers();
            this.abortInFlightReadinessProbe();
        },
        ensureReadinessElapsedTimer() {
            var self = this;
            if (!this.readinessStartedAt) {
                this.readinessStartedAt = Date.now();
                this.readinessElapsedSec = 0;
            }
            if (this._readinessElapsedTimer === null) {
                this._readinessElapsedTimer = setInterval(function () {
                    if (self._isDestroyed || self.backendReady) {
                        return;
                    }
                    self.readinessElapsedSec = Math.max(0, Math.floor((Date.now() - self.readinessStartedAt) / 1000));
                }, 1000);
            }
        },
        enterStartupGate(result) {
            if (this._readinessGateTimer !== null) {
                clearTimeout(this._readinessGateTimer);
                this._readinessGateTimer = null;
            }
            this.backendReady = false;
            this.readinessChecked = true;
            this.showStartupGate = true;
            this.backendServersError = false;
            this.loadingWizard = false;
            if (result) {
                this.readinessStage = result.stage || "connecting";
                this.readinessLabel = translateReadinessStage(this.readinessStage, result.label || "");
                this.readinessServices = result.services || null;
                this.readinessWorkers = result.workers || null;
            }
            this.ensureReadinessElapsedTimer();
        },
        scheduleNextReadinessPoll() {
            var self = this;
            if (this._isDestroyed || this.backendReady) {
                return;
            }
            if (this._readinessPollTimer !== null) {
                clearTimeout(this._readinessPollTimer);
                this._readinessPollTimer = null;
            }
            var hidden = (typeof document !== "undefined" && Boolean(document.hidden)) || this.isPageHidden;
            if (hidden) {
                return;
            }
            var expStep = Math.min(3, Math.max(0, this.readinessConsecutivePending - 1));
            var baseDelay = Math.min(READINESS_POLL_MAX_MS, READINESS_POLL_BASE_MS * Math.pow(2, expStep));
            var delay = Math.round(baseDelay * (0.88 + Math.random() * 0.24));
            this._readinessPollTimer = setTimeout(function () {
                self._readinessPollTimer = null;
                if (!self._isDestroyed && !self.backendReady && !(typeof document !== "undefined" && Boolean(document.hidden))) {
                    self.probeBackendReadiness(false);
                }
            }, delay);
        },
        startReadinessMonitor(showImmediately) {
            var self = this;
            this.stopReadinessMonitor();
            this.backendReady = false;
            this.readinessConsecutivePending = 0;
            if (showImmediately) {
                this.enterStartupGate(null);
            } else {
                this._readinessGateTimer = setTimeout(function () {
                    self._readinessGateTimer = null;
                    if (!self._isDestroyed && !self.backendReady) {
                        self.showStartupGate = true;
                        self.ensureReadinessElapsedTimer();
                    }
                }, READINESS_GATE_DELAY_MS);
            }
            this.probeBackendReadiness(false);
        },
        manualCheckReadiness() {
            if (this._readinessPollTimer !== null) {
                clearTimeout(this._readinessPollTimer);
                this._readinessPollTimer = null;
            }
            this.abortInFlightReadinessProbe();
            this.probeBackendReadiness(true);
        },
        probeBackendReadiness(isManual) {
            var self = this;
            var seq = ++this._readinessProbeSeq;
            this.readinessChecking = true;
            if (isManual) {
                this.readinessManualChecking = true;
            }
            ApiBackendSystemReady(this.getBackendReadinessBaseUrl(), {
                timeoutMs: 5000,
                onCancel: function (cancelFn) {
                    self._cancelReadinessProbe = cancelFn;
                },
            }).then(function (result) {
                if (self._isDestroyed || seq !== self._readinessProbeSeq) {
                    return;
                }
                self._cancelReadinessProbe = null;
                self.readinessChecking = false;
                self.readinessManualChecking = false;
                if (result && result.aborted) {
                    return;
                }
                if (result && result.ready === true) {
                    self.clearReadinessTimers();
                    self.backendReady = true;
                    self.readinessChecked = true;
                    self.showStartupGate = false;
                    self.backendServersError = false;
                    self.readinessConsecutivePending = 0;
                    self.readinessStartedAt = 0;
                    self.readinessElapsedSec = 0;
                    self.readinessStage = "ready";
                    self.readinessLabel = translateReadinessStage("ready", result.label || "");
                    self.readinessServices = result.services || null;
                    self.readinessWorkers = result.workers || null;
                    self.needsInitialSetup = Boolean(result.needsSetup === true && !self.isDemoServer);
                    var hasToken = Boolean(self.$store && self.$store.getters && self.$store.getters.auth_token);
                    if (self.needsInitialSetup && !hasToken && !self._didAutoOpenSetup && self.activeAction === "login") {
                        self._didAutoOpenSetup = true;
                        self.navigateTo("register", false);
                    }
                    if (self.isConfigured === false) {
                        self.configureBackendServers();
                    } else if (hasToken) {
                        var safeTarget = getSafeRedirect(self.$route && self.$route.query ? self.$route.query.redirect : "");
                        var nav = self.$router.replace(safeTarget || "/dashboard");
                        if (nav && typeof nav.catch === "function") {
                            nav.catch(function () {});
                        }
                    }
                    return;
                }
                self.readinessConsecutivePending += 1;
                self.enterStartupGate(result);
                self.scheduleNextReadinessPoll();
            });
        },
        handleConfigureFailure() {
            var self = this;
            ApiBackendSystemReady(this.getBackendReadinessBaseUrl(), { timeoutMs: 4000 }).then(function (result) {
                if (self._isDestroyed) {
                    return;
                }
                self.loadingWizard = false;
                if (result && result.ready === true) {
                    self.backendServersError = true;
                } else {
                    self.readinessConsecutivePending += 1;
                    self.enterStartupGate(result);
                    self.scheduleNextReadinessPoll();
                }
            });
        },
        focusTab(tabId) {
            var refEntry = this.$refs["authTab_" + tabId];
            var btn = Array.isArray(refEntry) ? refEntry[0] : refEntry;
            if (btn && typeof btn.focus === "function") {
                btn.focus();
            }
        },
        selectTab(tabId) {
            if (this.isWaitingForBackend) {
                return;
            }
            if (this.isTabDisabled(tabId)) {
                this.demoNoticeText = this.demoDisabledMessage;
                return;
            }
            this.demoNoticeText = "";
            this.navigateTo(tabId, false);
        },
        handleTablistKeydown(event) {
            var key = event && event.key ? event.key : "";
            if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End") {
                return;
            }
            var self = this;
            var enabledTabs = this.authTabs.filter(function (tab) {
                return !self.isTabDisabled(tab.id);
            });
            if (enabledTabs.length <= 1) {
                event.preventDefault();
                if (this.isDemoServer) {
                    this.demoNoticeText = this.demoDisabledMessage;
                }
                return;
            }
            event.preventDefault();
            var currentIdx = 0;
            for (var i = 0; i < enabledTabs.length; i++) {
                if (enabledTabs[i].id === this.activeAction) {
                    currentIdx = i;
                    break;
                }
            }
            var nextIdx = currentIdx;
            if (key === "ArrowRight") {
                nextIdx = (currentIdx + 1) % enabledTabs.length;
            } else if (key === "ArrowLeft") {
                nextIdx = (currentIdx - 1 + enabledTabs.length) % enabledTabs.length;
            } else if (key === "Home") {
                nextIdx = 0;
            } else if (key === "End") {
                nextIdx = enabledTabs.length - 1;
            }
            var targetId = enabledTabs[nextIdx].id;
            this.navigateTo(targetId, true);
        },
        destroyParticles() {
            if (typeof window !== "undefined" && Array.isArray(window.pJSDom)) {
                // Copy before iterating because particles.js destroypJS sets global pJSDom = null
                var instances = window.pJSDom.slice();
                for (var i = 0; i < instances.length; i++) {
                    var inst = instances[i];
                    try {
                        if (inst && inst.pJS) {
                            if (inst.pJS.particles && inst.pJS.particles.move) {
                                inst.pJS.particles.move.enable = false;
                            }
                            if (inst.pJS.fn) {
                                if (inst.pJS.fn.drawAnimFrame) {
                                    cancelAnimationFrame(inst.pJS.fn.drawAnimFrame);
                                }
                                if (inst.pJS.fn.checkAnimFrame) {
                                    cancelAnimationFrame(inst.pJS.fn.checkAnimFrame);
                                }
                                if (inst.pJS.fn.vendors && typeof inst.pJS.fn.vendors.destroypJS === "function") {
                                    inst.pJS.fn.vendors.destroypJS();
                                }
                            }
                        }
                    } catch (e) {
                        // Ignore cleanup errors
                    }
                }
                window.pJSDom = [];
            }
        },
        retryConfigureServers() {
            this.backendServersError = false;
            this.startReadinessMonitor(true);
        },
        configureBackendServers() {
            this.loadingWizard = true;
            var self = this;
            this.$store
                .dispatch("configureBackendServers", this.$config.server.backend)
                .then(function (status) {
                    if (self._isDestroyed) {
                        return;
                    }
                    if (status === true) {
                        self.isConfigured = true;
                        self.loadingWizard = false;
                        var hasToken = Boolean(self.$store && self.$store.getters && self.$store.getters.auth_token);
                        if (hasToken) {
                            var safeTarget = getSafeRedirect(self.$route && self.$route.query ? self.$route.query.redirect : "");
                            var nav = self.$router.replace(safeTarget || "/");
                            if (nav && typeof nav.catch === "function") {
                                nav.catch(function () {});
                            }
                        }
                    } else {
                        self.handleConfigureFailure();
                    }
                })
                .catch(function () {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.handleConfigureFailure();
                });
        },
        navigateTo(action, shouldFocusTab) {
            var target = action === "register" || action === "reset" ? action : "login";
            if (this.isTabDisabled(target)) {
                this.demoNoticeText = this.demoDisabledMessage;
                return;
            }
            var query = {};
            if (target === "register") {
                query = { action: "register", usertype: "private", step: "0" };
            } else if (target === "reset") {
                query = { action: "reset" };
            } else {
                query = { action: "login" };
            }
            var redirect = getSafeRedirect(this.$route && this.$route.query ? this.$route.query.redirect : "");
            if (redirect) {
                query.redirect = redirect;
            }
            var nav = this.$router.replace({
                path: "/authenticate/",
                query: query,
            });
            if (nav && typeof nav.catch === "function") {
                nav.catch(function () {});
            }
            if (shouldFocusTab) {
                var self = this;
                this.$nextTick(function () {
                    self.focusTab(target);
                });
            }
        },
        redirectToHomepage() {
            window.location.href = this.$config.server.homepage;
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss">
@import "~scss_vars";

.authenticate-container {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    min-height: 100dvh;
    width: 100%;
    box-sizing: border-box;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 44px 16px 28px;
    padding-bottom: calc(28px + env(safe-area-inset-bottom));
    background-color: #000000;

    #particles-js {
        background-size: cover;
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: #000000;
        pointer-events: none;
    }

    .set-language {
        position: fixed;
        right: 10px;
        font-size: 32px;
        color: #ffffff;
        top: 8px;
        padding: 4px;
        z-index: 1000;
        cursor: pointer;
    }

    .brand-header {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 16px;
        text-align: left;
    }

    .brand-logo {
        flex: 0 0 58px;
        width: 58px;
        height: 58px;
        border-radius: 50%;
        display: block;
        object-fit: contain;
        filter: drop-shadow(0 6px 18px rgba(209, 28, 92, 0.42));
    }

    .brand-header__copy {
        min-width: 0;
    }

    .logo-text {
        display: block;
        font-family: "Reislust", "Helvetica Neue", Helvetica, Arial, sans-serif;
        font-size: 48px;
        line-height: 1.04;
        color: #ffffff;
        margin: 0 0 3px;
        letter-spacing: 0.02em;
    }

    .logo-subtitle {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.4;
        color: #cbd5e1;
        font-weight: 400;
    }

    .tabs-container {
        z-index: 999;
        position: relative;
        margin: auto;
        width: 100%;
        max-width: 430px;
        box-sizing: border-box;
        transition: max-width 0.2s ease;

        &.is-login {
            max-width: 430px;
        }

        &.is-reset {
            max-width: 490px;
        }

        &.is-register {
            max-width: 760px;

            .register-tab-container {
                width: 100%;
                max-width: 100%;
                padding: 22px 24px 20px;

                .title {
                    font-size: 21px;
                    font-weight: 600;
                    color: $text-primary;
                    letter-spacing: -0.015em;
                    padding-right: 0;
                }

                .steps-container {
                    margin-top: 14px;
                    margin-bottom: 0;
                }
            }
        }

        .action-views {
            background-color: $surface-card;
            border-radius: $radius-card;
            border: 1px solid rgba(226, 232, 240, 0.9);
            position: relative;
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
            overflow: hidden;
            box-shadow: 0 18px 44px rgba(0, 0, 0, 0.5);
        }
    }

    .auth-tablist {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 4px;
        padding: 6px;
        background: $surface-track;
        border-bottom: 1px solid $border-subtle;
        box-sizing: border-box;
    }

    .auth-tab {
        appearance: none;
        min-width: 0;
        padding: 9px 8px;
        border: 0;
        border-radius: $radius-sm;
        background: transparent;
        color: $text-secondary;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.25;
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;

        &:hover:not(.is-active):not(.is-disabled) {
            background: rgba(255, 255, 255, 0.65);
            color: $text-primary;
        }

        &.is-active {
            background: $surface-card;
            color: $text-primary;
            box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12), 0 1px 1px rgba(15, 23, 42, 0.04);
        }

        &.is-disabled {
            color: #94a3b8;
            cursor: not-allowed;
        }

        &:focus-visible {
            outline: 2px solid $accent-blue;
            outline-offset: -2px;
        }
    }

    .demo-mode-strip {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 14px;
        background: #eff6ff;
        border-bottom: 1px solid #dbeafe;
        color: #1e40af;
        font-size: 12.5px;
        line-height: 1.35;
    }

    .auth-tabpanel {
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
    }

    .startup-gate {
        padding: 24px 22px 20px;
        box-sizing: border-box;
        color: $text-primary;
    }

    .startup-gate-header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 18px;
    }

    .startup-spinner {
        flex: 0 0 36px;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 3px solid #dbeafe;
        border-top-color: $accent-blue;
        box-sizing: border-box;
        animation: pandora-startup-spin 0.9s linear infinite;
    }

    .startup-gate-titles {
        min-width: 0;
        flex: 1 1 auto;
    }

    .startup-gate-title {
        margin: 0;
        font-size: 16.5px;
        font-weight: 700;
        line-height: 1.3;
        color: $text-primary;
    }

    .startup-gate-subtitle {
        margin: 3px 0 0;
        font-size: 13px;
        line-height: 1.4;
        color: $text-secondary;
    }

    .startup-checklist {
        list-style: none;
        margin: 0 0 18px;
        padding: 4px 12px;
        background: $surface-track;
        border: 1px solid $border-subtle;
        border-radius: $radius-md;
    }

    .startup-check-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 0;
        font-size: 13px;
        line-height: 1.35;
        color: $text-muted;
        border-bottom: 1px solid $border-subtle;

        &:last-child {
            border-bottom: 0;
        }

        &.is-active {
            color: $text-primary;
            font-weight: 500;

            .startup-check-icon {
                color: $accent-blue;
            }

            .startup-check-meta {
                color: $accent-blue;
            }
        }

        &.is-done {
            color: $text-primary;

            .startup-check-icon,
            .startup-check-meta {
                color: #15803d;
            }
        }
    }

    .startup-check-icon {
        flex: 0 0 18px;
        width: 18px;
        height: 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        color: #94a3b8;
    }

    .startup-check-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #cbd5e1;
        display: inline-block;
    }

    .startup-check-label {
        flex: 1 1 auto;
        min-width: 0;
    }

    .startup-check-meta {
        flex: 0 0 auto;
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: $text-muted;
        white-space: nowrap;
    }

    .startup-gate-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-top: 12px;
        border-top: 1px solid $border-subtle;
    }

    .startup-gate-hint {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        font-size: 11.5px;
        line-height: 1.4;
        color: $text-muted;
    }

    .startup-gate-elapsed {
        font-variant-numeric: tabular-nums;
        color: $text-secondary;
        font-weight: 500;
    }

    .startup-check-btn {
        flex: 0 0 auto;
        border-radius: $radius-sm;
        font-weight: 600;
    }

    @keyframes pandora-startup-spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .startup-spinner {
            animation: none;
            border-color: $accent-blue;
        }
    }

    /* Shared crisp light-surface authentication form tokens */
    .auth-alert {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 10px 12px;
        margin-bottom: 16px;
        border-radius: $radius-md;
        border: 1px solid $border-subtle;
        font-size: 13px;
        line-height: 1.42;
        box-sizing: border-box;

        .auth-alert-icon {
            flex: 0 0 auto;
            font-size: 16px;
            line-height: 1.3;
            margin-top: 1px;
        }

        .auth-alert-body {
            flex: 1 1 auto;
            min-width: 0;
            word-break: break-word;
        }

        .auth-alert-list {
            margin: 4px 0 0;
            padding-left: 18px;

            li + li {
                margin-top: 2px;
            }
        }

        .auth-alert-countdown {
            margin-top: 4px;
            font-size: 12.5px;
            font-variant-numeric: tabular-nums;
        }

        .auth-alert-meta {
            margin-top: 3px;
            font-size: 12px;
            opacity: 0.9;
        }

        &.is-error {
            background: #fef2f2;
            border-color: #fecaca;
            color: #991b1b;
        }

        &.is-warning {
            background: #fffbeb;
            border-color: #fde68a;
            color: #92400e;
        }

        &.is-info {
            background: #eff6ff;
            border-color: #bfdbfe;
            color: #1e40af;
        }

        &.is-success {
            background: #f0fdf4;
            border-color: #bbf7d0;
            color: #166534;
        }
    }

    .auth-label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 5px;
        min-height: 20px;
    }

    .auth-field-label {
        display: inline-block;
        font-size: 13px;
        font-weight: 600;
        color: $text-primary;
        line-height: 1.35;
        margin: 0;
        cursor: pointer;

        .req-mark {
            color: #dc2626;
            margin-left: 2px;
        }
    }

    .caps-lock-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 7px;
        border-radius: 999px;
        background: #fef3c7;
        border: 1px solid #fcd34d;
        color: #92400e;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.45;
        white-space: nowrap;
    }

    .password-input-wrap {
        position: relative;
        width: 100%;

        .el-input__inner {
            padding-right: 40px;
        }
    }

    .password-toggle-btn {
        position: absolute;
        right: 6px;
        top: 50%;
        transform: translateY(-50%);
        width: 30px;
        height: 30px;
        padding: 0;
        border: 0;
        border-radius: $radius-sm;
        background: transparent;
        color: $text-muted;
        font-size: 15px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: color 0.15s ease, background-color 0.15s ease;

        &:hover {
            color: $text-primary;
            background: $surface-track;
        }

        &:focus-visible {
            outline: 2px solid $accent-blue;
            outline-offset: 1px;
        }
    }

    .pwd-strength {
        margin-top: 8px;

        .pwd-strength-top {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .pwd-strength-bars {
            flex: 1 1 auto;
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 5px;
        }

        .pwd-strength-segment {
            height: 4px;
            border-radius: 999px;
            background: $border-subtle;
            transition: background-color 0.18s ease;
        }

        .pwd-strength-label {
            flex: 0 0 auto;
            min-width: 44px;
            text-align: right;
            font-size: 11.5px;
            font-weight: 600;
            line-height: 1.2;
        }

        .pwd-strength-checks {
            display: flex;
            flex-wrap: wrap;
            gap: 4px 10px;
            margin: 6px 0 0;
            padding: 0;
            list-style: none;
            font-size: 11.5px;
            line-height: 1.35;
            color: $text-muted;

            li {
                display: inline-flex;
                align-items: center;
                gap: 4px;

                &.is-met {
                    color: #15803d;
                }
            }
        }
    }

    .auth-captcha-slot {
        margin-bottom: 16px;
    }

    .el-input__inner {
        border-color: $border-strong;
        border-radius: $radius-sm;
        color: $text-primary;
        height: 40px;
        line-height: 40px;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;

        &:hover {
            border-color: #94a3b8;
        }

        &:focus {
            border-color: $accent-blue;
            box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
        }
    }

    .auth-submit-btn {
        font-weight: 600;
        border-radius: $radius-sm;

        &:focus-visible {
            outline: 2px solid $accent-blue;
            outline-offset: 2px;
        }
    }
}

@media (max-width: 767px) {
    .authenticate-container {
        padding: 44px 12px 24px;
        padding-bottom: calc(24px + env(safe-area-inset-bottom));

        .set-language {
            font-size: 26px;
            right: 8px;
            top: 6px;
        }

        .brand-header {
            flex-direction: column;
            justify-content: center;
            gap: 8px;
            text-align: center;
            margin-bottom: 14px;
        }

        .brand-logo {
            flex: 0 0 50px;
            width: 50px;
            height: 50px;
        }

        .logo-text {
            font-size: 38px;
        }

        .logo-subtitle {
            font-size: 12.5px;
        }

        .tabs-container.is-register .register-tab-container {
            padding: 16px 14px;
        }
    }
}

@media (max-width: 420px) {
    .authenticate-container {
        padding: 42px 10px 20px;

        .auth-tablist {
            gap: 3px;
            padding: 5px;
        }

        .auth-tab {
            font-size: 11.5px;
            padding: 9px 4px;
        }
    }
}
</style>
