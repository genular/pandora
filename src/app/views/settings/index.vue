<template>
    <div class="app-container settings-container" v-loading="requestLoading" :element-loading-text="$t('globals.page_loading')">
        <header class="settings-page-header">
            <h2 class="settings-page-title">Account &amp; System Settings</h2>
            <p class="settings-page-subtitle">
                Manage your profile details, API configuration, diagnostic logs, and account controls.
            </p>
        </header>
        <el-row :gutter="16" class="settings-row">
            <!-- AVATAR -->
            <el-col :xs="24" :sm="24" :md="6" :lg="4" class="settings-col">
                <el-card class="box-card avatar-card">
                    <img :src="user_settings_server_address_backend + '/backend/user/avatar?id=' + user_id + '&size=256'" class="avatar-image" alt="User avatar" />
                    <div v-if="settingsForm.username || settingsForm.email" class="avatar-meta">
                        <div v-if="settingsForm.username" class="avatar-username" :title="settingsForm.username">{{ settingsForm.username }}</div>
                        <div v-if="settingsForm.email" class="avatar-email" :title="settingsForm.email">{{ settingsForm.email }}</div>
                    </div>
                </el-card>
            </el-col>
            <!-- ACTION BOXES -->
            <el-col :xs="24" :sm="24" :md="18" :lg="10" class="settings-col">
                <el-card ref="profileCard" class="box-card" :class="{ 'is-focused-section': highlightedSection === 0 }">
                    <div slot="header" class="clearfix settings-card-title">
                        <i class="el-icon-user settings-card-icon" aria-hidden="true"></i>
                        <span>{{ $t("views.settings.account_information.title") }} &amp; {{ $t("views.settings.profile_information.title") }}</span>
                    </div>
                    <div>
                        <el-form ref="settingsForm" :model="settingsForm" :label-position="isMobile ? 'top' : 'right'" :label-width="isMobile ? 'auto' : '155px'" size="small">
                            <!-- Account Information Section -->
                            <div class="settings-form-group">
                                <el-form-item :label="$t('views.settings.account_information.username')">
                                    <el-input name="username" type="text" prop="username" v-model="settingsForm.username" disabled></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.account_information.email_address')">
                                    <el-input name="email_address" type="text" prop="email" v-model="settingsForm.email" disabled></el-input>
                                </el-form-item>
                            </div>
                            <!-- Profile Information Section -->
                            <div class="settings-form-group settings-form-divider">
                                <el-form-item :label="$t('views.settings.profile_information.first_name')">
                                    <el-input name="first_name" type="text" prop="first_name" v-model="settingsForm.first_name"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.last_name')">
                                    <el-input name="last_name" type="text" prop="last_name" v-model="settingsForm.last_name"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.phone')">
                                    <el-input name="phone" type="text" prop="phone" v-model="settingsForm.phone"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.llm_api_key.title')">
                                    <el-input name="llm_api_key" type="text" prop="llm_api_key" v-model="settingsForm.llm_api_key"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.llm_api_endpoint.title')">
                                    <el-input name="llm_api_endpoint" type="text" prop="llm_api_endpoint" v-model="settingsForm.llm_api_endpoint"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.registration_key.title')">
                                    <div class="recovery-key-row">
                                        <el-input :maxlength="32" name="registration_key" type="text" prop="registration_key" v-model="settingsForm.registration_key"></el-input>
                                        <el-button size="small" plain icon="el-icon-document-copy" title="Copy recovery key" @click="copyRecoveryKey">Copy</el-button>
                                        <el-button size="small" plain icon="el-icon-refresh-right" title="Generate new unique 32-char recovery key" :loading="rotatingKey" @click="handleRotateRecoveryKey">Rotate</el-button>
                                    </div>
                                    <p v-if="isSharedRecoveryKey" class="recovery-key-warn">
                                        Shared registration codes cannot reset passwords. Click <strong>Rotate</strong> to generate a unique 32-character personal recovery key.
                                    </p>
                                </el-form-item>
                            </div>
                        </el-form>
                        <!-- Action Buttons -->
                        <div class="settings-card-actions">
                            <el-button size="medium" type="primary" class="settings-save-btn" :disabled="$config.name == 'production' && $config.isDemoServer == true" @click="updateProfile">
                                {{ $t("views.settings.profile_information.save_button") }}
                            </el-button>
                        </div>
                    </div>
                </el-card>
            </el-col>
            <!-- ACTION BOXES -->
            <el-col :xs="24" :sm="24" :md="24" :lg="10" class="settings-col">
                <el-card class="box-card">
                    <div slot="header" class="clearfix settings-card-title">
                        <i class="fa fa-key settings-card-icon" style="color: #0f766e;" aria-hidden="true"></i>
                        <span>Personal API Keys &amp; OpenAPI Reference</span>
                    </div>
                    <p class="settings-section-hint">
                        Generate, reveal, copy, or delete personal API keys (up to 10 per account) and explore live OpenAPI 3.0.3 documentation with interactive endpoint testing.
                    </p>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <el-button size="small" type="primary" plain icon="fa fa-key" @click="$router.push('/api/index')">
                            Manage API Keys
                        </el-button>
                        <el-button size="small" plain icon="fa fa-book" @click="$router.push('/api/index?tab=reference')">
                            OpenAPI Docs
                        </el-button>
                    </div>
                </el-card>
                <el-card v-if="isGlobalAdmin" ref="debugCard" class="box-card" :class="{ 'is-focused-section': highlightedSection === 1 }">
                    <div slot="header" class="clearfix settings-card-title">
                        <i class="fa fa-shield settings-card-icon" style="color: #2563eb;" aria-hidden="true"></i>
                        <span>Platform Administration &amp; Debugging</span>
                    </div>
                    <p class="settings-section-hint">
                        Manage users, roles, global SIMON queues, storage, ML catalogs, and audit logs in the Administration Center, or export diagnostic bundles.
                    </p>
                    <div style="margin-bottom: 10px;">
                        <el-button size="small" type="primary" icon="fa fa-shield" style="width: 100%; font-weight: 600;" @click="$router.push('/admin/index')">
                            Open Administration Center
                        </el-button>
                    </div>
                    <div class="debug-actions">
                        <el-button size="small" plain icon="el-icon-refresh" :disabled="$config.isDemoServer == true" @click="triggerSystemUpdate">Update</el-button>
                        <div class="debug-log-buttons">
                            <el-button size="small" plain icon="el-icon-download" :disabled="$config.isDemoServer == true" @click="generateSystemLogFile">System log file</el-button>
                            <el-button size="small" plain icon="el-icon-document" :disabled="$config.isDemoServer == true" @click="generateBrowserLogFile">Browser log file</el-button>
                        </div>
                    </div>
                </el-card>
                <el-card v-else ref="debugCard" class="box-card">
                    <div slot="header" class="clearfix settings-card-title">
                        <i class="el-icon-document settings-card-icon" aria-hidden="true"></i>
                        <span>Client Diagnostics</span>
                    </div>
                    <p class="settings-section-hint">
                        Export your local browser console diagnostic log if requested by your platform administrator.
                    </p>
                    <div class="debug-actions">
                        <el-button size="small" plain icon="el-icon-document" :disabled="$config.isDemoServer == true" @click="generateBrowserLogFile">Export browser log</el-button>
                    </div>
                </el-card>
                <el-card ref="dangerCard" class="box-card danger-card" :class="{ 'is-focused-section': highlightedSection === 2 }">
                    <div slot="header" class="clearfix settings-card-title is-danger">
                        <i class="el-icon-warning-outline settings-card-icon" aria-hidden="true"></i>
                        <span>{{ $t("views.settings.danger_area.title") }}</span>
                    </div>
                    <p class="settings-danger-hint">
                        Deleting your account is permanent and cannot be undone. All associated profile settings and personal workspace data will be removed.
                    </p>
                    <div class="settings-card-actions">
                        <el-button size="small" type="danger" plain icon="el-icon-delete" :disabled="$config.name == 'production' && $config.isDemoServer == true" @click="deleteAccount">
                            {{ $t("views.settings.danger_area.delete_button") }}
                        </el-button>
                    </div>
                </el-card>
            </el-col>
        </el-row>
        <footer class="settings-version-footer">
            <span>PANDORA {{ packageVersion }} ({{ packageEnviroment }})</span>
            <span class="footer-sep" aria-hidden="true">&middot;</span>
            <span>Developed by the <a href="https://atomic-lab.org" target="_blank" rel="noopener noreferrer">aTomic Lab</a></span>
        </footer>
    </div>
</template>
<script>
import { mapGetters } from "vuex";
import {
    userDetials as ApiBackendUserDetails,
    systemUpdate as ApiSystemUpdate,
    generateSystemLogFileDownloadLink as ApiGenerateSystemLogFileDownloadLink,
    updateUserProfile,
    rotatePersonalRecoveryKey
} from "@/api/backend";
import { downloadItemsTemplate } from "@/utils/templates.js";
import { safeSerializeForLog } from "@/utils/helpers";
import { downloadTextBlob } from "@/utils/plotMedia";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "UserSettings",
    mixins: [responsiveMixin],
    props: {
        startIndex: {
            default: 0,
            type: [Number, String],
        },
    },
    components: {},
    data() {
        return {
            requestLoading: false,
            rotatingKey: false,
            highlightedSection: null,
            settingsForm: {
                username: null,
                email_status: null,
                created: null,
                first_name: null,
                last_name: null,
                email: null,
                phone: null,
                llm_api_key: null,
                llm_api_endpoint: null,
                registration_key: null,
                profile_picture: null,
                account_type: null,
                oid: null,
            },
        };
    },
    mounted() {
        console.log("mounted: settings");

        if (this.settingsForm.username === null) {
            this.getUserDetails();
        }
        this.applyStartIndex();
    },
    beforeDestroy() {
        if (this._reloadTimer) {
            clearTimeout(this._reloadTimer);
            this._reloadTimer = null;
        }
        if (this._highlightTimer) {
            clearTimeout(this._highlightTimer);
            this._highlightTimer = null;
        }
    },
    watch: {
        "$route.query.startIndex": function () {
            this.applyStartIndex();
        },
        startIndex: function () {
            this.applyStartIndex();
        },
    },
    computed: {
        ...mapGetters(["packageVersion", "packageEnviroment", "user_id", "user_role", "user_settings_server_address_backend"]),
        isGlobalAdmin() {
            return parseInt(this.user_role, 10) === 1;
        },
        isSharedRecoveryKey() {
            var rk = this.settingsForm && this.settingsForm.registration_key ? String(this.settingsForm.registration_key).trim() : "";
            return !rk || rk.toLowerCase() === "atomiclab" || rk.length < 16;
        },
        systemUpdate: {
            get() {
                return this.$store.getters.systemUpdate;
            },
            set(value) {
                this.$store.dispatch("setSystemUpdate", value);
            },
        },
    },
    methods: {
        applyStartIndex() {
            const rawQuery = this.$route && this.$route.query ? this.$route.query.startIndex : undefined;
            if (typeof rawQuery === "undefined" && (this.startIndex === 0 || this.startIndex === "0" || !this.startIndex)) {
                return;
            }
            const parsed = parseInt(typeof rawQuery !== "undefined" ? rawQuery : this.startIndex, 10);
            if (!isFinite(parsed) || parsed < 0 || parsed > 2) {
                return;
            }
            const refMap = {
                0: "profileCard",
                1: "debugCard",
                2: "dangerCard",
            };
            this.$nextTick(() => {
                const targetComp = this.$refs[refMap[parsed]];
                const el = targetComp && targetComp.$el ? targetComp.$el : targetComp;
                if (el && typeof el.scrollIntoView === "function") {
                    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }
                if (parsed > 0) {
                    this.highlightedSection = parsed;
                    if (this._highlightTimer) {
                        clearTimeout(this._highlightTimer);
                    }
                    this._highlightTimer = setTimeout(() => {
                        this.highlightedSection = null;
                        this._highlightTimer = null;
                    }, 2200);
                }
            });
        },
        downloadText(filename, text, type = "text/plain;charset=utf-8") {
            downloadTextBlob(text, filename, type);
        },
        getUserDetails() {
            this.requestLoading = true;
            ApiBackendUserDetails()
                .then((response) => {
                    if (response && response.data && response.data.success === true) {
                        this.settingsForm = response.data.message;
                    } else {
                        console.log("Could not get user details. Please try again later.");
                    }
                    this.requestLoading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.requestLoading = false;
                });
        },
        deleteAccount() {
            this.$message({
                type: "info",
                message: "Not available in this version",
            });
        },
        copyRecoveryKey() {
            var rk = this.settingsForm && this.settingsForm.registration_key ? String(this.settingsForm.registration_key) : "";
            if (!rk) {
                return;
            }
            if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard.writeText(rk).then(() => {
                    this.$message.success("Recovery key copied to clipboard.");
                });
            } else {
                var ta = document.createElement("textarea");
                ta.value = rk;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
                this.$message.success("Recovery key copied to clipboard.");
            }
        },
        handleRotateRecoveryKey() {
            this.$confirm(
                "Generate a new unique 32-character personal recovery key? Your previous recovery key will stop working for password recovery.",
                "Rotate Personal Recovery Key",
                {
                    confirmButtonText: "Generate Key",
                    cancelButtonText: "Cancel",
                    type: "warning",
                }
            )
                .then(() => {
                    this.rotatingKey = true;
                    rotatePersonalRecoveryKey()
                        .then((response) => {
                            this.rotatingKey = false;
                            if (response && response.data && response.data.success && response.data.recovery_key) {
                                this.settingsForm.registration_key = response.data.recovery_key;
                                this.$message.success("New personal recovery key generated. Please copy and save it in a safe place.");
                            } else {
                                this.$message.error("Could not rotate recovery key.");
                            }
                        })
                        .catch(() => {
                            this.rotatingKey = false;
                            this.$message.error("Could not rotate recovery key.");
                        });
                })
                .catch(() => {});
        },
        async updateProfile() {
            try {
                this.requestLoading = true;

                // Call updateUserProfile API function with form data
                const response = await updateUserProfile({
                    first_name: this.settingsForm.first_name,
                    last_name: this.settingsForm.last_name,
                    phone: this.settingsForm.phone,
                    llm_api_key: this.settingsForm.llm_api_key,
                    llm_api_endpoint: this.settingsForm.llm_api_endpoint,
                    registration_key: this.settingsForm.registration_key
                });

                // Handle response
                if (response && response.data && response.data.success) {
                    this.$message({
                        type: "success",
                        message: "Profile updated successfully!",
                    });
                } else {
                    this.$message({
                        type: "error",
                        message: "Failed to update profile: " + (response && response.data ? response.data.message : "Unknown error"),
                    });
                }
            } catch (error) {
                console.error("Error updating profile:", error);
                this.$message({
                    type: "error",
                    message: "An error occurred while updating your profile.",
                });
            } finally {
                this.requestLoading = false;
            }
        },
        generateSystemLogFile() {
            this.requestLoading = true;
            ApiGenerateSystemLogFileDownloadLink({})
                .then((response) => {
                    if (
                        response &&
                        response.data &&
                        response.data.success === true &&
                        Array.isArray(response.data.message) &&
                        response.data.message.length > 0
                    ) {
                        this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                            dangerouslyUseHTMLString: true,
                            callback: () => {},
                        });
                    } else {
                        this.$message({
                            type: "error",
                            message:
                                (response && response.data && typeof response.data.message === "string" && response.data.message) ||
                                (this.$te("views.settings.messages.system_log_empty")
                                    ? this.$t("views.settings.messages.system_log_empty")
                                    : "Could not generate system log file or no log files were returned."),
                        });
                    }
                    this.requestLoading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.requestLoading = false;
                    this.$message({
                        type: "error",
                        message: this.$te("views.settings.messages.system_log_error")
                            ? this.$t("views.settings.messages.system_log_error")
                            : "Failed to generate system log file. Please try again later.",
                    });
                });
        },
        generateBrowserLogFile() {
            if (typeof console.everything !== "undefined") {
                if (console.everything.length > 0) {
                    try {
                        const serialized = safeSerializeForLog(console.everything, 4, 4000);
                        const browserLog = JSON.stringify(serialized, null, 2);
                        this.downloadText("browser.log", browserLog, "application/json;charset=utf-8");
                    } catch (err) {
                        console.error("Failed to serialize browser log:", err);
                        this.$message({
                            type: "error",
                            message: this.$te("views.settings.messages.browser_log_error")
                                ? this.$t("views.settings.messages.browser_log_error")
                                : "Failed to export browser log.",
                        });
                    }
                } else {
                    this.$message({
                        type: "info",
                        message: "Browser log is empty",
                    });
                }
            } else {
                this.$message({
                    type: "info",
                    message: "not found",
                });
            }
        },
        triggerSystemUpdate() {
            this.$confirm(
                    "This operation can permanently destroy all your data and settings. The process may take a few minutes.",
                    "Update PANDORA to the latest version?", {
                        confirmButtonText: "OK",
                        cancelButtonText: "Cancel",
                        type: "warning",
                    }
                )
                .then(() => {
                    this.systemUpdate = true;

                    ApiSystemUpdate()
                        .then(response => {
                            const ok = Boolean(response && response.data && response.data.success === true);
                            this.$message({
                                type: ok ? "success" : "error",
                                message: (response && response.data && response.data.message) || (ok ? "System updated successfully." : "System update failed."),
                            });
                            this.systemUpdate = false;
                            if (this._reloadTimer) {
                                clearTimeout(this._reloadTimer);
                            }
                            // refresh page with 3 seconds timeout
                            this._reloadTimer = setTimeout(() => {
                                this._reloadTimer = null;
                                window.location.reload();
                            }, 3000);
                        })
                        .catch(error => {
                            // Handle any errors that occur during the update process
                            console.error("System update failed:", error);

                            this.$message({
                                type: "error",
                                message: "System update failed.",
                            });
                            this.systemUpdate = false;
                        });
                })
                .catch(() => {
                    // This block is executed if the user cancels the update
                    this.$message({
                        type: "info",
                        message: "Update canceled",
                    });
                });
        }

    }
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.settings-container {
    .settings-page-header {
        margin-bottom: 14px;
        padding: 2px 2px 0;
    }

    .settings-page-title {
        margin: 0;
        font-size: 19px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
        letter-spacing: -0.015em;
    }

    .settings-page-subtitle {
        margin: 3px 0 0;
        font-size: 13px;
        line-height: 1.45;
        color: #64748b;
    }

    .settings-col {
        margin-bottom: 16px;
    }

    .box-card {
        border-radius: 12px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04) !important;
        overflow: hidden;
        transition: border-color 0.25s ease, box-shadow 0.25s ease;

        /deep/ .el-card__header {
            padding: 12px 16px;
            background: #ffffff;
            border-bottom: 1px solid #f1f5f9;
        }

        /deep/ .el-card__body {
            padding: 16px;
        }

        &.is-focused-section {
            border-color: #3b82f6;
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18) !important;
        }
    }

    .settings-card-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;

        .settings-card-icon {
            font-size: 15px;
            color: #475569;
        }

        &.is-danger {
            color: #991b1b;

            .settings-card-icon {
                color: #dc2626;
            }
        }
    }

    .settings-form-divider {
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid #f1f5f9;
    }

    .recovery-key-row {
        display: flex;
        align-items: center;
        gap: 6px;

        .el-input {
            flex: 1 1 auto;
        }
    }

    .recovery-key-warn {
        margin: 6px 0 0;
        font-size: 11.5px;
        line-height: 1.4;
        color: #b45309;
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: 6px;
        padding: 6px 8px;
    }

    .settings-save-btn {
        background-color: #0f172a;
        border-color: #0f172a;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #1e293b;
            border-color: #1e293b;
        }

        &.is-disabled,
        &.is-disabled:hover {
            background-color: #94a3b8;
            border-color: #94a3b8;
        }
    }

    .settings-section-hint {
        margin: 0 0 14px;
        font-size: 12.5px;
        line-height: 1.5;
        color: #64748b;
    }

    .danger-card {
        margin-top: 16px;
        background: #f8fafc;
        border-color: #fecaca;

        /deep/ .el-card__header {
            background: #fef2f2;
            border-bottom-color: #fecaca;
        }

        /deep/ .el-card__body {
            background: #f8fafc;
        }
    }

    .settings-danger-hint {
        margin: 0 0 12px;
        font-size: 12.5px;
        line-height: 1.5;
        color: #475569;
    }

    .avatar-card {
        text-align: center;
    }

    .avatar-image {
        display: block;
        margin: 0 auto;
        width: 100%;
        max-width: 168px;
        height: auto;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
    }

    .avatar-meta {
        margin-top: 10px;
        min-width: 0;
    }

    .avatar-username {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .avatar-email {
        margin-top: 2px;
        font-size: 11.5px;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .settings-card-actions {
        text-align: right;
        margin-top: 12px;
    }

    .debug-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .debug-log-buttons {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
        }

        .el-button {
            margin-left: 0 !important;
        }
    }

    .settings-version-footer {
        margin-top: 8px;
        padding: 12px 4px calc(10px + env(safe-area-inset-bottom));
        border-top: 1px solid #e2e8f0;
        color: #64748b;
        font-size: 12px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        line-height: 1.45;

        .footer-sep {
            color: #cbd5e1;
        }

        a {
            color: #2563eb;
            font-weight: 500;
            text-decoration: underline;
            text-underline-offset: 2px;

            &:hover,
            &:focus {
                color: #1d4ed8;
            }
        }
    }
}

@media (max-width: 1023px) {
    .settings-container {
        .settings-version-footer {
            justify-content: center;
            text-align: center;
        }
    }
}

@media (max-width: 767px) {
    .settings-container {
        .settings-page-title {
            font-size: 17px;
        }

        .settings-page-subtitle {
            font-size: 12px;
        }

        .box-card {
            border-radius: 10px;

            /deep/ .el-card__header {
                padding: 10px 13px;
            }

            /deep/ .el-card__body {
                padding: 12px 13px;
            }
        }

        .avatar-image {
            max-width: 112px;
        }

        .settings-card-actions .el-button {
            width: 100%;
        }

        .debug-actions {
            flex-direction: column;
            align-items: stretch;

            .debug-log-buttons {
                flex-direction: column;
            }

            .el-button {
                width: 100%;
            }
        }
    }
}

@media (prefers-reduced-motion: reduce) {
    .settings-container .box-card {
        transition: none !important;
    }
}
</style>
