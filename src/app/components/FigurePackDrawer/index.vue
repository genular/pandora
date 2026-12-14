<template>
    <el-dialog
        :visible="visible"
        :width="isCompact ? '96%' : '820px'"
        top="5vh"
        append-to-body
        custom-class="pandora-figure-pack-dialog"
        @close="handleClose"
    >
        <div slot="title" class="fpd-header">
            <div class="fpd-title-row">
                <span class="fpd-title-icon" aria-hidden="true">
                    <i class="el-icon-collection-tag"></i>
                </span>
                <div>
                    <h3 class="fpd-title">{{ $t("components.FigurePackDrawer.header.title") }}</h3>
                    <p class="fpd-subtitle">
                        {{ $t("components.FigurePackDrawer.header.subtitle") }}
                    </p>
                </div>
            </div>
        </div>

        <el-tabs v-model="activeTab" class="fpd-tabs">
            <!-- Tab 1: Pinned Figures & Artifacts -->
            <el-tab-pane :label="$t('components.FigurePackDrawer.tabs.figures', { count: figures.length })" name="figures">
                <div v-if="figures.length > 0" class="fpd-quota-bar">
                    <span>
                        <strong>{{ figures.length }}</strong> {{ $t("components.FigurePackDrawer.quota.figures_suffix", { max: maxFigures }) }}
                    </span>
                    <span class="fpd-dot">&middot;</span>
                    <span>{{ $t("components.FigurePackDrawer.quota.vector_svg", { count: svgCount }) }}</span>
                    <span v-if="pngCount > 0" class="fpd-dot">&middot;</span>
                    <span v-if="pngCount > 0">{{ $t("components.FigurePackDrawer.quota.png_count", { count: pngCount }) }}</span>
                    <span class="fpd-dot">&middot;</span>
                    <span>{{ $t("components.FigurePackDrawer.quota.size_cap", { size: formattedTotalSize }) }}</span>
                    <help-tooltip
                        :title="$t('components.FigurePackDrawer.quota.help_title')"
                        :content="$t('components.FigurePackDrawer.quota.help_tooltip', { max: maxFigures })"
                        placement="top"
                        :max-width="320"
                    />
                </div>

                <!-- Friendly Empty State -->
                <div v-if="figures.length === 0" class="fpd-empty">
                    <div class="fpd-empty-icon">
                        <i class="el-icon-picture-outline" aria-hidden="true"></i>
                    </div>
                    <h4 class="fpd-empty-title">{{ $t("components.FigurePackDrawer.empty.title") }}</h4>
                    <p class="fpd-empty-desc">
                        {{ $t("components.FigurePackDrawer.empty.desc_before_pin") }}
                        <strong>{{ $t("components.FigurePackDrawer.empty.pin_token") }}</strong>
                        {{ $t("components.FigurePackDrawer.empty.desc_after_pin") }}<code>Fig1A</code>, <code>Fig1B</code>{{ $t("components.FigurePackDrawer.empty.desc_after_labels") }}
                        <code>.svg</code>
                        {{ $t("components.FigurePackDrawer.empty.desc_after_ext") }}
                        <em>{{ $t("components.FigurePackDrawer.empty.methods_word") }}</em>
                        {{ $t("components.FigurePackDrawer.empty.desc_after_methods") }}
                    </p>
                </div>

                <!-- Pinned Figure Cards -->
                <div v-else class="fpd-card-list">
                    <div v-for="(fig, idx) in figures" :key="fig.id" class="fpd-card">
                        <div class="fpd-thumb-wrap">
                            <img
                                v-if="getThumbSrc(fig)"
                                :src="getThumbSrc(fig)"
                                :alt="fig.title || fig.panelLabel"
                                class="fpd-thumb-img"
                            />
                            <div v-else class="fpd-thumb-placeholder">
                                <i class="el-icon-picture-outline" aria-hidden="true"></i>
                            </div>
                        </div>

                        <div class="fpd-card-body">
                            <div class="fpd-card-badges">
                                <span class="fpd-stage-badge" :class="'is-' + normalizeStage(fig.stage)">
                                    {{ formatStageLabel(fig.stage) }}
                                </span>
                                <span v-if="fig.svgText || fig.svgBase64" class="fpd-fmt-badge is-svg">SVG</span>
                                <span v-if="fig.pngBase64" class="fpd-fmt-badge is-png">PNG</span>
                                <el-tooltip :content="buildExportFilename(fig)" placement="top" :open-delay="250">
                                    <span class="fpd-filename-hint">
                                        {{ buildExportFilename(fig) }}
                                    </span>
                                </el-tooltip>
                            </div>

                            <div class="fpd-edit-row">
                                <span class="fpd-label-field">
                                    <el-input
                                        size="mini"
                                        class="fpd-label-input"
                                        :value="getDraftValue(fig, 'panelLabel')"
                                        :placeholder="$t('components.FigurePackDrawer.fields.panel_label_placeholder')"
                                        :aria-label="$t('components.FigurePackDrawer.fields.panel_label_aria')"
                                        @input="setDraftValue(fig.id, 'panelLabel', $event)"
                                        @blur="commitDraft(fig, 'panelLabel')"
                                        @keyup.enter.native="commitDraft(fig, 'panelLabel')"
                                    ></el-input>
                                    <help-tooltip
                                        :title="$t('components.FigurePackDrawer.fields.panel_label_help_title')"
                                        :content="$t('components.FigurePackDrawer.fields.panel_label_tooltip')"
                                        placement="top"
                                        :max-width="300"
                                    />
                                </span>
                                <el-input
                                    size="mini"
                                    class="fpd-title-input"
                                    :value="getDraftValue(fig, 'title')"
                                    :placeholder="$t('components.FigurePackDrawer.fields.title_placeholder')"
                                    :aria-label="$t('components.FigurePackDrawer.fields.title_aria')"
                                    @input="setDraftValue(fig.id, 'title', $event)"
                                    @blur="commitDraft(fig, 'title')"
                                    @keyup.enter.native="commitDraft(fig, 'title')"
                                ></el-input>
                            </div>

                            <div class="fpd-caption-row">
                                <el-input
                                    size="mini"
                                    class="fpd-caption-input"
                                    :value="getDraftValue(fig, 'caption')"
                                    :placeholder="$t('components.FigurePackDrawer.fields.caption_placeholder')"
                                    :aria-label="$t('components.FigurePackDrawer.fields.caption_aria')"
                                    @input="setDraftValue(fig.id, 'caption', $event)"
                                    @blur="commitDraft(fig, 'caption')"
                                    @keyup.enter.native="commitDraft(fig, 'caption')"
                                ></el-input>
                            </div>
                        </div>

                        <div class="fpd-card-actions">
                            <el-tooltip
                                :content="$t('components.FigurePackDrawer.tooltips.ask_ai')"
                                placement="top"
                                :open-delay="150"
                            >
                                <span class="fpd-ask-ai-wrap">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        plain
                                        class="fpd-ask-ai-btn"
                                        :loading="askingFigureId === fig.id"
                                        :disabled="Boolean(askingFigureId && askingFigureId !== fig.id)"
                                        @click="handleAskAi(fig)"
                                    >
                                        {{ $t("globals.common.ask_ai") }}
                                    </el-button>
                                </span>
                            </el-tooltip>
                            <el-tooltip
                                :content="$t('components.FigurePackDrawer.tooltips.move_up')"
                                placement="top"
                                :open-delay="150"
                            >
                                <span>
                                    <el-button
                                        size="mini"
                                        plain
                                        circle
                                        icon="el-icon-top"
                                        :disabled="idx === 0"
                                        :aria-label="$t('components.FigurePackDrawer.tooltips.move_up')"
                                        @click="handleMove(fig.id, -1)"
                                    ></el-button>
                                </span>
                            </el-tooltip>
                            <el-tooltip
                                :content="$t('components.FigurePackDrawer.tooltips.move_down')"
                                placement="top"
                                :open-delay="150"
                            >
                                <span>
                                    <el-button
                                        size="mini"
                                        plain
                                        circle
                                        icon="el-icon-bottom"
                                        :disabled="idx === figures.length - 1"
                                        :aria-label="$t('components.FigurePackDrawer.tooltips.move_down')"
                                        @click="handleMove(fig.id, 1)"
                                    ></el-button>
                                </span>
                            </el-tooltip>
                            <el-tooltip
                                :content="(fig.svgText || fig.svgBase64) ? $t('components.FigurePackDrawer.tooltips.download_svg') : $t('components.FigurePackDrawer.tooltips.download_png')"
                                placement="top"
                                :open-delay="150"
                            >
                                <el-button
                                    size="mini"
                                    type="success"
                                    plain
                                    circle
                                    icon="el-icon-download"
                                    :aria-label="(fig.svgText || fig.svgBase64) ? $t('components.FigurePackDrawer.tooltips.download_svg') : $t('components.FigurePackDrawer.tooltips.download_png')"
                                    @click="handleDownloadSingle(fig)"
                                ></el-button>
                            </el-tooltip>
                            <el-tooltip
                                v-if="(fig.svgText || fig.svgBase64) && fig.pngBase64"
                                :content="$t('components.FigurePackDrawer.tooltips.download_png')"
                                placement="top"
                                :open-delay="150"
                            >
                                <el-button
                                    size="mini"
                                    plain
                                    circle
                                    icon="el-icon-picture-outline"
                                    :aria-label="$t('components.FigurePackDrawer.tooltips.download_png')"
                                    @click="handleDownloadSinglePng(fig)"
                                ></el-button>
                            </el-tooltip>
                            <el-tooltip
                                :content="$t('components.FigurePackDrawer.tooltips.remove')"
                                placement="top"
                                :open-delay="150"
                            >
                                <el-button
                                    size="mini"
                                    type="danger"
                                    plain
                                    circle
                                    icon="el-icon-delete"
                                    :aria-label="$t('components.FigurePackDrawer.tooltips.remove')"
                                    @click="handleRemove(fig.id)"
                                ></el-button>
                            </el-tooltip>
                        </div>
                    </div>
                </div>

                <!-- Attached CSV Data Artifacts -->
                <div v-if="artifacts.length > 0" class="fpd-artifacts-box">
                    <div class="fpd-artifacts-heading">
                        <i class="el-icon-document" aria-hidden="true"></i>
                        <span>{{ $t("components.FigurePackDrawer.artifacts.heading", { count: artifacts.length }) }}</span>
                    </div>
                    <div v-for="art in artifacts" :key="art.key" class="fpd-artifact-row">
                        <span class="fpd-fmt-badge is-csv">CSV</span>
                        <span class="fpd-artifact-name" data-i18n-ignore>data/{{ art.filename }}</span>
                        <span class="fpd-artifact-size">{{ formatBytes(art.content ? art.content.length : 0) }}</span>
                        <el-tooltip
                            :content="$t('components.FigurePackDrawer.tooltips.save_artifact')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button
                                size="mini"
                                type="text"
                                icon="el-icon-download"
                                @click="handleDownloadArtifact(art)"
                            >
                                {{ $t("globals.buttons.save") }}
                            </el-button>
                        </el-tooltip>
                    </div>
                </div>
            </el-tab-pane>

            <!-- Tab 2: Methods & Receipt -->
            <el-tab-pane :label="$t('components.FigurePackDrawer.tabs.methods')" name="methods">
                <div class="fpd-methods-toolbar">
                    <div class="fpd-methods-filename">
                        <i class="el-icon-document-checked" aria-hidden="true"></i>
                        <span>METHODS_AND_REPRODUCIBILITY.md</span>
                    </div>
                    <div class="fpd-methods-btns">
                        <el-tooltip
                            :content="$t('components.FigurePackDrawer.tooltips.copy_methods')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button size="mini" type="primary" plain icon="el-icon-document-copy" @click="copyMethods">
                                {{ $t("components.FigurePackDrawer.methods.copy_btn") }}
                            </el-button>
                        </el-tooltip>
                        <el-tooltip
                            :content="$t('components.FigurePackDrawer.tooltips.download_methods')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button size="mini" plain icon="el-icon-download" @click="downloadMethodsMd">
                                {{ $t("components.FigurePackDrawer.methods.download_btn") }}
                            </el-button>
                        </el-tooltip>
                    </div>
                </div>

                <pre class="fpd-code-pre">{{ methodsMarkdown }}</pre>

                <div class="fpd-receipt-section">
                    <div class="fpd-receipt-toggle-row">
                        <span class="fpd-receipt-heading">
                            <button
                                type="button"
                                class="fpd-receipt-toggle"
                                @click="receiptExpanded = !receiptExpanded"
                            >
                                <i :class="receiptExpanded ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" aria-hidden="true"></i>
                                <span>reproducibility_receipt.json</span>
                            </button>
                            <help-tooltip
                                :title="$t('components.FigurePackDrawer.tooltips.receipt_help_title')"
                                :content="$t('components.FigurePackDrawer.tooltips.receipt_help_tooltip')"
                                placement="top"
                                :max-width="340"
                            />
                        </span>
                        <el-tooltip
                            v-if="receiptExpanded"
                            :content="$t('components.FigurePackDrawer.tooltips.copy_receipt')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button
                                size="mini"
                                type="text"
                                icon="el-icon-document-copy"
                                @click="copyReceiptJson"
                            >
                                {{ $t("components.FigurePackDrawer.methods.copy_json_btn") }}
                            </el-button>
                        </el-tooltip>
                    </div>
                    <pre v-if="receiptExpanded" class="fpd-code-pre is-json">{{ receiptJson }}</pre>
                </div>
            </el-tab-pane>
        </el-tabs>

        <div slot="footer" class="fpd-footer">
            <div class="fpd-footer-left">
                <el-button
                    v-if="figures.length > 0 || artifacts.length > 0"
                    size="small"
                    type="danger"
                    plain
                    icon="el-icon-delete"
                    @click="handleClearAll"
                >
                    {{ $t("components.FigurePackDrawer.footer.clear_all") }}
                </el-button>
                <span class="fpd-bundle-summary">{{ bundleSummaryText }}</span>
            </div>
            <div class="fpd-footer-right">
                <el-button size="small" @click="handleClose">{{ $t("globals.buttons.close") }}</el-button>
                <el-button
                    size="small"
                    type="primary"
                    icon="el-icon-download"
                    :loading="exporting"
                    @click="handleExportZip"
                >
                    {{ $t("components.FigurePackDrawer.footer.export_zip") }}
                </el-button>
            </div>
        </div>
    </el-dialog>
</template>

<script>
import responsiveMixin from "@/utils/responsiveMixin";
import {
    getSessionState,
    subscribeSession,
    generateMethodsMarkdown,
    generateReproducibilityReceipt,
} from "@/utils/closedLoopSession";
import {
    MAX_FIGURES,
    initFigurePack,
    getFigures,
    getSessionArtifacts,
    moveFigure,
    updateFigureMeta,
    unpinFigure,
    clearFigurePack,
    subscribeFigurePack,
    exportFigurePackZip,
} from "@/utils/figurePack";
import {
    downloadBase64Png,
    downloadBase64Svg,
    downloadTextBlob,
    stripBase64Prefix,
} from "@/utils/plotMedia";
import { requestAskAssistant } from "@/utils/assistantBus";

var MAX_DATA_URI_SVG_CHARS = 1500000;

function copyTextFallback(text) {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(text).then(
            function () {
                return true;
            },
            function () {
                return copyViaTextarea(text);
            }
        );
    }
    return Promise.resolve(copyViaTextarea(text));
}

function copyViaTextarea(text) {
    try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "readonly");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return Boolean(ok);
    } catch (e) {
        return false;
    }
}

export default {
    name: "FigurePackDrawer",
    mixins: [responsiveMixin],
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
    },
    data: function () {
        return {
            activeTab: "figures",
            figures: getFigures(),
            artifacts: getSessionArtifacts(),
            session: getSessionState(),
            drafts: {},
            receiptExpanded: false,
            exporting: false,
            askingFigureId: "",
            maxFigures: MAX_FIGURES,
        };
    },
    computed: {
        svgCount: function () {
            var count = 0;
            for (var i = 0; i < this.figures.length; i++) {
                if (this.figures[i] && (this.figures[i].svgText || this.figures[i].svgBase64)) {
                    count += 1;
                }
            }
            return count;
        },
        pngCount: function () {
            var count = 0;
            for (var i = 0; i < this.figures.length; i++) {
                if (this.figures[i] && this.figures[i].pngBase64) {
                    count += 1;
                }
            }
            return count;
        },
        totalBytes: function () {
            var sum = 0;
            for (var i = 0; i < this.figures.length; i++) {
                sum += this.figures[i] && this.figures[i].byteSize ? this.figures[i].byteSize : 0;
            }
            return sum;
        },
        formattedTotalSize: function () {
            return this.formatBytes(this.totalBytes);
        },
        methodsMarkdown: function () {
            return generateMethodsMarkdown(this.session, this.figures);
        },
        receiptJson: function () {
            return JSON.stringify(generateReproducibilityReceipt(this.session, this.figures), null, 2);
        },
        bundleSummaryText: function () {
            var parts = [];
            if (this.svgCount > 0) {
                parts.push(this.$t("components.FigurePackDrawer.footer.summary_svg", { count: this.svgCount }));
            }
            if (this.pngCount > 0) {
                parts.push(this.$t("components.FigurePackDrawer.footer.summary_png", { count: this.pngCount }));
            }
            if (this.artifacts.length > 0) {
                parts.push(this.$t("components.FigurePackDrawer.footer.summary_csv", { count: this.artifacts.length }));
            }
            parts.push(this.$t("components.FigurePackDrawer.footer.summary_methods_json"));
            return parts.join(" · ");
        },
    },
    watch: {
        visible: function (isOpen) {
            if (isOpen) {
                this.refreshFromStores();
            }
        },
    },
    created: function () {
        this._unsubPack = null;
        this._unsubSession = null;
        this._thumbCache = Object.create(null);
        this._destroyed = false;
    },
    mounted: function () {
        var self = this;
        this._unsubPack = subscribeFigurePack(function () {
            self.syncPackState();
        });
        this._unsubSession = subscribeSession(function (nextState) {
            self.session = nextState;
        });
        this.refreshFromStores();
    },
    beforeDestroy: function () {
        this._destroyed = true;
        if (this._unsubPack) {
            this._unsubPack();
            this._unsubPack = null;
        }
        if (this._unsubSession) {
            this._unsubSession();
            this._unsubSession = null;
        }
        this._thumbCache = Object.create(null);
    },
    methods: {
        refreshFromStores: function () {
            var self = this;
            this.session = getSessionState();
            initFigurePack().then(function () {
                self.syncPackState();
            });
        },
        syncPackState: function () {
            var nextFigs = getFigures();
            var nextIds = Object.create(null);
            for (var i = 0; i < nextFigs.length; i++) {
                nextIds[nextFigs[i].id] = true;
            }
            // Prune stale thumbnail cache entries and drafts
            var cacheKeys = Object.keys(this._thumbCache);
            for (var c = 0; c < cacheKeys.length; c++) {
                var fid = cacheKeys[c].split(":")[0];
                if (!nextIds[fid]) {
                    delete this._thumbCache[cacheKeys[c]];
                }
            }
            var nextDrafts = {};
            var dKeys = Object.keys(this.drafts);
            for (var d = 0; d < dKeys.length; d++) {
                if (nextIds[dKeys[d]]) {
                    nextDrafts[dKeys[d]] = this.drafts[dKeys[d]];
                }
            }
            this.drafts = nextDrafts;
            this.figures = nextFigs;
            this.artifacts = getSessionArtifacts();
        },
        getThumbSrc: function (fig) {
            if (!fig || !fig.id) {
                return "";
            }
            var cacheKey = fig.id + ":" + String(fig.updatedAt || fig.pinnedAt || 0);
            if (Object.prototype.hasOwnProperty.call(this._thumbCache, cacheKey)) {
                return this._thumbCache[cacheKey];
            }
            var uri = "";
            if (fig.svgText && fig.svgText.length <= MAX_DATA_URI_SVG_CHARS) {
                // Rendered exclusively inside <img src="..."> so inline scripts can never execute
                uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fig.svgText);
            } else if (fig.pngBase64) {
                uri = "data:image/png;base64," + stripBase64Prefix(fig.pngBase64);
            } else if (fig.svgBase64) {
                uri = "data:image/svg+xml;base64," + stripBase64Prefix(fig.svgBase64);
            }
            this._thumbCache[cacheKey] = uri;
            return uri;
        },
        normalizeStage: function (stage) {
            var s = String(stage || "general").toLowerCase();
            if (s === "discovery" || s === "training" || s === "exploration" || s === "validation") {
                return s;
            }
            return "general";
        },
        formatStageLabel: function (stage) {
            var keyMap = {
                discovery: "components.FigurePackDrawer.stages.discovery",
                training: "components.FigurePackDrawer.stages.training",
                exploration: "components.FigurePackDrawer.stages.exploration",
                validation: "components.FigurePackDrawer.stages.validation",
                general: "components.FigurePackDrawer.stages.general",
            };
            var key = keyMap[this.normalizeStage(stage)] || "components.FigurePackDrawer.stages.general";
            return this.$t(key);
        },
        buildExportFilename: function (fig) {
            var lbl = (fig.panelLabel || "Fig1A").replace(/[^a-zA-Z0-9_-]+/g, "_");
            var slug = fig.slug || "figure";
            var ext = fig.svgText || fig.svgBase64 ? ".svg" : ".png";
            return lbl + "_" + slug + ext;
        },
        formatBytes: function (bytes) {
            var n = Number(bytes);
            if (!isFinite(n) || n <= 0) {
                return "0 KB";
            }
            if (n < 1024) {
                return Math.round(n) + " B";
            }
            if (n < 1024 * 1024) {
                return (n / 1024).toFixed(1) + " KB";
            }
            return (n / (1024 * 1024)).toFixed(2) + " MB";
        },
        getDraftValue: function (fig, field) {
            if (this.drafts[fig.id] && Object.prototype.hasOwnProperty.call(this.drafts[fig.id], field)) {
                return this.drafts[fig.id][field];
            }
            return fig[field] || "";
        },
        setDraftValue: function (figId, field, value) {
            var existing = this.drafts[figId] ? Object.assign({}, this.drafts[figId]) : {};
            existing[field] = value;
            this.$set(this.drafts, figId, existing);
        },
        commitDraft: function (fig, field) {
            if (!this.drafts[fig.id] || !Object.prototype.hasOwnProperty.call(this.drafts[fig.id], field)) {
                return;
            }
            var nextVal = this.drafts[fig.id][field];
            var curVal = fig[field] || "";
            var updatedDraft = Object.assign({}, this.drafts[fig.id]);
            delete updatedDraft[field];
            this.$set(this.drafts, fig.id, updatedDraft);
            if (String(nextVal).trim() === String(curVal).trim()) {
                return;
            }
            var patch = {};
            patch[field] = nextVal;
            updateFigureMeta(fig.id, patch);
        },
        handleMove: function (id, delta) {
            moveFigure(id, delta);
        },
        resolveFigureRasterSource: function (fig) {
            if (!fig) {
                return "";
            }
            if (fig.pngBase64) {
                return "data:image/png;base64," + stripBase64Prefix(fig.pngBase64);
            }
            if (fig.pngDataUrl) {
                return fig.pngDataUrl;
            }
            if (fig.svgBase64) {
                return "data:image/svg+xml;base64," + stripBase64Prefix(fig.svgBase64);
            }
            if (fig.svgDataUrl) {
                return fig.svgDataUrl;
            }
            if (fig.svgText) {
                return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fig.svgText);
            }
            return fig.png || fig.svg || "";
        },
        handleAskAi: function (fig) {
            if (!fig || this.askingFigureId) {
                return;
            }
            var self = this;
            var figId = fig.id || "active";
            this.askingFigureId = figId;
            var panelLabel = String(this.getDraftValue(fig, "panelLabel") || fig.panelLabel || "").trim();
            var figTitle = String(this.getDraftValue(fig, "title") || fig.title || "").trim();
            var title = panelLabel && figTitle ? panelLabel + ": " + figTitle : figTitle || panelLabel || this.$t("components.FigurePackDrawer.messages.pinned_figure_fallback");
            var src = this.resolveFigureRasterSource(fig);
            var promptText = this.$t("components.FigurePackDrawer.messages.ask_ai_prompt", { title: title });

            var finish = function (img, failed) {
                if (!self._destroyed) {
                    self.askingFigureId = "";
                    if (failed && self.$message) {
                        self.$message.warning(self.$t("components.FigurePackDrawer.messages.rasterize_warning"));
                    }
                }
                requestAskAssistant({
                    prompt: promptText,
                    images: img ? [img] : [],
                    autoSend: false,
                });
                if (!self._destroyed) {
                    self.$emit("update:visible", false);
                    self.$emit("close");
                }
            };

            var task = src
                ? import(/* webpackChunkName: "assistant-context" */ "@/utils/assistantScreenContext").then(function (mod) {
                      var rasterize =
                          mod && typeof mod.rasterizeFigureToPng === "function" ? mod.rasterizeFigureToPng : null;
                      if (!rasterize) {
                          return null;
                      }
                      return rasterize(src, 1280, title).then(function (img) {
                          if (!img && fig.svgText && src !== fig.svgText) {
                              return rasterize(fig.svgText, 1280, title);
                          }
                          return img;
                      });
                  })
                : Promise.resolve(null);
            task.then(
                function (img) {
                    finish(img || null, false);
                },
                function () {
                    finish(null, Boolean(src));
                }
            );
        },
        handleRemove: function (id) {
            var self = this;
            unpinFigure(id).then(function (removed) {
                if (removed && self.$message) {
                    self.$message.info(self.$t("components.FigurePackDrawer.messages.removed_info"));
                }
            });
        },
        handleDownloadSingle: function (fig) {
            var lbl = (fig.panelLabel || "Fig1A").replace(/[^a-zA-Z0-9_-]+/g, "_");
            var slug = fig.slug || "figure";
            if (fig.svgText) {
                var svgOut = fig.svgText.indexOf("<?xml") === 0
                    ? fig.svgText
                    : '<?xml version="1.0" encoding="UTF-8"?>\n' + fig.svgText;
                downloadTextBlob(svgOut, lbl + "_" + slug + ".svg", "image/svg+xml;charset=utf-8");
            } else if (fig.svgBase64) {
                downloadBase64Svg(fig.svgBase64, lbl + "_" + slug + ".svg");
            } else if (fig.pngBase64) {
                downloadBase64Png(fig.pngBase64, lbl + "_" + slug + ".png");
            }
        },
        handleDownloadSinglePng: function (fig) {
            if (!fig || !fig.pngBase64) {
                return;
            }
            var lbl = (fig.panelLabel || "Fig1A").replace(/[^a-zA-Z0-9_-]+/g, "_");
            var slug = fig.slug || "figure";
            downloadBase64Png(fig.pngBase64, lbl + "_" + slug + ".png");
        },
        handleDownloadArtifact: function (art) {
            if (!art || typeof art.content !== "string") {
                return;
            }
            downloadTextBlob(art.content, art.filename, art.mimeType || "text/csv;charset=utf-8");
        },
        copyMethods: function () {
            var self = this;
            copyTextFallback(this.methodsMarkdown).then(function (ok) {
                if (!self.$message) {
                    return;
                }
                if (ok) {
                    self.$message.success(self.$t("components.FigurePackDrawer.messages.methods_copied"));
                } else {
                    self.$message.warning(self.$t("components.FigurePackDrawer.messages.copy_manual_warning"));
                }
            });
        },
        downloadMethodsMd: function () {
            downloadTextBlob(this.methodsMarkdown, "METHODS_AND_REPRODUCIBILITY.md", "text/markdown;charset=utf-8");
        },
        copyReceiptJson: function () {
            var self = this;
            copyTextFallback(this.receiptJson).then(function (ok) {
                if (!self.$message) {
                    return;
                }
                if (ok) {
                    self.$message.success(self.$t("components.FigurePackDrawer.messages.receipt_copied"));
                } else {
                    self.$message.warning(self.$t("components.FigurePackDrawer.messages.copy_manual_warning"));
                }
            });
        },
        handleClearAll: function () {
            var self = this;
            var doClear = function () {
                clearFigurePack().then(function () {
                    self.drafts = {};
                    self._thumbCache = Object.create(null);
                    if (self.$message) {
                        self.$message.info(self.$t("components.FigurePackDrawer.messages.cleared_info"));
                    }
                });
            };
            if (typeof this.$confirm === "function") {
                this.$confirm(
                    this.$t("components.FigurePackDrawer.messages.clear_confirm_body"),
                    this.$t("components.FigurePackDrawer.messages.clear_confirm_title"),
                    {
                        type: "warning",
                        confirmButtonText: this.$t("components.FigurePackDrawer.footer.clear_all"),
                        cancelButtonText: this.$t("globals.buttons.cancel"),
                    }
                ).then(doClear, function () {});
            } else {
                doClear();
            }
        },
        handleExportZip: function () {
            if (this.exporting) {
                return;
            }
            this.exporting = true;
            var self = this;
            exportFigurePackZip()
                .then(function (info) {
                    self.exporting = false;
                    if (self.$message) {
                        var filesLabel = self.$tc("components.FigurePackDrawer.messages.zip_file_count", info.fileCount, {
                            count: info.fileCount,
                        });
                        self.$message.success(
                            self.$t("components.FigurePackDrawer.messages.zip_downloaded", {
                                filename: info.filename,
                                files: filesLabel,
                                size: self.formatBytes(info.totalBytes),
                            })
                        );
                    }
                })
                .catch(function (err) {
                    self.exporting = false;
                    if (self.$message) {
                        self.$message.error((err && err.message) || self.$t("components.FigurePackDrawer.messages.zip_failed"));
                    }
                });
        },
        handleClose: function () {
            this.$emit("update:visible", false);
            this.$emit("close");
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.fpd-header {
    padding-right: 24px;
}

.fpd-title-row {
    display: flex;
    align-items: center;
    gap: 12px;
}

.fpd-title-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: #eef2ff;
    color: #4f46e5;
    font-size: 18px;
    flex: 0 0 auto;
}

.fpd-title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
}

.fpd-subtitle {
    margin: 2px 0 0;
    font-size: 12.5px;
    color: #64748b;
    line-height: 1.35;
}

.fpd-quota-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
    padding: 6px 10px;
    border-radius: 7px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 12px;
    color: #475569;

    .fpd-dot {
        color: #cbd5e1;
    }
}

.fpd-empty {
    text-align: center;
    padding: 36px 24px;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    background: #f8fafc;

    .fpd-empty-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        height: 48px;
        border-radius: 12px;
        background: #eef2ff;
        color: #4f46e5;
        font-size: 24px;
        margin-bottom: 12px;
    }

    .fpd-empty-title {
        margin: 0 0 6px;
        font-size: 15px;
        font-weight: 600;
        color: #0f172a;
    }

    .fpd-empty-desc {
        margin: 0 auto;
        max-width: 520px;
        font-size: 13px;
        color: #475569;
        line-height: 1.55;

        code {
            padding: 1px 4px;
            border-radius: 4px;
            background: #e2e8f0;
            color: #0f172a;
            font-size: 12px;
        }
    }
}

.fpd-card-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-height: 48vh;
    overflow-y: auto;
    padding-right: 2px;
}

.fpd-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px;
    border: 1px solid #e2e8f0;
    border-radius: 9px;
    background: #ffffff;
    transition: border-color 0.14s ease, box-shadow 0.14s ease;

    &:hover {
        border-color: #cbd5e1;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
    }
}

.fpd-thumb-wrap {
    flex: 0 0 118px;
    width: 118px;
    height: 78px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    padding: 3px;
    box-sizing: border-box;
}

.fpd-thumb-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    display: block;
}

.fpd-thumb-placeholder {
    color: #94a3b8;
    font-size: 22px;
}

.fpd-card-body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.fpd-card-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex-wrap: wrap;
}

.fpd-stage-badge {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;

    &.is-discovery {
        background: #eef2ff;
        color: #4338ca;
    }

    &.is-training {
        background: #eff6ff;
        color: #1d4ed8;
    }

    &.is-exploration {
        background: #ecfdf5;
        color: #047857;
    }

    &.is-validation {
        background: #fffbeb;
        color: #b45309;
    }

    &.is-general {
        background: #f1f5f9;
        color: #475569;
    }
}

.fpd-fmt-badge {
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.03em;

    &.is-svg {
        background: #dcfce7;
        color: #166534;
    }

    &.is-png {
        background: #f1f5f9;
        color: #475569;
    }

    &.is-csv {
        background: #dbeafe;
        color: #1e40af;
    }
}

.fpd-filename-hint {
    font-size: 11px;
    color: #94a3b8;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
}

.fpd-edit-row {
    display: flex;
    align-items: center;
    gap: 6px;

    .fpd-label-field {
        display: inline-flex;
        align-items: center;
        flex: 0 0 auto;
    }

    .fpd-label-input {
        flex: 0 0 84px;
        width: 84px;
    }

    .fpd-title-input {
        flex: 1 1 auto;
        min-width: 0;
    }
}

.fpd-receipt-heading {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.fpd-card-actions {
    flex: 0 0 auto;
    display: grid;
    grid-template-columns: repeat(2, 30px);
    gap: 6px;
    justify-items: center;

    .el-button {
        margin-left: 0 !important;
    }

    .fpd-ask-ai-wrap {
        grid-column: 1 / -1;
        width: 100%;
        display: block;
    }

    .fpd-ask-ai-btn {
        grid-column: 1 / -1;
        width: 100%;
        padding: 4px 6px;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.2;
        border-radius: 6px;
        white-space: nowrap;
    }
}

.fpd-artifacts-box {
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
}

.fpd-artifacts-heading {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 6px;
}

.fpd-artifact-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 3px 0;
    font-size: 12px;
    border-top: 1px solid #e2e8f0;

    &:first-of-type {
        border-top: 0;
    }
}

.fpd-artifact-name {
    flex: 1 1 auto;
    min-width: 0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.fpd-artifact-size {
    color: #64748b;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}

.fpd-methods-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
}

.fpd-methods-filename {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.fpd-methods-btns {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.fpd-code-pre {
    margin: 0;
    padding: 12px 14px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #0f172a;
    color: #e2e8f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    max-height: 36vh;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;

    &.is-json {
        margin-top: 6px;
        max-height: 24vh;
        font-size: 11.5px;
        white-space: pre;
    }
}

.fpd-receipt-section {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
}

.fpd-receipt-toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.fpd-receipt-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    background: transparent;
    padding: 4px 2px;
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    cursor: pointer;

    &:hover {
        color: #4f46e5;
    }
}

.fpd-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}

.fpd-footer-left {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}

.fpd-bundle-summary {
    font-size: 12px;
    color: #64748b;
}

.fpd-footer-right {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-left: auto;
}

@media (max-width: 640px) {
    .fpd-card {
        flex-direction: column;
        align-items: stretch;
    }

    .fpd-thumb-wrap {
        width: 100%;
        flex: 0 0 auto;
        height: 120px;
    }

    .fpd-card-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;

        .fpd-ask-ai-btn {
            width: auto;
            padding: 5px 10px;
        }
    }

    .fpd-footer-right {
        width: 100%;
        margin-left: 0;
        justify-content: flex-start;

        .el-button + .el-button {
            margin-left: 0;
        }
    }
}
</style>

<style rel="stylesheet/scss" lang="scss">
.pandora-figure-pack-dialog {
    border-radius: 12px;
    overflow: hidden;

    .el-dialog__header {
        padding: 16px 20px 12px;
        border-bottom: 1px solid #e2e8f0;
        background: #f8fafc;
    }

    .el-dialog__body {
        padding: 12px 20px 16px;
    }

    .el-dialog__footer {
        padding: 12px 20px;
        border-top: 1px solid #e2e8f0;
        background: #f8fafc;
    }
}
</style>
