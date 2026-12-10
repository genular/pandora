<template>
    <div :class="className" :style="{ height: height, width: width }"></div>
</template>
<script>
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import {
    TooltipComponent,
    LegendComponent,
    GridComponent,
    AxisPointerComponent,
    TitleComponent,
    ToolboxComponent,
    DataZoomComponent
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { debounce } from "@/utils/helpers";

// Register components and the renderer
echarts.use([
    BarChart,
    TooltipComponent,
    LegendComponent,
    GridComponent,
    AxisPointerComponent,
    TitleComponent,
    ToolboxComponent,
    DataZoomComponent,
    CanvasRenderer
]);

// Crisp colorblind-safe Okabe-Ito / Set2-inspired palette
var COLORBLIND_SAFE_PALETTE = [
    "#2563eb",
    "#0d9488",
    "#d97706",
    "#7c3aed",
    "#e11d48",
    "#0284c7",
    "#16a34a",
    "#ea580c"
];

function escapeHtml(str) {
    return String(str === null || typeof str === "undefined" ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatScore(val) {
    var num = Number(val);
    if (!isFinite(num)) {
        return "0";
    }
    var rounded = Math.round(num * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export default {
    name: "CategoryStack",
    props: {
        className: {
            type: String,
            default: "echarts-category-stack"
        },
        width: {
            type: String,
            default: "100%"
        },
        height: {
            type: String,
            default: "300px"
        },
        categoryStackData: {
            type: Object,
            required: true
        },
        theme: {
            type: String,
            default: ""
        },
        exportFilename: {
            type: String,
            default: "variable_importance"
        }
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
            if (typeof this.__resizeHandler.clear === "function") {
                this.__resizeHandler.clear();
            }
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
        // Direct reference watch (caller provides a frozen immutable payload — avoids deep watcher overhead)
        categoryStackData() {
            this.updateChart();
        },
        theme() {
            this.initChart();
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
        "$i18n.locale": function () {
            this.updateChart();
        }
    },
    methods: {
        initChart() {
            if (this.chart !== null) {
                this.chart.dispose();
            }
            if (!this.$el) {
                return;
            }
            this.chart = this.theme ? echarts.init(this.$el, this.theme) : echarts.init(this.$el);
            this.updateChart();
        },
        updateChart() {
            if (!this.chart || !this.categoryStackData) {
                return;
            }
            var rawYAxis = this.categoryStackData.yAxis || { type: "category", data: [] };
            var yLabels = Array.isArray(rawYAxis.data) ? rawYAxis.data : [];
            var rawSeries = Array.isArray(this.categoryStackData.series) ? this.categoryStackData.series : [];
            var breakdownByFeature = this.categoryStackData.breakdownByFeature || null;
            var groupBy = this.categoryStackData.groupBy || "class";
            var enableZoom = yLabels.length > 25;

            var isStacked = rawSeries.some(function(sItem) {
                return Boolean(sItem && sItem.stack);
            });

            // Compute row max/totals to suppress narrow (< 3% of row max) and zero bar labels
            var rowTotals = new Array(yLabels.length);
            var maxTotal = 0;
            var maxSingleVal = 0;
            for (var r = 0; r < yLabels.length; r++) {
                var rowSum = 0;
                for (var s = 0; s < rawSeries.length; s++) {
                    var sData = rawSeries[s] && Array.isArray(rawSeries[s].data) ? rawSeries[s].data : [];
                    var v = Number(sData[r]);
                    if (isFinite(v) && v > 0) {
                        rowSum += v;
                        if (v > maxSingleVal) {
                            maxSingleVal = v;
                        }
                    }
                }
                rowTotals[r] = rowSum;
                if (rowSum > maxTotal) {
                    maxTotal = rowSum;
                }
            }
            var refMax = isStacked ? maxTotal : maxSingleVal;

            var normalizedSeries = rawSeries.map(function(seriesItem) {
                return Object.assign({}, seriesItem, {
                    type: seriesItem.type || "bar",
                    barMaxWidth: isStacked ? 24 : 16,
                    barGap: "16%",
                    emphasis: { focus: "series" },
                    label: {
                        show: isStacked || rawSeries.length <= 2,
                        position: isStacked ? "inside" : "right",
                        fontSize: 10,
                        color: isStacked ? "#ffffff" : "#334155",
                        formatter: function(params) {
                            var val = Number(params.value);
                            if (!isFinite(val) || val <= 0 || val < 3) {
                                return "";
                            }
                            if (refMax > 0 && (val / refMax) * 100 < 5) {
                                return "";
                            }
                            return formatScore(val);
                        }
                    }
                });
            });

            var yAxisOption = Object.assign({}, rawYAxis, {
                type: "category",
                inverse: true,
                data: yLabels,
                axisLine: { lineStyle: { color: "#cbd5e1" }},
                axisTick: { show: false },
                axisLabel: Object.assign(
                    {
                        color: "#1f2937",
                        fontSize: 12,
                        width: 150,
                        overflow: "truncate",
                        ellipsis: "…"
                    },
                    rawYAxis.axisLabel || {}
                )
            });

            var self = this;
            var aggLabel = isStacked
                ? (groupBy === "model"
                    ? this.$t("components.Charts.categoryStack.tooltip.sum_models")
                    : this.$t("components.Charts.categoryStack.tooltip.sum_classes"))
                : (groupBy === "model"
                    ? this.$t("components.Charts.categoryStack.tooltip.mean_models")
                    : this.$t("components.Charts.categoryStack.tooltip.mean_classes"));
            var breakdownTitle = this.$t("components.Charts.categoryStack.tooltip.breakdown_title");
            var option = {
                color: COLORBLIND_SAFE_PALETTE,
                animationDuration: 260,
                tooltip: {
                    trigger: "axis",
                    confine: true,
                    backgroundColor: "rgba(255, 255, 255, 0.96)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#1f2937", fontSize: 12 },
                    axisPointer: { type: "shadow" },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) {
                            return "";
                        }
                        var featureName = params[0].axisValue || params[0].name || "";
                        var lines = ['<div style="font-weight:600;margin-bottom:4px;max-width:300px;word-break:break-word;">' + escapeHtml(featureName) + "</div>"];
                        var sum = 0;
                        for (var i = 0; i < params.length; i++) {
                            var p = params[i];
                            var val = Number(p.value);
                            var safeVal = isFinite(val) ? val : 0;
                            sum += safeVal;
                            var marker = '<span style="display:inline-block;margin-right:6px;border-radius:50%;width:9px;height:9px;background-color:' + escapeHtml(p.color) + ';"></span>';
                            lines.push(
                                '<div style="display:flex;justify-content:space-between;gap:14px;">' +
                                    "<span>" + marker + escapeHtml(p.seriesName) + "</span>" +
                                    '<strong style="font-variant-numeric:tabular-nums;">' + formatScore(safeVal) + "%</strong>" +
                                "</div>"
                            );
                        }
                        if (params.length > 1) {
                            var aggVal = isStacked ? sum : sum / params.length;
                            lines.push(
                                '<div style="border-top:1px solid #e5e7eb;margin-top:4px;padding-top:3px;display:flex;justify-content:space-between;gap:14px;color:#475569;">' +
                                    "<span>" + escapeHtml(aggLabel) + "</span>" +
                                    '<strong style="font-variant-numeric:tabular-nums;">' + formatScore(aggVal) + "%</strong>" +
                                "</div>"
                            );
                        }
                        if (breakdownByFeature && Array.isArray(breakdownByFeature[featureName]) && breakdownByFeature[featureName].length > 1) {
                            var details = breakdownByFeature[featureName];
                            lines.push('<div style="border-top:1px solid #e5e7eb;margin-top:5px;padding-top:4px;font-size:11px;color:#64748b;">' + escapeHtml(breakdownTitle) + "</div>");
                            var limit = Math.min(details.length, 10);
                            for (var d = 0; d < limit; d++) {
                                var entry = details[d];
                                lines.push(
                                    '<div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#475569;">' +
                                        "<span>" + escapeHtml(entry.label) + "</span>" +
                                        '<span style="font-variant-numeric:tabular-nums;">' + formatScore(entry.score) + "%</span>" +
                                    "</div>"
                                );
                            }
                            if (details.length > limit) {
                                var extraCount = details.length - limit;
                                lines.push('<div style="font-size:10.5px;color:#94a3b8;">' + escapeHtml(self.$tc("components.Charts.categoryStack.tooltip.more_entries", extraCount, { count: extraCount })) + "</div>");
                            }
                        }
                        return lines.join("");
                    }
                },
                toolbox: {
                    show: true,
                    right: 8,
                    top: 0,
                    feature: {
                        saveAsImage: {
                            title: this.$t("components.Charts.categoryStack.save_png_title"),
                            name: this.exportFilename || "variable_importance",
                            pixelRatio: 2,
                            backgroundColor: "#ffffff"
                        }
                    }
                },
                legend: {
                    type: "scroll",
                    top: 4,
                    left: 8,
                    right: 44,
                    textStyle: { color: "#374151", fontSize: 12 }
                },
                grid: {
                    top: 38,
                    left: 12,
                    right: enableZoom ? 36 : 20,
                    bottom: 44,
                    containLabel: true
                },
                xAxis: {
                    type: "value",
                    name: this.$t("components.Charts.categoryStack.x_axis_name"),
                    nameLocation: "middle",
                    nameGap: 28,
                    min: 0,
                    max: !isStacked && maxSingleVal <= 100.01 ? 105 : undefined,
                    nameTextStyle: {
                        color: "#374151",
                        fontSize: 12,
                        fontWeight: 500
                    },
                    axisLine: { show: true, lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#eef2f7" }},
                    axisLabel: {
                        color: "#374151",
                        fontSize: 11.5
                    }
                },
                yAxis: yAxisOption,
                dataZoom: enableZoom
                    ? [
                        {
                            type: "slider",
                            yAxisIndex: 0,
                            right: 6,
                            width: 14,
                            startValue: 0,
                            endValue: 24,
                            filterMode: "filter",
                            brushSelect: false
                        },
                        {
                            type: "inside",
                            yAxisIndex: 0,
                            zoomOnMouseWheel: false,
                            moveOnMouseWheel: true
                        }
                    ]
                    : [],
                series: normalizedSeries
            };

            this.chart.setOption(option, true);
        }
    }
};
</script>
<style scoped>
.echarts-category-stack {
    display: block;
    /* Ensures the div container takes up space as per width and height */
}
</style>
