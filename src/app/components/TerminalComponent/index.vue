<template>
    <div class="terminal-container" :style="{ height: localTerminalHeight + 'px' }">
        <!-- Resize Handle -->
        <div
            class="resize-handle"
            role="separator"
            aria-orientation="horizontal"
            :aria-label="resizeHandleLabel"
            @mousedown="startResizing"
            @touchstart.prevent="startResizing"
        >
            <span class="resize-grip"></span>
        </div>
        <div class="terminal-header">
            <el-tabs v-model="mainTab" type="border-card" class="tab-container-title">
                <el-tab-pane :label="logsTabLabel" name="logs"></el-tab-pane>
                <el-tab-pane :label="assistantTabLabel" name="assistant"></el-tab-pane>
            </el-tabs>
            <div class="terminal-actions">
                <span v-if="mainTab === 'logs' && activeTab && activeTotalCount > 0" class="line-count-pill" :title="activeCountTooltip">
                    {{ activeCountBadge }}
                </span>
                <el-button
                    v-if="mainTab === 'logs'"
                    :icon="scrollEnabled ? 'el-icon-video-pause' : 'el-icon-video-play'"
                    :title="scrollToggleLabel"
                    :aria-label="scrollToggleLabel"
                    :aria-pressed="String(!scrollEnabled)"
                    @click="toggleAutoScroll"
                    class="utility-button"
                    :class="{ 'is-paused': !scrollEnabled }"
                ></el-button>
                <el-button
                    v-if="mainTab === 'logs'"
                    icon="el-icon-delete"
                    :title="clearLogsLabel"
                    :aria-label="clearLogsLabel"
                    @click="clearActiveLogs"
                    class="utility-button"
                ></el-button>
                <el-button
                    v-if="mainTab === 'logs'"
                    icon="el-icon-copy-document"
                    :title="copyLogsLabel"
                    :aria-label="copyLogsLabel"
                    @click="copyToClipboard($event)"
                    class="utility-button"
                ></el-button>
                <el-button
                    v-if="!isMaximized"
                    icon="el-icon-full-screen"
                    :title="maximizeLabel"
                    :aria-label="maximizeLabel"
                    @click="maximizeTerminal"
                    class="utility-button"
                ></el-button>
                <el-button
                    v-else
                    icon="el-icon-minus"
                    :title="restoreLabel"
                    :aria-label="restoreLabel"
                    @click="minimizeTerminal"
                    class="utility-button"
                ></el-button>
                <el-button
                    icon="el-icon-close"
                    :title="closeLabel"
                    :aria-label="closeLabel"
                    @click="$emit('close')"
                    class="close-button"
                ></el-button>
            </div>
        </div>
        <div v-if="mainTab === 'logs'" class="terminal-body">
            <!-- Tabbed Logs Output -->
            <el-tabs v-if="logTabKeys.length > 0" v-model="activeTab" type="border-card" class="tab-container-logs">
                <el-tab-pane
                    v-for="normalizedLogType in logTabKeys"
                    :key="normalizedLogType"
                    :name="normalizedLogType"
                    :lazy="true"
                >
                    <span slot="label" class="log-tab-label">
                        <span>{{ formatLabel(normalizedLogType) }}</span>
                        <span class="tab-count-badge">{{ formatTabBadge(normalizedLogType) }}</span>
                    </span>
                    <div :ref="'logContainer-' + normalizedLogType" class="logs-output" @scroll="checkIfUserScrolled">
                        <div
                            v-for="(line, index) in displayLogs[normalizedLogType]"
                            :key="normalizedLogType + '-' + ((lineStartNumbers[normalizedLogType] || 1) + index)"
                            class="log-line"
                        >
                            <span class="log-line-number">{{ (lineStartNumbers[normalizedLogType] || 1) + index }}</span>{{ line }}
                        </div>
                        <div v-if="displayLogs[normalizedLogType].length === 0" class="log-line log-line-muted">
                            {{ emptyLogTabLabel }}
                        </div>
                        <div v-if="activeTab === normalizedLogType" class="blinking-cursor" aria-hidden="true">_</div>
                    </div>
                </el-tab-pane>
            </el-tabs>
            <div v-else class="logs-output logs-empty">
                <div class="log-line">{{ waitingLogsLabel }} <span class="blinking-cursor" aria-hidden="true">_</span></div>
            </div>
        </div>
        <div v-else-if="mainTab === 'assistant'" class="terminal-body">
            <!-- Assistant Output Tabs -->
            <el-tabs v-model="llmActiveTab" type="border-card" class="tab-container-logs">
                <el-tab-pane label="Output" name="output" :lazy="true">
                    <div class="assistant-empty-state">
                        <div class="assistant-card">
                            <i class="el-icon-cpu assistant-card-icon" aria-hidden="true"></i>
                            <div class="assistant-card-title">{{ assistantComingSoonTitle }}</div>
                            <p class="assistant-card-desc">{{ assistantComingSoonDesc }}</p>
                        </div>
                    </div>
                </el-tab-pane>
            </el-tabs>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { fetchLiveLogs } from "@/api/backend";
import { createVisibilityPoller } from "@/utils/visibilityPoll";
import handleClipboard from "@/utils/clipboard";

const MAX_LOG_LINES = 1000;
const POLL_INTERVAL_MS = 2500;
const MIN_TERMINAL_HEIGHT = 140;

function getDefaultTerminalHeight() {
    if (typeof window === "undefined") {
        return 300;
    }
    return Math.min(320, Math.max(180, Math.floor(window.innerHeight * 0.42)));
}

function clampTerminalHeight(height) {
    const num = Number(height);
    if (!isFinite(num) || num <= 0) {
        return getDefaultTerminalHeight();
    }
    if (typeof window === "undefined") {
        return Math.max(MIN_TERMINAL_HEIGHT, Math.round(num));
    }
    const maxHeight = Math.max(MIN_TERMINAL_HEIGHT, window.innerHeight - 40);
    return Math.min(maxHeight, Math.max(MIN_TERMINAL_HEIGHT, Math.round(num)));
}

export default {
    name: "TerminalComponent",
    props: {
        isTerminalOpen: {
            type: Boolean,
            default: true,
        },
    },
    data() {
        const getters = this.$store && this.$store.getters ? this.$store.getters : {};
        const storedHeight = clampTerminalHeight(getters.terminalHeight);
        const storedMaximized = Boolean(getters.terminalIsMaximized);
        const initialHeight = storedMaximized && typeof window !== "undefined" ? window.innerHeight : storedHeight;
        return {
            mainTab: getters.terminalMainTab || "logs",
            activeTab: "",
            llmActiveTab: getters.terminalLlmActiveTab || "output",

            displayLogs: {}, // Map of normalizedKey -> Object.freeze(string[]) (ring buffer capped at 1,000)
            tabLabels: {}, // Map of normalizedKey -> original raw label for display
            lineCounts: {}, // Map of normalizedKey -> total server lines received
            lineStartNumbers: {}, // Map of normalizedKey -> 1-based line number of first displayed line

            scrollEnabled: true,
            localTerminalHeight: initialHeight,
            isResizing: false,
            startY: 0,
            startHeight: 0,
            isMaximized: storedMaximized,
        };
    },
    computed: {
        logTabKeys() {
            return Object.keys(this.displayLogs);
        },
        activeDisplayedCount() {
            if (!this.activeTab || !this.displayLogs[this.activeTab]) {
                return 0;
            }
            return this.displayLogs[this.activeTab].length;
        },
        activeTotalCount() {
            if (!this.activeTab) {
                return 0;
            }
            return this.lineCounts[this.activeTab] || 0;
        },
        activeCountBadge() {
            if (this.activeTotalCount > this.activeDisplayedCount) {
                return this.activeDisplayedCount + " / " + this.activeTotalCount + " lines";
            }
            return this.activeDisplayedCount + (this.activeDisplayedCount === 1 ? " line" : " lines");
        },
        activeCountTooltip() {
            if (this.activeTotalCount > MAX_LOG_LINES && this.activeDisplayedCount === MAX_LOG_LINES) {
                return "Showing last " + MAX_LOG_LINES + " of " + this.activeTotalCount + " lines";
            }
            return this.activeCountBadge;
        },
        logsTabLabel() {
            return this.$te("components.TerminalComponent.tabs.logs")
                ? this.$t("components.TerminalComponent.tabs.logs")
                : "Logs";
        },
        assistantTabLabel() {
            return this.$te("components.TerminalComponent.tabs.assistant")
                ? this.$t("components.TerminalComponent.tabs.assistant")
                : "Assistant";
        },
        scrollToggleLabel() {
            if (this.scrollEnabled) {
                return this.$te("components.TerminalComponent.actions.pause_scroll")
                    ? this.$t("components.TerminalComponent.actions.pause_scroll")
                    : "Pause auto-scroll";
            }
            return this.$te("components.TerminalComponent.actions.resume_scroll")
                ? this.$t("components.TerminalComponent.actions.resume_scroll")
                : "Resume auto-scroll";
        },
        clearLogsLabel() {
            return this.$te("components.TerminalComponent.actions.clear")
                ? this.$t("components.TerminalComponent.actions.clear")
                : "Clear log view";
        },
        copyLogsLabel() {
            return this.$te("components.TerminalComponent.actions.copy")
                ? this.$t("components.TerminalComponent.actions.copy")
                : "Copy logs";
        },
        maximizeLabel() {
            return this.$te("components.TerminalComponent.actions.maximize")
                ? this.$t("components.TerminalComponent.actions.maximize")
                : "Maximize";
        },
        restoreLabel() {
            return this.$te("components.TerminalComponent.actions.restore")
                ? this.$t("components.TerminalComponent.actions.restore")
                : "Restore";
        },
        closeLabel() {
            return this.$te("components.TerminalComponent.actions.close")
                ? this.$t("components.TerminalComponent.actions.close")
                : "Close";
        },
        resizeHandleLabel() {
            return this.$te("components.TerminalComponent.actions.resize")
                ? this.$t("components.TerminalComponent.actions.resize")
                : "Resize terminal";
        },
        waitingLogsLabel() {
            return this.$te("components.TerminalComponent.waiting_logs")
                ? this.$t("components.TerminalComponent.waiting_logs")
                : "Waiting for live logs...";
        },
        emptyLogTabLabel() {
            return this.$te("components.TerminalComponent.empty_tab")
                ? this.$t("components.TerminalComponent.empty_tab")
                : "No new log lines yet.";
        },
        assistantComingSoonTitle() {
            return this.$te("components.TerminalComponent.assistant.coming_soon_title")
                ? this.$t("components.TerminalComponent.assistant.coming_soon_title")
                : "AI Assistant coming soon";
        },
        assistantComingSoonDesc() {
            return this.$te("components.TerminalComponent.assistant.coming_soon_desc")
                ? this.$t("components.TerminalComponent.assistant.coming_soon_desc")
                : "Interactive analysis guidance and automated log diagnostics will appear here in a future release.";
        },
    },
    watch: {
        isTerminalOpen(newVal) {
            if (newVal && this.mainTab === "logs") {
                if (this._logPoller) {
                    this._logPoller.trigger();
                }
            } else {
                this.cancelInFlightRequest();
            }
        },
        mainTab(newVal) {
            if (this.$store) {
                this.$store.dispatch("setTerminalMainTab", newVal);
            }
            if (newVal === "logs" && this.isTerminalOpen) {
                if (this._logPoller) {
                    this._logPoller.trigger();
                }
                if (this.scrollEnabled) {
                    this.scrollActiveToBottom();
                }
            } else {
                this.cancelInFlightRequest();
            }
        },
        activeTab(newVal) {
            if (newVal && this.$store) {
                this.$store.dispatch("setTerminalActiveTab", newVal);
            }
            if (newVal && this.scrollEnabled) {
                this.scrollActiveToBottom();
            }
        },
        llmActiveTab(newVal) {
            if (newVal && this.$store) {
                this.$store.dispatch("setTerminalLlmActiveTab", newVal);
            }
        },
    },
    created() {
        // Non-reactive state to prevent Vue 2 observer overhead
        this._originalLabels = Object.create(null);
        this._offsets = Object.create(null);
        this._totalLines = Object.create(null);
        this._buffers = Object.create(null);
        this._logPoller = null;
        this._cancelSource = null;
        this._resizeRafId = null;
        this._pendingPointerY = null;
        const getters = this.$store && this.$store.getters ? this.$store.getters : {};
        this._restoredHeight = clampTerminalHeight(getters.terminalHeight);
        this._destroyed = false;
    },
    mounted() {
        this._logPoller = createVisibilityPoller({
            fn: () => this.fetchLogs(),
            interval: POLL_INTERVAL_MS,
            shouldRun: () => Boolean(this.isTerminalOpen && this.mainTab === "logs" && !this._destroyed),
            immediate: Boolean(this.isTerminalOpen && this.mainTab === "logs"),
        });
    },
    methods: {
        getPointerY(event) {
            if (event.touches && event.touches.length > 0) {
                return event.touches[0].clientY;
            }
            if (event.changedTouches && event.changedTouches.length > 0) {
                return event.changedTouches[0].clientY;
            }
            return event.clientY;
        },
        maximizeTerminal() {
            if (!this.isMaximized) {
                this._restoredHeight = clampTerminalHeight(this.localTerminalHeight);
            }
            this.localTerminalHeight = typeof window !== "undefined" ? window.innerHeight : 600;
            this.isMaximized = true;
            if (this.$store) {
                this.$store.dispatch("setTerminalHeight", this._restoredHeight);
                this.$store.dispatch("setTerminalMaximized", true);
            }
            if (this.scrollEnabled) {
                this.scrollActiveToBottom();
            }
        },
        minimizeTerminal() {
            const restored = clampTerminalHeight(this._restoredHeight || getDefaultTerminalHeight());
            this.localTerminalHeight = restored;
            this.isMaximized = false;
            if (this.$store) {
                this.$store.dispatch("setTerminalHeight", restored);
                this.$store.dispatch("setTerminalMaximized", false);
            }
            if (this.scrollEnabled) {
                this.scrollActiveToBottom();
            }
        },
        toggleAutoScroll() {
            this.scrollEnabled = !this.scrollEnabled;
            if (this.scrollEnabled) {
                this.scrollActiveToBottom();
            }
        },
        clearActiveLogs() {
            const tab = this.activeTab;
            if (!tab || !this.displayLogs[tab]) {
                return;
            }
            this._buffers[tab] = [];
            this.$set(this.displayLogs, tab, Object.freeze([]));
            this.$set(this.lineStartNumbers, tab, (this._totalLines[tab] || 0) + 1);
        },
        copyToClipboard(event) {
            if (this.mainTab !== "logs") {
                return;
            }
            const activeList = this.activeTab && this.displayLogs[this.activeTab] ? this.displayLogs[this.activeTab] : [];
            const activeLogs = activeList.join("\n");
            if (!activeLogs) {
                this.$message.info("No log lines to copy");
                return;
            }
            if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard
                    .writeText(activeLogs)
                    .then(() => {
                        this.$message.success("Copied to clipboard");
                    })
                    .catch(() => {
                        if (event) {
                            handleClipboard(activeLogs, event);
                        } else {
                            this.$message.error("Failed to copy");
                        }
                    });
            } else if (event) {
                handleClipboard(activeLogs, event);
            } else {
                this.$message.error("Failed to copy");
            }
        },
        cancelInFlightRequest() {
            if (this._cancelSource) {
                this._cancelSource.cancel("Terminal log fetch cancelled");
                this._cancelSource = null;
            }
        },
        buildRawOffsetsPayload() {
            const payload = {};
            const keys = Object.keys(this._offsets);
            for (let i = 0; i < keys.length; i++) {
                const normalizedKey = keys[i];
                const rawKey = this._originalLabels[normalizedKey] || normalizedKey;
                payload[rawKey] = this._offsets[normalizedKey];
            }
            return payload;
        },
        fetchLogs() {
            this.cancelInFlightRequest();
            const source = axios.CancelToken.source();
            this._cancelSource = source;
            const rawOffsets = this.buildRawOffsetsPayload();

            return fetchLiveLogs(rawOffsets, {
                silentError: true,
                cancelToken: source.token,
                paramsSerializer: function (params) {
                    const map = params && params.offset ? params.offset : {};
                    const parts = [];
                    const mapKeys = Object.keys(map);
                    for (let i = 0; i < mapKeys.length; i++) {
                        const rawKey = mapKeys[i];
                        parts.push("offset[" + encodeURIComponent(rawKey) + "]=" + encodeURIComponent(map[rawKey]));
                    }
                    return parts.join("&");
                },
            })
                .then((response) => {
                    if (this._cancelSource === source) {
                        this._cancelSource = null;
                    }
                    if (this._destroyed) {
                        return;
                    }
                    if (response && response.data && response.data.success && response.data.logs) {
                        this.updateLogs(response.data.logs);
                    }
                })
                .catch((error) => {
                    if (this._cancelSource === source) {
                        this._cancelSource = null;
                    }
                    if (axios.isCancel(error) || this._destroyed) {
                        return;
                    }
                });
        },
        updateLogs(newLogs) {
            let activeAddedCount = 0;
            const rawKeys = Object.keys(newLogs);

            for (let i = 0; i < rawKeys.length; i++) {
                const rawKey = rawKeys[i];
                const normalizedLogType = this.normalizeLogType(rawKey);

                if (!Object.prototype.hasOwnProperty.call(this._buffers, normalizedLogType)) {
                    this._originalLabels[normalizedLogType] = rawKey;
                    this._offsets[normalizedLogType] = 0;
                    this._totalLines[normalizedLogType] = 0;
                    this._buffers[normalizedLogType] = [];
                    this.$set(this.tabLabels, normalizedLogType, rawKey);
                    this.$set(this.displayLogs, normalizedLogType, Object.freeze([]));
                    this.$set(this.lineCounts, normalizedLogType, 0);
                    this.$set(this.lineStartNumbers, normalizedLogType, 1);
                } else {
                    this._originalLabels[normalizedLogType] = rawKey;
                }

                const chunk = Array.isArray(newLogs[rawKey]) ? newLogs[rawKey] : [];
                if (chunk.length > 0) {
                    // Advance server offset strictly by number of lines received from backend
                    this._offsets[normalizedLogType] += chunk.length;
                    this._totalLines[normalizedLogType] += chunk.length;

                    const buf = this._buffers[normalizedLogType];
                    for (let j = 0; j < chunk.length; j++) {
                        const entry = chunk[j];
                        const text =
                            typeof entry === "string"
                                ? entry
                                : (entry && typeof entry.content !== "undefined" && entry.content !== null ? String(entry.content) : "");
                        buf.push(Object.freeze(text));
                    }

                    // Keep 1,000-line ring buffer per tab
                    if (buf.length > MAX_LOG_LINES) {
                        buf.splice(0, buf.length - MAX_LOG_LINES);
                    }

                    const totalSeen = this._totalLines[normalizedLogType];
                    this.$set(this.displayLogs, normalizedLogType, Object.freeze(buf.slice()));
                    this.$set(this.lineCounts, normalizedLogType, totalSeen);
                    this.$set(this.lineStartNumbers, normalizedLogType, totalSeen - buf.length + 1);

                    if (normalizedLogType === this.activeTab) {
                        activeAddedCount += chunk.length;
                    }
                }
            }

            if (!this.activeTab || !this.displayLogs[this.activeTab]) {
                this.setActiveTab();
            } else if (activeAddedCount > 0 && this.scrollEnabled) {
                this.scrollActiveToBottom();
            }
        },
        setActiveTab() {
            const availableTabs = Object.keys(this.displayLogs);
            if (!availableTabs.length) {
                this.activeTab = "";
                return;
            }
            const storedTab = this.$store && this.$store.getters ? this.$store.getters.terminalActiveTab : null;
            if (storedTab && Object.prototype.hasOwnProperty.call(this.displayLogs, storedTab)) {
                this.activeTab = storedTab;
                return;
            }
            const tabWithContent = availableTabs.find((tab) => this.displayLogs[tab].length > 0);
            this.activeTab = tabWithContent || availableTabs[0];
        },
        normalizeLogType(logType) {
            return String(logType || "").toLowerCase().replace(/\s+/g, "-");
        },
        formatLabel(normalizedLogType) {
            return this.tabLabels[normalizedLogType] || this._originalLabels[normalizedLogType] || normalizedLogType;
        },
        formatTabBadge(normalizedLogType) {
            const total = this.lineCounts[normalizedLogType] || 0;
            const shown = this.displayLogs[normalizedLogType] ? this.displayLogs[normalizedLogType].length : 0;
            if (total > MAX_LOG_LINES && shown === MAX_LOG_LINES) {
                return shown + "/" + total;
            }
            return String(shown);
        },
        getActiveLogContainer() {
            if (!this.activeTab) {
                return null;
            }
            const refEntry = this.$refs["logContainer-" + this.activeTab];
            return Array.isArray(refEntry) ? refEntry[0] : refEntry || null;
        },
        checkIfUserScrolled() {
            const logContainer = this.getActiveLogContainer();
            if (logContainer) {
                this.scrollEnabled = logContainer.scrollTop + logContainer.clientHeight >= logContainer.scrollHeight - 10;
            }
        },
        scrollActiveToBottom() {
            this.$nextTick(() => {
                if (this._destroyed || this.mainTab !== "logs") {
                    return;
                }
                const logContainer = this.getActiveLogContainer();
                if (logContainer && typeof logContainer.scrollHeight !== "undefined") {
                    logContainer.scrollTop = logContainer.scrollHeight;
                }
            });
        },
        cancelPendingResizeRaf() {
            if (this._resizeRafId !== null) {
                if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(this._resizeRafId);
                } else {
                    clearTimeout(this._resizeRafId);
                }
                this._resizeRafId = null;
            }
            this._pendingPointerY = null;
        },
        startResizing(event) {
            this.isResizing = true;
            this.startY = this.getPointerY(event);
            this.startHeight = this.localTerminalHeight;

            document.addEventListener("mousemove", this.resizing);
            document.addEventListener("mouseup", this.stopResizing);
            document.addEventListener("touchmove", this.resizing, { passive: false });
            document.addEventListener("touchend", this.stopResizing);
            document.addEventListener("touchcancel", this.stopResizing);
        },
        resizing(event) {
            if (!this.isResizing) {
                return;
            }
            if (event.type === "touchmove") {
                event.preventDefault();
            }
            this._pendingPointerY = this.getPointerY(event);
            if (this._resizeRafId !== null) {
                return;
            }
            const scheduleFrame =
                typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
                    ? window.requestAnimationFrame
                    : function (cb) {
                          return setTimeout(cb, 16);
                      };
            this._resizeRafId = scheduleFrame(() => {
                this._resizeRafId = null;
                if (!this.isResizing || this._pendingPointerY === null) {
                    return;
                }
                const dy = this.startY - this._pendingPointerY;
                const nextHeight = clampTerminalHeight(this.startHeight + dy);
                this.localTerminalHeight = nextHeight;
                this._restoredHeight = nextHeight;
                this.isMaximized = false;
            });
        },
        stopResizing() {
            const wasResizing = this.isResizing;
            this.isResizing = false;
            this.cancelPendingResizeRaf();
            document.removeEventListener("mousemove", this.resizing);
            document.removeEventListener("mouseup", this.stopResizing);
            document.removeEventListener("touchmove", this.resizing);
            document.removeEventListener("touchend", this.stopResizing);
            document.removeEventListener("touchcancel", this.stopResizing);

            if (wasResizing && !this._destroyed) {
                if (this.$store) {
                    this.$store.dispatch("setTerminalHeight", this.localTerminalHeight);
                    this.$store.dispatch("setTerminalMaximized", false);
                }
                if (this.scrollEnabled) {
                    this.scrollActiveToBottom();
                }
            }
        },
    },
    beforeDestroy() {
        this._destroyed = true;
        if (this._logPoller) {
            this._logPoller.stop();
            this._logPoller = null;
        }
        this.cancelInFlightRequest();
        this.stopResizing();
        this._buffers = Object.create(null);
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
/* Terminal Container Styles */
.terminal-container {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    width: 100%;
    max-height: 100vh;
    max-height: 100dvh;
    background-color: #000;
    color: #00ff00;
    border-top: 2px solid #333;
    z-index: 2500;
    display: flex;
    flex-direction: column;
    box-shadow: 0px -2px 12px rgba(0, 0, 0, 0.55);
    overflow: hidden;
    padding-bottom: env(safe-area-inset-bottom);
}

/* Resize Handle */
.resize-handle {
    flex: 0 0 auto;
    height: 12px;
    cursor: ns-resize;
    background-color: #1c1c1c;
    border-bottom: 1px solid #333;
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;

    .resize-grip {
        width: 40px;
        height: 4px;
        border-radius: 2px;
        background-color: #555;
    }
}

.terminal-header {
    flex: 0 0 auto;
    background-color: #111;
    padding: 4px 12px;
    font-size: 14px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: #00ff00;
    min-width: 0;
    border-bottom: 1px solid #2b2b2b;
}

.terminal-actions {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.line-count-pill {
    font-family: "Courier New", Courier, monospace;
    font-size: 11px;
    line-height: 1;
    color: #9be79b;
    background-color: #1f2a1f;
    border: 1px solid #2f4a2f;
    border-radius: 10px;
    padding: 4px 8px;
    margin-right: 4px;
    white-space: nowrap;
}

.utility-button,
.close-button {
    color: #00ff00;
    background-color: transparent;
    border: none;
    padding: 8px 10px;
    margin-left: 0 !important;
    min-width: 34px;
    min-height: 34px;

    &:hover,
    &:focus {
        color: #ffffff;
        background-color: #262626;
    }

    &.is-paused {
        color: #e4d04d;
    }
}

.terminal-body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.tab-container-title {
    flex: 1 1 auto;
    min-width: 0;
    background-color: #111;
    border: none;
    box-shadow: none;

    /deep/ .el-tabs__header {
        border: none;
        background-color: #111;
        margin: 0;

        .el-tabs__item {
            color: #00ff00;
            height: 36px;
            line-height: 36px;
            border: none;

            &:hover {
                color: #ffffff;
            }

            &.is-active {
                color: #ffffff;
                background-color: #333;
                border: none;
            }
        }
    }

    /deep/ .el-tabs__content {
        display: none;
    }
}

.log-tab-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.tab-count-badge {
    font-family: "Courier New", Courier, monospace;
    font-size: 10px;
    line-height: 1.2;
    padding: 1px 5px;
    border-radius: 8px;
    background-color: #222;
    color: #8fd18f;
    border: 1px solid #3a3a3a;
}

.tab-container-logs {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: #000;
    border: none;
    box-shadow: none;

    /deep/ .el-tabs__header {
        flex: 0 0 auto;
        background-color: #111;
        border-bottom: 1px solid #333;
        margin: 0;

        .el-tabs__nav-prev,
        .el-tabs__nav-next {
            color: #00ff00;
            line-height: 34px;
        }

        .el-tabs__item {
            color: #00ff00;
            height: 34px;
            line-height: 34px;
            font-size: 13px;
            border-color: #222;

            &:hover {
                color: #ffffff;
            }

            &.is-active {
                color: #ffffff;
                background-color: #333;
                border-color: #333;

                .tab-count-badge {
                    background-color: #1c1c1c;
                    color: #ffffff;
                    border-color: #555;
                }
            }
        }
    }

    /deep/ .el-tabs__content {
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
        padding: 0;
        display: flex;
        flex-direction: column;

        .el-tab-pane {
            flex: 1 1 auto;
            min-height: 0;
            height: 100%;
            display: flex;
            flex-direction: column;
        }
    }
}

.logs-output {
    flex: 1 1 auto;
    min-height: 0;
    height: 100%;
    overflow-y: auto;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    padding: 8px 12px;
    font-family: "Courier New", Courier, monospace;
    font-size: 13px;
    line-height: 1.45;
    color: #00ff00;
    background-color: #000;
}

.log-line {
    white-space: pre-wrap;
    word-break: break-word;

    .log-line-number {
        color: #6f786f;
        margin-right: 10px;
        min-width: 34px;
        display: inline-block;
        text-align: right;
        font-size: 11px;
        user-select: none;
    }

    &.log-line-muted {
        color: #7c8a7c;
        font-style: italic;
    }
}

.assistant-empty-state {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background-color: #0c0d10;
    overflow-y: auto;
}

.assistant-card {
    max-width: 420px;
    width: 100%;
    text-align: center;
    padding: 20px 24px;
    border-radius: 6px;
    background-color: #16181f;
    border: 1px solid #2c303d;
    color: #d7dce6;

    .assistant-card-icon {
        font-size: 28px;
        color: #67c23a;
        margin-bottom: 8px;
    }

    .assistant-card-title {
        font-size: 15px;
        font-weight: 600;
        color: #ffffff;
        margin-bottom: 6px;
    }

    .assistant-card-desc {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.5;
        color: #9aa3b5;
    }
}

.blinking-cursor {
    display: inline-block;
    width: 10px;
    background-color: #00ff00;
    animation: blink 1s step-start infinite;
    margin-left: 2px;
}

@keyframes blink {
    50% {
        opacity: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .blinking-cursor {
        animation: none;
        opacity: 0.7;
    }
}

@media (max-width: 767px) {
    .terminal-header {
        padding: 2px 6px;
        gap: 4px;
    }

    .line-count-pill {
        display: none;
    }

    .utility-button,
    .close-button {
        padding: 6px;
        min-width: 30px;
        min-height: 30px;
    }

    .logs-output {
        font-size: 11px;
        padding: 6px 8px;
    }
}
</style>
