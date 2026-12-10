<template>
    <div class="dist-echarts-card" :style="{ width: width }">
        <div v-if="chartReady" class="dist-echarts-toolbar">
            <el-button
                size="mini"
                plain
                icon="el-icon-picture-outline"
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.png_title')"
                @click="exportChartPng"
            >{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.png") }}</el-button>
            <el-button
                size="mini"
                type="success"
                plain
                icon="el-icon-download"
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.svg_title')"
                @click="exportChartSvg"
            >{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.svg") }}</el-button>
            <el-button
                size="mini"
                plain
                class="dist-echarts-pin-btn"
                :class="{ 'is-pinned': isPinned }"
                :loading="pinBusy"
                :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                :title="isPinned ? $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.unpin_title') : $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.pin_title')"
                @click="handleTogglePin"
            >{{ isPinned ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbar.pin") }}</el-button>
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
    renderEchartsOptionToSvg,
} from "@/utils/figurePack";

export default {
    name: "pieChart",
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
    },
    data() {
        return {
            chart: null,
            chartReady: false,
            __resizeHanlder: null,
            figurePackTick: 0,
            pinBusy: false,
        };
    },
    computed: {
        exportTitle: function () {
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.pie_title");
        },
        exportFilename() {
            var parts = ["exploration"];
            var resampleId = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedFeatureSetId : null;
            if (resampleId !== null && typeof resampleId !== "undefined" && String(resampleId).trim() !== "") {
                parts.push("resampleID_" + String(resampleId).trim());
            }
            parts.push("other_distribution_pie");
            return parts.join("_");
        },
        pinSignature() {
            return this.exportFilename + "|" + (this.className || "chart");
        },
        isPinned() {
            void this.figurePackTick;
            return isFigurePinned(this.pinSignature);
        },
    },
    watch: {
        "$i18n.locale": function () {
            this.initChart();
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        var self = this;
        this._unsubFigurePack = subscribeFigurePack(function () {
            self.figurePackTick += 1;
        });
        initFigurePack().then(function () {
            self.figurePackTick += 1;
        });
        this.$nextTick(function () {
            self.initChart();
        });

        this.__resizeHanlder = debounce(function () {
            if (self.chart) {
                self.chart.resize();
            }
        }, 100);
        window.addEventListener("resize", this.__resizeHanlder);
    },
    activated: function () {
        console.log("activated: " + this.$options.name);
    },
    created: function () {
        console.log("created: " + this.$options.name);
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
                height: Math.max(240, h),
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
                    backgroundColor: "#ffffff",
                });
                var ok = downloadBase64Png(dataUrl, this.exportFilename);
                if (!ok && this.$message) {
                    this.$message.error(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.export_png_error"));
                }
            } catch (e) {
                if (this.$message) {
                    this.$message.error(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.export_png_error"));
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
                    this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.export_svg_warning"));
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
                        backgroundColor: "#ffffff",
                    });
                    if (typeof dataUrl === "string" && dataUrl.indexOf("data:image/png") === 0) {
                        pngBase64 = stripBase64Prefix(dataUrl);
                    }
                } catch (e) {
                    pngBase64 = "";
                }
                if (!svgText && !pngBase64) {
                    if (this.$message) {
                        this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.no_chart_to_pin"));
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
                pngBase64: pngBase64,
            })
                .then(function (res) {
                    self.pinBusy = false;
                    self.figurePackTick += 1;
                    if (self.$message) {
                        if (res && res.pinned) {
                            self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.pinned_success"));
                        } else {
                            self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.unpinned_info"));
                        }
                    }
                })
                .catch(function (err) {
                    self.pinBusy = false;
                    if (self.$message) {
                        self.$message.warning((err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.messages.pin_update_error"));
                    }
                });
        },
        initChart() {
            if (!this.$refs.chartEl) {
                return;
            }
            if (this.chart) {
                this.chart.dispose();
                this.chart = null;
            }
            this.chart = echarts.init(this.$refs.chartEl, "macarons");
            var trainingLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.categories.training");
            var testingLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.categories.testing");

            var chartOptions = {
                legend: {},
                tooltip: {
                    trigger: "item",
                    formatter: "{a} <br/>{b} : {c} ({d}%)",
                },
                toolbox: {
                    show: true,
                    showTitle: false,
                    orient: "horizontal",
                    left: "right",
                    top: -10,
                    feature: {
                        saveAsImage: {
                            type: "png",
                            title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbox.save_as_image"),
                            name: "chart",
                        },
                        dataView: {
                            show: true,
                            title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.toolbox.show_data"),
                        },
                    },
                },
                grid: {
                    top: 20,
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.series.min_distribution"),
                        type: "pie",
                        radius: "28%",
                        center: ["25%", "30%"],
                        data: [
                            { value: 25, name: trainingLabel },
                            { value: 75, name: testingLabel },
                        ],
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.series.max_distribution"),
                        type: "pie",
                        radius: "28%",
                        center: ["75%", "30%"],
                        data: [
                            { value: 50, name: trainingLabel },
                            { value: 50, name: testingLabel },
                        ],
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.series.median"),
                        type: "pie",
                        radius: "28%",
                        center: ["25%", "75%"],
                        data: [
                            { value: 50, name: trainingLabel },
                            { value: 50, name: testingLabel },
                        ],
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.otherDistributionTab.charts.series.unique_values"),
                        type: "pie",
                        radius: "28%",
                        center: ["75%", "75%"],
                        data: [
                            { value: 50, name: trainingLabel },
                            { value: 50, name: testingLabel },
                        ],
                    },
                ],
            };
            this._lastChartOption = chartOptions;
            this.chart.setOption(chartOptions);
            this.chartReady = true;
        },
    },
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
