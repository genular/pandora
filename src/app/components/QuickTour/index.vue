<template>
    <div
        v-if="visible && currentStep"
        class="pandora-tour-root"
        role="dialog"
        aria-modal="true"
        :aria-label="currentStep.title || $t('components.QuickTour.dialog_aria')"
    >
        <!-- Dimmed backdrop when no target rect (welcome / centered card) -->
        <div
            v-if="!spotlightRect"
            class="pandora-tour-backdrop"
            @click="closeTour"
        ></div>

        <!-- Crisp spotlight cutout ring using box-shadow overlay when target exists -->
        <div
            v-else
            class="pandora-tour-spotlight"
            :style="spotlightStyle"
        ></div>

        <!-- Click shield outside spotlight & popover so clicking backdrop closes safely -->
        <div
            v-if="spotlightRect"
            class="pandora-tour-click-shield"
            @click="closeTour"
        ></div>

        <!-- Popover card: smart viewport-clamped on desktop, pinned bottom-sheet on mobile -->
        <div
            ref="popoverCard"
            class="pandora-tour-card"
            :class="{ 'is-mobile-sheet': isMobileSheet, 'is-centered': !isMobileSheet && !spotlightRect }"
            :style="cardStyle"
            @click.stop
        >
            <!-- Top progress bar -->
            <div class="tour-progress-track">
                <div class="tour-progress-fill" :style="{ width: progressPercent + '%' }"></div>
            </div>

            <div class="tour-card-header">
                <div class="tour-step-meta">
                    <span class="tour-step-badge">{{ $t("components.QuickTour.step_counter", { current: activeIndex + 1, total: steps.length }) }}</span>
                    <span v-if="currentStep.badge" class="tour-context-pill">{{ currentStep.badge }}</span>
                </div>
                <button
                    type="button"
                    class="tour-close-btn"
                    :title="$t('components.QuickTour.close_title')"
                    :aria-label="$t('components.QuickTour.close_aria')"
                    @click="closeTour"
                >
                    <i class="el-icon-close" aria-hidden="true"></i>
                </button>
            </div>

            <div class="tour-card-body">
                <div class="tour-title-row">
                    <span v-if="currentStep.icon" class="tour-title-icon">
                        <i :class="currentStep.icon" aria-hidden="true"></i>
                    </span>
                    <h3 class="tour-title">{{ currentStep.title }}</h3>
                </div>
                <p class="tour-desc">{{ currentStep.description }}</p>
                <div v-if="currentStep.tip" class="tour-tip">
                    <i class="el-icon-sunny" aria-hidden="true"></i>
                    <span>{{ currentStep.tip }}</span>
                </div>
                <div v-if="currentStep.actionLabel && currentStep.actionRoute" class="tour-quick-action">
                    <el-button
                        size="mini"
                        type="primary"
                        plain
                        round
                        @click="triggerStepAction"
                    >
                        {{ currentStep.actionLabel }} <i class="el-icon-right" aria-hidden="true"></i>
                    </el-button>
                </div>
            </div>

            <div class="tour-card-footer">
                <div class="tour-dots" role="tablist" :aria-label="$t('components.QuickTour.steps_aria')">
                    <button
                        v-for="(s, idx) in steps"
                        :key="'dot-' + idx"
                        type="button"
                        class="tour-dot"
                        :class="{ 'is-active': idx === activeIndex, 'is-done': idx < activeIndex }"
                        :aria-label="$t('components.QuickTour.go_to_step', { step: idx + 1 })"
                        :aria-selected="idx === activeIndex ? 'true' : 'false'"
                        @click="goToStep(idx)"
                    ></button>
                </div>

                <div class="tour-nav-btns">
                    <el-button
                        v-if="activeIndex === 0"
                        size="small"
                        type="text"
                        class="tour-skip-btn"
                        @click="closeTour"
                    >
                        {{ resolvedSkipLabel }}
                    </el-button>
                    <el-button
                        v-else
                        size="small"
                        plain
                        class="tour-prev-btn"
                        @click="prevStep"
                    >
                        {{ resolvedPrevLabel }}
                    </el-button>
                    <el-button
                        size="small"
                        type="primary"
                        class="tour-next-btn"
                        @click="nextStep"
                    >
                        {{ isLastStep ? resolvedDoneLabel : resolvedNextLabel }}
                    </el-button>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
export default {
    name: "QuickTour",
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
        steps: {
            type: Array,
            default: function () {
                return [];
            },
        },
        nextLabel: {
            type: String,
            default: "",
        },
        prevLabel: {
            type: String,
            default: "",
        },
        doneLabel: {
            type: String,
            default: "",
        },
        skipLabel: {
            type: String,
            default: "",
        },
    },
    data: function () {
        return {
            activeIndex: 0,
            spotlightRect: null,
            viewportW: typeof window !== "undefined" ? window.innerWidth : 1280,
            viewportH: typeof window !== "undefined" ? window.innerHeight : 800,
            cardHeight: 220,
        };
    },
    computed: {
        resolvedNextLabel: function () {
            return this.nextLabel || this.$t("globals.common.next");
        },
        resolvedPrevLabel: function () {
            return this.prevLabel || this.$t("globals.common.back");
        },
        resolvedDoneLabel: function () {
            return this.doneLabel || this.$t("globals.common.done");
        },
        resolvedSkipLabel: function () {
            return this.skipLabel || this.$t("globals.common.skip");
        },
        currentStep() {
            if (!Array.isArray(this.steps) || !this.steps.length) {
                return null;
            }
            var idx = Math.max(0, Math.min(this.activeIndex, this.steps.length - 1));
            return this.steps[idx];
        },
        isLastStep() {
            return this.steps.length > 0 && this.activeIndex >= this.steps.length - 1;
        },
        progressPercent() {
            if (!this.steps.length) {
                return 0;
            }
            return Math.round(((this.activeIndex + 1) / this.steps.length) * 100);
        },
        isMobileSheet() {
            return this.viewportW < 768;
        },
        spotlightStyle() {
            if (!this.spotlightRect) {
                return {};
            }
            var pad = this.isMobileSheet ? 3 : 6;
            var left = Math.max(4, this.spotlightRect.left - pad);
            var top = Math.max(4, this.spotlightRect.top - pad);
            var width = Math.min(this.viewportW - left - 4, this.spotlightRect.width + pad * 2);
            var height = Math.min(this.viewportH - top - 4, this.spotlightRect.height + pad * 2);
            return {
                left: left + "px",
                top: top + "px",
                width: Math.max(24, width) + "px",
                height: Math.max(24, height) + "px",
            };
        },
        cardStyle() {
            if (this.isMobileSheet || !this.spotlightRect) {
                return {};
            }
            var margin = 16;
            var cardW = Math.min(390, this.viewportW - margin * 2);
            var estH = Math.max(180, Math.min(360, this.cardHeight || 230));
            var r = this.spotlightRect;
            var pref = (this.currentStep && this.currentStep.placement) || "auto";

            var spaceBelow = this.viewportH - r.bottom - margin;
            var spaceAbove = r.top - margin;
            var spaceRight = this.viewportW - r.right - margin;
            var spaceLeft = r.left - margin;

            var top = margin;
            var left = margin;

            if (pref === "right" && spaceRight >= cardW + 14) {
                left = r.right + 16;
                top = r.top + Math.max(0, (r.height - estH) / 2);
            } else if (pref === "left" && spaceLeft >= cardW + 14) {
                left = r.left - cardW - 16;
                top = r.top + Math.max(0, (r.height - estH) / 2);
            } else if (pref === "top" && spaceAbove >= estH + 14) {
                top = r.top - estH - 16;
                left = r.left + (r.width - cardW) / 2;
            } else if (spaceBelow >= estH + 14) {
                top = r.bottom + 16;
                left = r.left + (r.width - cardW) / 2;
            } else if (spaceAbove >= estH + 14) {
                top = r.top - estH - 16;
                left = r.left + (r.width - cardW) / 2;
            } else if (spaceRight >= cardW + 14) {
                left = r.right + 16;
                top = r.top + 12;
            } else if (spaceLeft >= cardW + 14) {
                left = r.left - cardW - 16;
                top = r.top + 12;
            } else {
                // Element fills most of the viewport: dock cleanly at bottom-center with safe margin
                left = (this.viewportW - cardW) / 2;
                top = this.viewportH - estH - margin;
            }

            // Strictly clamp inside visible viewport so popover can NEVER render offscreen
            left = Math.max(margin, Math.min(this.viewportW - cardW - margin, left));
            top = Math.max(margin, Math.min(this.viewportH - estH - margin, top));

            return {
                width: cardW + "px",
                left: Math.round(left) + "px",
                top: Math.round(top) + "px",
            };
        },
    },
    watch: {
        visible(isOpen) {
            if (isOpen) {
                this.activeIndex = 0;
                this.attachListeners();
                this.$nextTick(this.syncTargetPosition);
            } else {
                this.detachListeners();
                this.spotlightRect = null;
            }
        },
        activeIndex() {
            if (this.visible) {
                this.$nextTick(this.syncTargetPosition);
            }
        },
    },
    created() {
        this._rafId = null;
        this._scrollTimer = null;
        this._onKeydown = this.handleKeydown.bind(this);
        this._onReflow = this.scheduleMeasure.bind(this);
    },
    mounted() {
        // Append to body so z-index / overflow clipping in parent containers can never crop it
        if (typeof document !== "undefined" && this.$el && this.$el.parentNode !== document.body) {
            document.body.appendChild(this.$el);
        }
        if (this.visible) {
            this.attachListeners();
            this.$nextTick(this.syncTargetPosition);
        }
    },
    beforeDestroy() {
        this.detachListeners();
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        if (this._scrollTimer !== null) {
            clearTimeout(this._scrollTimer);
            this._scrollTimer = null;
        }
        if (this.$el && this.$el.parentNode === document.body) {
            document.body.removeChild(this.$el);
        }
    },
    methods: {
        attachListeners() {
            if (typeof window === "undefined") {
                return;
            }
            window.addEventListener("keydown", this._onKeydown);
            window.addEventListener("resize", this._onReflow, { passive: true });
            window.addEventListener("scroll", this._onReflow, true);
        },
        detachListeners() {
            if (typeof window === "undefined") {
                return;
            }
            window.removeEventListener("keydown", this._onKeydown);
            window.removeEventListener("resize", this._onReflow);
            window.removeEventListener("scroll", this._onReflow, true);
        },
        handleKeydown(e) {
            if (!this.visible) {
                return;
            }
            if (e.key === "Escape") {
                e.preventDefault();
                this.closeTour();
            } else if (e.key === "ArrowRight" || e.key === "Enter") {
                e.preventDefault();
                this.nextStep();
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                this.prevStep();
            }
        },
        findVisibleTarget(selector) {
            if (!selector || typeof document === "undefined") {
                return null;
            }
            var parts = String(selector).split(",");
            for (var i = 0; i < parts.length; i++) {
                var sel = parts[i].trim();
                if (!sel) {
                    continue;
                }
                var el = null;
                try {
                    el = document.querySelector(sel);
                } catch (e) {
                    el = null;
                }
                if (!el) {
                    continue;
                }
                var st = window.getComputedStyle(el);
                if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) {
                    continue;
                }
                var rect = el.getBoundingClientRect();
                if (rect.width < 6 || rect.height < 6) {
                    continue;
                }
                // Skip off-canvas hidden sidebar drawers
                if (rect.right <= 2 || rect.left >= window.innerWidth - 2) {
                    continue;
                }
                return el;
            }
            return null;
        },
        syncTargetPosition() {
            if (!this.visible || !this.currentStep) {
                this.spotlightRect = null;
                return;
            }
            this.viewportW = window.innerWidth;
            this.viewportH = window.innerHeight;
            var el = this.findVisibleTarget(this.currentStep.selector);
            if (!el) {
                this.spotlightRect = null;
                this.measureCard();
                return;
            }
            // Scroll target cleanly into view when partially obscured
            var rect = el.getBoundingClientRect();
            var bottomSafe = this.isMobileSheet ? this.viewportH - 270 : this.viewportH - 80;
            if (rect.top < 54 || rect.bottom > bottomSafe) {
                try {
                    el.scrollIntoView({ behavior: "smooth", block: this.isMobileSheet ? "start" : "center" });
                } catch (e) {
                    el.scrollIntoView(true);
                }
            }
            this.updateSpotlight(el);
            if (this._scrollTimer !== null) {
                clearTimeout(this._scrollTimer);
            }
            var self = this;
            this._scrollTimer = setTimeout(function () {
                self._scrollTimer = null;
                if (self.visible && self.currentStep) {
                    var freshEl = self.findVisibleTarget(self.currentStep.selector);
                    self.updateSpotlight(freshEl);
                }
            }, 340);
        },
        updateSpotlight(el) {
            this.viewportW = window.innerWidth;
            this.viewportH = window.innerHeight;
            if (!el) {
                this.spotlightRect = null;
                this.measureCard();
                return;
            }
            var r = el.getBoundingClientRect();
            // Avoid spotlighting elements taller than 78% of screen height on mobile so card never hides context
            var clampedH = r.height;
            var top = r.top;
            if (top < 0) {
                clampedH = r.height + top;
                top = 4;
            }
            var maxVisibleBottom = this.isMobileSheet ? Math.max(140, this.viewportH - 250) : this.viewportH - 12;
            if (top + clampedH > maxVisibleBottom) {
                clampedH = Math.max(40, maxVisibleBottom - top);
            }
            this.spotlightRect = {
                left: r.left,
                top: top,
                right: r.right,
                bottom: top + clampedH,
                width: r.width,
                height: clampedH,
            };
            this.measureCard();
        },
        measureCard() {
            var self = this;
            this.$nextTick(function () {
                if (self.$refs.popoverCard) {
                    var h = self.$refs.popoverCard.offsetHeight;
                    if (h > 60) {
                        self.cardHeight = h;
                    }
                }
            });
        },
        scheduleMeasure() {
            if (!this.visible || this._rafId !== null) {
                return;
            }
            var self = this;
            this._rafId = requestAnimationFrame(function () {
                self._rafId = null;
                if (!self.visible || !self.currentStep) {
                    return;
                }
                var el = self.findVisibleTarget(self.currentStep.selector);
                self.updateSpotlight(el);
            });
        },
        goToStep(idx) {
            if (idx >= 0 && idx < this.steps.length) {
                this.activeIndex = idx;
            }
        },
        prevStep() {
            if (this.activeIndex > 0) {
                this.activeIndex -= 1;
            }
        },
        nextStep() {
            if (this.isLastStep) {
                this.closeTour();
            } else {
                this.activeIndex += 1;
            }
        },
        triggerStepAction() {
            var route = this.currentStep && this.currentStep.actionRoute;
            this.closeTour();
            if (route && this.$router && this.$route.path !== route) {
                this.$router.push(route);
            }
        },
        closeTour() {
            this.$emit("update:visible", false);
            this.$emit("close");
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-tour-root {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 3200;
    pointer-events: none;
}

.pandora-tour-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(15, 23, 42, 0.58);
    backdrop-filter: blur(2px);
    pointer-events: auto;
}

.pandora-tour-click-shield {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: transparent;
    pointer-events: auto;
    z-index: 3201;
}

.pandora-tour-spotlight {
    position: fixed;
    border-radius: 10px;
    box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.56), 0 0 0 3px #3b82f6, 0 8px 30px rgba(37, 99, 235, 0.25);
    transition: left 0.24s ease, top 0.24s ease, width 0.24s ease, height 0.24s ease;
    pointer-events: none;
    z-index: 3200;
}

.pandora-tour-card {
    position: fixed;
    z-index: 3205;
    pointer-events: auto;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 20px 45px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.1);
    overflow: hidden;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    transition: left 0.22s ease, top 0.22s ease;

    &.is-centered {
        width: 420px;
        max-width: calc(100vw - 32px);
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
    }

    &.is-mobile-sheet {
        left: 12px !important;
        right: 12px !important;
        top: auto !important;
        bottom: 14px !important;
        bottom: calc(14px + env(safe-area-inset-bottom)) !important;
        width: auto !important;
        max-width: none !important;
        max-height: 54vh;
        max-height: 54dvh;
        display: flex;
        flex-direction: column;
    }
}

.tour-progress-track {
    height: 3px;
    width: 100%;
    background: #e2e8f0;

    .tour-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #2563eb 0%, #3b82f6 100%);
        transition: width 0.25s ease;
    }
}

.tour-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px 4px 16px;
}

.tour-step-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
}

.tour-step-badge {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #2563eb;
    background: #eff6ff;
    padding: 2px 8px;
    border-radius: 999px;
}

.tour-context-pill {
    font-size: 11px;
    font-weight: 500;
    color: #475569;
    background: #f1f5f9;
    padding: 2px 8px;
    border-radius: 999px;
}

.tour-close-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #64748b;
    cursor: pointer;
    font-size: 15px;

    &:hover,
    &:focus {
        background: #f1f5f9;
        color: #0f172a;
        outline: none;
    }
}

.tour-card-body {
    padding: 6px 16px 12px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
}

.tour-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
}

.tour-title-icon {
    flex: 0 0 auto;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: #eff6ff;
    color: #2563eb;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
}

.tour-title {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.3;
}

.tour-desc {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.55;
    color: #475569;
}

.tour-tip {
    margin-top: 9px;
    padding: 7px 10px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    display: flex;
    align-items: flex-start;
    gap: 7px;
    font-size: 12px;
    line-height: 1.45;
    color: #334155;

    i {
        color: #d97706;
        margin-top: 2px;
        flex: 0 0 auto;
    }
}

.tour-quick-action {
    margin-top: 10px;
}

.tour-card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 16px 12px;
    background: #f8fafc;
    border-top: 1px solid #e2e8f0;
}

.tour-dots {
    display: flex;
    align-items: center;
    gap: 5px;
}

.tour-dot {
    width: 7px;
    height: 7px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: #cbd5e1;
    cursor: pointer;
    transition: width 0.2s ease, background-color 0.2s ease;

    &.is-done {
        background: #93c5fd;
    }

    &.is-active {
        width: 18px;
        background: #2563eb;
    }
}

.tour-nav-btns {
    display: flex;
    align-items: center;
    gap: 6px;

    .tour-skip-btn {
        color: #64748b;
        padding-left: 8px;
        padding-right: 8px;
    }

    .tour-next-btn {
        background-color: #0f172a;
        border-color: #0f172a;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #1e293b;
            border-color: #1e293b;
        }
    }
}

@media (prefers-reduced-motion: reduce) {
    .pandora-tour-spotlight,
    .pandora-tour-card,
    .tour-progress-fill,
    .tour-dot {
        transition: none !important;
    }
}
</style>
