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
                <span class="logo-text">PANDORA</span>
                <p class="logo-subtitle">Interactive Biomedical Data Analysis &amp; Machine Learning</p>
            </header>
            <div class="action-views">
                <div
                    class="auth-tablist"
                    role="tablist"
                    aria-label="Authentication options"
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
                        :aria-controls="'auth-panel-' + tab.id"
                        :tabindex="activeAction === tab.id ? 0 : -1"
                        :title="isTabDisabled(tab.id) ? demoDisabledMessage : ''"
                        :data-auth-tab="tab.id"
                        @click="selectTab(tab.id)"
                    >
                        {{ tab.label }}
                    </button>
                </div>

                <div v-if="isDemoServer" class="demo-mode-strip" role="status" aria-live="polite">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    <span>{{ demoNoticeText || demoDisabledMessage }}</span>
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
                    {{ $te("views.authenticate.index.dialog.retry") ? $t("views.authenticate.index.dialog.retry") : "Retry" }}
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

import { Login, Register, Reset } from "./components";

var AUTH_TABS = [
    { id: "login", label: "Sign In" },
    { id: "register", label: "Create Account" },
    { id: "reset", label: "Reset Password" },
];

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
    data() {
        return {
            authTabs: AUTH_TABS,
            loadingWizard: false,
            backendServersError: false,
            prefersReducedMotion: false,
            isPageHidden: typeof document !== "undefined" ? Boolean(document.hidden) : false,
            demoNoticeText: "",
        };
    },
    computed: {
        isConfigured: {
            get() {
                return this.$store.getters.is_configured;
            },
            set(value) {
                this.$store.dispatch("setIsConfigured", value);
            },
        },
        isDemoServer() {
            return Boolean(this.$config && this.$config.isDemoServer === true);
        },
        demoDisabledMessage() {
            if (this.$te && this.$te("globals.demo_server.function_disabled")) {
                return this.$t("globals.demo_server.function_disabled");
            }
            return "Account registration and password reset are disabled on this demo server.";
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
        containerSizeClass() {
            return "is-" + this.activeAction;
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
        this._onVisibilityChange = function () {
            self.isPageHidden = typeof document !== "undefined" ? Boolean(document.hidden) : false;
        };
        this._onGlobalKeydown = function (event) {
            if (!event || event.defaultPrevented) {
                return;
            }
            if (event.key === "Escape" || event.key === "Esc") {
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

        if (this.isConfigured === false) {
            this.configureBackendServers();
        }
    },
    beforeDestroy() {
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
            return this.isDemoServer && tabId !== "login";
        },
        focusTab(tabId) {
            var refEntry = this.$refs["authTab_" + tabId];
            var btn = Array.isArray(refEntry) ? refEntry[0] : refEntry;
            if (btn && typeof btn.focus === "function") {
                btn.focus();
            }
        },
        selectTab(tabId) {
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
            this.configureBackendServers();
        },
        configureBackendServers() {
            this.loadingWizard = true;
            var self = this;
            this.$store
                .dispatch("configureBackendServers", this.$config.server.backend)
                .then(function (status) {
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
                        self.loadingWizard = false;
                        self.backendServersError = true;
                    }
                })
                .catch(function (error) {
                    console.log("==> configureBackendServers: ");
                    console.log(error);
                    self.loadingWizard = false;
                    self.backendServersError = true;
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
        margin-bottom: 14px;
        text-align: left;
    }

    .logo-text {
        display: block;
        font-family: "Reislust", "Helvetica Neue", Helvetica, Arial, sans-serif;
        font-size: 50px;
        line-height: 1.08;
        color: #ffffff;
        margin: 0 0 4px;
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
            text-align: center;
            margin-bottom: 12px;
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
