<template>
    <transition name="slide-up">
        <div v-if="isTerminalOpen" class="terminal-container" :style="{ height: terminalHeight + 'px' }">
            <!-- Resize Handle -->
            <div class="resize-handle" @mousedown="startResizing" @touchstart.prevent="startResizing">
                <span class="resize-grip"></span>
            </div>
            <div class="terminal-header">
                <el-tabs v-model="mainTab" type="border-card" class="tab-container-title">
                    <el-tab-pane label="Logs" name="logs"></el-tab-pane>
                    <el-tab-pane label="Assistant" name="assistant"></el-tab-pane>
                </el-tabs>
                <div class="terminal-actions">
                    <el-button icon="el-icon-copy-document" title="Copy logs" @click="copyToClipboard" class="utility-button"></el-button>
                    <el-button icon="el-icon-full-screen" title="Maximize" @click="maximizeTerminal" v-if="!isMaximized" class="utility-button"></el-button>
                    <el-button icon="el-icon-minus" title="Restore" @click="minimizeTerminal" v-else class="utility-button"></el-button>
                    <el-button icon="el-icon-close" title="Close" @click="$emit('close')" class="close-button"></el-button>
                </div>
            </div>
            <div v-if="mainTab === 'logs'" class="terminal-body">
                <!-- Tabbed Logs Output -->
                <el-tabs v-if="Object.keys(displayLogs).length > 0" v-model="activeTab" type="border-card" class="tab-container-logs">
                    <el-tab-pane v-for="(logContent, normalizedLogType) in displayLogs" :key="normalizedLogType" :label="formatLabel(normalizedLogType)" :name="normalizedLogType">
                        <div :ref="`logContainer-${normalizedLogType}`" class="logs-output" @scroll="checkIfUserScrolled">
                            <div v-for="(line, index) in logContent" :key="`${normalizedLogType}-${index}`" class="log-line">
                                <span class="log-line-number">{{ index }}</span> {{ line.content }}
                            </div>
                            <div class="blinking-cursor">_</div>
                        </div>
                    </el-tab-pane>
                </el-tabs>
                <div v-else class="logs-output logs-empty">
                    <div class="log-line">Waiting for live logs... <span class="blinking-cursor">_</span></div>
                </div>
            </div>
            <div v-else-if="mainTab === 'assistant'" class="terminal-body">
                <!-- Assistant Output Tabs (e.g., Output) -->
                <el-tabs v-model="llmActiveTab" type="border-card" class="tab-container-logs">
                    <el-tab-pane label="Output" name="output">
                        <div class="logs-output">
                            <!-- Content for Assistant Output tab -->
                            <p>...</p>
                            <!-- Add other content here as needed -->
                        </div>
                    </el-tab-pane>
                </el-tabs>
            </div>
        </div>
    </transition>
</template>
<script>
import { fetchLiveLogs } from "@/api/backend";

export default {
    name: 'TerminalComponent',
    props: {
        isTerminalOpen: Boolean,
    },
    data() {
        const defaultHeight = typeof window !== 'undefined'
            ? Math.min(320, Math.max(180, Math.floor(window.innerHeight * 0.42)))
            : 300;
        return {
            mainTab: 'logs', // Active main tab (Logs or Assistant)
            activeTab: '', // Active sub-tab under Logs

            llmActiveTab: 'output', // Active sub-tab under Assistant

            displayLogs: {}, // Populated dynamically with normalized log types
            offsets: {}, // Tracks offsets for each normalized log type
            seenHashes: {}, // Track hashes separately for each log type

            fetchInterval: null,
            scrollEnabled: true, // Determines if auto-scroll is enabled
            originalLabels: {}, // Maps normalized log types to their original labels,

            terminalHeight: defaultHeight, // Initial height in pixels
            isResizing: false, // Flag to check if resizing is active
            startY: 0, // Starting Y position of pointer
            startHeight: 0,
            isMaximized: false, // Track if the terminal is maximized
        };
    },
    watch: {
        isTerminalOpen(newVal) {
            if (newVal && this.mainTab === 'logs') {
                this.startFetchingLogs();
            } else {
                this.stopFetchingLogs();
            }
        },
        mainTab(newVal) {
            if (newVal === 'logs') {
                this.startFetchingLogs();
            } else {
                this.stopFetchingLogs();
            }
        },
        activeTab(newVal) {
            if (newVal && this.scrollEnabled) {
                this.scrollToBottom();
            }
        },
    },
    activated() {
        console.log("Terminal component Activated");
    },
    mounted() {
        console.log("Terminal component Mounted");

        if (this.isTerminalOpen && this.mainTab === 'logs') {
            this.startFetchingLogs();
        }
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
            this.terminalHeight = window.innerHeight;
            this.isMaximized = true;
        },
        minimizeTerminal() {
            this.terminalHeight = Math.min(320, Math.max(180, Math.floor(window.innerHeight * 0.42)));
            this.isMaximized = false;
        },
        async copyToClipboard() {
            if (this.mainTab === 'logs') {
                const activeLogs = this.activeTab && this.displayLogs[this.activeTab] ?
                    this.displayLogs[this.activeTab].map(line => line.content).join('\n') :
                    '';
                try {
                    await navigator.clipboard.writeText(activeLogs);
                    this.$message.success('Copied to clipboard');
                } catch (error) {
                    this.$message.error('Failed to copy');
                    console.error("Error copying to clipboard:", error);
                }
            } else if (this.mainTab === 'assistant') {
                // Add logic to copy assistant output here
            }
        },

        startFetchingLogs() {
            this.stopFetchingLogs();
            this.fetchLogs(); // Initial fetch
            this.fetchInterval = setInterval(this.fetchLogs, 1000); // Fetch every second
        },
        stopFetchingLogs() {
            if (this.fetchInterval) {
                clearInterval(this.fetchInterval);
                this.fetchInterval = null;
            }
        },
        async fetchLogs() {
            try {
                const response = await fetchLiveLogs(this.offsets);
                if (response && response.data && response.data.success && response.data.logs) {
                    this.updateLogs(response.data.logs);
                }
            } catch (error) {
                console.error("Error fetching logs:", error);
            }
        },
        updateLogs(newLogs) {
            Object.keys(newLogs).forEach((logType) => {
                const normalizedLogType = this.normalizeLogType(logType);

                if (!this.displayLogs[normalizedLogType]) {
                    this.$set(this.displayLogs, normalizedLogType, []);
                    this.$set(this.offsets, normalizedLogType, 0);
                    this.originalLabels[normalizedLogType] = logType;
                    this.$set(this.seenHashes, normalizedLogType, new Set());
                }

                if (Array.isArray(newLogs[logType])) {
                    newLogs[logType].forEach((logLine) => {
                        if (!this.seenHashes[normalizedLogType].has(logLine.hash)) {
                            this.seenHashes[normalizedLogType].add(logLine.hash);
                            this.displayLogs[normalizedLogType].push(logLine);
                        }
                    });
                }

                this.offsets[normalizedLogType] = this.displayLogs[normalizedLogType].length;
            });

            if (!this.activeTab || !this.displayLogs[this.activeTab]) {
                this.setActiveTab();
            } else if (this.scrollEnabled) {
                this.scrollToBottom();
            }
        },
        setActiveTab() {
            const availableTabs = Object.keys(this.displayLogs);
            const tabWithContent = availableTabs.find(
                (tab) => this.displayLogs[tab].length > 0
            );
            this.activeTab = tabWithContent || (availableTabs.length ? availableTabs[0] : '');
        },
        normalizeLogType(logType) {
            return logType.toLowerCase().replace(/\s+/g, '-');
        },
        formatLabel(normalizedLogType) {
            return this.originalLabels[normalizedLogType] || normalizedLogType;
        },
        checkIfUserScrolled() {
            const refEntry = this.$refs[`logContainer-${this.activeTab}`];
            const logContainer = Array.isArray(refEntry) ? refEntry[0] : refEntry;
            if (logContainer) {
                this.scrollEnabled =
                    logContainer.scrollTop + logContainer.clientHeight >=
                    logContainer.scrollHeight - 10;
            }
        },
        scrollToBottom() {
            this.$nextTick(() => {
                if (!this.$el || typeof this.$el.querySelectorAll !== 'function') {
                    return;
                }
                const logContainers = this.$el.querySelectorAll('.logs-output');
                logContainers.forEach(logContainer => {
                    if (logContainer && typeof logContainer.scrollHeight !== 'undefined') {
                        logContainer.scrollTop = logContainer.scrollHeight;
                    }
                });
            });
        },
        startResizing(event) {
            this.isResizing = true;
            this.startY = this.getPointerY(event);
            this.startHeight = this.terminalHeight;

            document.addEventListener('mousemove', this.resizing);
            document.addEventListener('mouseup', this.stopResizing);
            document.addEventListener('touchmove', this.resizing, { passive: false });
            document.addEventListener('touchend', this.stopResizing);
            document.addEventListener('touchcancel', this.stopResizing);
        },
        resizing(event) {
            if (!this.isResizing) return;
            if (event.type === 'touchmove') {
                event.preventDefault();
            }

            const dy = this.startY - this.getPointerY(event);
            let newHeight = this.startHeight + dy;

            newHeight = Math.max(140, newHeight); // Minimum height
            newHeight = Math.min(window.innerHeight - 40, newHeight); // Maximum height

            this.terminalHeight = newHeight;
            this.isMaximized = false;
            this.scrollToBottom();
        },
        stopResizing() {
            this.isResizing = false;
            document.removeEventListener('mousemove', this.resizing);
            document.removeEventListener('mouseup', this.stopResizing);
            document.removeEventListener('touchmove', this.resizing);
            document.removeEventListener('touchend', this.stopResizing);
            document.removeEventListener('touchcancel', this.stopResizing);
        },
    },
    beforeDestroy() {
        this.stopFetchingLogs();
        this.stopResizing();
    },
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
/* Slide-up transition */
.slide-up-enter-active,
.slide-up-leave-active {
    transition: transform 0.3s ease;
}

.slide-up-enter,
.slide-up-leave-to {
    transform: translateY(100%);
}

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

.utility-button,
.close-button {
    color: #00ff00;
    background-color: transparent;
    border: none;
    padding: 8px 10px;
    margin-left: 0 !important;
    min-width: 36px;
    min-height: 36px;

    &:hover,
    &:focus {
        color: #ffffff;
        background-color: #262626;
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
    font-family: 'Courier New', Courier, monospace;
    font-size: 13px;
    line-height: 1.45;
    color: #00ff00;
    background-color: #000;
}

.log-line {
    white-space: pre-wrap;
    word-break: break-word;
    text-shadow: 0 0 6px rgba(0, 255, 0, 0.35);

    .log-line-number {
        color: #666;
        margin-right: 10px;
        min-width: 28px;
        display: inline-block;
        font-size: 11px;
        user-select: none;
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

@media (max-width: 767px) {
    .terminal-header {
        padding: 2px 6px;
        gap: 4px;
    }

    .utility-button,
    .close-button {
        padding: 6px;
        min-width: 32px;
        min-height: 32px;
    }

    .logs-output {
        font-size: 11px;
        padding: 6px 8px;
    }
}
</style>
