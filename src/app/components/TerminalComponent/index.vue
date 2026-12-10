<template>
    <div class="terminal-container" :class="containerClasses" :style="containerStyle">
        <!-- Bottom-dock Top Resize Handle -->
        <div
            v-if="effectiveMode === 'bottom'"
            class="resize-handle resize-handle-top"
            role="separator"
            aria-orientation="horizontal"
            :aria-label="resizeHandleLabel"
            @mousedown="startResize('bottom', $event)"
            @touchstart.prevent="startResize('bottom', $event)"
        >
            <span class="resize-grip"></span>
        </div>

        <!-- Right-dock Left Resize Handle -->
        <div
            v-if="effectiveMode === 'right'"
            class="resize-handle-left"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panel width"
            @mousedown="startResize('right', $event)"
            @touchstart.prevent="startResize('right', $event)"
        >
            <span class="resize-grip-vertical"></span>
        </div>

        <!-- Top Header Bar -->
        <div
            class="terminal-header"
            :class="{ 'is-draggable': effectiveMode === 'float' }"
            @mousedown="startFloatDrag($event)"
            @touchstart="startFloatDrag($event)"
        >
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

                <div v-if="!isCompact" class="dock-switcher" role="group" aria-label="Panel dock position">
                    <button
                        type="button"
                        class="dock-btn"
                        data-dock="bottom"
                        title="Dock bottom"
                        aria-label="Dock bottom"
                        :class="{ 'is-active': effectiveMode === 'bottom' }"
                        :aria-pressed="String(effectiveMode === 'bottom')"
                        @click="selectDockPosition('bottom')"
                    >
                        <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                            <rect x="1.25" y="1.75" width="11.5" height="10.5" rx="1.6" stroke="currentColor" stroke-width="1.2" />
                            <rect x="2.25" y="8" width="9.5" height="3.25" rx="0.65" fill="currentColor" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        class="dock-btn"
                        data-dock="right"
                        title="Dock right"
                        aria-label="Dock right"
                        :class="{ 'is-active': effectiveMode === 'right' }"
                        :aria-pressed="String(effectiveMode === 'right')"
                        @click="selectDockPosition('right')"
                    >
                        <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                            <rect x="1.25" y="1.75" width="11.5" height="10.5" rx="1.6" stroke="currentColor" stroke-width="1.2" />
                            <rect x="8.25" y="2.75" width="3.5" height="8.5" rx="0.65" fill="currentColor" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        class="dock-btn"
                        data-dock="float"
                        title="Float window"
                        aria-label="Float window"
                        :class="{ 'is-active': effectiveMode === 'float' }"
                        :aria-pressed="String(effectiveMode === 'float')"
                        @click="selectDockPosition('float')"
                    >
                        <svg viewBox="0 0 14 14" width="13" height="13" fill="none" aria-hidden="true">
                            <rect x="1.25" y="1.75" width="11.5" height="10.5" rx="1.6" stroke="currentColor" stroke-width="1.15" stroke-opacity="0.55" />
                            <rect x="4.1" y="4.25" width="7.15" height="6" rx="1.05" fill="currentColor" />
                        </svg>
                    </button>
                </div>

                <el-button
                    v-if="!isCompact && !isMaximized"
                    icon="el-icon-full-screen"
                    :title="maximizeLabel"
                    :aria-label="maximizeLabel"
                    @click="maximizeTerminal"
                    class="utility-button"
                ></el-button>
                <el-button
                    v-else-if="!isCompact"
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
        <div v-else-if="mainTab === 'assistant'" class="terminal-body assistant-shell">
            <!-- Slim Status & Controls Toolbar -->
            <div class="assistant-toolbar">
                <div class="assistant-toolbar-left">
                    <button
                        type="button"
                        class="ai-status-pill"
                        :class="assistantStatusPillClass"
                        :title="assistantStatusPillTitle"
                        @click="handleStatusPillClick"
                    >
                        <span class="ai-status-dot" aria-hidden="true"></span>
                        <span class="ai-status-text">{{ assistantStatusPillLabel }}</span>
                    </button>

                    <el-select
                        v-model="assistantSelectedModel"
                        size="mini"
                        clearable
                        filterable
                        popper-append-to-body
                        popper-class="pandora-ai-model-popper"
                        class="ai-model-select"
                        :placeholder="assistantModelPlaceholder"
                        :disabled="assistantSending || (!assistantStatus && assistantStatusLoading)"
                        aria-label="Model override"
                    >
                        <el-option
                            v-for="opt in assistantModelOptions"
                            :key="opt.id"
                            :label="opt.label"
                            :value="opt.id"
                        ></el-option>
                    </el-select>
                </div>

                <div class="assistant-toolbar-right">
                    <el-popover
                        placement="bottom-start"
                        width="290"
                        trigger="click"
                        popper-class="pandora-ai-context-popper"
                    >
                        <div class="ai-ctx-pop">
                            <div class="ai-ctx-row">
                                <div class="ai-ctx-row-head">
                                    <span class="ai-ctx-title">Page &amp; plot stats</span>
                                    <el-switch
                                        v-model="assistantAttachContext"
                                        size="mini"
                                        active-color="#2563eb"
                                        inactive-color="#30363d"
                                        aria-label="Toggle page and plot stats context"
                                    ></el-switch>
                                </div>
                                <div class="ai-ctx-caption">
                                    {{ assistantContextQuickCaption }}
                                </div>
                                <div v-if="assistantRecentAnalytics.length > 0" class="ai-ctx-tags">
                                    <span
                                        v-for="(entry, idx) in assistantRecentAnalytics"
                                        :key="entry.key || 'an-' + idx"
                                        class="ai-ctx-tag"
                                        :class="{ 'is-current': isCurrentRouteAnalytics(entry) }"
                                        :title="entry.endpoint || entry.label"
                                    >
                                        <span class="ai-ctx-tag-dot" aria-hidden="true"></span>
                                        <span class="ai-ctx-tag-text">{{ entry.label || entry.key }}</span>
                                    </span>
                                </div>
                            </div>
                            <div class="ai-ctx-divider"></div>
                            <div class="ai-ctx-row">
                                <div class="ai-ctx-row-head">
                                    <span class="ai-ctx-title">Workspace data tools</span>
                                    <el-switch
                                        v-model="assistantEnableTools"
                                        size="mini"
                                        active-color="#2563eb"
                                        inactive-color="#30363d"
                                        aria-label="Toggle workspace data tools"
                                    ></el-switch>
                                </div>
                                <div class="ai-ctx-caption">
                                    Read-only lookup across your datasets, queues, models, feature importances &amp; on-demand R stats.
                                </div>
                            </div>
                            <div class="ai-ctx-footer">
                                Aggregated stats only — raw rows are never sent.
                            </div>
                        </div>
                        <button
                            slot="reference"
                            type="button"
                            class="ai-tool-btn ai-context-btn ai-context-pill"
                            :class="{ 'is-active': assistantContextAnyActive }"
                            :aria-pressed="String(assistantContextAnyActive)"
                            aria-label="Configure page context and workspace data tools"
                        >
                            <i class="el-icon-paperclip" aria-hidden="true"></i>
                            <span>Context</span>
                            <span v-if="assistantContextHasCaptured" class="ai-context-dot" aria-hidden="true"></span>
                            <span v-if="assistantContextBadgeText" class="ai-context-badge">{{ assistantContextBadgeText }}</span>
                        </button>
                    </el-popover>

                    <button
                        type="button"
                        class="ai-tool-btn"
                        :disabled="assistantMessages.length === 0"
                        title="Export chat as Markdown"
                        aria-label="Export chat as Markdown"
                        @click="exportAssistantMarkdown"
                    >
                        <i class="el-icon-download" aria-hidden="true"></i>
                    </button>

                    <button
                        type="button"
                        class="ai-tool-btn ai-new-btn"
                        title="New chat"
                        aria-label="New chat"
                        @click="startNewAssistantChat"
                    >
                        <i class="el-icon-plus" aria-hidden="true"></i>
                        <span>New</span>
                    </button>
                </div>
            </div>

            <!-- Scrollable Message Log / States -->
            <div ref="assistantMessageLog" class="assistant-messages" role="log" aria-live="polite">
                <!-- Initial Loading State -->
                <div v-if="assistantStatusLoading && !assistantStatus && assistantMessages.length === 0" class="assistant-empty-state">
                    <div class="assistant-card assistant-card-compact">
                        <span class="ai-typing-dots" aria-hidden="true">
                            <span></span><span></span><span></span>
                        </span>
                        <div class="assistant-card-desc">Checking AI Assistant availability…</div>
                    </div>
                </div>

                <!-- Status Probe Error State -->
                <div v-else-if="!assistantStatusLoading && !assistantStatus && assistantStatusError && assistantMessages.length === 0" class="assistant-empty-state">
                    <div class="assistant-card is-warning">
                        <i class="el-icon-warning-outline assistant-card-icon is-warn" aria-hidden="true"></i>
                        <div class="assistant-card-title">Unable to reach AI status endpoint</div>
                        <p class="assistant-card-desc">{{ assistantStatusError }}</p>
                        <div class="assistant-card-actions">
                            <button type="button" class="ai-cta-btn is-primary" @click="loadAssistantStatus(true)">
                                Retry check
                            </button>
                            <button type="button" class="ai-cta-btn is-secondary" @click="openAssistantSettings">
                                Open Settings
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Unconfigured / Offline Onboarding Card -->
                <div
                    v-else-if="!assistantStatusLoading && assistantStatus && !assistantEffectiveReady && assistantMessages.length === 0"
                    class="assistant-empty-state"
                >
                    <div v-if="assistantCanEnableLocalAgy" class="assistant-card is-local-ready">
                        <i class="el-icon-cpu assistant-card-icon is-emerald" aria-hidden="true"></i>
                        <div class="assistant-card-title">Local agy-api is detected and ready</div>
                        <p class="assistant-card-desc">
                            Your host is running <code>agy-api</code>
                            <template v-if="assistantAgyInfo.healthy_workers > 0">
                                ({{ assistantAgyInfo.healthy_workers }} healthy
                                {{ assistantAgyInfo.healthy_workers === 1 ? "worker" : "workers" }}<template v-if="assistantAgyInfo.models && assistantAgyInfo.models.length > 0"> · {{ assistantAgyInfo.models.length }} models</template>)
                            </template>
                            <template v-if="assistantAgyInfo.read_only || assistantAgyInfo.sandbox_mode === 'summary'">
                                in a read-only sandbox
                            </template>.
                            Your account is currently set to External API without a configured key.
                        </p>
                        <div class="assistant-card-actions">
                            <button type="button" class="ai-cta-btn is-emerald" @click="openAssistantSettings">
                                Open Settings to enable agy-api
                            </button>
                        </div>
                    </div>

                    <div v-else-if="assistantProvider === 'agy_api'" class="assistant-card is-warning">
                        <i class="el-icon-warning-outline assistant-card-icon is-warn" aria-hidden="true"></i>
                        <div class="assistant-card-title">Local agy-api is offline</div>
                        <p class="assistant-card-desc">
                            {{ assistantStatus.ready_reason || "The host agy-api service is currently unreachable. Start the service and retry, or switch to an External API in Account Settings." }}
                        </p>
                        <div class="assistant-card-actions">
                            <button type="button" class="ai-cta-btn is-primary" @click="loadAssistantStatus(true)">
                                Retry check
                            </button>
                            <button type="button" class="ai-cta-btn is-secondary" @click="openAssistantSettings">
                                Open Settings
                            </button>
                        </div>
                    </div>

                    <div v-else class="assistant-card">
                        <i class="el-icon-key assistant-card-icon" aria-hidden="true"></i>
                        <div class="assistant-card-title">Configure your AI API key</div>
                        <p class="assistant-card-desc">
                            {{ assistantStatus.ready_reason || "Add an encrypted OpenAI-compatible API key in Account Settings to start chatting with the PANDORA AI Assistant." }}
                        </p>
                        <div class="assistant-card-actions">
                            <button type="button" class="ai-cta-btn is-primary" @click="openAssistantSettings">
                                Configure API key in Settings
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Ready Empty State + Contextual Starter Prompts -->
                <div v-else-if="assistantMessages.length === 0" class="assistant-empty-state">
                    <div class="assistant-welcome">
                        <div class="assistant-welcome-badge" aria-hidden="true">
                            <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor">
                                <path d="M8 1.2l1.35 3.65L13 6.2l-3.65 1.35L8 11.2 6.65 7.55 3 6.2l3.65-1.35L8 1.2zm4.2 8.1l.68 1.82 1.82.68-1.82.68-.68 1.82-.68-1.82-1.82-.68 1.82-.68.68-1.82zM3.4 10.1l.52 1.38 1.38.52-1.38.52-.52 1.38-.52-1.38-1.38-.52 1.38-.52.52-1.38z" />
                            </svg>
                        </div>
                        <div class="assistant-welcome-title">PANDORA AI Assistant</div>
                        <p class="assistant-welcome-subtitle">{{ assistantEmptySubtitle }}</p>
                        <div class="assistant-starter-grid assistant-starters">
                            <button
                                v-for="(chip, idx) in assistantStarterPrompts"
                                :key="'starter-' + idx"
                                type="button"
                                class="assistant-starter-chip"
                                :disabled="!assistantEffectiveReady || assistantSending"
                                @click="sendStarterPrompt(chip)"
                            >
                                <span class="starter-chip-title">
                                    <span>{{ chip.label }}</span>
                                    <i
                                        v-if="chip.attachPlot"
                                        class="el-icon-picture-outline starter-chip-plot-icon"
                                        title="Automatically attaches the primary visible plot"
                                        aria-hidden="true"
                                    ></i>
                                </span>
                                <span class="starter-chip-hint">{{ chip.prompt }}</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Conversation Turn Bubbles -->
                <div v-else class="assistant-thread">
                    <div
                        v-for="msg in assistantMessages"
                        :key="msg.id"
                        class="ai-msg-row"
                        :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
                    >
                        <div v-if="msg.role === 'user'" class="ai-bubble-user">
                            <div
                                v-if="(msg.attachmentsPreview && msg.attachmentsPreview.length > 0) || (msg.attachmentsMeta && msg.attachmentsMeta.length > 0)"
                                class="ai-user-attachments"
                            >
                                <template v-if="msg.attachmentsPreview && msg.attachmentsPreview.length > 0">
                                    <span
                                        v-for="(att, aIdx) in msg.attachmentsPreview"
                                        :key="'up-' + aIdx"
                                        class="ai-user-att-pill"
                                        :title="att.label"
                                    >
                                        <img
                                            v-if="att.thumbDataUrl"
                                            :src="att.thumbDataUrl"
                                            :alt="att.label"
                                            class="ai-user-att-thumb"
                                        />
                                        <i v-else class="el-icon-picture-outline" aria-hidden="true"></i>
                                        <span class="ai-user-att-label">{{ att.label }}</span>
                                    </span>
                                </template>
                                <template v-else>
                                    <span
                                        v-for="(att, aIdx) in msg.attachmentsMeta"
                                        :key="'um-' + aIdx"
                                        class="ai-user-att-pill"
                                        :title="att.label"
                                    >
                                        <i class="el-icon-picture-outline" aria-hidden="true"></i>
                                        <span class="ai-user-att-label">{{ att.label }}</span>
                                    </span>
                                </template>
                            </div>
                            <div class="ai-user-text">{{ msg.content }}</div>
                        </div>
                        <div v-else class="ai-bubble-assistant">
                            <div
                                v-if="Array.isArray(msg.tool_trace) && msg.tool_trace.length > 0"
                                class="ai-trace-wrap"
                            >
                                <button
                                    type="button"
                                    class="ai-trace-toggle"
                                    :class="{ 'is-expanded': Boolean(assistantExpandedTraces[msg.id]) }"
                                    :aria-expanded="String(Boolean(assistantExpandedTraces[msg.id]))"
                                    @click="toggleTraceExpanded(msg.id)"
                                >
                                    <i class="el-icon-cpu ai-trace-cpu-icon" aria-hidden="true"></i>
                                    <span class="ai-trace-toggle-label">{{ formatTraceToggleLabel(msg.tool_trace) }}</span>
                                    <i
                                        class="ai-trace-chevron el-icon-arrow-right"
                                        :class="{ 'is-rotated': Boolean(assistantExpandedTraces[msg.id]) }"
                                        aria-hidden="true"
                                    ></i>
                                </button>
                                <div v-if="assistantExpandedTraces[msg.id]" class="ai-trace-list">
                                    <div
                                        v-for="(step, sIdx) in msg.tool_trace"
                                        :key="msg.id + '-tr-' + sIdx"
                                        class="ai-trace-step"
                                    >
                                        <span
                                            class="ai-trace-status-dot"
                                            :class="step.status === 'error' ? 'is-error' : 'is-ok'"
                                            aria-hidden="true"
                                        ></span>
                                        <div class="ai-trace-step-body">
                                            <div class="ai-trace-step-head">
                                                <code class="ai-trace-call">{{ formatToolCallSignature(step) }}</code>
                                                <span
                                                    v-if="typeof step.duration_ms === 'number'"
                                                    class="ai-trace-dur"
                                                >
                                                    {{ step.duration_ms }} ms
                                                </span>
                                            </div>
                                            <div v-if="step.summary" class="ai-trace-summary">{{ step.summary }}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div
                                class="ai-markdown"
                                @click="handleMarkdownClick"
                                v-html="renderAssistantMessage(msg.content)"
                            ></div>
                            <div class="ai-msg-footer">
                                <span class="ai-msg-meta">{{ formatAssistantMeta(msg) }}</span>
                                <button
                                    type="button"
                                    class="ai-copy-btn"
                                    :class="{ 'is-copied': assistantCopiedId === msg.id }"
                                    :aria-label="assistantCopiedId === msg.id ? 'Copied' : 'Copy reply'"
                                    @click="copyAssistantMessage(msg)"
                                >
                                    <i :class="assistantCopiedId === msg.id ? 'el-icon-check' : 'el-icon-copy-document'" aria-hidden="true"></i>
                                    <span>{{ assistantCopiedId === msg.id ? "Copied" : "Copy" }}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Active Thinking / Live SSE Progress Card -->
                    <div v-if="assistantSending" class="ai-msg-row is-assistant">
                        <div class="ai-bubble-assistant is-loading" :class="{ 'has-steps': assistantLiveSteps.length > 0 }">
                            <div class="ai-loading-head">
                                <span class="ai-typing-dots" aria-hidden="true">
                                    <span></span><span></span><span></span>
                                </span>
                                <span class="ai-thinking-label">{{ assistantLivePhase || "Thinking…" }}</span>
                                <span class="ai-thinking-elapsed">{{ assistantElapsedSeconds }}s</span>
                            </div>
                            <div v-if="assistantLiveSteps.length > 0" class="ai-live-steps">
                                <div
                                    v-for="(step, lIdx) in assistantLiveSteps"
                                    :key="step.key || 'ls-' + lIdx"
                                    class="ai-live-step"
                                    :class="'is-' + step.status"
                                >
                                    <i
                                        class="ai-live-step-icon"
                                        :class="step.status === 'running' ? 'el-icon-loading' : (step.status === 'error' ? 'el-icon-warning-outline' : 'el-icon-check')"
                                        aria-hidden="true"
                                    ></i>
                                    <div class="ai-live-step-body">
                                        <span class="ai-live-step-title">{{ step.label || step.tool }}</span>
                                        <span
                                            v-if="step.summary && step.status !== 'running'"
                                            class="ai-live-step-summary"
                                        >
                                            &mdash; {{ step.summary }}
                                        </span>
                                    </div>
                                    <span
                                        v-if="typeof step.duration_ms === 'number' && step.status !== 'running'"
                                        class="ai-live-step-dur"
                                    >
                                        {{ step.duration_ms }} ms
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Dismissible Inline Error Banner -->
            <div v-if="assistantError" class="assistant-error-banner" role="alert">
                <i class="el-icon-warning-outline ai-error-icon" aria-hidden="true"></i>
                <span class="ai-error-text">{{ assistantError }}</span>
                <div class="ai-error-actions">
                    <button
                        v-if="canRetryWithoutImage"
                        type="button"
                        class="ai-error-retry-btn is-text-only"
                        @click="retryLastAssistantWithoutImages"
                    >
                        Retry without image
                    </button>
                    <button
                        v-if="assistantLastFailedPrompt && !assistantSending"
                        type="button"
                        class="ai-error-retry-btn"
                        @click="retryLastAssistantPrompt"
                    >
                        Retry
                    </button>
                    <button
                        type="button"
                        class="ai-error-dismiss-btn"
                        aria-label="Dismiss error"
                        @click="dismissAssistantError"
                    >
                        <i class="el-icon-close" aria-hidden="true"></i>
                    </button>
                </div>
            </div>

            <!-- Composer Footer -->
            <div
                class="assistant-composer"
                :class="{ 'is-drag-over': assistantDragOver }"
                @dragover.prevent="onComposerDragOver"
                @dragleave="onComposerDragLeave"
                @drop.prevent="onComposerDrop"
            >
                <div v-if="assistantAttachments.length > 0" class="ai-attachment-strip">
                    <div
                        v-for="att in assistantAttachments"
                        :key="att.id"
                        class="ai-attachment-chip"
                        :title="att.label"
                    >
                        <img
                            :src="att.thumbDataUrl || att.dataUrl"
                            :alt="att.label"
                            class="ai-attachment-thumb"
                        />
                        <div class="ai-attachment-meta">
                            <span class="ai-attachment-label">{{ att.label }}</span>
                            <span v-if="att.approxKb" class="ai-attachment-size">{{ att.approxKb }} KB</span>
                        </div>
                        <button
                            type="button"
                            class="ai-attachment-remove"
                            aria-label="Remove attached image"
                            title="Remove attached image"
                            @click="removeAssistantAttachment(att.id)"
                        >
                            &times;
                        </button>
                    </div>
                </div>

                <div v-if="showPlotAttachSuggestion" class="ai-plot-suggest-bar">
                    <span class="ai-plot-suggest-text">Let AI inspect what is on screen:</span>
                    <button
                        type="button"
                        class="ai-plot-suggest-btn"
                        @click="attachPrimaryVisiblePlot"
                    >
                        + Attach visible plot
                    </button>
                </div>

                <div class="assistant-composer-box">
                    <el-popover
                        v-model="assistantPlotPickerOpen"
                        placement="top-start"
                        width="320"
                        trigger="click"
                        popper-class="pandora-ai-plot-popper"
                        @show="scanAttachablePlots"
                    >
                        <div class="ai-plot-pop">
                            <div class="ai-plot-pop-header">
                                <span class="ai-plot-pop-title">
                                    Visible plots
                                    <span v-if="!assistantPlotScanning" class="ai-plot-pop-count">({{ assistantVisiblePlots.length }})</span>
                                </span>
                                <div class="ai-plot-pop-header-right">
                                    <span class="ai-plot-pop-limit">{{ assistantAttachments.length }}/{{ maxAssistantImages }}</span>
                                    <button
                                        type="button"
                                        class="ai-plot-rescan-btn"
                                        :disabled="assistantPlotScanning"
                                        title="Rescan visible plots"
                                        aria-label="Rescan visible plots"
                                        @click="scanAttachablePlots"
                                    >
                                        <i :class="assistantPlotScanning ? 'el-icon-loading' : 'el-icon-refresh'" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>

                            <div v-if="assistantPlotScanning" class="ai-plot-pop-loading">
                                <i class="el-icon-loading" aria-hidden="true"></i>
                                <span>Scanning rendered charts…</span>
                            </div>

                            <div v-else-if="assistantVisiblePlots.length === 0" class="ai-plot-pop-empty">
                                No rendered charts detected on this view. You can also paste any screenshot with Ctrl+V.
                            </div>

                            <div v-else class="ai-plot-grid">
                                <button
                                    v-for="plot in assistantVisiblePlots"
                                    :key="plot.id"
                                    type="button"
                                    class="ai-plot-tile"
                                    :class="{ 'is-selected': isAttachmentSelected(plot.id) }"
                                    :title="plot.label"
                                    @click="toggleVisiblePlotAttachment(plot)"
                                >
                                    <div class="ai-plot-tile-thumb-wrap">
                                        <img
                                            :src="plot.thumbDataUrl || plot.dataUrl"
                                            :alt="plot.label"
                                            class="ai-plot-tile-thumb"
                                        />
                                        <span v-if="isAttachmentSelected(plot.id)" class="ai-plot-tile-check" aria-hidden="true">
                                            <i class="el-icon-check"></i>
                                        </span>
                                    </div>
                                    <div class="ai-plot-tile-label">{{ plot.label }}</div>
                                    <div v-if="plot.width || plot.approxKb" class="ai-plot-tile-sub">
                                        <template v-if="plot.width && plot.height">{{ plot.width }}&times;{{ plot.height }}</template>
                                        <template v-if="plot.width && plot.height && plot.approxKb"> &middot; </template>
                                        <template v-if="plot.approxKb">{{ plot.approxKb }} KB</template>
                                    </div>
                                </button>
                            </div>

                            <div v-if="assistantPackFigures.length > 0" class="ai-plot-pack-section">
                                <div class="ai-plot-pack-heading">Figure Pack ({{ assistantPackFigures.length }})</div>
                                <div class="ai-plot-pack-row">
                                    <button
                                        v-for="pf in assistantPackFigures"
                                        :key="pf.id"
                                        type="button"
                                        class="ai-plot-pack-chip"
                                        :class="{ 'is-selected': isAttachmentSelected('pack:' + pf.id) }"
                                        :title="pf.label"
                                        @click="attachPackFigure(pf)"
                                    >
                                        <img v-if="pf.thumbSrc" :src="pf.thumbSrc" :alt="pf.label" class="ai-plot-pack-thumb" />
                                        <i v-else class="el-icon-picture-outline" aria-hidden="true"></i>
                                        <span class="ai-plot-pack-label">{{ pf.label }}</span>
                                    </button>
                                </div>
                            </div>

                            <div v-if="assistantPlotPickerNote" class="ai-plot-pop-note">
                                {{ assistantPlotPickerNote }}
                            </div>
                        </div>

                        <button
                            slot="reference"
                            type="button"
                            class="ai-attach-plot-btn"
                            :class="{ 'has-attachments': assistantAttachments.length > 0 }"
                            :disabled="assistantSending"
                            title="Attach visible plot (or paste screenshot with Ctrl+V)"
                            aria-label="Attach visible plot"
                        >
                            <svg
                                viewBox="0 0 16 16"
                                width="15"
                                height="15"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.4"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <rect x="1.75" y="2.5" width="12.5" height="11" rx="1.8" />
                                <circle cx="5.4" cy="6" r="1.05" fill="currentColor" stroke="none" />
                                <path d="M2.2 11.4l3.1-3.1 2.4 2.3 2.5-2.7 3.6 3.5" />
                            </svg>
                            <span v-if="assistantAttachments.length > 0" class="ai-attach-badge">{{ assistantAttachments.length }}</span>
                        </button>
                    </el-popover>

                    <textarea
                        ref="assistantInput"
                        v-model="assistantDraft"
                        rows="1"
                        maxlength="16000"
                        class="assistant-textarea"
                        placeholder="Ask about your data, plots, QC, or models… (Enter to send, Shift+Enter for newline)"
                        aria-label="Message AI Assistant"
                        :disabled="assistantSending"
                        @input="handleComposerInput"
                        @keydown="handleComposerKeydown"
                        @paste="handleComposerPaste"
                    ></textarea>
                    <div class="assistant-composer-controls">
                        <span
                            v-if="showCharCounter"
                            class="ai-char-counter"
                            :class="{ 'is-limit': assistantDraft.length >= 15800 }"
                        >
                            {{ assistantDraft.length }} / 16000
                        </span>
                        <button
                            v-if="assistantSending"
                            type="button"
                            class="ai-send-btn is-stop"
                            title="Stop generating"
                            aria-label="Stop response"
                            @click="stopAssistantRequest"
                        >
                            <i class="el-icon-video-pause" aria-hidden="true"></i>
                            <span>Stop</span>
                        </button>
                        <button
                            v-else
                            type="button"
                            class="ai-send-btn is-send"
                            :disabled="!canSendAssistant"
                            :title="assistantEffectiveReady ? 'Send message (Enter)' : 'Configure an AI backend in Settings first'"
                            aria-label="Send message"
                            @click="sendAssistantMessage()"
                        >
                            <i class="el-icon-s-promotion" aria-hidden="true"></i>
                            <span>Send</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Floating Mode Bottom-Right Corner Resize Grip -->
        <div
            v-if="effectiveMode === 'float'"
            class="float-resize-handle"
            role="separator"
            aria-label="Resize floating window"
            @mousedown.stop="startResize('float-resize', $event)"
            @touchstart.stop.prevent="startResize('float-resize', $event)"
        ></div>
    </div>
</template>
<script>
import axios from "axios";
import {
    fetchLiveLogs,
    clearLiveLogs,
    fetchAssistantStatus,
    sendAssistantChat,
    sendAssistantChatStream,
    resetAssistantSession,
} from "@/api/backend";
import { createVisibilityPoller } from "@/utils/visibilityPoll";
import { sanitizeHtml } from "@/utils/sanitize";
import { generateRouteTitle } from "@/utils/i18n";
import handleClipboard from "@/utils/clipboard";
import {
    buildRichWorkspaceContext,
    getRecentAnalyticsSummary,
    subscribeAssistantContext,
    hasVisiblePlots,
    captureVisiblePlots,
    rasterizeFigureToPng,
    normalizePastedImageFile,
    promptMentionsVisualPlot,
    consumePendingAskAssistant,
    subscribeAskAssistant,
} from "@/utils/assistantScreenContext";

const MAX_LOG_LINES = 1000;
const POLL_INTERVAL_MS = 2500;
const MIN_TERMINAL_HEIGHT = 180;
const MIN_RIGHT_WIDTH = 340;
const MAX_RIGHT_WIDTH = 760;
const DEFAULT_RIGHT_WIDTH = 440;
const FLOAT_VIEWPORT_MARGIN = 12;
const MAX_ASSISTANT_MESSAGES = 60;
const MAX_ASSISTANT_HISTORY = 20;
const MAX_ASSISTANT_CHARS = 16000;
const MAX_ASSISTANT_IMAGES = 3;
const MAX_PACK_SVG_THUMB_CHARS = 1500000;
const API_MODEL_PRESETS = ["gpt-4o-mini-2024-07-18", "gpt-4o", "gpt-4.1-mini"];
const CHAT_STORAGE_PREFIX = "pandora_ai_chat_v1_u";
const TOOLS_STORAGE_KEY = "pandora_ai_enable_tools_v1";
const ALLOWED_IMAGE_MIMES = {
    "image/png": true,
    "image/jpeg": true,
    "image/webp": true,
};
const SAFE_INTERNAL_ROUTE_RE = /^\/(dashboard|workspace|pandora|editing|discovery|settings|api|analysis|exploration|apps)(\/|\?|$)/i;

var markdownItInstance = null;
var markdownItPromise = null;

function loadMarkdownRenderer() {
    if (markdownItInstance) {
        return Promise.resolve(markdownItInstance);
    }
    if (!markdownItPromise) {
        markdownItPromise = import(/* webpackChunkName: "markdown-it" */ "markdown-it")
            .then(function (mod) {
                var MarkdownIt = mod && mod.default ? mod.default : mod;
                var md = new MarkdownIt({
                    html: false,
                    linkify: false,
                    breaks: true,
                    typographer: false,
                });
                var defaultLinkOpen =
                    md.renderer.rules.link_open ||
                    function (tokens, idx, options, env, self) {
                        return self.renderToken(tokens, idx, options);
                    };
                md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
                    var hrefIdx = tokens[idx].attrIndex("href");
                    var hrefVal =
                        hrefIdx >= 0 && tokens[idx].attrs[hrefIdx]
                            ? String(tokens[idx].attrs[hrefIdx][1] || "").trim()
                            : "";
                    if (hrefVal.indexOf("#/") === 0) {
                        var clsIdx = tokens[idx].attrIndex("class");
                        if (clsIdx < 0) {
                            tokens[idx].attrPush(["class", "ai-internal-link"]);
                        } else if (String(tokens[idx].attrs[clsIdx][1] || "").indexOf("ai-internal-link") === -1) {
                            tokens[idx].attrs[clsIdx][1] = tokens[idx].attrs[clsIdx][1] + " ai-internal-link";
                        }
                        return defaultLinkOpen(tokens, idx, options, env, self);
                    }
                    var targetIdx = tokens[idx].attrIndex("target");
                    if (targetIdx < 0) {
                        tokens[idx].attrPush(["target", "_blank"]);
                    } else {
                        tokens[idx].attrs[targetIdx][1] = "_blank";
                    }
                    var relIdx = tokens[idx].attrIndex("rel");
                    if (relIdx < 0) {
                        tokens[idx].attrPush(["rel", "noopener noreferrer"]);
                    } else {
                        tokens[idx].attrs[relIdx][1] = "noopener noreferrer";
                    }
                    return defaultLinkOpen(tokens, idx, options, env, self);
                };
                markdownItInstance = md;
                return md;
            })
            .catch(function (err) {
                markdownItPromise = null;
                throw err;
            });
    }
    return markdownItPromise;
}

function escapeHtmlFallback(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
        .replace(/\r?\n/g, "<br>");
}

function generateThreadId() {
    var chars = [];
    if (typeof window !== "undefined" && window.crypto && typeof window.crypto.getRandomValues === "function") {
        var bytes = new Uint8Array(8);
        window.crypto.getRandomValues(bytes);
        for (var i = 0; i < bytes.length; i++) {
            var hex = bytes[i].toString(16);
            chars.push(hex.length === 1 ? "0" + hex : hex);
        }
        return chars.join("");
    }
    while (chars.length < 16) {
        chars.push(Math.floor(Math.random() * 16).toString(16));
    }
    return chars.join("");
}

function isValidThreadId(value) {
    return typeof value === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(value);
}

function getDefaultFloatRect(vw, vh) {
    var safeW = typeof vw === "number" && isFinite(vw) && vw > 0 ? vw : 1280;
    var safeH = typeof vh === "number" && isFinite(vh) && vh > 0 ? vh : 800;
    var width = Math.max(300, Math.min(560, safeW - 48));
    var height = Math.max(260, Math.min(520, safeH - 96));
    var x = Math.max(FLOAT_VIEWPORT_MARGIN, safeW - width - 24);
    var y = Math.max(56, safeH - height - 24);
    return {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
    };
}

function clampFloatRect(rect, vw, vh) {
    var safeW = typeof vw === "number" && isFinite(vw) && vw > 0 ? vw : 1280;
    var safeH = typeof vh === "number" && isFinite(vh) && vh > 0 ? vh : 800;
    if (!rect || typeof rect !== "object") {
        return getDefaultFloatRect(safeW, safeH);
    }
    var minW = Math.min(340, Math.max(280, safeW - FLOAT_VIEWPORT_MARGIN * 2));
    var minH = Math.min(280, Math.max(220, safeH - FLOAT_VIEWPORT_MARGIN * 2));
    var maxW = Math.max(minW, safeW - FLOAT_VIEWPORT_MARGIN * 2);
    var maxH = Math.max(minH, safeH - FLOAT_VIEWPORT_MARGIN * 2);
    var fallback = getDefaultFloatRect(safeW, safeH);
    var rawW = Number(rect.width);
    var rawH = Number(rect.height);
    var width = Math.round(Math.min(maxW, Math.max(minW, isFinite(rawW) && rawW > 0 ? rawW : fallback.width)));
    var height = Math.round(Math.min(maxH, Math.max(minH, isFinite(rawH) && rawH > 0 ? rawH : fallback.height)));
    var maxX = Math.max(FLOAT_VIEWPORT_MARGIN, safeW - width - FLOAT_VIEWPORT_MARGIN);
    var maxY = Math.max(FLOAT_VIEWPORT_MARGIN, safeH - height - FLOAT_VIEWPORT_MARGIN);
    var rawX = Number(rect.x);
    var rawY = Number(rect.y);
    var x = Math.round(Math.min(maxX, Math.max(FLOAT_VIEWPORT_MARGIN, isFinite(rawX) ? rawX : fallback.x)));
    var y = Math.round(Math.min(maxY, Math.max(FLOAT_VIEWPORT_MARGIN, isFinite(rawY) ? rawY : fallback.y)));
    return { x: x, y: y, width: width, height: height };
}

function isInteractiveHeaderTarget(target, boundary) {
    var node = target;
    while (node && node !== boundary) {
        if (node.nodeType === 1) {
            var tag = node.tagName ? String(node.tagName).toLowerCase() : "";
            if (tag === "button" || tag === "a" || tag === "input" || tag === "select" || tag === "textarea" || tag === "label") {
                return true;
            }
            var role = node.getAttribute ? node.getAttribute("role") : "";
            if (role === "tab" || role === "button" || role === "menuitem") {
                return true;
            }
            var cls = typeof node.className === "string" ? node.className : "";
            if (
                cls.indexOf("el-tabs__item") !== -1 ||
                cls.indexOf("el-button") !== -1 ||
                cls.indexOf("el-dropdown") !== -1 ||
                cls.indexOf("el-select") !== -1
            ) {
                return true;
            }
        }
        node = node.parentNode;
    }
    return false;
}

function extractBasename(raw) {
    if (!raw || typeof raw !== "string") {
        return "";
    }
    var trimmed = raw.trim();
    if (!trimmed) {
        return "";
    }
    var parts = trimmed.split(/[/\\]/);
    return parts[parts.length - 1] || trimmed;
}

function normalizeOutcomeText(raw) {
    if (typeof raw === "string") {
        return raw.trim();
    }
    if (Array.isArray(raw)) {
        var items = [];
        for (var i = 0; i < raw.length && items.length < 3; i++) {
            var entry = normalizeOutcomeText(raw[i]);
            if (entry) {
                items.push(entry);
            }
        }
        return items.join(", ");
    }
    if (raw && typeof raw === "object") {
        return normalizeOutcomeText(raw.label || raw.name || raw.value || "");
    }
    return "";
}

function formatAssistantLatency(rawMs) {
    if (rawMs === null || typeof rawMs === "undefined" || rawMs === "") {
        return "";
    }
    var ms = Number(rawMs);
    if (!isFinite(ms) || ms < 0) {
        return "";
    }
    if (ms >= 1000) {
        return (ms / 1000).toFixed(1) + "s";
    }
    return Math.round(ms) + "ms";
}

function loadEnableToolsPref() {
    if (typeof window === "undefined" || !window.sessionStorage) {
        return true;
    }
    try {
        var raw = window.sessionStorage.getItem(TOOLS_STORAGE_KEY);
        if (raw === "0" || raw === "false") {
            return false;
        }
        return true;
    } catch (e) {
        return true;
    }
}

function saveEnableToolsPref(enabled) {
    if (typeof window === "undefined" || !window.sessionStorage) {
        return;
    }
    try {
        window.sessionStorage.setItem(TOOLS_STORAGE_KEY, enabled ? "1" : "0");
    } catch (e) {
        // Ignore sessionStorage errors
    }
}

function sanitizeTraceArgs(rawArgs) {
    if (!rawArgs || typeof rawArgs !== "object" || Array.isArray(rawArgs)) {
        return {};
    }
    var keys = Object.keys(rawArgs);
    var out = {};
    for (var i = 0; i < keys.length && i < 8; i++) {
        var k = String(keys[i]).slice(0, 40);
        var v = rawArgs[keys[i]];
        if (v === null || typeof v === "boolean" || (typeof v === "number" && isFinite(v))) {
            out[k] = v;
        } else if (typeof v === "string") {
            out[k] = v.length > 80 ? v.slice(0, 77) + "…" : v;
        } else if (Array.isArray(v)) {
            out[k] = v.slice(0, 6).map(function (item) {
                return typeof item === "string" ? item.slice(0, 40) : item;
            });
        }
    }
    try {
        if (JSON.stringify(out).length > 320) {
            return {};
        }
    } catch (e) {
        return {};
    }
    return out;
}

function sanitizeToolTrace(rawTrace) {
    if (!Array.isArray(rawTrace) || rawTrace.length === 0) {
        return [];
    }
    var cleaned = [];
    for (var i = 0; i < rawTrace.length && cleaned.length < 12; i++) {
        var step = rawTrace[i];
        if (!step || typeof step !== "object" || !step.tool) {
            continue;
        }
        var dur = Number(step.duration_ms);
        cleaned.push({
            tool: String(step.tool).slice(0, 80),
            args: sanitizeTraceArgs(step.args),
            status: step.status === "error" ? "error" : "ok",
            duration_ms: step.duration_ms !== null && typeof step.duration_ms !== "undefined" && isFinite(dur) && dur >= 0 ? Math.round(dur) : null,
            summary: typeof step.summary === "string" ? step.summary.slice(0, 220) : "",
        });
    }
    return cleaned;
}

function sanitizeAttachmentsMeta(rawMeta) {
    if (!Array.isArray(rawMeta) || rawMeta.length === 0) {
        return [];
    }
    var out = [];
    for (var i = 0; i < rawMeta.length && out.length < MAX_ASSISTANT_IMAGES; i++) {
        var item = rawMeta[i];
        if (!item || typeof item !== "object") {
            continue;
        }
        var label = typeof item.label === "string" && item.label.trim() ? item.label.trim().slice(0, 120) : "Attached image";
        out.push({ label: label });
    }
    return out;
}

function formatCompactToolArgs(args) {
    if (!args || typeof args !== "object" || Array.isArray(args)) {
        return "";
    }
    var keys = Object.keys(args);
    if (keys.length === 0) {
        return "";
    }
    var parts = [];
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = args[k];
        if (typeof v === "undefined" || v === null || v === "") {
            continue;
        }
        var rendered = "";
        if (typeof v === "string") {
            rendered = '"' + (v.length > 26 ? v.slice(0, 23) + "…" : v) + '"';
        } else if (typeof v === "number" || typeof v === "boolean") {
            rendered = String(v);
        } else if (Array.isArray(v)) {
            rendered = "[" + v.slice(0, 3).join(",") + (v.length > 3 ? ",…" : "") + "]";
        } else {
            continue;
        }
        parts.push(k + "=" + rendered);
    }
    var joined = parts.join(", ");
    return joined.length > 96 ? joined.slice(0, 93) + "…" : joined;
}

function stripDataUriBase64Prefix(raw) {
    return String(raw || "").replace(/^data:[^;]+;base64,/i, "").trim();
}

function resolvePackFigureSource(fig) {
    if (!fig || typeof fig !== "object") {
        return "";
    }
    if (fig.pngBase64) {
        return "data:image/png;base64," + stripDataUriBase64Prefix(fig.pngBase64);
    }
    if (fig.pngDataUrl) {
        return fig.pngDataUrl;
    }
    if (fig.svgBase64) {
        return "data:image/svg+xml;base64," + stripDataUriBase64Prefix(fig.svgBase64);
    }
    if (fig.svgDataUrl) {
        return fig.svgDataUrl;
    }
    if (fig.svgText) {
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fig.svgText);
    }
    return fig.png || fig.svg || "";
}

function buildPackThumbSrc(fig) {
    if (!fig || typeof fig !== "object") {
        return "";
    }
    if (fig.pngBase64) {
        return "data:image/png;base64," + stripDataUriBase64Prefix(fig.pngBase64);
    }
    if (fig.svgText && fig.svgText.length <= MAX_PACK_SVG_THUMB_CHARS) {
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fig.svgText);
    }
    if (fig.svgBase64) {
        return "data:image/svg+xml;base64," + stripDataUriBase64Prefix(fig.svgBase64);
    }
    return fig.pngDataUrl || fig.svgDataUrl || "";
}

function normalizeAttachmentItem(raw, fallbackLabel) {
    if (!raw || typeof raw !== "object" || typeof raw.dataUrl !== "string") {
        return null;
    }
    var dataUrl = raw.dataUrl.trim();
    if (dataUrl.indexOf("data:image/") !== 0) {
        return null;
    }
    var approxKb = Number(raw.approxKb);
    if (!isFinite(approxKb) || approxKb <= 0) {
        var commaIdx = dataUrl.indexOf(",");
        var b64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
        approxKb = Math.max(1, Math.round((b64Len * 0.75) / 1024));
    } else {
        approxKb = Math.round(approxKb);
    }
    var label =
        typeof raw.label === "string" && raw.label.trim()
            ? raw.label.trim().slice(0, 120)
            : fallbackLabel || "Attached plot";
    return {
        id: raw.id ? String(raw.id) : "img-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
        label: label,
        sourceType: raw.sourceType ? String(raw.sourceType) : "image",
        width: typeof raw.width === "number" && isFinite(raw.width) ? Math.round(raw.width) : 0,
        height: typeof raw.height === "number" && isFinite(raw.height) ? Math.round(raw.height) : 0,
        thumbDataUrl: typeof raw.thumbDataUrl === "string" && raw.thumbDataUrl.indexOf("data:image/") === 0 ? raw.thumbDataUrl : dataUrl,
        dataUrl: dataUrl,
        approxKb: approxKb,
    };
}

function dataTransferHasFiles(dt) {
    if (!dt || !dt.types) {
        return false;
    }
    if (typeof dt.types.contains === "function") {
        return dt.types.contains("Files");
    }
    if (typeof dt.types.indexOf === "function") {
        return dt.types.indexOf("Files") !== -1;
    }
    for (var i = 0; i < dt.types.length; i++) {
        if (dt.types[i] === "Files") {
            return true;
        }
    }
    return false;
}

function dispatchSyntheticWindowResize() {
    if (typeof window === "undefined") {
        return;
    }
    try {
        window.dispatchEvent(new Event("resize"));
    } catch (e) {
        var evt = document.createEvent("UIEvents");
        evt.initUIEvent("resize", true, false, window, 0);
        window.dispatchEvent(evt);
    }
}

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
    const maxHeight = Math.max(MIN_TERMINAL_HEIGHT, Math.floor(window.innerHeight * 0.75));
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
        isCompact: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        const getters = this.$store && this.$store.getters ? this.$store.getters : {};
        const storedHeight = clampTerminalHeight(getters.terminalHeight);
        const storedWidth = Number(getters.terminalWidth);
        const initialVw = typeof window !== "undefined" ? window.innerWidth : 1280;
        const initialVh = typeof window !== "undefined" ? window.innerHeight : 800;
        const storedMaximized = Boolean(getters.terminalIsMaximized);
        const userRoles = getters.user_roles && Array.isArray(getters.user_roles) ? getters.user_roles : [];
        const initialIsAdmin = userRoles.indexOf(1) !== -1;

        return {
            mainTab: getters.terminalMainTab === "assistant" ? "assistant" : "logs",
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
            viewportW: initialVw,
            viewportH: initialVh,
            localTerminalHeight: storedHeight,
            localTerminalWidth: isFinite(storedWidth) && storedWidth > 0 ? Math.round(storedWidth) : DEFAULT_RIGHT_WIDTH,
            localFloatRect: getters.terminalFloatRect ? clampFloatRect(getters.terminalFloatRect, initialVw, initialVh) : null,
            interactionMode: "",
            isResizing: false,
            isDraggingFloat: false,
            startX: 0,
            startY: 0,
            startHeight: 0,
            startWidth: 0,
            startFloatRect: null,
            isMaximized: storedMaximized,

            assistantStatus: null,
            assistantStatusLoading: false,
            assistantStatusError: "",
            assistantSelectedModel: "",
            assistantAttachContext: true,
            assistantEnableTools: loadEnableToolsPref(),
            assistantRecentAnalytics: [],
            assistantAttachments: [],
            assistantPlotPickerOpen: false,
            assistantPlotScanning: false,
            assistantVisiblePlots: [],
            assistantPackFigures: [],
            assistantPlotPickerNote: "",
            assistantDragOver: false,
            assistantLivePhase: "",
            assistantLiveSteps: [],
            assistantExpandedTraces: {},
            assistantLastErrorCode: "",
            assistantLastFailedAttachments: [],
            assistantPageHasPlots: false,
            maxAssistantImages: MAX_ASSISTANT_IMAGES,
            assistantThreadId: generateThreadId(),
            assistantMessages: [],
            assistantDraft: "",
            assistantSending: false,
            assistantElapsedSeconds: 0,
            assistantError: "",
            assistantLastFailedPrompt: "",
            assistantCopiedId: "",
            assistantMarkdownReady: Boolean(markdownItInstance),
        };
    },
    computed: {
        storeMainTab() {
            const tab = this.$store && this.$store.getters ? this.$store.getters.terminalMainTab : "logs";
            return tab === "assistant" ? "assistant" : "logs";
        },
        storeDockPosition() {
            const pos = this.$store && this.$store.getters ? this.$store.getters.terminalDockPosition : "bottom";
            if (pos === "right" || pos === "float") {
                return pos;
            }
            return "bottom";
        },
        storeTerminalWidth() {
            const raw = this.$store && this.$store.getters ? Number(this.$store.getters.terminalWidth) : DEFAULT_RIGHT_WIDTH;
            return isFinite(raw) && raw > 0 ? Math.round(raw) : DEFAULT_RIGHT_WIDTH;
        },
        storeFloatRect() {
            return this.$store && this.$store.getters ? this.$store.getters.terminalFloatRect || null : null;
        },
        storeIsMaximized() {
            return Boolean(this.$store && this.$store.getters && this.$store.getters.terminalIsMaximized);
        },
        assistantStatusVersion() {
            const v = this.$store && this.$store.getters ? Number(this.$store.getters.assistantStatusVersion) : 0;
            return isFinite(v) ? v : 0;
        },
        userKey() {
            const getters = this.$store && this.$store.getters ? this.$store.getters : {};
            const raw =
                getters.user_id !== null && typeof getters.user_id !== "undefined" && String(getters.user_id).trim() !== ""
                    ? String(getters.user_id)
                    : getters.user_username
                        ? String(getters.user_username)
                        : "anon";
            return raw.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) || "anon";
        },
        effectiveMode() {
            if (this.isCompact) {
                return "mobile";
            }
            if (this.isMaximized) {
                return "maximized";
            }
            return this.storeDockPosition;
        },
        sidebarOffsetPx() {
            if (this.isCompact) {
                return 0;
            }
            const opened =
                this.$store && this.$store.getters && this.$store.getters.sidebar
                    ? Boolean(this.$store.getters.sidebar.opened)
                    : true;
            if (typeof document !== "undefined") {
                const el = document.querySelector(".sidebar-container");
                if (el && el.offsetWidth > 0) {
                    return el.offsetWidth;
                }
            }
            return opened ? 240 : 50;
        },
        maxRightWidth() {
            return Math.min(MAX_RIGHT_WIDTH, Math.max(MIN_RIGHT_WIDTH, Math.floor(this.viewportW - this.sidebarOffsetPx - 360)));
        },
        clampedRightWidth() {
            const val = Number(this.localTerminalWidth);
            const base = isFinite(val) && val > 0 ? Math.round(val) : DEFAULT_RIGHT_WIDTH;
            return Math.min(this.maxRightWidth, Math.max(MIN_RIGHT_WIDTH, base));
        },
        clampedBottomHeight() {
            const val = Number(this.localTerminalHeight);
            const base = isFinite(val) && val > 0 ? Math.round(val) : getDefaultTerminalHeight();
            const maxH = Math.max(MIN_TERMINAL_HEIGHT, Math.floor(this.viewportH * 0.75));
            return Math.min(maxH, Math.max(MIN_TERMINAL_HEIGHT, base));
        },
        clampedFloatRect() {
            return clampFloatRect(this.localFloatRect || this.storeFloatRect, this.viewportW, this.viewportH);
        },
        containerClasses() {
            return {
                "mode-bottom": this.effectiveMode === "bottom",
                "mode-right": this.effectiveMode === "right",
                "mode-float": this.effectiveMode === "float",
                "mode-maximized": this.effectiveMode === "maximized",
                "mode-mobile": this.effectiveMode === "mobile",
                "is-narrow-rail": this.effectiveMode === "right" && this.clampedRightWidth < 480,
                "is-interacting": Boolean(this.isResizing || this.isDraggingFloat),
            };
        },
        containerStyle() {
            if (this.effectiveMode === "bottom") {
                return {
                    height: this.clampedBottomHeight + "px",
                };
            }
            if (this.effectiveMode === "right") {
                return {
                    width: this.clampedRightWidth + "px",
                    maxWidth: this.maxRightWidth + "px",
                };
            }
            if (this.effectiveMode === "float") {
                const r = this.clampedFloatRect;
                return {
                    left: r.x + "px",
                    top: r.y + "px",
                    width: r.width + "px",
                    height: r.height + "px",
                };
            }
            return {};
        },
        assistantAgyInfo() {
            return this.assistantStatus && this.assistantStatus.agy_api && typeof this.assistantStatus.agy_api === "object"
                ? this.assistantStatus.agy_api
                : {};
        },
        assistantProvider() {
            if (this.assistantStatus && this.assistantStatus.provider) {
                return this.assistantStatus.provider;
            }
            const stored = this.$store && this.$store.getters ? this.$store.getters.llm_provider : "";
            return stored === "agy_api" ? "agy_api" : "api";
        },
        assistantEffectiveReady() {
            return Boolean(this.assistantStatus && this.assistantStatus.effective_ready);
        },
        assistantCanEnableLocalAgy() {
            const agy = this.assistantAgyInfo;
            return Boolean(
                this.assistantStatus &&
                    !this.assistantStatus.effective_ready &&
                    this.assistantProvider !== "agy_api" &&
                    agy.available &&
                    agy.allowed_for_user &&
                    agy.running
            );
        },
        assistantStatusPillClass() {
            if (this.assistantStatusLoading && !this.assistantStatus) {
                return "is-checking";
            }
            if (!this.assistantStatus) {
                return "is-amber";
            }
            if (this.assistantProvider === "agy_api") {
                return this.assistantEffectiveReady ? "is-emerald" : "is-amber";
            }
            return this.assistantEffectiveReady ? "is-sky" : "is-amber";
        },
        assistantStatusPillLabel() {
            if (this.assistantStatusLoading && !this.assistantStatus) {
                return "Checking AI…";
            }
            if (!this.assistantStatus) {
                return "Retry status";
            }
            if (this.assistantProvider === "agy_api") {
                return this.assistantEffectiveReady ? "agy-api · online" : "agy-api · offline";
            }
            return this.assistantEffectiveReady ? "External API" : "Configure AI";
        },
        assistantStatusPillTitle() {
            if (!this.assistantStatus) {
                return "Click to re-check AI Assistant status";
            }
            if (this.assistantStatus.ready_reason && !this.assistantEffectiveReady) {
                return this.assistantStatus.ready_reason + " — click to open Settings";
            }
            return "Open Account Settings to manage AI provider and credentials";
        },
        assistantModelOptions() {
            const options = [];
            const seen = Object.create(null);
            const pushOption = function (id, label) {
                if (!id || typeof id !== "string") {
                    return;
                }
                const cleanId = id.trim();
                if (!cleanId || seen[cleanId]) {
                    return;
                }
                seen[cleanId] = true;
                options.push({
                    id: cleanId,
                    label: label && typeof label === "string" && label.trim() ? label.trim() : cleanId,
                });
            };
            const savedModel =
                this.assistantStatus && this.assistantStatus.model
                    ? String(this.assistantStatus.model)
                    : this.$store && this.$store.getters && this.$store.getters.llm_model
                        ? String(this.$store.getters.llm_model)
                        : "";

            if (this.assistantProvider === "agy_api") {
                const rawModels = Array.isArray(this.assistantAgyInfo.models) ? this.assistantAgyInfo.models : [];
                for (var i = 0; i < rawModels.length; i++) {
                    var item = rawModels[i];
                    if (typeof item === "string") {
                        pushOption(item, item);
                    } else if (item && item.id) {
                        pushOption(item.id, item.label || item.id);
                    }
                }
                if (savedModel) {
                    pushOption(savedModel, savedModel);
                }
                return options;
            }

            if (savedModel) {
                pushOption(savedModel, savedModel);
            }
            if (this.assistantStatus && this.assistantStatus.default_api_model) {
                pushOption(this.assistantStatus.default_api_model, this.assistantStatus.default_api_model);
            }
            for (var j = 0; j < API_MODEL_PRESETS.length; j++) {
                pushOption(API_MODEL_PRESETS[j], API_MODEL_PRESETS[j]);
            }
            return options;
        },
        assistantModelPlaceholder() {
            const savedModel = this.assistantStatus && this.assistantStatus.model ? String(this.assistantStatus.model) : "";
            if (this.assistantProvider === "agy_api") {
                const agyDefault = savedModel || (this.assistantAgyInfo.default_model ? String(this.assistantAgyInfo.default_model) : "");
                return agyDefault ? "default (" + agyDefault + ")" : "default model";
            }
            const apiDefault =
                savedModel ||
                (this.assistantStatus && this.assistantStatus.default_api_model
                    ? String(this.assistantStatus.default_api_model)
                    : API_MODEL_PRESETS[0]);
            return "default (" + apiDefault + ")";
        },
        assistantEmptySubtitle() {
            const chosenModel = this.assistantSelectedModel || (this.assistantStatus && this.assistantStatus.model) || "";
            if (this.assistantProvider === "agy_api") {
                const agy = this.assistantAgyInfo;
                const modelName = chosenModel || agy.default_model || "";
                const prefix =
                    agy.read_only || agy.sandbox_mode === "summary"
                        ? "Read-only host sandbox via agy-api"
                        : "Connected to host agy-api";
                return modelName ? prefix + " · " + modelName : prefix;
            }
            const apiModel = chosenModel || (this.assistantStatus && this.assistantStatus.default_api_model) || API_MODEL_PRESETS[0];
            return apiModel ? "Connected to external OpenAI-compatible API · " + apiModel : "Connected to external OpenAI-compatible API";
        },
        assistantContextPayload() {
            const routePath = this.$route && this.$route.path ? String(this.$route.path).slice(0, 200) : "/";
            let viewTitle = "";
            if (this.$route && this.$route.meta && this.$route.meta.title) {
                try {
                    viewTitle = String(generateRouteTitle.call(this, this.$route.meta.title) || this.$route.meta.title);
                } catch (e) {
                    viewTitle = String(this.$route.meta.title);
                }
            } else if (this.$route && this.$route.name) {
                viewTitle = String(this.$route.name);
            } else {
                viewTitle = routePath;
            }

            const getters = this.$store && this.$store.getters ? this.$store.getters : {};
            const lowerPath = routePath.toLowerCase();
            let activeTab = "";
            if (this.$route && this.$route.query && this.$route.query.tab) {
                activeTab = String(this.$route.query.tab).slice(0, 80);
            } else if (lowerPath.indexOf("exploration") !== -1 && getters.pandoraExplorationActiveTabName) {
                activeTab = String(getters.pandoraExplorationActiveTabName).slice(0, 80);
            } else if ((lowerPath.indexOf("discovery") !== -1 || lowerPath.indexOf("editing") !== -1) && getters.pandoraEditingActiveTabName) {
                activeTab = String(getters.pandoraEditingActiveTabName).slice(0, 80);
            }

            const selectedFiles = Array.isArray(getters.selectedFiles) ? getters.selectedFiles : [];
            const fileNames = [];
            for (var i = 0; i < selectedFiles.length && fileNames.length < 5; i++) {
                var f = selectedFiles[i];
                var base = f ? extractBasename(f.basename || f.display_filename || f.filename || "") : "";
                if (base) {
                    fileNames.push(base.slice(0, 120));
                }
            }

            const datasetSummary = {};
            const totalSamples = Number(getters.pandoraAnalysisTotalSamples);
            if (isFinite(totalSamples) && totalSamples > 0) {
                datasetSummary.rows = Math.round(totalSamples);
            }
            const detailsCols =
                getters.selectedFileDetails && Array.isArray(getters.selectedFileDetails.columns)
                    ? getters.selectedFileDetails.columns.length
                    : 0;
            const analysisCols = Array.isArray(getters.pandoraAnalysisAvaliableFeatures)
                ? getters.pandoraAnalysisAvaliableFeatures.length
                : 0;
            if (detailsCols > 0) {
                datasetSummary.cols = detailsCols;
            } else if (analysisCols > 0) {
                datasetSummary.cols = analysisCols;
            }
            const outcomeText = normalizeOutcomeText(getters.pandoraAnalysisSelectedOutcome);
            if (outcomeText) {
                datasetSummary.outcome = outcomeText.slice(0, 100);
            }

            const rawQueue = getters.pandoraExplorationSelectedQueueID;
            const queueId =
                rawQueue !== null && typeof rawQueue !== "undefined" && String(rawQueue).trim() !== ""
                    ? String(rawQueue).trim().slice(0, 40)
                    : "";

            const ctx = {
                route: routePath,
                view_title: viewTitle.slice(0, 120),
            };
            if (activeTab) {
                ctx.active_tab = activeTab;
            }
            if (fileNames.length > 0) {
                ctx.selected_files = fileNames;
            }
            if (Object.keys(datasetSummary).length > 0) {
                ctx.dataset_summary = datasetSummary;
            }
            if (queueId) {
                ctx.queue_id = queueId;
            }
            return ctx;
        },
        assistantContextSummaryLines() {
            const ctx = this.assistantContextPayload;
            const lines = [
                { label: "View", value: ctx.view_title || "Dashboard" },
                { label: "Route", value: ctx.route || "/" },
            ];
            if (ctx.active_tab) {
                lines.push({ label: "Tab", value: ctx.active_tab });
            }
            lines.push({
                label: "Files",
                value: ctx.selected_files && ctx.selected_files.length > 0 ? ctx.selected_files.join(", ") : "None selected",
            });
            if (ctx.dataset_summary) {
                const parts = [];
                if (ctx.dataset_summary.rows) {
                    parts.push(ctx.dataset_summary.rows + " rows");
                }
                if (ctx.dataset_summary.cols) {
                    parts.push(ctx.dataset_summary.cols + " cols");
                }
                if (ctx.dataset_summary.outcome) {
                    parts.push("outcome: " + ctx.dataset_summary.outcome);
                }
                if (parts.length > 0) {
                    lines.push({ label: "Summary", value: parts.join(", ") });
                }
            }
            if (ctx.queue_id) {
                lines.push({ label: "Queue", value: "#" + ctx.queue_id });
            }
            return lines;
        },
        assistantContextAnyActive() {
            return Boolean(this.assistantAttachContext || this.assistantEnableTools);
        },
        assistantContextHasCaptured() {
            return Boolean(this.assistantAttachContext && this.assistantRecentAnalytics.length > 0);
        },
        assistantContextBadgeText() {
            if (!this.assistantAttachContext || this.assistantRecentAnalytics.length === 0) {
                return "";
            }
            var currentRoute = this.$route && this.$route.path ? String(this.$route.path) : "";
            var matched = null;
            for (var i = 0; i < this.assistantRecentAnalytics.length; i++) {
                var entry = this.assistantRecentAnalytics[i];
                if (entry && entry.route && currentRoute && entry.route === currentRoute) {
                    matched = entry;
                    break;
                }
            }
            if (matched && matched.label) {
                var token = String(matched.label).trim().split(/\s+/)[0] || "";
                if (token.length >= 2 && token.length <= 10) {
                    return token;
                }
            }
            return String(this.assistantRecentAnalytics.length);
        },
        assistantContextQuickCaption() {
            var ctx = this.assistantContextPayload;
            var parts = [];
            parts.push(ctx.view_title || ctx.route || "Dashboard");
            if (ctx.active_tab) {
                parts.push(ctx.active_tab);
            }
            if (ctx.queue_id) {
                parts.push("Queue #" + ctx.queue_id);
            }
            var fileCount = Array.isArray(ctx.selected_files) ? ctx.selected_files.length : 0;
            if (fileCount === 1) {
                parts.push("1 file");
            } else if (fileCount > 1) {
                parts.push(fileCount + " files");
            }
            return parts.join(" · ");
        },
        showPlotAttachSuggestion() {
            if (this.assistantAttachments.length > 0 || this.assistantSending || !this.assistantPageHasPlots) {
                return false;
            }
            try {
                return Boolean(promptMentionsVisualPlot(this.assistantDraft));
            } catch (e) {
                return false;
            }
        },
        canRetryWithoutImage() {
            return Boolean(
                this.assistantLastErrorCode === "vision_unsupported" &&
                    this.assistantLastFailedPrompt &&
                    !this.assistantSending
            );
        },
        assistantStarterPrompts() {
            const path = this.$route && this.$route.path ? String(this.$route.path).toLowerCase() : "";
            if (path.indexOf("workspace") !== -1) {
                return [
                    {
                        label: "Audit dataset QC",
                        prompt: "Audit the formatting, missing values, duplicates, and class balance QC of my latest uploaded dataset.",
                    },
                    {
                        label: "Best model overall",
                        prompt: "What is my best trained model across all queues by PredictAUC, and how does it perform across holdout metrics?",
                    },
                    {
                        label: "Compare recent queues",
                        prompt: "List and compare my recent modeling queues, including outcome, preprocessing, sample counts, and top scores.",
                    },
                    {
                        label: "Summarize my workspace",
                        prompt: "Summarize my workspace: uploaded datasets, completed or failed queues, and recommended next analysis steps.",
                    },
                ];
            }
            if (
                path.indexOf("discovery") !== -1 ||
                path.indexOf("unsupervised") !== -1 ||
                path.indexOf("editing") !== -1 ||
                path.indexOf("pca") !== -1 ||
                path.indexOf("tsne") !== -1 ||
                path.indexOf("umap") !== -1 ||
                path.indexOf("correlation") !== -1 ||
                path.indexOf("cluster") !== -1
            ) {
                return [
                    {
                        label: "Check batch effects (PVCA)",
                        prompt: "Run a batch and variance partitioning (PVCA) audit on my active dataset and check whether candidate batch columns are confounded with the outcome.",
                    },
                    {
                        label: "Interpret brushed cohort",
                        prompt: "Interpret the differential shifts (Wilcoxon, Welch t-test, and categorical chi-square/Fisher enrichment) for my active brushed cohort selection or PCA grouping.",
                    },
                    {
                        label: "Top drivers of PC1 & PC2",
                        prompt: "Which variables are the strongest positive and negative loading drivers of PC1 and PC2, and what might they reflect?",
                    },
                    {
                        label: "Recommend ML algorithms",
                        prompt: "Use the regime advisor on my active dataset to recommend installed algorithms suited to its N, P, missingness, and class balance, and flag overfitting risks.",
                    },
                    {
                        label: "Explain the visible plot",
                        prompt: "Explain the visible plot on my screen and highlight key quantitative patterns, group separation, outliers, and caveats.",
                        attachPlot: true,
                    },
                ];
            }
            if (path.indexOf("start-analysis") !== -1) {
                return [
                    {
                        label: "Recommend regime suite",
                        prompt: "Run get_regime_advice on my selected dataset and recommend the best installed SIMON algorithm suite along with any overfitting or small-N collapse warnings.",
                    },
                    {
                        label: "Check donor/batch leakage",
                        prompt: "Check my selected dataset for repeated subject/donor IDs requiring grouped splits, longitudinal timepoints for delta modeling, or batch variables needing train-only ComBat adjustment.",
                    },
                    {
                        label: "Audit dataset QC",
                        prompt: "Audit the missing values, zero-variance features, outliers, and class balance QC of my selected dataset before launching SIMON.",
                    },
                    {
                        label: "Strongest correlations",
                        prompt: "Identify collinear feature pairs in my selected dataset and advise on preprocessing or imputation choices.",
                    },
                ];
            }
            if (
                path.indexOf("supervised") !== -1 ||
                path.indexOf("exploration") !== -1 ||
                path.indexOf("analysis") !== -1 ||
                path.indexOf("modeling") !== -1 ||
                path.indexOf("predictive") !== -1 ||
                path.indexOf("roc") !== -1
            ) {
                return [
                    {
                        label: "Audit confounders",
                        prompt: "Run a confounder independence audit on my leading model in this queue — list available covariates if needed, and report adjusted OR/beta/HR, incremental gain, VIF, and proxy correlations.",
                    },
                    {
                        label: "Forecast sample size N*",
                        prompt: "Run a learning-curve sample-size forecast on the top models in this queue to estimate projected performance and minimum N* for 80% and 90% power.",
                    },
                    {
                        label: "Check overfitting gap",
                        prompt: "Check the training-versus-holdout gap and consensus important features across models in this queue to flag potential overfitting.",
                    },
                    {
                        label: "Explain queue failures",
                        prompt: "Inspect live telemetry for this queue to summarize succeeded, failed, and skipped models with actionable remediation hints.",
                    },
                    {
                        label: "Explain the visible plot",
                        prompt: "Explain the visible plot on my screen and relate what is shown to this queue's quantitative model metrics.",
                        attachPlot: true,
                    },
                ];
            }
            return [
                {
                    label: "Live queue telemetry",
                    prompt: "Check the live queue telemetry for my most recent modeling queue, including progress, ETA, active stage, and why any models failed or were skipped.",
                },
                {
                    label: "Best model across all queues",
                    prompt: "Which model performs best across all of my queues, and what are its main holdout and training metrics?",
                },
                {
                    label: "Top features of best model",
                    prompt: "Identify my top-performing model across all queues and list its most important original features with scores and ranks.",
                },
                {
                    label: "Audit latest dataset QC",
                    prompt: "Run a QC audit on my latest uploaded dataset and highlight malformed tokens, missingness, duplicates, or constant columns.",
                },
            ];
        },
        canSendAssistant() {
            return Boolean(
                !this.assistantSending &&
                    this.assistantEffectiveReady &&
                    this.assistantDraft &&
                    this.assistantDraft.trim().length > 0 &&
                    this.assistantDraft.length <= MAX_ASSISTANT_CHARS
            );
        },
        showCharCounter() {
            return this.assistantDraft.length > 12000;
        },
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
            if (newVal && this.mainTab === "assistant") {
                this.activateAssistantTab();
            }
        },
        storeMainTab(newVal) {
            if ((newVal === "logs" || newVal === "assistant") && newVal !== this.mainTab) {
                this.mainTab = newVal;
            }
        },
        storeIsMaximized(newVal) {
            const next = Boolean(newVal);
            if (next !== this.isMaximized) {
                this.isMaximized = next;
                if (!next) {
                    this.localTerminalHeight = clampTerminalHeight(this._restoredHeight || getDefaultTerminalHeight());
                }
            }
        },
        storeTerminalWidth(newVal) {
            if (!this.isResizing || this.interactionMode !== "right") {
                this.localTerminalWidth = newVal;
            }
        },
        storeFloatRect(newVal) {
            if (!this.isResizing && !this.isDraggingFloat) {
                this.localFloatRect = newVal ? clampFloatRect(newVal, this.viewportW, this.viewportH) : null;
            }
        },
        effectiveMode(newVal, oldVal) {
            if (newVal !== oldVal) {
                this.emitWindowResizeDeferred();
                if (this.mainTab === "logs" && this.scrollEnabled) {
                    this.scrollActiveToBottom();
                } else if (this.mainTab === "assistant") {
                    this.scrollAssistantToBottom();
                }
            }
        },
        assistantEnableTools(newVal) {
            saveEnableToolsPref(Boolean(newVal));
        },
        "$route.fullPath"() {
            if (this.isTerminalOpen && this.mainTab === "assistant") {
                this.schedulePlotHintRefresh();
            }
        },
        assistantStatusVersion(newVal, oldVal) {
            if (newVal !== oldVal && !this._destroyed) {
                this.loadAssistantStatus(true);
            }
        },
        userKey(newVal, oldVal) {
            if (newVal !== oldVal) {
                this._pendingAutoSend = false;
                this.cancelAssistantRequest(false);
                this.assistantError = "";
                this.assistantLastErrorCode = "";
                this.assistantLastFailedPrompt = "";
                this.assistantLastFailedAttachments = [];
                this.assistantAttachments = [];
                this.assistantExpandedTraces = {};
                this.assistantPlotPickerOpen = false;
                this.assistantVisiblePlots = [];
                this.assistantPackFigures = [];
                this.assistantPlotPickerNote = "";
                this.assistantDraft = "";
                this.syncRecentAnalytics();
                this.hydrateAssistantSession();
                if (this.isTerminalOpen && this.mainTab === "assistant") {
                    this.loadAssistantStatus(true);
                }
            }
        },
        mainTab(newVal) {
            if (this.$store && newVal !== this.storeMainTab) {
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
            if (newVal === "assistant" && this.isTerminalOpen) {
                this.activateAssistantTab();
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
        this._assistantCancelSource = null;
        this._assistantCancelFn = null;
        this._assistantReqSeq = 0;
        this._activeAssistantPrompt = "";
        this._activeAssistantImages = [];
        this._assistantStatusCancelSource = null;
        this._assistantStatusLoaded = false;
        this._unsubAssistantContext = null;
        this._unsubAskAssistant = null;
        this._plotHintTimer = null;
        this._plotScanSeq = 0;
        this._pendingAutoSend = false;
        this._elapsedTimer = null;
        this._copiedTimer = null;
        this._resizeRafId = null;
        this._resizeEmitRaf = null;
        this._resizeEmitTimer = null;
        this._pendingPointerX = null;
        this._pendingPointerY = null;
        const getters = this.$store && this.$store.getters ? this.$store.getters : {};
        this._restoredHeight = clampTerminalHeight(getters.terminalHeight);
        this._destroyed = false;
        this.hydrateAssistantSession();
    },
    mounted() {
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this.handleWindowResize);
        }
        this._logPoller = createVisibilityPoller({
            fn: () => this.fetchLogs(),
            interval: POLL_INTERVAL_MS,
            shouldRun: () => Boolean(this.isTerminalOpen && this.mainTab === "logs" && !this._destroyed),
            immediate: Boolean(this.isTerminalOpen && this.mainTab === "logs"),
        });
        if (this.isTerminalOpen && this.mainTab === "assistant") {
            this.activateAssistantTab();
        }
        var self = this;
        this.syncRecentAnalytics();
        this._unsubAssistantContext = subscribeAssistantContext(function () {
            if (self._destroyed) {
                return;
            }
            self.syncRecentAnalytics();
            if (self.isTerminalOpen && self.mainTab === "assistant") {
                self.schedulePlotHintRefresh();
            }
        });
        this._unsubAskAssistant = subscribeAskAssistant(function (payload) {
            if (self._destroyed || !payload) {
                return;
            }
            var consumed = consumePendingAskAssistant();
            self.applyAskAssistantPayload(consumed || payload);
        });
        var pendingAsk = consumePendingAskAssistant();
        if (pendingAsk) {
            this.applyAskAssistantPayload(pendingAsk);
        }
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
        getPointerX(event) {
            if (event.touches && event.touches.length > 0) {
                return event.touches[0].clientX;
            }
            if (event.changedTouches && event.changedTouches.length > 0) {
                return event.changedTouches[0].clientX;
            }
            return event.clientX;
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
        handleWindowResize() {
            if (typeof window === "undefined" || this._destroyed) {
                return;
            }
            const nextW = window.innerWidth;
            const nextH = window.innerHeight;
            if (nextW === this.viewportW && nextH === this.viewportH) {
                return;
            }
            this.viewportW = nextW;
            this.viewportH = nextH;
            this.localTerminalHeight = clampTerminalHeight(this.localTerminalHeight);
            this.localTerminalWidth = this.clampedRightWidth;
            if (this.localFloatRect) {
                this.localFloatRect = clampFloatRect(this.localFloatRect, nextW, nextH);
            }
        },
        cancelEmitWindowResize() {
            if (this._resizeEmitRaf !== null) {
                if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(this._resizeEmitRaf);
                }
                this._resizeEmitRaf = null;
            }
            if (this._resizeEmitTimer !== null) {
                clearTimeout(this._resizeEmitTimer);
                this._resizeEmitTimer = null;
            }
        },
        emitWindowResizeDeferred() {
            var self = this;
            this.cancelEmitWindowResize();
            this.$nextTick(function () {
                if (self._destroyed || typeof window === "undefined") {
                    return;
                }
                var fire = function () {
                    self._resizeEmitRaf = null;
                    self._resizeEmitTimer = null;
                    if (!self._destroyed) {
                        dispatchSyntheticWindowResize();
                    }
                };
                if (typeof window.requestAnimationFrame === "function") {
                    self._resizeEmitRaf = window.requestAnimationFrame(fire);
                } else {
                    self._resizeEmitTimer = setTimeout(fire, 16);
                }
            });
        },
        selectDockPosition(position) {
            if (position !== "bottom" && position !== "right" && position !== "float") {
                return;
            }
            if (this.isMaximized) {
                this.isMaximized = false;
                this.localTerminalHeight = clampTerminalHeight(this._restoredHeight || getDefaultTerminalHeight());
                if (this.$store) {
                    this.$store.dispatch("setTerminalMaximized", false);
                }
            }
            if (position === "float") {
                this.localFloatRect = clampFloatRect(this.localFloatRect || this.storeFloatRect, this.viewportW, this.viewportH);
            }
            if (this.$store) {
                this.$store.commit("SET_TERMINAL_DOCK_POSITION", {
                    position: position,
                    markCustomized: true,
                });
            }
            this.emitWindowResizeDeferred();
        },
        maximizeTerminal() {
            if (!this.isMaximized) {
                this._restoredHeight = clampTerminalHeight(this.localTerminalHeight);
            }
            this.isMaximized = true;
            if (this.$store) {
                this.$store.dispatch("setTerminalHeight", this._restoredHeight);
                this.$store.dispatch("setTerminalMaximized", true);
            }
            this.emitWindowResizeDeferred();
            if (this.scrollEnabled && this.mainTab === "logs") {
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
            this.emitWindowResizeDeferred();
            if (this.scrollEnabled && this.mainTab === "logs") {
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
                    paramsSerializer: {
                        serialize: function (params) {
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
            this._pendingPointerX = null;
            this._pendingPointerY = null;
        },
        bindPointerInteractionListeners() {
            document.addEventListener("mousemove", this.resizing);
            document.addEventListener("mouseup", this.stopResizing);
            document.addEventListener("touchmove", this.resizing, { passive: false });
            document.addEventListener("touchend", this.stopResizing);
            document.addEventListener("touchcancel", this.stopResizing);
        },
        startResize(mode, event) {
            if (event && event.type === "mousedown") {
                if (event.button !== 0) {
                    return;
                }
                event.preventDefault();
            }
            this.interactionMode = mode;
            this.isResizing = true;
            this.isDraggingFloat = false;
            this.startX = this.getPointerX(event);
            this.startY = this.getPointerY(event);
            this.startHeight = this.clampedBottomHeight;
            this.startWidth = this.clampedRightWidth;
            if (mode === "float-resize") {
                this.startFloatRect = Object.assign({}, this.clampedFloatRect);
            } else {
                this.startFloatRect = null;
            }
            this.bindPointerInteractionListeners();
        },
        startFloatDrag(event) {
            if (this.effectiveMode !== "float") {
                return;
            }
            if (event && event.type === "mousedown" && event.button !== 0) {
                return;
            }
            if (isInteractiveHeaderTarget(event ? event.target : null, event ? event.currentTarget : null)) {
                return;
            }
            if (event && event.type === "mousedown") {
                event.preventDefault();
            }
            this.interactionMode = "float-drag";
            this.isResizing = false;
            this.isDraggingFloat = true;
            this.startX = this.getPointerX(event);
            this.startY = this.getPointerY(event);
            this.startFloatRect = Object.assign({}, this.clampedFloatRect);
            this.bindPointerInteractionListeners();
        },
        applyPendingPointerInteraction() {
            if ((!this.isResizing && !this.isDraggingFloat) || this._pendingPointerY === null || this._pendingPointerX === null) {
                return;
            }
            const dx = this._pendingPointerX - this.startX;
            const dy = this._pendingPointerY - this.startY;
            if (this.interactionMode === "bottom") {
                const nextHeight = clampTerminalHeight(this.startHeight - dy);
                this.localTerminalHeight = nextHeight;
                this._restoredHeight = nextHeight;
                this.isMaximized = false;
            } else if (this.interactionMode === "right") {
                const rawWidth = this.startWidth - dx;
                this.localTerminalWidth = Math.min(this.maxRightWidth, Math.max(MIN_RIGHT_WIDTH, Math.round(rawWidth)));
            } else if (this.interactionMode === "float-drag" && this.startFloatRect) {
                this.localFloatRect = clampFloatRect(
                    {
                        x: this.startFloatRect.x + dx,
                        y: this.startFloatRect.y + dy,
                        width: this.startFloatRect.width,
                        height: this.startFloatRect.height,
                    },
                    this.viewportW,
                    this.viewportH
                );
            } else if (this.interactionMode === "float-resize" && this.startFloatRect) {
                const minW = Math.min(MIN_RIGHT_WIDTH, Math.max(280, this.viewportW - FLOAT_VIEWPORT_MARGIN * 2));
                const minH = Math.min(280, Math.max(220, this.viewportH - FLOAT_VIEWPORT_MARGIN * 2));
                const maxW = Math.max(minW, this.viewportW - this.startFloatRect.x - FLOAT_VIEWPORT_MARGIN);
                const maxH = Math.max(minH, this.viewportH - this.startFloatRect.y - FLOAT_VIEWPORT_MARGIN);
                const nextW = Math.round(Math.min(maxW, Math.max(minW, this.startFloatRect.width + dx)));
                const nextH = Math.round(Math.min(maxH, Math.max(minH, this.startFloatRect.height + dy)));
                this.localFloatRect = {
                    x: this.startFloatRect.x,
                    y: this.startFloatRect.y,
                    width: nextW,
                    height: nextH,
                };
            }
        },
        resizing(event) {
            if (!this.isResizing && !this.isDraggingFloat) {
                return;
            }
            if (event.type === "touchmove") {
                event.preventDefault();
            }
            this._pendingPointerX = this.getPointerX(event);
            this._pendingPointerY = this.getPointerY(event);
            if (this._resizeRafId !== null) {
                return;
            }
            const self = this;
            const runFrame = function () {
                self._resizeRafId = null;
                self.applyPendingPointerInteraction();
            };
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                this._resizeRafId = window.requestAnimationFrame(runFrame);
            } else {
                this._resizeRafId = setTimeout(runFrame, 16);
            }
        },
        stopResizing() {
            const finishedMode = this.interactionMode;
            const wasActive = Boolean(this.isResizing || this.isDraggingFloat);
            if (wasActive && this._resizeRafId !== null) {
                this.applyPendingPointerInteraction();
            }
            this.interactionMode = "";
            this.isResizing = false;
            this.isDraggingFloat = false;
            this.startFloatRect = null;
            this.cancelPendingResizeRaf();
            document.removeEventListener("mousemove", this.resizing);
            document.removeEventListener("mouseup", this.stopResizing);
            document.removeEventListener("touchmove", this.resizing);
            document.removeEventListener("touchend", this.stopResizing);
            document.removeEventListener("touchcancel", this.stopResizing);

            if (wasActive && !this._destroyed) {
                if (this.$store) {
                    if (finishedMode === "bottom") {
                        this.$store.dispatch("setTerminalHeight", this.clampedBottomHeight);
                        this.$store.dispatch("setTerminalMaximized", false);
                    } else if (finishedMode === "right") {
                        this.$store.commit("SET_TERMINAL_WIDTH", this.clampedRightWidth);
                    } else if ((finishedMode === "float-drag" || finishedMode === "float-resize") && this.localFloatRect) {
                        this.$store.commit("SET_TERMINAL_FLOAT_RECT", Object.assign({}, this.localFloatRect));
                    }
                }
                if (finishedMode === "bottom" || finishedMode === "right" || finishedMode === "float-resize") {
                    this.emitWindowResizeDeferred();
                }
                if (this.mainTab === "logs" && this.scrollEnabled) {
                    this.scrollActiveToBottom();
                }
            }
        },
        /* Interactive AI Assistant */
        getAssistantStorageKey() {
            return CHAT_STORAGE_PREFIX + this.userKey;
        },
        hydrateAssistantSession() {
            let loadedThreadId = generateThreadId();
            let loadedMessages = [];
            if (typeof window !== "undefined" && window.sessionStorage) {
                try {
                    const raw = window.sessionStorage.getItem(this.getAssistantStorageKey());
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && isValidThreadId(parsed.threadId)) {
                            loadedThreadId = parsed.threadId;
                        }
                        if (parsed && Array.isArray(parsed.messages)) {
                            const sliceStart = Math.max(0, parsed.messages.length - MAX_ASSISTANT_MESSAGES);
                            for (var i = sliceStart; i < parsed.messages.length; i++) {
                                var m = parsed.messages[i];
                                if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") {
                                    continue;
                                }
                                loadedMessages.push({
                                    id: m.id ? String(m.id) : "m-" + i + "-" + (m.createdAt || Date.now()),
                                    role: m.role,
                                    content: m.content,
                                    model: m.model ? String(m.model) : "",
                                    provider: m.provider ? String(m.provider) : "",
                                    session_cache: m.session_cache ? String(m.session_cache) : "",
                                    latency_ms: typeof m.latency_ms === "number" ? m.latency_ms : null,
                                    tool_trace: m.role === "assistant" ? sanitizeToolTrace(m.tool_trace) : [],
                                    attachmentsMeta: m.role === "user" ? sanitizeAttachmentsMeta(m.attachmentsMeta) : [],
                                    createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
                                });
                            }
                        }
                    }
                } catch (e) {
                    loadedThreadId = generateThreadId();
                    loadedMessages = [];
                }
            }
            this.assistantThreadId = loadedThreadId;
            this.assistantMessages = loadedMessages;
        },
        persistAssistantSession() {
            if (typeof window === "undefined" || !window.sessionStorage) {
                return;
            }
            try {
                const rawList = this.assistantMessages.slice(-MAX_ASSISTANT_MESSAGES);
                const serializable = [];
                for (var i = 0; i < rawList.length; i++) {
                    var m = rawList[i];
                    if (!m || (m.role !== "user" && m.role !== "assistant")) {
                        continue;
                    }
                    // Strictly omit raw base64/thumbnail image previews from sessionStorage
                    var entry = {
                        id: m.id,
                        role: m.role,
                        content: m.content,
                        model: m.model || "",
                        provider: m.provider || "",
                        session_cache: m.session_cache || "",
                        latency_ms: typeof m.latency_ms === "number" ? m.latency_ms : null,
                        createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
                    };
                    if (m.role === "assistant" && Array.isArray(m.tool_trace) && m.tool_trace.length > 0) {
                        entry.tool_trace = sanitizeToolTrace(m.tool_trace);
                    }
                    if (m.role === "user" && Array.isArray(m.attachmentsMeta) && m.attachmentsMeta.length > 0) {
                        entry.attachmentsMeta = sanitizeAttachmentsMeta(m.attachmentsMeta);
                    }
                    serializable.push(entry);
                }
                window.sessionStorage.setItem(
                    this.getAssistantStorageKey(),
                    JSON.stringify({
                        threadId: this.assistantThreadId,
                        messages: serializable,
                    })
                );
            } catch (e) {
                // Ignore sessionStorage quota / privacy mode failures
            }
        },
        syncRecentAnalytics() {
            try {
                var list = getRecentAnalyticsSummary();
                this.assistantRecentAnalytics = Array.isArray(list) ? list : [];
            } catch (e) {
                this.assistantRecentAnalytics = [];
            }
        },
        isCurrentRouteAnalytics(entry) {
            if (!entry || !entry.route || !this.$route || !this.$route.path) {
                return false;
            }
            return String(entry.route) === String(this.$route.path);
        },
        refreshPlotHintPresence() {
            if (this._destroyed || !this.isTerminalOpen || this.mainTab !== "assistant") {
                return;
            }
            try {
                this.assistantPageHasPlots = Boolean(hasVisiblePlots());
            } catch (e) {
                this.assistantPageHasPlots = false;
            }
        },
        schedulePlotHintRefresh() {
            if (this._plotHintTimer) {
                clearTimeout(this._plotHintTimer);
                this._plotHintTimer = null;
            }
            var self = this;
            this._plotHintTimer = setTimeout(function () {
                self._plotHintTimer = null;
                self.refreshPlotHintPresence();
            }, 250);
        },
        toggleTraceExpanded(msgId) {
            if (!msgId) {
                return;
            }
            this.$set(this.assistantExpandedTraces, msgId, !this.assistantExpandedTraces[msgId]);
        },
        formatTraceDuration(trace) {
            if (!Array.isArray(trace) || trace.length === 0) {
                return "";
            }
            var totalMs = 0;
            var hasDur = false;
            for (var i = 0; i < trace.length; i++) {
                var d = trace[i] && typeof trace[i].duration_ms === "number" ? trace[i].duration_ms : NaN;
                if (isFinite(d) && d >= 0) {
                    totalMs += d;
                    hasDur = true;
                }
            }
            if (!hasDur) {
                return "";
            }
            return formatAssistantLatency(totalMs);
        },
        formatTraceToggleLabel(trace) {
            var count = Array.isArray(trace) ? trace.length : 0;
            var base = "Used " + count + (count === 1 ? " tool" : " tools");
            var dur = this.formatTraceDuration(trace);
            return dur ? base + " · " + dur : base;
        },
        formatToolCallSignature(step) {
            if (!step || !step.tool) {
                return "";
            }
            var argsStr = formatCompactToolArgs(step.args);
            return step.tool + "(" + argsStr + ")";
        },
        handleMarkdownClick(event) {
            if (!event || !event.target || !this.$router) {
                return;
            }
            var boundary = event.currentTarget || null;
            var node = event.target;
            while (node && node !== boundary && node.nodeType === 1) {
                if (String(node.tagName || "").toUpperCase() === "A") {
                    break;
                }
                node = node.parentNode;
            }
            if (!node || node === boundary || String(node.tagName || "").toUpperCase() !== "A") {
                return;
            }
            var rawHref = node.getAttribute ? node.getAttribute("href") : "";
            if (!rawHref || typeof rawHref !== "string") {
                return;
            }
            var trimmed = rawHref.trim();
            if (trimmed.indexOf("#/") !== 0) {
                return;
            }
            event.preventDefault();
            var targetPath = trimmed.slice(1);
            if (
                targetPath.indexOf("//") === 0 ||
                targetPath.indexOf("/\\") === 0 ||
                /[\u0000-\u001f\u007f]/.test(targetPath) ||
                !SAFE_INTERNAL_ROUTE_RE.test(targetPath)
            ) {
                return;
            }
            var pushResult = this.$router.push(targetPath);
            if (pushResult && typeof pushResult.catch === "function") {
                pushResult.catch(function () {});
            }
        },
        isAttachmentSelected(id) {
            if (!id) {
                return false;
            }
            for (var i = 0; i < this.assistantAttachments.length; i++) {
                if (this.assistantAttachments[i] && this.assistantAttachments[i].id === id) {
                    return true;
                }
            }
            return false;
        },
        addAssistantAttachment(rawImg, prepend) {
            var norm = normalizeAttachmentItem(rawImg, "Attached plot");
            if (!norm) {
                return false;
            }
            for (var i = 0; i < this.assistantAttachments.length; i++) {
                var existing = this.assistantAttachments[i];
                if (existing.id === norm.id || existing.dataUrl === norm.dataUrl) {
                    return true;
                }
            }
            if (prepend) {
                this.assistantAttachments = [norm].concat(this.assistantAttachments).slice(0, MAX_ASSISTANT_IMAGES);
                this.assistantPlotPickerNote = "";
                return true;
            }
            if (this.assistantAttachments.length >= MAX_ASSISTANT_IMAGES) {
                this.assistantPlotPickerNote = "Up to " + MAX_ASSISTANT_IMAGES + " images can be attached per message.";
                return false;
            }
            this.assistantAttachments = this.assistantAttachments.concat([norm]);
            this.assistantPlotPickerNote = "";
            return true;
        },
        removeAssistantAttachment(id) {
            this.assistantAttachments = this.assistantAttachments.filter(function (item) {
                return item && item.id !== id;
            });
            this.assistantPlotPickerNote = "";
        },
        capturePrimaryVisiblePlot() {
            return Promise.resolve()
                .then(function () {
                    return captureVisiblePlots(1280);
                })
                .then(
                    function (plots) {
                        if (!Array.isArray(plots) || plots.length === 0) {
                            return null;
                        }
                        return normalizeAttachmentItem(plots[0], "Visible plot");
                    },
                    function () {
                        return null;
                    }
                );
        },
        attachPrimaryVisiblePlot() {
            var self = this;
            this.capturePrimaryVisiblePlot().then(function (img) {
                if (self._destroyed) {
                    return;
                }
                if (img) {
                    self.addAssistantAttachment(img, false);
                    self.$nextTick(function () {
                        var input = self.$refs.assistantInput;
                        if (input && typeof input.focus === "function") {
                            input.focus();
                        }
                    });
                } else {
                    self.assistantPageHasPlots = false;
                    if (self.$message) {
                        self.$message.info("No rendered chart detected on the current view.");
                    }
                }
            });
        },
        scanAttachablePlots() {
            var self = this;
            var scanSeq = (this._plotScanSeq || 0) + 1;
            this._plotScanSeq = scanSeq;
            this.assistantPlotScanning = true;
            this.assistantPlotPickerNote = "";

            var visibleTask = Promise.resolve()
                .then(function () {
                    return captureVisiblePlots(1280);
                })
                .then(
                    function (plots) {
                        return Array.isArray(plots) ? plots : [];
                    },
                    function () {
                        return [];
                    }
                );

            var packTask = Promise.resolve()
                .then(function () {
                    return import(/* webpackChunkName: "figure-pack-store" */ "@/utils/figurePack");
                })
                .then(function (mod) {
                    if (!mod || typeof mod.getFigures !== "function") {
                        return [];
                    }
                    if (typeof mod.initFigurePack === "function") {
                        return mod.initFigurePack().then(
                            function () {
                                return mod.getFigures();
                            },
                            function () {
                                return mod.getFigures();
                            }
                        );
                    }
                    return mod.getFigures();
                })
                .then(
                    function (figs) {
                        return Array.isArray(figs) ? figs : [];
                    },
                    function () {
                        return [];
                    }
                );

            Promise.all([visibleTask, packTask]).then(function (results) {
                if (self._destroyed || scanSeq !== self._plotScanSeq) {
                    return;
                }
                var rawPlots = results[0];
                var normalizedPlots = [];
                for (var i = 0; i < rawPlots.length; i++) {
                    var norm = normalizeAttachmentItem(rawPlots[i], "Plot " + (i + 1));
                    if (norm) {
                        normalizedPlots.push(norm);
                    }
                }
                var rawPack = results[1];
                var packItems = [];
                for (var j = 0; j < rawPack.length && packItems.length < 8; j++) {
                    var fig = rawPack[j];
                    if (!fig || !fig.id) {
                        continue;
                    }
                    var pLabel = fig.panelLabel ? String(fig.panelLabel).trim() : "";
                    var fTitle = fig.title ? String(fig.title).trim() : "";
                    var label = pLabel && fTitle ? pLabel + ": " + fTitle : fTitle || pLabel || "Pinned figure";
                    packItems.push({
                        id: String(fig.id),
                        label: label,
                        thumbSrc: buildPackThumbSrc(fig),
                        rawFig: fig,
                    });
                }
                self.assistantVisiblePlots = normalizedPlots;
                self.assistantPackFigures = packItems;
                self.assistantPageHasPlots = normalizedPlots.length > 0;
                self.assistantPlotScanning = false;
            });
        },
        toggleVisiblePlotAttachment(plot) {
            if (!plot || !plot.id) {
                return;
            }
            if (this.isAttachmentSelected(plot.id)) {
                this.removeAssistantAttachment(plot.id);
                return;
            }
            this.addAssistantAttachment(plot, false);
        },
        attachPackFigure(packItem) {
            if (!packItem || !packItem.rawFig) {
                return;
            }
            var attachId = "pack:" + packItem.id;
            if (this.isAttachmentSelected(attachId)) {
                this.removeAssistantAttachment(attachId);
                return;
            }
            if (this.assistantAttachments.length >= MAX_ASSISTANT_IMAGES) {
                this.assistantPlotPickerNote = "Up to " + MAX_ASSISTANT_IMAGES + " images can be attached per message.";
                return;
            }
            var self = this;
            var fig = packItem.rawFig;
            var src = resolvePackFigureSource(fig);
            if (!src) {
                this.assistantPlotPickerNote = "Pinned figure has no rasterizable image payload.";
                return;
            }
            rasterizeFigureToPng(src, 1280, packItem.label)
                .then(function (img) {
                    if (!img && fig.svgText && src !== fig.svgText) {
                        return rasterizeFigureToPng(fig.svgText, 1280, packItem.label);
                    }
                    return img;
                })
                .then(
                    function (img) {
                        if (self._destroyed) {
                            return;
                        }
                        if (!img) {
                            self.assistantPlotPickerNote = "Could not prepare pinned figure image.";
                            return;
                        }
                        var tagged = Object.assign({}, img, {
                            id: attachId,
                            label: packItem.label,
                        });
                        self.addAssistantAttachment(tagged, false);
                    },
                    function () {
                        if (!self._destroyed) {
                            self.assistantPlotPickerNote = "Could not prepare pinned figure image.";
                        }
                    }
                );
        },
        attachImageFiles(files) {
            if (!files || !files.length) {
                return;
            }
            var remaining = MAX_ASSISTANT_IMAGES - this.assistantAttachments.length;
            if (remaining <= 0) {
                if (this.$message) {
                    this.$message.warning("You can attach up to " + MAX_ASSISTANT_IMAGES + " images per message.");
                }
                return;
            }
            if (files.length > remaining && this.$message) {
                this.$message.warning("Only the first " + remaining + (remaining === 1 ? " image was" : " images were") + " attached (max " + MAX_ASSISTANT_IMAGES + ").");
            }
            var self = this;
            var slice = files.slice(0, remaining);
            var chain = Promise.resolve();
            for (var i = 0; i < slice.length; i++) {
                (function (file) {
                    chain = chain.then(function () {
                        return normalizePastedImageFile(file, 1280).then(
                            function (img) {
                                if (!self._destroyed && img) {
                                    self.addAssistantAttachment(img, false);
                                }
                            },
                            function () {
                                // Skip invalid/unreadable clipboard image silently
                            }
                        );
                    });
                })(slice[i]);
            }
        },
        handleComposerInput() {
            this._pendingAutoSend = false;
            this.autoResizeComposer();
        },
        handleComposerPaste(event) {
            if (!event || !event.clipboardData || !event.clipboardData.items || this.assistantSending) {
                return;
            }
            var items = event.clipboardData.items;
            var imageFiles = [];
            var hasPlainText = false;
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (!item) {
                    continue;
                }
                if (item.kind === "string" && item.type === "text/plain") {
                    hasPlainText = true;
                } else if (item.kind === "file" && ALLOWED_IMAGE_MIMES[String(item.type || "").toLowerCase()]) {
                    var file = typeof item.getAsFile === "function" ? item.getAsFile() : null;
                    if (file) {
                        imageFiles.push(file);
                    }
                }
            }
            if (imageFiles.length > 0) {
                if (!hasPlainText) {
                    event.preventDefault();
                }
                this.attachImageFiles(imageFiles);
            }
        },
        onComposerDragOver(event) {
            if (this.assistantSending) {
                return;
            }
            if (dataTransferHasFiles(event ? event.dataTransfer : null)) {
                this.assistantDragOver = true;
            }
        },
        onComposerDragLeave(event) {
            if (!event || !event.currentTarget || !event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) {
                this.assistantDragOver = false;
            }
        },
        onComposerDrop(event) {
            this.assistantDragOver = false;
            if (this.assistantSending || !event || !event.dataTransfer || !event.dataTransfer.files) {
                return;
            }
            var dropped = event.dataTransfer.files;
            var imageFiles = [];
            for (var i = 0; i < dropped.length; i++) {
                var f = dropped[i];
                if (f && ALLOWED_IMAGE_MIMES[String(f.type || "").toLowerCase()]) {
                    imageFiles.push(f);
                }
            }
            if (imageFiles.length > 0) {
                this.attachImageFiles(imageFiles);
            }
        },
        applyAskAssistantPayload(payload) {
            if (!payload || typeof payload !== "object" || this._destroyed) {
                return;
            }
            this.mainTab = "assistant";
            this.ensureAssistantMarkdown();
            var incoming = Array.isArray(payload.images) ? payload.images : [];
            if (incoming.length > 0) {
                for (var i = incoming.length - 1; i >= 0; i--) {
                    this.addAssistantAttachment(incoming[i], true);
                }
            }
            if (typeof payload.prompt === "string") {
                this.assistantDraft = payload.prompt;
            }
            this.assistantError = "";
            this.assistantLastErrorCode = "";
            this.assistantPlotPickerOpen = false;
            this.activateAssistantTab();
            if (payload.autoSend === true && this.assistantDraft && this.assistantDraft.trim()) {
                if (this.assistantEffectiveReady && !this.assistantSending) {
                    this._pendingAutoSend = false;
                    this.$nextTick(() => {
                        if (!this._destroyed && this.canSendAssistant) {
                            this.sendAssistantMessage();
                        }
                    });
                    return;
                }
                if (!this._assistantStatusLoaded || this.assistantStatusLoading) {
                    this._pendingAutoSend = true;
                    return;
                }
            }
            this._pendingAutoSend = false;
            this.$nextTick(() => {
                if (this._destroyed) {
                    return;
                }
                this.autoResizeComposer();
                var input = this.$refs.assistantInput;
                if (input && typeof input.focus === "function") {
                    input.focus();
                }
            });
        },
        ensureAssistantMarkdown() {
            if (markdownItInstance) {
                this.assistantMarkdownReady = true;
                return;
            }
            loadMarkdownRenderer()
                .then(() => {
                    if (!this._destroyed) {
                        this.assistantMarkdownReady = true;
                    }
                })
                .catch(() => {
                    // Fallback escaped HTML rendering remains active
                });
        },
        activateAssistantTab() {
            this.ensureAssistantMarkdown();
            this.syncRecentAnalytics();
            this.refreshPlotHintPresence();
            if (!this._assistantStatusLoaded && !this.assistantStatusLoading) {
                this.loadAssistantStatus(false);
            }
            this.scrollAssistantToBottom();
            this.$nextTick(() => {
                this.autoResizeComposer();
            });
        },
        cancelAssistantStatusRequest() {
            if (this._assistantStatusCancelSource) {
                this._assistantStatusCancelSource.cancel("Assistant status fetch cancelled");
                this._assistantStatusCancelSource = null;
            }
        },
        loadAssistantStatus(forceRefresh) {
            this.cancelAssistantStatusRequest();
            const source = axios.CancelToken.source();
            this._assistantStatusCancelSource = source;
            this.assistantStatusLoading = true;
            this.assistantStatusError = "";
            const prevProvider = this.assistantStatus ? this.assistantStatus.provider : null;
            const params = forceRefresh ? { refresh: 1 } : {};

            return fetchAssistantStatus(params, {
                silentError: true,
                cancelToken: source.token,
            })
                .then((response) => {
                    if (this._assistantStatusCancelSource === source) {
                        this._assistantStatusCancelSource = null;
                    }
                    if (this._destroyed) {
                        return;
                    }
                    this.assistantStatusLoading = false;
                    if (response && response.data && response.data.success && response.data.message) {
                        const nextStatus = response.data.message;
                        this.assistantStatus = nextStatus;
                        this._assistantStatusLoaded = true;
                        if (prevProvider && nextStatus.provider && prevProvider !== nextStatus.provider) {
                            this.assistantSelectedModel = "";
                        }
                        if (this._pendingAutoSend && nextStatus.effective_ready && this.canSendAssistant) {
                            this._pendingAutoSend = false;
                            this.$nextTick(() => {
                                if (!this._destroyed && this.canSendAssistant) {
                                    this.sendAssistantMessage();
                                }
                            });
                        } else if (this._pendingAutoSend) {
                            this._pendingAutoSend = false;
                        }
                    } else {
                        const msg =
                            response && response.data && typeof response.data.message === "string"
                                ? response.data.message
                                : "Could not load AI Assistant configuration.";
                        this.assistantStatusError = msg;
                    }
                })
                .catch((error) => {
                    if (this._assistantStatusCancelSource === source) {
                        this._assistantStatusCancelSource = null;
                    }
                    if (axios.isCancel(error) || this._destroyed) {
                        return;
                    }
                    this.assistantStatusLoading = false;
                    let msg = "Unable to check AI backend status. Please try again.";
                    if (error && error.response && error.response.data && typeof error.response.data.message === "string") {
                        msg = error.response.data.message;
                    }
                    this.assistantStatusError = msg;
                });
        },
        openAssistantSettings() {
            if (!this.$router) {
                return;
            }
            const pushResult = this.$router.push({
                path: "/settings/index",
                query: { startIndex: "0" },
            });
            if (pushResult && typeof pushResult.catch === "function") {
                pushResult.catch(function () {});
            }
        },
        handleStatusPillClick() {
            if (!this.assistantStatus && !this.assistantStatusLoading) {
                this.loadAssistantStatus(true);
                return;
            }
            this.openAssistantSettings();
        },
        renderAssistantMessage(rawText) {
            const isReady = this.assistantMarkdownReady;
            if (isReady && markdownItInstance) {
                return sanitizeHtml(markdownItInstance.render(String(rawText || "")));
            }
            return sanitizeHtml(escapeHtmlFallback(rawText));
        },
        formatAssistantMeta(msg) {
            const parts = [];
            if (msg.model) {
                parts.push(msg.model);
            } else if (msg.provider === "agy_api") {
                parts.push("agy-api");
            }
            if (msg.session_cache) {
                parts.push("cache " + String(msg.session_cache).toUpperCase());
            }
            const latencyText = formatAssistantLatency(msg.latency_ms);
            if (latencyText) {
                parts.push(latencyText);
            }
            return parts.join(" · ");
        },
        copyAssistantMessage(msg) {
            if (!msg || typeof msg.content !== "string") {
                return;
            }
            const text = msg.content;
            const markCopied = () => {
                if (this._destroyed) {
                    return;
                }
                this.assistantCopiedId = msg.id;
                if (this._copiedTimer) {
                    clearTimeout(this._copiedTimer);
                }
                this._copiedTimer = setTimeout(() => {
                    this._copiedTimer = null;
                    if (!this._destroyed && this.assistantCopiedId === msg.id) {
                        this.assistantCopiedId = "";
                    }
                }, 1800);
            };
            const fallbackCopy = () => {
                try {
                    const ta = document.createElement("textarea");
                    ta.value = text;
                    ta.setAttribute("readonly", "");
                    ta.style.position = "fixed";
                    ta.style.opacity = "0";
                    ta.style.left = "-9999px";
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand("copy");
                    document.body.removeChild(ta);
                    markCopied();
                } catch (e) {
                    this.$message.error("Unable to copy message");
                }
            };
            if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
            } else {
                fallbackCopy();
            }
        },
        exportAssistantMarkdown() {
            if (!this.assistantMessages.length || typeof window === "undefined" || typeof Blob === "undefined") {
                return;
            }
            const stampDate = new Date().toISOString().slice(0, 10);
            const sections = [
                "# PANDORA AI Assistant Chat (" + stampDate + ")",
                "",
                "- Thread ID: `" + this.assistantThreadId + "`",
                "- Exported: " + new Date().toISOString(),
                "",
            ];
            for (var i = 0; i < this.assistantMessages.length; i++) {
                var m = this.assistantMessages[i];
                if (m.role === "user") {
                    sections.push("## You");
                } else {
                    var meta = this.formatAssistantMeta(m);
                    sections.push(meta ? "## Assistant (" + meta + ")" : "## Assistant");
                }
                sections.push("");
                sections.push(String(m.content || ""));
                sections.push("");
            }
            const blob = new Blob([sections.join("\n")], { type: "text/markdown;charset=utf-8" });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "pandora-ai-chat-" + stampDate + ".md";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () {
                window.URL.revokeObjectURL(url);
            }, 1500);
        },
        clearElapsedTimer() {
            if (this._elapsedTimer) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        startElapsedTimer() {
            this.clearElapsedTimer();
            const startedAt = Date.now();
            this.assistantElapsedSeconds = 0;
            this._elapsedTimer = setInterval(() => {
                if (this._destroyed || !this.assistantSending) {
                    this.clearElapsedTimer();
                    return;
                }
                this.assistantElapsedSeconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
            }, 250);
        },
        cancelAssistantRequest(fromUserStop) {
            this._assistantReqSeq = (this._assistantReqSeq || 0) + 1;
            this.clearElapsedTimer();
            this.assistantSending = false;
            this.assistantLivePhase = "";
            this.assistantLiveSteps = [];
            if (this._assistantCancelFn) {
                var cancelFn = this._assistantCancelFn;
                this._assistantCancelFn = null;
                try {
                    cancelFn("Cancelled by user");
                } catch (e) {
                    // Ignore abort failures
                }
            }
            if (this._assistantCancelSource) {
                this._assistantCancelSource.cancel("Cancelled by user");
                this._assistantCancelSource = null;
            }
            if (fromUserStop && this._activeAssistantPrompt) {
                this.assistantLastFailedPrompt = this._activeAssistantPrompt;
                this.assistantLastFailedAttachments = Array.isArray(this._activeAssistantImages)
                    ? this._activeAssistantImages.slice(0, MAX_ASSISTANT_IMAGES)
                    : [];
                if (!this.assistantDraft) {
                    this.assistantDraft = this._activeAssistantPrompt;
                    this.$nextTick(() => {
                        this.autoResizeComposer();
                    });
                }
                if (this.assistantAttachments.length === 0 && this.assistantLastFailedAttachments.length > 0) {
                    this.assistantAttachments = this.assistantLastFailedAttachments.slice(0, MAX_ASSISTANT_IMAGES);
                }
            }
            this._activeAssistantPrompt = "";
            this._activeAssistantImages = [];
        },
        stopAssistantRequest() {
            if (!this.assistantSending) {
                return;
            }
            this._pendingAutoSend = false;
            this.cancelAssistantRequest(true);
        },
        startNewAssistantChat() {
            const oldThreadId = this.assistantThreadId;
            this._pendingAutoSend = false;
            this.cancelAssistantRequest(false);
            if (oldThreadId && this.assistantMessages.length > 0) {
                try {
                    const req = resetAssistantSession(oldThreadId, { silentError: true });
                    if (req && typeof req.catch === "function") {
                        req.catch(function () {});
                    }
                } catch (e) {
                    // Best-effort fire-and-forget session reset
                }
            }
            this.assistantThreadId = generateThreadId();
            this.assistantMessages = [];
            this.assistantAttachments = [];
            this.assistantPlotPickerOpen = false;
            this.assistantPlotPickerNote = "";
            this.assistantExpandedTraces = {};
            this.assistantError = "";
            this.assistantLastErrorCode = "";
            this.assistantLastFailedPrompt = "";
            this.assistantLastFailedAttachments = [];
            this.assistantCopiedId = "";
            this.assistantElapsedSeconds = 0;
            if (typeof window !== "undefined" && window.sessionStorage) {
                try {
                    window.sessionStorage.removeItem(this.getAssistantStorageKey());
                } catch (e) {
                    // Ignore storage error
                }
            }
            this.$nextTick(() => {
                const input = this.$refs.assistantInput;
                if (input && typeof input.focus === "function") {
                    input.focus();
                }
            });
        },
        dismissAssistantError() {
            this.assistantError = "";
            this.assistantLastErrorCode = "";
        },
        sendStarterPrompt(chipOrPrompt) {
            if (!this.assistantEffectiveReady || this.assistantSending || !chipOrPrompt) {
                return;
            }
            var isObj = typeof chipOrPrompt === "object";
            var promptText = isObj ? chipOrPrompt.prompt : String(chipOrPrompt);
            if (!promptText) {
                return;
            }
            if (isObj && chipOrPrompt.attachPlot) {
                var self = this;
                this.capturePrimaryVisiblePlot().then(function (img) {
                    if (self._destroyed || self.assistantSending || !self.assistantEffectiveReady) {
                        return;
                    }
                    if (img) {
                        self.addAssistantAttachment(img, true);
                    }
                    self.sendAssistantMessage(promptText, { isRetry: false });
                });
                return;
            }
            this.sendAssistantMessage(promptText, { isRetry: false });
        },
        retryLastAssistantPrompt() {
            if (!this.assistantLastFailedPrompt || this.assistantSending) {
                return;
            }
            var retryImgs = Array.isArray(this.assistantLastFailedAttachments)
                ? this.assistantLastFailedAttachments.slice(0, MAX_ASSISTANT_IMAGES)
                : [];
            this.sendAssistantMessage(this.assistantLastFailedPrompt, {
                isRetry: true,
                overrideImages: retryImgs,
            });
        },
        retryLastAssistantWithoutImages() {
            if (!this.assistantLastFailedPrompt || this.assistantSending) {
                return;
            }
            this.assistantLastErrorCode = "";
            this.assistantLastFailedAttachments = [];
            this.sendAssistantMessage(this.assistantLastFailedPrompt, {
                isRetry: true,
                withoutImages: true,
            });
        },
        autoResizeComposer() {
            const el = this.$refs.assistantInput;
            if (!el) {
                return;
            }
            el.style.height = "auto";
            const nextHeight = Math.min(132, Math.max(34, el.scrollHeight));
            el.style.height = nextHeight + "px";
            el.style.overflowY = el.scrollHeight > 132 ? "auto" : "hidden";
        },
        handleComposerKeydown(event) {
            if (!event) {
                return;
            }
            if (event.isComposing || event.keyCode === 229) {
                return;
            }
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (this.canSendAssistant) {
                    this.sendAssistantMessage();
                }
            }
        },
        scrollAssistantToBottom() {
            this.$nextTick(() => {
                if (this._destroyed || this.mainTab !== "assistant") {
                    return;
                }
                const box = this.$refs.assistantMessageLog;
                if (box && typeof box.scrollHeight !== "undefined") {
                    box.scrollTop = box.scrollHeight;
                }
            });
        },
        sendAssistantMessage(overrideText, optionsOrRetry) {
            var opts =
                typeof optionsOrRetry === "boolean"
                    ? { isRetry: optionsOrRetry }
                    : optionsOrRetry && typeof optionsOrRetry === "object"
                        ? optionsOrRetry
                        : {};
            const isRetry = Boolean(opts.isRetry);
            const withoutImages = Boolean(opts.withoutImages);
            const hasOverrideImages = Array.isArray(opts.overrideImages);

            const rawText = typeof overrideText === "string" ? overrideText : this.assistantDraft;
            const promptText = String(rawText || "").trim();
            if (!promptText || promptText.length > MAX_ASSISTANT_CHARS || this.assistantSending || !this.assistantEffectiveReady) {
                return;
            }

            this._pendingAutoSend = false;
            this.ensureAssistantMarkdown();
            this.assistantPlotPickerOpen = false;

            var attachedItems = [];
            if (!withoutImages) {
                var sourceImgs = hasOverrideImages ? opts.overrideImages : this.assistantAttachments;
                for (var imgIdx = 0; imgIdx < sourceImgs.length && attachedItems.length < MAX_ASSISTANT_IMAGES; imgIdx++) {
                    var normImg = normalizeAttachmentItem(sourceImgs[imgIdx], "Attached image");
                    if (normImg) {
                        attachedItems.push(normImg);
                    }
                }
            }
            var attachedDataUrls = [];
            var attachedMeta = [];
            var attachedPreview = [];
            for (var a = 0; a < attachedItems.length; a++) {
                attachedDataUrls.push(attachedItems[a].dataUrl);
                attachedMeta.push({ label: attachedItems[a].label });
                attachedPreview.push({
                    label: attachedItems[a].label,
                    thumbDataUrl: attachedItems[a].thumbDataUrl || attachedItems[a].dataUrl,
                });
            }

            const lastMsg = this.assistantMessages.length > 0 ? this.assistantMessages[this.assistantMessages.length - 1] : null;
            const reuseTailUserMsg = Boolean(isRetry && lastMsg && lastMsg.role === "user" && lastMsg.content === promptText);
            const historySource = reuseTailUserMsg
                ? this.assistantMessages.slice(0, this.assistantMessages.length - 1)
                : this.assistantMessages;
            const historySlice = historySource.slice(-MAX_ASSISTANT_HISTORY);
            const historyPayload = [];
            for (var i = 0; i < historySlice.length; i++) {
                historyPayload.push({
                    role: historySlice[i].role,
                    content: historySlice[i].content,
                });
            }

            if (reuseTailUserMsg && withoutImages) {
                var updatedTail = Object.assign({}, lastMsg, {
                    attachmentsMeta: [],
                    attachmentsPreview: [],
                });
                this.$set(this.assistantMessages, this.assistantMessages.length - 1, updatedTail);
                this.persistAssistantSession();
            } else if (!reuseTailUserMsg) {
                const nextList = this.assistantMessages.concat([
                    {
                        id: "u-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
                        role: "user",
                        content: promptText,
                        model: "",
                        provider: "",
                        session_cache: "",
                        latency_ms: null,
                        tool_trace: [],
                        attachmentsMeta: attachedMeta,
                        attachmentsPreview: attachedPreview,
                        createdAt: Date.now(),
                    },
                ]);
                this.assistantMessages = nextList.slice(-MAX_ASSISTANT_MESSAGES);
                this.persistAssistantSession();
            }

            if (typeof overrideText !== "string") {
                this.assistantDraft = "";
                this.$nextTick(() => {
                    this.autoResizeComposer();
                });
            }
            if (!hasOverrideImages && !withoutImages && this.assistantAttachments.length > 0) {
                this.assistantAttachments = [];
            }

            this.assistantError = "";
            this.assistantLastErrorCode = "";
            this.assistantLivePhase = "Thinking…";
            this.assistantLiveSteps = [];
            this.assistantSending = true;
            this.startElapsedTimer();
            this.scrollAssistantToBottom();

            const requestThreadId = this.assistantThreadId;
            const requestSeq = (this._assistantReqSeq || 0) + 1;
            this._assistantReqSeq = requestSeq;
            this._activeAssistantPrompt = promptText;
            this._activeAssistantImages = attachedItems.slice();

            var contextPayload = null;
            if (this.assistantAttachContext) {
                try {
                    contextPayload = buildRichWorkspaceContext(this);
                } catch (ctxErr) {
                    contextPayload = this.assistantContextPayload;
                }
            }

            const payload = {
                message: promptText,
                thread_id: requestThreadId,
                model: this.assistantSelectedModel ? String(this.assistantSelectedModel) : null,
                history: historyPayload,
                context: contextPayload,
                enable_tools: Boolean(this.assistantEnableTools),
                stream: true,
            };
            if (attachedDataUrls.length > 0) {
                payload.images = attachedDataUrls;
            }

            var self = this;
            var streamErrorCode = "";
            var requestPromise;

            if (typeof sendAssistantChatStream === "function") {
                requestPromise = sendAssistantChatStream(payload, {
                    onCancelReady: function (cancelFn) {
                        if (self._destroyed || requestSeq !== self._assistantReqSeq) {
                            if (typeof cancelFn === "function") {
                                try {
                                    cancelFn("Stale request");
                                } catch (e) {
                                    // Ignore abort error
                                }
                            }
                            return;
                        }
                        self._assistantCancelFn = typeof cancelFn === "function" ? cancelFn : null;
                    },
                    onEvent: function (eventName, data) {
                        if (self._destroyed || requestThreadId !== self.assistantThreadId || requestSeq !== self._assistantReqSeq) {
                            return;
                        }
                        if (eventName === "status") {
                            if (data && typeof data.label === "string" && data.label.trim()) {
                                self.assistantLivePhase = data.label.trim();
                            }
                        } else if (eventName === "tool_start") {
                            var toolName = data && data.tool ? String(data.tool) : "tool";
                            var startLabel = data && typeof data.label === "string" && data.label.trim() ? data.label.trim() : "Running " + toolName + "…";
                            self.assistantLivePhase = startLabel;
                            if (self.assistantLiveSteps.length < 16) {
                                self.assistantLiveSteps = self.assistantLiveSteps.concat([
                                    {
                                        key: String((data && data.hop) || 0) + ":" + toolName + ":" + self.assistantLiveSteps.length,
                                        hop: data && typeof data.hop === "number" ? data.hop : null,
                                        tool: toolName,
                                        label: startLabel,
                                        status: "running",
                                        duration_ms: null,
                                        summary: "",
                                    },
                                ]);
                            }
                            self.scrollAssistantToBottom();
                        } else if (eventName === "tool_done") {
                            var doneTool = data && data.tool ? String(data.tool) : "tool";
                            var doneStatus = data && data.status === "error" ? "error" : "ok";
                            var doneDur = data && typeof data.duration_ms === "number" && isFinite(data.duration_ms) ? Math.round(data.duration_ms) : null;
                            var doneSummary = data && typeof data.summary === "string" ? data.summary.trim() : "";
                            var matchIdx = -1;
                            for (var s = self.assistantLiveSteps.length - 1; s >= 0; s--) {
                                var candidate = self.assistantLiveSteps[s];
                                if (candidate && candidate.status === "running" && candidate.tool === doneTool) {
                                    if (!data || typeof data.hop !== "number" || candidate.hop === data.hop) {
                                        matchIdx = s;
                                        break;
                                    }
                                    if (matchIdx === -1) {
                                        matchIdx = s;
                                    }
                                }
                            }
                            if (matchIdx >= 0) {
                                var prev = self.assistantLiveSteps[matchIdx];
                                self.$set(
                                    self.assistantLiveSteps,
                                    matchIdx,
                                    Object.assign({}, prev, {
                                        status: doneStatus,
                                        duration_ms: doneDur,
                                        summary: doneSummary,
                                    })
                                );
                            } else if (self.assistantLiveSteps.length < 16) {
                                self.assistantLiveSteps = self.assistantLiveSteps.concat([
                                    {
                                        key: String((data && data.hop) || 0) + ":" + doneTool + ":" + self.assistantLiveSteps.length,
                                        hop: data && typeof data.hop === "number" ? data.hop : null,
                                        tool: doneTool,
                                        label: doneTool,
                                        status: doneStatus,
                                        duration_ms: doneDur,
                                        summary: doneSummary,
                                    },
                                ]);
                            }
                            self.scrollAssistantToBottom();
                        } else if (eventName === "error" && data && typeof data.code === "string") {
                            streamErrorCode = data.code;
                        }
                    },
                });
            } else {
                const source = axios.CancelToken.source();
                this._assistantCancelSource = source;
                requestPromise = sendAssistantChat(Object.assign({}, payload, { stream: false }), {
                    silentError: true,
                    cancelToken: source.token,
                });
            }

            requestPromise
                .then((rawResponse) => {
                    if (self._destroyed || requestThreadId !== self.assistantThreadId || requestSeq !== self._assistantReqSeq) {
                        return;
                    }
                    self._assistantCancelFn = null;
                    self._assistantCancelSource = null;
                    self._activeAssistantPrompt = "";
                    self._activeAssistantImages = [];
                    self.clearElapsedTimer();
                    self.assistantSending = false;
                    self.assistantLivePhase = "";
                    self.assistantLiveSteps = [];

                    const envelope =
                        rawResponse && rawResponse.data && typeof rawResponse.data.success !== "undefined"
                            ? rawResponse.data
                            : rawResponse;

                    if (envelope && envelope.success && envelope.message) {
                        const msgData = envelope.message;
                        if (isValidThreadId(msgData.thread_id)) {
                            self.assistantThreadId = msgData.thread_id;
                        }
                        const replyText =
                            typeof msgData.reply === "string"
                                ? msgData.reply
                                : typeof msgData === "string"
                                    ? msgData
                                    : "";
                        const assistantEntry = {
                            id: "a-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
                            role: "assistant",
                            content: replyText,
                            model: msgData.model ? String(msgData.model) : "",
                            provider: msgData.provider ? String(msgData.provider) : self.assistantProvider,
                            session_cache: msgData.session_cache ? String(msgData.session_cache) : "",
                            latency_ms: typeof msgData.latency_ms === "number" ? msgData.latency_ms : null,
                            tool_trace: sanitizeToolTrace(msgData.tool_trace),
                            attachmentsMeta: [],
                            createdAt: Date.now(),
                        };
                        self.assistantMessages = self.assistantMessages.concat([assistantEntry]).slice(-MAX_ASSISTANT_MESSAGES);
                        self.assistantLastFailedPrompt = "";
                        self.assistantLastErrorCode = "";
                        self.assistantLastFailedAttachments = [];
                        self.persistAssistantSession();
                        self.scrollAssistantToBottom();
                    } else {
                        const errCode = envelope && typeof envelope.code === "string" ? envelope.code : streamErrorCode;
                        const errMsg =
                            envelope && typeof envelope.message === "string" && envelope.message.trim()
                                ? envelope.message.trim()
                                : envelope && typeof envelope.error === "string" && envelope.error.trim()
                                    ? envelope.error.trim()
                                    : "The AI Assistant returned an unexpected response.";
                        self.assistantError = errMsg;
                        self.assistantLastErrorCode = errCode || "";
                        self.assistantLastFailedPrompt = promptText;
                        self.assistantLastFailedAttachments = attachedItems.slice();
                    }
                })
                .catch((error) => {
                    if (self._destroyed || requestThreadId !== self.assistantThreadId || requestSeq !== self._assistantReqSeq) {
                        return;
                    }
                    self._assistantCancelFn = null;
                    self._assistantCancelSource = null;
                    self._activeAssistantPrompt = "";
                    self._activeAssistantImages = [];
                    self.clearElapsedTimer();
                    self.assistantSending = false;
                    self.assistantLivePhase = "";
                    self.assistantLiveSteps = [];

                    if ((error && error.isCancelled === true) || axios.isCancel(error)) {
                        self.assistantLastFailedPrompt = promptText;
                        self.assistantLastFailedAttachments = attachedItems.slice();
                        if (!self.assistantDraft) {
                            self.assistantDraft = promptText;
                            self.$nextTick(() => {
                                self.autoResizeComposer();
                            });
                        }
                        if (self.assistantAttachments.length === 0 && attachedItems.length > 0) {
                            self.assistantAttachments = attachedItems.slice(0, MAX_ASSISTANT_IMAGES);
                        }
                        return;
                    }

                    const status =
                        error && error.response && error.response.status
                            ? Number(error.response.status)
                            : error && error.status
                                ? Number(error.status)
                                : 0;
                    const data = error && error.response && error.response.data ? error.response.data : null;
                    const errCode =
                        (error && typeof error.code === "string" && error.code) ||
                        (data && typeof data.code === "string" && data.code) ||
                        streamErrorCode ||
                        "";
                    const retrySec =
                        (data && data.retry_after ? Number(data.retry_after) : 0) ||
                        (error && error.retry_after ? Number(error.retry_after) : 0);

                    let errMsg = "";
                    if (data && typeof data.message === "string" && data.message.trim()) {
                        errMsg = data.message.trim();
                    } else if (data && typeof data.error === "string" && data.error.trim()) {
                        errMsg = data.error.trim();
                    } else if (errCode === "vision_unsupported") {
                        errMsg =
                            error && typeof error.message === "string" && error.message.trim()
                                ? error.message.trim()
                                : "The selected model does not support attached images. You can retry without the image using workspace stats and tools.";
                    } else if (status === 429) {
                        errMsg =
                            retrySec > 0
                                ? "Rate limit reached. Please retry in " + Math.ceil(retrySec) + "s."
                                : "Rate limit reached. Please wait briefly before retrying.";
                    } else if (status === 503) {
                        errMsg = "AI backend service is temporarily unavailable.";
                    } else if (errCode === "ECONNABORTED") {
                        errMsg = "Request timed out while waiting for the AI backend.";
                    } else if (error && typeof error.message === "string" && error.message.trim()) {
                        errMsg = error.message.trim();
                    } else {
                        errMsg = "Unable to send message. Please check your connection and try again.";
                    }
                    self.assistantError = errMsg;
                    self.assistantLastErrorCode = errCode;
                    self.assistantLastFailedPrompt = promptText;
                    self.assistantLastFailedAttachments = attachedItems.slice();
                });
        },
    },
    beforeDestroy() {
        this._destroyed = true;
        this._pendingAutoSend = false;
        if (typeof window !== "undefined") {
            window.removeEventListener("resize", this.handleWindowResize);
        }
        if (this._logPoller) {
            this._logPoller.stop();
            this._logPoller = null;
        }
        if (this._copiedTimer) {
            clearTimeout(this._copiedTimer);
            this._copiedTimer = null;
        }
        if (this._plotHintTimer) {
            clearTimeout(this._plotHintTimer);
            this._plotHintTimer = null;
        }
        if (this._unsubAssistantContext) {
            this._unsubAssistantContext();
            this._unsubAssistantContext = null;
        }
        if (this._unsubAskAssistant) {
            this._unsubAskAssistant();
            this._unsubAskAssistant = null;
        }
        this.cancelEmitWindowResize();
        this.cancelInFlightRequest();
        this.cancelAssistantRequest(false);
        this.cancelAssistantStatusRequest();
        this.stopResizing();
        this._buffers = Object.create(null);
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.terminal-container {
    position: relative;
    background-color: #0d1117;
    color: #e6edf3;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-width: 0;
    min-height: 0;

    &.mode-bottom {
        position: relative;
        flex: 0 0 auto;
        width: 100%;
        min-height: 180px;
        max-height: 75%;
        border-top: 1px solid #30363d;
        box-shadow: 0 -6px 20px rgba(2, 6, 23, 0.35);
        padding-bottom: 0;
    }

    &.mode-right {
        position: relative;
        flex: 0 0 auto;
        height: 100%;
        min-width: 340px;
        border-left: 1px solid #30363d;
        box-shadow: -6px 0 22px rgba(2, 6, 23, 0.35);
        padding-bottom: 0;
    }

    &.mode-float {
        position: fixed;
        z-index: 1900;
        border: 1px solid #30363d;
        border-radius: 10px;
        box-shadow: 0 22px 54px rgba(2, 6, 23, 0.55);
        overflow: hidden;
        padding-bottom: 0;
    }

    &.mode-maximized {
        position: fixed;
        top: 12px;
        right: 12px;
        bottom: 12px;
        left: 12px;
        width: auto;
        height: auto;
        max-height: none;
        z-index: 2000;
        border: 1px solid #30363d;
        border-radius: 10px;
        box-shadow: 0 24px 64px rgba(2, 6, 23, 0.6);
        padding-bottom: 0;
    }

    &.mode-mobile {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 74%;
        height: 74dvh;
        max-height: calc(100dvh - 50px);
        z-index: 1900;
        border-top-left-radius: 12px;
        border-top-right-radius: 12px;
        border-top: 1px solid #30363d;
        box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.56);
        padding-bottom: var(--safe-area-bottom, 0px);
    }

    &.is-interacting {
        user-select: none;
    }
}

.resize-handle-left {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 8px;
    cursor: ew-resize;
    z-index: 8;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;
    background: transparent;
    transition: background-color 0.14s ease;

    .resize-grip-vertical {
        width: 2px;
        height: 34px;
        border-radius: 999px;
        background-color: transparent;
        transition: background-color 0.14s ease, height 0.14s ease;
    }

    &:hover {
        background-color: rgba(59, 130, 246, 0.14);

        .resize-grip-vertical {
            background-color: #60a5fa;
            height: 52px;
        }
    }
}

.float-resize-handle {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 16px;
    height: 16px;
    cursor: nwse-resize;
    touch-action: none;
    z-index: 9;
    background: linear-gradient(
        135deg,
        transparent 0%,
        transparent 46%,
        #484f58 46%,
        #484f58 55%,
        transparent 55%,
        transparent 70%,
        #6e7681 70%,
        #6e7681 79%,
        transparent 79%
    );
    border-bottom-right-radius: 9px;
    opacity: 0.72;
    transition: opacity 0.14s ease;

    &:hover {
        opacity: 1;
    }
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

    &.is-draggable {
        cursor: grab;
        user-select: none;

        &:active {
            cursor: grabbing;
        }
    }
}

.terminal-header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1 1 auto;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;

    &::-webkit-scrollbar {
        display: none;
    }
}

.dock-switcher {
    display: inline-flex;
    align-items: center;
    background-color: #0d1117;
    border: 1px solid #30363d;
    border-radius: 6px;
    padding: 2px;
    gap: 1px;
    margin: 0 3px;
    flex: 0 0 auto;
}

.dock-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: #8b949e;
    width: 24px;
    height: 22px;
    padding: 0;
    border-radius: 4px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.14s ease, color 0.14s ease;

    &:hover,
    &:focus-visible {
        color: #f0f6fc;
        background-color: #21262d;
        outline: none;
    }

    &.is-active {
        color: #93c5fd;
        background-color: rgba(59, 130, 246, 0.22);
    }
}

/* Keep header controls & Close button visible and single-line in narrow right-dock widths */
.terminal-container.is-narrow-rail {
    .terminal-header {
        padding: 0 6px 0 8px;
        gap: 4px;
    }

    .terminal-header-left {
        gap: 6px;
    }

    .mode-tab-btn {
        padding: 0 8px;
        font-size: 12px;
    }

    .mode-tab-desktop {
        display: none;
    }

    .mode-tab-mobile {
        display: inline;
    }

    .line-count-pill {
        display: none;
    }

    .scope-lbl-full {
        display: none;
    }

    .scope-lbl-short {
        display: inline;
    }

    .scope-seg-btn {
        padding: 3px 6px;
        font-size: 10.5px;
    }

    .privacy-scope-pill {
        padding: 2px 6px;
        span {
            display: none;
        }
    }

    .terminal-actions {
        gap: 1px;
    }

    .utility-button,
    .close-button {
        padding: 4px 5px;
        min-width: 24px;
        min-height: 26px;
        font-size: 13px;
    }

    .dock-switcher {
        margin: 0 2px;
    }

    .dock-btn {
        width: 22px;
        height: 21px;
    }

    .terminal-filter-bar {
        flex-wrap: wrap;
        gap: 6px;
    }

    .search-input-wrap {
        min-width: 120px;
        max-width: none;
        flex: 1 1 140px;
    }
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
    min-width: 0;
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

/* Interactive AI Assistant */
.assistant-shell {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    background-color: #0d1117;
    color: #e6edf3;
}

.assistant-toolbar {
    flex: 0 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 6px 10px;
    background-color: #11161d;
    border-bottom: 1px solid #21262d;
    min-width: 0;
}

.assistant-toolbar-left,
.assistant-toolbar-right {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex-wrap: wrap;
}

.assistant-toolbar-left {
    flex: 1 1 190px;
}

.assistant-toolbar-right {
    flex: 0 0 auto;
}

.ai-status-pill {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid #30363d;
    background-color: #161b22;
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;

    .ai-status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #6e7681;
        flex: 0 0 auto;
    }

    &:hover,
    &:focus-visible {
        border-color: #484f58;
        color: #f0f6fc;
        outline: none;
    }

    &.is-emerald {
        background-color: rgba(16, 185, 129, 0.13);
        border-color: rgba(16, 185, 129, 0.38);
        color: #6ee7b7;

        .ai-status-dot {
            background-color: #10b981;
            box-shadow: 0 0 6px rgba(16, 185, 129, 0.7);
        }

        &:hover {
            background-color: rgba(16, 185, 129, 0.22);
        }
    }

    &.is-sky {
        background-color: rgba(56, 189, 248, 0.13);
        border-color: rgba(56, 189, 248, 0.38);
        color: #7dd3fc;

        .ai-status-dot {
            background-color: #38bdf8;
        }

        &:hover {
            background-color: rgba(56, 189, 248, 0.22);
        }
    }

    &.is-amber {
        background-color: rgba(245, 158, 11, 0.14);
        border-color: rgba(245, 158, 11, 0.42);
        color: #fcd34d;

        .ai-status-dot {
            background-color: #f59e0b;
        }

        &:hover {
            background-color: rgba(245, 158, 11, 0.24);
        }
    }
}

.ai-model-select {
    min-width: 128px;
    max-width: 215px;
    flex: 1 1 140px;

    /deep/ .el-input__inner {
        height: 24px;
        line-height: 24px;
        padding: 0 24px 0 8px;
        font-size: 11px;
        background-color: #0d1117;
        border: 1px solid #30363d;
        border-radius: 6px;
        color: #e6edf3;

        &::placeholder {
            color: #7d8590;
        }

        &:hover {
            border-color: #484f58;
        }

        &:focus {
            border-color: #3b82f6;
        }
    }

    /deep/ .el-input__suffix {
        right: 4px;
    }

    /deep/ .el-input__icon {
        line-height: 24px;
        font-size: 11px;
        color: #8b949e;
    }
}

.ai-context-pill,
.ai-tool-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid #30363d;
    background-color: #161b22;
    color: #8b949e;
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease, opacity 0.14s ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
        background-color: #21262d;
        border-color: #484f58;
        color: #f0f6fc;
        outline: none;
    }

    &:disabled {
        opacity: 0.42;
        cursor: not-allowed;
    }
}

.ai-context-pill.is-active {
    background-color: rgba(59, 130, 246, 0.16);
    border-color: rgba(59, 130, 246, 0.45);
    color: #93c5fd;

    &:hover {
        background-color: rgba(59, 130, 246, 0.24);
        color: #bfdbfe;
    }
}

.ai-context-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: #10b981;
    box-shadow: 0 0 5px rgba(16, 185, 129, 0.65);
    flex: 0 0 auto;
}

.ai-context-badge {
    max-width: 72px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 1px 5px;
    border-radius: 999px;
    background-color: rgba(16, 185, 129, 0.18);
    border: 1px solid rgba(16, 185, 129, 0.38);
    color: #6ee7b7;
    font-size: 9.8px;
    font-weight: 600;
    line-height: 1.25;
}

.assistant-messages {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    background-color: #0d1117;
    display: flex;
    flex-direction: column;
    scrollbar-width: thin;
    scrollbar-color: #30363d #0d1117;

    &::-webkit-scrollbar {
        width: 8px;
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

.assistant-empty-state {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px 14px;
    background-color: #0d1117;
}

.assistant-card {
    max-width: 440px;
    width: 100%;
    text-align: center;
    padding: 20px 20px;
    border-radius: 10px;
    background-color: #161b22;
    border: 1px solid #30363d;
    color: #e6edf3;

    &.assistant-card-compact {
        max-width: 290px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
    }

    &.is-local-ready {
        border-color: rgba(16, 185, 129, 0.4);
    }

    &.is-warning {
        border-color: rgba(245, 158, 11, 0.42);
    }

    .assistant-card-icon {
        font-size: 26px;
        color: #60a5fa;
        margin-bottom: 8px;

        &.is-emerald {
            color: #34d399;
        }

        &.is-warn {
            color: #fbbf24;
        }
    }

    .assistant-card-title {
        font-size: 14px;
        font-weight: 600;
        color: #f0f6fc;
        margin-bottom: 6px;
    }

    .assistant-card-desc {
        margin: 0;
        font-size: 12.2px;
        line-height: 1.55;
        color: #9aa4b2;

        code {
            font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11px;
            padding: 1px 5px;
            border-radius: 4px;
            background-color: #0d1117;
            border: 1px solid #30363d;
            color: #e6edf3;
        }
    }

    .assistant-card-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        margin-top: 14px;
    }
}

.ai-cta-btn {
    appearance: none;
    border: 1px solid transparent;
    border-radius: 7px;
    padding: 6px 13px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;

    &.is-primary {
        background-color: #2563eb;
        color: #ffffff;

        &:hover {
            background-color: #1d4ed8;
        }
    }

    &.is-emerald {
        background-color: #059669;
        color: #ffffff;

        &:hover {
            background-color: #047857;
        }
    }

    &.is-secondary {
        background-color: #21262d;
        border-color: #30363d;
        color: #e6edf3;

        &:hover {
            background-color: #30363d;
        }
    }
}

.assistant-welcome {
    width: 100%;
    max-width: 560px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
}

.assistant-welcome-badge {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: rgba(99, 102, 241, 0.16);
    border: 1px solid rgba(129, 140, 248, 0.36);
    color: #a5b4fc;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
}

.assistant-welcome-title {
    font-size: 15px;
    font-weight: 600;
    color: #f0f6fc;
    margin-bottom: 4px;
}

.assistant-welcome-subtitle {
    margin: 0 0 14px;
    font-size: 12px;
    line-height: 1.45;
    color: #8b949e;
}

.assistant-starter-grid,
.assistant-starters {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}

.assistant-starter-chip {
    appearance: none;
    min-width: 0;
    text-align: left;
    padding: 9px 11px;
    border-radius: 8px;
    background-color: #161b22;
    border: 1px solid #30363d;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 3px;
    transition: background-color 0.14s ease, border-color 0.14s ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
        background-color: #1c222b;
        border-color: rgba(96, 165, 250, 0.55);
        outline: none;
    }

    &:disabled {
        opacity: 0.48;
        cursor: not-allowed;
    }

    .starter-chip-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11.8px;
        font-weight: 600;
        color: #e6edf3;
    }

    .starter-chip-plot-icon {
        flex: 0 0 auto;
        color: #60a5fa;
        font-size: 12px;
    }

    .starter-chip-hint {
        font-size: 11px;
        line-height: 1.38;
        color: #8b949e;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }
}

.assistant-thread {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 12px 14px;
    min-width: 0;
}

.ai-msg-row {
    display: flex;
    min-width: 0;

    &.is-user {
        justify-content: flex-end;
    }

    &.is-assistant {
        justify-content: flex-start;
    }
}

.ai-bubble-user {
    max-width: 86%;
    padding: 8px 12px;
    border-radius: 10px 10px 3px 10px;
    background-color: #1f3a5f;
    border: 1px solid #325a91;
    color: #f0f6fc;
    font-size: 12.6px;
    line-height: 1.5;
    word-break: break-word;
}

.ai-user-text {
    white-space: pre-wrap;
    word-break: break-word;
}

.ai-user-attachments {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 6px;
}

.ai-user-att-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    padding: 2px 7px 2px 4px;
    border-radius: 6px;
    background-color: rgba(13, 17, 23, 0.45);
    border: 1px solid rgba(147, 197, 253, 0.32);
    color: #dbeafe;
    font-size: 10.6px;
    font-weight: 500;
    line-height: 1.3;
    min-width: 0;
}

.ai-user-att-thumb {
    width: 24px;
    height: 18px;
    border-radius: 3px;
    object-fit: cover;
    background-color: #ffffff;
    flex: 0 0 auto;
    display: block;
}

.ai-user-att-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 170px;
}

.ai-bubble-assistant {
    width: 100%;
    min-width: 0;
    padding: 10px 12px 8px;
    border-radius: 10px;
    background-color: #161b22;
    border: 1px solid #30363d;
    color: #e6edf3;

    &.is-loading {
        width: auto;
        max-width: 100%;
        display: inline-flex;
        flex-direction: column;
        align-items: stretch;
        gap: 7px;
        padding: 9px 13px;

        &.has-steps {
            width: 100%;
        }
    }
}

.ai-loading-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.ai-thinking-elapsed {
    margin-left: auto;
    flex: 0 0 auto;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10.6px;
    color: #7d8590;
    font-variant-numeric: tabular-nums;
}

.ai-live-steps {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 6px;
    border-top: 1px solid #21262d;
    min-width: 0;
}

.ai-live-step {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 11.2px;
    line-height: 1.38;
    color: #9aa4b2;
    min-width: 0;

    .ai-live-step-icon {
        flex: 0 0 auto;
        margin-top: 2px;
        font-size: 11.5px;
    }

    &.is-running {
        color: #e6edf3;

        .ai-live-step-icon {
            color: #60a5fa;
        }
    }

    &.is-ok {
        .ai-live-step-icon {
            color: #34d399;
        }
    }

    &.is-error {
        color: #fcd34d;

        .ai-live-step-icon {
            color: #f59e0b;
        }
    }
}

.ai-live-step-body {
    flex: 1 1 auto;
    min-width: 0;
    word-break: break-word;
}

.ai-live-step-title {
    font-weight: 500;
}

.ai-live-step-summary {
    color: #8b949e;
}

.ai-live-step-dur {
    flex: 0 0 auto;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10px;
    color: #7d8590;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.ai-trace-wrap {
    margin-bottom: 8px;
    min-width: 0;
}

.ai-trace-toggle {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid #30363d;
    background-color: #0d1117;
    color: #9aa4b2;
    font-size: 10.8px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;

    &:hover,
    &:focus-visible {
        background-color: #1c222b;
        border-color: #484f58;
        color: #e6edf3;
        outline: none;
    }

    &.is-expanded {
        border-color: rgba(59, 130, 246, 0.42);
        color: #bfdbfe;
    }
}

.ai-trace-cpu-icon {
    color: #34d399;
    font-size: 11px;
    flex: 0 0 auto;
}

.ai-trace-toggle-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ai-trace-chevron {
    flex: 0 0 auto;
    font-size: 10px;
    transition: transform 0.14s ease;

    &.is-rotated {
        transform: rotate(90deg);
    }
}

.ai-trace-list {
    margin-top: 5px;
    padding: 6px 8px;
    border-radius: 7px;
    background-color: #0d1117;
    border: 1px solid #262c36;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
}

.ai-trace-step {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    min-width: 0;
}

.ai-trace-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    margin-top: 5px;
    flex: 0 0 auto;

    &.is-ok {
        background-color: #10b981;
    }

    &.is-error {
        background-color: #f59e0b;
    }
}

.ai-trace-step-body {
    flex: 1 1 auto;
    min-width: 0;
}

.ai-trace-step-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
}

.ai-trace-call {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10.6px;
    color: #c9d1d9;
    word-break: break-word;
    overflow-wrap: anywhere;
    min-width: 0;
}

.ai-trace-dur {
    flex: 0 0 auto;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10px;
    color: #7d8590;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.ai-trace-summary {
    margin-top: 1px;
    font-size: 10.8px;
    line-height: 1.38;
    color: #8b949e;
    word-break: break-word;
}

.ai-markdown {
    font-size: 12.6px;
    line-height: 1.58;
    color: #e6edf3;
    word-break: break-word;
    overflow-wrap: anywhere;
    min-width: 0;

    /deep/ > :first-child {
        margin-top: 0;
    }

    /deep/ > :last-child {
        margin-bottom: 0;
    }

    /deep/ p {
        margin: 0 0 8px;
    }

    /deep/ h1,
    /deep/ h2,
    /deep/ h3,
    /deep/ h4 {
        margin: 12px 0 6px;
        font-weight: 600;
        line-height: 1.35;
        color: #f0f6fc;
    }

    /deep/ h1 {
        font-size: 15px;
    }

    /deep/ h2 {
        font-size: 14px;
    }

    /deep/ h3 {
        font-size: 13px;
    }

    /deep/ h4 {
        font-size: 12.5px;
    }

    /deep/ ul,
    /deep/ ol {
        margin: 0 0 8px;
        padding-left: 20px;
    }

    /deep/ li {
        margin: 2px 0;
    }

    /deep/ code {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 11.4px;
        padding: 1px 5px;
        border-radius: 4px;
        background-color: #0d1117;
        border: 1px solid #262c36;
        color: #c9d1d9;
    }

    /deep/ pre {
        margin: 8px 0;
        padding: 9px 11px;
        border-radius: 6px;
        background-color: #0d1117;
        border: 1px solid #30363d;
        overflow-x: auto;
        max-width: 100%;
        scrollbar-width: thin;
        scrollbar-color: #30363d #0d1117;

        &::-webkit-scrollbar {
            height: 7px;
            width: 7px;
        }

        &::-webkit-scrollbar-track {
            background: #0d1117;
            border-radius: 4px;
        }

        &::-webkit-scrollbar-thumb {
            background: #30363d;
            border-radius: 4px;
        }

        &::-webkit-scrollbar-thumb:hover {
            background: #484f58;
        }

        &::-webkit-scrollbar-corner {
            background: #0d1117;
        }

        code {
            padding: 0;
            border: none;
            background: transparent;
            font-size: 11.4px;
            line-height: 1.48;
            white-space: pre;
            word-break: normal;
            overflow-wrap: normal;
        }
    }

    /deep/ table {
        display: block;
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        border-collapse: collapse;
        margin: 8px 0;
        font-size: 11.6px;
        scrollbar-width: thin;
        scrollbar-color: #30363d #0d1117;

        &::-webkit-scrollbar {
            height: 7px;
        }

        &::-webkit-scrollbar-track {
            background: #0d1117;
        }

        &::-webkit-scrollbar-thumb {
            background: #30363d;
            border-radius: 4px;
        }
    }

    /deep/ th,
    /deep/ td {
        border: 1px solid #30363d;
        padding: 5px 9px;
        text-align: left;
        white-space: nowrap;
        word-break: normal;
        overflow-wrap: normal;
        font-variant-numeric: tabular-nums;
    }

    /deep/ th {
        background-color: #21262d;
        color: #f0f6fc;
        font-weight: 600;
    }

    /deep/ blockquote {
        margin: 8px 0;
        padding: 4px 10px;
        border-left: 3px solid #3b82f6;
        background-color: rgba(59, 130, 246, 0.08);
        color: #c9d1d9;
        border-radius: 0 4px 4px 0;
    }

    /deep/ hr {
        border: none;
        border-top: 1px solid #30363d;
        margin: 10px 0;
    }

    /deep/ a {
        color: #60a5fa;
        text-decoration: underline;
        text-underline-offset: 2px;

        &:hover {
            color: #93c5fd;
        }

        &.ai-internal-link {
            color: #7dd3fc;
            cursor: pointer;

            &:hover {
                color: #bae6fd;
            }
        }
    }
}

.ai-msg-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid #21262d;
    min-width: 0;
}

.ai-msg-meta {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10.4px;
    color: #7d8590;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    font-variant-numeric: tabular-nums;
}

.ai-copy-btn {
    appearance: none;
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 5px;
    border: 1px solid #30363d;
    background-color: #0d1117;
    color: #8b949e;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;

    &:hover {
        background-color: #21262d;
        color: #f0f6fc;
    }

    &.is-copied {
        border-color: rgba(16, 185, 129, 0.45);
        color: #6ee7b7;
        background-color: rgba(16, 185, 129, 0.12);
    }
}

.ai-typing-dots {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    span {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #60a5fa;
        opacity: 0.35;
        animation: ai-dot-pulse 1.2s ease-in-out infinite;
    }

    span:nth-child(2) {
        animation-delay: 0.2s;
    }

    span:nth-child(3) {
        animation-delay: 0.4s;
    }
}

.ai-thinking-label {
    font-size: 12px;
    color: #9aa4b2;
    font-variant-numeric: tabular-nums;
}

@keyframes ai-dot-pulse {
    0%,
    80%,
    100% {
        opacity: 0.3;
        transform: scale(0.85);
    }
    40% {
        opacity: 1;
        transform: scale(1.05);
    }
}

.assistant-error-banner {
    flex: 0 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    padding: 7px 10px;
    background-color: rgba(244, 63, 94, 0.13);
    border-top: 1px solid rgba(244, 63, 94, 0.38);
    color: #fecdd3;
    font-size: 11.8px;

    .ai-error-icon {
        flex: 0 0 auto;
        color: #fda4af;
        font-size: 14px;
    }

    .ai-error-text {
        flex: 1 1 160px;
        min-width: 0;
        line-height: 1.38;
        word-break: break-word;
    }

    .ai-error-actions {
        flex: 0 0 auto;
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-left: auto;
    }

    .ai-error-retry-btn {
        appearance: none;
        flex: 0 0 auto;
        padding: 3px 9px;
        border-radius: 5px;
        border: 1px solid rgba(253, 164, 175, 0.48);
        background-color: rgba(244, 63, 94, 0.22);
        color: #fff1f2;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;

        &:hover {
            background-color: rgba(244, 63, 94, 0.35);
        }

        &.is-text-only {
            border-color: rgba(147, 197, 253, 0.5);
            background-color: rgba(37, 99, 235, 0.28);
            color: #eff6ff;

            &:hover {
                background-color: rgba(37, 99, 235, 0.44);
            }
        }
    }

    .ai-error-dismiss-btn {
        appearance: none;
        flex: 0 0 auto;
        border: none;
        background: transparent;
        color: #fda4af;
        padding: 2px 4px;
        cursor: pointer;
        font-size: 13px;
        line-height: 1;

        &:hover {
            color: #ffffff;
        }
    }
}

.assistant-composer {
    flex: 0 0 auto;
    padding: 8px 10px;
    background-color: #161b22;
    border-top: 1px solid #21262d;
    transition: background-color 0.14s ease;

    &.is-drag-over {
        background-color: rgba(37, 99, 235, 0.12);

        .assistant-composer-box {
            border-style: dashed;
            border-color: #60a5fa;
            box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
        }
    }
}

.ai-attachment-strip {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 7px;
    overflow-x: auto;
    padding-bottom: 2px;
    scrollbar-width: thin;
    scrollbar-color: #30363d #161b22;

    &::-webkit-scrollbar {
        height: 5px;
    }

    &::-webkit-scrollbar-track {
        background: #161b22;
    }

    &::-webkit-scrollbar-thumb {
        background: #30363d;
        border-radius: 3px;
    }
}

.ai-attachment-chip {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 196px;
    padding: 3px 5px 3px 4px;
    border-radius: 7px;
    background-color: #0d1117;
    border: 1px solid #30363d;
}

.ai-attachment-thumb {
    width: 44px;
    height: 32px;
    border-radius: 4px;
    object-fit: cover;
    background-color: #ffffff;
    border: 1px solid #21262d;
    flex: 0 0 auto;
    display: block;
}

.ai-attachment-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
}

.ai-attachment-label {
    font-size: 10.6px;
    font-weight: 600;
    color: #e6edf3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 106px;
}

.ai-attachment-size {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 9.6px;
    color: #7d8590;
    font-variant-numeric: tabular-nums;
}

.ai-attachment-remove {
    appearance: none;
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    border-radius: 4px;
    border: none;
    background: transparent;
    color: #8b949e;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;

    &:hover,
    &:focus-visible {
        background-color: rgba(244, 63, 94, 0.2);
        color: #fecdd3;
        outline: none;
    }
}

.ai-plot-suggest-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    font-size: 11px;
    color: #8b949e;
}

.ai-plot-suggest-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid rgba(59, 130, 246, 0.45);
    background-color: rgba(59, 130, 246, 0.14);
    color: #93c5fd;
    font-size: 10.8px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.14s ease, color 0.14s ease;

    &:hover,
    &:focus-visible {
        background-color: rgba(59, 130, 246, 0.26);
        color: #dbeafe;
        outline: none;
    }
}

.assistant-composer-box {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    padding: 5px 6px 5px 6px;
    background-color: #0d1117;
    border: 1px solid #30363d;
    border-radius: 8px;
    transition: border-color 0.14s ease, box-shadow 0.14s ease;

    &:focus-within {
        border-color: #3b82f6;
    }
}

.ai-attach-plot-btn {
    position: relative;
    appearance: none;
    flex: 0 0 auto;
    width: 30px;
    height: 30px;
    margin-bottom: 2px;
    padding: 0;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: #8b949e;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
        background-color: #161b22;
        border-color: #30363d;
        color: #e6edf3;
        outline: none;
    }

    &.has-attachments {
        background-color: rgba(59, 130, 246, 0.16);
        border-color: rgba(59, 130, 246, 0.42);
        color: #93c5fd;
    }

    &:disabled {
        opacity: 0.42;
        cursor: not-allowed;
    }
}

.ai-attach-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 14px;
    height: 14px;
    padding: 0 3px;
    border-radius: 999px;
    background-color: #2563eb;
    color: #ffffff;
    font-size: 9.5px;
    font-weight: 700;
    line-height: 14px;
    text-align: center;
    font-variant-numeric: tabular-nums;
}

.assistant-textarea {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 34px;
    max-height: 132px;
    padding: 6px 0;
    border: none;
    background: transparent;
    color: #e6edf3;
    font-family: inherit;
    font-size: 12.6px;
    line-height: 1.45;
    resize: none;
    outline: none;
    overflow-y: hidden;

    &::placeholder {
        color: #6e7681;
    }

    &:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }
}

.assistant-composer-controls {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding-bottom: 2px;
}

.ai-char-counter {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10px;
    color: #8b949e;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;

    &.is-limit {
        color: #fda4af;
    }
}

.ai-send-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 30px;
    padding: 0 11px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.14s ease, opacity 0.14s ease;

    &.is-send {
        background-color: #2563eb;
        color: #ffffff;

        &:hover:not(:disabled) {
            background-color: #1d4ed8;
        }

        &:disabled {
            background-color: #21262d;
            color: #6e7681;
            cursor: not-allowed;
        }
    }

    &.is-stop {
        background-color: #dc2626;
        color: #ffffff;

        &:hover {
            background-color: #b91c1c;
        }
    }
}

.ai-context-tooltip-body {
    max-width: 280px;
    font-size: 11.5px;
    line-height: 1.45;

    .ai-context-tooltip-title {
        font-weight: 600;
        margin-bottom: 4px;
        color: #f8fafc;
    }

    .ai-context-tooltip-row {
        color: #cbd5e1;
        word-break: break-word;
    }

    .ai-context-tooltip-note {
        margin-top: 5px;
        padding-top: 4px;
        border-top: 1px solid rgba(148, 163, 184, 0.25);
        color: #94a3b8;
        font-style: italic;
        font-size: 10.8px;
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

    .ai-typing-dots span {
        animation: none;
        opacity: 0.75;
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

    .assistant-toolbar {
        padding: 5px 8px;
    }
}

@media (max-width: 390px) {
    .assistant-starter-grid,
    .assistant-starters {
        grid-template-columns: 1fr;
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
.pandora-ai-model-popper.el-select-dropdown {
    background-color: #161b22;
    border: 1px solid #30363d;
    box-shadow: 0 12px 32px rgba(2, 6, 23, 0.6);

    .el-select-dropdown__item {
        color: #e6edf3;
        font-size: 12px;

        &.hover,
        &:hover {
            background-color: #21262d;
            color: #ffffff;
        }

        &.selected {
            color: #93c5fd;
            font-weight: 600;
            background-color: rgba(59, 130, 246, 0.14);
        }
    }

    .el-select-dropdown__empty {
        color: #8b949e;
    }

    .popper__arrow {
        border-bottom-color: #30363d !important;
        border-top-color: #30363d !important;

        &::after {
            border-bottom-color: #161b22 !important;
            border-top-color: #161b22 !important;
        }
    }
}

.pandora-ai-context-popper.el-popover,
.pandora-ai-plot-popper.el-popover {
    background-color: #161b22;
    border: 1px solid #30363d;
    border-radius: 9px;
    padding: 0;
    color: #e6edf3;
    box-shadow: 0 14px 36px rgba(2, 6, 23, 0.65);
    max-width: calc(100vw - 24px);
    box-sizing: border-box;

    .popper__arrow {
        border-bottom-color: #30363d !important;
        border-top-color: #30363d !important;

        &::after {
            border-bottom-color: #161b22 !important;
            border-top-color: #161b22 !important;
        }
    }
}

.pandora-ai-context-popper {
    .ai-ctx-pop {
        padding: 10px 12px;
        font-size: 11.6px;
        line-height: 1.42;
    }

    .ai-ctx-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .ai-ctx-row-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
    }

    .ai-ctx-title {
        font-size: 12px;
        font-weight: 600;
        color: #f0f6fc;
    }

    .ai-ctx-caption {
        font-size: 11px;
        line-height: 1.4;
        color: #8b949e;
        word-break: break-word;
    }

    .ai-ctx-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 3px;
    }

    .ai-ctx-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 100%;
        padding: 2px 6px;
        border-radius: 999px;
        background-color: #0d1117;
        border: 1px solid #30363d;
        color: #9aa4b2;
        font-size: 10.2px;
        line-height: 1.25;

        &.is-current {
            background-color: rgba(16, 185, 129, 0.14);
            border-color: rgba(16, 185, 129, 0.38);
            color: #6ee7b7;

            .ai-ctx-tag-dot {
                background-color: #10b981;
            }
        }
    }

    .ai-ctx-tag-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background-color: #6e7681;
        flex: 0 0 auto;
    }

    .ai-ctx-tag-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 225px;
    }

    .ai-ctx-divider {
        height: 1px;
        background-color: #262c36;
        margin: 9px 0;
    }

    .ai-ctx-footer {
        margin-top: 9px;
        padding-top: 7px;
        border-top: 1px solid #262c36;
        font-size: 10.4px;
        color: #7d8590;
        font-style: italic;
    }
}

.pandora-ai-plot-popper {
    .ai-plot-pop {
        padding: 10px;
    }

    .ai-plot-pop-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
    }

    .ai-plot-pop-title {
        font-size: 12px;
        font-weight: 600;
        color: #f0f6fc;
    }

    .ai-plot-pop-count {
        color: #8b949e;
        font-weight: 500;
    }

    .ai-plot-pop-header-right {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    .ai-plot-pop-limit {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 10.2px;
        color: #7d8590;
        font-variant-numeric: tabular-nums;
    }

    .ai-plot-rescan-btn {
        appearance: none;
        width: 22px;
        height: 22px;
        padding: 0;
        border-radius: 5px;
        border: 1px solid #30363d;
        background-color: #0d1117;
        color: #9aa4b2;
        font-size: 12px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;

        &:hover:not(:disabled) {
            background-color: #21262d;
            color: #f0f6fc;
        }

        &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    }

    .ai-plot-pop-loading,
    .ai-plot-pop-empty {
        padding: 14px 10px;
        border-radius: 7px;
        border: 1px dashed #30363d;
        background-color: #0d1117;
        color: #8b949e;
        font-size: 11.2px;
        line-height: 1.45;
        text-align: center;
    }

    .ai-plot-pop-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
    }

    .ai-plot-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
        max-height: 220px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: #30363d #161b22;

        &::-webkit-scrollbar {
            width: 6px;
        }

        &::-webkit-scrollbar-thumb {
            background: #30363d;
            border-radius: 3px;
        }
    }

    .ai-plot-tile {
        appearance: none;
        min-width: 0;
        padding: 4px;
        border-radius: 7px;
        border: 1px solid #30363d;
        background-color: #0d1117;
        text-align: left;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 3px;
        transition: border-color 0.14s ease, box-shadow 0.14s ease, background-color 0.14s ease;

        &:hover {
            border-color: #484f58;
            background-color: #131921;
        }

        &.is-selected {
            border-color: #3b82f6;
            box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.55);
            background-color: rgba(37, 99, 235, 0.12);
        }
    }

    .ai-plot-tile-thumb-wrap {
        position: relative;
        width: 100%;
        height: 76px;
        border-radius: 4px;
        background-color: #ffffff;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .ai-plot-tile-thumb {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        display: block;
    }

    .ai-plot-tile-check {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background-color: #2563eb;
        color: #ffffff;
        font-size: 10.5px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    }

    .ai-plot-tile-label {
        font-size: 10.6px;
        font-weight: 600;
        color: #e6edf3;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .ai-plot-tile-sub {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 9.6px;
        color: #7d8590;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-variant-numeric: tabular-nums;
    }

    .ai-plot-pack-section {
        margin-top: 9px;
        padding-top: 8px;
        border-top: 1px solid #262c36;
    }

    .ai-plot-pack-heading {
        font-size: 10.6px;
        font-weight: 600;
        color: #8b949e;
        margin-bottom: 5px;
    }

    .ai-plot-pack-row {
        display: flex;
        flex-wrap: nowrap;
        gap: 5px;
        overflow-x: auto;
        padding-bottom: 2px;
        scrollbar-width: thin;
        scrollbar-color: #30363d #161b22;

        &::-webkit-scrollbar {
            height: 5px;
        }

        &::-webkit-scrollbar-thumb {
            background: #30363d;
            border-radius: 3px;
        }
    }

    .ai-plot-pack-chip {
        appearance: none;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 148px;
        padding: 3px 7px 3px 4px;
        border-radius: 6px;
        border: 1px solid #30363d;
        background-color: #0d1117;
        color: #c9d1d9;
        font-size: 10.4px;
        cursor: pointer;

        &:hover {
            border-color: #484f58;
            color: #ffffff;
        }

        &.is-selected {
            border-color: #3b82f6;
            background-color: rgba(37, 99, 235, 0.16);
            color: #dbeafe;
        }
    }

    .ai-plot-pack-thumb {
        width: 24px;
        height: 18px;
        border-radius: 3px;
        object-fit: cover;
        background-color: #ffffff;
        flex: 0 0 auto;
        display: block;
    }

    .ai-plot-pack-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .ai-plot-pop-note {
        margin-top: 7px;
        font-size: 10.6px;
        color: #fcd34d;
        line-height: 1.35;
    }
}
</style>
