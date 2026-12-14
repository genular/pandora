<template>
    <div
        class="pandora-skeleton"
        :class="['is-' + resolvedVariant, { 'is-compact': compact }]"
        :style="rootStyle"
        role="status"
        aria-busy="true"
        :aria-label="resolvedAriaLabel"
    >
        <!-- Chart Variant: Framed Plot Canvas with Axes + Bars/Curve Silhouette -->
        <div v-if="resolvedVariant === 'chart'" class="ps-chart-frame" aria-hidden="true">
            <div class="ps-chart-header">
                <div class="ps-shimmer-line ps-w-32 ps-h-12 pandora-shimmer"></div>
                <div class="ps-legend-pills">
                    <span class="ps-legend-pill pandora-shimmer"></span>
                    <span class="ps-legend-pill ps-short pandora-shimmer"></span>
                </div>
            </div>
            <div class="ps-chart-body">
                <div class="ps-y-axis">
                    <span v-for="t in 5" :key="'yt-' + t" class="ps-tick-label pandora-shimmer"></span>
                </div>
                <div class="ps-plot-area">
                    <div class="ps-grid-lines">
                        <span v-for="g in 4" :key="'gl-' + g" class="ps-grid-line"></span>
                    </div>
                    <div class="ps-bars-row">
                        <span
                            v-for="(barPct, idx) in chartBarHeights"
                            :key="'bar-' + idx"
                            class="ps-bar pandora-shimmer"
                            :style="{ height: barPct + '%' }"
                        ></span>
                    </div>
                    <div class="ps-curve-band pandora-shimmer"></div>
                </div>
            </div>
            <div class="ps-x-axis">
                <span v-for="x in 6" :key="'xt-' + x" class="ps-x-tick pandora-shimmer"></span>
            </div>
        </div>

        <!-- Scatter Variant: Framed Embedding Stage with Axis Rules + Scattered Dots + Legend -->
        <div v-else-if="resolvedVariant === 'scatter'" class="ps-scatter-frame" aria-hidden="true">
            <div class="ps-chart-header">
                <div class="ps-shimmer-line ps-w-28 ps-h-12 pandora-shimmer"></div>
                <div class="ps-legend-pills">
                    <span class="ps-legend-pill pandora-shimmer"></span>
                    <span class="ps-legend-pill ps-short pandora-shimmer"></span>
                    <span class="ps-legend-pill ps-short pandora-shimmer"></span>
                </div>
            </div>
            <div class="ps-scatter-body">
                <div class="ps-y-axis">
                    <span v-for="t in 4" :key="'syt-' + t" class="ps-tick-label pandora-shimmer"></span>
                </div>
                <div class="ps-scatter-plot">
                    <div class="ps-grid-lines">
                        <span v-for="g in 3" :key="'sgl-' + g" class="ps-grid-line"></span>
                    </div>
                    <span
                        v-for="(dot, dIdx) in scatterDots"
                        :key="'dot-' + dIdx"
                        class="ps-scatter-dot pandora-shimmer"
                        :style="{
                            left: dot.x + '%',
                            top: dot.y + '%',
                            width: dot.r + 'px',
                            height: dot.r + 'px'
                        }"
                    ></span>
                </div>
            </div>
            <div class="ps-x-axis">
                <span v-for="x in 5" :key="'sxt-' + x" class="ps-x-tick pandora-shimmer"></span>
            </div>
        </div>

        <!-- Table Variant: Header Bar + Staggered Shimmer Rows -->
        <div v-else-if="resolvedVariant === 'table'" class="ps-table-frame" aria-hidden="true">
            <div class="ps-table-header">
                <div
                    v-for="c in safeColumns"
                    :key="'th-' + c"
                    class="ps-table-cell"
                    :style="{ flex: c === 1 ? '1.35' : '1' }"
                >
                    <span
                        class="ps-shimmer-line ps-h-11 pandora-shimmer"
                        :style="{ width: headerWidth(c) }"
                    ></span>
                </div>
            </div>
            <div class="ps-table-rows">
                <div v-for="r in safeRows" :key="'tr-' + r" class="ps-table-row">
                    <div
                        v-for="c in safeColumns"
                        :key="'td-' + r + '-' + c"
                        class="ps-table-cell"
                        :style="{ flex: c === 1 ? '1.35' : '1' }"
                    >
                        <span
                            class="ps-shimmer-line ps-h-12 pandora-shimmer"
                            :style="{ width: cellWidth(r, c) }"
                        ></span>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI Variant: 4-Card Responsive Metric Grid -->
        <div v-else-if="resolvedVariant === 'kpi'" class="ps-kpi-grid" aria-hidden="true">
            <div v-for="k in 4" :key="'kpi-' + k" class="ps-kpi-card">
                <div class="ps-kpi-icon pandora-shimmer"></div>
                <div class="ps-kpi-meta">
                    <span class="ps-shimmer-line ps-h-10 ps-w-45 pandora-shimmer"></span>
                    <span class="ps-shimmer-line ps-h-20 ps-w-60 pandora-shimmer"></span>
                    <span class="ps-shimmer-line ps-h-10 ps-w-75 pandora-shimmer"></span>
                </div>
            </div>
        </div>

        <!-- Panel Variant: Title Bar + Structured Content Blocks -->
        <div v-else class="ps-panel-frame" aria-hidden="true">
            <div class="ps-panel-header">
                <span class="ps-shimmer-line ps-h-14 ps-w-35 pandora-shimmer"></span>
                <div class="ps-legend-pills">
                    <span class="ps-legend-pill pandora-shimmer"></span>
                    <span class="ps-legend-pill ps-short pandora-shimmer"></span>
                </div>
            </div>
            <div class="ps-panel-body">
                <div class="ps-panel-block">
                    <span class="ps-shimmer-line ps-h-12 ps-w-85 pandora-shimmer"></span>
                    <span class="ps-shimmer-line ps-h-12 ps-w-65 pandora-shimmer"></span>
                </div>
                <div class="ps-panel-block ps-panel-grid-block">
                    <div v-for="b in panelBlockCount" :key="'pb-' + b" class="ps-panel-tile">
                        <span class="ps-shimmer-line ps-h-10 ps-w-45 pandora-shimmer"></span>
                        <span class="ps-shimmer-line ps-h-16 ps-w-70 pandora-shimmer"></span>
                        <span class="ps-shimmer-line ps-h-10 ps-w-85 pandora-shimmer"></span>
                    </div>
                </div>
                <div class="ps-panel-block">
                    <span class="ps-shimmer-line ps-h-12 ps-w-90 pandora-shimmer"></span>
                    <span class="ps-shimmer-line ps-h-12 ps-w-50 pandora-shimmer"></span>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
var VALID_VARIANTS = ["chart", "scatter", "table", "kpi", "panel"];
var CHART_BARS = [38, 62, 50, 82, 68, 92, 58, 74, 46, 84, 60, 42];
var SCATTER_DOTS = [
    { x: 16, y: 66, r: 10 },
    { x: 22, y: 58, r: 12 },
    { x: 25, y: 72, r: 9 },
    { x: 19, y: 62, r: 14 },
    { x: 29, y: 64, r: 11 },
    { x: 32, y: 76, r: 9 },
    { x: 46, y: 42, r: 11 },
    { x: 52, y: 34, r: 13 },
    { x: 56, y: 48, r: 10 },
    { x: 49, y: 51, r: 9 },
    { x: 60, y: 38, r: 12 },
    { x: 72, y: 24, r: 11 },
    { x: 78, y: 30, r: 14 },
    { x: 75, y: 18, r: 9 },
    { x: 83, y: 26, r: 10 },
    { x: 69, y: 34, r: 12 },
    { x: 85, y: 36, r: 9 },
    { x: 38, y: 46, r: 8 }
];
var CELL_WIDTHS = [68, 54, 78, 46, 62, 74, 50, 84, 58, 66];

export default {
    name: "PandoraSkeleton",
    props: {
        variant: {
            type: String,
            default: "chart"
        },
        rows: {
            type: Number,
            default: 5
        },
        columns: {
            type: Number,
            default: 4
        },
        minHeight: {
            type: String,
            default: ""
        },
        compact: {
            type: Boolean,
            default: false
        },
        ariaLabel: {
            type: String,
            default: ""
        }
    },
    computed: {
        resolvedVariant: function () {
            var v = typeof this.variant === "string" ? this.variant.trim().toLowerCase() : "chart";
            return VALID_VARIANTS.indexOf(v) !== -1 ? v : "chart";
        },
        safeRows: function () {
            var n = parseInt(this.rows, 10);
            if (!isFinite(n) || n < 1) {
                return 5;
            }
            return Math.min(20, n);
        },
        safeColumns: function () {
            var n = parseInt(this.columns, 10);
            if (!isFinite(n) || n < 1) {
                return 4;
            }
            return Math.min(10, n);
        },
        panelBlockCount: function () {
            return this.compact ? 2 : 3;
        },
        chartBarHeights: function () {
            return this.compact ? CHART_BARS.slice(0, 9) : CHART_BARS;
        },
        scatterDots: function () {
            return SCATTER_DOTS;
        },
        resolvedAriaLabel: function () {
            if (this.ariaLabel && String(this.ariaLabel).trim()) {
                return String(this.ariaLabel).trim();
            }
            return this.$t("globals.common.loading");
        },
        rootStyle: function () {
            if (this.minHeight && String(this.minHeight).trim()) {
                return { minHeight: String(this.minHeight).trim() };
            }
            return {};
        }
    },
    methods: {
        headerWidth: function (colIndex) {
            var idx = (colIndex * 3) % CELL_WIDTHS.length;
            return Math.min(72, Math.max(40, CELL_WIDTHS[idx] - 10)) + "%";
        },
        cellWidth: function (rowIndex, colIndex) {
            var idx = (rowIndex * 5 + colIndex * 3) % CELL_WIDTHS.length;
            return CELL_WIDTHS[idx] + "%";
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-skeleton {
    width: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
}

.ps-shimmer-line {
    display: block;
    border-radius: 6px;
}

.ps-h-10 {
    height: 10px;
}

.ps-h-11 {
    height: 11px;
}

.ps-h-12 {
    height: 12px;
}

.ps-h-14 {
    height: 14px;
}

.ps-h-16 {
    height: 16px;
}

.ps-h-20 {
    height: 20px;
}

.ps-w-28 {
    width: 28%;
}

.ps-w-32 {
    width: 32%;
}

.ps-w-35 {
    width: 35%;
}

.ps-w-45 {
    width: 45%;
}

.ps-w-50 {
    width: 50%;
}

.ps-w-60 {
    width: 60%;
}

.ps-w-65 {
    width: 65%;
}

.ps-w-70 {
    width: 70%;
}

.ps-w-75 {
    width: 75%;
}

.ps-w-85 {
    width: 85%;
}

.ps-w-90 {
    width: 90%;
}

/* Shared chart/scatter framing */
.ps-chart-frame,
.ps-scatter-frame {
    flex: 1 1 auto;
    width: 100%;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px 18px 14px;
    box-sizing: border-box;
}

.is-chart .ps-chart-frame {
    min-height: 360px;
}

.is-chart.is-compact .ps-chart-frame {
    min-height: 240px;
    padding: 12px 14px;
}

.is-scatter .ps-scatter-frame {
    min-height: 380px;
}

.is-scatter.is-compact .ps-scatter-frame {
    min-height: 240px;
    padding: 12px 14px;
}

.ps-chart-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
}

.ps-legend-pills {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.ps-legend-pill {
    display: inline-block;
    width: 54px;
    height: 16px;
    border-radius: 999px;

    &.ps-short {
        width: 38px;
    }
}

.ps-chart-body,
.ps-scatter-body {
    flex: 1 1 auto;
    display: flex;
    align-items: stretch;
    gap: 10px;
    min-height: 140px;
}

.ps-y-axis {
    width: 30px;
    flex: 0 0 30px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 4px 0 8px;
}

.ps-tick-label {
    display: block;
    width: 24px;
    height: 8px;
    border-radius: 4px;
    margin-left: auto;
}

.ps-plot-area,
.ps-scatter-plot {
    flex: 1 1 auto;
    position: relative;
    border-left: 1.5px solid #e2e8f0;
    border-bottom: 1.5px solid #e2e8f0;
    padding: 10px 14px 0;
    box-sizing: border-box;
    overflow: hidden;
}

.ps-grid-lines {
    position: absolute;
    top: 10px;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    pointer-events: none;
}

.ps-grid-line {
    display: block;
    width: 100%;
    height: 1px;
    background: #f1f5f9;
}

.ps-bars-row {
    position: relative;
    z-index: 1;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    padding-top: 12px;
    box-sizing: border-box;
}

.ps-bar {
    flex: 1 1 0;
    max-width: 36px;
    border-radius: 5px 5px 0 0;
    opacity: 0.9;
}

.ps-curve-band {
    position: absolute;
    left: 6%;
    right: 6%;
    top: 30%;
    height: 22px;
    border-radius: 999px;
    opacity: 0.45;
    transform: rotate(-4deg);
    pointer-events: none;
}

.ps-scatter-dot {
    position: absolute;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    opacity: 0.92;
}

.ps-x-axis {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 10px 0 42px;
    gap: 8px;
}

.ps-x-tick {
    display: block;
    width: 32px;
    height: 8px;
    border-radius: 4px;
}

/* Table variant */
.ps-table-frame {
    width: 100%;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    box-sizing: border-box;
}

.ps-table-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 14px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
}

.ps-table-rows {
    display: flex;
    flex-direction: column;
}

.ps-table-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-bottom: 1px solid #f1f5f9;

    &:last-child {
        border-bottom: none;
    }
}

.is-compact .ps-table-row {
    padding: 9px 12px;
}

.ps-table-cell {
    min-width: 0;
    display: flex;
    align-items: center;
}

/* KPI variant */
.ps-kpi-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
    margin-bottom: 12px;
    box-sizing: border-box;
}

.ps-kpi-card {
    min-height: 78px;
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 13px 15px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    box-sizing: border-box;
}

.ps-kpi-icon {
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    border-radius: 10px;
}

.ps-kpi-meta {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 7px;
}

/* Panel variant */
.ps-panel-frame {
    width: 100%;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    box-sizing: border-box;
}

.ps-panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
}

.ps-panel-body {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.ps-panel-block {
    display: flex;
    flex-direction: column;
    gap: 9px;
}

.ps-panel-grid-block {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
}

.ps-panel-tile {
    padding: 12px 14px;
    border: 1px solid #f1f5f9;
    border-radius: 8px;
    background: #fafcff;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

@media (max-width: 767px) {
    .ps-kpi-card {
        min-height: 66px;
        padding: 10px 11px;
        gap: 10px;
        border-radius: 10px;
    }

    .ps-kpi-icon {
        width: 36px;
        height: 36px;
        flex-basis: 36px;
        border-radius: 9px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .pandora-skeleton .pandora-shimmer {
        animation: none !important;
        background: #f1f5f9 !important;
    }
}
</style>
