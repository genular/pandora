<template>
    <div class="dist-echarts-card" :style="{ width: width }">
        <div v-if="chartReady" class="dist-echarts-toolbar">
            <el-button
                size="mini"
                plain
                icon="el-icon-picture-outline"
                title="Download PNG image (2x)"
                @click="exportChartPng"
            >PNG</el-button>
            <el-button
                size="mini"
                type="success"
                plain
                icon="el-icon-download"
                title="Download vector SVG"
                @click="exportChartSvg"
            >SVG</el-button>
            <el-button
                size="mini"
                plain
                class="dist-echarts-pin-btn"
                :class="{ 'is-pinned': isPinned }"
                :loading="pinBusy"
                :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                :title="isPinned ? 'Remove figure from Publication Pack' : 'Pin figure to Publication Pack (.zip)'"
                @click="handleTogglePin"
            >{{ isPinned ? "Pinned" : "+ Pin" }}</el-button>
        </div>
        <div ref="chartEl" :class="className" :style="{ height: height, width: '100%' }"></div>
    </div>
</template>

<script>
import echarts from "@/utils/echartsCore";

import { debounce } from "@/utils/helpers";
import { downloadBase64Png, downloadTextBlob, stripBase64Prefix } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    subscribeFigurePack,
    togglePinFigure,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

const animationDuration = 6000;

export default {
    name: "barChart",
    props: {
        className: {
            type: String,
            default: "chart"
        },
        width: {
            type: String,
            default: "100%"
        },
        height: {
            type: String,
            default: "300px"
        },
        statisticalData: {
            type: Object,
            default: function() {
                return {};
            }
        }
    },
    data() {
        return {
            chart: null,
            chartReady: false,
            barGaps: ["30%", "-100%"],
            loopIndex: 0,
            figurePackTick: 0,
            pinBusy: false
        };
    },
    computed: {
        exportTitle() {
            return "Boolean Distribution Bar Chart";
        },
        exportFilename() {
            var parts = ["exploration"];
            var resampleId = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedFeatureSetId : null;
            if (resampleId !== null && typeof resampleId !== "undefined" && String(resampleId).trim() !== "") {
                parts.push("resampleID_" + String(resampleId).trim());
            }
            parts.push("boolean_distribution_bar");
            return parts.join("_");
        },
        pinSignature() {
            var types = this.statisticalData && Array.isArray(this.statisticalData.types) ? this.statisticalData.types.join(",") : "";
            var cats = this.statisticalData && Array.isArray(this.statisticalData.categories) ? this.statisticalData.categories.join(",") : "";
            return this.exportFilename + "|" + (this.className || "chart") + "|" + types + "|" + cats;
        },
        isPinned() {
            void this.figurePackTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    created() {
        this._lastChartOption = null;
        this._unsubFigurePack = null;
    },
    mounted() {
        var self = this;
        this._unsubFigurePack = subscribeFigurePack(function() {
            self.figurePackTick += 1;
        });
        initFigurePack().then(function() {
            self.figurePackTick += 1;
        });
        this.$nextTick(function() {
            self.initChart();
        });
        this.__resizeHanlder = debounce(function() {
            if (self.chart) {
                self.chart.resize();
            }
        }, 100);
        window.addEventListener("resize", this.__resizeHanlder);
    },
    beforeDestroy() {
        if (this._unsubFigurePack) {
            this._unsubFigurePack();
            this._unsubFigurePack = null;
        }
        if (this.__resizeHanlder) {
            window.removeEventListener("resize", this.__resizeHanlder);
            this.__resizeHanlder = null;
        }
        this._lastChartOption = null;
        this.chartReady = false;
        if (!this.chart) {
            return;
        }
        this.chart.dispose();
        this.chart = null;
    },
    methods: {
        getExportDimensions() {
            var el = this.$refs.chartEl;
            var w = el && el.clientWidth > 0 ? Math.round(el.clientWidth) : 640;
            var h = el && el.clientHeight > 0 ? Math.round(el.clientHeight) : 320;
            return {
                width: Math.max(320, w),
                height: Math.max(240, h)
            };
        },
        exportChartPng() {
            if (!this.chart) {
                return;
            }
            try {
                var dataUrl = this.chart.getDataURL({
                    type: "png",
                    pixelRatio: 2,
                    backgroundColor: "#ffffff"
                });
                var ok = downloadBase64Png(dataUrl, this.exportFilename);
                if (!ok && this.$message) {
                    this.$message.error("Unable to export PNG file.");
                }
            } catch (e) {
                if (this.$message) {
                    this.$message.error("Unable to export PNG file.");
                }
            }
        },
        exportChartSvg() {
            if (!this._lastChartOption) {
                return;
            }
            var dims = this.getExportDimensions();
            var svgText = renderEchartsOptionToSvg(echarts, this._lastChartOption, dims.width, dims.height);
            if (!svgText) {
                if (this.$message) {
                    this.$message.warning("Unable to export SVG right now.");
                }
                return;
            }
            downloadTextBlob(svgText, this.exportFilename + ".svg", "image/svg+xml;charset=utf-8");
        },
        handleTogglePin() {
            if (this.pinBusy || !this.chart || !this._lastChartOption) {
                return;
            }
            var self = this;
            var sig = this.pinSignature;
            var alreadyPinned = isFigurePinned(sig);
            var svgText = "";
            var pngBase64 = "";
            if (!alreadyPinned) {
                var dims = this.getExportDimensions();
                svgText = renderEchartsOptionToSvg(echarts, this._lastChartOption, dims.width, dims.height);
                try {
                    var dataUrl = this.chart.getDataURL({
                        type: "png",
                        pixelRatio: 2,
                        backgroundColor: "#ffffff"
                    });
                    if (typeof dataUrl === "string" && dataUrl.indexOf("data:image/png") === 0) {
                        pngBase64 = stripBase64Prefix(dataUrl);
                    }
                } catch (e) {
                    pngBase64 = "";
                }
                if (!svgText && !pngBase64) {
                    if (this.$message) {
                        this.$message.warning("No rendered chart available to pin.");
                    }
                    return;
                }
            }
            this.pinBusy = true;
            togglePinFigure({
                signature: sig,
                stage: "exploration",
                title: this.exportTitle,
                slug: this.exportFilename,
                svgText: svgText,
                pngBase64: pngBase64
            })
                .then(function(res) {
                    self.pinBusy = false;
                    self.figurePackTick += 1;
                    if (self.$message) {
                        if (res && res.pinned) {
                            self.$message.success("Pinned figure to Publication Pack.");
                        } else {
                            self.$message.info("Removed figure from Publication Pack.");
                        }
                    }
                })
                .catch(function(err) {
                    self.pinBusy = false;
                    if (self.$message) {
                        self.$message.warning((err && err.message) || "Could not update Publication Pack.");
                    }
                });
        },
        toggleBarChartData() {
            if (!this.chart) {
                return;
            }
            var barGap = this.barGaps[this.loopIndex];

            this.chart.setOption({
                series: [
                    {
                        barGap: barGap
                    }
                ]
            });
            if (this._lastChartOption && Array.isArray(this._lastChartOption.series) && this._lastChartOption.series[0]) {
                this._lastChartOption.series[0].barGap = barGap;
            }
            this.loopIndex = (this.loopIndex + 1) % this.barGaps.length;
        },
        initChart() {
            if (!this.$refs.chartEl) {
                return;
            }
            this.chart = echarts.init(this.$refs.chartEl, "macarons");
            const self = this;

            const chartOptions = {
                tooltip: {
                    trigger: "axis",
                    axisPointer: {
                        type: "shadow"
                    }
                },
                toolbox: {
                    show: true,
                    showTitle: false,
                    orient: "horizontal",
                    left: "right",
                    top: -10,
                    feature: {
                        myTool1: {
                            show: true,
                            title: "toggle data",
                            icon:
                                "path://M432.45,595.444c0,2.177-4.661,6.82-11.305,6.82c-6.475,0-11.306-4.567-11.306-6.82s4.852-6.812,11.306-6.812C427.841,588.632,432.452,593.191,432.45,595.444L432.45,595.444z M421.155,589.876c-3.009,0-5.448,2.495-5.448,5.572s2.439,5.572,5.448,5.572c3.01,0,5.449-2.495,5.449-5.572C426.604,592.371,424.165,589.876,421.155,589.876L421.155,589.876z M421.146,591.891c-1.916,0-3.47,1.589-3.47,3.549c0,1.959,1.554,3.548,3.47,3.548s3.469-1.589,3.469-3.548C424.614,593.479,423.062,591.891,421.146,591.891L421.146,591.891zM421.146,591.891",
                            onclick: function() {
                                self.toggleBarChartData();
                            }
                        },
                        saveAsImage: {
                            type: "svg",
                            title: "save as image",
                            name: "chart"
                        },
                        dataView: {
                            show: true,
                            title: "show data"
                        }
                    }
                },
                grid: {
                    top: 20,
                    left: "2%",
                    right: "2%",
                    bottom: "3%",
                    containLabel: true
                },
                xAxis: [
                    {
                        type: "category",
                        data: this.statisticalData.categories,
                        axisTick: {
                            alignWithLabel: true
                        }
                    }
                ],
                yAxis: [
                    {
                        type: "value",
                        axisTick: {
                            show: false
                        }
                    }
                ],
                series: [
                    // POPULATE THIS
                ]
            };

            var types = this.statisticalData && Array.isArray(this.statisticalData.types) ? this.statisticalData.types : [];
            var seriesMap = this.statisticalData && this.statisticalData.series ? this.statisticalData.series : {};
            for (var i = 0; i < types.length; i++) {
                var name = "Data: " + types[i];
                var entry = seriesMap[name] && seriesMap[name].data ? seriesMap[name].data : null;
                if (!entry) {
                    continue;
                }
                chartOptions.series.push({
                    name: name,
                    type: "bar",
                    barWidth: "25%",
                    z: 10,
                    // Female distribution in Training and Testing Datasets
                    data: [entry.training, entry.testing],
                    animationDuration: animationDuration
                });
            }

            this._lastChartOption = chartOptions;
            this.chart.setOption(chartOptions);
            this.chartReady = true;
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.dist-echarts-card {
    position: relative;
}

.dist-echarts-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    margin-bottom: 6px;

    .el-button + .el-button {
        margin-left: 0;
    }

    .dist-echarts-pin-btn {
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
        }
    }
}
</style>
