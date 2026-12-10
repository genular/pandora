<template>
    <div class="api-keys-panel">
        <!-- Security boundary callout -->
        <div class="security-banner" role="note">
            <i class="el-icon-lock security-banner__icon" aria-hidden="true"></i>
            <div class="security-banner__body">
                <strong>{{ $t("views.apiDocs.keys.banner_strong") }}</strong>
                {{ $t("views.apiDocs.keys.banner_intro", { hash: "SHA-256", cipher: "AES-256-GCM" }) }}
                <span v-if="isGlobalAdmin"> {{ $t("views.apiDocs.keys.banner_scope_admin") }}</span>
                <span v-else> {{ $t("views.apiDocs.keys.banner_scope_user") }}</span>
                {{ " " + $t("views.apiDocs.keys.banner_outro") }}
                <span v-if="isGlobalAdmin && encryptionSource === 'secret_fallback'" class="security-banner__tip">
                    {{ $t("views.apiDocs.keys.banner_tip") }}
                </span>
            </div>
        </div>

        <!-- Keys table / mobile stacked list -->
        <section class="panel-card">
            <div class="panel-card__header">
                <div class="panel-card__title-group">
                    <h2 class="panel-card__title">{{ $t("views.apiDocs.keys.panel_title") }}</h2>
                    <span class="quota-pill" :class="{ 'is-full': keys.length >= maxKeys }">
                        {{ $t("views.apiDocs.keys.quota_used", { used: keys.length, max: maxKeys }) }}
                    </span>
                </div>
                <div class="panel-card__actions">
                    <el-button size="small" plain icon="el-icon-refresh" :loading="loading" @click="$emit('refresh')">
                        {{ $t("globals.common.refresh") }}
                    </el-button>
                    <help-tooltip
                        :disabled="keys.length < maxKeys"
                        :content="$t('views.apiDocs.keys.quota_full_tooltip', { max: maxKeys })"
                        :wrap-focusable="keys.length >= maxKeys"
                        placement="top"
                    >
                        <el-button
                            size="small"
                            type="primary"
                            icon="el-icon-plus"
                            :disabled="keys.length >= maxKeys"
                            @click="openCreateDialog"
                        >
                            {{ $t("views.apiDocs.keys.generate_btn") }}
                        </el-button>
                    </help-tooltip>
                </div>
            </div>

            <div v-if="loading && keys.length === 0" class="empty-state">
                <i class="el-icon-loading" aria-hidden="true"></i>
                <p>{{ $t("views.apiDocs.keys.loading") }}</p>
            </div>

            <div v-else-if="keys.length === 0" class="empty-state">
                <div class="empty-state__icon">
                    <i class="fa fa-key" aria-hidden="true"></i>
                </div>
                <h3 class="empty-state__title">{{ $t("views.apiDocs.keys.empty_title") }}</h3>
                <p class="empty-state__text">
                    {{ $t("views.apiDocs.keys.empty_text") }}
                </p>
                <el-button type="primary" size="small" icon="el-icon-plus" @click="openCreateDialog">
                    {{ $t("views.apiDocs.keys.generate_first_btn") }}
                </el-button>
            </div>

            <template v-else>
                <!-- Desktop & tablet table -->
                <div v-if="!isCompact" class="keys-table-wrap">
                    <table class="keys-table">
                        <thead>
                            <tr>
                                <th>{{ $t("globals.common.name") }}</th>
                                <th>{{ $t("views.apiDocs.keys.col_api_key") }}</th>
                                <th>{{ $t("globals.common.status") }}</th>
                                <th>{{ $t("globals.common.created") }}</th>
                                <th>{{ $t("views.apiDocs.keys.col_last_used") }}</th>
                                <th>{{ $t("views.apiDocs.keys.col_expires") }}</th>
                                <th class="col-actions">{{ $t("globals.common.actions") }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in keys" :key="row.id" :class="{ 'is-expired-row': row.is_expired }">
                                <td class="col-name">
                                    <span class="key-name">{{ row.name }}</span>
                                </td>
                                <td class="col-secret">
                                    <div class="secret-cell">
                                        <code class="key-code" :class="{ 'is-revealed': Boolean(revealedKeys[row.id]) }">
                                            {{ revealedKeys[row.id] ? revealedKeys[row.id].value : row.masked_key }}
                                        </code>
                                        <span v-if="revealedKeys[row.id]" class="reveal-hint">
                                            {{ $t("views.apiDocs.keys.reveal_auto_hide", { seconds: revealTtlSeconds }) }}
                                        </span>
                                    </div>
                                </td>
                                <td>
                                    <span class="status-badge" :class="statusClass(row)">
                                        {{ statusLabel(row) }}
                                    </span>
                                </td>
                                <td class="col-meta">{{ formatTs(row.created_at) }}</td>
                                <td class="col-meta">
                                    <div v-if="row.last_used_at">
                                        <div>{{ formatTs(row.last_used_at) }}</div>
                                        <div v-if="row.last_used_ip" class="meta-sub">{{ row.last_used_ip }}</div>
                                    </div>
                                    <span v-else class="meta-muted">{{ $t("views.apiDocs.keys.never_used") }}</span>
                                </td>
                                <td class="col-meta">
                                    <span v-if="row.expires_at">{{ formatTs(row.expires_at) }}</span>
                                    <span v-else class="meta-muted">{{ $t("views.apiDocs.keys.never") }}</span>
                                </td>
                                <td class="col-actions">
                                    <div class="action-group">
                                        <el-button
                                            size="mini"
                                            plain
                                            :icon="revealedKeys[row.id] ? 'el-icon-lock' : 'el-icon-view'"
                                            :loading="Boolean(revealingIds[row.id])"
                                            @click="toggleReveal(row)"
                                        >
                                            {{ revealedKeys[row.id] ? $t("views.apiDocs.keys.hide_btn") : $t("views.apiDocs.keys.reveal_btn") }}
                                        </el-button>
                                        <el-button
                                            size="mini"
                                            plain
                                            icon="el-icon-document-copy"
                                            :loading="Boolean(copyingIds[row.id])"
                                            @click="copyKey(row)"
                                        >
                                            {{ $t("globals.buttons.copy") }}
                                        </el-button>
                                        <el-button
                                            size="mini"
                                            type="danger"
                                            plain
                                            icon="el-icon-delete"
                                            :loading="Boolean(deletingIds[row.id])"
                                            @click="confirmDelete(row)"
                                        >
                                            {{ $t("globals.common.delete") }}
                                        </el-button>
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Mobile stacked cards -->
                <div v-else class="keys-cards">
                    <article v-for="row in keys" :key="row.id" class="key-card" :class="{ 'is-expired-row': row.is_expired }">
                        <div class="key-card__top">
                            <span class="key-name">{{ row.name }}</span>
                            <span class="status-badge" :class="statusClass(row)">{{ statusLabel(row) }}</span>
                        </div>
                        <code class="key-code key-card__code" :class="{ 'is-revealed': Boolean(revealedKeys[row.id]) }">
                            {{ revealedKeys[row.id] ? revealedKeys[row.id].value : row.masked_key }}
                        </code>
                        <span v-if="revealedKeys[row.id]" class="reveal-hint key-card__reveal-hint">
                            {{ $t("views.apiDocs.keys.reveal_auto_hide", { seconds: revealTtlSeconds }) }}
                        </span>
                        <dl class="key-card__meta">
                            <div>
                                <dt>{{ $t("globals.common.created") }}</dt>
                                <dd>{{ formatTs(row.created_at) }}</dd>
                            </div>
                            <div>
                                <dt>{{ $t("views.apiDocs.keys.col_last_used") }}</dt>
                                <dd>{{ row.last_used_at ? formatTs(row.last_used_at) : $t("views.apiDocs.keys.never") }}</dd>
                            </div>
                            <div>
                                <dt>{{ $t("views.apiDocs.keys.col_expires") }}</dt>
                                <dd>{{ row.expires_at ? formatTs(row.expires_at) : $t("views.apiDocs.keys.never") }}</dd>
                            </div>
                        </dl>
                        <div class="key-card__actions">
                            <el-button
                                size="mini"
                                plain
                                :icon="revealedKeys[row.id] ? 'el-icon-lock' : 'el-icon-view'"
                                :loading="Boolean(revealingIds[row.id])"
                                @click="toggleReveal(row)"
                            >
                                {{ revealedKeys[row.id] ? $t("views.apiDocs.keys.hide_btn") : $t("views.apiDocs.keys.reveal_btn") }}
                            </el-button>
                            <el-button
                                size="mini"
                                plain
                                icon="el-icon-document-copy"
                                :loading="Boolean(copyingIds[row.id])"
                                @click="copyKey(row)"
                            >
                                {{ $t("globals.buttons.copy") }}
                            </el-button>
                            <el-button
                                size="mini"
                                type="danger"
                                plain
                                icon="el-icon-delete"
                                :loading="Boolean(deletingIds[row.id])"
                                @click="confirmDelete(row)"
                            >
                                {{ $t("globals.common.delete") }}
                            </el-button>
                        </div>
                    </article>
                </div>
            </template>
        </section>

        <!-- Quick start snippets -->
        <section class="panel-card">
            <div class="panel-card__header panel-card__header--wrap">
                <div>
                    <h2 class="panel-card__title">{{ $t("views.apiDocs.keys.quickstart_title") }}</h2>
                    <p class="panel-card__subtitle">
                        {{ $t("views.apiDocs.keys.quickstart_subtitle") }}
                    </p>
                </div>
                <div class="snippet-controls">
                    <span class="header-mode-group">
                        <el-radio-group v-model="snippetHeaderMode" size="mini">
                            <el-radio-button :label="'bearer'">
                                <help-tooltip :content="$t('views.apiDocs.keys.header_bearer_tooltip')" placement="top">
                                    <span>Bearer</span>
                                </help-tooltip>
                            </el-radio-button>
                            <el-radio-button :label="'x-api-key'">
                                <help-tooltip :content="$t('views.apiDocs.keys.header_x_api_key_tooltip')" placement="top">
                                    <span>X-API-Key</span>
                                </help-tooltip>
                            </el-radio-button>
                            <el-radio-button :label="'x-token'">
                                <help-tooltip :content="$t('views.apiDocs.keys.header_x_token_tooltip')" placement="top">
                                    <span>X-TOKEN</span>
                                </help-tooltip>
                            </el-radio-button>
                        </el-radio-group>
                        <help-tooltip
                            :content="$t('views.apiDocs.keys.header_modes_tooltip')"
                            :aria-label="$t('views.apiDocs.explorer.header_format_label')"
                            placement="top"
                            :max-width="340"
                        />
                    </span>
                    <el-button
                        v-if="firstRevealedSecret"
                        size="mini"
                        plain
                        @click="useRevealedInSnippets = !useRevealedInSnippets"
                    >
                        {{ useRevealedInSnippets ? $t("views.apiDocs.keys.mask_key_btn") : $t("views.apiDocs.keys.insert_revealed_btn") }}
                    </el-button>
                </div>
            </div>

            <div class="snippet-bar">
                <div class="snippet-lang-tabs" role="tablist" :aria-label="$t('views.apiDocs.keys.example_lang_aria')">
                    <button
                        v-for="lang in snippetLangs"
                        :key="lang.id"
                        type="button"
                        role="tab"
                        :aria-selected="snippetLang === lang.id"
                        class="snippet-lang-btn"
                        :class="{ 'is-active': snippetLang === lang.id }"
                        @click="snippetLang = lang.id"
                    >
                        {{ lang.label }}
                    </button>
                </div>
                <el-button size="mini" plain icon="el-icon-document-copy" @click="copySnippet">
                    {{ $t("views.apiDocs.keys.copy_snippet_btn") }}
                </el-button>
            </div>
            <pre class="code-block"><code>{{ activeSnippet }}</code></pre>
        </section>

        <!-- Base64 submitData helper -->
        <section class="panel-card">
            <div class="collapsible-header">
                <button
                    type="button"
                    class="collapsible-trigger"
                    :aria-expanded="showBase64Helper"
                    @click="showBase64Helper = !showBase64Helper"
                >
                    <div>
                        <h2 class="panel-card__title">{{ $t("views.apiDocs.keys.b64_title_prefix") }} <code>submitData</code> {{ $t("views.apiDocs.keys.b64_title_suffix") }}</h2>
                        <p class="panel-card__subtitle">
                            {{ $t("views.apiDocs.keys.b64_subtitle") }}
                        </p>
                    </div>
                    <i :class="showBase64Helper ? 'el-icon-arrow-up' : 'el-icon-arrow-down'" aria-hidden="true"></i>
                </button>
                <help-tooltip
                    :content="$t('views.apiDocs.keys.b64_tooltip')"
                    :aria-label="$t('views.apiDocs.keys.b64_title_prefix') + ' submitData'"
                    placement="top"
                    :max-width="340"
                />
            </div>

            <div v-if="showBase64Helper" class="b64-helper">
                <div class="b64-presets">
                    <span class="b64-presets__label">{{ $t("views.apiDocs.keys.presets_label") }}</span>
                    <button
                        v-for="preset in base64Presets"
                        :key="preset.id"
                        type="button"
                        class="preset-chip"
                        @click="applyBase64Preset(preset)"
                    >
                        {{ preset.label }}
                    </button>
                </div>
                <div class="b64-grid">
                    <div class="b64-col">
                        <label class="field-label" for="pandora-b64-json">{{ $t("views.apiDocs.keys.raw_json_label") }}</label>
                        <el-input
                            id="pandora-b64-json"
                            v-model="rawJsonInput"
                            type="textarea"
                            :rows="5"
                            class="mono-input"
                            :placeholder="b64JsonPlaceholder"
                        ></el-input>
                        <div class="b64-actions">
                            <el-button size="mini" type="primary" @click="handleEncodeBase64">{{ $t("views.apiDocs.keys.encode_btn") }}</el-button>
                        </div>
                    </div>
                    <div class="b64-col">
                        <label class="field-label" for="pandora-b64-encoded">{{ $t("views.apiDocs.keys.encoded_b64_label") }}</label>
                        <el-input
                            id="pandora-b64-encoded"
                            v-model="encodedB64Input"
                            type="textarea"
                            :rows="5"
                            class="mono-input"
                            :placeholder="$t('views.apiDocs.keys.encoded_placeholder')"
                        ></el-input>
                        <div class="b64-actions">
                            <el-button size="mini" plain @click="handleDecodeBase64">{{ $t("views.apiDocs.keys.decode_btn") }}</el-button>
                            <el-button size="mini" plain icon="el-icon-document-copy" :disabled="!encodedB64Input" @click="copyEncodedBase64">
                                {{ $t("views.apiDocs.keys.copy_encoded_btn") }}
                            </el-button>
                        </div>
                    </div>
                </div>
                <p v-if="base64Error" class="b64-error" role="alert">{{ base64Error }}</p>
            </div>
        </section>

        <!-- Generate API key dialog -->
        <el-dialog
            :title="createdKey ? $t('views.apiDocs.keys.dialog_created_title') : $t('views.apiDocs.keys.dialog_create_title')"
            :visible.sync="createDialogVisible"
            :width="isCompact ? '94%' : '480px'"
            :close-on-click-modal="false"
            append-to-body
            @closed="resetCreateDialog"
        >
            <div v-if="!createdKey">
                <el-form label-position="top" size="small" @submit.native.prevent="submitCreateKey">
                    <el-form-item :label="$t('views.apiDocs.keys.field_key_name')" required>
                        <el-input
                            v-model="createForm.name"
                            maxlength="80"
                            show-word-limit
                            :placeholder="$t('views.apiDocs.keys.placeholder_key_name')"
                            autofocus
                        ></el-input>
                    </el-form-item>
                    <el-form-item :label="$t('views.apiDocs.keys.field_expiration')">
                        <el-select v-model="createForm.expiryPreset" style="width: 100%;">
                            <el-option :label="$t('views.apiDocs.keys.expiry_never')" value="never"></el-option>
                            <el-option :label="$t('views.apiDocs.keys.expiry_30')" value="30"></el-option>
                            <el-option :label="$t('views.apiDocs.keys.expiry_90_rec')" value="90"></el-option>
                            <el-option :label="$t('views.apiDocs.keys.expiry_180')" value="180"></el-option>
                            <el-option :label="$t('views.apiDocs.keys.expiry_365')" value="365"></el-option>
                            <el-option :label="$t('views.apiDocs.keys.expiry_custom')" value="custom"></el-option>
                        </el-select>
                    </el-form-item>
                    <el-form-item v-if="createForm.expiryPreset === 'custom'" :label="$t('views.apiDocs.keys.field_custom_date')" required>
                        <el-date-picker
                            v-model="createForm.customDate"
                            type="date"
                            value-format="yyyy-MM-dd"
                            :placeholder="$t('views.apiDocs.keys.placeholder_custom_date')"
                            :picker-options="futureDatePickerOptions"
                            style="width: 100%;"
                        ></el-date-picker>
                    </el-form-item>
                </el-form>
                <p class="dialog-hint">
                    {{ $t("views.apiDocs.keys.create_dialog_hint", { scope: isGlobalAdmin ? $t("views.apiDocs.keys.scope_admin_label") : $t("views.apiDocs.keys.scope_user_label") }) }}
                </p>
            </div>
            <div v-else class="created-key-box">
                <div class="created-key-box__badge">
                    <i class="el-icon-success" aria-hidden="true"></i>
                    <span>{{ $t("views.apiDocs.keys.created_active_now", { name: createdKey.name }) }}</span>
                </div>
                <pre class="created-key-box__value"><code>{{ createdKey.api_key }}</code></pre>
                <el-button type="primary" size="small" icon="el-icon-document-copy" style="width: 100%;" @click="copyCreatedKey">
                    {{ $t("views.apiDocs.keys.copy_api_key_btn") }}
                </el-button>
                <p class="dialog-hint" style="margin-top: 10px;">
                    {{ $t("views.apiDocs.keys.created_storage_hint") }}
                </p>
            </div>
            <span slot="footer" class="dialog-footer">
                <template v-if="!createdKey">
                    <el-button size="small" @click="createDialogVisible = false">{{ $t("globals.buttons.cancel") }}</el-button>
                    <el-button size="small" type="primary" :loading="creating" @click="submitCreateKey">{{ $t("views.apiDocs.keys.generate_key_btn") }}</el-button>
                </template>
                <template v-else>
                    <el-button size="small" type="primary" plain @click="createDialogVisible = false">{{ $t("globals.common.done") }}</el-button>
                </template>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import { createUserApiKey, revealUserApiKey, deleteUserApiKey } from "@/api/backend";
import {
    copyTextToClipboard,
    encodeBase64Utf8,
    decodeBase64Utf8,
    formatAuthHeaderLine,
    formatTimestamp,
    isExpiringSoon,
} from "../utils";

var REVEAL_TTL_MS = 60000;

export default {
    name: "ApiKeysPanel",
    props: {
        keys: {
            type: Array,
            default: function () {
                return [];
            },
        },
        maxKeys: {
            type: Number,
            default: 10,
        },
        encryptionSource: {
            type: String,
            default: "app_key",
        },
        loading: {
            type: Boolean,
            default: false,
        },
        isGlobalAdmin: {
            type: Boolean,
            default: false,
        },
        backendUrl: {
            type: String,
            default: "",
        },
        plotsUrl: {
            type: String,
            default: "",
        },
        isCompact: {
            type: Boolean,
            default: false,
        },
    },
    data: function () {
        return {
            revealedKeys: {},
            revealingIds: {},
            copyingIds: {},
            deletingIds: {},
            createDialogVisible: false,
            creating: false,
            createdKey: null,
            createForm: {
                name: "",
                expiryPreset: "never",
                customDate: "",
            },
            futureDatePickerOptions: {
                disabledDate: function (time) {
                    var today = new Date();
                    today.setHours(23, 59, 59, 999);
                    return time.getTime() < today.getTime();
                },
            },
            snippetLang: "curl",
            snippetHeaderMode: "bearer",
            useRevealedInSnippets: false,
            showBase64Helper: false,
            b64JsonPlaceholder: '{"selectedDirectory": "uploads"}',
            rawJsonInput: JSON.stringify(
                { selectedDirectory: "uploads", sort: "DESC", sort_by: "id", include_directories: true },
                null,
                2
            ),
            encodedB64Input: "",
            base64Error: "",
        };
    },
    computed: {
        revealTtlSeconds: function () {
            return Math.round(REVEAL_TTL_MS / 1000);
        },
        snippetLangs: function () {
            return [
                { id: "curl", label: "cURL" },
                { id: "python", label: this.$t("views.apiDocs.keys.lang_python") },
                { id: "r", label: this.$t("views.apiDocs.keys.lang_r") },
            ];
        },
        base64Presets: function () {
            return [
                {
                    id: "list_uploads",
                    label: this.$t("views.apiDocs.keys.preset_list_uploads"),
                    payload: { selectedDirectory: "uploads", sort: "DESC", sort_by: "id", include_directories: true },
                },
                {
                    id: "public_atlas",
                    label: this.$t("views.apiDocs.keys.preset_public_atlas"),
                    payload: { page: 1, limit: 24, sort_by: "id", sort: "ASC", custom: "", category: "all" },
                },
                {
                    id: "file_details",
                    label: this.$t("views.apiDocs.keys.preset_file_details"),
                    payload: { selectedFilesIDs: [1] },
                },
            ];
        },
        firstRevealedSecret: function () {
            var ids = Object.keys(this.revealedKeys);
            for (var i = 0; i < ids.length; i++) {
                var entry = this.revealedKeys[ids[i]];
                if (entry && entry.value) {
                    return entry.value;
                }
            }
            return "";
        },
        snippetToken: function () {
            if (this.useRevealedInSnippets && this.firstRevealedSecret) {
                return this.firstRevealedSecret;
            }
            return "pdr_live_YOUR_API_KEY";
        },
        cleanBackendUrl: function () {
            return String(this.backendUrl || "https://your-pandora-backend").replace(/\/+$/, "");
        },
        cleanPlotsUrl: function () {
            return String(this.plotsUrl || "https://your-pandora-plots").replace(/\/+$/, "");
        },
        activeSnippet: function () {
            var token = this.snippetToken;
            var be = this.cleanBackendUrl;
            var pl = this.cleanPlotsUrl;
            var mode = this.snippetHeaderMode;
            var headerLine = formatAuthHeaderLine(mode, token);
            var headerName = mode === "x-api-key" ? "X-API-Key" : mode === "x-token" ? "X-TOKEN" : "Authorization";
            var headerVal = mode === "bearer" ? "Bearer " + token : token;
            var sampleListB64 = encodeBase64Utf8(
                JSON.stringify({ selectedDirectory: "uploads", sort: "DESC", sort_by: "id", include_directories: true })
            );

            if (this.snippetLang === "python") {
                return [
                    "import base64, json, urllib.parse, requests",
                    "",
                    'BACKEND = "' + be + '"',
                    'PLOTS   = "' + pl + '"',
                    'API_KEY = "' + token + '"',
                    'HEADERS = {"' + headerName + '": ' + (mode === "bearer" ? 'f"Bearer {API_KEY}"' : "API_KEY") + "}",
                    "",
                    "# 1. Verify account identity & role",
                    'me = requests.get(f"{BACKEND}/backend/user/details", headers=HEADERS, timeout=30).json()',
                    "print(me)",
                    "",
                    "# 2. List your Workspace files (URL-encoded Base64 JSON)",
                    'payload = {"selectedDirectory": "uploads", "sort": "DESC", "sort_by": "id", "include_directories": True}',
                    "encoded = urllib.parse.quote(base64.b64encode(json.dumps(payload).encode()).decode())",
                    'files = requests.get(f"{BACKEND}/backend/system/filesystem/list/{encoded}", headers=HEADERS, timeout=30).json()',
                    "",
                    "# 3. Query your role-filtered OpenAPI 3.0.3 schema",
                    'spec = requests.get(f"{BACKEND}/backend/api/openapi.json", headers=HEADERS, timeout=30).json()',
                    "",
                    "# 4. Authenticate directly against the R Plots server",
                    'plots_stats = requests.get(f"{PLOTS}/plots/stats", headers=HEADERS, timeout=30).json()',
                ].join("\n");
            }

            if (this.snippetLang === "r") {
                var rHeaderCall =
                    mode === "bearer"
                        ? "  req_auth_bearer_token(api_key)"
                        : '  req_headers(`' + headerName + "` = api_key)";
                return [
                    "library(httr2)",
                    "library(jsonlite)",
                    "library(base64enc)",
                    "",
                    'backend <- "' + be + '"',
                    'plots   <- "' + pl + '"',
                    'api_key <- "' + token + '"',
                    "",
                    "# 1. Verify account identity & role",
                    'me <- request(paste0(backend, "/backend/user/details")) |>',
                    rHeaderCall + " |>",
                    "  req_perform() |>",
                    "  resp_body_json()",
                    "",
                    "# 2. List Workspace files using URL-encoded Base64 submitData",
                    'payload <- toJSON(list(selectedDirectory = "uploads", sort = "DESC", sort_by = "id", include_directories = TRUE), auto_unbox = TRUE)',
                    "encoded <- URLencode(base64encode(charToRaw(as.character(payload))), reserved = TRUE)",
                    'files <- request(paste0(backend, "/backend/system/filesystem/list/", encoded)) |>',
                    rHeaderCall + " |>",
                    "  req_perform() |>",
                    "  resp_body_json()",
                    "",
                    "# 3. Check R Plots worker status with the same API key",
                    'plots_stats <- request(paste0(plots, "/plots/stats")) |>',
                    rHeaderCall + " |>",
                    "  req_perform() |>",
                    "  resp_body_json()",
                ].join("\n");
            }

            return [
                "# 1. Verify account identity & role",
                'curl -sS -H "' + headerLine + '" \\',
                '  "' + be + '/backend/user/details"',
                "",
                "# 2. List Workspace files (URL-encoded Base64 submitData)",
                'curl -sS -H "' + headerLine + '" \\',
                '  "' + be + "/backend/system/filesystem/list/" + sampleListB64 + '"',
                "",
                "# 3. Download your role-filtered OpenAPI 3.0.3 spec",
                'curl -sS -H "' + headerLine + '" \\',
                '  "' + be + '/backend/api/openapi.json" -o pandora-openapi.json',
                "",
                "# 4. Authenticate directly against the R Plots server (or R Analysis server)",
                'curl -sS -H "' + headerLine + '" \\',
                '  "' + pl + '/plots/stats"',
            ].join("\n");
        },
    },
    watch: {
        keys: function (nextList) {
            var present = Object.create(null);
            for (var i = 0; i < nextList.length; i++) {
                present[String(nextList[i].id)] = true;
            }
            var revIds = Object.keys(this.revealedKeys);
            for (var j = 0; j < revIds.length; j++) {
                if (!present[revIds[j]]) {
                    this.hideRevealedKey(revIds[j]);
                }
            }
        },
    },
    created: function () {
        this.encodedB64Input = encodeBase64Utf8(this.rawJsonInput);
    },
    beforeDestroy: function () {
        var revIds = Object.keys(this.revealedKeys);
        for (var i = 0; i < revIds.length; i++) {
            var entry = this.revealedKeys[revIds[i]];
            if (entry && entry.timer) {
                clearTimeout(entry.timer);
            }
        }
        this.revealedKeys = {};
    },
    methods: {
        formatTs: formatTimestamp,
        statusLabel: function (row) {
            if (row && row.is_expired) {
                return this.$t("views.apiDocs.keys.status_expired");
            }
            if (isExpiringSoon(row)) {
                return this.$t("views.apiDocs.keys.status_expiring_soon");
            }
            return this.$t("globals.common.active");
        },
        statusClass: function (row) {
            if (row && row.is_expired) {
                return "is-expired";
            }
            if (isExpiringSoon(row)) {
                return "is-warning";
            }
            return "is-active";
        },
        openCreateDialog: function () {
            this.createdKey = null;
            this.createForm = { name: "", expiryPreset: "never", customDate: "" };
            this.createDialogVisible = true;
        },
        resetCreateDialog: function () {
            this.createdKey = null;
            this.creating = false;
        },
        submitCreateKey: function () {
            var self = this;
            var name = String(self.createForm.name || "").trim();
            if (!name) {
                self.$message.warning(self.$t("views.apiDocs.keys.toasts.name_required"));
                return;
            }
            var payload = { name: name };
            if (self.createForm.expiryPreset === "custom") {
                if (!self.createForm.customDate) {
                    self.$message.warning(self.$t("views.apiDocs.keys.toasts.custom_date_required"));
                    return;
                }
                payload.expires_at = self.createForm.customDate;
            } else if (self.createForm.expiryPreset !== "never") {
                payload.expires_in_days = parseInt(self.createForm.expiryPreset, 10);
            }

            self.creating = true;
            createUserApiKey(payload, { silentError: true })
                .then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (data && data.success && data.key) {
                        self.createdKey = data.key;
                        self.setRevealedKey(data.key.id, data.key.api_key);
                        self.$emit("changed");
                    } else {
                        self.$message.error((data && data.message) || self.$t("views.apiDocs.keys.toasts.create_failed"));
                    }
                })
                .catch(function (err) {
                    var msg =
                        err && err.response && err.response.data && err.response.data.message
                            ? err.response.data.message
                            : self.$t("views.apiDocs.keys.toasts.create_failed");
                    self.$message.error(msg);
                })
                .then(function () {
                    self.creating = false;
                });
        },
        setRevealedKey: function (id, plaintext) {
            var self = this;
            var keyId = String(id);
            self.hideRevealedKey(keyId);
            var timer = setTimeout(function () {
                self.hideRevealedKey(keyId);
            }, REVEAL_TTL_MS);
            self.$set(self.revealedKeys, keyId, { value: plaintext, timer: timer });
        },
        hideRevealedKey: function (id) {
            var keyId = String(id);
            var existing = this.revealedKeys[keyId];
            if (existing && existing.timer) {
                clearTimeout(existing.timer);
            }
            if (existing) {
                this.$delete(this.revealedKeys, keyId);
            }
            if (Object.keys(this.revealedKeys).length === 0) {
                this.useRevealedInSnippets = false;
            }
        },
        toggleReveal: function (row) {
            var self = this;
            var keyId = String(row.id);
            if (self.revealedKeys[keyId]) {
                self.hideRevealedKey(keyId);
                return;
            }
            self.$set(self.revealingIds, keyId, true);
            revealUserApiKey(row.id, { silentError: true })
                .then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (data && data.success && data.key && data.key.api_key) {
                        self.setRevealedKey(row.id, data.key.api_key);
                    } else {
                        self.$message.error((data && data.message) || self.$t("views.apiDocs.keys.toasts.reveal_failed"));
                    }
                })
                .catch(function (err) {
                    var msg =
                        err && err.response && err.response.data && err.response.data.message
                            ? err.response.data.message
                            : self.$t("views.apiDocs.keys.toasts.reveal_failed");
                    self.$message.error(msg);
                })
                .then(function () {
                    self.$delete(self.revealingIds, keyId);
                });
        },
        copyKey: function (row) {
            var self = this;
            var keyId = String(row.id);
            var existing = self.revealedKeys[keyId];
            if (existing && existing.value) {
                copyTextToClipboard(existing.value)
                    .then(function () {
                        self.$message.success(self.$t("views.apiDocs.keys.toasts.copied_named", { name: row.name }));
                    })
                    .catch(function () {
                        self.$message.error(self.$t("views.apiDocs.keys.toasts.clipboard_failed_manual"));
                    });
                return;
            }
            self.$set(self.copyingIds, keyId, true);
            revealUserApiKey(row.id, { silentError: true })
                .then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (!data || !data.success || !data.key || !data.key.api_key) {
                        throw new Error((data && data.message) || self.$t("views.apiDocs.keys.toasts.fetch_key_failed"));
                    }
                    return copyTextToClipboard(data.key.api_key).catch(function () {
                        // Reveal inline if asynchronous clipboard permission was blocked
                        self.setRevealedKey(row.id, data.key.api_key);
                        throw new Error(self.$t("views.apiDocs.keys.toasts.revealed_inline_copy"));
                    });
                })
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.keys.toasts.copied_named", { name: row.name }));
                })
                .catch(function (err) {
                    var msg =
                        err && err.response && err.response.data && err.response.data.message
                            ? err.response.data.message
                            : err && err.message
                            ? err.message
                            : self.$t("views.apiDocs.keys.toasts.copy_key_failed");
                    self.$message.warning(msg);
                })
                .then(function () {
                    self.$delete(self.copyingIds, keyId);
                });
        },
        copyCreatedKey: function () {
            var self = this;
            if (!self.createdKey || !self.createdKey.api_key) {
                return;
            }
            copyTextToClipboard(self.createdKey.api_key)
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.keys.toasts.copied_created"));
                })
                .catch(function () {
                    self.$message.warning(self.$t("views.apiDocs.keys.toasts.select_copy_manual"));
                });
        },
        confirmDelete: function (row) {
            var self = this;
            self.$confirm(
                self.$t("views.apiDocs.keys.toasts.delete_confirm", { name: row.name, masked: row.masked_key }),
                self.$t("views.apiDocs.keys.toasts.delete_title"),
                {
                    confirmButtonText: self.$t("views.apiDocs.keys.toasts.delete_confirm_btn"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    var keyId = String(row.id);
                    self.$set(self.deletingIds, keyId, true);
                    deleteUserApiKey(row.id, { silentError: true })
                        .then(function (res) {
                            var data = res && res.data ? res.data : null;
                            if (data && data.success) {
                                self.hideRevealedKey(keyId);
                                self.$message.success(self.$t("views.apiDocs.keys.toasts.deleted_named", { name: row.name }));
                                self.$emit("deleted", row.id);
                                self.$emit("changed");
                            } else {
                                self.$message.error((data && data.message) || self.$t("views.apiDocs.keys.toasts.delete_failed"));
                            }
                        })
                        .catch(function (err) {
                            var msg =
                                err && err.response && err.response.data && err.response.data.message
                                    ? err.response.data.message
                                    : self.$t("views.apiDocs.keys.toasts.delete_failed");
                            self.$message.error(msg);
                        })
                        .then(function () {
                            self.$delete(self.deletingIds, keyId);
                        });
                })
                .catch(function () {
                    // User dismissed dialog
                });
        },
        copySnippet: function () {
            var self = this;
            copyTextToClipboard(self.activeSnippet)
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.keys.toasts.snippet_copied"));
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.keys.toasts.snippet_copy_failed"));
                });
        },
        applyBase64Preset: function (preset) {
            this.rawJsonInput = JSON.stringify(preset.payload, null, 2);
            this.handleEncodeBase64();
        },
        handleEncodeBase64: function () {
            this.base64Error = "";
            try {
                var parsed = JSON.parse(this.rawJsonInput);
                this.encodedB64Input = encodeBase64Utf8(JSON.stringify(parsed));
            } catch (e) {
                this.base64Error = this.$t("views.apiDocs.keys.toasts.invalid_json", {
                    detail: e && e.message ? e.message : this.$t("views.apiDocs.keys.toasts.check_syntax"),
                });
            }
        },
        handleDecodeBase64: function () {
            this.base64Error = "";
            try {
                var decoded = decodeBase64Utf8(this.encodedB64Input);
                try {
                    this.rawJsonInput = JSON.stringify(JSON.parse(decoded), null, 2);
                } catch (eJson) {
                    this.rawJsonInput = decoded;
                }
            } catch (e) {
                this.base64Error = this.$t("views.apiDocs.keys.toasts.decode_failed");
            }
        },
        copyEncodedBase64: function () {
            var self = this;
            copyTextToClipboard(self.encodedB64Input)
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.keys.toasts.encoded_copied"));
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.shell.toasts.copy_failed"));
                });
        },
    },
};
</script>

<style lang="scss" scoped>
.api-keys-panel {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.security-banner {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1e3a8a;
    font-size: 13px;
    line-height: 1.5;

    &__icon {
        font-size: 16px;
        color: #2563eb;
        margin-top: 2px;
        flex: 0 0 auto;
    }

    &__body {
        min-width: 0;
        word-break: normal;
        overflow-wrap: break-word;
    }

    &__tip {
        display: block;
        margin-top: 4px;
        color: #334155;
        font-size: 12px;
    }

    code {
        background: rgba(37, 99, 235, 0.1);
        padding: 1px 5px;
        border-radius: 4px;
        font-size: 12px;
        text-transform: none;
    }
}

.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px 18px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;

        &--wrap {
            flex-wrap: wrap;
        }
    }

    &__title-group {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }

    &__title {
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        color: #0f172a;

        code {
            font-size: 13px;
            background: #f1f5f9;
            padding: 1px 5px;
            border-radius: 4px;
            text-transform: none;
        }
    }

    &__subtitle {
        margin: 3px 0 0;
        font-size: 12.5px;
        color: #64748b;
    }

    &__actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }
}

.quota-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #e2e8f0;

    &.is-full {
        background: #fef2f2;
        color: #b91c1c;
        border-color: #fecaca;
    }
}

.empty-state {
    text-align: center;
    padding: 36px 16px;
    color: #475569;

    &__icon {
        width: 44px;
        height: 44px;
        margin: 0 auto 12px;
        border-radius: 12px;
        background: #eff6ff;
        color: #2563eb;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 19px;
    }

    &__title {
        margin: 0 0 6px;
        font-size: 15px;
        color: #0f172a;
    }

    &__text {
        margin: 0 auto 16px;
        max-width: 460px;
        font-size: 13px;
        line-height: 1.5;
        color: #64748b;
    }
}

.keys-table-wrap {
    width: 100%;
    overflow-x: auto;
}

.keys-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;

    th {
        text-align: left;
        padding: 9px 10px;
        font-size: 11.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        white-space: nowrap;
    }

    td {
        padding: 11px 10px;
        border-bottom: 1px solid #f1f5f9;
        vertical-align: middle;
        color: #1e293b;
        word-break: normal;
        overflow-wrap: break-word;
    }

    tr:last-child td {
        border-bottom: none;
    }

    tr.is-expired-row {
        background: #fafafa;
        opacity: 0.82;
    }

    .col-name {
        min-width: 130px;
        max-width: 220px;
    }

    .col-secret {
        min-width: 230px;
    }

    .col-meta {
        font-size: 12px;
        color: #475569;
        white-space: nowrap;
    }

    .col-actions {
        text-align: right;
        white-space: nowrap;
    }
}

.key-name {
    font-weight: 600;
    color: #0f172a;
}

.secret-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.key-code {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    padding: 3px 7px;
    border-radius: 6px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    color: #0f172a;
    text-transform: none;
    word-break: break-all;

    &.is-revealed {
        background: #fefce8;
        border-color: #fde047;
        color: #713f12;
        user-select: all;
    }
}

.reveal-hint {
    font-size: 11px;
    color: #a16207;
}

.meta-sub {
    font-size: 11px;
    color: #94a3b8;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.meta-muted {
    color: #94a3b8;
}

.status-badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    white-space: nowrap;

    &.is-active {
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
    }

    &.is-warning {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }

    &.is-expired {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
    }
}

.action-group {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.keys-cards {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.key-card {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px;
    background: #f8fafc;

    &.is-expired-row {
        opacity: 0.84;
    }

    &__top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
    }

    &__code {
        display: block;
        width: 100%;
        box-sizing: border-box;
        margin-bottom: 10px;
    }

    &__reveal-hint {
        display: block;
        margin: -6px 0 8px;
    }

    &__meta {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        margin: 0 0 10px;
        font-size: 11.5px;

        dt {
            color: #64748b;
            font-weight: 600;
            margin-bottom: 2px;
        }

        dd {
            margin: 0;
            color: #1e293b;
            word-break: break-word;
        }
    }

    &__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
}

.snippet-controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.snippet-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    background: #1e293b;
    padding: 7px 10px;
    border-radius: 8px 8px 0 0;
}

.snippet-lang-tabs {
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    max-width: 100%;
}

.snippet-lang-btn {
    border: none;
    background: transparent;
    color: #cbd5e1;
    font-size: 12px;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.08);
    }

    &.is-active {
        color: #ffffff;
        background: #2563eb;
    }
}

.code-block {
    margin: 0;
    padding: 14px 16px;
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 0 0 8px 8px;
    overflow-x: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    text-transform: none;
}

.header-mode-group {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.collapsible-header {
    display: flex;
    align-items: center;
    gap: 8px;
}

.collapsible-trigger {
    flex: 1 1 auto;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    text-align: left;
    cursor: pointer;
    color: #0f172a;

    i {
        font-size: 15px;
        color: #64748b;
    }
}

.b64-helper {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid #f1f5f9;
}

.b64-presets {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 12px;

    &__label {
        font-size: 12px;
        color: #64748b;
        font-weight: 600;
    }
}

.preset-chip {
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #1e293b;
    font-size: 11.5px;
    padding: 3px 9px;
    border-radius: 999px;
    cursor: pointer;

    &:hover {
        border-color: #2563eb;
        color: #1d4ed8;
        background: #eff6ff;
    }
}

.b64-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;

    @media (max-width: 767px) {
        grid-template-columns: minmax(0, 1fr);
    }
}

.field-label {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 5px;
}

.mono-input /deep/ textarea {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
}

.b64-actions {
    margin-top: 8px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.b64-error {
    margin: 10px 0 0;
    color: #b91c1c;
    font-size: 12.5px;
}

.dialog-hint {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: #64748b;
}

.created-key-box {
    &__badge {
        display: flex;
        align-items: center;
        gap: 7px;
        color: #047857;
        font-size: 13px;
        margin-bottom: 10px;

        i {
            font-size: 16px;
        }
    }

    &__value {
        margin: 0 0 12px;
        padding: 12px;
        border-radius: 8px;
        background: #0f172a;
        color: #fde68a;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12.5px;
        white-space: pre-wrap;
        word-break: break-all;
        user-select: all;
        text-transform: none;
    }
}

@media (max-width: 767px) {
    .panel-card {
        padding: 14px;
    }

    .panel-card__header {
        flex-direction: column;
        align-items: flex-start;
    }
}
</style>
