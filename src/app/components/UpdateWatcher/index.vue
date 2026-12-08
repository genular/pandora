<!-- src/app/components/UpdateWatcher/index.vue -->
<template>
    <div class="update-watcher">
        <button
            type="button"
            class="update-watcher-btn"
            :class="{ 'is-clickable': isBehind || checkFailed }"
            :title="statusLabel"
            :aria-label="statusLabel"
            @click="handleTriggerClick"
        >
            <i v-if="isBehind" class="el-icon-warning icon-needs-updating" aria-hidden="true"></i>
            <i v-else-if="!hasChecked || checkFailed" class="el-icon-info icon-status-unknown" aria-hidden="true"></i>
            <i v-else class="el-icon-success icon-up-to-date" aria-hidden="true"></i>
        </button>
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
                    ((this.updateStatus.frontend && this.updateStatus.frontend.behindBy > 0) ||
                        (this.updateStatus.backend && this.updateStatus.backend.behindBy > 0))
            );
        },
        statusLabel() {
            if (this.isBehind) {
                return this.$te("components.UpdateWatcher.updates_available")
                    ? this.$t("components.UpdateWatcher.updates_available")
                    : "Updates available — click to open Settings";
            }
            if (!this.hasChecked) {
                return this.$te("components.UpdateWatcher.checking")
                    ? this.$t("components.UpdateWatcher.checking")
                    : "Checking update status...";
            }
            if (this.checkFailed) {
                return this.$te("components.UpdateWatcher.unavailable")
                    ? this.$t("components.UpdateWatcher.unavailable")
                    : "Update status unavailable — click to retry";
            }
            return this.$te("components.UpdateWatcher.up_to_date")
                ? this.$t("components.UpdateWatcher.up_to_date")
                : "Up-to-date with the master branch";
        },
    },
    created() {
        this._updatePoller = null;
        this._registrationPoller = null;
    },
    methods: {
        handleTriggerClick() {
            if (this.isBehind) {
                this.navigateToSettings();
            } else if (this.checkFailed && this._updatePoller) {
                this._updatePoller.trigger();
            }
        },
        fetchUpdates() {
            return checkUpdates({ silentError: true })
                .then((response) => {
                    this.hasChecked = true;
                    const data = response && response.data ? response.data : null;
                    if (data && data.success && data.updates) {
                        this.checkFailed = false;
                        this.errorMessage = null;
                        this.updateStatus = {
                            frontend: data.updates.Frontend || null,
                            backend: data.updates.Backend || null,
                        };
                    } else {
                        this.checkFailed = true;
                        this.errorMessage = "Failed to fetch update status";
                    }
                })
                .catch((error) => {
                    this.hasChecked = true;
                    this.checkFailed = true;
                    this.errorMessage = "An error occurred while checking for updates";
                    console.error(error);
                });
        },
        checkRegistrationStatus() {
            return checkRegistration({ silentError: true })
                .then((response) => {
                    const data = response && response.data ? response.data : null;
                    if (data && data.success === false) {
                        const nextCount = (Number(this.registrationCheckCounter) || 0) + 1;
                        this.registrationCheckCounter = nextCount;
                        if (nextCount > 5) {
                            this.logoutUser();
                        } else {
                            const remainingMinutes = Math.max(15, (6 - nextCount) * 15);
                            this.$message.warning(
                                "Your registration key is invalid. Please update it in Settings within " +
                                    remainingMinutes +
                                    " minutes to avoid being signed out."
                            );
                        }
                    } else if (data && data.success === true) {
                        // Reset the counter if registration is valid
                        this.registrationCheckCounter = 0;
                    }
                })
                .catch((error) => {
                    console.error("An error occurred while checking registration status", error);
                    const nextCount = (Number(this.registrationCheckCounter) || 0) + 1;
                    this.registrationCheckCounter = nextCount;
                    if (nextCount > 5) {
                        this.$message.error("Repeated errors connecting to the registration server.");
                    }
                });
        },
        navigateToSettings() {
            this.$router.push("/settings/index?startIndex=1");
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
            fn: () => this.fetchUpdates(),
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
<style scoped>
.update-watcher {
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

.update-watcher-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: 0;
    padding: 4px;
    margin: 0;
    border-radius: 4px;
    cursor: default;
    line-height: 1;
}

.update-watcher-btn.is-clickable {
    cursor: pointer;
}

.update-watcher-btn:focus {
    outline: 2px solid #e4d04d;
    outline-offset: 1px;
}

.icon-status-unknown {
    vertical-align: middle;
    font-size: 19px;
    text-align: center;
    color: #909399;
}

.icon-up-to-date {
    vertical-align: middle;
    font-size: 20px;
    text-align: center;
    color: #67c23a;
}

.icon-needs-updating {
    vertical-align: middle;
    font-size: 20px;
    text-align: center;
    color: #ff4d4f;
    animation: blink-animation 3s ease-in-out infinite;
}

@keyframes blink-animation {
    0%,
    100% {
        opacity: 1;
    }

    50% {
        opacity: 0.4;
    }
}

@media (prefers-reduced-motion: reduce) {
    .icon-needs-updating {
        animation: none;
    }
}
</style>
