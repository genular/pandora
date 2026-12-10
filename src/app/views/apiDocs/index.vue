<template>
    <div class="app-container api-docs-page">
        <header class="api-hero">
            <div class="api-hero__left">
                <div class="api-hero__eyebrow">
                    <span class="scope-pill" :class="{ 'is-admin': effectiveIsAdmin }">
                        <i :class="effectiveIsAdmin ? 'fa fa-shield' : 'el-icon-user'" aria-hidden="true"></i>
                        {{ effectiveIsAdmin ? $t("views.apiDocs.shell.scope_admin") : $t("views.apiDocs.shell.scope_standard") }}
                    </span>
                    <span v-if="endpointCounts.total > 0" class="count-pill">
                        {{ $tc("views.apiDocs.shell.spec_endpoints_count", endpointCounts.total, { count: endpointCounts.total }) }}
                    </span>
                </div>
                <h1 class="api-hero__title">{{ $t("views.apiDocs.shell.title") }}</h1>
                <p class="api-hero__subtitle">
                    {{ $t("views.apiDocs.shell.subtitle") }}
                </p>
            </div>
            <div class="api-hero__actions">
                <el-button size="small" plain icon="el-icon-refresh" :loading="keysLoading || specLoading" @click="refreshAll">
                    {{ $t("globals.common.refresh") }}
                </el-button>
                <el-button
                    size="small"
                    type="primary"
                    icon="el-icon-download"
                    :disabled="!spec"
                    @click="downloadOpenApiJson"
                >
                    {{ $t("views.apiDocs.shell.download_spec") }}
                </el-button>
            </div>
        </header>

        <!-- Service base URL bar -->
        <div class="servers-strip" :aria-label="$t('views.apiDocs.shell.servers_aria')">
            <div v-for="srv in serverChips" :key="srv.id" class="server-chip">
                <span class="server-chip__label">{{ srv.label }}</span>
                <code class="server-chip__url">{{ srv.url }}</code>
                <help-tooltip :content="$t('views.apiDocs.shell.copy_service_url', { label: srv.label })" placement="top">
                    <button
                        type="button"
                        class="server-chip__copy"
                        :aria-label="$t('views.apiDocs.shell.copy_service_url', { label: srv.label })"
                        @click="copyUrl(srv)"
                    >
                        <i class="el-icon-document-copy" aria-hidden="true"></i>
                    </button>
                </help-tooltip>
            </div>
        </div>

        <el-tabs v-model="activeTab" class="api-main-tabs" @tab-click="handleTabChange">
            <el-tab-pane name="keys">
                <span slot="label">
                    <i class="fa fa-key tab-icon" aria-hidden="true"></i>
                    {{ $t("views.apiDocs.shell.tab_keys") }}
                    <span v-if="keys.length > 0" class="tab-count">{{ keys.length }}</span>
                </span>
                <api-keys-panel
                    :keys="keys"
                    :max-keys="maxKeys"
                    :encryption-source="encryptionSource"
                    :loading="keysLoading"
                    :is-global-admin="effectiveIsAdmin"
                    :backend-url="resolvedBackendUrl"
                    :plots-url="resolvedPlotsUrl"
                    :is-compact="isMobile"
                    @refresh="loadKeys"
                    @changed="loadKeys"
                    @deleted="handleKeyDeleted"
                />
            </el-tab-pane>
            <el-tab-pane name="reference">
                <span slot="label">
                    <i class="fa fa-book tab-icon" aria-hidden="true"></i>
                    {{ $t("views.apiDocs.shell.tab_reference") }}
                    <span v-if="endpointCounts.total > 0" class="tab-count">{{ endpointCounts.total }}</span>
                </span>
                <open-api-explorer
                    ref="explorer"
                    :spec="spec"
                    :loading="specLoading"
                    :keys="keys"
                    :backend-url="resolvedBackendUrl"
                    :plots-url="resolvedPlotsUrl"
                    :analysis-url="resolvedAnalysisUrl"
                />
            </el-tab-pane>
        </el-tabs>
    </div>
</template>

<script>
import { mapGetters } from "vuex";
import { fetchUserApiKeys, fetchOpenApiSpec } from "@/api/backend";
import responsiveMixin from "@/utils/responsiveMixin";
import ApiKeysPanel from "./components/ApiKeysPanel";
import OpenApiExplorer from "./components/OpenApiExplorer";
import { copyTextToClipboard } from "./utils";

export default {
    name: "ApiDocsPage",
    mixins: [responsiveMixin],
    components: {
        ApiKeysPanel: ApiKeysPanel,
        OpenApiExplorer: OpenApiExplorer,
    },
    data: function () {
        var initialTab = this.$route && this.$route.query && this.$route.query.tab === "reference" ? "reference" : "keys";
        return {
            activeTab: initialTab,
            keys: [],
            maxKeys: 10,
            encryptionSource: "app_key",
            keysLoading: false,
            spec: null,
            specLoading: false,
        };
    },
    computed: Object.assign(
        {},
        mapGetters([
            "user_role",
            "user_settings_server_address_backend",
            "user_settings_server_address_plots",
            "user_settings_server_address_analysis",
        ]),
        {
            isGlobalAdmin: function () {
                return parseInt(this.user_role, 10) === 1;
            },
            effectiveIsAdmin: function () {
                if (this.spec && this.spec["x-pandora"] && typeof this.spec["x-pandora"].isAdmin === "boolean") {
                    return this.spec["x-pandora"].isAdmin;
                }
                return this.isGlobalAdmin;
            },
            endpointCounts: function () {
                if (this.spec && this.spec["x-pandora"] && this.spec["x-pandora"].endpointCounts) {
                    return this.spec["x-pandora"].endpointCounts;
                }
                return { backend: 0, plots: 0, analysis: 0, total: 0 };
            },
            resolvedBackendUrl: function () {
                if (this.spec && Array.isArray(this.spec.servers) && this.spec.servers[0] && this.spec.servers[0].url) {
                    return String(this.spec.servers[0].url).replace(/\/+$/, "");
                }
                return String(this.user_settings_server_address_backend || "").replace(/\/+$/, "");
            },
            resolvedPlotsUrl: function () {
                if (this.spec && Array.isArray(this.spec.servers) && this.spec.servers[1] && this.spec.servers[1].url) {
                    return String(this.spec.servers[1].url).replace(/\/+$/, "");
                }
                return String(this.user_settings_server_address_plots || "").replace(/\/+$/, "");
            },
            resolvedAnalysisUrl: function () {
                if (this.spec && Array.isArray(this.spec.servers) && this.spec.servers[2] && this.spec.servers[2].url) {
                    return String(this.spec.servers[2].url).replace(/\/+$/, "");
                }
                return String(this.user_settings_server_address_analysis || "").replace(/\/+$/, "");
            },
            serverChips: function () {
                var chips = [];
                if (this.resolvedBackendUrl) {
                    chips.push({ id: "backend", label: this.$t("views.apiDocs.shell.service_backend"), url: this.resolvedBackendUrl });
                }
                if (this.resolvedPlotsUrl) {
                    chips.push({ id: "plots", label: this.$t("views.apiDocs.shell.service_plots"), url: this.resolvedPlotsUrl });
                }
                if (this.resolvedAnalysisUrl) {
                    chips.push({ id: "analysis", label: this.$t("views.apiDocs.shell.service_analysis"), url: this.resolvedAnalysisUrl });
                }
                return chips;
            },
        }
    ),
    watch: {
        "$route.query.tab": function (val) {
            if (val === "reference" || val === "keys") {
                this.activeTab = val;
            }
        },
    },
    mounted: function () {
        this.refreshAll();
    },
    methods: {
        refreshAll: function () {
            this.loadKeys();
            this.loadSpec();
        },
        loadKeys: function () {
            var self = this;
            self.keysLoading = true;
            fetchUserApiKeys({ silentError: true })
                .then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (data && data.success) {
                        self.keys = Array.isArray(data.keys) ? data.keys : [];
                        if (typeof data.max_keys === "number") {
                            self.maxKeys = data.max_keys;
                        }
                        if (data.encryption_source) {
                            self.encryptionSource = data.encryption_source;
                        }
                    } else {
                        self.$message.error((data && data.message) || self.$t("views.apiDocs.shell.toasts.load_keys_failed"));
                    }
                })
                .catch(function (err) {
                    var msg =
                        err && err.response && err.response.data && err.response.data.message
                            ? err.response.data.message
                            : self.$t("views.apiDocs.shell.toasts.load_keys_failed");
                    self.$message.error(msg);
                })
                .then(function () {
                    self.keysLoading = false;
                });
        },
        loadSpec: function () {
            var self = this;
            self.specLoading = true;
            fetchOpenApiSpec({ silentError: true })
                .then(function (res) {
                    var data = res && res.data ? res.data : null;
                    if (data && data.openapi && data.paths) {
                        self.spec = data;
                    } else {
                        self.$message.error(self.$t("views.apiDocs.shell.toasts.unexpected_spec"));
                    }
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.shell.toasts.load_spec_failed"));
                })
                .then(function () {
                    self.specLoading = false;
                });
        },
        handleTabChange: function () {
            var nextQuery = Object.assign({}, (this.$route && this.$route.query) || {}, { tab: this.activeTab });
            this.$router.replace({ path: "/api/index", query: nextQuery });
        },
        handleKeyDeleted: function (keyId) {
            if (this.$refs.explorer && typeof this.$refs.explorer.clearCachedKey === "function") {
                this.$refs.explorer.clearCachedKey(keyId);
            }
        },
        copyUrl: function (srv) {
            var self = this;
            copyTextToClipboard(srv.url)
                .then(function () {
                    self.$message.success(self.$t("views.apiDocs.shell.toasts.url_copied", { label: srv.label }));
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apiDocs.shell.toasts.copy_failed"));
                });
        },
        downloadOpenApiJson: function () {
            if (!this.spec) {
                return;
            }
            var content = JSON.stringify(this.spec, null, 2);
            var blob = new Blob([content], { type: "application/json;charset=utf-8" });
            var url = window.URL.createObjectURL(blob);
            var link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "pandora-openapi.json");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(function () {
                window.URL.revokeObjectURL(url);
            }, 1000);
        },
    },
};
</script>

<style lang="scss" scoped>
.api-docs-page {
    padding: 18px 20px 32px;
    max-width: 1400px;
    margin: 0 auto;
    box-sizing: border-box;
}

.api-hero {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 14px;

    &__left {
        flex: 1 1 480px;
        min-width: 0;
    }

    &__eyebrow {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 6px;
    }

    &__title {
        margin: 0;
        font-size: 22px;
        font-weight: 700;
        color: #0f172a;
        letter-spacing: -0.01em;
    }

    &__subtitle {
        margin: 5px 0 0;
        font-size: 13.5px;
        line-height: 1.5;
        color: #475569;
        max-width: 760px;
    }

    &__actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        padding-top: 2px;
    }
}

.scope-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;

    &.is-admin {
        background: #dbeafe;
        color: #1d4ed8;
        border-color: #93c5fd;
    }
}

.count-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #e2e8f0;
}

.servers-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
}

.server-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    max-width: 100%;
    padding: 5px 8px 5px 10px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    font-size: 12px;

    &__label {
        font-weight: 700;
        color: #334155;
        white-space: nowrap;
    }

    &__url {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11.5px;
        color: #2563eb;
        text-transform: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
    }

    &__copy {
        border: none;
        background: transparent;
        color: #64748b;
        cursor: pointer;
        padding: 2px 4px;
        border-radius: 4px;
        flex: 0 0 auto;

        &:hover {
            background: #f1f5f9;
            color: #0f172a;
        }
    }
}

.tab-icon {
    margin-right: 5px;
}

.tab-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 18px;
    line-height: 18px;
    vertical-align: middle;
    margin-left: 6px;
    padding: 0 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: #e2e8f0;
    color: #334155;
}

@media (max-width: 767px) {
    .api-docs-page {
        padding: 12px 12px 24px;
    }

    .api-hero__title {
        font-size: 19px;
    }

    .server-chip {
        width: 100%;
        box-sizing: border-box;
        justify-content: space-between;
    }
}
</style>
