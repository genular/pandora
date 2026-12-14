<template>
    <div class="pandora-plot-viewer" :class="{ 'is-compact': compact, 'is-loading': loading }">
        <!-- Top action bar (kept outside the image so plot axes are never obstructed) -->
        <div v-if="hasImage || title || $slots.actions" class="plot-viewer-toolbar">
            <div class="plot-viewer-title">
                <el-tooltip v-if="title" :content="title" placement="top" :open-delay="350">
                    <span class="plot-title-text">{{ title }}</span>
                </el-tooltip>
                <slot name="title-extra"></slot>
            </div>
            <div v-if="hasImage" class="plot-viewer-actions">
                <help-tooltip
                    v-if="cached && hasImage && !loading"
                    :title="$t('components.PlotViewer.tooltips.cached_title')"
                    :content="cachedTitle"
                    placement="bottom"
                    :max-width="290"
                    wrap-focusable
                >
                    <span class="pv-cache-pill">
                        <i class="el-icon-time" aria-hidden="true"></i>
                        <span>{{ $t("globals.common.cached") }}</span>
                    </span>
                </help-tooltip>
                <el-tooltip
                    v-if="cached && hasImage && !loading"
                    :content="$t('components.PlotViewer.tooltips.rerender')"
                    placement="top"
                    :open-delay="150"
                >
                    <el-button
                        size="mini"
                        plain
                        class="pv-rerender-btn"
                        icon="el-icon-refresh"
                        :aria-label="$t('components.PlotViewer.tooltips.rerender')"
                        @click="$emit('rerender')"
                    >
                        <span class="action-btn-label">{{ $t("globals.common.re_render") }}</span>
                    </el-button>
                </el-tooltip>
                <slot name="actions"></slot>
                <el-tooltip
                    :content="$t('components.PlotViewer.tooltips.zoom_fullscreen')"
                    placement="top"
                    :open-delay="150"
                >
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-zoom-in"
                        :aria-label="$t('components.PlotViewer.tooltips.zoom_fullscreen')"
                        @click="openLightbox"
                    >
                        <span class="action-btn-label">{{ $t("components.PlotViewer.actions.zoom") }}</span>
                    </el-button>
                </el-tooltip>
                <el-tooltip
                    v-if="canDownloadPng"
                    :content="$t('components.PlotViewer.tooltips.download_png')"
                    placement="top"
                    :open-delay="150"
                >
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-picture-outline"
                        :aria-label="$t('components.PlotViewer.tooltips.download_png')"
                        @click="handleDownloadPng"
                    >
                        <span class="action-btn-label">PNG</span>
                    </el-button>
                </el-tooltip>
                <el-tooltip
                    v-if="canDownloadSvg"
                    :content="$t('components.PlotViewer.tooltips.download_svg')"
                    placement="top"
                    :open-delay="150"
                >
                    <el-button
                        size="mini"
                        type="success"
                        plain
                        icon="el-icon-download"
                        :aria-label="$t('components.PlotViewer.tooltips.download_svg')"
                        @click="handleDownloadSvg"
                    >
                        <span class="action-btn-label">SVG</span>
                    </el-button>
                </el-tooltip>
                <el-tooltip
                    v-if="showPinAction && hasImage"
                    :content="isPinnedInPack ? $t('components.PlotViewer.tooltips.unpin') : $t('components.PlotViewer.tooltips.pin')"
                    placement="top"
                    :open-delay="150"
                >
                    <el-button
                        size="mini"
                        plain
                        class="pv-pin-btn"
                        :class="{ 'is-pinned': isPinnedInPack }"
                        :loading="pinBusy"
                        :icon="isPinnedInPack ? 'el-icon-check' : 'el-icon-collection-tag'"
                        :aria-label="isPinnedInPack ? $t('components.PlotViewer.tooltips.unpin') : $t('components.PlotViewer.tooltips.pin')"
                        @click="handleTogglePin"
                    >
                        <span class="action-btn-label">{{ isPinnedInPack ? $t("globals.common.pinned") : $t("components.PlotViewer.actions.pin_add") }}</span>
                    </el-button>
                </el-tooltip>
            </div>
        </div>

        <!-- Inline canvas / empty / error surface -->
        <div class="plot-viewer-stage" :class="{ 'has-image': hasImage, 'is-initial-loading': loading && !hasImage }">
            <!-- Non-blocking scoped loading overlay with elapsed timer + Cancel button -->
            <div v-if="loading" class="plot-viewer-loading" :class="{ 'is-refreshing': hasImage }" role="status" aria-live="polite">
                <div class="loading-card">
                    <i class="el-icon-loading loading-spinner" aria-hidden="true"></i>
                    <div class="loading-title">{{ resolvedLoadingText }}</div>
                    <div class="loading-elapsed">{{ $t("components.PlotViewer.status.elapsed", { time: formattedElapsed }) }}</div>
                    <el-button
                        v-if="cancelable"
                        size="mini"
                        type="danger"
                        plain
                        round
                        icon="el-icon-close"
                        @click="$emit('cancel')"
                    >
                        {{ $t("globals.buttons.cancel") }}
                    </el-button>
                </div>
            </div>

            <!-- Initial layout-stable shimmer skeleton before first plot arrives -->
            <pandora-skeleton
                v-if="loading && !hasImage"
                variant="chart"
                :compact="compact"
                class="plot-viewer-skeleton"
                :aria-label="resolvedLoadingText"
            />

            <!-- Error state -->
            <div v-else-if="!loading && hasError && !hasImage" class="plot-viewer-error-wrap">
                <pandora-recovery-card
                    :error="resolvedErrorInput"
                    :context="resolvedErrorContext"
                    :compact="compact"
                    @action="handleRecoveryAction"
                />
            </div>

            <!-- Dual-buffered rendered image (dimmed on live refresh, 220ms cross-fade on swap) -->
            <div
                v-else-if="hasImage"
                class="plot-image-frame"
                :class="{ 'is-refreshing': loading }"
                role="button"
                tabindex="0"
                :aria-label="$t('components.PlotViewer.aria.open_fullscreen', { name: title || resolvedAlt })"
                @click="openLightbox"
                @keyup.enter="openLightbox"
            >
                <div class="plot-image-buffer">
                    <img
                        ref="plotImage"
                        :src="displayedSrc"
                        :alt="alt || title || resolvedAlt"
                        :style="inlineImageStyle"
                        class="plot-inline-img"
                        decoding="async"
                        @load="onImageLoad"
                    />
                    <img
                        v-if="incomingSrc"
                        ref="incomingImage"
                        :key="incomingSrc"
                        :src="incomingSrc"
                        :alt="alt || title || resolvedAlt"
                        :style="inlineImageStyle"
                        class="plot-inline-img plot-incoming-img"
                        :class="{ 'is-ready': incomingReady }"
                        decoding="async"
                        @load="onIncomingLoad"
                        @error="onIncomingError"
                    />
                </div>
            </div>

            <!-- Clean informative empty state -->
            <div v-else-if="!loading" class="plot-viewer-empty">
                <div class="empty-icon-tile">
                    <i :class="emptyIcon" class="empty-icon"></i>
                </div>
                <div class="empty-title">{{ resolvedEmptyTitle }}</div>
                <div v-if="resolvedEmptyDescription" class="empty-desc">{{ resolvedEmptyDescription }}</div>
                <div v-if="emptyHint" class="empty-hint">{{ emptyHint }}</div>
                <el-button
                    v-if="showEmptyAction"
                    size="small"
                    type="primary"
                    round
                    icon="el-icon-data-analysis"
                    class="empty-action-btn"
                    @click="$emit('generate')"
                >
                    {{ resolvedEmptyActionText }}
                </el-button>
            </div>
        </div>

        <!-- Subtle footer caption when dimensions / info supplied -->
        <div v-if="hasImage && caption" class="plot-viewer-caption">{{ caption }}</div>

        <!-- Fullscreen interactive Pan & Zoom Lightbox -->
        <el-dialog
            :visible.sync="lightboxVisible"
            fullscreen
            append-to-body
            :show-close="false"
            :close-on-press-escape="true"
            custom-class="pandora-plot-lightbox"
            @open="onLightboxOpen"
            @close="onLightboxClose"
        >
            <div slot="title" class="lightbox-header">
                <div class="lightbox-title-group">
                    <span class="lightbox-title">{{ title || alt || $t("components.PlotViewer.defaults.lightbox_title") }}</span>
                    <span v-if="naturalDims" class="lightbox-dims">{{ naturalDims }}</span>
                </div>
                <div class="lightbox-controls">
                    <el-button-group class="zoom-btn-group">
                        <el-tooltip :content="$t('components.PlotViewer.tooltips.zoom_out')" placement="bottom" :open-delay="150">
                            <el-button
                                size="mini"
                                icon="el-icon-zoom-out"
                                :aria-label="$t('components.PlotViewer.tooltips.zoom_out')"
                                @click="stepZoom(-0.25)"
                            ></el-button>
                        </el-tooltip>
                        <el-tooltip :content="$t('components.PlotViewer.tooltips.reset_fit')" placement="bottom" :open-delay="150">
                            <el-button
                                size="mini"
                                :aria-label="$t('components.PlotViewer.tooltips.reset_fit')"
                                @click="resetTransform"
                            >{{ Math.round(zoom * 100) }}%</el-button>
                        </el-tooltip>
                        <el-tooltip :content="$t('components.PlotViewer.tooltips.zoom_in')" placement="bottom" :open-delay="150">
                            <el-button
                                size="mini"
                                icon="el-icon-zoom-in"
                                :aria-label="$t('components.PlotViewer.tooltips.zoom_in')"
                                @click="stepZoom(0.25)"
                            ></el-button>
                        </el-tooltip>
                    </el-button-group>
                    <el-tooltip :content="$t('components.PlotViewer.tooltips.fit_viewport')" placement="bottom" :open-delay="150">
                        <el-button size="mini" plain @click="resetTransform">{{ $t("components.PlotViewer.actions.fit") }}</el-button>
                    </el-tooltip>
                    <el-tooltip :content="$t('components.PlotViewer.tooltips.zoom_2x')" placement="bottom" :open-delay="150">
                        <el-button size="mini" plain @click="setZoom(2)">200%</el-button>
                    </el-tooltip>
                    <el-tooltip v-if="canDownloadPng" :content="$t('components.PlotViewer.tooltips.download_png')" placement="bottom" :open-delay="150">
                        <el-button size="mini" plain icon="el-icon-picture-outline" @click="handleDownloadPng">PNG</el-button>
                    </el-tooltip>
                    <el-tooltip v-if="canDownloadSvg" :content="$t('components.PlotViewer.tooltips.download_svg')" placement="bottom" :open-delay="150">
                        <el-button size="mini" type="success" icon="el-icon-download" @click="handleDownloadSvg">SVG</el-button>
                    </el-tooltip>
                    <help-tooltip
                        :title="$t('components.PlotViewer.tooltips.shortcuts_title')"
                        :content="$t('components.PlotViewer.tooltips.shortcuts_body')"
                        :aria-label="$t('components.PlotViewer.aria.shortcuts_help')"
                        placement="bottom-end"
                        tone="inverse"
                        :max-width="300"
                    />
                    <el-tooltip :content="$t('components.PlotViewer.tooltips.close_lightbox')" placement="bottom-end" :open-delay="150">
                        <el-button size="mini" type="info" icon="el-icon-close" @click="lightboxVisible = false">{{ $t("globals.buttons.close") }}</el-button>
                    </el-tooltip>
                </div>
            </div>

            <div
                ref="lightboxStage"
                class="lightbox-stage"
                :class="{ 'is-dragging': dragging, 'is-zoomed': zoom > 1.01 }"
                @wheel.prevent="onWheel"
                @mousedown="onMouseDown"
                @dblclick="onDoubleClick"
                @touchstart="onTouchStart"
                @touchmove="onTouchMove"
                @touchend="onTouchEnd"
                @touchcancel="onTouchEnd"
            >
                <img
                    v-if="lightboxVisible && resolvedSrc"
                    ref="lightboxImage"
                    :src="resolvedSrc"
                    :alt="alt || title || $t('components.PlotViewer.defaults.lightbox_alt')"
                    class="lightbox-img"
                    :style="lightboxImageStyle"
                    draggable="false"
                />
            </div>

            <div class="lightbox-footer">
                <span class="lightbox-caption">{{ caption || $t("components.PlotViewer.lightbox.default_caption") }}</span>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import {
    getRegisteredBlobEntry,
    getRegisteredBlobHash,
    readBlobToBase64,
    readRegisteredBlobAsBase64,
    rasterizeImgElementToBase64,
    downloadBase64Png,
    downloadBase64Svg,
    downloadUrlAsFile,
    stripBase64Prefix,
    isValidAssetHash,
    fetchPlotAssetSvgText,
} from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    pinFigure,
    unpinFigure,
    getFigureCount,
    subscribeFigurePack,
} from "@/utils/figurePack";

function computePayloadHashPrefix(raw) {
    if (typeof raw !== "string" || !raw) {
        return "0";
    }
    var len = raw.length;
    var sample = len <= 220 ? raw : len + ":" + raw.substring(0, 140) + ":" + raw.substring(len - 64);
    var h = 0x811c9dc5;
    for (var i = 0; i < sample.length; i++) {
        h ^= sample.charCodeAt(i) & 0xff;
        h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return (h >>> 0).toString(16);
}

function fetchBlobUrlToBase64(blobUrl) {
    if (typeof blobUrl !== "string" || blobUrl.indexOf("blob:") !== 0) {
        return Promise.resolve("");
    }
    if (typeof fetch === "function") {
        return fetch(blobUrl)
            .then(function (resp) {
                return resp && resp.ok ? resp.blob() : null;
            })
            .then(readBlobToBase64)
            .catch(function () {
                return "";
            });
    }
    return new Promise(function (resolve) {
        try {
            var xhr = new XMLHttpRequest();
            xhr.open("GET", blobUrl, true);
            xhr.responseType = "blob";
            xhr.onload = function () {
                if (xhr.status >= 200 && xhr.status < 300) {
                    readBlobToBase64(xhr.response).then(resolve);
                } else {
                    resolve("");
                }
            };
            xhr.onerror = function () {
                resolve("");
            };
            xhr.send();
        } catch (e) {
            resolve("");
        }
    });
}

function normalizeResolvedSvgResult(val) {
    if (!val) {
        return { svgText: "", svgBase64: "" };
    }
    if (typeof val === "string") {
        var trimmed = val.trim();
        var lowerHead = trimmed.substring(0, 64).toLowerCase();
        if (lowerHead.indexOf("data:image/svg+xml") === 0) {
            return { svgText: "", svgBase64: trimmed };
        }
        if (trimmed.indexOf("<svg") !== -1 || trimmed.indexOf("<?xml") === 0) {
            return { svgText: trimmed, svgBase64: "" };
        }
        return { svgText: "", svgBase64: trimmed };
    }
    if (typeof val === "object") {
        return {
            svgText: typeof val.svgText === "string" ? val.svgText : "",
            svgBase64: typeof val.svgBase64 === "string" ? val.svgBase64 : "",
        };
    }
    return { svgText: "", svgBase64: "" };
}

export default {
    name: "PlotViewer",
    props: {
        src: {
            type: String,
            default: "",
        },
        pngBase64: {
            type: String,
            default: "",
        },
        svgBase64: {
            type: String,
            default: "",
        },
        svgHash: {
            type: String,
            default: "",
        },
        filename: {
            type: String,
            default: "pandora_plot",
        },
        title: {
            type: String,
            default: "",
        },
        caption: {
            type: String,
            default: "",
        },
        alt: {
            type: String,
            default: "",
        },
        loading: {
            type: Boolean,
            default: false,
        },
        loadingText: {
            type: String,
            default: "",
        },
        cancelable: {
            type: Boolean,
            default: true,
        },
        emptyTitle: {
            type: String,
            default: "",
        },
        emptyDescription: {
            type: String,
            default: "",
        },
        emptyHint: {
            type: String,
            default: "",
        },
        emptyIcon: {
            type: String,
            default: "el-icon-data-line",
        },
        showEmptyAction: {
            type: Boolean,
            default: false,
        },
        emptyActionText: {
            type: String,
            default: "",
        },
        errorMessage: {
            type: String,
            default: "",
        },
        errorCode: {
            type: String,
            default: "",
        },
        errorObject: {
            default: null,
        },
        errorContext: {
            type: Object,
            default: null,
        },
        maxHeight: {
            type: String,
            default: "",
        },
        showSvgDownload: {
            type: Boolean,
            default: true,
        },
        showPngDownload: {
            type: Boolean,
            default: true,
        },
        hasSvgListener: {
            type: Boolean,
            default: false,
        },
        compact: {
            type: Boolean,
            default: false,
        },
        cached: {
            type: Boolean,
            default: false,
        },
        cachedAt: {
            type: Number,
            default: 0,
        },
        stage: {
            type: String,
            default: "",
        },
        showPinAction: {
            type: Boolean,
            default: true,
        },
        pinSignature: {
            type: String,
            default: "",
        },
        resolveSvg: {
            type: Function,
            default: null,
        },
    },
    data() {
        return {
            lightboxVisible: false,
            zoom: 1,
            tx: 0,
            ty: 0,
            dragging: false,
            naturalWidth: 0,
            naturalHeight: 0,
            elapsedSec: 0,
            pinBusy: false,
            packVersion: 0,
            displayedSrc: "",
            incomingSrc: "",
            incomingReady: false,
        };
    },
    computed: {
        resolvedSrc() {
            if (this.src) {
                return this.src;
            }
            if (this.pngBase64) {
                var clean = stripBase64Prefix(this.pngBase64);
                return clean ? "data:image/png;base64," + clean : "";
            }
            return "";
        },
        hasImage() {
            return Boolean(this.displayedSrc || this.resolvedSrc);
        },
        hasError: function () {
            return Boolean(this.errorMessage || this.errorObject || this.errorCode);
        },
        resolvedErrorInput: function () {
            if (this.errorObject) {
                if (typeof this.errorObject === "object") {
                    var needsCode = Boolean(this.errorCode && !this.errorObject.errorCode);
                    var needsMsg = Boolean(this.errorMessage && !this.errorObject.message);
                    if (needsCode || needsMsg) {
                        return Object.assign(
                            {},
                            this.errorObject,
                            needsCode ? { errorCode: this.errorCode } : {},
                            needsMsg ? { message: this.errorMessage } : {}
                        );
                    }
                }
                return this.errorObject;
            }
            if (this.errorCode) {
                return {
                    errorCode: this.errorCode,
                    message: this.errorMessage || "",
                };
            }
            return this.errorMessage || "";
        },
        resolvedErrorContext: function () {
            var base = {
                view: this.inferredStage,
                stage: this.inferredStage,
                plotTitle: this.title || "",
                allowRetry: Boolean(this.showEmptyAction || (this.$listeners && this.$listeners.generate)),
            };
            if (this.errorContext && typeof this.errorContext === "object") {
                return Object.assign({}, base, this.errorContext);
            }
            return base;
        },
        isSvgResolvedSrc() {
            if (!this.resolvedSrc) {
                return false;
            }
            if (this.resolvedSrc.indexOf("data:image/svg+xml") === 0) {
                return true;
            }
            var entry = getRegisteredBlobEntry(this.resolvedSrc);
            return Boolean(entry && typeof entry.mimeType === "string" && entry.mimeType.toLowerCase().indexOf("svg") !== -1);
        },
        effectiveSvgHash() {
            if (isValidAssetHash(this.svgHash)) {
                return this.svgHash.trim().toLowerCase();
            }
            var entry = getRegisteredBlobEntry(this.resolvedSrc);
            if (entry && isValidAssetHash(entry.svgHash)) {
                return entry.svgHash.trim().toLowerCase();
            }
            return "";
        },
        canDownloadSvg() {
            return (
                this.showSvgDownload &&
                (Boolean(this.svgBase64) ||
                    Boolean(this.effectiveSvgHash) ||
                    typeof this.resolveSvg === "function" ||
                    this.isSvgResolvedSrc ||
                    this.hasSvgListener ||
                    Boolean(this.$listeners["download-svg"]))
            );
        },
        canDownloadPng() {
            return this.showPngDownload && (Boolean(this.pngBase64) || Boolean(this.src) || Boolean(this.$listeners["download-png"]));
        },
        effectivePinSignature() {
            if (this.pinSignature && String(this.pinSignature).trim()) {
                return String(this.pinSignature).trim();
            }
            var hashSource = this.svgBase64 || this.effectiveSvgHash || this.pngBase64 || getRegisteredBlobHash(this.src) || this.src || "";
            return (this.filename || "pandora_plot") + "|" + (this.title || "") + "|" + computePayloadHashPrefix(hashSource);
        },
        isPinnedInPack() {
            // Subscribe reactively to figurePack updates
            void this.packVersion;
            return isFigurePinned(this.effectivePinSignature);
        },
        inferredStage() {
            if (this.stage && String(this.stage).trim()) {
                return String(this.stage).trim();
            }
            var routePath = this.$route && typeof this.$route.path === "string" ? this.$route.path.toLowerCase() : "";
            if (routePath.indexOf("unsupervised") !== -1 || routePath.indexOf("editing") !== -1) {
                return "discovery";
            }
            if (routePath.indexOf("start-analysis") !== -1) {
                return "training";
            }
            return "exploration";
        },
        inlineImageStyle() {
            if (!this.maxHeight) {
                return {};
            }
            return { maxHeight: this.maxHeight };
        },
        lightboxImageStyle() {
            return {
                transform: "translate3d(" + this.tx + "px, " + this.ty + "px, 0) scale(" + this.zoom + ")",
            };
        },
        resolvedAlt: function () {
            return this.alt || this.$t("components.PlotViewer.defaults.alt");
        },
        resolvedLoadingText: function () {
            return this.loadingText || this.$t("components.PlotViewer.defaults.loading_text");
        },
        resolvedEmptyTitle: function () {
            return this.emptyTitle || this.$t("components.PlotViewer.defaults.empty_title");
        },
        resolvedEmptyDescription: function () {
            return this.emptyDescription || this.$t("components.PlotViewer.defaults.empty_description");
        },
        resolvedEmptyActionText: function () {
            return this.emptyActionText || this.$t("components.PlotViewer.defaults.empty_action_text");
        },
        naturalDims: function () {
            if (this.naturalWidth > 0 && this.naturalHeight > 0) {
                return this.$t("components.PlotViewer.status.dims", {
                    width: this.naturalWidth,
                    height: this.naturalHeight,
                });
            }
            return "";
        },
        formattedElapsed: function () {
            var mins = Math.floor(this.elapsedSec / 60);
            var secs = this.elapsedSec % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        cachedTitle: function () {
            if (this.cachedAt && isFinite(this.cachedAt) && this.cachedAt > 0) {
                try {
                    return String(this.$t("components.PlotViewer.tooltips.cached_with_time", {
                        timestamp: new Date(this.cachedAt).toLocaleString(),
                    }));
                } catch (e) {
                    return String(this.$t("components.PlotViewer.tooltips.cached_generic"));
                }
            }
            return String(this.$t("components.PlotViewer.tooltips.cached_generic"));
        },
    },
    watch: {
        loading: {
            immediate: true,
            handler(isLoading) {
                this.stopElapsedTimer();
                if (isLoading) {
                    this.elapsedSec = 0;
                    var self = this;
                    this._elapsedTimer = setInterval(function () {
                        if (!document.hidden) {
                            self.elapsedSec += 1;
                        }
                    }, 1000);
                }
            },
        },
        resolvedSrc: {
            immediate: true,
            handler: function (nextSrc) {
                this.clearCrossFadeTimer();
                if (!nextSrc) {
                    this.displayedSrc = "";
                    this.incomingSrc = "";
                    this.incomingReady = false;
                    this.naturalWidth = 0;
                    this.naturalHeight = 0;
                    return;
                }
                if (!this.displayedSrc || nextSrc === this.displayedSrc) {
                    var changedFirst = this.displayedSrc !== nextSrc;
                    this.displayedSrc = nextSrc;
                    this.incomingSrc = "";
                    this.incomingReady = false;
                    if (changedFirst) {
                        this.naturalWidth = 0;
                        this.naturalHeight = 0;
                    }
                    return;
                }
                if (this.incomingSrc && this.incomingReady) {
                    this.displayedSrc = this.incomingSrc;
                }
                this.incomingReady = false;
                this.incomingSrc = nextSrc;
            },
        },
    },
    created() {
        this._isDestroyed = false;
        this._elapsedTimer = null;
        this._crossFadeTimer = null;
        this._crossFadeRaf = null;
        this._dragStartX = 0;
        this._dragStartY = 0;
        this._dragOriginTx = 0;
        this._dragOriginTy = 0;
        this._pinchDist = 0;
        this._pinchZoom = 1;
        this._unsubFigurePack = null;
        this._boundMouseMove = this.onMouseMove.bind(this);
        this._boundMouseUp = this.onMouseUp.bind(this);
        this._boundKeyDown = this.onKeyDown.bind(this);
    },
    mounted() {
        var self = this;
        this._unsubFigurePack = subscribeFigurePack(function () {
            self.packVersion += 1;
        });
        initFigurePack().then(function () {
            self.packVersion += 1;
        });
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this.stopElapsedTimer();
        this.clearCrossFadeTimer();
        this.detachWindowListeners();
        if (this._unsubFigurePack) {
            this._unsubFigurePack();
            this._unsubFigurePack = null;
        }
    },
    methods: {
        prefersReducedMotion() {
            try {
                return Boolean(
                    typeof window !== "undefined" &&
                        typeof window.matchMedia === "function" &&
                        window.matchMedia("(prefers-reduced-motion: reduce)").matches
                );
            } catch (e) {
                return false;
            }
        },
        clearCrossFadeTimer() {
            if (this._crossFadeTimer !== null) {
                clearTimeout(this._crossFadeTimer);
                this._crossFadeTimer = null;
            }
            if (
                this._crossFadeRaf !== null &&
                typeof window !== "undefined" &&
                typeof window.cancelAnimationFrame === "function"
            ) {
                window.cancelAnimationFrame(this._crossFadeRaf);
                this._crossFadeRaf = null;
            }
        },
        stopElapsedTimer() {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        onImageLoad(event) {
            var img = event && event.target;
            if (img && !this.incomingSrc) {
                this.naturalWidth = img.naturalWidth || 0;
                this.naturalHeight = img.naturalHeight || 0;
            }
        },
        onIncomingLoad(event) {
            var img = event && event.target;
            if (img) {
                this.naturalWidth = img.naturalWidth || 0;
                this.naturalHeight = img.naturalHeight || 0;
            }
            if (!this.incomingSrc) {
                return;
            }
            this.clearCrossFadeTimer();
            var expectedSrc = this.incomingSrc;
            if (this.prefersReducedMotion()) {
                this.displayedSrc = expectedSrc;
                this.incomingSrc = "";
                this.incomingReady = false;
                return;
            }
            var self = this;
            var startFade = function () {
                self._crossFadeRaf = null;
                if (self._isDestroyed || self.incomingSrc !== expectedSrc) {
                    return;
                }
                self.incomingReady = true;
                self._crossFadeTimer = setTimeout(function () {
                    self._crossFadeTimer = null;
                    if (self._isDestroyed || self.incomingSrc !== expectedSrc) {
                        return;
                    }
                    self.displayedSrc = expectedSrc;
                    self.incomingSrc = "";
                    self.incomingReady = false;
                }, 240);
            };
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                this._crossFadeRaf = window.requestAnimationFrame(startFade);
            } else {
                startFade();
            }
        },
        onIncomingError() {
            this.clearCrossFadeTimer();
            if (this.incomingSrc) {
                this.displayedSrc = this.incomingSrc;
                this.incomingSrc = "";
                this.incomingReady = false;
            }
        },
        openLightbox() {
            if (!this.hasImage) {
                return;
            }
            this.resetTransform();
            this.lightboxVisible = true;
        },
        onLightboxOpen() {
            window.addEventListener("keydown", this._boundKeyDown);
        },
        onLightboxClose() {
            this.dragging = false;
            this.detachWindowListeners();
        },
        detachWindowListeners() {
            window.removeEventListener("mousemove", this._boundMouseMove);
            window.removeEventListener("mouseup", this._boundMouseUp);
            window.removeEventListener("keydown", this._boundKeyDown);
        },
        resetTransform() {
            this.zoom = 1;
            this.tx = 0;
            this.ty = 0;
        },
        setZoom(nextZoom) {
            var clamped = Math.max(0.5, Math.min(6, Number(nextZoom) || 1));
            this.zoom = Math.round(clamped * 100) / 100;
            if (this.zoom <= 1) {
                this.tx = 0;
                this.ty = 0;
            }
        },
        stepZoom(delta) {
            this.setZoom(this.zoom + delta);
        },
        onWheel(e) {
            var factor = e.deltaY < 0 ? 1.16 : 0.86;
            this.setZoom(this.zoom * factor);
        },
        onDoubleClick() {
            if (this.zoom > 1.2) {
                this.resetTransform();
            } else {
                this.setZoom(2.5);
            }
        },
        onMouseDown(e) {
            if (e.button !== 0 || this.zoom <= 1.01) {
                return;
            }
            e.preventDefault();
            this.dragging = true;
            this._dragStartX = e.clientX;
            this._dragStartY = e.clientY;
            this._dragOriginTx = this.tx;
            this._dragOriginTy = this.ty;
            window.addEventListener("mousemove", this._boundMouseMove);
            window.addEventListener("mouseup", this._boundMouseUp);
        },
        onMouseMove(e) {
            if (!this.dragging) {
                return;
            }
            this.tx = this._dragOriginTx + (e.clientX - this._dragStartX);
            this.ty = this._dragOriginTy + (e.clientY - this._dragStartY);
        },
        onMouseUp() {
            this.dragging = false;
            window.removeEventListener("mousemove", this._boundMouseMove);
            window.removeEventListener("mouseup", this._boundMouseUp);
        },
        touchDistance(t1, t2) {
            var dx = t1.clientX - t2.clientX;
            var dy = t1.clientY - t2.clientY;
            return Math.sqrt(dx * dx + dy * dy);
        },
        onTouchStart(e) {
            if (e.touches.length === 2) {
                this._pinchDist = this.touchDistance(e.touches[0], e.touches[1]);
                this._pinchZoom = this.zoom;
                this.dragging = false;
            } else if (e.touches.length === 1 && this.zoom > 1.01) {
                this.dragging = true;
                this._dragStartX = e.touches[0].clientX;
                this._dragStartY = e.touches[0].clientY;
                this._dragOriginTx = this.tx;
                this._dragOriginTy = this.ty;
            }
        },
        onTouchMove(e) {
            if (e.touches.length === 2 && this._pinchDist > 0) {
                e.preventDefault();
                var dist = this.touchDistance(e.touches[0], e.touches[1]);
                this.setZoom(this._pinchZoom * (dist / this._pinchDist));
            } else if (e.touches.length === 1 && this.dragging) {
                e.preventDefault();
                this.tx = this._dragOriginTx + (e.touches[0].clientX - this._dragStartX);
                this.ty = this._dragOriginTy + (e.touches[0].clientY - this._dragStartY);
            }
        },
        onTouchEnd(e) {
            if (!e.touches || e.touches.length < 2) {
                this._pinchDist = 0;
            }
            if (!e.touches || e.touches.length === 0) {
                this.dragging = false;
            }
        },
        onKeyDown(e) {
            if (!this.lightboxVisible) {
                return;
            }
            if (e.key === "+" || e.key === "=") {
                e.preventDefault();
                this.stepZoom(0.25);
            } else if (e.key === "-" || e.key === "_") {
                e.preventDefault();
                this.stepZoom(-0.25);
            } else if (e.key === "0") {
                e.preventDefault();
                this.resetTransform();
            } else if (e.key === "Escape") {
                this.lightboxVisible = false;
            }
        },
        getActiveImageElement() {
            var incomingImg = this.$refs && this.$refs.incomingImage;
            if (incomingImg && incomingImg.complete && incomingImg.naturalWidth > 0) {
                return incomingImg;
            }
            var inlineImg = this.$refs && this.$refs.plotImage;
            if (inlineImg && inlineImg.complete && inlineImg.naturalWidth > 0) {
                return inlineImg;
            }
            var lightboxImg = this.$refs && this.$refs.lightboxImage;
            if (lightboxImg && lightboxImg.complete && lightboxImg.naturalWidth > 0) {
                return lightboxImg;
            }
            return incomingImg || inlineImg || lightboxImg || null;
        },
        handleDownloadSvg() {
            if (this.$listeners["download-svg"]) {
                this.$emit("download-svg");
                return;
            }
            var self = this;
            var notifyError = function () {
                if (self.$message) {
                    self.$message.error(self.$t("components.PlotViewer.messages.export_svg_error"));
                }
            };
            if (this.svgBase64) {
                if (!downloadBase64Svg(this.svgBase64, this.filename)) {
                    notifyError();
                }
                return;
            }
            if (typeof this.resolveSvg === "function") {
                Promise.resolve()
                    .then(function () {
                        return self.resolveSvg();
                    })
                    .then(normalizeResolvedSvgResult)
                    .then(function (res) {
                        var payload = res.svgText || res.svgBase64;
                        if (payload) {
                            if (!downloadBase64Svg(payload, self.filename)) {
                                notifyError();
                            }
                            return;
                        }
                        if (self.effectiveSvgHash) {
                            return fetchPlotAssetSvgText(self.effectiveSvgHash).then(function (svgText) {
                                if (!svgText || !downloadBase64Svg(svgText, self.filename)) {
                                    notifyError();
                                }
                            });
                        }
                        notifyError();
                    })
                    .catch(function () {
                        notifyError();
                    });
                return;
            }
            if (this.effectiveSvgHash) {
                fetchPlotAssetSvgText(this.effectiveSvgHash)
                    .then(function (svgText) {
                        if (!svgText || !downloadBase64Svg(svgText, self.filename)) {
                            notifyError();
                        }
                    })
                    .catch(function () {
                        notifyError();
                    });
                return;
            }
            if (this.resolvedSrc && this.resolvedSrc.indexOf("data:image/svg+xml") === 0) {
                if (!downloadBase64Svg(this.resolvedSrc, this.filename)) {
                    notifyError();
                }
                return;
            }
            if (this.isSvgResolvedSrc) {
                var outSvgName = /\.svg$/i.test(this.filename) ? this.filename : this.filename + ".svg";
                if (!downloadUrlAsFile(this.resolvedSrc, outSvgName)) {
                    notifyError();
                }
            }
        },
        handleDownloadPng() {
            if (this.$listeners["download-png"]) {
                this.$emit("download-png");
                return;
            }
            var outName = /\.png$/i.test(this.filename) ? this.filename : this.filename + ".png";
            var ok = false;
            if (this.pngBase64) {
                ok = downloadBase64Png(this.pngBase64, outName);
            } else if (this.resolvedSrc) {
                var regEntry = getRegisteredBlobEntry(this.resolvedSrc);
                var regMime = regEntry && typeof regEntry.mimeType === "string" ? regEntry.mimeType.toLowerCase() : "";
                if (regEntry && regMime.indexOf("png") !== -1) {
                    ok = downloadUrlAsFile(this.resolvedSrc, outName);
                } else if (this.resolvedSrc.indexOf("data:image/png") === 0) {
                    ok = downloadBase64Png(this.resolvedSrc, outName);
                } else {
                    var imgEl = this.getActiveImageElement();
                    var rasterB64 = rasterizeImgElementToBase64(imgEl, "image/png");
                    if (rasterB64) {
                        ok = downloadBase64Png(rasterB64, outName);
                    } else {
                        ok = downloadUrlAsFile(this.resolvedSrc, outName);
                    }
                }
            }
            if (!ok && this.$message) {
                this.$message.error(this.$t("components.PlotViewer.messages.export_png_error"));
            }
        },
        handleTogglePin() {
            if (this.pinBusy || !this.hasImage) {
                return;
            }
            var self = this;
            var sig = this.effectivePinSignature;
            if (this.isPinnedInPack) {
                unpinFigure(sig).then(function () {
                    self.packVersion += 1;
                    if (self.$message) {
                        self.$message.info(self.$t("components.PlotViewer.messages.unpinned_info"));
                    }
                });
                return;
            }

            this.pinBusy = true;
            var resolvedSrc = this.resolvedSrc || "";
            var regEntry = getRegisteredBlobEntry(resolvedSrc);
            var regIsSvg = Boolean(regEntry && typeof regEntry.mimeType === "string" && regEntry.mimeType.toLowerCase().indexOf("svg") !== -1);
            var svgPromise;
            if (this.svgBase64) {
                svgPromise = Promise.resolve(normalizeResolvedSvgResult(this.svgBase64));
            } else if (typeof this.resolveSvg === "function") {
                svgPromise = Promise.resolve()
                    .then(function () {
                        return self.resolveSvg();
                    })
                    .then(normalizeResolvedSvgResult)
                    .then(function (res) {
                        if (res.svgText || res.svgBase64) {
                            return res;
                        }
                        if (self.effectiveSvgHash) {
                            return fetchPlotAssetSvgText(self.effectiveSvgHash).then(normalizeResolvedSvgResult);
                        }
                        if (resolvedSrc.indexOf("data:image/svg+xml") === 0) {
                            return { svgText: "", svgBase64: resolvedSrc };
                        }
                        if (regIsSvg) {
                            return readRegisteredBlobAsBase64(resolvedSrc).then(function (b64) {
                                return { svgText: "", svgBase64: b64 || "" };
                            });
                        }
                        return res;
                    })
                    .catch(function () {
                        return { svgText: "", svgBase64: "" };
                    });
            } else if (this.effectiveSvgHash) {
                svgPromise = fetchPlotAssetSvgText(this.effectiveSvgHash)
                    .then(normalizeResolvedSvgResult)
                    .then(function (res) {
                        if (res.svgText || res.svgBase64) {
                            return res;
                        }
                        if (resolvedSrc.indexOf("data:image/svg+xml") === 0) {
                            return { svgText: "", svgBase64: resolvedSrc };
                        }
                        if (regIsSvg) {
                            return readRegisteredBlobAsBase64(resolvedSrc).then(function (b64) {
                                return { svgText: "", svgBase64: b64 || "" };
                            });
                        }
                        return res;
                    })
                    .catch(function () {
                        return { svgText: "", svgBase64: "" };
                    });
            } else if (resolvedSrc.indexOf("data:image/svg+xml") === 0) {
                svgPromise = Promise.resolve({ svgText: "", svgBase64: resolvedSrc });
            } else if (regIsSvg) {
                svgPromise = readRegisteredBlobAsBase64(resolvedSrc)
                    .then(function (b64) {
                        return { svgText: "", svgBase64: b64 || "" };
                    })
                    .catch(function () {
                        return { svgText: "", svgBase64: "" };
                    });
            } else {
                svgPromise = Promise.resolve({ svgText: "", svgBase64: "" });
            }

            var pngPromise;
            if (this.pngBase64) {
                pngPromise = Promise.resolve(stripBase64Prefix(this.pngBase64));
            } else if (resolvedSrc.indexOf("data:image/png;base64,") === 0) {
                pngPromise = Promise.resolve(stripBase64Prefix(resolvedSrc));
            } else if (resolvedSrc.indexOf("blob:") === 0 && regEntry && !regIsSvg) {
                pngPromise = readRegisteredBlobAsBase64(resolvedSrc).catch(function () {
                    return "";
                });
            } else {
                pngPromise = Promise.resolve("");
            }
            pngPromise = pngPromise
                .then(function (b64) {
                    if (b64) {
                        return b64;
                    }
                    return rasterizeImgElementToBase64(self.getActiveImageElement(), "image/png");
                })
                .then(function (b64) {
                    if (b64) {
                        return b64;
                    }
                    if (resolvedSrc.indexOf("blob:") === 0) {
                        return fetchBlobUrlToBase64(resolvedSrc);
                    }
                    return "";
                })
                .catch(function () {
                    return "";
                });

            var routePath = this.$route && typeof this.$route.path === "string" ? this.$route.path : "";
            Promise.all([svgPromise, pngPromise])
                .then(function (results) {
                    var svgRes = results[0] || { svgText: "", svgBase64: "" };
                    var pngB64 = results[1] || "";
                    return pinFigure({
                        signature: sig,
                        stage: self.inferredStage,
                        title: self.title || self.filename || self.$t("components.PlotViewer.defaults.pin_title"),
                        subtitle: "",
                        slug: self.filename || self.title || "pandora_plot",
                        svgText: svgRes.svgText,
                        svgBase64: svgRes.svgBase64,
                        pngBase64: pngB64,
                        caption: self.caption || "",
                        meta: {
                            route: routePath,
                            cached: Boolean(self.cached),
                        },
                    });
                })
                .then(function (pinnedItem) {
                    self.pinBusy = false;
                    self.packVersion += 1;
                    self.$emit("pinned", pinnedItem);
                    if (self.$message) {
                        self.$message.success(self.$t("components.PlotViewer.messages.pinned_success", { count: getFigureCount() }));
                    }
                })
                .catch(function (err) {
                    self.pinBusy = false;
                    if (self.$message) {
                        self.$message.error((err && err.message) || self.$t("components.PlotViewer.messages.pin_error"));
                    }
                });
        },
        handleRecoveryAction: function (action) {
            if (action && action.id === "retry") {
                this.$emit("generate");
            }
            this.$emit("recovery-action", action);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-plot-viewer {
    width: 100%;
    position: relative;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background-color: #ffffff;
    overflow: hidden;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
    box-sizing: border-box;
}

.plot-viewer-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    min-height: 40px;
    background-color: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    box-sizing: border-box;
}

.plot-viewer-title {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1 1 auto;

    .plot-title-text {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        letter-spacing: -0.005em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
}

.plot-viewer-actions {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    margin-left: auto;
    flex: 0 1 auto;
    max-width: 100%;
    min-width: 0;

    .pv-cache-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 24px;
        padding: 0 8px;
        border-radius: 999px;
        background-color: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #047857;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
        cursor: help;

        i {
            font-size: 12px;
        }
    }

    .pv-rerender-btn {
        color: #334155;
        border-color: #cbd5e1;

        &:hover,
        &:focus {
            color: #047857;
            border-color: #6ee7b7;
            background-color: #ecfdf5;
        }
    }

    .pv-pin-btn {
        color: #4338ca;
        border-color: #c7d2fe;
        background-color: #ffffff;

        &:hover,
        &:focus {
            color: #3730a3;
            border-color: #818cf8;
            background-color: #eef2ff;
        }

        &.is-pinned {
            color: #ffffff;
            border-color: #4338ca;
            background-color: #4f46e5;

            &:hover,
            &:focus {
                color: #ffffff;
                border-color: #3730a3;
                background-color: #4338ca;
            }
        }
    }

    .el-button {
        margin-left: 0 !important;
        padding: 4px 9px;
        height: 26px;
        line-height: 16px;
        font-size: 12px;
        font-weight: 500;
        border-radius: 6px;
    }
}

.plot-viewer-stage {
    position: relative;
    width: 100%;
    min-height: 220px;
    background-color: #ffffff;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;

    &.is-initial-loading {
        min-height: 360px;
        padding: 0;
        align-items: stretch;
    }

    &.has-image {
        min-height: 140px;
        padding: 12px;
    }
}

.is-compact .plot-viewer-stage {
    min-height: 170px;

    &.is-initial-loading {
        min-height: 240px;
    }
}

.plot-viewer-skeleton {
    width: 100%;
    flex: 1 1 auto;

    /deep/ .ps-chart-frame {
        border: none;
        border-radius: 0;
    }
}

.plot-viewer-error-wrap {
    width: 100%;
    max-width: 660px;
    padding: 20px 16px;
    box-sizing: border-box;
}

.is-compact .plot-viewer-error-wrap {
    padding: 12px 10px;
}

.plot-image-frame {
    width: 100%;
    text-align: center;
    cursor: zoom-in;
    outline: none;
    transition: opacity 180ms ease, filter 180ms ease;

    &.is-refreshing {
        opacity: 0.48;
        filter: saturate(0.88);
        pointer-events: none;
    }

    &:focus-visible {
        box-shadow: 0 0 0 2px #2563eb;
        border-radius: 6px;
    }
}

.plot-image-buffer {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
}

.plot-inline-img {
    display: block;
    max-width: 100%;
    height: auto;
    object-fit: contain;
    vertical-align: middle;
    border-radius: 4px;
    transition: opacity 0.18s ease;
}

.plot-incoming-img {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 100%;
    margin: auto;
    background-color: #ffffff;
    opacity: 0;
    pointer-events: none;
    transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);

    &.is-ready {
        opacity: 1;
    }
}

.plot-viewer-loading {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 15;
    background: rgba(248, 250, 252, 0.34);
    -webkit-backdrop-filter: blur(1.5px);
    backdrop-filter: blur(1.5px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;

    &.is-refreshing {
        background: rgba(248, 250, 252, 0.28);
        -webkit-backdrop-filter: blur(1.5px);
        backdrop-filter: blur(1.5px);
    }

    .loading-card {
        background: rgba(255, 255, 255, 0.9);
        -webkit-backdrop-filter: blur(6px);
        backdrop-filter: blur(6px);
        border: 1px solid rgba(203, 213, 225, 0.85);
        border-radius: 12px;
        padding: 14px 20px;
        text-align: center;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.09);
        max-width: 280px;
        min-width: 196px;
        width: auto;
    }

    .loading-spinner {
        font-size: 22px;
        color: #2563eb;
        margin-bottom: 6px;
        display: block;
    }

    .loading-title {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        margin-bottom: 3px;
    }

    .loading-elapsed {
        font-size: 12px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
        margin-bottom: 9px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .plot-image-frame,
    .plot-inline-img,
    .plot-incoming-img {
        transition-duration: 0.01ms !important;
    }
}

.plot-viewer-empty {
    padding: 40px 24px;
    text-align: center;
    max-width: 420px;
    margin: 0 auto;

    .empty-icon-tile {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        background-color: #f1f5f9;
        border: 1px solid #e2e8f0;
        color: #475569;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
    }

    .empty-icon {
        font-size: 22px;
        color: inherit;
        line-height: 1;
        display: block;
    }

    &.is-error .empty-icon-tile {
        background-color: #fef2f2;
        border-color: #fecaca;
        color: #dc2626;
    }

    .empty-title {
        font-size: 14px;
        font-weight: 600;
        color: #0f172a;
        letter-spacing: -0.01em;
        margin-bottom: 6px;
    }

    .empty-desc {
        font-size: 12.5px;
        color: #64748b;
        line-height: 1.55;
        margin-bottom: 12px;
    }

    .empty-hint {
        font-size: 11.5px;
        color: #94a3b8;
        line-height: 1.45;
        margin-bottom: 14px;
    }

    .empty-action-btn {
        padding: 8px 18px;
        font-weight: 500;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
    }
}

.plot-viewer-caption {
    padding: 7px 12px;
    background-color: #f8fafc;
    border-top: 1px solid #e2e8f0;
    font-size: 12px;
    color: #64748b;
    text-align: center;
    line-height: 1.45;
}

@media (max-width: 480px) {
    .plot-viewer-toolbar {
        padding: 7px 10px;
        gap: 6px;
    }
    .plot-viewer-actions {
        gap: 4px;

        .pv-cache-pill {
            height: 23px;
            padding: 0 6px;
            font-size: 11px;
        }
        .el-button {
            padding: 4px 7px;
            height: 25px;
            font-size: 11.5px;
        }
        .action-btn-label {
            font-size: 11px;
        }
    }
    .plot-viewer-stage.has-image {
        padding: 8px;
    }
    .plot-viewer-empty {
        padding: 28px 16px;
    }
    .plot-viewer-caption {
        padding: 6px 10px;
        font-size: 11.5px;
    }
}
</style>

<style rel="stylesheet/scss" lang="scss">
.pandora-plot-lightbox {
    display: flex;
    flex-direction: column;
    background: #0f172a !important;

    .el-dialog__header {
        padding: 8px 14px !important;
        background: #1e293b;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
        flex: 0 0 auto;
    }

    .el-dialog__body {
        flex: 1 1 auto;
        padding: 0 !important;
        max-height: none !important;
        overflow: hidden !important;
        display: flex;
        flex-direction: column;
        min-height: 0;
    }

    .lightbox-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .lightbox-title-group {
        display: flex;
        align-items: baseline;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .lightbox-title {
        color: #f8fafc;
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .lightbox-dims {
        color: #94a3b8;
        font-size: 11.5px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .lightbox-controls {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;

        .el-button {
            margin-left: 0;
        }
    }

    .lightbox-stage {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        background: #ffffff;
        margin: 10px;
        border-radius: 10px;
        touch-action: none;
        user-select: none;
        cursor: zoom-in;

        &.is-zoomed {
            cursor: grab;
        }

        &.is-dragging {
            cursor: grabbing;
        }
    }

    .lightbox-img {
        max-width: 96%;
        max-height: 96%;
        object-fit: contain;
        transform-origin: center center;
        will-change: transform;
        pointer-events: none;
    }

    .lightbox-footer {
        flex: 0 0 auto;
        padding: 4px 14px 8px;
        text-align: center;
    }

    .lightbox-caption {
        font-size: 11.5px;
        color: #94a3b8;
    }
}
</style>
