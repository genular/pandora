<template>
  <div :class="className" :style="{ height: height, width: width }"></div>
</template>

<script>
// Import core and necessary chart type
import * as echarts from 'echarts/core';
import { GaugeChart } from 'echarts/charts';
import {
  TooltipComponent,
  TitleComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// Import the theme
import 'echarts/theme/macarons';

import { debounce } from "@/utils/helpers";

// Register components and the renderer
echarts.use([GaugeChart, TooltipComponent, TitleComponent, CanvasRenderer]);

export default {
    name: "gaugeChart",
    props: {
        className: {
            type: String,
            default: "chart",
        },
        width: {
            type: String,
            default: "100%",
        },
        height: {
            type: String,
            default: "300px",
        },
        dataValue: {
            type: Number,
            default: 100,
        },
    },
    watch: {
        dataValue: function (newVal) {
            this.updateChartValue(newVal);
        },
        width() {
            this.$nextTick(() => {
                this.handleResize();
            });
        },
        height() {
            this.$nextTick(() => {
                this.handleResize();
            });
        },
    },
    created() {
        this.chart = null;
        this.__resizeHandler = null;
        this.__resizeObserver = null;
        this.__usingWindowResize = false;
        this._isCompactGauge = null;
        this._lastClamped = null;
        this._lastLabel = null;
        this._lastOverloaded = null;
    },
    mounted() {
        this.__resizeHandler = debounce(() => {
            this.handleResize();
        }, 120);
        if (typeof ResizeObserver !== "undefined" && this.$el) {
            this.__resizeObserver = new ResizeObserver(this.__resizeHandler);
            this.__resizeObserver.observe(this.$el);
        } else {
            this.__usingWindowResize = true;
            window.addEventListener("resize", this.__resizeHandler);
        }
        this.$nextTick(() => {
            this.initChart();
        });
    },
    beforeDestroy() {
        if (this.__resizeHandler) {
            if (this.__usingWindowResize) {
                window.removeEventListener("resize", this.__resizeHandler);
                this.__usingWindowResize = false;
            }
            if (typeof this.__resizeHandler.clear === "function") {
                this.__resizeHandler.clear();
            }
            this.__resizeHandler = null;
        }
        if (this.__resizeObserver) {
            this.__resizeObserver.disconnect();
            this.__resizeObserver = null;
        }
        if (this.chart) {
            this.chart.dispose();
            this.chart = null;
        }
    },
    methods: {
        prefersReducedMotion() {
            return (
                typeof window !== "undefined" &&
                typeof window.matchMedia === "function" &&
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
            );
        },
        isContainerVisible() {
            return Boolean(this.$el && this.$el.clientWidth > 0 && this.$el.clientHeight > 0);
        },
        isCompactContainer() {
            let containerHeight = 300;
            if (this.$el && this.$el.clientHeight > 0) {
                containerHeight = this.$el.clientHeight;
            } else {
                const parsed = parseInt(this.height, 10);
                if (!isNaN(parsed) && parsed > 0) {
                    containerHeight = parsed;
                }
            }
            return containerHeight <= 180;
        },
        normalizeValue(rawVal) {
            if (rawVal === false || rawVal === null || typeof rawVal === "undefined") {
                return { clamped: 0, label: "--", isOverloaded: false };
            }
            const numVal = Number(rawVal);
            if (!isFinite(numVal)) {
                return { clamped: 0, label: "0%", isOverloaded: false };
            }
            const safeVal = numVal < 0 ? 0 : numVal;
            const clamped = Math.max(0, Math.min(100, safeVal));
            const rounded = Math.round(safeVal * 10) / 10;
            const label = (rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1)) + "%";
            return {
                clamped: clamped,
                label: label,
                isOverloaded: safeVal > 100,
            };
        },
        handleResize() {
            if (!this.isContainerVisible()) {
                return;
            }
            if (!this.chart) {
                this.initChart();
                return;
            }
            this.chart.resize();
            const compact = this.isCompactContainer();
            if (this._isCompactGauge !== compact) {
                this.setStaticChartOptions(compact);
            }
        },
        setStaticChartOptions(compact) {
            if (!this.chart) {
                return;
            }
            this._isCompactGauge = compact;
            const reducedMotion = this.prefersReducedMotion();
            const lineWidth = compact ? 7 : 10;
            const parsed = this.normalizeValue(this.dataValue);
            this._lastClamped = parsed.clamped;
            this._lastLabel = parsed.label;
            this._lastOverloaded = parsed.isOverloaded;

            const chartOptions = {
                animation: !reducedMotion,
                animationDuration: reducedMotion ? 0 : 300,
                animationDurationUpdate: reducedMotion ? 0 : 400,
                tooltip: {
                    show: false,
                },
                series: [
                    {
                        type: "gauge",
                        min: 0,
                        max: 100,
                        animation: !reducedMotion,
                        animationDuration: reducedMotion ? 0 : 300,
                        animationDurationUpdate: reducedMotion ? 0 : 400,
                        axisLine: {
                            lineStyle: {
                                width: lineWidth,
                                color: [
                                    [0.35, "#10b981"],
                                    [0.65, "#38bdf8"],
                                    [0.85, "#f59e0b"],
                                    [1, "#f43f5e"],
                                ],
                            },
                        },
                        pointer: {
                            itemStyle: {
                                color: "inherit",
                            },
                        },
                        axisTick: {
                            distance: -lineWidth,
                            length: compact ? 3 : 5,
                            lineStyle: {
                                color: "rgba(255,255,255,0.65)",
                                width: 1,
                            },
                        },
                        splitLine: {
                            distance: -lineWidth,
                            length: compact ? 6 : 5,
                            lineStyle: {
                                color: "rgba(255,255,255,0.85)",
                                width: compact ? 1.5 : 8,
                            },
                        },
                        axisLabel: {
                            color: "#cbd5e1",
                            distance: compact ? 11 : 30,
                            fontSize: compact ? 8.5 : 13,
                        },
                        detail: {
                            valueAnimation: false,
                            formatter: function () {
                                return parsed.label;
                            },
                            color: parsed.isOverloaded ? "#ff4d4f" : "#f8fafc",
                            fontWeight: 600,
                            fontSize: compact ? 11.5 : 14,
                            offsetCenter: [0, compact ? "78%" : "68%"],
                        },
                        data: [
                            {
                                value: parsed.clamped,
                            },
                        ],
                    },
                ],
            };

            this.chart.setOption(chartOptions, true);
        },
        updateChartValue(newVal) {
            if (!this.isContainerVisible()) {
                return;
            }
            if (!this.chart) {
                this.initChart();
                return;
            }
            const parsed = this.normalizeValue(newVal);
            if (
                this._lastClamped === parsed.clamped &&
                this._lastLabel === parsed.label &&
                this._lastOverloaded === parsed.isOverloaded
            ) {
                return;
            }
            this._lastClamped = parsed.clamped;
            this._lastLabel = parsed.label;
            this._lastOverloaded = parsed.isOverloaded;

            this.chart.setOption(
                {
                    series: [
                        {
                            detail: {
                                color: parsed.isOverloaded ? "#ff4d4f" : "#f8fafc",
                                formatter: function () {
                                    return parsed.label;
                                },
                            },
                            data: [
                                {
                                    value: parsed.clamped,
                                },
                            ],
                        },
                    ],
                },
                false
            );
        },
        initChart() {
            if (!this.$el || this.chart || !this.isContainerVisible()) {
                return;
            }
            // Initialize static gauge options once
            this.chart = echarts.init(this.$el, "macarons");
            this.setStaticChartOptions(this.isCompactContainer());
        },
    },
};
</script>
