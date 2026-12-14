<template>
    <div
        ref="scroller"
        class="pandora-virtual-list"
        :style="scrollerStyle"
    >
        <div class="pandora-virtual-list__spacer" :style="spacerStyle">
            <div class="pandora-virtual-list__content" :style="contentStyle">
                <div
                    v-for="row in visibleRows"
                    :key="row.key"
                    class="pandora-virtual-list__item"
                    :style="itemStyle"
                >
                    <slot :item="row.item" :index="row.index"></slot>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
function resolveCssSize(val, fallbackPx) {
    if (typeof val === "number" && isFinite(val) && val > 0) {
        return String(val) + "px";
    }
    if (typeof val === "string" && val.trim()) {
        var trimmed = val.trim();
        if (/^\d+(\.\d+)?$/.test(trimmed)) {
            return trimmed + "px";
        }
        return trimmed;
    }
    return String(fallbackPx) + "px";
}

function parseNumericFallbackHeight(val, fallbackPx) {
    if (typeof val === "number" && isFinite(val) && val > 0) {
        return val;
    }
    if (typeof val === "string") {
        var m = val.trim().match(/^(\d+(?:\.\d+)?)\s*px$/i);
        if (m) {
            var n = parseFloat(m[1]);
            if (isFinite(n) && n > 0) {
                return n;
            }
        }
        var rawNum = parseFloat(val);
        if (/^\d+(\.\d+)?$/.test(val.trim()) && isFinite(rawNum) && rawNum > 0) {
            return rawNum;
        }
    }
    return fallbackPx;
}

export default {
    name: "VirtualList",
    props: {
        items: {
            type: Array,
            default: function () {
                return [];
            },
        },
        itemHeight: {
            type: Number,
            default: 44,
        },
        overscan: {
            type: Number,
            default: 8,
        },
        maxHeight: {
            type: [Number, String],
            default: 420,
        },
        keyField: {
            type: String,
            default: "",
        },
    },
    data: function () {
        return {
            scrollTop: 0,
            viewportHeight: 0,
        };
    },
    computed: {
        resolvedItemHeight: function () {
            var h = Number(this.itemHeight);
            return isFinite(h) && h >= 1 ? h : 44;
        },
        resolvedOverscan: function () {
            var o = Math.floor(Number(this.overscan));
            return isFinite(o) && o >= 0 ? o : 8;
        },
        totalCount: function () {
            return Array.isArray(this.items) ? this.items.length : 0;
        },
        totalHeight: function () {
            return this.totalCount * this.resolvedItemHeight;
        },
        effectiveViewportHeight: function () {
            if (this.viewportHeight > 0) {
                return this.viewportHeight;
            }
            return parseNumericFallbackHeight(this.maxHeight, 420);
        },
        visibleRange: function () {
            var count = this.totalCount;
            if (count === 0) {
                return { start: 0, end: 0 };
            }
            var rowH = this.resolvedItemHeight;
            var ov = this.resolvedOverscan;
            var viewH = this.effectiveViewportHeight;
            var rawStart = Math.floor(this.scrollTop / rowH);
            var visibleCount = Math.max(1, Math.ceil(viewH / rowH));
            var start = Math.max(0, rawStart - ov);
            var end = Math.min(count, rawStart + visibleCount + ov);
            return {
                start: start,
                end: end,
            };
        },
        offsetY: function () {
            return this.visibleRange.start * this.resolvedItemHeight;
        },
        visibleRows: function () {
            var list = Array.isArray(this.items) ? this.items : [];
            var range = this.visibleRange;
            var field = typeof this.keyField === "string" ? this.keyField : "";
            var out = [];
            for (var i = range.start; i < range.end; i++) {
                var item = list[i];
                var key = "vl_" + i;
                if (field && item && typeof item === "object" && typeof item[field] !== "undefined" && item[field] !== null) {
                    key = String(item[field]);
                }
                out.push({
                    item: item,
                    index: i,
                    key: key,
                });
            }
            return out;
        },
        scrollerStyle: function () {
            return {
                maxHeight: resolveCssSize(this.maxHeight, 420),
            };
        },
        spacerStyle: function () {
            return {
                height: String(this.totalHeight) + "px",
            };
        },
        contentStyle: function () {
            return {
                transform: "translate3d(0, " + String(this.offsetY) + "px, 0)",
            };
        },
        itemStyle: function () {
            return {
                minHeight: String(this.resolvedItemHeight) + "px",
            };
        },
    },
    watch: {
        items: function () {
            var self = this;
            this.$nextTick(function () {
                self.clampScrollAndMeasure();
            });
        },
        maxHeight: function () {
            var self = this;
            this.$nextTick(function () {
                self.measureViewport();
            });
        },
    },
    created: function () {
        this._rafId = null;
        this._rafIsTimeout = false;
        this._resizeRafId = null;
        this._resizeObserver = null;
        this._boundOnScroll = null;
        this._boundOnResize = null;
    },
    mounted: function () {
        var self = this;
        var el = this.$refs.scroller;
        this.measureViewport();
        if (el) {
            this._boundOnScroll = function () {
                self.scheduleScrollSync();
            };
            el.addEventListener("scroll", this._boundOnScroll, { passive: true });
            if (typeof ResizeObserver === "function") {
                this._resizeObserver = new ResizeObserver(function () {
                    self.scheduleResizeMeasure();
                });
                this._resizeObserver.observe(el);
            }
        }
        if (typeof window !== "undefined") {
            this._boundOnResize = function () {
                self.scheduleResizeMeasure();
            };
            window.addEventListener("resize", this._boundOnResize, { passive: true });
        }
    },
    beforeDestroy: function () {
        var el = this.$refs.scroller;
        if (el && this._boundOnScroll) {
            el.removeEventListener("scroll", this._boundOnScroll);
        }
        this._boundOnScroll = null;
        if (typeof window !== "undefined" && this._boundOnResize) {
            window.removeEventListener("resize", this._boundOnResize);
        }
        this._boundOnResize = null;
        if (this._resizeObserver) {
            try {
                this._resizeObserver.disconnect();
            } catch (e) {
                // Ignore disconnect errors
            }
            this._resizeObserver = null;
        }
        this.cancelPendingFrames();
    },
    methods: {
        cancelPendingFrames: function () {
            if (this._rafId !== null) {
                if (this._rafIsTimeout) {
                    clearTimeout(this._rafId);
                } else if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(this._rafId);
                }
                this._rafId = null;
            }
            if (this._resizeRafId !== null) {
                if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(this._resizeRafId);
                } else {
                    clearTimeout(this._resizeRafId);
                }
                this._resizeRafId = null;
            }
        },
        scheduleScrollSync: function () {
            if (this._rafId !== null) {
                return;
            }
            var self = this;
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                this._rafIsTimeout = false;
                this._rafId = window.requestAnimationFrame(function () {
                    self._rafId = null;
                    self.syncScrollMetrics();
                });
            } else {
                this._rafIsTimeout = true;
                this._rafId = setTimeout(function () {
                    self._rafId = null;
                    self.syncScrollMetrics();
                }, 16);
            }
        },
        scheduleResizeMeasure: function () {
            if (this._resizeRafId !== null) {
                return;
            }
            var self = this;
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                this._resizeRafId = window.requestAnimationFrame(function () {
                    self._resizeRafId = null;
                    self.measureViewport();
                });
            } else {
                this._resizeRafId = setTimeout(function () {
                    self._resizeRafId = null;
                    self.measureViewport();
                }, 16);
            }
        },
        syncScrollMetrics: function () {
            var el = this.$refs.scroller;
            if (!el) {
                return;
            }
            var nextTop = el.scrollTop || 0;
            if (nextTop !== this.scrollTop) {
                this.scrollTop = nextTop;
            }
            var nextHeight = el.clientHeight || 0;
            if (nextHeight > 0 && nextHeight !== this.viewportHeight) {
                this.viewportHeight = nextHeight;
            }
        },
        measureViewport: function () {
            var el = this.$refs.scroller;
            if (!el) {
                return;
            }
            var nextHeight = el.clientHeight || 0;
            if (nextHeight > 0 && nextHeight !== this.viewportHeight) {
                this.viewportHeight = nextHeight;
            }
        },
        clampScrollAndMeasure: function () {
            var el = this.$refs.scroller;
            this.measureViewport();
            var maxScroll = Math.max(0, this.totalHeight - this.effectiveViewportHeight);
            if (this.scrollTop > maxScroll) {
                this.scrollTop = maxScroll;
                if (el) {
                    el.scrollTop = maxScroll;
                }
            }
        },
        scrollToTop: function () {
            this.scrollTop = 0;
            if (this.$refs.scroller) {
                this.$refs.scroller.scrollTop = 0;
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-virtual-list {
    position: relative;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    width: 100%;
    box-sizing: border-box;
}

.pandora-virtual-list__spacer {
    position: relative;
    width: 100%;
    box-sizing: border-box;
}

.pandora-virtual-list__content {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    will-change: transform;
}

.pandora-virtual-list__item {
    width: 100%;
    box-sizing: border-box;
}
</style>
