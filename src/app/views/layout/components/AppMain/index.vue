<template>
    <section class="app-main">
        <div class="app-main-inner">
            <transition name="fade" mode="out-in">
                <keep-alive :include="cachedViews">
                    <router-view></router-view>
                </keep-alive>
            </transition>
        </div>
    </section>
</template>
<script>
import { mapGetters } from "vuex";

export default {
    name: "AppMain",
    created() {
        this._loadingSpinner = null;
    },
    computed: {
        ...mapGetters(["cachedViews", "is_online"])
    },
    mounted() {
        console.log("AppMain mounted, on-line: " + this.is_online);
        if (this.is_online === false) {
            this.toggleLoading();
        }
    },
    beforeDestroy() {
        this.closeLoadingSpinner();
    },
    methods: {
        closeLoadingSpinner() {
            if (this._loadingSpinner && typeof this._loadingSpinner.close === "function") {
                this._loadingSpinner.close();
            }
            this._loadingSpinner = null;
        },
        serviceUnavaliable() {
            this.closeLoadingSpinner();
            this._loadingSpinner = this.$loading({
                lock: true,
                target: ".app-main-inner",
                customClass: "lost-connectivity",
                text: this.$t('views.layout.components.AppMain.connection_lost'),
                spinner: "el-icon-loading",
                background: "rgba(255, 255, 255, 0)"
            });
        },
        toggleLoading() {
            if (this.is_online === true) {
                this.closeLoadingSpinner();
            } else {
                this.serviceUnavaliable();
            }
        }
    },
    watch: {
        is_online: function() {
            this.toggleLoading();
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss">
@import "~scss_vars";
.app-main {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    width: 100%;
    position: relative;
    overflow: hidden;

    .app-main-inner {
        width: 100%;
        min-width: 0;
        height: 100%;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        padding-top: 10px;

        .app-container {
            width: 100%;
            max-width: 100%;
            padding-right: 12px;
            padding-left: 12px;
            padding-bottom: 96px;
            padding-bottom: calc(96px + env(safe-area-inset-bottom));

            @media only screen and (max-width: 767px) {
                padding-right: 8px;
                padding-left: 8px;
                padding-bottom: 72px;
                padding-bottom: calc(72px + env(safe-area-inset-bottom));
            }
        }

        .lost-connectivity {
            .el-icon-loading {
                font-size: 48px;
            }
            .el-loading-text {
                background-color: #35224a;
                color: #fff;
                font-weight: bold;
                padding: 10px;
                font-size: 16px;
                max-width: 90vw;
            }
        }
    }
}
</style>
