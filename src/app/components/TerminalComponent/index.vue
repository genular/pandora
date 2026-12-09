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

        <!-- Top Header Bar -->
        <div class="terminal-header">
            <div class="terminal-header-left">
                <div class="console-mode-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        class="mode-tab-btn"
                        :class="{ 'is-active': mainTab === 'logs' }"
                        :aria-selected="String(mainTab === 'logs')"
                        @click="mainTab = 'logs'"
                    >
                        <span class="mode-tab-desktop">{{ logsTabLabel }}</span>
                        <span class="mode-tab-mobile">Console</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        class="mode-tab-btn"
                        :class="{ 'is-active': mainTab === 'assistant' }"
                        :aria-selected="String(mainTab === 'assistant')"
                        @click="mainTab = 'assistant'"
                    >
                        <span>{{ assistantTabLabel }}</span>
                    </button>
                </div>

                <!-- Multi-User Isolation Indicator / Admin System Diagnostics Switch -->
                <div v-if="mainTab === 'logs'" class="scope-control-wrap">
                    <div v-if="isAdmin" class="scope-segmented" role="group" aria-label="Log scope">
                        <button
                            type="button"
                            class="scope-seg-btn"
                            :class="{ 'is-active': logScope === 'user' }"
                            :title="myActivityTooltip"
                            @click="switchScope('user')"
                        >
                            <i class="el-icon-lock" aria-hidden="true"></i>
                            <span class="scope-lbl-full">{{ myActivityLabel }}</span>
                            <span class="scope-lbl-short">Mine</span>
                        </button>
                        <button
                            type="button"
                            class="scope-seg-btn is-system"
                            :class="{ 'is-active': logScope === 'system' }"
                            :title="systemScopeTooltip"
                            @click="switchScope('system')"
                        >
                            <i class="el-icon-monitor" aria-hidden="true"></i>
                            <span class="scope-lbl-full">{{ systemScopeLabel }}</span>
                            <span class="scope-lbl-short">Sys</span>
                        </button>
                    </div>
                    <span v-else class="privacy-scope-pill" :title="myActivityTooltip">
                        <i class="el-icon-lock" aria-hidden="true"></i>
                        <span>{{ myActivityLabel }}</span>
                    </span>
                </div>
            </div>

            <div class="terminal-actions">
                <span
                    v-if="mainTab === 'logs' && activeTab && activeDisplayedCount > 0"
                    class="line-count-pill"
                    :title="activeCountTooltip"
                >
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
                    icon="el-icon-download"
                    :title="downloadLogsLabel"
                    :aria-label="downloadLogsLabel"
                    @click="downloadActiveLogs"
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

                <el-dropdown
                    v-if="mainTab === 'logs' && logScope === 'user'"
                    trigger="click"
                    placement="bottom-end"
                    @command="handleClearCommand"
                >
                    <el-button
                        icon="el-icon-delete"
                        :title="clearLogsLabel"
                        :aria-label="clearLogsLabel"
                        class="utility-button"
                    ></el-button>
                    <el-dropdown-menu slot="dropdown" class="terminal-dropdown-menu">
                        <el-dropdown-item command="view" icon="el-icon-brush">
                            {{ clearLogsLabel }}
                        </el-dropdown-item>
                        <el-dropdown-item command="persist" icon="el-icon-delete">
                            {{ clearHistoryLabel }}
                        </el-dropdown-item>
                    </el-dropdown-menu>
                </el-dropdown>
                <el-button
                    v-else-if="mainTab === 'logs'"
                    icon="el-icon-delete"
                    :title="clearLogsLabel"
                    :aria-label="clearLogsLabel"
                    @click="clearActiveLogs"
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

        <!-- Main Logs Console Body -->
        <div v-if="mainTab === 'logs'" class="terminal-body">
            <!-- Filter Toolbar -->
            <div v-if="logTabKeys.length > 0" class="terminal-filter-bar">
                <div class="level-filter-group" role="group" aria-label="Filter by severity">
                    <button
                        type="button"
                        class="level-chip"
                        :class="{ 'is-active': levelFilter === 'ALL' }"
                        @click="setLevelFilter('ALL')"
                    >
                        <span>{{ filterAllLabel }}</span>
                    </button>
                    <button
                        type="button"
                        class="level-chip is-success"
                        :class="{ 'is-active': levelFilter === 'SUCCESS' }"
                        @click="setLevelFilter('SUCCESS')"
                    >
                        <span class="chip-dot dot-success"></span>
                        <span>{{ filterOkLabel }}</span>
                        <span v-if="activeLevelCounts.SUCCESS > 0" class="chip-count">{{ activeLevelCounts.SUCCESS }}</span>
                    </button>
                    <button
                        type="button"
                        class="level-chip is-warn"
                        :class="{ 'is-active': levelFilter === 'WARN' }"
                        @click="setLevelFilter('WARN')"
                    >
                        <span class="chip-dot dot-warn"></span>
                        <span>{{ filterWarnLabel }}</span>
                        <span v-if="activeLevelCounts.WARN > 0" class="chip-count">{{ activeLevelCounts.WARN }}</span>
                    </button>
                    <button
                        type="button"
                        class="level-chip is-error"
                        :class="{ 'is-active': levelFilter === 'ERROR' }"
                        @click="setLevelFilter('ERROR')"
                    >
                        <span class="chip-dot dot-error"></span>
                        <span>{{ filterErrorLabel }}</span>
                        <span v-if="activeLevelCounts.ERROR > 0" class="chip-count">{{ activeLevelCounts.ERROR }}</span>
                    </button>
                </div>

                <div class="search-input-wrap">
                    <i class="el-icon-search search-icon" aria-hidden="true"></i>
                    <input
                        v-model="searchQuery"
                        type="text"
                        class="terminal-search-input"
                        :placeholder="filterPlaceholderLabel"
                        :aria-label="filterPlaceholderLabel"
                    />
                    <button
                        v-if="searchQuery"
                        type="button"
                        class="search-clear-btn"
                        aria-label="Clear filter"
                        @click="searchQuery = ''"
                    >
                        <i class="el-icon-circle-close" aria-hidden="true"></i>
                    </button>
                </div>
            </div>

            <!-- Tabbed Logs Output -->
            <el-tabs v-if="logTabKeys.length > 0" v-model="activeTab" type="border-card" class="tab-container-logs">
                <el-tab-pane
                    v-for="normalizedLogType in logTabKeys"
                    :key="logScope + '-' + normalizedLogType"
                    :name="normalizedLogType"
                    :lazy="true"
                >
                    <span slot="label" class="log-tab-label" :title="formatTabBadgeTooltip(normalizedLogType)">
                        <span
                            v-if="unreadTabs[normalizedLogType] && activeTab !== normalizedLogType"
                            class="unread-dot"
                            aria-hidden="true"
                        ></span>
                        <span class="log-tab-name">{{ formatLabel(normalizedLogType) }}</span>
                        <span class="tab-count-badge">{{ formatTabBadge(normalizedLogType) }}</span>
                    </span>

                    <div :ref="'logContainer-' + normalizedLogType" class="logs-output" @scroll="checkIfUserScrolled">
                        <template v-if="getFilteredEntries(normalizedLogType).length > 0">
                            <div
                                v-for="item in getFilteredEntries(normalizedLogType)"
                                :key="normalizedLogType + '-' + item.seq"
                                class="log-line"
                                :class="'log-level-' + item.levelLower"
                            >
                                <span class="log-line-number">{{ item.lineNo }}</span>
                                <div class="log-entry-body">
                                    <span v-if="item.tsShort" class="log-ts" :title="item.tsFull">{{ item.tsShort }}</span>
                                    <span class="log-badge" :class="'badge-' + item.levelLower">{{ item.levelTag }}</span>
                                    <span
                                        v-if="normalizedLogType === 'all-activity' && item.channel"
                                        class="log-channel-chip"
                                    >{{ item.channel }}</span>
                                    <span v-if="item.scope" class="log-scope-chip">{{ item.scope }}</span>
                                    <span class="log-message-text">{{ item.message }}</span>
                                </div>
                                <span v-if="item.durationTxt" class="log-duration-chip">{{ item.durationTxt }}</span>
                            </div>
                        </template>

                        <div v-else-if="hasActiveFilter && displayLogs[normalizedLogType] && displayLogs[normalizedLogType].length > 0" class="log-empty-box">
                            <span>{{ noFilterMatchesLabel }}</span>
                            <button type="button" class="reset-filter-link" @click="resetFilters">{{ resetFiltersLabel }}</button>
                        </div>

                        <div v-else class="log-empty-box">
                            <span>{{ emptyLogTabLabel }}</span>
                        </div>

                        <div v-if="activeTab === normalizedLogType" class="cursor-row" aria-hidden="true">
                            <span class="blinking-cursor"></span>
                        </div>
                    </div>
                </el-tab-pane>
            </el-tabs>

            <div v-else class="logs-output logs-empty">
                <div class="log-empty-box">
                    <span>{{ waitingLogsLabel }}</span>
                    <span class="blinking-cursor" aria-hidden="true"></span>
                </div>
            </div>
        </div>

        <!-- Assistant Tab -->
        <div v-else-if="mainTab === 'assistant'" class="terminal-body">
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
import { fetchLiveLogs, clearLiveLogs } from "@/api/backend";
import { createVisibilityPoller } from "@/utils/visibilityPoll";
import handleClipboard from "@/utils/clipboard";

const MAX_LOG_LINES = 1000;
const POLL_INTERVAL_MS = 2500;
const MIN_TERMINAL_HEIGHT = 160;

function getDefaultTerminalHeight() {
    if (typeof window === "undefined") {
        return 320;
    }
    return Math.min(350, Math.max(200, Math.floor(window.innerHeight * 0.44)));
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

function formatDurationMs(rawMs) {
    if (rawMs === null || typeof rawMs === "undefined" || rawMs === "") {
        return "";
    }
    const ms = Number(rawMs);
    if (!isFinite(ms) || ms < 0) {
        return "";
    }
    if (ms >= 1000) {
        return (ms / 1000).toFixed(2) + "s";
    }
    return Math.round(ms) + "ms";
}

function inferPlainLineLevel(text) {
    if (!text || typeof text !== "string") {
        return "INFO";
    }
    // Avoid false-positive red coloring on summary strings like "0 failed" or "0 errors"
    const scrubbed = text.replace(/\b0\s+(?:failed|errors?|warnings?)\b/gi, "");
    if (/\b(?:ERROR|FATAL|CRITICAL|Exception|Execution halted)\b/i.test(scrubbed)) {
        return "ERROR";
    }
    if (/\b(?:WARN|WARNING|Deprecated)\b/i.test(scrubbed)) {
        return "WARN";
    }
    if (/\b(?:SUCCESS|DONE|\[OK\]|completed successfully)\b/i.test(scrubbed)) {
        return "SUCCESS";
    }
    return "INFO";
}

function mapLevelToTag(level) {
    if (level === "SUCCESS") {
        return "OK";
    }
    if (level === "ERROR") {
        return "ERR";
    }
    if (level === "WARN") {
        return "WARN";
    }
    return "INFO";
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
        const userRoles = getters.user_roles && Array.isArray(getters.user_roles) ? getters.user_roles : [];
        const initialIsAdmin = userRoles.indexOf(1) !== -1;

        return {
            mainTab: getters.terminalMainTab || "logs",
            activeTab: "",
            llmActiveTab: getters.terminalLlmActiveTab || "output",

            logScope: "user", // Always default to isolated "My Activity"
            isAdmin: initialIsAdmin,
            searchQuery: "",
            levelFilter: "ALL",

            displayLogs: {}, // Map of normalizedKey -> Object.freeze(entry[]) (ring buffer capped at 1,000)
            tabLabels: {}, // Map of normalizedKey -> original raw label for display
            lineCounts: {}, // Map of normalizedKey -> total session entries received
            unreadTabs: {}, // Map of normalizedKey -> boolean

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
        hasActiveFilter() {
            return Boolean((this.searchQuery && this.searchQuery.trim() !== "") || this.levelFilter !== "ALL");
        },
        activeEntries() {
            if (!this.activeTab || !this.displayLogs[this.activeTab]) {
                return [];
            }
            return this.displayLogs[this.activeTab];
        },
        activeFilteredEntries() {
            if (!this.activeTab) {
                return [];
            }
            return this.getFilteredEntries(this.activeTab);
        },
        activeDisplayedCount() {
            return this.activeEntries.length;
        },
        activeTotalCount() {
            if (!this.activeTab) {
                return 0;
            }
            return this.lineCounts[this.activeTab] || 0;
        },
        activeLevelCounts() {
            const counts = { INFO: 0, SUCCESS: 0, WARN: 0, ERROR: 0 };
            const list = this.activeEntries;
            for (let i = 0; i < list.length; i++) {
                const lvl = list[i].level;
                if (Object.prototype.hasOwnProperty.call(counts, lvl)) {
                    counts[lvl] += 1;
                }
            }
            return counts;
        },
        activeCountBadge() {
            if (this.hasActiveFilter) {
                return this.activeFilteredEntries.length + " / " + this.activeDisplayedCount + " shown";
            }
            if (this.activeTotalCount > this.activeDisplayedCount) {
                return this.activeDisplayedCount + " / " + this.activeTotalCount + " events";
            }
            return this.activeDisplayedCount + (this.activeDisplayedCount === 1 ? " event" : " events");
        },
        activeCountTooltip() {
            if (this.activeTotalCount > MAX_LOG_LINES && this.activeDisplayedCount === MAX_LOG_LINES) {
                return "Showing latest " + MAX_LOG_LINES + " of " + this.activeTotalCount + " events";
            }
            return this.activeCountBadge;
        },
        logsTabLabel() {
            return this.$te("components.TerminalComponent.tabs.logs")
                ? this.$t("components.TerminalComponent.tabs.logs")
                : "Activity Console";
        },
        assistantTabLabel() {
            return this.$te("components.TerminalComponent.tabs.assistant")
                ? this.$t("components.TerminalComponent.tabs.assistant")
                : "Assistant";
        },
        myActivityLabel() {
            return this.$te("components.TerminalComponent.scope.my_activity")
                ? this.$t("components.TerminalComponent.scope.my_activity")
                : "My Activity";
        },
        myActivityTooltip() {
            return this.$te("components.TerminalComponent.scope.my_activity_tooltip")
                ? this.$t("components.TerminalComponent.scope.my_activity_tooltip")
                : "Private to your account — peers cannot view your logs";
        },
        systemScopeLabel() {
            return this.$te("components.TerminalComponent.scope.system")
                ? this.$t("components.TerminalComponent.scope.system")
                : "System";
        },
        systemScopeTooltip() {
            return this.$te("components.TerminalComponent.scope.system_tooltip")
                ? this.$t("components.TerminalComponent.scope.system_tooltip")
                : "Administrator view — sanitized server operational logs";
        },
        filterPlaceholderLabel() {
            return this.$te("components.TerminalComponent.filters.placeholder")
                ? this.$t("components.TerminalComponent.filters.placeholder")
                : "Filter logs...";
        },
        filterAllLabel() {
            return this.$te("components.TerminalComponent.filters.all")
                ? this.$t("components.TerminalComponent.filters.all")
                : "All";
        },
        filterOkLabel() {
            return this.$te("components.TerminalComponent.filters.ok")
                ? this.$t("components.TerminalComponent.filters.ok")
                : "OK";
        },
        filterWarnLabel() {
            return this.$te("components.TerminalComponent.filters.warn")
                ? this.$t("components.TerminalComponent.filters.warn")
                : "Warn";
        },
        filterErrorLabel() {
            return this.$te("components.TerminalComponent.filters.error")
                ? this.$t("components.TerminalComponent.filters.error")
                : "Error";
        },
        noFilterMatchesLabel() {
            return this.$te("components.TerminalComponent.filters.no_matches")
                ? this.$t("components.TerminalComponent.filters.no_matches")
                : "No log entries match your active filter.";
        },
        resetFiltersLabel() {
            return this.$te("components.TerminalComponent.filters.reset")
                ? this.$t("components.TerminalComponent.filters.reset")
                : "Reset filters";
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
        downloadLogsLabel() {
            return this.$te("components.TerminalComponent.actions.download")
                ? this.$t("components.TerminalComponent.actions.download")
                : "Export .log file";
        },
        clearLogsLabel() {
            return this.$te("components.TerminalComponent.actions.clear")
                ? this.$t("components.TerminalComponent.actions.clear")
                : "Clear log view";
        },
        clearHistoryLabel() {
            return this.$te("components.TerminalComponent.actions.clear_history")
                ? this.$t("components.TerminalComponent.actions.clear_history")
                : "Clear saved personal log history";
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
                : "Loading activity stream...";
        },
        emptyLogTabLabel() {
            return this.$te("components.TerminalComponent.empty_tab")
                ? this.$t("components.TerminalComponent.empty_tab")
                : "No activity recorded in this channel yet — run an analysis, plot, or upload to stream live events.";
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
            if (newVal) {
                this.$set(this.unreadTabs, newVal, false);
                if (this.$store && this.logScope === "user") {
                    this.$store.dispatch("setTerminalActiveTab", newVal);
                }
                if (this.scrollEnabled) {
                    this.scrollActiveToBottom();
                }
            }
        },
        llmActiveTab(newVal) {
            if (newVal && this.$store) {
                this.$store.dispatch("setTerminalLlmActiveTab", newVal);
            }
        },
    },
    created() {
        this._originalLabels = Object.create(null);
        this._cursors = Object.create(null);
        this._totalLines = Object.create(null);
        this._buffers = Object.create(null);
        this._seqCounter = 1;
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
        resetStreamState() {
            this.cancelInFlightRequest();
            this._originalLabels = Object.create(null);
            this._cursors = Object.create(null);
            this._totalLines = Object.create(null);
            this._buffers = Object.create(null);
            this.displayLogs = {};
            this.tabLabels = {};
            this.lineCounts = {};
            this.unreadTabs = {};
            this.activeTab = "";
        },
        switchScope(nextScope) {
            const normalized = nextScope === "system" && this.isAdmin ? "system" : "user";
            if (normalized === this.logScope) {
                return;
            }
            this.logScope = normalized;
            this.resetStreamState();
            this.fetchLogs();
        },
        setLevelFilter(lvl) {
            this.levelFilter = this.levelFilter === lvl && lvl !== "ALL" ? "ALL" : lvl;
        },
        resetFilters() {
            this.searchQuery = "";
            this.levelFilter = "ALL";
        },
        getFilteredEntries(normalizedLogType) {
            const list = this.displayLogs[normalizedLogType] || [];
            if (!list.length) {
                return list;
            }
            const query = this.searchQuery ? this.searchQuery.trim().toLowerCase() : "";
            const lvl = this.levelFilter;
            if (!query && lvl === "ALL") {
                return list;
            }
            const filtered = [];
            for (let i = 0; i < list.length; i++) {
                const item = list[i];
                if (lvl !== "ALL" && item.level !== lvl) {
                    continue;
                }
                if (query && item.searchText.indexOf(query) === -1) {
                    continue;
                }
                filtered.push(item);
            }
            return filtered;
        },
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
        handleClearCommand(cmd) {
            if (cmd === "persist") {
                this.clearPersistedUserLogs();
            } else {
                this.clearActiveLogs();
            }
        },
        clearActiveLogs() {
            const tab = this.activeTab;
            if (!tab || !this.displayLogs[tab]) {
                return;
            }
            this._buffers[tab] = [];
            this.$set(this.displayLogs, tab, Object.freeze([]));
            this.$set(this.unreadTabs, tab, false);
        },
        clearPersistedUserLogs() {
            if (this.logScope !== "user") {
                this.clearActiveLogs();
                return;
            }
            clearLiveLogs({})
                .then((res) => {
                    if (res && res.data && res.data.success) {
                        this.resetStreamState();
                        this.$message.success("Cleared personal activity log history");
                        this.fetchLogs();
                    }
                })
                .catch(() => {
                    this.$message.error("Unable to clear log history");
                });
        },
        formatEntriesForExport(entries) {
            const lines = [];
            for (let i = 0; i < entries.length; i++) {
                lines.push(entries[i].content);
            }
            return lines.join("\n");
        },
        downloadActiveLogs() {
            if (this.mainTab !== "logs") {
                return;
            }
            const list = this.activeFilteredEntries;
            if (!list || list.length === 0) {
                this.$message.info("No log entries to export");
                return;
            }
            const textContent = this.formatEntriesForExport(list) + "\n";
            if (typeof window === "undefined" || typeof Blob === "undefined") {
                return;
            }
            const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
            const tabSlug = this.activeTab || "activity";
            a.href = url;
            a.download = "pandora-" + tabSlug + "-" + stamp + ".log";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () {
                window.URL.revokeObjectURL(url);
            }, 1500);
        },
        copyToClipboard(event) {
            if (this.mainTab !== "logs") {
                return;
            }
            const list = this.activeFilteredEntries;
            const activeLogs = this.formatEntriesForExport(list);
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
        buildRawCursorsPayload() {
            const payload = {};
            const keys = Object.keys(this._cursors);
            for (let i = 0; i < keys.length; i++) {
                const normalizedKey = keys[i];
                const rawKey = this._originalLabels[normalizedKey] || normalizedKey;
                payload[rawKey] = this._cursors[normalizedKey];
            }
            return payload;
        },
        fetchLogs() {
            this.cancelInFlightRequest();
            const source = axios.CancelToken.source();
            this._cancelSource = source;
            const rawCursors = this.buildRawCursorsPayload();
            const requestedScope = this.logScope;

            return fetchLiveLogs(
                rawCursors,
                { scope: requestedScope },
                {
                    silentError: true,
                    cancelToken: source.token,
                    paramsSerializer: function (params) {
                        const parts = [];
                        const sc = params && params.scope ? params.scope : "user";
                        parts.push("scope=" + encodeURIComponent(sc));
                        const map = params && params.cursor ? params.cursor : {};
                        const mapKeys = Object.keys(map);
                        for (let i = 0; i < mapKeys.length; i++) {
                            const rawKey = mapKeys[i];
                            parts.push("cursor[" + encodeURIComponent(rawKey) + "]=" + encodeURIComponent(map[rawKey]));
                        }
                        return parts.join("&");
                    },
                }
            )
                .then((response) => {
                    if (this._cancelSource === source) {
                        this._cancelSource = null;
                    }
                    if (this._destroyed || requestedScope !== this.logScope) {
                        return;
                    }
                    if (response && response.data && response.data.success && response.data.logs) {
                        if (typeof response.data.isAdmin === "boolean") {
                            this.isAdmin = response.data.isAdmin;
                        }
                        if (response.data.scope && response.data.scope !== this.logScope) {
                            this.logScope = response.data.scope;
                        }
                        this.updateLogs(
                            response.data.logs,
                            response.data.cursors || {},
                            response.data.resets || {}
                        );
                    }
                })
                .catch((error) => {
                    if (this._cancelSource === source) {
                        this._cancelSource = null;
                    }
                    if (axios.isCancel(error) || this._destroyed) {
                        return;
                    }
                    if (error && error.response && error.response.status === 403 && this.logScope === "system") {
                        this.isAdmin = false;
                        this.switchScope("user");
                    }
                });
        },
        normalizeEntry(entry, lineNo) {
            this._seqCounter += 1;
            if (typeof entry === "string") {
                const lvl = inferPlainLineLevel(entry);
                const tag = mapLevelToTag(lvl);
                return Object.freeze({
                    seq: this._seqCounter,
                    lineNo: lineNo,
                    content: entry,
                    tsFull: "",
                    tsShort: "",
                    level: lvl,
                    levelLower: lvl.toLowerCase(),
                    levelTag: tag,
                    channel: "",
                    scope: "",
                    message: entry,
                    durationTxt: "",
                    searchText: (entry + " " + tag).toLowerCase(),
                });
            }

            const rawContent =
                entry && typeof entry.content !== "undefined" && entry.content !== null
                    ? String(entry.content)
                    : "";
            const rawMsg =
                entry && typeof entry.message !== "undefined" && entry.message !== null
                    ? String(entry.message)
                    : rawContent;
            const rawLevel = entry && entry.level ? String(entry.level).toUpperCase() : inferPlainLineLevel(rawMsg);
            const normLevel =
                rawLevel === "SUCCESS" || rawLevel === "WARN" || rawLevel === "ERROR" ? rawLevel : "INFO";
            const levelTag = mapLevelToTag(normLevel);
            const tsFull = entry && entry.ts ? String(entry.ts) : "";
            const tsShort = tsFull.length >= 19 ? tsFull.slice(11, 19) : tsFull;
            const channel = entry && entry.channel ? String(entry.channel) : "";
            const scope = entry && entry.scope ? String(entry.scope) : "";
            const durationTxt = entry ? formatDurationMs(entry.duration_ms) : "";

            return Object.freeze({
                seq: this._seqCounter,
                lineNo: lineNo,
                content: rawContent || rawMsg,
                tsFull: tsFull,
                tsShort: tsShort,
                level: normLevel,
                levelLower: normLevel.toLowerCase(),
                levelTag: levelTag,
                channel: channel,
                scope: scope,
                message: rawMsg,
                durationTxt: durationTxt,
                searchText: (rawContent + " " + rawMsg + " " + scope + " " + channel + " " + levelTag).toLowerCase(),
            });
        },
        updateLogs(newLogs, serverCursors, serverResets) {
            let activeAddedCount = 0;
            const rawKeys = Object.keys(newLogs);

            for (let i = 0; i < rawKeys.length; i++) {
                const rawKey = rawKeys[i];
                const normalizedLogType = this.normalizeLogType(rawKey);
                const isFirstInit = !Object.prototype.hasOwnProperty.call(this._buffers, normalizedLogType);

                if (isFirstInit) {
                    this._originalLabels[normalizedLogType] = rawKey;
                    this._totalLines[normalizedLogType] = 0;
                    this._buffers[normalizedLogType] = [];
                    this.$set(this.tabLabels, normalizedLogType, rawKey);
                    this.$set(this.displayLogs, normalizedLogType, Object.freeze([]));
                    this.$set(this.lineCounts, normalizedLogType, 0);
                    this.$set(this.unreadTabs, normalizedLogType, false);
                } else {
                    this._originalLabels[normalizedLogType] = rawKey;
                }

                if (serverResets && serverResets[rawKey]) {
                    this._buffers[normalizedLogType] = [];
                    this._totalLines[normalizedLogType] = 0;
                }

                if (serverCursors && typeof serverCursors[rawKey] === "number") {
                    this._cursors[normalizedLogType] = serverCursors[rawKey];
                } else if (!Object.prototype.hasOwnProperty.call(this._cursors, normalizedLogType)) {
                    this._cursors[normalizedLogType] = 0;
                }

                const chunk = Array.isArray(newLogs[rawKey]) ? newLogs[rawKey] : [];
                if (chunk.length > 0) {
                    if (!serverCursors || typeof serverCursors[rawKey] !== "number") {
                        this._cursors[normalizedLogType] += chunk.length;
                    }

                    const buf = this._buffers[normalizedLogType];
                    for (let j = 0; j < chunk.length; j++) {
                        this._totalLines[normalizedLogType] += 1;
                        buf.push(this.normalizeEntry(chunk[j], this._totalLines[normalizedLogType]));
                    }

                    if (buf.length > MAX_LOG_LINES) {
                        buf.splice(0, buf.length - MAX_LOG_LINES);
                    }

                    this.$set(this.displayLogs, normalizedLogType, Object.freeze(buf.slice()));
                    this.$set(this.lineCounts, normalizedLogType, this._totalLines[normalizedLogType]);

                    if (normalizedLogType === this.activeTab) {
                        activeAddedCount += chunk.length;
                    } else if (!isFirstInit) {
                        this.$set(this.unreadTabs, normalizedLogType, true);
                    }
                } else if (serverResets && serverResets[rawKey]) {
                    this.$set(this.displayLogs, normalizedLogType, Object.freeze([]));
                    this.$set(this.lineCounts, normalizedLogType, 0);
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
            if (this.logScope === "user") {
                const storedTab = this.$store && this.$store.getters ? this.$store.getters.terminalActiveTab : null;
                if (storedTab && Object.prototype.hasOwnProperty.call(this.displayLogs, storedTab)) {
                    this.activeTab = storedTab;
                    return;
                }
                if (Object.prototype.hasOwnProperty.call(this.displayLogs, "all-activity")) {
                    this.activeTab = "all-activity";
                    return;
                }
            }
            let tabWithContent = "";
            for (let i = 0; i < availableTabs.length; i++) {
                const k = availableTabs[i];
                if (this.displayLogs[k] && this.displayLogs[k].length > 0) {
                    tabWithContent = k;
                    break;
                }
            }
            this.activeTab = tabWithContent || availableTabs[0];
        },
        normalizeLogType(logType) {
            return String(logType || "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
        },
        formatLabel(normalizedLogType) {
            return this.tabLabels[normalizedLogType] || this._originalLabels[normalizedLogType] || normalizedLogType;
        },
        formatCompactCount(n) {
            const num = Number(n) || 0;
            if (num >= 1000) {
                const formatted = (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1);
                return formatted.replace(/\.0$/, "") + "k";
            }
            return String(num);
        },
        formatTabBadge(normalizedLogType) {
            const total = this.lineCounts[normalizedLogType] || 0;
            const shown = this.displayLogs[normalizedLogType] ? this.displayLogs[normalizedLogType].length : 0;
            if (total > MAX_LOG_LINES && shown === MAX_LOG_LINES) {
                return this.formatCompactCount(shown) + "/" + this.formatCompactCount(total);
            }
            return this.formatCompactCount(shown);
        },
        formatTabBadgeTooltip(normalizedLogType) {
            const label = this.formatLabel(normalizedLogType);
            const total = this.lineCounts[normalizedLogType] || 0;
            const shown = this.displayLogs[normalizedLogType] ? this.displayLogs[normalizedLogType].length : 0;
            if (total > MAX_LOG_LINES && shown === MAX_LOG_LINES) {
                return label + " — showing last " + shown + " of " + total + " events";
            }
            return label + " — " + shown + (shown === 1 ? " event" : " events");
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
                this.scrollEnabled = logContainer.scrollTop + logContainer.clientHeight >= logContainer.scrollHeight - 12;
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
.terminal-container {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    width: 100%;
    max-height: 100vh;
    max-height: 100dvh;
    background-color: #0d1117;
    color: #e6edf3;
    border-top: 1px solid #30363d;
    z-index: 2500;
    display: flex;
    flex-direction: column;
    box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.56);
    overflow: hidden;
    padding-bottom: var(--safe-area-bottom, 0px);
}

.resize-handle {
    flex: 0 0 auto;
    height: 10px;
    cursor: ns-resize;
    background-color: #161b22;
    border-bottom: 1px solid #21262d;
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;

    .resize-grip {
        width: 36px;
        height: 3px;
        border-radius: 999px;
        background-color: #484f58;
        transition: background-color 0.15s ease, width 0.15s ease;
    }

    &:hover .resize-grip {
        background-color: #6e7681;
        width: 48px;
    }
}

.terminal-header {
    flex: 0 0 auto;
    background-color: #161b22;
    padding: 0 10px 0 6px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    color: #e6edf3;
    min-width: 0;
    border-bottom: 1px solid #21262d;
}

.terminal-header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1 1 auto;
}

.scope-control-wrap {
    display: inline-flex;
    align-items: center;
    flex: 0 0 auto;
}

.privacy-scope-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: #7ee787;
    background-color: rgba(46, 160, 67, 0.14);
    border: 1px solid rgba(63, 185, 80, 0.35);
    border-radius: 999px;
    padding: 3px 9px;
    white-space: nowrap;
}

.scope-segmented {
    display: inline-flex;
    align-items: center;
    background-color: #0d1117;
    border: 1px solid #30363d;
    border-radius: 6px;
    padding: 2px;
    gap: 2px;
}

.scope-lbl-short {
    display: none;
}

.scope-seg-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: #8b949e;
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    padding: 4px 8px;
    border-radius: 4px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
    transition: background-color 0.14s ease, color 0.14s ease;

    &:hover {
        color: #e6edf3;
    }

    &.is-active {
        background-color: rgba(46, 160, 67, 0.2);
        color: #7ee787;
    }

    &.is-system.is-active {
        background-color: rgba(245, 158, 11, 0.2);
        color: #fcd34d;
    }
}

.terminal-actions {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 3px 0;
}

.line-count-pill {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 11px;
    line-height: 1;
    color: #8b949e;
    background-color: #21262d;
    border: 1px solid #30363d;
    border-radius: 999px;
    padding: 4px 9px;
    margin-right: 4px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.utility-button,
.close-button {
    color: #8b949e;
    background-color: transparent;
    border: none;
    border-radius: 6px;
    padding: 6px 8px;
    margin-left: 0 !important;
    min-width: 30px;
    min-height: 30px;
    font-size: 14px;
    transition: background-color 0.14s ease, color 0.14s ease;

    &:hover,
    &:focus {
        color: #f0f6fc;
        background-color: #21262d;
        outline: none;
    }

    &.is-paused {
        color: #fcd34d;
        background-color: rgba(252, 211, 77, 0.12);

        &:hover,
        &:focus {
            color: #fde68a;
            background-color: rgba(252, 211, 77, 0.2);
        }
    }
}

.close-button {
    &:hover,
    &:focus {
        color: #fda4af;
        background-color: rgba(244, 63, 94, 0.16);
    }
}

/* Filter Toolbar */
.terminal-filter-bar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 10px;
    background-color: #11161d;
    border-bottom: 1px solid #21262d;
}

.level-filter-group {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-wrap: nowrap;
    overflow-x: auto;

    &::-webkit-scrollbar {
        display: none;
    }
}

.level-chip {
    appearance: none;
    border: 1px solid #30363d;
    background-color: #161b22;
    color: #8b949e;
    border-radius: 999px;
    padding: 2px 9px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    transition: all 0.14s ease;

    &:hover {
        color: #e6edf3;
        border-color: #484f58;
    }

    &.is-active {
        background-color: rgba(59, 130, 246, 0.18);
        color: #93c5fd;
        border-color: rgba(59, 130, 246, 0.45);
    }

    &.is-success.is-active {
        background-color: rgba(16, 185, 129, 0.18);
        color: #6ee7b7;
        border-color: rgba(16, 185, 129, 0.45);
    }

    &.is-warn.is-active {
        background-color: rgba(245, 158, 11, 0.18);
        color: #fcd34d;
        border-color: rgba(245, 158, 11, 0.45);
    }

    &.is-error.is-active {
        background-color: rgba(244, 63, 94, 0.18);
        color: #fda4af;
        border-color: rgba(244, 63, 94, 0.45);
    }
}

.chip-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    display: inline-block;

    &.dot-success {
        background-color: #10b981;
    }
    &.dot-warn {
        background-color: #f59e0b;
    }
    &.dot-error {
        background-color: #f43f5e;
    }
}

.chip-count {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10px;
    opacity: 0.9;
    font-variant-numeric: tabular-nums;
}

.search-input-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-width: 170px;
    max-width: 260px;
    flex: 1 1 200px;
}

.search-icon {
    position: absolute;
    left: 8px;
    font-size: 12px;
    color: #6e7681;
    pointer-events: none;
}

.terminal-search-input {
    width: 100%;
    height: 24px;
    padding: 2px 24px 2px 25px;
    background-color: #0d1117;
    border: 1px solid #30363d;
    border-radius: 6px;
    color: #e6edf3;
    font-size: 11.5px;
    outline: none;
    transition: border-color 0.14s ease;

    &::placeholder {
        color: #6e7681;
    }

    &:focus {
        border-color: #3b82f6;
    }
}

.search-clear-btn {
    position: absolute;
    right: 4px;
    appearance: none;
    border: none;
    background: transparent;
    color: #8b949e;
    cursor: pointer;
    padding: 2px;
    font-size: 12px;
    line-height: 1;

    &:hover {
        color: #f0f6fc;
    }
}

.terminal-body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background-color: #0d1117;
}

.console-mode-tabs {
    display: inline-flex;
    align-items: center;
    flex: 0 0 auto;
}

.mode-tab-btn {
    appearance: none;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: #8b949e;
    height: 36px;
    padding: 0 12px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: color 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;

    &:hover {
        color: #f0f6fc;
    }

    &.is-active {
        color: #f0f6fc;
        background-color: #0d1117;
        border-bottom-color: #3b82f6;
    }
}

.mode-tab-mobile {
    display: none;
}

.log-tab-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.unread-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: #3b82f6;
    box-shadow: 0 0 6px rgba(59, 130, 246, 0.75);
}

.log-tab-name {
    white-space: nowrap;
}

.tab-count-badge {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 10px;
    font-weight: 500;
    line-height: 1.25;
    padding: 1px 5px;
    border-radius: 999px;
    background-color: #21262d;
    color: #8b949e;
    border: 1px solid #30363d;
    font-variant-numeric: tabular-nums;
}

.tab-container-logs {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: #0d1117;
    border: none;
    border-radius: 0;
    box-shadow: none;

    /deep/ .el-tabs__header {
        flex: 0 0 auto;
        background-color: #161b22;
        border-bottom: 1px solid #30363d;
        margin: 0;

        .el-tabs__nav-wrap::after {
            display: none;
            background-color: transparent;
        }

        .el-tabs__nav-prev,
        .el-tabs__nav-next {
            color: #8b949e;
            line-height: 31px;
            background-color: #161b22;

            &:hover {
                color: #f0f6fc;
            }
        }

        .el-tabs__item {
            color: #8b949e;
            height: 31px;
            line-height: 31px;
            font-size: 12px;
            font-weight: 500;
            padding: 0 12px;
            border: none;
            border-right: 1px solid #21262d;
            border-top: 2px solid transparent;
            background-color: transparent;
            transition: color 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;

            &:hover {
                color: #e6edf3;
                background-color: rgba(110, 118, 129, 0.08);
                border-bottom: none;
            }

            &.is-active {
                color: #f0f6fc;
                font-weight: 600;
                background-color: #0d1117;
                border-right-color: #30363d;
                border-top: 2px solid #3b82f6;
                border-bottom: none;

                .tab-count-badge {
                    background-color: rgba(59, 130, 246, 0.16);
                    color: #93c5fd;
                    border-color: rgba(59, 130, 246, 0.35);
                }
            }
        }
    }

    /deep/ .el-tabs__content {
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
        padding: 0 !important;
        display: flex;
        flex-direction: column;
        background-color: #0d1117;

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
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 6px 10px 12px;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 12px;
    line-height: 1.5;
    color: #e6edf3;
    background-color: #0d1117;

    &::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }

    &::-webkit-scrollbar-track {
        background: #0d1117;
    }

    &::-webkit-scrollbar-thumb {
        background: #30363d;
        border-radius: 4px;

        &:hover {
            background: #484f58;
        }
    }
}

/* Structured Log Row */
.log-line {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 3px 6px;
    border-radius: 4px;
    border-left: 2px solid transparent;

    &:hover {
        background-color: rgba(110, 118, 129, 0.1);
    }

    &.log-level-error {
        background-color: rgba(244, 63, 94, 0.07);
        border-left-color: #f43f5e;

        .log-message-text {
            color: #fecdd3;
        }
    }

    &.log-level-warn {
        background-color: rgba(245, 158, 11, 0.05);
        border-left-color: #f59e0b;

        .log-message-text {
            color: #fde68a;
        }
    }

    &.log-level-success {
        .log-message-text {
            color: #e6edf3;
        }
    }

    .log-line-number {
        flex: 0 0 auto;
        color: #6e7681;
        border-right: 1px solid #21262d;
        padding-right: 8px;
        min-width: 38px;
        text-align: right;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        user-select: none;
    }
}

.log-entry-body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px;
    word-break: break-word;
}

.log-ts {
    flex: 0 0 auto;
    color: #7d8590;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}

.log-badge {
    flex: 0 0 auto;
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.25;
    padding: 1px 6px;
    border-radius: 4px;
    letter-spacing: 0.03em;
    text-transform: uppercase;

    &.badge-info {
        color: #7dd3fc;
        background-color: rgba(56, 189, 248, 0.14);
        border: 1px solid rgba(56, 189, 248, 0.28);
    }

    &.badge-success {
        color: #6ee7b7;
        background-color: rgba(16, 185, 129, 0.15);
        border: 1px solid rgba(16, 185, 129, 0.32);
    }

    &.badge-warn {
        color: #fcd34d;
        background-color: rgba(245, 158, 11, 0.16);
        border: 1px solid rgba(245, 158, 11, 0.34);
    }

    &.badge-error {
        color: #fda4af;
        background-color: rgba(244, 63, 94, 0.18);
        border: 1px solid rgba(244, 63, 94, 0.38);
    }
}

.log-channel-chip {
    flex: 0 0 auto;
    font-size: 10.5px;
    font-weight: 600;
    color: #c4b5fd;
    background-color: rgba(139, 92, 246, 0.13);
    border: 1px solid rgba(139, 92, 246, 0.28);
    border-radius: 4px;
    padding: 0 6px;
    white-space: nowrap;
}

.log-scope-chip {
    flex: 0 0 auto;
    font-size: 10.5px;
    font-weight: 500;
    color: #93c5fd;
    background-color: rgba(59, 130, 246, 0.12);
    border: 1px solid rgba(59, 130, 246, 0.25);
    border-radius: 4px;
    padding: 0 6px;
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.log-message-text {
    color: #d2dae4;
    white-space: pre-wrap;
    word-break: break-word;
}

.log-duration-chip {
    flex: 0 0 auto;
    font-size: 10.5px;
    color: #8b949e;
    background-color: #161b22;
    border: 1px solid #21262d;
    border-radius: 999px;
    padding: 0 7px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.log-empty-box {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 10px;
    color: #8b949e;
    font-size: 12px;
    font-style: italic;
}

.reset-filter-link {
    appearance: none;
    border: 1px solid #30363d;
    background-color: #161b22;
    color: #93c5fd;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    font-style: normal;
    cursor: pointer;

    &:hover {
        background-color: #21262d;
    }
}

.cursor-row {
    padding: 3px 4px 0 52px;
}

.assistant-empty-state {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background-color: #0d1117;
    overflow-y: auto;
}

.assistant-card {
    max-width: 420px;
    width: 100%;
    text-align: center;
    padding: 22px 24px;
    border-radius: 10px;
    background-color: #161b22;
    border: 1px solid #30363d;
    color: #e6edf3;

    .assistant-card-icon {
        font-size: 28px;
        color: #3b82f6;
        margin-bottom: 10px;
    }

    .assistant-card-title {
        font-size: 14.5px;
        font-weight: 600;
        color: #f0f6fc;
        margin-bottom: 6px;
    }

    .assistant-card-desc {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.55;
        color: #8b949e;
    }
}

.blinking-cursor {
    display: inline-block;
    width: 7px;
    height: 13px;
    vertical-align: middle;
    border-radius: 1px;
    background-color: #3b82f6;
    animation: blink 1.1s step-start infinite;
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
        padding: 0 6px 0 2px;
        gap: 4px;
    }

    .terminal-header-left {
        gap: 4px;
    }

    .line-count-pill {
        display: none;
    }

    .privacy-scope-pill {
        padding: 2px 6px;
        font-size: 10px;

        span {
            display: none;
        }
    }

    .scope-lbl-full {
        display: none;
    }

    .scope-lbl-short {
        display: inline;
    }

    .scope-seg-btn {
        padding: 3px 6px;
        font-size: 10px;
        gap: 0;

        i {
            display: none;
        }
    }

    .terminal-actions {
        gap: 0;
    }

    .utility-button,
    .close-button {
        padding: 3px;
        min-width: 22px;
        min-height: 25px;
        font-size: 12px;
    }

    .mode-tab-btn {
        height: 32px;
        padding: 0 5px;
        font-size: 11px;
    }

    .mode-tab-desktop {
        display: none;
    }

    .mode-tab-mobile {
        display: inline;
    }

    .terminal-filter-bar {
        padding: 4px 6px;
        gap: 6px;
    }

    .level-chip {
        padding: 2px 6px;
        font-size: 10px;
        gap: 3px;
    }

    .search-input-wrap {
        min-width: 105px;
        max-width: 145px;
    }

    .terminal-search-input {
        height: 22px;
        font-size: 11px;
        padding-left: 22px;
    }

    .tab-container-title {
        /deep/ .el-tabs__header {
            .el-tabs__item {
                height: 32px;
                line-height: 32px;
                font-size: 11.5px;
                padding: 0 8px;
            }
        }
    }

    .log-tab-label {
        gap: 3px;
    }

    .tab-count-badge {
        font-size: 9px;
        padding: 0 4px;
        line-height: 1.35;
    }

    .tab-container-logs {
        /deep/ .el-tabs__header {
            .el-tabs__nav-prev,
            .el-tabs__nav-next {
                line-height: 29px;
                width: 16px;
                font-size: 11px;
            }

            .el-tabs__item {
                height: 29px;
                line-height: 29px;
                font-size: 11px !important;
                padding: 0 7px !important;
            }
        }
    }

    .logs-output {
        font-size: 11px;
        line-height: 1.45;
        padding: 5px 6px 10px;
    }

    .log-line {
        gap: 5px;
        padding: 3px 4px;

        .log-line-number {
            min-width: 28px;
            padding-right: 5px;
            font-size: 10px;
        }
    }

    .log-scope-chip {
        max-width: 150px;
    }

    .cursor-row {
        padding-left: 38px;
    }
}
</style>
