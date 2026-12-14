<template>
    <div class="layout-root">
        <div class="app-wrapper" :class="classObj">
            <div v-if="isCompact && sidebar.opened" class="drawer-bg" @click="handleClickOutside"></div>
            <sidebar class="sidebar-container"></sidebar>
            <div class="main-container">
                <navbar @open-command-palette="openCommandPalette"></navbar>
                <div class="main-workspace-split" :class="workspaceSplitClass">
                    <div class="main-content-column">
                        <div v-if="isMobile && hasActiveSelections" class="mobile-selection-bar">
                            <selected-files></selected-files>
                        </div>
                        <tags-view></tags-view>
                        <closed-loop-bar v-if="isAuthenticated"></closed-loop-bar>
                        <app-main></app-main>
                    </div>
                    <TerminalComponent
                        v-if="terminalIsOpen"
                        :isTerminalOpen="terminalIsOpen"
                        :isCompact="isCompact"
                        @close="closeTerminal"
                    ></TerminalComponent>
                </div>
            </div>
        </div>
        <!-- System update overlay and notification -->
        <div v-if="systemUpdate === true">
            <div class="system_update-overlay"></div>
            <div class="system_update">
                <span>{{ $t("views.layout.index.system_update_in_progress") }}</span>
            </div>
        </div>
        <command-palette
            v-if="isAuthenticated"
            :visible.sync="commandPaletteVisible"
            @close="closeCommandPalette"
        ></command-palette>
        <figure-pack-drawer
            v-if="figurePackLoaded"
            :visible.sync="figurePackVisible"
            @close="closeFigurePack"
        ></figure-pack-drawer>
        <queue-completion-watcher v-if="isAuthenticated"></queue-completion-watcher>
    </div>
</template>
<script>
import { mapGetters, mapMutations } from "vuex";
import { Navbar, Sidebar, AppMain, TagsView } from "./components";
import SelectedFiles from "@/components/SelectedFiles";
import CommandPalette from "@/components/CommandPalette";
import responsiveMixin from "@/utils/responsiveMixin";
import { loadAsyncChunk } from "@/utils/chunkRecovery";
import { subscribeFigurePackUI } from "@/utils/closedLoopSession";
import { subscribeAskAssistant } from "@/utils/assistantBus";

export default {
    name: "layout",
    mixins: [responsiveMixin],
    components: {
        Navbar,
        Sidebar,
        AppMain,
        TagsView,
        SelectedFiles,
        CommandPalette,
        ClosedLoopBar: () =>
            loadAsyncChunk(() => import(/* webpackChunkName: "closed-loop-bar" */ "@/components/ClosedLoopBar")),
        FigurePackDrawer: () =>
            loadAsyncChunk(() => import(/* webpackChunkName: "figure-pack-drawer" */ "@/components/FigurePackDrawer")),
        QueueCompletionWatcher: () =>
            loadAsyncChunk(() => import(/* webpackChunkName: "queue-watcher" */ "@/components/QueueCompletionWatcher")),
        TerminalComponent: () =>
            loadAsyncChunk(() => import(/* webpackChunkName: "terminal-component" */ "@/components/TerminalComponent")),
    },
    data() {
        return {
            commandPaletteVisible: false,
            figurePackVisible: false,
            figurePackLoaded: false,
        };
    },
    computed: {
        ...mapGetters([
            "sidebar",
            "systemUpdate",
            "selectedFiles",
            "pandoraExplorationSelectedQueueID",
            "terminalIsOpen",
            "terminalDockPosition",
            "terminalIsMaximized",
            "auth_token",
        ]),
        isAuthenticated() {
            return Boolean(this.auth_token);
        },
        classObj() {
            return {
                showSidebar: this.sidebar.opened,
                hideSidebar: !this.sidebar.opened,
                withoutAnimation: this.sidebar.withoutAnimation,
                mobile: this.isCompact,
            };
        },
        workspaceSplitClass() {
            if (!this.isCompact && this.terminalIsOpen && !this.terminalIsMaximized && this.terminalDockPosition === "right") {
                return "is-dock-right";
            }
            return "is-dock-bottom";
        },
        hasActiveSelections() {
            return (this.selectedFiles && this.selectedFiles.length > 0) || !!this.pandoraExplorationSelectedQueueID;
        },
    },
    watch: {
        isAuthenticated(authed) {
            if (!authed) {
                this.commandPaletteVisible = false;
            }
        },
        $route() {
            if (this.isCompact && this.sidebar.opened) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        },
        systemUpdate(newValue, oldValue) {
            if (oldValue === true && newValue === false) {
                console.log("System update completed, refreshing page...");
                window.location.reload();
            }
        },
        terminalIsOpen() {
            this.scheduleWorkspaceResize();
        },
        terminalDockPosition() {
            this.scheduleWorkspaceResize();
        },
        terminalIsMaximized() {
            this.scheduleWorkspaceResize();
        },
    },
    created() {
        this._workspaceResizeRaf = null;
        this._workspaceResizeTimer = null;
        this._unsubFigurePackUI = null;
        this._unsubAskAssistant = null;
        this._destroyed = false;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        window.addEventListener("online", this.changeOnlineStatus);
        window.addEventListener("offline", this.changeOnlineStatus);
        window.addEventListener("keydown", this.handleKeydown);
        this.changeOnlineStatus();
        var self = this;
        this._unsubFigurePackUI = subscribeFigurePackUI(function (payload) {
            if (payload && payload.action === "open") {
                self.openFigurePack();
            } else if (payload && payload.action === "close") {
                self.closeFigurePack();
            }
        });
        this._unsubAskAssistant = subscribeAskAssistant(function () {
            if (self._destroyed || !self.isAuthenticated) {
                return;
            }
            self.$store.dispatch("openAssistantPanel", { toggle: false, isCompact: self.isCompact });
        });
    },
    methods: {
        ...mapMutations({
            SET_TERMINAL_OPEN: "SET_TERMINAL_OPEN",
        }),
        closeTerminal() {
            this.SET_TERMINAL_OPEN(false);
        },
        cancelWorkspaceResize() {
            if (this._workspaceResizeRaf !== null) {
                if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(this._workspaceResizeRaf);
                }
                this._workspaceResizeRaf = null;
            }
            if (this._workspaceResizeTimer !== null) {
                clearTimeout(this._workspaceResizeTimer);
                this._workspaceResizeTimer = null;
            }
        },
        scheduleWorkspaceResize() {
            var self = this;
            this.cancelWorkspaceResize();
            this.$nextTick(function () {
                if (self._destroyed || typeof window === "undefined") {
                    return;
                }
                var emit = function () {
                    self._workspaceResizeRaf = null;
                    self._workspaceResizeTimer = null;
                    if (self._destroyed || typeof window === "undefined") {
                        return;
                    }
                    try {
                        window.dispatchEvent(new Event("resize"));
                    } catch (e) {
                        var evt = document.createEvent("UIEvents");
                        evt.initUIEvent("resize", true, false, window, 0);
                        window.dispatchEvent(evt);
                    }
                };
                if (typeof window.requestAnimationFrame === "function") {
                    self._workspaceResizeRaf = window.requestAnimationFrame(emit);
                } else {
                    self._workspaceResizeTimer = setTimeout(emit, 16);
                }
            });
        },
        openFigurePack() {
            this.figurePackLoaded = true;
            this.figurePackVisible = true;
        },
        closeFigurePack() {
            this.figurePackVisible = false;
        },
        openCommandPalette() {
            if (!this.isAuthenticated) {
                return;
            }
            if (this.isCompact && this.sidebar && this.sidebar.opened) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
            this.commandPaletteVisible = true;
        },
        closeCommandPalette() {
            this.commandPaletteVisible = false;
        },
        toggleCommandPalette() {
            if (!this.isAuthenticated) {
                return;
            }
            if (this.commandPaletteVisible) {
                this.closeCommandPalette();
            } else {
                this.openCommandPalette();
            }
        },
        changeOnlineStatus() {
            this.$store.dispatch("setIsOnline", navigator.onLine);
        },
        handleClickOutside() {
            this.$store.dispatch("closeSideBar", { withoutAnimation: false });
        },
        handleKeydown(event) {
            if (
                this.isAuthenticated &&
                event &&
                (event.ctrlKey || event.metaKey) &&
                !event.altKey &&
                String(event.key || "").toLowerCase() === "k"
            ) {
                event.preventDefault();
                this.toggleCommandPalette();
                return;
            }
            if (event && event.key === "Escape" && this.commandPaletteVisible) {
                event.preventDefault();
                this.closeCommandPalette();
                return;
            }
            const target = event && event.target ? event.target : null;
            if (target) {
                const tag = target.tagName ? String(target.tagName).toLowerCase() : "";
                if (tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable) {
                    return;
                }
            }
            if (
                this.isAuthenticated &&
                event &&
                (event.ctrlKey || event.metaKey) &&
                event.shiftKey &&
                !event.altKey &&
                String(event.key || "").toLowerCase() === "a"
            ) {
                event.preventDefault();
                this.$store.dispatch("openAssistantPanel", { toggle: true, isCompact: this.isCompact });
                return;
            }
            if (event.key === "Escape" && this.isCompact && this.sidebar.opened) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        },
    },
    beforeDestroy() {
        this._destroyed = true;
        this.cancelWorkspaceResize();
        window.removeEventListener("online", this.changeOnlineStatus);
        window.removeEventListener("offline", this.changeOnlineStatus);
        window.removeEventListener("keydown", this.handleKeydown);
        if (this._unsubFigurePackUI) {
            this._unsubFigurePackUI();
            this._unsubFigurePackUI = null;
        }
        if (this._unsubAskAssistant) {
            this._unsubAskAssistant();
            this._unsubAskAssistant = null;
        }
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.layout-root {
    position: relative;
    width: 100%;
    height: 100%;
    height: 100dvh;
    overflow: hidden;
}

.app-wrapper {
    position: relative;
    height: 100%;
    display: flex;
    width: 100%;
    overflow: hidden;
}

.main-container {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
}

/* Keep free of transform, filter, and z-index so fixed float/maximized/mobile sheets anchor to viewport */
.main-workspace-split {
    display: flex;
    flex: 1 1 0%;
    min-height: 0;
    min-width: 0;
    overflow: hidden;

    &.is-dock-bottom {
        flex-direction: column;
    }

    &.is-dock-right {
        flex-direction: row;
    }
}

.main-content-column {
    flex: 1 1 0%;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.drawer-bg {
    background: rgba(15, 23, 42, 0.56);
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    width: auto;
    height: auto;
    position: fixed;
    z-index: 1001;
}

.mobile-selection-bar {
    flex: 0 0 auto;
    width: 100%;
    background: #f8fafc;
    padding: 5px 10px;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    border-bottom: 1px solid #e2e8f0;
    &::-webkit-scrollbar {
        display: none;
    }
}

.system_update {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background-color: #0f172a;
    color: #f8fafc;
    border: 1px solid rgba(251, 191, 36, 0.5);
    padding: 20px 36px;
    border-radius: 12px;
    box-shadow: 0 18px 44px rgba(15, 23, 42, 0.35);
    font-size: 15px;
    z-index: 1050;
    max-width: 90vw;
    text-align: center;

    span {
        font-weight: 600;
    }
}

.system_update-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(15, 23, 42, 0.55);
    z-index: 1040;
    display: flex;
    justify-content: center;
    align-items: center;
}

@media (max-width: 767px) {
    .system_update {
        padding: 15px 24px;
        font-size: 14px;
    }
}
</style>
