<template>
    <div class="authenticate-container">
        <vue-particles
            color="#ffffff"
            :particleOpacity="0.1"
            :particlesNumber="150"
            shapeType="polygon"
            :particleSize="4"
            linesColor="#ffffff"
            :linesWidth="1"
            :lineLinked="true"
            :lineOpacity="0.075"
            :linesDistance="150"
            :moveSpeed="0.75"
            :hoverEffect="false"
            hoverMode="bubble"
            :clickEffect="false"
        >
        </vue-particles>
        <lang-select class="set-language"></lang-select>
        <div class="tabs-container">
            <span class="logo-text">PANDORA</span>
            <div class="action-views">
                <div title="Go back to login form" v-if="action != 'login'" class="go-back" @click="navigateTo('login')">x</div>
                <login :action="action" v-if="action === 'login'"></login>
                <register :usertype="usertype" :step="step" :action="action" v-if="action === 'register'"></register>
                <reset :action="action" v-if="action === 'reset'"></reset>
            </div>
        </div>
        <el-dialog :title="$t('views.authenticate.index.dialog.title')" :visible.sync="backendServersError" :before-close="redirectToHomepage" center :close-on-click-modal="false">
            <span>{{ $t("views.authenticate.index.dialog.description") }}</span>
            <div slot="footer" class="dialog-footer">
                <el-button type="primary" @click="redirectToHomepage">{{ $t("views.authenticate.index.dialog.button") }}</el-button>
            </div>
        </el-dialog>
    </div>
</template>
<script>
import LangSelect from "@/components/LangSelect";

import { Login, Register, Reset } from "./components";

export default {
    name: "authenticate",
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
        Reset
    },
    data() {
        return {
            loadingWizard: false,
            backendServersError: false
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
        }
    },
    created() {
        console.log("created usertype: " + this.usertype);
    },
    mounted() {
        console.log("mounted: authenticate: " + this.action);
        
        if (this.isConfigured === false) {
            this.configureBackendServers();
        }
    },
    methods: {
        configureBackendServers() {
            this.loadingWizard = true;
            this.$store
                .dispatch("configureBackendServers", this.$config.server.backend)
                .then(status => {
                    if (status === true) {
                        this.isConfigured = true;
                        this.loadingWizard = false;
                        this.$router.push({
                            path: "/"
                        });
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
            this.$router.push({
                path: "/authenticate/?action=" + action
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
                font-size: 22px;
                position: absolute;
                right: 6px;
                top: 6px;
                width: 36px;
                height: 36px;
                line-height: 32px;
                text-align: center;
                border-radius: 50%;
                color: #888888;
                font-weight: bold;
                opacity: 0.85;
                cursor: pointer;
                z-index: 5;

                &:hover {
                    background-color: #f2f3f5;
                    color: #303133;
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
