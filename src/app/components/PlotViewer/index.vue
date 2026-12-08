<template>
    <div class="pandora-plot-viewer" :class="{ 'is-compact': compact, 'is-loading': loading }">
        <!-- Top action bar (kept outside the image so plot axes are never obstructed) -->
        <div v-if="hasImage || title || $slots.actions" class="plot-viewer-toolbar">
            <div class="plot-viewer-title">
                <span v-if="title" class="plot-title-text" :title="title">{{ title }}</span>
                <slot name="title-extra"></slot>
            </div>
            <div v-if="hasImage" class="plot-viewer-actions">
                <span v-if="cached && hasImage && !loading" class="pv-cache-pill" :title="cachedTitle">
                    <i class="el-icon-time" aria-hidden="true"></i>
                    <span>Cached</span>
                </span>
                <el-button
                    v-if="cached && hasImage && !loading"
                    size="mini"
                    plain
                    class="pv-rerender-btn"
                    icon="el-icon-refresh"
                    title="Re-render fresh plot from server"
                    @click="$emit('rerender')"
                >
                    <span class="action-btn-label">Re-render</span>
                </el-button>
                <slot name="actions"></slot>
                <el-button
                    size="mini"
                    plain
                    icon="el-icon-zoom-in"
                    title="Inspect fullscreen (pan & zoom)"
                    @click="openLightbox"
                >
                    <span class="action-btn-label">Zoom</span>
                </el-button>
                <el-button
                    v-if="canDownloadPng"
                    size="mini"
                    plain
                    icon="el-icon-picture-outline"
                    title="Download PNG image"
                    @click="handleDownloadPng"
                >
                    <span class="action-btn-label">PNG</span>
                </el-button>
                <el-button
                    v-if="canDownloadSvg"
                    size="mini"
                    type="success"
                    plain
                    icon="el-icon-download"
                    title="Download vector SVG"
                    @click="handleDownloadSvg"
                >
                    <span class="action-btn-label">SVG</span>
                </el-button>
            </div>
        </div>

        <!-- Inline canvas / empty / error surface -->
        <div class="plot-viewer-stage" :class="{ 'has-image': hasImage }">
            <!-- Non-blocking scoped loading overlay with elapsed timer + Cancel button -->
            <div v-if="loading" class="plot-viewer-loading" role="status" aria-live="polite">
                <div class="loading-card">
                    <i class="el-icon-loading loading-spinner"></i>
                    <div class="loading-title">{{ loadingText }}</div>
                    <div class="loading-elapsed">Elapsed: {{ formattedElapsed }}</div>
                    <el-button
                        v-if="cancelable"
                        size="mini"
                        type="danger"
                        plain
                        round
                        icon="el-icon-close"
                        @click="$emit('cancel')"
                    >
                        Cancel
                    </el-button>
                </div>
            </div>

            <!-- Error state -->
            <div v-if="!loading && errorMessage && !hasImage" class="plot-viewer-empty is-error">
                <div class="empty-icon-tile">
                    <i class="el-icon-warning-outline empty-icon"></i>
                </div>
                <div class="empty-title">Could not render plot</div>
                <div class="empty-desc">{{ errorMessage }}</div>
                <el-button
                    v-if="showEmptyAction"
                    size="small"
                    type="primary"
                    round
                    icon="el-icon-refresh"
                    class="empty-action-btn"
                    @click="$emit('generate')"
                >
                    Retry
                </el-button>
            </div>

            <!-- Rendered image -->
            <div
                v-else-if="hasImage"
                class="plot-image-frame"
                role="button"
                tabindex="0"
                :aria-label="'Open ' + (title || alt) + ' in fullscreen viewer'"
                @click="openLightbox"
                @keyup.enter="openLightbox"
            >
                <img
                    :src="resolvedSrc"
                    :alt="alt || title || 'Rendered plot'"
                    :style="inlineImageStyle"
                    class="plot-inline-img"
                    decoding="async"
                    @load="onImageLoad"
                />
            </div>

            <!-- Clean informative empty state -->
            <div v-else-if="!loading" class="plot-viewer-empty">
                <div class="empty-icon-tile">
                    <i :class="emptyIcon" class="empty-icon"></i>
                </div>
                <div class="empty-title">{{ emptyTitle }}</div>
                <div v-if="emptyDescription" class="empty-desc">{{ emptyDescription }}</div>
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
                    {{ emptyActionText }}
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
                    <span class="lightbox-title">{{ title || alt || "Plot Inspector" }}</span>
                    <span v-if="naturalDims" class="lightbox-dims">{{ naturalDims }}</span>
                </div>
                <div class="lightbox-controls">
                    <el-button-group class="zoom-btn-group">
                        <el-button size="mini" icon="el-icon-zoom-out" title="Zoom out (-)" @click="stepZoom(-0.25)"></el-button>
                        <el-button size="mini" title="Reset to fit (0)" @click="resetTransform">{{ Math.round(zoom * 100) }}%</el-button>
                        <el-button size="mini" icon="el-icon-zoom-in" title="Zoom in (+)" @click="stepZoom(0.25)"></el-button>
                    </el-button-group>
                    <el-button size="mini" plain title="Fit to viewport (0)" @click="resetTransform">Fit</el-button>
                    <el-button size="mini" plain title="2x zoom" @click="setZoom(2)">200%</el-button>
                    <el-button v-if="canDownloadPng" size="mini" plain icon="el-icon-picture-outline" @click="handleDownloadPng">PNG</el-button>
                    <el-button v-if="canDownloadSvg" size="mini" type="success" icon="el-icon-download" @click="handleDownloadSvg">SVG</el-button>
                    <el-button size="mini" type="info" icon="el-icon-close" title="Close (Esc)" @click="lightboxVisible = false">Close</el-button>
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
                    :src="resolvedSrc"
                    :alt="alt || title || 'Plot fullscreen view'"
                    class="lightbox-img"
                    :style="lightboxImageStyle"
                    draggable="false"
                />
            </div>

            <div class="lightbox-footer">
                <span class="lightbox-caption">{{ caption || "Scroll or pinch to zoom · Drag to pan · Double-click to toggle 2.5x · Esc to close" }}</span>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import { downloadBase64Png, downloadBase64Svg, downloadUrlAsFile, stripBase64Prefix } from "@/utils/plotMedia";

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
            default: "Rendered plot",
        },
        loading: {
            type: Boolean,
            default: false,
        },
        loadingText: {
            type: String,
            default: "Rendering visualization...",
        },
        cancelable: {
            type: Boolean,
            default: true,
        },
        emptyTitle: {
            type: String,
            default: "No plot generated yet",
        },
        emptyDescription: {
            type: String,
            default: "Configure your options in the settings panel and click Plot image to render.",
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
            default: "Plot image",
        },
        errorMessage: {
            type: String,
            default: "",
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
            return Boolean(this.resolvedSrc);
        },
        canDownloadSvg() {
            return this.showSvgDownload && (Boolean(this.svgBase64) || this.hasSvgListener || Boolean(this.$listeners["download-svg"]));
        },
        canDownloadPng() {
            return this.showPngDownload && (Boolean(this.pngBase64) || Boolean(this.src) || Boolean(this.$listeners["download-png"]));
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
        naturalDims() {
            if (this.naturalWidth > 0 && this.naturalHeight > 0) {
                return this.naturalWidth + " × " + this.naturalHeight + " px";
            }
            return "";
        },
        formattedElapsed() {
            var mins = Math.floor(this.elapsedSec / 60);
            var secs = this.elapsedSec % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        cachedTitle() {
            if (this.cachedAt && isFinite(this.cachedAt) && this.cachedAt > 0) {
                try {
                    return "Served from local cache (saved " + new Date(this.cachedAt).toLocaleString() + ")";
                } catch (e) {
                    return "Served from local cache";
                }
            }
            return "Served from local cache";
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
        resolvedSrc() {
            this.naturalWidth = 0;
            this.naturalHeight = 0;
        },
    },
    created() {
        this._elapsedTimer = null;
        this._dragStartX = 0;
        this._dragStartY = 0;
        this._dragOriginTx = 0;
        this._dragOriginTy = 0;
        this._pinchDist = 0;
        this._pinchZoom = 1;
        this._boundMouseMove = this.onMouseMove.bind(this);
        this._boundMouseUp = this.onMouseUp.bind(this);
        this._boundKeyDown = this.onKeyDown.bind(this);
    },
    beforeDestroy() {
        this.stopElapsedTimer();
        this.detachWindowListeners();
    },
    methods: {
        stopElapsedTimer() {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        onImageLoad(event) {
            var img = event && event.target;
            if (img) {
                this.naturalWidth = img.naturalWidth || 0;
                this.naturalHeight = img.naturalHeight || 0;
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
        handleDownloadSvg() {
            if (this.$listeners["download-svg"]) {
                this.$emit("download-svg");
                return;
            }
            if (this.svgBase64) {
                var ok = downloadBase64Svg(this.svgBase64, this.filename);
                if (!ok && this.$message) {
                    this.$message.error("Unable to export SVG file.");
                }
            }
        },
        handleDownloadPng() {
            if (this.$listeners["download-png"]) {
                this.$emit("download-png");
                return;
            }
            var outName = /\.png$/i.test(this.filename) ? this.filename : this.filename + ".png";
            if (this.pngBase64) {
                downloadBase64Png(this.pngBase64, outName);
            } else if (this.src) {
                downloadUrlAsFile(this.src, outName);
            }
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
    flex: 0 0 auto;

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

    &.has-image {
        min-height: 140px;
        padding: 12px;
    }
}

.is-compact .plot-viewer-stage {
    min-height: 170px;
}

.plot-image-frame {
    width: 100%;
    text-align: center;
    cursor: zoom-in;
    outline: none;

    &:focus-visible {
        box-shadow: 0 0 0 2px #2563eb;
        border-radius: 6px;
    }
}

.plot-inline-img {
    display: inline-block;
    max-width: 100%;
    height: auto;
    object-fit: contain;
    vertical-align: middle;
    border-radius: 4px;
    transition: opacity 0.18s ease;
}

.plot-viewer-loading {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 15;
    background: rgba(248, 250, 252, 0.88);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;

    .loading-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 18px 24px;
        text-align: center;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
        max-width: 300px;
        width: 100%;
    }

    .loading-spinner {
        font-size: 24px;
        color: #2563eb;
        margin-bottom: 8px;
        display: block;
    }

    .loading-title {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        margin-bottom: 4px;
    }

    .loading-elapsed {
        font-size: 12px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
        margin-bottom: 10px;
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
