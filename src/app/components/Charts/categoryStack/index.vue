<template>
    <div :class="className" :style="{ height: height, width: width }"></div>
</template>
<script>
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import {
    TooltipComponent,
    LegendComponent,
    GridComponent,
    AxisPointerComponent,
    TitleComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import 'echarts/theme/macarons';
import { debounce } from "@/utils/helpers";

// Register components and the renderer
echarts.use([
    BarChart,
    TooltipComponent,
    LegendComponent,
    GridComponent,
    AxisPointerComponent,
    TitleComponent,
    CanvasRenderer
]);

export default {
    name: "CategoryStack",
    props: {
        className: {
            type: String,
            default: "echarts-category-stack",
        },
        width: {
            type: String,
            default: "100%",
        },
        height: {
            type: String,
            default: "300px",
        },
        categoryStackData: {
            type: Object,
            required: true,
        },
        theme: {
            type: String,
            default: 'macarons',
        },
    },
    created() {
        this.chart = null;
        this.__resizeHandler = null;
        this.__resizeObserver = null;
    },
    mounted() {
        this.initChart();
        this.__resizeHandler = debounce(() => {
            if (this.chart) {
                this.chart.resize();
            }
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
    watch: {
        categoryStackData: {
            handler() {
                this.updateChart();
            },
            deep: true,
        },
        theme: {
            handler() {
                this.initChart();
            }
        },
        width() {
            this.$nextTick(() => {
                if (this.chart) {
                    this.chart.resize();
                }
            });
        },
        height() {
            this.$nextTick(() => {
                if (this.chart) {
                    this.chart.resize();
                }
            });
        },
    },
    methods: {
        initChart() {
            if (this.chart != null) {
                this.chart.dispose(); // Dispose the existing chart instance before creating a new one
            }
            if (!this.$el) {
                return;
            }
            this.chart = echarts.init(this.$el, this.theme);
            this.updateChart();
        },
        updateChart() {
            if (!this.chart || !this.categoryStackData) {
                return;
            }
            const yAxis = this.categoryStackData.yAxis || { type: 'category', data: [] };
            const series = Array.isArray(this.categoryStackData.series) ? this.categoryStackData.series : [];
            const option = {
                tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
                legend: { type: 'scroll' },
                grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
                xAxis: {
                    type: 'value', // Example category data
                    axisLabel: {
                        color: 'black', // Set y-axis label color to black
                    }
                },
                yAxis: yAxis,
                series: series,
            };
            this.chart.setOption(option, true); // The second parameter `true` ensures not to merge with previous options
        }
    },
};

</script>
<style scoped>
.echarts-category-stack {
    display: block;
    /* Ensures the div container takes up space as per width and height */
}

</style>
