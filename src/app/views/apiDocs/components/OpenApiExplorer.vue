<template>
    <div class="openapi-explorer">
        <!-- Auth bar for interactive Try-it-out -->
        <div class="auth-strip">
            <div class="auth-strip__field">
                <label class="auth-strip__label" for="oas-auth-source">{{ $t("views.apiDocs.explorer.credential_label") }}</label>
                <el-select id="oas-auth-source" v-model="authSource" size="small" style="width: 100%;" @change="handleAuthSourceChange">
                    <el-option :label="$t('views.apiDocs.explorer.opt_browser_session')" value="session"></el-option>
                    <el-option
                        v-for="k in activeKeys"
                        :key="k.id"
                        :label="$t('views.apiDocs.explorer.opt_api_key', { name: k.name, masked: k.masked_key })"
                        :value="'key:' + k.id"
                    ></el-option>
                    <el-option :label="$t('views.apiDocs.explorer.opt_manual_key')" value="manual"></el-option>
                </el-select>
            </div>
            <div v-if="authSource === 'manual'" class="auth-strip__field">
                <label class="auth-strip__label" for="oas-manual-key">{{ $t("views.apiDocs.explorer.manual_key_label") }}</label>
                <el-input
                    id="oas-manual-key"
                    v-model="manualApiKey"
                    size="small"
                    :type="showManualKey ? 'text' : 'password'"
                    :placeholder="$t('views.apiDocs.explorer.manual_key_placeholder')"
                    autocomplete="off"
                >
                    <el-button
                        slot="append"
                        :icon="showManualKey ? 'el-icon-lock' : 'el-icon-view'"
                        :aria-label="$t('views.apiDocs.explorer.toggle_key_visibility_aria')"
                        @click="showManualKey = !showManualKey"
                    ></el-button>
                </el-input>
            </div>
            <div class="auth-strip__field auth-strip__field--narrow">
                <label class="auth-strip__label auth-strip__label--help" for="oas-header-mode">
                    <span>{{ $t("views.apiDocs.explorer.header_format_label") }}</span>
                    <help-tooltip
                        :content="$t('views.apiDocs.keys.header_modes_tooltip')"
                        :aria-label="$t('views.apiDocs.explorer.header_format_label')"
                        placement="top"
                        :max-width="340"
                    />
                </label>
                <el-select id="oas-header-mode" v-model="headerMode" size="small" style="width: 100%;">
                    <el-option :label="$t('views.apiDocs.explorer.opt_bearer')" value="bearer"></el-option>
                    <el-option label="X-API-Key" value="x-api-key"></el-option>
                    <el-option label="X-TOKEN" value="x-token"></el-option>
                </el-select>
            </div>
        </div>

        <!-- Search & filter toolbar -->
        <div class="filter-bar">
            <el-input
                v-model="searchQuery"
                size="small"
                clearable
                prefix-icon="el-icon-search"
                :placeholder="$t('views.apiDocs.explorer.search_placeholder')"
                class="filter-bar__search"
            ></el-input>

            <span class="filter-bar__service-wrap">
                <el-radio-group v-model="serviceFilter" size="small" class="filter-bar__service">
                    <el-radio-button :label="'all'">{{ $t("views.apiDocs.explorer.filter_all", { count: allOperations.length }) }}</el-radio-button>
                    <el-radio-button :label="'backend'">
                        <help-tooltip :content="$t('views.apiDocs.explorer.service_backend_tooltip')" placement="top">
                            <span>{{ $t("views.apiDocs.explorer.filter_backend", { count: serviceCounts.backend }) }}</span>
                        </help-tooltip>
                    </el-radio-button>
                    <el-radio-button :label="'plots'">
                        <help-tooltip :content="$t('views.apiDocs.explorer.service_plots_tooltip')" placement="top">
                            <span>{{ $t("views.apiDocs.explorer.filter_plots", { count: serviceCounts.plots }) }}</span>
                        </help-tooltip>
                    </el-radio-button>
                    <el-radio-button :label="'analysis'">
                        <help-tooltip :content="$t('views.apiDocs.explorer.service_analysis_tooltip')" placement="top">
                            <span>{{ $t("views.apiDocs.explorer.filter_analysis", { count: serviceCounts.analysis }) }}</span>
                        </help-tooltip>
                    </el-radio-button>
                </el-radio-group>
                <help-tooltip
                    :content="$t('views.apiDocs.explorer.service_filter_help')"
                    :aria-label="$t('views.apiDocs.explorer.service_filter_help')"
                    placement="top"
                    :max-width="340"
                />
            </span>

            <el-select v-model="methodFilter" size="small" class="filter-bar__method">
                <el-option :label="$t('views.apiDocs.explorer.all_methods')" value="ALL"></el-option>
                <el-option label="GET" value="GET"></el-option>
                <el-option label="POST" value="POST"></el-option>
                <el-option label="DELETE" value="DELETE"></el-option>
            </el-select>

            <div class="filter-bar__expand">
                <el-button size="mini" plain @click="expandVisible">{{ $t("views.apiDocs.explorer.expand_all") }}</el-button>
                <el-button size="mini" plain @click="collapseAll">{{ $t("views.apiDocs.explorer.collapse_all") }}</el-button>
            </div>
        </div>

        <!-- Horizontally scrollable tag bar -->
        <div class="tag-strip" role="tablist" :aria-label="$t('views.apiDocs.explorer.tags_aria')">
            <button
                type="button"
                role="tab"
                :aria-selected="selectedTag === 'ALL'"
                class="tag-pill"
                :class="{ 'is-active': selectedTag === 'ALL' }"
                @click="selectedTag = 'ALL'"
            >
                {{ $t("views.apiDocs.explorer.all_tags") }} <span>{{ filteredBeforeTag.length }}</span>
            </button>
            <button
                v-for="tag in availableTags"
                :key="tag.name"
                type="button"
                role="tab"
                :aria-selected="selectedTag === tag.name"
                class="tag-pill"
                :class="{ 'is-active': selectedTag === tag.name, 'is-admin-tag': tag.name === 'Administration' }"
                @click="selectedTag = tag.name"
            >
                <i v-if="tag.name === 'Administration'" class="fa fa-shield" aria-hidden="true"></i>
                {{ tag.name }}
                <span>{{ tag.count }}</span>
            </button>
        </div>

        <div v-if="loading && !spec" class="empty-box">
            <i class="el-icon-loading" aria-hidden="true"></i>
            <p>{{ $t("views.apiDocs.explorer.loading_spec") }}</p>
        </div>

        <div v-else-if="groupedOperations.length === 0" class="empty-box">
            <p>{{ $t("views.apiDocs.explorer.no_matches") }}</p>
            <el-button size="mini" plain @click="resetFilters">{{ $t("views.apiDocs.explorer.reset_filters") }}</el-button>
        </div>

        <!-- Grouped tag sections -->
        <div v-else class="tag-groups">
            <section v-for="group in groupedOperations" :key="group.name" class="tag-group">
                <header class="tag-group__header">
                    <div>
                        <h3 class="tag-group__title">
                            <i v-if="group.name === 'Administration'" class="fa fa-shield tag-group__shield" aria-hidden="true"></i>
                            {{ group.name }}
                            <span class="tag-group__count">{{ group.operations.length }}</span>
                        </h3>
                        <p v-if="group.description" class="tag-group__desc">{{ group.description }}</p>
                    </div>
                </header>

                <div class="op-list">
                    <div
                        v-for="op in group.operations"
                        :key="op.key"
                        class="op-card"
                        :class="['is-' + op.method.toLowerCase(), { 'is-open': Boolean(expandedOps[op.key]) }]"
                    >
                        <button
                            type="button"
                            class="op-card__summary"
                            :aria-expanded="Boolean(expandedOps[op.key])"
                            @click="toggleOperation(op)"
                        >
                            <span class="method-badge" :class="'is-' + op.method.toLowerCase()">{{ op.method }}</span>
                            <code class="op-path">{{ op.path }}</code>
                            <span class="op-title">{{ op.summary }}</span>
                            <span class="op-badges">
                                <help-tooltip v-if="op.adminOnly" :content="$t('views.apiDocs.explorer.badge_admin_tooltip')" placement="top">
                                    <span class="meta-badge is-admin">{{ $t("views.apiDocs.explorer.badge_admin") }}</span>
                                </help-tooltip>
                                <help-tooltip v-if="op.sessionOnly" :content="$t('views.apiDocs.explorer.badge_session_tooltip')" placement="top">
                                    <span class="meta-badge is-session">{{ $t("views.apiDocs.explorer.badge_session") }}</span>
                                </help-tooltip>
                                <help-tooltip v-if="op.isPublic" :content="$t('views.apiDocs.explorer.badge_public_tooltip')" placement="top">
                                    <span class="meta-badge is-public">{{ $t("views.apiDocs.explorer.badge_public") }}</span>
                                </help-tooltip>
                                <help-tooltip v-if="op.service === 'plots'" :content="$t('views.apiDocs.explorer.badge_plots_tooltip')" placement="top">
                                    <span class="meta-badge is-plots">{{ $t("views.apiDocs.shell.service_plots") }}</span>
                                </help-tooltip>
                                <help-tooltip v-if="op.service === 'analysis'" :content="$t('views.apiDocs.explorer.badge_analysis_tooltip')" placement="top">
                                    <span class="meta-badge is-analysis">{{ $t("views.apiDocs.shell.service_analysis") }}</span>
                                </help-tooltip>
                                <help-tooltip v-if="op.hasBase64" :content="$t('views.apiDocs.explorer.badge_base64_tooltip')" placement="top">
                                    <span class="meta-badge is-b64">Base64</span>
                                </help-tooltip>
                            </span>
                            <i
                                class="op-chevron"
                                :class="expandedOps[op.key] ? 'el-icon-arrow-up' : 'el-icon-arrow-down'"
                                aria-hidden="true"
                            ></i>
                        </button>

                        <div v-if="expandedOps[op.key]" class="op-card__body">
                            <p v-if="op.description" class="op-desc">{{ op.description }}</p>

                            <div class="op-meta-line">
                                <span><strong>{{ $t("views.apiDocs.explorer.server_label") }}</strong> <code>{{ op.serverUrl }}</code></span>
                                <span><strong>{{ $t("views.apiDocs.explorer.operation_id_label") }}</strong> <code>{{ op.operationId }}</code></span>
                            </div>

                            <!-- Parameters documentation -->
                            <div v-if="op.parameters.length > 0" class="op-section">
                                <h4 class="op-section__title">{{ $t("views.apiDocs.explorer.parameters_heading") }}</h4>
                                <div class="spec-table-wrap">
                                    <table class="spec-table">
                                        <thead>
                                            <tr>
                                                <th>{{ $t("globals.common.name") }}</th>
                                                <th>{{ $t("views.apiDocs.explorer.col_in") }}</th>
                                                <th>{{ $t("globals.common.type") }}</th>
                                                <th>{{ $t("views.apiDocs.explorer.col_description") }}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="p in op.parameters" :key="p.in + ':' + p.name">
                                                <td>
                                                    <code>{{ p.name }}</code>
                                                    <span v-if="p.required" class="req-star">{{ $t("views.apiDocs.explorer.required_badge") }}</span>
                                                </td>
                                                <td><span class="in-pill">{{ p.in }}</span></td>
                                                <td><code>{{ formatParamType(p.schema) }}</code></td>
                                                <td>{{ p.description || "—" }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <!-- Base64 raw JSON reference -->
                            <div v-if="op.hasBase64" class="op-section">
                                <h4 class="op-section__title">{{ $t("views.apiDocs.explorer.b64_examples_heading") }}</h4>
                                <div v-for="(sampleVal, fieldName) in op.base64Fields" :key="fieldName" class="b64-sample">
                                    <div class="b64-sample__head">
                                        <code>{{ fieldName }}</code>
                                        <span>{{ $t("views.apiDocs.explorer.b64_field_hint") }}</span>
                                    </div>
                                    <pre class="mini-code"><code>{{ formatPretty(sampleVal) }}</code></pre>
                                </div>
                            </div>

                            <!-- Request body schema -->
                            <div v-if="op.bodyContentType" class="op-section">
                                <h4 class="op-section__title">
                                    {{ $t("views.apiDocs.explorer.request_body_heading") }} <code class="ct-badge">{{ op.bodyContentType }}</code>
                                </h4>
                                <div v-if="op.bodyProperties.length > 0" class="spec-table-wrap">
                                    <table class="spec-table">
                                        <thead>
                                            <tr>
                                                <th>{{ $t("views.apiDocs.explorer.col_field") }}</th>
                                                <th>{{ $t("globals.common.type") }}</th>
                                                <th>{{ $t("views.apiDocs.explorer.col_description") }}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="prop in op.bodyProperties" :key="prop.name">
                                                <td>
                                                    <code>{{ prop.name }}</code>
                                                    <span v-if="prop.required" class="req-star">{{ $t("views.apiDocs.explorer.required_badge") }}</span>
                                                </td>
                                                <td><code>{{ prop.type }}</code></td>
                                                <td>{{ prop.description || "—" }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <pre v-if="op.bodyExampleText" class="mini-code"><code>{{ op.bodyExampleText }}</code></pre>
                            </div>

                            <!-- Responses -->
                            <div class="op-section">
                                <h4 class="op-section__title">{{ $t("views.apiDocs.explorer.responses_heading") }}</h4>
                                <div class="resp-list">
                                    <div v-for="resp in op.responseList" :key="resp.code" class="resp-row">
                                        <span class="http-code" :class="httpCodeTone(resp.code)">{{ resp.code }}</span>
                                        <span class="resp-desc">{{ resp.description }}</span>
                                    </div>
                                </div>
                            </div>

                            <!-- Interactive Try-It-Out -->
                            <div class="try-box">
                                <div class="try-box__head">
                                    <h4 class="op-section__title" style="margin: 0;">{{ $t("views.apiDocs.explorer.try_it_out") }}</h4>
                                    <div class="try-box__actions">
                                        <el-button size="mini" plain icon="el-icon-document-copy" @click="copyCurl(op)">
                                            {{ $t("views.apiDocs.explorer.copy_curl") }}
                                        </el-button>
                                        <help-tooltip
                                            :disabled="!(isMutating(op.method) || op.adminOnly)"
                                            :content="op.adminOnly ? $t('views.apiDocs.explorer.execute_admin_tooltip') : $t('views.apiDocs.explorer.execute_mutating_tooltip')"
                                            tone="warning"
                                            placement="top"
                                        >
                                            <el-button
                                                size="mini"
                                                :type="isMutating(op.method) || op.adminOnly ? 'warning' : 'primary'"
                                                icon="el-icon-video-play"
                                                :loading="Boolean(tryState[op.key] && tryState[op.key].loading)"
                                                @click="executeOperation(op)"
                                            >
                                                {{ $t("views.apiDocs.explorer.execute_btn") }}
                                            </el-button>
                                        </help-tooltip>
                                    </div>
                                </div>

                                <p v-if="op.sessionOnly && authSource !== 'session'" class="session-warn">
                                    {{ $t("views.apiDocs.explorer.session_warn") }}
                                </p>

                                <div v-if="tryState[op.key]" class="try-inputs">
                                    <div v-for="p in op.parameters" :key="'in-' + p.in + ':' + p.name" class="try-field">
                                        <div class="try-field__label-row">
                                            <label>
                                                <code>{{ p.name }}</code>
                                                <span class="in-pill">{{ p.in }}</span>
                                                <span v-if="p.required" class="req-star">*</span>
                                            </label>
                                            <div v-if="op.base64Fields && typeof op.base64Fields[p.name] !== 'undefined'" class="try-field__helpers">
                                                <button type="button" class="inline-link-btn" @click="fillEncodedExample(op, p.name)">
                                                    {{ $t("views.apiDocs.explorer.fill_encoded_example") }}
                                                </button>
                                                <button type="button" class="inline-link-btn" @click="encodeFieldInPlace(op, p.name)">
                                                    {{ $t("views.apiDocs.explorer.encode_json_to_b64") }}
                                                </button>
                                            </div>
                                        </div>
                                        <el-input
                                            v-model="tryState[op.key].params[p.name]"
                                            size="mini"
                                            class="mono-field"
                                            :placeholder="p.in === 'path' ? $t('views.apiDocs.explorer.enter_param_placeholder', { name: p.name }) : $t('globals.common.optional')"
                                        ></el-input>
                                    </div>

                                    <div v-if="op.bodyContentType && op.bodyContentType !== 'multipart/form-data'" class="try-field">
                                        <div class="try-field__label-row">
                                            <label>{{ $t("views.apiDocs.explorer.request_body_inline") }} (<code>{{ op.bodyContentType }}</code>)</label>
                                            <button
                                                v-if="op.bodyContentType === 'application/x-www-form-urlencoded'"
                                                type="button"
                                                class="inline-link-btn"
                                                @click="encodeBodySubmitData(op)"
                                            >
                                                {{ $t("views.apiDocs.explorer.wrap_submit_data") }}
                                            </button>
                                        </div>
                                        <el-input
                                            v-model="tryState[op.key].body"
                                            type="textarea"
                                            :rows="4"
                                            class="mono-field"
                                            placeholder="{}"
                                        ></el-input>
                                    </div>
                                    <p v-else-if="op.bodyContentType === 'multipart/form-data'" class="multipart-note">
                                        {{ $t("views.apiDocs.explorer.multipart_note_prefix") }} <code>curl -F "file=@dataset.csv"</code> {{ $t("views.apiDocs.explorer.multipart_note_suffix") }}
                                    </p>

                                    <div class="curl-preview">
                                        <div class="curl-preview__label">{{ $t("views.apiDocs.explorer.curl_preview") }}</div>
                                        <pre class="mini-code is-dark"><code>{{ buildCurl(op, false) }}</code></pre>
                                    </div>

                                    <!-- Live response -->
                                    <div v-if="tryState[op.key].result" class="live-resp">
                                        <div class="live-resp__meta">
                                            <span class="http-code" :class="httpCodeTone(tryState[op.key].result.status)">
                                                {{ $t("views.apiDocs.explorer.http_status", { status: tryState[op.key].result.status || "ERR" }) }}
                                            </span>
                                            <span>{{ $t("views.apiDocs.explorer.elapsed_ms", { ms: tryState[op.key].result.elapsedMs }) }}</span>
                                            <span v-if="tryState[op.key].result.contentType" class="live-resp__ct">
                                                {{ tryState[op.key].result.contentType }}
                                            </span>
                                            <el-button
                                                v-if="tryState[op.key].result.rawText"
                                                size="mini"
                                                type="text"
                                                icon="el-icon-document-copy"
                                                @click="copyResponse(tryState[op.key].result.rawText)"
                                            >
                                                {{ $t("views.apiDocs.explorer.copy_response") }}
                                            </el-button>
                                        </div>
                                        <pre class="mini-code is-dark live-resp__body"><code>{{ tryState[op.key].result.displayText }}</code></pre>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>
</template>

<script>
import axios from "axios";
import { revealUserApiKey } from "@/api/backend";
import {
    copyTextToClipboard,
    encodeBase64Utf8,
    formatAuthHeaderLine,
    applyAuthHeader,
    shellEscapeSingle,
} from "../utils";

var MAX_RESPONSE_PREVIEW_CHARS = 120000;

export default {
    name: "OpenApiExplorer",
    props: {
        spec: {
            type: Object,
            default: null,
        },
        loading: {
            type: Boolean,
            default: false,
        },
        keys: {
            type: Array,
            default: function () {
                return [];
            },
        },
        backendUrl: {
            type: String,
            default: "",
        },
        plotsUrl: {
            type: String,
            default: "",
        },
        analysisUrl: {
            type: String,
            default: "",
        },
    },
    data: function () {
        return {
            searchQuery: "",
            serviceFilter: "all",
            methodFilter: "ALL",
            selectedTag: "ALL",
            authSource: "session",
            headerMode: "bearer",
            manualApiKey: "",
            showManualKey: false,
            secretCache: Object.create(null),
            expandedOps: {},
            tryState: {},
        };
    },
    computed: {
        activeKeys: function () {
            return (this.keys || []).filter(function (k) {
                return k && !k.is_expired;
            });
        },
        tagDescriptions: function () {
            var map = Object.create(null);
            var tags = this.spec && Array.isArray(this.spec.tags) ? this.spec.tags : [];
            for (var i = 0; i < tags.length; i++) {
                map[tags[i].name] = tags[i].description || "";
            }
            return map;
        },
        tagOrderMap: function () {
            var map = Object.create(null);
            var tags = this.spec && Array.isArray(this.spec.tags) ? this.spec.tags : [];
            for (var i = 0; i < tags.length; i++) {
                map[tags[i].name] = i;
            }
            return map;
        },
        allOperations: function () {
            if (!this.spec || !this.spec.paths) {
                return [];
            }
            var defaultBackend = String(
                this.backendUrl ||
                    (this.spec.servers && this.spec.servers[0] && this.spec.servers[0].url) ||
                    ""
            ).replace(/\/+$/, "");
            var defaultPlots = String(this.plotsUrl || "").replace(/\/+$/, "");
            var defaultAnalysis = String(this.analysisUrl || "").replace(/\/+$/, "");
            var list = [];
            var pathKeys = Object.keys(this.spec.paths);
            var methodOrder = ["get", "post", "put", "patch", "delete"];

            for (var i = 0; i < pathKeys.length; i++) {
                var p = pathKeys[i];
                var item = this.spec.paths[p] || {};
                for (var mIdx = 0; mIdx < methodOrder.length; mIdx++) {
                    var m = methodOrder[mIdx];
                    if (!item[m]) {
                        continue;
                    }
                    var op = item[m];
                    var service = op["x-service"] || "backend";
                    var serverUrl =
                        op.servers && op.servers[0] && op.servers[0].url
                            ? String(op.servers[0].url).replace(/\/+$/, "")
                            : service === "plots"
                            ? defaultPlots
                            : service === "analysis"
                            ? defaultAnalysis
                            : defaultBackend;
                    var tag = Array.isArray(op.tags) && op.tags.length > 0 ? op.tags[0] : this.$t("views.apiDocs.explorer.default_tag");
                    var base64Fields = op["x-base64-fields"] && typeof op["x-base64-fields"] === "object" ? op["x-base64-fields"] : null;
                    var hasBase64 = Boolean(base64Fields && Object.keys(base64Fields).length > 0);
                    var bodyInfo = this.extractBodyInfo(op.requestBody);
                    var respMap = op.responses && typeof op.responses === "object" ? op.responses : {};
                    var respList = Object.keys(respMap).map(function (code) {
                        return {
                            code: code,
                            description: (respMap[code] && respMap[code].description) || "",
                        };
                    });

                    list.push({
                        key: m.toUpperCase() + " " + p,
                        method: m.toUpperCase(),
                        path: p,
                        service: service,
                        serverUrl: serverUrl,
                        tag: tag,
                        summary: op.summary || p,
                        description: op.description || "",
                        operationId: op.operationId || "",
                        adminOnly: Boolean(op["x-admin-only"]),
                        sessionOnly: Boolean(op["x-session-only"]),
                        isPublic: Boolean(op["x-public"]),
                        parameters: Array.isArray(op.parameters) ? op.parameters : [],
                        base64Fields: base64Fields,
                        hasBase64: hasBase64,
                        bodyContentType: bodyInfo.contentType,
                        bodyProperties: bodyInfo.properties,
                        bodyExampleText: bodyInfo.exampleText,
                        responseList: respList,
                        searchBlob: [
                            m,
                            p,
                            op.summary || "",
                            op.description || "",
                            tag,
                            op.operationId || "",
                            service,
                        ]
                            .join(" ")
                            .toLowerCase(),
                    });
                }
            }
            return list;
        },
        serviceCounts: function () {
            var counts = { backend: 0, plots: 0, analysis: 0 };
            for (var i = 0; i < this.allOperations.length; i++) {
                var svc = this.allOperations[i].service;
                if (typeof counts[svc] === "number") {
                    counts[svc]++;
                }
            }
            return counts;
        },
        filteredBeforeTag: function () {
            var q = String(this.searchQuery || "").trim().toLowerCase();
            var svc = this.serviceFilter;
            var meth = this.methodFilter;
            return this.allOperations.filter(function (op) {
                if (svc !== "all" && op.service !== svc) {
                    return false;
                }
                if (meth !== "ALL" && op.method !== meth) {
                    return false;
                }
                if (q && op.searchBlob.indexOf(q) === -1) {
                    return false;
                }
                return true;
            });
        },
        availableTags: function () {
            var counts = Object.create(null);
            for (var i = 0; i < this.filteredBeforeTag.length; i++) {
                var t = this.filteredBeforeTag[i].tag;
                counts[t] = (counts[t] || 0) + 1;
            }
            var orderMap = this.tagOrderMap;
            return Object.keys(counts)
                .sort(function (a, b) {
                    var oa = typeof orderMap[a] === "number" ? orderMap[a] : 999;
                    var ob = typeof orderMap[b] === "number" ? orderMap[b] : 999;
                    return oa !== ob ? oa - ob : a.localeCompare(b);
                })
                .map(function (name) {
                    return { name: name, count: counts[name] };
                });
        },
        groupedOperations: function () {
            var tagFilter = this.selectedTag;
            var groupsMap = Object.create(null);
            for (var i = 0; i < this.filteredBeforeTag.length; i++) {
                var op = this.filteredBeforeTag[i];
                if (tagFilter !== "ALL" && op.tag !== tagFilter) {
                    continue;
                }
                if (!groupsMap[op.tag]) {
                    groupsMap[op.tag] = [];
                }
                groupsMap[op.tag].push(op);
            }
            var orderMap = this.tagOrderMap;
            var descMap = this.tagDescriptions;
            return Object.keys(groupsMap)
                .sort(function (a, b) {
                    var oa = typeof orderMap[a] === "number" ? orderMap[a] : 999;
                    var ob = typeof orderMap[b] === "number" ? orderMap[b] : 999;
                    return oa !== ob ? oa - ob : a.localeCompare(b);
                })
                .map(function (name) {
                    return {
                        name: name,
                        description: descMap[name] || "",
                        operations: groupsMap[name],
                    };
                });
        },
    },
    watch: {
        keys: function () {
            if (this.authSource.indexOf("key:") === 0) {
                var targetId = this.authSource.slice(4);
                var stillValid = this.activeKeys.some(function (k) {
                    return String(k.id) === targetId;
                });
                if (!stillValid) {
                    this.authSource = "session";
                }
            }
        },
    },
    beforeDestroy: function () {
        this.secretCache = Object.create(null);
        this.manualApiKey = "";
    },
    methods: {
        clearCachedKey: function (id) {
            var k = String(id);
            if (this.secretCache[k]) {
                delete this.secretCache[k];
            }
            if (this.authSource === "key:" + k) {
                this.authSource = "session";
            }
        },
        handleAuthSourceChange: function () {
            if (this.authSource !== "manual") {
                this.showManualKey = false;
            }
        },
        resetFilters: function () {
            this.searchQuery = "";
            this.serviceFilter = "all";
            this.methodFilter = "ALL";
            this.selectedTag = "ALL";
        },
        extractBodyInfo: function (requestBody) {
            if (!requestBody || !requestBody.content || typeof requestBody.content !== "object") {
                return { contentType: "", properties: [], exampleText: "" };
            }
            var contentTypes = Object.keys(requestBody.content);
            if (contentTypes.length === 0) {
                return { contentType: "", properties: [], exampleText: "" };
            }
            var ct = contentTypes[0];
            var media = requestBody.content[ct] || {};
            var schema = media.schema || {};
            var reqList = Array.isArray(schema.required) ? schema.required : [];
            var propsObj = schema.properties && typeof schema.properties === "object" ? schema.properties : {};
            var properties = Object.keys(propsObj).map(function (name) {
                var def = propsObj[name] || {};
                var t = def.type || "any";
                if (def.format) {
                    t += " (" + def.format + ")";
                }
                if (def.nullable) {
                    t += " | null";
                }
                return {
                    name: name,
                    type: t,
                    required: reqList.indexOf(name) !== -1,
                    description: def.description || "",
                };
            });
            var exampleText = "";
            if (typeof media.example !== "undefined") {
                if (ct === "application/x-www-form-urlencoded" && typeof media.example === "object") {
                    exampleText = Object.keys(media.example)
                        .map(function (k) {
                            return k + "=" + media.example[k];
                        })
                        .join("&");
                } else {
                    exampleText = JSON.stringify(media.example, null, 2);
                }
            }
            return { contentType: ct, properties: properties, exampleText: exampleText };
        },
        ensureTryState: function (op) {
            if (this.tryState[op.key]) {
                return;
            }
            var params = {};
            for (var i = 0; i < op.parameters.length; i++) {
                var p = op.parameters[i];
                if (p.schema && typeof p.schema.default !== "undefined") {
                    params[p.name] = String(p.schema.default);
                } else {
                    params[p.name] = "";
                }
            }
            this.$set(this.tryState, op.key, {
                params: params,
                body: op.bodyExampleText || (op.bodyContentType === "application/json" ? "{}" : ""),
                loading: false,
                result: null,
            });
        },
        toggleOperation: function (op) {
            if (this.expandedOps[op.key]) {
                this.$delete(this.expandedOps, op.key);
            } else {
                this.ensureTryState(op);
                this.$set(this.expandedOps, op.key, true);
            }
        },
        expandVisible: function () {
            var count = 0;
            for (var g = 0; g < this.groupedOperations.length; g++) {
                var ops = this.groupedOperations[g].operations;
                for (var i = 0; i < ops.length; i++) {
                    this.ensureTryState(ops[i]);
                    this.$set(this.expandedOps, ops[i].key, true);
                    count++;
                    if (count >= 40) {
                        this.$message.info(this.$t("views.apiDocs.explorer.toasts.expanded_limit"));
                        return;
                    }
                }
            }
        },
        collapseAll: function () {
            this.expandedOps = {};
        },
        formatParamType: function (schema) {
            if (!schema) {
                return "string";
            }
            var out = schema.type || "string";
            if (Array.isArray(schema.enum) && schema.enum.length > 0) {
                out += " [" + schema.enum.join(" | ") + "]";
            }
            return out;
        },
        formatPretty: function (val) {
            if (typeof val === "string") {
                return val;
            }
            try {
                return JSON.stringify(val, null, 2);
            } catch (e) {
                return String(val);
            }
        },
        httpCodeTone: function (code) {
            var n = parseInt(code, 10);
            if (n >= 200 && n < 300) {
                return "is-2xx";
            }
            if (n >= 400 && n < 500) {
                return "is-4xx";
            }
            if (n >= 500 || !n) {
                return "is-5xx";
            }
            return "is-info";
        },
        isMutating: function (method) {
            return method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE";
        },
        fillEncodedExample: function (op, paramName) {
            this.ensureTryState(op);
            var sample = op.base64Fields[paramName];
            var str = typeof sample === "string" ? sample : JSON.stringify(sample);
            this.$set(this.tryState[op.key].params, paramName, encodeBase64Utf8(str));
        },
        encodeFieldInPlace: function (op, paramName) {
            this.ensureTryState(op);
            var current = String(this.tryState[op.key].params[paramName] || "").trim();
            if (!current) {
                this.fillEncodedExample(op, paramName);
                return;
            }
            this.$set(this.tryState[op.key].params, paramName, encodeBase64Utf8(current));
            this.$message.success(this.$t("views.apiDocs.explorer.toasts.encoded_param", { name: paramName }));
        },
        encodeBodySubmitData: function (op) {
            this.ensureTryState(op);
            var raw = String(this.tryState[op.key].body || "").trim();
            if (!raw) {
                return;
            }
            try {
                var parsed = JSON.parse(raw);
                this.tryState[op.key].body = "submitData=" + encodeBase64Utf8(JSON.stringify(parsed));
                this.$message.success(this.$t("views.apiDocs.explorer.toasts.wrapped_body"));
            } catch (e) {
                this.$message.warning(this.$t("views.apiDocs.explorer.toasts.enter_raw_json"));
            }
        },
        buildResolvedUrl: function (op) {
            var state = this.tryState[op.key];
            var params = state ? state.params : {};
            var resolvedPath = op.path.replace(/\{([^}]+)\}/g, function (match, name) {
                var v = params && typeof params[name] === "string" ? params[name].trim() : "";
                return v !== "" ? v : "{" + name + "}";
            });
            var queryParts = [];
            for (var i = 0; i < op.parameters.length; i++) {
                var p = op.parameters[i];
                if (p.in !== "query") {
                    continue;
                }
                var qv = params && typeof params[p.name] === "string" ? params[p.name].trim() : "";
                if (qv !== "") {
                    queryParts.push(encodeURIComponent(p.name) + "=" + encodeURIComponent(qv));
                }
            }
            return op.serverUrl + resolvedPath + (queryParts.length > 0 ? "?" + queryParts.join("&") : "");
        },
        buildCurl: function (op) {
            var url = this.buildResolvedUrl(op);
            var parts = ["curl -sS"];
            if (op.method !== "GET") {
                parts.push("-X " + op.method);
            }
            if (!op.isPublic) {
                var placeholder = this.authSource === "session" ? "<SESSION_TOKEN>" : "pdr_live_YOUR_API_KEY";
                parts.push("-H " + shellEscapeSingle(formatAuthHeaderLine(this.headerMode, placeholder)));
            }
            var state = this.tryState[op.key];
            if (op.bodyContentType && op.bodyContentType !== "multipart/form-data" && state && String(state.body || "").trim() !== "") {
                parts.push("-H " + shellEscapeSingle("Content-Type: " + op.bodyContentType));
                parts.push("--data-raw " + shellEscapeSingle(state.body));
            }
            parts.push(shellEscapeSingle(url));
            return parts.join(" \\\n  ");
        },
        copyCurl: function (op) {
            var self = this;
            copyTextToClipboard(self.buildCurl(op))
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.explorer.toasts.curl_copied"));
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.shell.toasts.copy_failed"));
                });
        },
        resolveCredential: function () {
            var self = this;
            if (self.authSource === "session") {
                var sess = self.$store && self.$store.getters ? self.$store.getters.auth_token : "";
                return Promise.resolve(sess || "");
            }
            if (self.authSource === "manual") {
                return Promise.resolve(String(self.manualApiKey || "").trim());
            }
            if (self.authSource.indexOf("key:") === 0) {
                var id = self.authSource.slice(4);
                if (self.secretCache[id]) {
                    return Promise.resolve(self.secretCache[id]);
                }
                return revealUserApiKey(id, { silentError: true }).then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (!data || !data.success || !data.key || !data.key.api_key) {
                        throw new Error(self.$t("views.apiDocs.explorer.toasts.retrieve_key_failed"));
                    }
                    self.secretCache[id] = data.key.api_key;
                    return data.key.api_key;
                });
            }
            return Promise.resolve("");
        },
        executeOperation: function (op) {
            var self = this;
            self.ensureTryState(op);
            var state = self.tryState[op.key];

            // Verify all required path params have values
            for (var i = 0; i < op.parameters.length; i++) {
                var p = op.parameters[i];
                if (p.in === "path" && !String(state.params[p.name] || "").trim()) {
                    self.$message.warning(self.$t("views.apiDocs.explorer.toasts.missing_path_param", { name: p.name }));
                    return;
                }
            }

            if (op.bodyContentType === "multipart/form-data") {
                self.$message.info(self.$t("views.apiDocs.explorer.toasts.multipart_info"));
                return;
            }

            var runNow = function () {
                var headers = { Accept: "application/json, text/plain, */*" };
                var dataPayload;
                if (op.bodyContentType === "application/json" && String(state.body || "").trim() !== "") {
                    try {
                        dataPayload = JSON.parse(state.body);
                        headers["Content-Type"] = "application/json";
                    } catch (eJson) {
                        self.$message.warning(self.$t("views.apiDocs.explorer.toasts.invalid_body_json"));
                        return;
                    }
                } else if (op.bodyContentType === "application/x-www-form-urlencoded" && String(state.body || "").trim() !== "") {
                    dataPayload = state.body;
                    headers["Content-Type"] = "application/x-www-form-urlencoded";
                }

                state.loading = true;
                var url = self.buildResolvedUrl(op);
                var t0 = typeof performance !== "undefined" ? performance.now() : Date.now();

                self.resolveCredential()
                    .then(function (token) {
                        if (!op.isPublic) {
                            applyAuthHeader(headers, self.headerMode, token);
                        }
                        return axios.request({
                            url: url,
                            method: op.method,
                            headers: headers,
                            data: dataPayload,
                            timeout: 45000,
                            responseType: "text",
                            transformResponse: [
                                function (raw) {
                                    return raw;
                                },
                            ],
                            validateStatus: function () {
                                return true;
                            },
                        });
                    })
                    .then(function (resp) {
                        var t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
                        var ct = (resp.headers && (resp.headers["content-type"] || resp.headers["Content-Type"])) || "";
                        var rawText = typeof resp.data === "string" ? resp.data : JSON.stringify(resp.data);
                        var formatted = rawText;
                        if (ct.indexOf("application/json") !== -1 || (rawText && (rawText.charAt(0) === "{" || rawText.charAt(0) === "["))) {
                            try {
                                formatted = JSON.stringify(JSON.parse(rawText), null, 2);
                            } catch (eFmt) {
                                formatted = rawText;
                            }
                        }
                        var displayText =
                            formatted.length > MAX_RESPONSE_PREVIEW_CHARS
                                ? formatted.slice(0, MAX_RESPONSE_PREVIEW_CHARS) + "\n\n" + self.$t("views.apiDocs.explorer.toasts.preview_truncated")
                                : formatted;
                        state.result = {
                            status: resp.status,
                            elapsedMs: Math.max(1, Math.round(t1 - t0)),
                            contentType: ct,
                            rawText: formatted,
                            displayText: displayText || self.$t("views.apiDocs.explorer.toasts.empty_body"),
                        };
                    })
                    .catch(function (err) {
                        var t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
                        state.result = {
                            status: 0,
                            elapsedMs: Math.max(1, Math.round(t1 - t0)),
                            contentType: "error",
                            rawText: String((err && err.message) || self.$t("views.apiDocs.explorer.toasts.request_failed")),
                            displayText: String((err && err.message) || self.$t("views.apiDocs.explorer.toasts.network_error")),
                        };
                    })
                    .then(function () {
                        state.loading = false;
                    });
            };

            if (self.isMutating(op.method) || op.adminOnly) {
                self.$confirm(
                    self.$t("views.apiDocs.explorer.toasts.confirm_live_body", { method: op.method, path: op.path }),
                    self.$t(op.adminOnly ? "views.apiDocs.explorer.toasts.confirm_admin_title" : "views.apiDocs.explorer.toasts.confirm_live_title"),
                    {
                        confirmButtonText: self.$t("views.apiDocs.explorer.execute_btn"),
                        cancelButtonText: self.$t("globals.buttons.cancel"),
                        type: "warning",
                    }
                )
                    .then(runNow)
                    .catch(function () {});
            } else {
                runNow();
            }
        },
        copyResponse: function (text) {
            var self = this;
            copyTextToClipboard(text)
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.explorer.toasts.response_copied"));
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.shell.toasts.copy_failed"));
                });
        },
    },
};
</script>

<style lang="scss" scoped>
.openapi-explorer {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.auth-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 14px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;

    &__field {
        flex: 1 1 260px;
        min-width: 0;

        &--narrow {
            flex: 0 1 210px;
        }
    }

    &__label {
        display: block;
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
        margin-bottom: 4px;

        &--help {
            display: inline-flex;
            align-items: center;
            gap: 2px;
        }
    }
}

.filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;

    &__search {
        flex: 1 1 240px;
        min-width: 0;
    }

    &__service-wrap {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        flex: 0 0 auto;
        max-width: 100%;
    }

    &__service {
        flex: 0 0 auto;
        max-width: 100%;
        overflow-x: auto;
    }

    &__method {
        width: 132px;
        flex: 0 0 auto;
    }

    &__expand {
        display: inline-flex;
        gap: 6px;
        margin-left: auto;
    }
}

.tag-strip {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    padding-bottom: 4px;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x pan-y;
    scrollbar-width: thin;
}

.tag-pill {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;

    span {
        font-size: 11px;
        padding: 0 6px;
        border-radius: 999px;
        background: #f1f5f9;
        color: #475569;
    }

    &:hover {
        border-color: #2563eb;
        color: #1d4ed8;
    }

    &.is-active {
        background: #0f172a;
        border-color: #0f172a;
        color: #ffffff;

        span {
            background: rgba(255, 255, 255, 0.18);
            color: #f8fafc;
        }
    }

    &.is-admin-tag:not(.is-active) {
        border-color: #93c5fd;
        background: #eff6ff;
        color: #1d4ed8;
    }
}

.empty-box {
    text-align: center;
    padding: 38px 16px;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    color: #64748b;
    background: #ffffff;
}

.tag-groups {
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.tag-group {
    &__header {
        margin-bottom: 8px;
    }

    &__title {
        margin: 0;
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
        display: flex;
        align-items: center;
        gap: 7px;
    }

    &__shield {
        color: #2563eb;
        font-size: 14px;
    }

    &__count {
        font-size: 11.5px;
        font-weight: 600;
        padding: 1px 7px;
        border-radius: 999px;
        background: #e2e8f0;
        color: #334155;
    }

    &__desc {
        margin: 2px 0 0;
        font-size: 12.5px;
        color: #64748b;
    }
}

.op-list {
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.op-card {
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    overflow: hidden;

    &.is-get {
        border-left: 3px solid #2563eb;
    }

    &.is-post {
        border-left: 3px solid #059669;
    }

    &.is-put,
    &.is-patch {
        border-left: 3px solid #d97706;
    }

    &.is-delete {
        border-left: 3px solid #dc2626;
    }

    &__summary {
        width: 100%;
        border: none;
        background: #ffffff;
        padding: 9px 12px;
        display: flex;
        align-items: center;
        gap: 10px;
        text-align: left;
        cursor: pointer;
        flex-wrap: wrap;

        &:hover {
            background: #f8fafc;
        }
    }

    &__body {
        padding: 12px 14px 14px;
        border-top: 1px solid #e2e8f0;
        background: #fcfdff;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
}

.method-badge {
    flex: 0 0 58px;
    text-align: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    padding: 3px 6px;
    border-radius: 5px;
    color: #ffffff;

    &.is-get {
        background: #2563eb;
    }

    &.is-post {
        background: #059669;
    }

    &.is-put,
    &.is-patch {
        background: #d97706;
    }

    &.is-delete {
        background: #dc2626;
    }
}

.op-path {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12.5px;
    font-weight: 600;
    color: #0f172a;
    text-transform: none;
    word-break: break-all;
}

.op-title {
    font-size: 12.5px;
    color: #475569;
    flex: 1 1 180px;
    min-width: 0;
    word-break: normal;
    overflow-wrap: break-word;
}

.op-badges {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
}

.meta-badge {
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 999px;
    white-space: nowrap;

    &.is-admin {
        background: #dbeafe;
        color: #1d4ed8;
    }

    &.is-session {
        background: #fef3c7;
        color: #92400e;
    }

    &.is-public {
        background: #ecfdf5;
        color: #047857;
    }

    &.is-plots {
        background: #f3e8ff;
        color: #6b21a8;
    }

    &.is-analysis {
        background: #e0e7ff;
        color: #3730a3;
    }

    &.is-b64 {
        background: #f1f5f9;
        color: #475569;
    }
}

.op-chevron {
    color: #64748b;
    font-size: 13px;
    margin-left: auto;
}

.op-desc {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: #334155;
    word-break: normal;
    overflow-wrap: break-word;
}

.op-meta-line {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    font-size: 12px;
    color: #475569;

    code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        background: #f1f5f9;
        padding: 1px 6px;
        border-radius: 4px;
        color: #0f172a;
        text-transform: none;
        word-break: break-all;
    }
}

.op-section {
    &__title {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #475569;
    }
}

.ct-badge {
    text-transform: none;
    letter-spacing: 0;
    font-weight: 600;
    background: #e2e8f0;
    color: #0f172a;
    padding: 1px 6px;
    border-radius: 4px;
    margin-left: 4px;
}

.spec-table-wrap {
    overflow-x: auto;
}

.spec-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
    background: #ffffff;
    border: 1px solid #e2e8f0;

    th,
    td {
        padding: 7px 9px;
        border-bottom: 1px solid #f1f5f9;
        text-align: left;
        word-break: normal;
        overflow-wrap: break-word;
    }

    th {
        background: #f8fafc;
        color: #475569;
        font-size: 11.5px;
    }

    code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        text-transform: none;
    }
}

.req-star {
    margin-left: 4px;
    font-size: 10.5px;
    font-weight: 700;
    color: #dc2626;
}

.in-pill {
    display: inline-block;
    font-size: 10.5px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 4px;
    background: #f1f5f9;
    color: #475569;
}

.b64-sample {
    margin-bottom: 8px;

    &__head {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: #64748b;
        margin-bottom: 4px;

        code {
            color: #0f172a;
            font-weight: 600;
        }
    }
}

.mini-code {
    margin: 0;
    padding: 10px 12px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.8px;
    line-height: 1.5;
    overflow-x: auto;
    text-transform: none;

    &.is-dark {
        background: #0f172a;
        color: #e2e8f0;
    }
}

.resp-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.resp-row {
    display: flex;
    align-items: baseline;
    gap: 9px;
    font-size: 12.5px;
    color: #334155;
}

.http-code {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 4px;

    &.is-2xx {
        background: #ecfdf5;
        color: #047857;
    }

    &.is-4xx {
        background: #fef3c7;
        color: #92400e;
    }

    &.is-5xx {
        background: #fef2f2;
        color: #b91c1c;
    }

    &.is-info {
        background: #eff6ff;
        color: #1d4ed8;
    }
}

.try-box {
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 12px;
    background: #ffffff;

    &__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 10px;
    }

    &__actions {
        display: inline-flex;
        gap: 6px;
    }
}

.session-warn {
    margin: 0 0 10px;
    padding: 7px 10px;
    border-radius: 6px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 12px;
}

.try-inputs {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.try-field {
    &__label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 4px;
        font-size: 12px;
        color: #334155;
    }

    &__helpers {
        display: inline-flex;
        gap: 10px;
        flex-wrap: wrap;
    }
}

.inline-link-btn {
    border: none;
    background: transparent;
    padding: 0;
    color: #2563eb;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
        text-decoration: underline;
    }
}

.mono-field /deep/ input,
.mono-field /deep/ textarea {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
}

.multipart-note {
    margin: 0;
    font-size: 12px;
    color: #64748b;
}

.curl-preview {
    &__label {
        font-size: 11px;
        font-weight: 600;
        color: #64748b;
        margin-bottom: 4px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
    }
}

.live-resp {
    &__meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 12px;
        color: #475569;
        margin-bottom: 5px;
    }

    &__ct {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        color: #64748b;
    }

    &__body {
        max-height: 360px;
        overflow: auto;
    }
}

@media (max-width: 767px) {
    .filter-bar__method {
        width: 100%;
    }

    .filter-bar__expand {
        margin-left: 0;
    }
}
</style>
