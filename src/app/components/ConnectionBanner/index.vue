<template>
    <transition name="pandora-conn-slide">
        <div
            v-if="isVisible"
            class="pandora-connection-banner"
            :class="'is-' + state.status"
            role="status"
            aria-live="polite"
            data-testid="connection-status-banner"
        >
            <div class="pandora-connection-inner">
                <span class="pandora-connection-icon" aria-hidden="true">
                    <i v-if="state.status === 'restored'" class="el-icon-circle-check"></i>
                    <i v-else-if="state.status === 'offline'" class="el-icon-warning-outline"></i>
                    <i v-else class="el-icon-loading"></i>
                </span>
                <span class="pandora-connection-text">
                    {{ statusText }}
                    <span v-if="workerSummary" class="pandora-connection-meta">{{ workerSummary }}</span>
                </span>
                <button
                    v-if="state.status !== 'restored'"
                    type="button"
                    class="pandora-connection-btn"
                    :disabled="state.manualChecking"
                    @click="handleRetry"
                >
                    {{ state.manualChecking ? $t("globals.common.checking") : $t("globals.common.retry") }}
                </button>
            </div>
        </div>
    </transition>
</template>

<script>
import {
    connectionState,
    triggerManualReconnect,
    clearConnectionBannerForAuth,
} from "@/utils/connectionMonitor";
import { translateReadinessStage } from "@/utils/i18n";

export default {
    name: "ConnectionBanner",
    computed: {
        state: function () {
            return connectionState;
        },
        isOnAuthRoute: function () {
            var path = this.$route && typeof this.$route.path === "string" ? this.$route.path : "";
            return path === "/authenticate" || path === "/authenticate/";
        },
        isVisible: function () {
            return !this.isOnAuthRoute && this.state.status !== "online";
        },
        statusText: function () {
            var _locale = this.$i18n ? this.$i18n.locale : "";
            if (this.state.status === "offline") {
                return this.$t("components.ConnectionBanner.offline");
            }
            if (this.state.status === "restored") {
                return this.$t("components.ConnectionBanner.restored");
            }
            if (this.state.labelKey && this.$te && this.$te(this.state.labelKey)) {
                return this.$t(this.state.labelKey);
            }
            if (this.state.stage) {
                var fallback = this.state.label || this.$t("components.ConnectionBanner.reconnecting");
                return _locale ? translateReadinessStage(this.state.stage, fallback) : translateReadinessStage(this.state.stage, fallback);
            }
            return this.state.label || this.$t("components.ConnectionBanner.reconnecting");
        },
        workerSummary: function () {
            var w = this.state.workers;
            if (this.state.status !== "reconnecting" || this.state.stage !== "workers" || !w) {
                return "";
            }
            if (typeof w.total === "number" && w.total > 0) {
                var online = typeof w.online === "number" ? w.online : 0;
                return this.$t("components.ConnectionBanner.workers_online", { online: online, total: w.total });
            }
            return "";
        },
    },
    watch: {
        isOnAuthRoute(onAuth) {
            if (onAuth && this.state.status !== "online") {
                clearConnectionBannerForAuth();
            }
        },
    },
    methods: {
        handleRetry() {
            triggerManualReconnect();
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-connection-banner {
    position: fixed;
    top: 10px;
    right: auto;
    bottom: auto !important;
    left: 50%;
    transform: translateX(-50%);
    z-index: 2500;
    width: calc(100% - 24px);
    max-width: 560px;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    padding: 0;
    margin: 0;
    display: block;
    box-sizing: border-box;
    border-radius: 10px;
    background: #0f172a;
    color: #f8fafc;
    border: 1px solid rgba(245, 158, 11, 0.55);
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.32);

    &.is-restored {
        background: #064e3b;
        border-color: rgba(52, 211, 153, 0.6);

        .pandora-connection-icon {
            color: #6ee7b7;
        }
    }

    &.is-offline,
    &.is-reconnecting {
        .pandora-connection-icon {
            color: #fbbf24;
        }
    }
}

.pandora-connection-inner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    font-size: 13px;
    line-height: 1.35;
}

.pandora-connection-icon {
    flex: 0 0 auto;
    font-size: 16px;
    display: inline-flex;
    align-items: center;
}

.pandora-connection-text {
    flex: 1 1 auto;
    min-width: 0;
    word-break: break-word;
}

.pandora-connection-meta {
    margin-left: 6px;
    font-size: 12px;
    color: #cbd5e1;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.pandora-connection-btn {
    flex: 0 0 auto;
    appearance: none;
    border: 1px solid rgba(226, 232, 240, 0.35);
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    padding: 5px 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s ease, border-color 0.15s ease;

    &:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.2);
        border-color: rgba(226, 232, 240, 0.6);
    }

    &:disabled {
        opacity: 0.65;
        cursor: wait;
    }

    &:focus-visible {
        outline: 2px solid #93c5fd;
        outline-offset: 1px;
    }
}

.pandora-conn-slide-enter-active,
.pandora-conn-slide-leave-active {
    transition: opacity 0.2s ease, transform 0.2s ease;
}

.pandora-conn-slide-enter,
.pandora-conn-slide-leave-to {
    opacity: 0;
    transform: translate(-50%, -10px);
}
</style>
