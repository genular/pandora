<template>
    <div class="distributionResample-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16">
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" element-loading-text="Processing...">
                    <div v-if="plot_data.histogram_png !== false" class="plot-image-wrapper">
                        <div class="plot-action-bar">
                            <el-button type="success" size="mini" icon="el-icon-download" round :disabled="!plot_data.histogram || isFallbackImage(plot_data.histogram)" @click="downloadPlotImage('histogram')">Download (.svg)</el-button>
                        </div>
                        <img class="animated fadeIn distribution_images" :src="getPlotSrc(plot_data.histogram_png)">
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" element-loading-text="Processing...">
                    <div v-if="plot_data.density_png !== false" class="plot-image-wrapper">
                        <div class="plot-action-bar">
                            <el-button type="success" size="mini" icon="el-icon-download" round :disabled="!plot_data.density || isFallbackImage(plot_data.density)" @click="downloadPlotImage('density')">Download (.svg)</el-button>
                        </div>
                        <img class="animated fadeIn distribution_images" :src="getPlotSrc(plot_data.density_png)">
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" element-loading-text="Processing...">
                    <div v-if="plot_data.boxplot_png !== false" class="plot-image-wrapper">
                        <div class="plot-action-bar">
                            <el-button type="success" size="mini" icon="el-icon-download" round :disabled="!plot_data.boxplot || isFallbackImage(plot_data.boxplot)" @click="downloadPlotImage('boxplot')">Download (.svg)</el-button>
                        </div>
                        <img class="animated fadeIn distribution_images" :src="getPlotSrc(plot_data.boxplot_png)">
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
            </el-row>
        </div>
        <div v-else>
            <el-alert title="Notification" description="Unfortunately this function is currently disabled." type="warning" style="margin-top: 20px;" show-icon :closable="false">
            </el-alert>
        </div>
    </div>
</template>
<script>

import { fetchGraphDistribution } from "@/api/plots";
import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

export default {
    name: "distributionResample",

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
        downloadPlotImage(imageType) {
            if (!this.plot_data[imageType] || this.isFallbackImage(this.plot_data[imageType])) {
                return;
            }

            const svgImage = "data:image/svg+xml;base64," + this.plot_data[imageType];

            const svgBlob = new Blob([window.atob(decodeURIComponent(svgImage.substring(26))) + "<!-- created by PANDORA: https://atomic-lab.org -->"], {
                type: "image/svg+xml;charset=utf-8"
            });

            const svgUrl = URL.createObjectURL(svgBlob);
            const downloadLink = document.createElement("a");
            downloadLink.href = svgUrl;
            downloadLink.download = this.$options.name + "_"+ imageType +".svg";
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            setTimeout(() => URL.revokeObjectURL(svgUrl), 100);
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
