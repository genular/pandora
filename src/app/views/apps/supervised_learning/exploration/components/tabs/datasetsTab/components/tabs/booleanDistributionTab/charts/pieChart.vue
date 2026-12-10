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

export default {
    name: "pieChart",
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
            figurePackTick: 0,
            pinBusy: false
        };
    },
    computed: {
        exportTitle() {
            return "Boolean Distribution Summary Pie Chart";
        },
        exportFilename() {
            var parts = ["exploration"];
            var resampleId = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedFeatureSetId : null;
            if (resampleId !== null && typeof resampleId !== "undefined" && String(resampleId).trim() !== "") {
                parts.push("resampleID_" + String(resampleId).trim());
            }
            parts.push("boolean_distribution_pie");
            return parts.join("_");
        },
        pinSignature() {
            var types = this.statisticalData && Array.isArray(this.statisticalData.types) ? this.statisticalData.types.join(",") : "";
            return this.exportFilename + "|" + (this.className || "chart") + "|" + types;
        },
        isPinned() {
            void this.figurePackTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    mounted() {
        console.log("pie mounted: " + this.className);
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
    activated: function() {
        console.log("pie activated: " + this.className);
    },
    created: function() {
        console.log("pie created: " + this.className);
        this._lastChartOption = null;
        this._unsubFigurePack = null;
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
        initChart() {
            if (!this.$refs.chartEl) {
                return;
            }
            this.chart = echarts.init(this.$refs.chartEl, "macarons");

            const chartOptions = {
                tooltip: {
                    trigger: "item",
                    formatter: "{a} <br/>{b} : {c} ({d}%)"
                },
                legend: {
                    left: "center",
                    bottom: "10",
                    data: ["Male", "Female"]
                },
                toolbox: {
                    show: true,
                    showTitle: false,
                    orient: "horizontal",
                    left: "right",
                    top: -10,
                    feature: {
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
                    top: 20
                },
                series: [
                    {
                        name: "Summary",
                        type: "pie",
                        roseType: "radius",
                        radius: "55%",
                        center: ["50%", "50%"],
                        data: [
                            // POPULATE THIS
                        ],
                        animationEasing: "cubicInOut",
                        animationDuration: 2600
                    }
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
                chartOptions.series[0].data.push({ value: entry.total, name: name });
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
