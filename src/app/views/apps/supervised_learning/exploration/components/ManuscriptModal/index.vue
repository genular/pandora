<template>
    <el-dialog
        :visible="visible"
        :title="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.title')"
        width="86%"
        top="4vh"
        custom-class="pandora-manuscript-dialog"
        append-to-body
        @update:visible="handleVisibleChange"
        @open="onDialogOpen"
        @close="cancelReportRequest"
    >
        <div class="manuscript-modal-toolbar">
            <div class="toolbar-left">
                <el-tag v-if="report && report.outcomeMode" size="small" type="primary" effect="plain">
                    {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.mode_tag", { mode: formatModeLabel(report.outcomeMode) }) }}
                </el-tag>
                <el-tag v-if="resampleID" size="small" type="info" effect="plain">
                    {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.resample_tag", { id: resampleID }) }}
                </el-tag>
                <el-tag v-if="hasExternalCohort" size="small" type="success" effect="plain">
                    {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.includes_external") }}
                </el-tag>
                <span class="topk-control">
                    <span class="topk-label">{{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.top_k_label") }}</span>
                    <help-tooltip
                        :content="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.top_k_tooltip')"
                        :aria-label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.top_k_label')"
                    ></help-tooltip>
                    <el-input-number
                        v-model="topKFeatures"
                        :min="1"
                        :max="100"
                        size="mini"
                        controls-position="right"
                    ></el-input-number>
                </span>
                <el-button
                    size="mini"
                    type="primary"
                    plain
                    icon="el-icon-refresh"
                    :loading="loading"
                    @click="loadReport(true)"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.regenerate") }}
                </el-button>
            </div>
            <div class="toolbar-right">
                <el-button
                    size="mini"
                    icon="el-icon-document-copy"
                    :disabled="!activeCopyText"
                    @click="copyActiveContent($event)"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.copy_tab") }}
                </el-button>
                <el-button
                    size="mini"
                    icon="el-icon-download"
                    :disabled="!report"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.download_markdown_aria')"
                    @click="downloadArtifact('markdown')"
                >
                    .md
                </el-button>
                <el-button
                    size="mini"
                    icon="el-icon-download"
                    :disabled="!report"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.download_html_aria')"
                    @click="downloadArtifact('html')"
                >
                    .html
                </el-button>
                <el-button
                    size="mini"
                    icon="el-icon-download"
                    :disabled="!report"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.download_bibtex_aria')"
                    @click="downloadArtifact('bibtex')"
                >
                    .bib
                </el-button>
                <el-button
                    size="mini"
                    icon="el-icon-download"
                    :disabled="!report"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.toolbar.download_r_aria')"
                    @click="downloadArtifact('reproducibleR')"
                >
                    .R
                </el-button>
            </div>
        </div>

        <el-alert
            v-if="errorMessage"
            :title="errorMessage"
            type="error"
            show-icon
            :closable="false"
            style="margin-bottom: 12px;"
        ></el-alert>

        <div
            v-loading="loading"
            :element-loading-text="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.loading')"
            class="manuscript-modal-body"
        >
            <el-tabs v-if="report" v-model="activeTab" type="border-card">
                <el-tab-pane
                    :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.star_methods.label')"
                    name="starMethods"
                >
                    <div class="tab-action-bar">
                        <span class="tab-caption">{{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.star_methods.caption") }}</span>
                        <el-button
                            size="mini"
                            icon="el-icon-document-copy"
                            :disabled="!report.starMethods"
                            @click="copyText(report.starMethods, $event)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.star_methods.copy") }}
                        </el-button>
                    </div>
                    <div class="manuscript-prose-box">{{ report.starMethods || $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.star_methods.empty") }}</div>
                </el-tab-pane>

                <el-tab-pane
                    :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.label')"
                    name="tripodChecklist"
                >
                    <div v-if="report.tripodSummary" class="tripod-summary-bar">
                        <el-tag
                            v-for="(val, key) in report.tripodSummary"
                            :key="key"
                            size="small"
                            :type="tripodSummaryTag(key)"
                            effect="plain"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary_tag", { label: formatSummaryKey(key), count: val }) }}
                        </el-tag>
                    </div>
                    <el-table
                        :data="tripodRows"
                        size="mini"
                        border
                        stripe
                        max-height="420"
                        :empty-text="$t('globals.common.no_data')"
                        style="width: 100%;"
                    >
                        <el-table-column
                            prop="id"
                            :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.columns.index')"
                            width="60"
                            align="center"
                        ></el-table-column>
                        <el-table-column
                            prop="domain"
                            :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.columns.domain')"
                            width="150"
                        ></el-table-column>
                        <el-table-column
                            prop="item"
                            :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.columns.requirement')"
                            min-width="240"
                        ></el-table-column>
                        <el-table-column :label="$t('globals.common.status')" width="165" align="center">
                            <template slot-scope="scope">
                                <el-tag
                                    size="mini"
                                    :type="tripodStatusTag(scope.row.status)"
                                >
                                    {{ formatTripodStatus(scope.row.status) }}
                                </el-tag>
                            </template>
                        </el-table-column>
                        <el-table-column
                            prop="evidence"
                            :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.columns.evidence')"
                            min-width="240"
                        ></el-table-column>
                    </el-table>
                </el-tab-pane>

                <el-tab-pane
                    :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.bibtex.label')"
                    name="bibtex"
                >
                    <div class="tab-action-bar">
                        <span class="tab-caption">{{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.bibtex.caption") }}</span>
                        <el-button
                            size="mini"
                            icon="el-icon-document-copy"
                            :disabled="!report.bibtex"
                            @click="copyText(report.bibtex, $event)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.bibtex.copy") }}
                        </el-button>
                    </div>
                    <pre class="manuscript-code-box">{{ report.bibtex || $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.bibtex.empty") }}</pre>
                </el-tab-pane>

                <el-tab-pane
                    :label="$t('views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.reproducible_r.label')"
                    name="reproducibleR"
                >
                    <div class="tab-action-bar">
                        <span class="tab-caption">{{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.reproducible_r.caption") }}</span>
                        <el-button
                            size="mini"
                            icon="el-icon-document-copy"
                            :disabled="!report.reproducibleR"
                            @click="copyText(report.reproducibleR, $event)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.reproducible_r.copy") }}
                        </el-button>
                    </div>
                    <pre class="manuscript-code-box">{{ report.reproducibleR || $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.reproducible_r.empty") }}</pre>
                </el-tab-pane>
            </el-tabs>

            <div v-else-if="!loading && !errorMessage" class="manuscript-empty-state">
                {{ $t("views.apps.supervised_learning.exploration.components.ManuscriptModal.empty_state") }}
            </div>
        </div>
    </el-dialog>
</template>

<script>
import axios from "axios";
import { fetchManuscriptReport, downloadSavedObject } from "@/api/plots";
import { normalizeArray } from "@/utils/helpers";
import { downloadTextBlob } from "@/utils/plotMedia";
import handleClipboard from "@/utils/clipboard";

export default {
    name: "ManuscriptModal",
    props: {
        visible: {
            type: Boolean,
            default: false
        },
        queueID: {
            type: [Number, String],
            default: null
        },
        resampleID: {
            type: [Number, String],
            default: null
        },
        modelsIDs: {
            type: Array,
            default: function() {
                return [];
            }
        },
        externalCohortResult: {
            type: Object,
            default: null
        }
    },
    data() {
        return {
            activeTab: "starMethods",
            topKFeatures: 25,
            loading: false,
            errorMessage: "",
            report: null,
            lastLoadedSignature: ""
        };
    },
    computed: {
        hasExternalCohort() {
            return Boolean(this.externalCohortResult && typeof this.externalCohortResult === "object");
        },
        tripodRows() {
            if (!this.report) {
                return [];
            }
            return normalizeArray(this.report.tripodChecklist).map(function(row) {
                if (!row || typeof row !== "object") {
                    return {
                        id: "",
                        domain: "",
                        item: "",
                        status: "",
                        evidence: ""
                    };
                }
                var idVal = row.id !== null && typeof row.id !== "undefined" ? String(row.id) : "";
                return {
                    id: idVal,
                    domain: row.domain || row.section || "",
                    item: row.item || row.description || row.requirement || "",
                    status: row.status || "",
                    evidence: row.evidence || row.details || row.note || ""
                };
            });
        },
        activeCopyText() {
            if (!this.report) {
                return "";
            }
            if (this.activeTab === "starMethods") {
                return this.report.starMethods || "";
            }
            if (this.activeTab === "bibtex") {
                return this.report.bibtex || "";
            }
            if (this.activeTab === "reproducibleR") {
                return this.report.reproducibleR || "";
            }
            if (this.activeTab === "tripodChecklist") {
                return JSON.stringify(this.tripodRows, null, 2);
            }
            return "";
        }
    },
    watch: {
        visible(val) {
            if (val) {
                this.onDialogOpen();
            } else {
                this.cancelReportRequest();
            }
        },
        resampleID() {
            if (this.visible) {
                this.loadReport(false);
            }
        }
    },
    created: function() {
        this._cancelSource = null;
        this._reqSeq = 0;
        this._isDestroyed = false;
    },
    deactivated: function() {
        this.cancelReportRequest();
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        this.cancelReportRequest();
    },
    methods: {
        cancelReportRequest: function() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                try {
                    this._cancelSource.cancel("MANUSCRIPT_REPORT_CANCELED");
                } catch (e) {
                    // Ignore cancellation cleanup errors
                }
                this._cancelSource = null;
            }
            this.loading = false;
        },
        handleVisibleChange(val) {
            if (!val) {
                this.cancelReportRequest();
            }
            this.$emit("update:visible", val);
        },
        formatModeLabel: function(mode) {
            if (mode === "survival") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.modes.survival");
            }
            if (mode === "regression") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.modes.regression");
            }
            return this.$t("globals.common.classification");
        },
        formatSummaryKey: function(key) {
            var k = String(key || "");
            if (k === "reported" || k === "met") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.reported");
            }
            if (k === "partial") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.partial");
            }
            if (k === "missing") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.missing");
            }
            if (k === "notApplicable" || k === "na") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.not_applicable");
            }
            if (k === "total") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.total");
            }
            return k;
        },
        formatTripodStatus: function(status) {
            var raw = String(status || "").trim();
            if (!raw) {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.not_applicable");
            }
            var s = raw.toLowerCase();
            if (s === "reported") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.reported");
            }
            if (s === "met") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.met");
            }
            if (s === "pass") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.pass");
            }
            if (s === "complete") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.complete");
            }
            if (s === "yes") {
                return this.$t("globals.common.yes");
            }
            if (s === "partial") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.partial");
            }
            if (s === "warning") {
                return this.$t("globals.common.warning");
            }
            if (s === "missing") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.status.missing");
            }
            if (s === "missing / user action") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.missing");
            }
            if (s === "not applicable" || s === "n/a") {
                return this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.tabs.tripod.summary.not_applicable");
            }
            return raw;
        },
        tripodSummaryTag(key) {
            var k = String(key || "").toLowerCase();
            if (k === "reported" || k === "met") {
                return "success";
            }
            if (k === "partial") {
                return "warning";
            }
            if (k === "missing") {
                return "danger";
            }
            return "info";
        },
        tripodStatusTag(status) {
            var s = String(status || "").toLowerCase().trim();
            if (s === "reported" || s === "met" || s === "pass" || s === "complete" || s === "yes") {
                return "success";
            }
            if (s === "partial" || s === "warning") {
                return "warning";
            }
            if (s.indexOf("missing") !== -1) {
                return "danger";
            }
            if (s === "not applicable" || s === "n/a") {
                return "info";
            }
            return "info";
        },
        buildSignature() {
            var modelIds = normalizeArray(this.modelsIDs).map(function(id) {
                return String(id);
            }).sort().join(",");
            return [
                String(this.queueID || ""),
                String(this.resampleID || ""),
                modelIds,
                String(this.topKFeatures),
                this.hasExternalCohort ? "ext1" : "ext0"
            ].join("|");
        },
        onDialogOpen() {
            var nextSig = this.buildSignature();
            if (!this.report || nextSig !== this.lastLoadedSignature) {
                this.loadReport(false);
            }
        },
        loadReport: function(forceRefresh) {
            if (!this.queueID || !this.resampleID) {
                this.errorMessage = this.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.errors.missing_selection");
                return;
            }
            this.cancelReportRequest();
            var self = this;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq;

            this.loading = true;
            this.errorMessage = "";
            var payload = {
                queueID: Number(this.queueID),
                resampleID: Number(this.resampleID),
                modelsIDs: normalizeArray(this.modelsIDs).map(function(id) {
                    return Number(id);
                }).filter(function(id) {
                    return !isNaN(id);
                }),
                topKFeatures: Number(this.topKFeatures || 25),
                externalCohortResult: this.externalCohortResult || null,
                forceRefresh: Boolean(forceRefresh)
            };
            fetchManuscriptReport(payload, { cancelToken: source.token })
                .then(function(resp) {
                    if (self._isDestroyed || reqSeq !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    self.loading = false;
                    var data = resp && resp.data ? resp.data : null;
                    var msg = data && data.message ? data.message : data;
                    if (!msg || typeof msg !== "object" || (data && data.success === false)) {
                        self.errorMessage = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.errors.unable_to_generate");
                        return;
                    }
                    self.report = msg;
                    self.lastLoadedSignature = self.buildSignature();
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || self._isDestroyed || reqSeq !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    self.loading = false;
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.errorMessage = errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.ManuscriptModal.errors.failed_to_generate");
                });
        },
        copyText(text, event) {
            if (!text) {
                return;
            }
            handleClipboard(String(text), event);
        },
        copyActiveContent(event) {
            this.copyText(this.activeCopyText, event);
        },
        downloadArtifact(kind) {
            if (!this.report) {
                return;
            }
            var hashes = this.report.artifactHashes || {};
            var prefix = "pandora_q" + String(this.queueID || "0") + "_r" + String(this.resampleID || "0");
            if (kind === "markdown") {
                if (hashes.markdownReport) {
                    downloadSavedObject(hashes.markdownReport, prefix + "_manuscript.md");
                    return;
                }
                downloadTextBlob(this.report.markdownReport || this.report.starMethods || "", prefix + "_manuscript.md", "text/markdown;charset=utf-8");
            } else if (kind === "html") {
                if (hashes.htmlReport) {
                    downloadSavedObject(hashes.htmlReport, prefix + "_manuscript.html");
                    return;
                }
                downloadTextBlob(this.report.htmlReport || "", prefix + "_manuscript.html", "text/html;charset=utf-8");
            } else if (kind === "bibtex") {
                if (hashes.bibtex) {
                    downloadSavedObject(hashes.bibtex, prefix + "_citations.bib");
                    return;
                }
                downloadTextBlob(this.report.bibtex || "", prefix + "_citations.bib", "application/x-bibtex;charset=utf-8");
            } else if (kind === "reproducibleR") {
                if (hashes.reproducibleR) {
                    downloadSavedObject(hashes.reproducibleR, prefix + "_reproducible.R");
                    return;
                }
                downloadTextBlob(this.report.reproducibleR || "", prefix + "_reproducible.R", "text/plain;charset=utf-8");
            }
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.manuscript-modal-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
    padding: 10px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
}

.toolbar-left,
.toolbar-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.topk-control {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.topk-label {
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}

.tab-action-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
}

.tab-caption {
    font-size: 12px;
    color: #64748b;
}

.tripod-summary-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
}

.manuscript-prose-box {
    white-space: pre-wrap;
    word-break: break-word;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 14px;
    font-size: 13px;
    line-height: 1.65;
    color: #1e293b;
    max-height: 440px;
    overflow-y: auto;
}

.manuscript-code-box {
    white-space: pre;
    overflow-x: auto;
    overflow-y: auto;
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 6px;
    padding: 14px;
    font-size: 12px;
    line-height: 1.5;
    max-height: 440px;
    margin: 0;
}

.manuscript-empty-state {
    padding: 32px 16px;
    text-align: center;
    color: #64748b;
    font-size: 13px;
}
</style>
