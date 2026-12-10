<template>
    <div class="distributionTraining-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16">
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.processing')">
                    <div v-if="plot_data.histogram_png !== false" class="plot-image-wrapper">
                        <plot-viewer
                            :compact="true"
                            stage="exploration"
                            :src="getPlotSrc(plot_data.histogram_png)"
                            :png-base64="typeof plot_data.histogram_png === 'string' && !isFallbackImage(plot_data.histogram_png) ? plot_data.histogram_png : ''"
                            :svg-base64="typeof plot_data.histogram === 'string' && !isFallbackImage(plot_data.histogram) ? plot_data.histogram : ''"
                            :show-svg-download="Boolean(plot_data.histogram && !isFallbackImage(plot_data.histogram))"
                            :show-png-download="Boolean(plot_data.histogram_png && !isFallbackImage(plot_data.histogram_png))"
                            :show-pin-action="Boolean((plot_data.histogram_png && !isFallbackImage(plot_data.histogram_png)) || (plot_data.histogram && !isFallbackImage(plot_data.histogram)))"
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.plots.histogram')"
                            :filename="getPlotFilename('histogram')"
                            @download-svg="downloadPlotImage('histogram')"
                        />
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.processing')">
                    <div v-if="plot_data.density_png !== false" class="plot-image-wrapper">
                        <plot-viewer
                            :compact="true"
                            stage="exploration"
                            :src="getPlotSrc(plot_data.density_png)"
                            :png-base64="typeof plot_data.density_png === 'string' && !isFallbackImage(plot_data.density_png) ? plot_data.density_png : ''"
                            :svg-base64="typeof plot_data.density === 'string' && !isFallbackImage(plot_data.density) ? plot_data.density : ''"
                            :show-svg-download="Boolean(plot_data.density && !isFallbackImage(plot_data.density))"
                            :show-png-download="Boolean(plot_data.density_png && !isFallbackImage(plot_data.density_png))"
                            :show-pin-action="Boolean((plot_data.density_png && !isFallbackImage(plot_data.density_png)) || (plot_data.density && !isFallbackImage(plot_data.density)))"
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.plots.density')"
                            :filename="getPlotFilename('density')"
                            @download-svg="downloadPlotImage('density')"
                        />
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.processing')">
                    <div v-if="plot_data.boxplot_png !== false" class="plot-image-wrapper">
                        <plot-viewer
                            :compact="true"
                            stage="exploration"
                            :src="getPlotSrc(plot_data.boxplot_png)"
                            :png-base64="typeof plot_data.boxplot_png === 'string' && !isFallbackImage(plot_data.boxplot_png) ? plot_data.boxplot_png : ''"
                            :svg-base64="typeof plot_data.boxplot === 'string' && !isFallbackImage(plot_data.boxplot) ? plot_data.boxplot : ''"
                            :show-svg-download="Boolean(plot_data.boxplot && !isFallbackImage(plot_data.boxplot))"
                            :show-png-download="Boolean(plot_data.boxplot_png && !isFallbackImage(plot_data.boxplot_png))"
                            :show-pin-action="Boolean((plot_data.boxplot_png && !isFallbackImage(plot_data.boxplot_png)) || (plot_data.boxplot && !isFallbackImage(plot_data.boxplot)))"
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.plots.boxplot')"
                            :filename="getPlotFilename('boxplot')"
                            @download-svg="downloadPlotImage('boxplot')"
                        />
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
            </el-row>
        </div>
        <div v-else>
            <el-alert :title="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.alert.disabled_title')" :description="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.alert.disabled_description')" type="warning" style="margin-top: 20px;" show-icon :closable="false">
            </el-alert>
        </div>
    </div>
</template>
<script>

import { fetchGraphDistribution } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import { downloadBase64Svg } from "@/utils/plotMedia";
import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

export default {
    name: "distributionTraining",
    components: {
        PlotViewer: PlotViewer
    },

    props: {
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        }
    },
    data() {
        return {
            listLoading: false,
            plot_data: {
                histogram: false,
                histogram_png: false,
                density: false,
                density_png: false,
                boxplot: false,
                boxplot_png: false,
            }
        };
    },
    mounted() {
        console.log("mounted: " + this.$options.name);

        if (this.isTabDisabled === false) {
            this.handleFetchDistributionPlot();
        }

        if (this.isTabDisabled === false && this.listLoading === false && this.plot_data.histogram === false) {
            this.handleFetchDistributionPlot();
        }
    },
    activated(){
        console.log("activated: " + this.$options.name);
        
        if (this.isTabDisabled === false) {
            this.handleFetchDistributionPlot();
        }
    },
    computed: {
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            }
        }
    },
    methods: {
        isFallbackImage(val) {
            return val === line_chart_404;
        },
        getPlotSrc(val) {
            if (!val) {
                return "";
            }
            if (val === line_chart_404 || val.indexOf("data:") === 0 || val.indexOf("static/") === 0 || val.indexOf("/") === 0) {
                return val;
            }
            return "data:image/png;base64," + val;
        },
        getPlotFilename(imageType) {
            var parts = [];
            if (this.selectedFeatureSetId !== null && typeof this.selectedFeatureSetId !== "undefined" && String(this.selectedFeatureSetId).trim() !== "") {
                parts.push("resampleID_" + String(this.selectedFeatureSetId).trim());
            }
            parts.push(this.$options.name);
            if (this.columnName && String(this.columnName).trim() !== "") {
                parts.push(String(this.columnName).trim().replace(/[^a-zA-Z0-9_-]+/g, "_"));
            }
            parts.push(imageType);
            return parts.join("_");
        },
        downloadPlotImage(imageType) {
            if (!this.plot_data[imageType] || this.isFallbackImage(this.plot_data[imageType])) {
                return;
            }
            var ok = downloadBase64Svg(this.plot_data[imageType], this.getPlotFilename(imageType));
            if (!ok && this.$message) {
                this.$message.error(this.$t("views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.messages.export_svg_error"));
            }
        },
        handleFetchDistributionPlot() {
            this.listLoading = true;

            fetchGraphDistribution({
                resampleID: this.selectedFeatureSetId,
                remoteDataset: this.$options.name
            })
                .then(response => {
                    let respData = response.data.message;
                    // Update the image data.
                    // list( boxplot = NULL, rocplot = NULL, info = list(summary = NULL, differences = NULL))
                    if (respData && typeof respData === "object") {
                        for (let respIndex in respData) {
                            let respItem = respData[respIndex];
                            if (typeof respItem !== "string" || respItem.length < 15) {
                                this.$set(this.plot_data, respIndex, line_chart_404);
                            } else {
                                this.$set(this.plot_data, respIndex, encodeURIComponent(respItem));
                            }
                        }
                    }
                    this.listLoading = false;
                })
                .catch(error => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    this.listLoading = false;
                });
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.distribution-col {
    margin-bottom: 16px;
}

.distribution_images {
    max-width: 100%;
    height: auto;
    display: block;
    margin: 0 auto;
}
</style>
