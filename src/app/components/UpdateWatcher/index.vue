<!-- src/app/components/UpdateWatcher/index.vue -->
<template>
    <div class="update-watcher">
        <el-popover
            v-model="popoverVisible"
            placement="bottom-end"
            width="300"
            trigger="click"
            popper-class="pandora-system-popover"
            :visible-arrow="true"
            :append-to-body="true"
        >
            <div class="sys-pop">
                <!-- Header -->
                <div class="sys-pop__header">
                    <div class="sys-pop__brand">
                        <span class="sys-pop__title">PANDORA</span>
                        <span class="sys-pop__version">v{{ packageVersion }}</span>
                    </div>
                    <span class="sys-pop__status-pill" :class="'is-' + statusTone">
                        <span class="sys-pop__status-pill-dot" aria-hidden="true"></span>
                        {{ statusPillText }}
                    </span>
                </div>

                <!-- System Telemetry Strip -->
                <div class="sys-pop__telemetry">
                    <div class="sys-pop__metric-row">
                        <span class="sys-pop__metric-label">
                            <i class="el-icon-cpu" aria-hidden="true"></i>
                            {{ $t("components.UpdateWatcher.server_load") }}
                        </span>
                        <span class="sys-pop__metric-value">
                            <strong>{{ formattedServerLoad }}</strong>
                            <span v-if="coreCountLabel" class="sys-pop__metric-sub">{{ coreCountLabel }}</span>
                        </span>
                    </div>

                    <template v-if="isGlobalAdmin">
                        <div v-if="hasChecked && !checkFailed" class="sys-pop__git-rows">
                            <div class="sys-pop__git-row">
                                <span class="sys-pop__git-label">{{ $t("components.UpdateWatcher.frontend") }}</span>
                                <span class="sys-pop__git-value" :class="{ 'is-behind': frontendBehind > 0 }">
                                    {{ frontendStatusText }}
                                </span>
                            </div>
                            <div class="sys-pop__git-row">
                                <span class="sys-pop__git-label">{{ $t("components.UpdateWatcher.backend") }}</span>
                                <span class="sys-pop__git-value" :class="{ 'is-behind': backendBehind > 0 }">
                                    {{ backendStatusText }}
                                </span>
                            </div>
                        </div>
                        <div v-else-if="checkFailed" class="sys-pop__git-muted">
                            {{ $t("components.UpdateWatcher.git_unavailable") }}
                        </div>
                        <div v-else class="sys-pop__git-muted">
                            {{ $t("components.UpdateWatcher.git_checking") }}
                        </div>

                        <el-button
                            type="default"
                            size="mini"
                            class="sys-pop__check-btn"
                            :loading="isManualChecking"
                            icon="el-icon-refresh"
                            @click="handleManualCheck"
                        >
                            {{ isManualChecking ? $t("globals.common.checking") : $t("components.UpdateWatcher.check_for_updates") }}
                        </el-button>
                    </template>
                </div>

                <!-- Quick Actions -->
                <div class="sys-pop__divider"></div>
                <nav class="sys-pop__menu" :aria-label="$t('components.UpdateWatcher.quick_actions_aria')">
                    <button type="button" class="sys-pop__item" @click="startInteractiveGuide">
                        <span class="sys-pop__item-icon">
                            <i class="el-icon-guide" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.start_guide") }}</span>
                    </button>

                    <button type="button" class="sys-pop__item" @click="openAboutModal">
                        <span class="sys-pop__item-icon">
                            <i class="el-icon-info" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.about") }}</span>
                    </button>

                    <button v-if="isGlobalAdmin" type="button" class="sys-pop__item" @click="navigateToAdminCenter">
                        <span class="sys-pop__item-icon">
                            <i class="fa fa-shield" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.admin_center") }}</span>
                        <span v-if="isBehind" class="sys-pop__item-badge is-alert">{{ $t("components.UpdateWatcher.menu.update_badge") }}</span>
                    </button>

                    <button type="button" class="sys-pop__item" @click="navigateToApiDocs">
                        <span class="sys-pop__item-icon">
                            <i class="fa fa-key" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.api_docs") }}</span>
                    </button>

                    <button type="button" class="sys-pop__item" @click="navigateToSettings">
                        <span class="sys-pop__item-icon">
                            <i class="el-icon-setting" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ isGlobalAdmin ? $t("components.UpdateWatcher.menu.account_profile_settings") : $t("components.UpdateWatcher.menu.account_settings") }}</span>
                    </button>

                    <button type="button" class="sys-pop__item" @click="toggleServerTerminal">
                        <span class="sys-pop__item-icon">
                            <i class="fa fa-terminal" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.live_terminal") }}</span>
                        <span v-if="isTerminalOpen" class="sys-pop__item-badge is-live">{{ $t("components.UpdateWatcher.menu.open_badge") }}</span>
                    </button>

                    <a
                        class="sys-pop__item"
                        href="https://github.com/genular/pandora"
                        target="_blank"
                        rel="noopener noreferrer"
                        @click="closePopover"
                    >
                        <span class="sys-pop__item-icon">
                            <i class="fa fa-github" aria-hidden="true"></i>
                        </span>
                        <span class="sys-pop__item-text">{{ $t("components.UpdateWatcher.menu.github_docs") }}</span>
                        <i class="fa fa-external-link sys-pop__item-ext" aria-hidden="true"></i>
                    </a>
                </nav>
            </div>

            <button
                slot="reference"
                type="button"
                class="update-watcher-btn"
                :class="{ 'is-open': popoverVisible }"
                data-testid="system-info-btn"
                :title="statusLabel"
                :aria-label="statusLabel"
                :aria-expanded="String(popoverVisible)"
            >
                <i class="el-icon-info update-watcher-icon" aria-hidden="true"></i>
                <span class="status-dot" :class="statusDotClass" aria-hidden="true"></span>
            </button>
        </el-popover>
    </div>
</template>
<script>
import { checkUpdates, checkRegistration } from "@/api/backend";
import { createVisibilityPoller } from "@/utils/visibilityPoll";

const UPDATE_POLL_INTERVAL_MS = 3600000; // 60 minutes
const REGISTRATION_POLL_INTERVAL_MS = 900000; // 15 minutes

export default {
    name: "UpdateWatcher",
    data() {
        return {
            popoverVisible: false,
            isManualChecking: false,
            hasChecked: false,
            checkFailed: false,
            updateStatus: {
                frontend: null,
                backend: null,
            },
            errorMessage: null,
        };
    },
    computed: {
        packageVersion() {
            const raw =
                this.$store && this.$store.getters && this.$store.getters.packageVersion
                    ? String(this.$store.getters.packageVersion).trim()
                    : "";
            if (!raw || raw === "N/A") {
                return "2.1.0";
            }
            return raw.replace(/^v/i, "");
        },
        backendServerLoad() {
            const load =
                this.$store && this.$store.getters ? this.$store.getters.backendServerLoad : null;
            return load && typeof load === "object" ? load : {};
        },
        isTerminalOpen() {
            return Boolean(
                this.$store && this.$store.getters && this.$store.getters.terminalIsOpen
            );
        },
        isGlobalAdmin() {
            var rawRole = this.$store && this.$store.getters ? this.$store.getters.user_role : 0;
            return parseInt(rawRole, 10) === 1;
        },
        formattedServerLoad() {
            const info = this.backendServerLoad;
            let raw = null;
            if (typeof info.load_pct !== "undefined" && info.load_pct !== null) {
                raw = Number(info.load_pct);
            } else if (typeof info.cpu !== "undefined" && info.cpu !== null) {
                raw = Number(info.cpu);
            }
            if (raw === null || !isFinite(raw)) {
                return "--";
            }
            const rounded = Math.round(raw * 10) / 10;
            return (rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1)) + "%";
        },
        coreCountLabel: function () {
            var info = this.backendServerLoad;
            var cpuCount =
                typeof info.cpu_count !== "undefined" && info.cpu_count !== null
                    ? Number(info.cpu_count)
                    : NaN;
            if (isFinite(cpuCount) && cpuCount > 0) {
                return this.$tc("components.UpdateWatcher.cores", cpuCount, { count: cpuCount });
            }
            return "";
        },
        frontendBehind: function () {
            var fe = this.updateStatus && this.updateStatus.frontend;
            var n = fe && typeof fe.behindBy !== "undefined" ? Number(fe.behindBy) : 0;
            return isFinite(n) && n > 0 ? n : 0;
        },
        backendBehind: function () {
            var be = this.updateStatus && this.updateStatus.backend;
            var n = be && typeof be.behindBy !== "undefined" ? Number(be.behindBy) : 0;
            return isFinite(n) && n > 0 ? n : 0;
        },
        frontendStatusText: function () {
            if (this.frontendBehind > 0) {
                return this.$tc("components.UpdateWatcher.commits_behind", this.frontendBehind, {
                    count: this.frontendBehind,
                });
            }
            return this.$t("components.UpdateWatcher.up_to_date_short");
        },
        backendStatusText: function () {
            if (this.backendBehind > 0) {
                return this.$tc("components.UpdateWatcher.commits_behind", this.backendBehind, {
                    count: this.backendBehind,
                });
            }
            return this.$t("components.UpdateWatcher.up_to_date_short");
        },
        registrationCheckCounter: {
            get() {
                return this.$store.getters.registrationCheckCounter;
            },
            set(value) {
                this.$store.dispatch("setRegistrationCheckCounter", value);
            },
        },
        isBehind() {
            return Boolean(
                this.hasChecked &&
                    !this.checkFailed &&
                    (this.frontendBehind > 0 || this.backendBehind > 0)
            );
        },
        statusTone() {
            if (!this.hasChecked || this.isManualChecking) {
                return "checking";
            }
            if (this.isBehind) {
                return "update";
            }
            if (this.checkFailed) {
                return "online";
            }
            return "ok";
        },
        statusPillText: function () {
            if (this.statusTone === "checking") {
                return this.$t("globals.common.checking");
            }
            if (this.statusTone === "update") {
                return this.$t("components.UpdateWatcher.update_available");
            }
            if (this.statusTone === "online") {
                return this.$t("components.UpdateWatcher.online");
            }
            return this.$t("components.UpdateWatcher.up_to_date_short");
        },
        statusDotClass: function () {
            return {
                "is-ok": this.statusTone === "ok",
                "is-update": this.statusTone === "update",
                "status-pulse-dot": this.statusTone === "update",
                "is-online": this.statusTone === "online",
                "is-checking": this.statusTone === "checking",
            };
        },
        statusLabel: function () {
            if (this.isBehind) {
                return this.$t("components.UpdateWatcher.updates_available");
            }
            if (!this.hasChecked) {
                return this.$t("components.UpdateWatcher.checking");
            }
            if (this.checkFailed) {
                return this.$t("components.UpdateWatcher.status_quick_actions");
            }
            return this.$t("components.UpdateWatcher.up_to_date");
        },
    },
    watch: {
        popoverVisible(isOpen) {
            if (isOpen && this.formattedServerLoad === "--" && this.$store) {
                this.$store.dispatch("setBackendServerLoad").catch(function () {
                    // Ignore silently when telemetry endpoint is unreachable
                });
            }
        },
    },
    created() {
        this._updatePoller = null;
        this._registrationPoller = null;
        this._guideTimer = null;
    },
    methods: {
        closePopover() {
            this.popoverVisible = false;
        },
        handleManualCheck() {
            if (this.isManualChecking) {
                return;
            }
            this.fetchUpdates(true);
        },
        fetchUpdates: function (isManual) {
            var self = this;
            if (!this.isGlobalAdmin) {
                this.hasChecked = true;
                this.checkFailed = true;
                this.isManualChecking = false;
                return Promise.resolve();
            }
            var manual = Boolean(isManual);
            if (manual) {
                this.isManualChecking = true;
            }
            return checkUpdates({ silentError: true })
                .then(function (response) {
                    self.hasChecked = true;
                    var data = response && response.data ? response.data : null;
                    if (data && data.success && data.updates) {
                        self.checkFailed = false;
                        self.errorMessage = null;
                        self.updateStatus = {
                            frontend: data.updates.Frontend || null,
                            backend: data.updates.Backend || null,
                        };
                        if (manual) {
                            var totalBehind = self.frontendBehind + self.backendBehind;
                            if (totalBehind > 0) {
                                self.$message.warning(
                                    self.$t("components.UpdateWatcher.messages.updates_summary", {
                                        frontend: self.frontendBehind,
                                        backend: self.backendBehind,
                                    })
                                );
                            } else {
                                self.$message.success(self.$t("components.UpdateWatcher.messages.is_up_to_date"));
                            }
                        }
                    } else {
                        self.checkFailed = true;
                        self.errorMessage = self.$t("components.UpdateWatcher.git_unavailable");
                        if (manual) {
                            self.$message.info(self.$t("components.UpdateWatcher.messages.git_unavailable_toast"));
                        }
                    }
                })
                .catch(function (error) {
                    self.hasChecked = true;
                    self.checkFailed = true;
                    self.errorMessage = self.$t("components.UpdateWatcher.git_unavailable");
                    console.error(error);
                    if (manual) {
                        self.$message.info(self.$t("components.UpdateWatcher.messages.check_unreachable"));
                    }
                })
                .then(function () {
                    if (manual) {
                        self.isManualChecking = false;
                    }
                });
        },
        checkRegistrationStatus: function () {
            var self = this;
            return checkRegistration({ silentError: true })
                .then(function (response) {
                    var data = response && response.data ? response.data : null;
                    if (data && data.success === false) {
                        var nextCount = (Number(self.registrationCheckCounter) || 0) + 1;
                        self.registrationCheckCounter = nextCount;
                        if (nextCount > 5) {
                            self.logoutUser();
                        } else {
                            var remainingMinutes = Math.max(15, (6 - nextCount) * 15);
                            self.$message.warning(
                                self.$t("components.UpdateWatcher.messages.registration_invalid", {
                                    minutes: remainingMinutes,
                                })
                            );
                        }
                    } else if (data && data.success === true) {
                        // Reset the counter if registration is valid
                        self.registrationCheckCounter = 0;
                    }
                })
                .catch(function (error) {
                    console.error("An error occurred while checking registration status", error);
                    var nextCount = (Number(self.registrationCheckCounter) || 0) + 1;
                    self.registrationCheckCounter = nextCount;
                    if (nextCount > 5) {
                        self.$message.error(self.$t("components.UpdateWatcher.messages.registration_errors"));
                    }
                });
        },
        startInteractiveGuide() {
            this.closePopover();
            if (this._guideTimer) {
                clearTimeout(this._guideTimer);
                this._guideTimer = null;
            }
            const currentPath = this.$route && this.$route.path ? this.$route.path : "";
            if (currentPath !== "/dashboard") {
                this.$router.push("/dashboard");
                this._guideTimer = setTimeout(() => {
                    this._guideTimer = null;
                    this.$root.$emit("pandora:start-guide");
                }, 250);
            } else {
                this.$root.$emit("pandora:start-guide");
            }
        },
        openAboutModal() {
            this.closePopover();
            this.$root.$emit("pandora:open-about");
        },
        navigateToAdminCenter() {
            this.closePopover();
            this.$router.push(this.isBehind ? "/admin/index?tab=system" : "/admin/index");
        },
        navigateToApiDocs() {
            this.closePopover();
            this.$router.push("/api/index");
        },
        navigateToSettings() {
            this.closePopover();
            this.$router.push(this.isGlobalAdmin ? "/settings/index?startIndex=1" : "/settings/index");
        },
        toggleServerTerminal() {
            this.closePopover();
            this.$store.commit("SET_TERMINAL_OPEN", !this.isTerminalOpen);
        },
        logoutUser() {
            this.$store
                .dispatch("userLogout")
                .then((status) => {
                    console.log("userLogout status: " + status);
                    if (status === true) {
                        // In order to re-instantiate the vue-router object to avoid bugs
                        location.reload();
                    }
                })
                .catch((error) => {
                    console.log(error);
                });
        },
    },
    mounted() {
        this._updatePoller = createVisibilityPoller({
            fn: () => this.fetchUpdates(false),
            interval: UPDATE_POLL_INTERVAL_MS,
            immediate: true,
        });
        this._registrationPoller = createVisibilityPoller({
            fn: () => this.checkRegistrationStatus(),
            interval: REGISTRATION_POLL_INTERVAL_MS,
            immediate: true,
        });
    },
    beforeDestroy() {
        if (this._guideTimer) {
            clearTimeout(this._guideTimer);
            this._guideTimer = null;
        }
        if (this._updatePoller) {
            this._updatePoller.stop();
            this._updatePoller = null;
        }
        if (this._registrationPoller) {
            this._registrationPoller.stop();
            this._registrationPoller = null;
        }
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.update-watcher {
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

.update-watcher-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    background: transparent;
    border: 0;
    padding: 0;
    margin: 0;
    border-radius: 8px;
    cursor: pointer;
    color: #e2e8f0;
    line-height: 1;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
        background-color: rgba(255, 255, 255, 0.09);
        color: #ffffff;
    }

    &.is-open {
        background-color: rgba(59, 130, 246, 0.22);
        color: #ffffff;
    }

    &:focus {
        outline: none;
    }

    &:focus-visible {
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.7);
    }
}

.update-watcher-icon {
    font-size: 18px;
    line-height: 1;
}

.status-dot {
    position: absolute;
    top: 5px;
    right: 5px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 1.5px solid #0f172a;
    background-color: #94a3b8;
    box-sizing: border-box;

    &.is-ok {
        background-color: #22c55e;
    }

    &.is-update {
        background-color: #f43f5e;
        animation: pandora-status-pulse 2s ease-in-out infinite;
    }

    &.is-online {
        background-color: #38bdf8;
    }

    &.is-checking {
        background-color: #94a3b8;
    }
}

@keyframes pandora-status-pulse {
    0%,
    100% {
        box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.65);
    }
    50% {
        box-shadow: 0 0 0 4px rgba(244, 63, 94, 0);
    }
}

@media only screen and (max-width: 767px) {
    .update-watcher-btn {
        width: 32px;
        height: 32px;
    }

    .update-watcher-icon {
        font-size: 17px;
    }

    .status-dot {
        top: 4px;
        right: 4px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .status-dot.is-update {
        animation: none;
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
.el-popover.pandora-system-popover {
    padding: 0;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background-color: #ffffff;
    box-shadow: 0 16px 38px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(15, 23, 42, 0.06);
    color: #0f172a;
    overflow: hidden;
    max-width: calc(100vw - 16px) !important;

    .popper__arrow {
        border-bottom-color: #e2e8f0 !important;
        &::after {
            border-bottom-color: #ffffff !important;
        }
    }

    .sys-pop__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 13px 14px 11px;
        border-bottom: 1px solid #f1f5f9;
        background: #ffffff;
    }

    .sys-pop__brand {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    .sys-pop__title {
        font-size: 13.5px;
        font-weight: 700;
        letter-spacing: 0.07em;
        color: #0f172a;
    }

    .sys-pop__version {
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        background-color: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 1px 7px;
        line-height: 1.45;
    }

    .sys-pop__status-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        white-space: nowrap;
        flex: 0 0 auto;

        .sys-pop__status-pill-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            flex: 0 0 auto;
        }

        &.is-ok {
            background-color: #dcfce7;
            color: #166534;
            .sys-pop__status-pill-dot {
                background-color: #22c55e;
            }
        }

        &.is-update {
            background-color: #ffe4e6;
            color: #be123c;
            .sys-pop__status-pill-dot {
                background-color: #f43f5e;
            }
        }

        &.is-online {
            background-color: #e0f2fe;
            color: #0369a1;
            .sys-pop__status-pill-dot {
                background-color: #0ea5e9;
            }
        }

        &.is-checking {
            background-color: #f1f5f9;
            color: #475569;
            .sys-pop__status-pill-dot {
                background-color: #94a3b8;
            }
        }
    }

    .sys-pop__telemetry {
        padding: 11px 14px 12px;
        background-color: #f8fafc;
    }

    .sys-pop__metric-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12.5px;
        margin-bottom: 7px;
    }

    .sys-pop__metric-label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: #475569;
        font-weight: 500;

        i {
            color: #64748b;
            font-size: 13px;
        }
    }

    .sys-pop__metric-value {
        display: inline-flex;
        align-items: baseline;
        gap: 5px;
        color: #0f172a;
        font-variant-numeric: tabular-nums;

        strong {
            font-weight: 700;
            font-size: 12.5px;
        }
    }

    .sys-pop__metric-sub {
        font-size: 11px;
        color: #64748b;
    }

    .sys-pop__git-rows {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 6px 8px;
        margin-bottom: 9px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 7px;
        font-size: 11.5px;
    }

    .sys-pop__git-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .sys-pop__git-label {
        color: #64748b;
        font-weight: 500;
    }

    .sys-pop__git-value {
        color: #15803d;
        font-weight: 600;

        &.is-behind {
            color: #be123c;
        }
    }

    .sys-pop__git-muted {
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.4;
        margin-bottom: 9px;
    }

    .sys-pop__check-btn {
        width: 100%;
        border-radius: 7px;
        border: 1px solid #cbd5e1;
        background-color: #ffffff;
        color: #1e293b;
        font-weight: 600;
        font-size: 12px;
        padding: 6px 12px;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        &:hover,
        &:focus {
            background-color: #eff6ff;
            border-color: #93c5fd;
            color: #1d4ed8;
        }
    }

    .sys-pop__divider {
        height: 1px;
        background-color: #e2e8f0;
        width: 100%;
    }

    .sys-pop__menu {
        display: flex;
        flex-direction: column;
        padding: 6px;
        background-color: #ffffff;
    }

    .sys-pop__item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 8px 10px;
        border: 0;
        background: transparent;
        border-radius: 7px;
        color: #1e293b;
        font-size: 13px;
        font-weight: 500;
        line-height: 1.3;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        box-sizing: border-box;
        transition: background-color 0.13s ease, color 0.13s ease;

        &:hover,
        &:focus {
            background-color: #f1f5f9;
            color: #0f172a;
            outline: none;

            .sys-pop__item-icon {
                color: #2563eb;
            }
        }
    }

    .sys-pop__item-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        flex: 0 0 18px;
        font-size: 15px;
        color: #64748b;
        transition: color 0.13s ease;

        .fa {
            font-size: 14px;
        }
    }

    .sys-pop__item-text {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .sys-pop__item-ext {
        flex: 0 0 auto;
        font-size: 11px;
        color: #94a3b8;
    }

    .sys-pop__item-badge {
        flex: 0 0 auto;
        font-size: 10.5px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 999px;
        line-height: 1.4;

        &.is-alert {
            background-color: #ffe4e6;
            color: #be123c;
        }

        &.is-live {
            background-color: #dbeafe;
            color: #1d4ed8;
        }
    }
}
</style>
