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
        <div class="tabs-container">
            <span class="logo-text">PANDORA</span>
            <div class="action-views">
                <button
                    type="button"
                    aria-label="Close"
                    title="Go back to login form"
                    v-if="action != 'login'"
                    class="go-back"
                    @click="navigateTo('login')"
                >
                    <i class="el-icon-close" aria-hidden="true"></i>
                </button>
                <login :action="action" v-if="action === 'login'"></login>
                <register :usertype="usertype" :step="step" :action="action" v-if="action === 'register'"></register>
                <reset :action="action" v-if="action === 'reset'"></reset>
            </div>
        </div>
        <el-dialog :title="$t('views.authenticate.index.dialog.title')" :visible.sync="backendServersError" :before-close="redirectToHomepage" center :close-on-click-modal="false">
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

export default {
    name: "authenticate",
    mixins: [responsiveMixin],
    props: {
        action: {
            default: "login",
            type: String
        },
        usertype: {
            default: "",
            type: String
        },
        step: {
            default: 0,
            type: Number
        }
    },
    components: {
        LangSelect,
        Login,
        Register,
        Reset,
        VueParticles: function () {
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
            loadingWizard: false,
            backendServersError: false,
            prefersReducedMotion: false,
            isPageHidden: typeof document !== "undefined" ? Boolean(document.hidden) : false
        };
    },
    computed: {
        isConfigured: {
            get() {
                return this.$store.getters.is_configured;
            },
            set(value) {
                this.$store.dispatch("setIsConfigured", value);
            }
        },
        showParticles() {
            return !this.isMobile && !this.prefersReducedMotion && !this.isPageHidden;
        }
    },
    watch: {
        showParticles(newVal) {
            // node_modules/vue-particles has no beforeDestroy hook; stop any running RAF loop
            // both when hiding AND immediately before mounting a fresh instance.
            this.destroyParticles();
        }
    },
    created() {
        console.log("created usertype: " + this.usertype);
        if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
            this._reducedMotionMql = window.matchMedia("(prefers-reduced-motion: reduce)");
            this.prefersReducedMotion = Boolean(this._reducedMotionMql.matches);
        }
    },
    mounted() {
        console.log("mounted: authenticate: " + this.action);

        this._onVisibilityChange = () => {
            this.isPageHidden = typeof document !== "undefined" ? Boolean(document.hidden) : false;
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", this._onVisibilityChange);
        }

        if (this._reducedMotionMql) {
            this._onReducedMotionChange = (e) => {
                this.prefersReducedMotion = Boolean(e && e.matches);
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
        if (typeof document !== "undefined" && this._onVisibilityChange) {
            document.removeEventListener("visibilitychange", this._onVisibilityChange);
            this._onVisibilityChange = null;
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
            this.$store
                .dispatch("configureBackendServers", this.$config.server.backend)
                .then(status => {
                    if (status === true) {
                        this.isConfigured = true;
                        this.loadingWizard = false;
                        var hasToken = Boolean(this.$store && this.$store.getters && this.$store.getters.auth_token);
                        if (hasToken) {
                            var safeTarget = getSafeRedirect(this.$route && this.$route.query ? this.$route.query.redirect : "");
                            this.$router.replace(safeTarget || "/");
                        }
                    } else {
                        this.loadingWizard = false;
                        this.backendServersError = true;
                    }
                })
                .catch(error => {
                    console.log("==> configureBackendServers: ")
                    console.log(error);
                    this.loadingWizard = false;
                    this.backendServersError = true;
                });
        },
        navigateTo(action) {
            console.log("navigateTo" + action);
            var redirect = getSafeRedirect(this.$route && this.$route.query ? this.$route.query.redirect : "");
            this.$router.push({
                path: "/authenticate/",
                query: Object.assign({ action: action }, redirect ? { redirect: redirect } : {})
            });
        },
        redirectToHomepage() {
            window.location.href = this.$config.server.homepage;
        }
    }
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
    height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 48px 16px 28px;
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
    .logo {
        position: absolute;
        left: 5px;
        top: 5px;
        height: 50px;
        color: #ffffff;
        z-index: 999;
        cursor: pointer;
    }
    .logo-text {
        display: block;
        font-family: "Reislust", Helvetica Neue, Helvetica, Arial, sans-serif;
        font-size: 53px;
        line-height: 1.15;
        color: #ffffff;
        margin-bottom: 10px;
        text-align: left;
    }
    .tabs-container {
        z-index: 999;
        position: relative;
        margin: auto;
        width: auto;
        max-width: 100%;

        .action-views {
            background-color: rgba(255, 255, 255, 1);
            border-radius: 5px;
            position: relative;
            max-width: 100%;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);

            .go-back {
                font-size: 18px;
                position: absolute;
                right: 8px;
                top: 8px;
                width: 34px;
                height: 34px;
                padding: 0;
                border: none;
                background: transparent;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                color: #888888;
                font-weight: bold;
                opacity: 0.85;
                cursor: pointer;
                z-index: 5;
                transition: background-color 0.15s ease, color 0.15s ease;

                &:hover {
                    background-color: #f2f3f5;
                    color: #303133;
                    opacity: 1;
                }

                &:focus {
                    outline: 2px solid $ui-background;
                    outline-offset: 1px;
                }
            }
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

        .tabs-container {
            width: 100%;
        }

        .logo-text {
            font-size: 38px;
            text-align: center;
        }

        .tabs-container .action-views {
            width: 100%;
        }
    }
}
</style>
