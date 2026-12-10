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
                            </div>
                            <!-- AI Assistant & Interpretation Section -->
                            <div class="settings-form-group settings-form-divider ai-provider-section">
                                <div class="ai-provider-header">
                                    <div class="ai-provider-title">
                                        <i class="el-icon-cpu ai-provider-title-icon" aria-hidden="true"></i>
                                        <span>AI Assistant &amp; Interpretation</span>
                                    </div>
                                    <el-button
                                        v-if="showAgyApiOption"
                                        type="text"
                                        size="mini"
                                        icon="el-icon-refresh"
                                        class="ai-provider-refresh-btn"
                                        :loading="assistantStatusLoading"
                                        title="Refresh local agy-api status"
                                        aria-label="Refresh local agy-api status"
                                        @click="loadAssistantStatus(true)"
                                    >
                                        Refresh
                                    </el-button>
                                </div>
                                <div
                                    v-if="showAgyApiOption"
                                    class="ai-provider-cards"
                                    role="radiogroup"
                                    aria-label="AI Assistant Backend"
                                >
                                    <button
                                        ref="providerCardAgy"
                                        type="button"
                                        role="radio"
                                        class="ai-provider-card"
                                        :class="{ 'is-selected': isAgyApiSelected }"
                                        :aria-checked="isAgyApiSelected ? 'true' : 'false'"
                                        :tabindex="isAgyApiSelected ? 0 : -1"
                                        @click="selectLlmProvider('agy_api')"
                                        @keydown="onProviderKeydown($event, 'agy_api')"
                                    >
                                        <span class="ai-provider-card-top">
                                            <span class="ai-provider-card-name">Local agy-api (Host)</span>
                                            <span class="ai-provider-radio-dot" aria-hidden="true"></span>
                                        </span>
                                        <span class="ai-provider-badges">
                                            <span
                                                class="ai-status-pill"
                                                :class="agyApiInfo && agyApiInfo.running ? 'is-online' : 'is-offline'"
                                            >
                                                <span class="ai-status-dot" aria-hidden="true"></span>
                                                <span>{{ agyApiOnlineLabel }}</span>
                                            </span>
                                            <span
                                                v-if="agyApiInfo && agyApiInfo.read_only"
                                                class="ai-meta-tag"
                                            >
                                                Read-only sandbox
                                            </span>
                                        </span>
                                    </button>
                                    <button
                                        ref="providerCardApi"
                                        type="button"
                                        role="radio"
                                        class="ai-provider-card"
                                        :class="{ 'is-selected': !isAgyApiSelected }"
                                        :aria-checked="!isAgyApiSelected ? 'true' : 'false'"
                                        :tabindex="!isAgyApiSelected ? 0 : -1"
                                        @click="selectLlmProvider('api')"
                                        @keydown="onProviderKeydown($event, 'api')"
                                    >
                                        <span class="ai-provider-card-top">
                                            <span class="ai-provider-card-name">External API</span>
                                            <span class="ai-provider-radio-dot" aria-hidden="true"></span>
                                        </span>
                                        <span class="ai-provider-card-desc">
                                            OpenAI-compatible HTTPS endpoint &amp; personal key
                                        </span>
                                    </button>
                                </div>
                                <p v-if="showAgyApiOption && agyApiInfo && !agyApiInfo.running" class="ai-provider-offline-hint">
                                    Start host service: <code>sudo systemctl start agy-api</code>
                                </p>
                                <div v-if="agyApiUnavailableWarning" class="ai-provider-warning" role="alert">
                                    <div class="ai-provider-warning-text">
                                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                        <span>Local <code>agy-api</code> is currently unavailable on this host or not enabled for your account. Switch back to External API to continue using AI features.</span>
                                    </div>
                                    <el-button size="mini" plain class="ai-provider-warning-btn" @click="selectLlmProvider('api')">
                                        Switch to External API
                                    </el-button>
                                </div>
                                <el-form-item label="Model" class="ai-model-form-item">
                                    <el-select
                                        v-if="isAgyApiSelected && showAgyApiOption"
                                        key="agy-model-select"
                                        v-model="settingsForm.llm_model"
                                        filterable
                                        clearable
                                        :placeholder="agyModelPlaceholder"
                                        style="width: 100%;"
                                    >
                                        <el-option
                                            v-for="item in agyApiModels"
                                            :key="item.id"
                                            :label="item.label || item.id"
                                            :value="item.id"
                                        ></el-option>
                                    </el-select>
                                    <el-select
                                        v-else
                                        key="api-model-select"
                                        v-model="settingsForm.llm_model"
                                        filterable
                                        allow-create
                                        default-first-option
                                        clearable
                                        :placeholder="'Default (' + defaultApiModel + ')'"
                                        style="width: 100%;"
                                    >
                                        <el-option
                                            v-for="preset in apiModelPresets"
                                            :key="preset"
                                            :label="preset"
                                            :value="preset"
                                        ></el-option>
                                    </el-select>
                                </el-form-item>
                                <div v-if="isAgyApiSelected" class="ai-local-credentials-note">
                                    <i class="el-icon-lock ai-local-note-icon" aria-hidden="true"></i>
                                    <span>
                                        No external API key or endpoint is needed while using local <code>agy-api</code>.
                                        <template v-if="hasLlmKey">
                                            Your saved encrypted key<template v-if="llmApiKeyHint"> ({{ llmApiKeyHint }})</template> remains securely stored untouched.
                                        </template>
                                    </span>
                                </div>
                                <template v-else>
                                    <el-form-item :label="$t('views.settings.profile_information.llm_api_key.title')">
                                        <el-input
                                            name="llm_api_key"
                                            type="password"
                                            show-password
                                            autocomplete="new-password"
                                            prop="llm_api_key"
                                            v-model="settingsForm.llm_api_key"
                                            :disabled="clearLlmKey"
                                            :placeholder="llmApiKeyPlaceholder"
                                        ></el-input>
                                        <el-checkbox v-if="hasLlmKey" v-model="clearLlmKey" class="llm-key-clear-toggle" @change="onClearLlmKeyChange">
                                            Remove saved API key
                                        </el-checkbox>
                                    </el-form-item>
                                    <el-form-item :label="$t('views.settings.profile_information.llm_api_endpoint.title')">
                                        <el-input name="llm_api_endpoint" type="text" prop="llm_api_endpoint" v-model="settingsForm.llm_api_endpoint"></el-input>
                                    </el-form-item>
                                </template>
                            </div>
                            <!-- Recovery Key Section -->
                            <div class="settings-form-group settings-form-divider">
                                <el-form-item :label="$t('views.settings.profile_information.registration_key.title')">
                                    <div class="recovery-key-row">
                                        <el-input
                                            name="registration_key"
                                            type="text"
                                            readonly
                                            :value="recoveryKeyDisplay"
                                            placeholder="No personal recovery key configured"
                                        ></el-input>
                                        <el-button size="small" plain icon="el-icon-refresh-right" title="Generate new unique 32-char recovery key" :loading="rotatingKey" @click="handleRotateRecoveryKey">Rotate</el-button>
                                    </div>
                                    <p v-if="showMissingRecoveryKeyWarn" class="recovery-key-warn">
                                        No personal recovery key is configured. Click <strong>Rotate</strong> to generate a unique 32-character recovery key for password recovery.
                                    </p>
                                </el-form-item>
                            </div>
                        </el-form>
                        <!-- Action Buttons -->
                        <div class="settings-card-actions settings-profile-actions">
                            <el-button size="medium" plain icon="el-icon-chat-dot-round" class="settings-open-ai-btn" @click="openAiAssistant">
                                Open AI Assistant
                            </el-button>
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
        <el-dialog
            title="Save Your New Recovery Key"
            :visible.sync="recoveryKeyDialogVisible"
            width="480px"
            :close-on-click-modal="false"
            @close="clearOneTimeRecoveryKey"
        >
            <el-alert
                title="This recovery key is shown only once. Copy and store it in a secure location before closing this dialog."
                type="warning"
                :closable="false"
                show-icon
                style="margin-bottom: 14px;"
            ></el-alert>
            <div class="recovery-key-row">
                <el-input
                    type="text"
                    readonly
                    :value="oneTimeRecoveryKey"
                    class="recovery-key-once-input"
                ></el-input>
                <el-button size="small" type="primary" icon="el-icon-document-copy" @click="copyRecoveryKey">Copy</el-button>
            </div>
            <span slot="footer" class="dialog-footer">
                <el-button type="primary" size="small" @click="recoveryKeyDialogVisible = false">I have saved this key</el-button>
            </span>
        </el-dialog>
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
    rotatePersonalRecoveryKey,
    fetchAssistantStatus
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
            hasRecoveryKey: false,
            hasLlmKey: false,
            llmApiKeyHint: "",
            clearLlmKey: false,
            assistantStatusLoading: false,
            assistantStatus: null,
            defaultApiModel: "gpt-4o-mini-2024-07-18",
            apiModelPresets: ["gpt-4o-mini-2024-07-18", "gpt-4o", "gpt-4.1-mini"],
            draftModelsByProvider: {
                api: "",
                agy_api: "",
            },
            originalEmail: "",
            oneTimeRecoveryKey: "",
            recoveryKeyDialogVisible: false,
            settingsForm: {
                username: null,
                email_status: null,
                created: null,
                first_name: null,
                last_name: null,
                email: null,
                phone: null,
                llm_provider: "api",
                llm_model: "",
                llm_api_key: "",
                llm_api_endpoint: null,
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
        this.loadAssistantStatus(false);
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
        recoveryKeyDisplay() {
            return this.hasRecoveryKey ? "Configured (hidden for security)" : "";
        },
        showMissingRecoveryKeyWarn() {
            return this.settingsForm && this.settingsForm.username !== null && !this.hasRecoveryKey;
        },
        llmApiKeyPlaceholder() {
            if (this.clearLlmKey) {
                return "Will be removed when you save";
            }
            if (this.hasLlmKey) {
                return this.llmApiKeyHint
                    ? "Saved (" + this.llmApiKeyHint + ") — leave blank to keep"
                    : "Saved (hidden) — leave blank to keep";
            }
            return "Enter API key";
        },
        agyApiInfo() {
            return this.assistantStatus && this.assistantStatus.agy_api ? this.assistantStatus.agy_api : null;
        },
        showAgyApiOption() {
            return Boolean(this.agyApiInfo && this.agyApiInfo.available && this.agyApiInfo.allowed_for_user);
        },
        isAgyApiSelected() {
            return this.settingsForm.llm_provider === "agy_api";
        },
        agyApiUnavailableWarning() {
            return this.isAgyApiSelected && this.assistantStatus !== null && !this.showAgyApiOption;
        },
        agyApiModels() {
            return this.agyApiInfo && Array.isArray(this.agyApiInfo.models) ? this.agyApiInfo.models : [];
        },
        agyApiOnlineLabel() {
            if (!this.agyApiInfo || !this.agyApiInfo.running) {
                return "Installed — service offline";
            }
            var workers = typeof this.agyApiInfo.healthy_workers === "number" ? this.agyApiInfo.healthy_workers : 0;
            var modelCount = this.agyApiModels.length;
            return "Online \u00b7 " + workers + "w \u00b7 " + modelCount + " models";
        },
        agyModelPlaceholder() {
            var serverDefault =
                this.agyApiInfo && typeof this.agyApiInfo.default_model === "string" && this.agyApiInfo.default_model.trim() !== ""
                    ? this.agyApiInfo.default_model.trim()
                    : "";
            return serverDefault ? "Server default (" + serverDefault + ")" : "Server default";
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
        loadAssistantStatus(forceRefresh) {
            var isRefresh = forceRefresh === true;
            var params = isRefresh ? { refresh: 1 } : {};
            this.assistantStatusLoading = true;
            return fetchAssistantStatus(params, { silentError: true })
                .then((response) => {
                    if (response && response.data && response.data.success === true && response.data.message) {
                        var msg = response.data.message;
                        this.assistantStatus = msg;
                        if (typeof msg.default_api_model === "string" && msg.default_api_model.trim() !== "") {
                            this.defaultApiModel = msg.default_api_model.trim();
                        }
                    } else if (isRefresh) {
                        this.$message.warning("Could not refresh AI assistant status.");
                    }
                })
                .catch(() => {
                    if (isRefresh) {
                        this.$message.warning("Could not refresh AI assistant status.");
                    }
                })
                .then(() => {
                    this.assistantStatusLoading = false;
                });
        },
        selectLlmProvider(provider) {
            var next = provider === "agy_api" ? "agy_api" : "api";
            var current = this.settingsForm.llm_provider === "agy_api" ? "agy_api" : "api";
            if (next === current) {
                return;
            }
            this.draftModelsByProvider[current] =
                typeof this.settingsForm.llm_model === "string" ? this.settingsForm.llm_model.trim() : "";
            this.settingsForm.llm_provider = next;
            this.settingsForm.llm_model = this.draftModelsByProvider[next] || "";
        },
        onProviderKeydown(event, currentProvider) {
            if (!event) {
                return;
            }
            var key = event.key;
            if (key === "ArrowRight" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowUp") {
                event.preventDefault();
                var next = currentProvider === "agy_api" ? "api" : "agy_api";
                this.selectLlmProvider(next);
                var targetRef = next === "agy_api" ? this.$refs.providerCardAgy : this.$refs.providerCardApi;
                if (targetRef && typeof targetRef.focus === "function") {
                    targetRef.focus();
                }
            } else if (key === "Enter" || key === " " || key === "Spacebar") {
                event.preventDefault();
                this.selectLlmProvider(currentProvider);
            }
        },
        openAiAssistant() {
            var isCompact = typeof window !== "undefined" ? window.innerWidth < 1024 : false;
            this.$store.dispatch("openAssistantPanel", { isCompact: isCompact });
        },
        getUserDetails() {
            this.requestLoading = true;
            ApiBackendUserDetails()
                .then((response) => {
                    if (response && response.data && response.data.success === true && response.data.message) {
                        var msg = response.data.message;
                        var normalizedProvider = msg.llm_provider === "agy_api" ? "agy_api" : "api";
                        var normalizedModel = typeof msg.llm_model === "string" ? msg.llm_model.trim() : "";
                        this.settingsForm = Object.assign({}, this.settingsForm, {
                            username: typeof msg.username !== "undefined" ? msg.username : null,
                            email_status: typeof msg.email_status !== "undefined" ? msg.email_status : null,
                            created: typeof msg.created !== "undefined" ? msg.created : null,
                            first_name: typeof msg.first_name !== "undefined" ? msg.first_name : null,
                            last_name: typeof msg.last_name !== "undefined" ? msg.last_name : null,
                            email: typeof msg.email !== "undefined" ? msg.email : null,
                            phone: typeof msg.phone !== "undefined" ? msg.phone : null,
                            llm_provider: normalizedProvider,
                            llm_model: normalizedModel,
                            llm_api_key: "",
                            llm_api_endpoint: typeof msg.llm_api_endpoint !== "undefined" ? msg.llm_api_endpoint : null,
                            profile_picture: typeof msg.profile_picture !== "undefined" ? msg.profile_picture : null,
                            account_type: typeof msg.account_type !== "undefined" ? msg.account_type : null,
                            oid: typeof msg.oid !== "undefined" ? msg.oid : null,
                        });
                        this.draftModelsByProvider = {
                            api: normalizedProvider === "api" ? normalizedModel : "",
                            agy_api: normalizedProvider === "agy_api" ? normalizedModel : "",
                        };
                        this.originalEmail = msg.email ? String(msg.email).trim() : "";
                        this.hasRecoveryKey = Boolean(msg.has_recovery_key);
                        this.hasLlmKey = Boolean(msg.has_llm_key);
                        this.llmApiKeyHint = typeof msg.llm_api_key_hint === "string" ? msg.llm_api_key_hint : "";
                        this.clearLlmKey = false;
                        this.$store.commit("SET_HAS_RECOVERY_KEY", this.hasRecoveryKey);
                        this.$store.commit("SET_HAS_LLM_KEY", this.hasLlmKey);
                        this.$store.commit("SET_LLM_API_KEY_HINT", this.llmApiKeyHint);
                        this.$store.commit("SET_LLM_PROVIDER", normalizedProvider);
                        this.$store.commit("SET_LLM_MODEL", normalizedModel !== "" ? normalizedModel : null);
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
        onClearLlmKeyChange(checked) {
            if (checked) {
                this.settingsForm.llm_api_key = "";
            }
        },
        clearOneTimeRecoveryKey() {
            this.oneTimeRecoveryKey = "";
        },
        deleteAccount() {
            this.$message({
                type: "info",
                message: "Not available in this version",
            });
        },
        copyRecoveryKey() {
            var rk = this.oneTimeRecoveryKey ? String(this.oneTimeRecoveryKey) : "";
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
            this.$prompt(
                "Generate a new unique 32-character personal recovery key? Your previous recovery key will stop working for password recovery. Enter your current password to confirm.",
                "Rotate Personal Recovery Key",
                {
                    confirmButtonText: "Generate Key",
                    cancelButtonText: "Cancel",
                    inputType: "password",
                    inputPlaceholder: "Current password",
                    inputValidator: function (val) {
                        return val && String(val).length > 0 ? true : "Current password is required.";
                    },
                    type: "warning",
                }
            )
                .then((promptResult) => {
                    var currentPassword = promptResult && typeof promptResult.value === "string" ? promptResult.value : "";
                    this.rotatingKey = true;
                    rotatePersonalRecoveryKey({ current_password: currentPassword })
                        .then((response) => {
                            this.rotatingKey = false;
                            if (response && response.data && response.data.success && response.data.recovery_key) {
                                this.hasRecoveryKey = true;
                                this.$store.commit("SET_HAS_RECOVERY_KEY", true);
                                this.oneTimeRecoveryKey = String(response.data.recovery_key);
                                this.recoveryKeyDialogVisible = true;
                            } else {
                                var failMsg =
                                    response && response.data && typeof response.data.message === "string" && response.data.message
                                        ? response.data.message
                                        : "Could not rotate recovery key.";
                                this.$message.error(failMsg);
                            }
                        })
                        .catch((error) => {
                            this.rotatingKey = false;
                            var errMsg =
                                error && error.response && error.response.data && typeof error.response.data.message === "string" && error.response.data.message
                                    ? error.response.data.message
                                    : "Could not rotate recovery key.";
                            this.$message.error(errMsg);
                        });
                })
                .catch(() => {});
        },
        async updateProfile() {
            var selectedProvider = this.settingsForm.llm_provider === "agy_api" ? "agy_api" : "api";
            var selectedModel = typeof this.settingsForm.llm_model === "string" ? this.settingsForm.llm_model.trim() : "";
            var payload = {
                first_name: this.settingsForm.first_name,
                last_name: this.settingsForm.last_name,
                phone: this.settingsForm.phone,
                llm_api_endpoint: this.settingsForm.llm_api_endpoint,
                llm_provider: selectedProvider,
                llm_model: selectedModel,
            };
            var newLlmKey =
                !this.isAgyApiSelected && typeof this.settingsForm.llm_api_key === "string"
                    ? this.settingsForm.llm_api_key.trim()
                    : "";
            var currentEmail = typeof this.settingsForm.email === "string" ? this.settingsForm.email.trim() : "";
            var emailChanged = this.originalEmail !== "" && currentEmail !== "" && currentEmail !== this.originalEmail;
            if (emailChanged) {
                payload.email = currentEmail;
            }
            if (!this.isAgyApiSelected && this.clearLlmKey) {
                payload.clear_llm_key = true;
            } else if (newLlmKey !== "") {
                payload.llm_api_key = newLlmKey;
            }

            var needsPassword = emailChanged || payload.clear_llm_key === true || typeof payload.llm_api_key === "string";
            if (needsPassword) {
                try {
                    var promptResult = await this.$prompt(
                        "Enter your current password to confirm updating sensitive account credentials.",
                        "Confirm Current Password",
                        {
                            confirmButtonText: "Confirm & Save",
                            cancelButtonText: "Cancel",
                            inputType: "password",
                            inputPlaceholder: "Current password",
                            inputValidator: function (val) {
                                return val && String(val).length > 0 ? true : "Current password is required.";
                            },
                            type: "warning",
                        }
                    );
                    payload.current_password = promptResult && typeof promptResult.value === "string" ? promptResult.value : "";
                } catch (cancelErr) {
                    return;
                }
            }

            try {
                this.requestLoading = true;
                const response = await updateUserProfile(payload);

                if (response && response.data && response.data.success) {
                    this.$store.commit("SET_LLM_PROVIDER", selectedProvider);
                    this.$store.commit("SET_LLM_MODEL", selectedModel !== "" ? selectedModel : null);
                    this.$store.commit("BUMP_ASSISTANT_STATUS_VERSION");
                    this.settingsForm.llm_api_key = "";
                    this.clearLlmKey = false;
                    this.$message({
                        type: "success",
                        message: "Profile updated successfully!",
                    });
                    this.getUserDetails();
                    this.loadAssistantStatus(false);
                } else {
                    this.$message({
                        type: "error",
                        message: "Failed to update profile: " + (response && response.data ? response.data.message : "Unknown error"),
                    });
                }
            } catch (error) {
                console.error("Error updating profile:", error);
                var errMsg =
                    error && error.response && error.response.data && typeof error.response.data.message === "string" && error.response.data.message
                        ? error.response.data.message
                        : "An error occurred while updating your profile.";
                this.$message({
                    type: "error",
                    message: errMsg,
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

    .ai-provider-section {
        min-width: 0;
        max-width: 100%;

        .ai-provider-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 10px;
        }

        .ai-provider-title {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 12.5px;
            font-weight: 700;
            color: #0f172a;
            letter-spacing: -0.005em;
            min-width: 0;
            word-break: normal;
        }

        .ai-provider-title-icon {
            font-size: 14px;
            color: #475569;
            flex: 0 0 auto;
        }

        .ai-provider-refresh-btn {
            padding: 3px 7px;
            font-size: 11.5px;
            color: #475569;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            background: #ffffff;
            flex: 0 0 auto;

            &:hover,
            &:focus {
                color: #0f172a;
                border-color: #cbd5e1;
                background: #f8fafc;
            }
        }

        .ai-provider-cards {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
            gap: 10px;
            margin-bottom: 12px;
            width: 100%;
            min-width: 0;
        }

        .ai-provider-card {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            justify-content: flex-start;
            gap: 7px;
            width: 100%;
            min-width: 0;
            max-width: 100%;
            box-sizing: border-box;
            padding: 10px 12px;
            margin: 0;
            font-family: inherit;
            text-align: left;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            cursor: pointer;
            word-break: normal;
            overflow-wrap: break-word;
            transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;

            &:hover {
                border-color: #94a3b8;
                background: #f8fafc;
            }

            &:focus {
                outline: none;
                border-color: #3b82f6;
                box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18);
            }

            &.is-selected {
                border-color: #0f172a;
                background: #f8fafc;
                box-shadow: 0 0 0 1px #0f172a;

                &:focus {
                    box-shadow: 0 0 0 1px #0f172a, 0 0 0 3px rgba(59, 130, 246, 0.22);
                }

                .ai-provider-radio-dot {
                    border-color: #0f172a;
                    background: #0f172a;
                    box-shadow: inset 0 0 0 3px #ffffff;
                }
            }
        }

        .ai-provider-card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            width: 100%;
            min-width: 0;
        }

        .ai-provider-card-name {
            font-size: 12.5px;
            font-weight: 700;
            color: #0f172a;
            line-height: 1.3;
            word-break: normal;
        }

        .ai-provider-radio-dot {
            width: 14px;
            height: 14px;
            border-radius: 50%;
            border: 1.5px solid #cbd5e1;
            background: #ffffff;
            flex: 0 0 auto;
            box-sizing: border-box;
        }

        .ai-provider-badges {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 5px;
            max-width: 100%;
        }

        .ai-status-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            max-width: 100%;
            padding: 2px 7px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 600;
            line-height: 1.35;
            white-space: normal;
            word-break: normal;

            &.is-online {
                color: #065f46;
                background: #ecfdf5;
                border: 1px solid #a7f3d0;

                .ai-status-dot {
                    background: #10b981;
                }
            }

            &.is-offline {
                color: #92400e;
                background: #fffbeb;
                border: 1px solid #fde68a;

                .ai-status-dot {
                    background: #f59e0b;
                }
            }
        }

        .ai-status-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            flex: 0 0 auto;
        }

        .ai-meta-tag {
            display: inline-flex;
            align-items: center;
            padding: 1px 6px;
            border-radius: 4px;
            font-size: 10.5px;
            font-weight: 500;
            line-height: 1.35;
            color: #475569;
            background: #f1f5f9;
            border: 1px solid #e2e8f0;
            white-space: nowrap;
        }

        .ai-provider-card-desc {
            font-size: 11.5px;
            line-height: 1.4;
            color: #64748b;
            word-break: normal;
        }

        .ai-provider-offline-hint {
            margin: -4px 0 12px;
            font-size: 11.5px;
            line-height: 1.45;
            color: #64748b;
            word-break: normal;

            code {
                padding: 1px 5px;
                font-size: 11px;
                color: #334155;
                background: #f1f5f9;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                word-break: break-word;
                overflow-wrap: anywhere;
            }
        }

        .ai-provider-warning {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 12px;
            padding: 8px 10px;
            font-size: 11.5px;
            line-height: 1.45;
            color: #92400e;
            background: #fffbeb;
            border: 1px solid #fde68a;
            border-radius: 8px;
            word-break: normal;

            code {
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                font-size: 11px;
            }
        }

        .ai-provider-warning-text {
            display: flex;
            align-items: flex-start;
            gap: 6px;
            flex: 1 1 200px;
            min-width: 0;

            i {
                margin-top: 2px;
                font-size: 13px;
                flex: 0 0 auto;
            }
        }

        .ai-provider-warning-btn {
            flex: 0 0 auto;
        }

        .ai-model-form-item {
            margin-bottom: 14px;
        }

        .ai-local-credentials-note {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            padding: 9px 11px;
            font-size: 12px;
            line-height: 1.45;
            color: #475569;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            word-break: normal;
            overflow-wrap: break-word;

            code {
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                font-size: 11px;
                color: #334155;
            }
        }

        .ai-local-note-icon {
            margin-top: 2px;
            font-size: 13px;
            color: #64748b;
            flex: 0 0 auto;
        }
    }

    .llm-key-clear-toggle {
        margin-top: 6px;
        display: inline-block;
    }

    .recovery-key-once-input {
        /deep/ input {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 13px;
            letter-spacing: 0.03em;
        }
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

    .settings-profile-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 8px;

        .el-button {
            margin-left: 0 !important;
        }
    }

    .settings-open-ai-btn {
        color: #0f172a;
        border-color: #cbd5e1;
        font-weight: 500;

        &:hover,
        &:focus {
            color: #0f172a;
            border-color: #94a3b8;
            background-color: #f8fafc;
        }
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

        .ai-provider-section {
            .ai-provider-cards {
                grid-template-columns: 1fr;
            }

            .ai-provider-warning-btn {
                width: 100%;
            }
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
    .settings-container .box-card,
    .settings-container .ai-provider-section .ai-provider-card {
        transition: none !important;
    }
}
</style>
