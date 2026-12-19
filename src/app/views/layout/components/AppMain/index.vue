<template>
    <section class="app-main">
        <div class="app-main-inner" ref="scrollContainer">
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
import { readSessionState, writeSessionState } from "@/utils/viewState";
import { debounce } from "@/utils/helpers";
import { dismissAllTooltips, dismissOrphanedTooltips } from "@/utils/tooltipGuard";

var SCROLL_RESTORE_DELAYS = [0, 120, 350, 700, 1200, 1800];
var SCROLL_CANCEL_KEYS = ["PageDown", "PageUp", "ArrowDown", "ArrowUp", " ", "Spacebar", "Home", "End"];
var SCROLL_EXCLUDED_PATHS = ["/authenticate", "/authenticate/", "/404", "/401"];

export default {
    name: "AppMain",
    created() {
        this._loadingSpinner = null;
        this._scrollEl = null;
        this._restoreTimers = [];
        this._restoreSettlingTimer = null;
        this._isRestoringScroll = false;
        this._activeScrollPath = this.$route && this.$route.path ? this.$route.path : "";
        this._debouncedSaveScroll = debounce(() => {
            if (!this._isRestoringScroll && this._activeScrollPath) {
                this.saveScrollForPath(this._activeScrollPath);
            }
        }, 150);
    },
    computed: {
        ...mapGetters(["cachedViews", "is_online"])
    },
    mounted() {
        console.log("AppMain mounted, on-line: " + this.is_online);
        if (this.is_online === false) {
            this.toggleLoading();
        }
        this.bindScrollPersistence();
        this.scheduleScrollRestore(this._activeScrollPath, false);
    },
    beforeDestroy() {
        dismissAllTooltips();
        this.unbindScrollPersistence();
        this.closeLoadingSpinner();
    },
    methods: {
        isTrackableScrollPath(path) {
            return typeof path === "string" && path.length > 0 && SCROLL_EXCLUDED_PATHS.indexOf(path) === -1;
        },
        saveScrollForPath(path) {
            if (!this.isTrackableScrollPath(path)) {
                return;
            }
            var el = this._scrollEl || this.$refs.scrollContainer;
            if (!el) {
                return;
            }
            var top = Math.max(0, Math.round(el.scrollTop || 0));
            writeSessionState("scroll:" + path, top);
        },
        clearRestoreTimers() {
            if (Array.isArray(this._restoreTimers)) {
                for (var i = 0; i < this._restoreTimers.length; i++) {
                    clearTimeout(this._restoreTimers[i]);
                }
            }
            this._restoreTimers = [];
            if (this._restoreSettlingTimer) {
                clearTimeout(this._restoreSettlingTimer);
                this._restoreSettlingTimer = null;
            }
        },
        cancelScrollRestore() {
            this.clearRestoreTimers();
            this._isRestoringScroll = false;
        },
        finishScrollRestore() {
            this.clearRestoreTimers();
            this._restoreSettlingTimer = setTimeout(() => {
                this._restoreSettlingTimer = null;
                this._isRestoringScroll = false;
            }, 60);
        },
        scheduleScrollRestore(path, resetIfZero) {
            this.cancelScrollRestore();
            if (!this.isTrackableScrollPath(path)) {
                return;
            }
            var savedRaw = readSessionState("scroll:" + path, null);
            var savedTop = typeof savedRaw === "number" && isFinite(savedRaw) && savedRaw > 0 ? Math.round(savedRaw) : 0;
            if (savedTop <= 0) {
                if (resetIfZero) {
                    this.$nextTick(() => {
                        var el = this._scrollEl || this.$refs.scrollContainer;
                        if (el && this._activeScrollPath === path) {
                            el.scrollTop = 0;
                        }
                    });
                }
                return;
            }
            this._isRestoringScroll = true;
            var self = this;
            for (var i = 0; i < SCROLL_RESTORE_DELAYS.length; i++) {
                (function (delay, isLast) {
                    var timerId = setTimeout(function () {
                        if (!self._isRestoringScroll || self._activeScrollPath !== path) {
                            return;
                        }
                        var el = self._scrollEl || self.$refs.scrollContainer;
                        if (!el) {
                            if (isLast) {
                                self.finishScrollRestore();
                            }
                            return;
                        }
                        var maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
                        if (maxScroll >= savedTop - 4) {
                            el.scrollTop = savedTop;
                            self.finishScrollRestore();
                        } else {
                            if (maxScroll > el.scrollTop) {
                                el.scrollTop = Math.min(savedTop, maxScroll);
                            }
                            if (isLast) {
                                self.finishScrollRestore();
                            }
                        }
                    }, delay);
                    self._restoreTimers.push(timerId);
                })(SCROLL_RESTORE_DELAYS[i], i === SCROLL_RESTORE_DELAYS.length - 1);
            }
        },
        bindScrollPersistence() {
            var el = this.$refs.scrollContainer;
            if (!el) {
                return;
            }
            this._scrollEl = el;
            this._onContainerScroll = () => {
                dismissOrphanedTooltips();
                if (this._isRestoringScroll) {
                    return;
                }
                this._debouncedSaveScroll();
            };
            this._onUserScrollIntent = () => {
                if (this._isRestoringScroll) {
                    this.cancelScrollRestore();
                }
            };
            this._onWindowKeydown = (e) => {
                if (!this._isRestoringScroll || !e) {
                    return;
                }
                var key = e.key;
                if (key && SCROLL_CANCEL_KEYS.indexOf(key) !== -1) {
                    this.cancelScrollRestore();
                }
            };
            this._onBeforeUnload = () => {
                if (this._debouncedSaveScroll && typeof this._debouncedSaveScroll.clear === "function") {
                    this._debouncedSaveScroll.clear();
                }
                if (!this._isRestoringScroll && this._activeScrollPath) {
                    this.saveScrollForPath(this._activeScrollPath);
                }
            };
            el.addEventListener("scroll", this._onContainerScroll, { passive: true });
            el.addEventListener("wheel", this._onUserScrollIntent, { passive: true });
            el.addEventListener("touchstart", this._onUserScrollIntent, { passive: true });
            el.addEventListener("pointerdown", this._onUserScrollIntent, { passive: true });
            if (typeof window !== "undefined") {
                window.addEventListener("keydown", this._onWindowKeydown, { passive: true });
                window.addEventListener("beforeunload", this._onBeforeUnload);
            }
        },
        unbindScrollPersistence() {
            this.cancelScrollRestore();
            if (this._debouncedSaveScroll && typeof this._debouncedSaveScroll.clear === "function") {
                this._debouncedSaveScroll.clear();
            }
            if (this._scrollEl) {
                if (this._onContainerScroll) {
                    this._scrollEl.removeEventListener("scroll", this._onContainerScroll);
                }
                if (this._onUserScrollIntent) {
                    this._scrollEl.removeEventListener("wheel", this._onUserScrollIntent);
                    this._scrollEl.removeEventListener("touchstart", this._onUserScrollIntent);
                    this._scrollEl.removeEventListener("pointerdown", this._onUserScrollIntent);
                }
                this._scrollEl = null;
            }
            if (typeof window !== "undefined") {
                if (this._onWindowKeydown) {
                    window.removeEventListener("keydown", this._onWindowKeydown);
                }
                if (this._onBeforeUnload) {
                    window.removeEventListener("beforeunload", this._onBeforeUnload);
                }
            }
            this._onContainerScroll = null;
            this._onUserScrollIntent = null;
            this._onWindowKeydown = null;
            this._onBeforeUnload = null;
        },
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
        },
        "$route.path": function(newPath, oldPath) {
            if (newPath === oldPath) {
                return;
            }
            dismissAllTooltips();
            if (this._debouncedSaveScroll && typeof this._debouncedSaveScroll.clear === "function") {
                this._debouncedSaveScroll.clear();
            }
            if (oldPath && !this._isRestoringScroll) {
                this.saveScrollForPath(oldPath);
            }
            this._activeScrollPath = newPath || "";
            this.scheduleScrollRestore(this._activeScrollPath, true);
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
