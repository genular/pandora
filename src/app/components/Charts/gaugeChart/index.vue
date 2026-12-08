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
        dataValue: function(newVal) { // watch it
            this.setChartOptions(newVal);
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
        this._isCompactGauge = null;
    },
    mounted() {
        this.$nextTick(() => {
            this.initChart();
        });
        this.__resizeHandler = debounce(() => {
            this.handleResize();
        }, 100);
        window.addEventListener("resize", this.__resizeHandler);
        if (typeof ResizeObserver !== "undefined" && this.$el) {
            this.__resizeObserver = new ResizeObserver(this.__resizeHandler);
            this.__resizeObserver.observe(this.$el);
        }
    },
    beforeDestroy() {
        if (this.__resizeHandler) {
            window.removeEventListener("resize", this.__resizeHandler);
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
        handleResize() {
            if (!this.chart) {
                return;
            }
            this.chart.resize();
            const compact = this.isCompactContainer();
            if (this._isCompactGauge !== compact) {
                this.setChartOptions();
            }
        },
        setChartOptions() {
            if (!this.chart) {
                return;
            }
            const compact = this.isCompactContainer();
            this._isCompactGauge = compact;

            const lineWidth = compact ? 7 : 10;
            const chartOptions = {
                series: [
                    // POPULATE THIS
                ],
            };

            if (this.dataValue !== false) {
                chartOptions.series.push({
                    animation: true,
                    animationDuration: 2500,
                    type: "gauge",
                    axisLine: {
                        lineStyle: {
                            width: lineWidth,
                            color: [
                                [0.15, "#472D2D"],
                                [0.3, "#678983"],
                                [0.5, "#251B37"],
                                [1, "#A62349"],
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
                            color: "#fff",
                            width: 1,
                        },
                    },
                    splitLine: {
                        distance: -lineWidth,
                        length: compact ? 6 : 5,
                        lineStyle: {
                            color: "#fff",
                            width: compact ? 2 : 10,
                        },
                    },
                    axisLabel: {
                        color: "inherit",
                        distance: compact ? 12 : 30,
                        fontSize: compact ? 9 : 14,
                    },
                    detail: {
                        valueAnimation: true,
                        formatter: "{value}",
                        color: "inherit",
                        fontSize: compact ? 12 : 14,
                    },
                    data: [
                        {
                            value: this.dataValue,
                        },
                    ],
                });
            }

            this.chart.setOption(chartOptions, true);
        },
        initChart() {
            if (!this.$el) {
                return;
            }
            // Initialize the chart
            this.chart = echarts.init(this.$el, 'macarons');
            this.setChartOptions();
        }
    },
};
</script>
