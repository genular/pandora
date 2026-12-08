<template>
    <div class="summaryTab-container" v-loading="loading" element-loading-text="Processing...">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16">
                <el-col :span="24">
                    <div class="summary-section-header">
                        <span class="summary-section-title">Comparison of model performance measurements</span>
                        <el-button size="mini" round type="success" icon="el-icon-download" :disabled="summary.boxplot === false || isBoxplotFallback" @click="downloadPlotImage('boxplot')"></el-button>
                    </div>
                    <!-- SVG Plot placeholder -->
                    <div v-if="summary.boxplot !== false" class="plot-image-wrapper">
                        <img id="summary-boxplot" class="animated fadeIn" :src="boxplotImageSrc" />
                    </div>
                    <div class="plot-placeholder" v-else>
                        <i class="fa fa-line-chart animated flipInX" aria-hidden="true"></i>
                    </div>
                </el-col>
            </el-row>
            <el-row type="flex" align="top" :gutter="16" class="is-responsive-wrap summary-details-row">
                <el-col :xs="24" :md="differencesColSpan" v-if="summary.info.differences">
                    <div class="summary-section-header">
                        <span class="summary-section-title">Performance measurements</span>
                        <el-button size="mini" round type="success" icon="el-icon-document-copy" @click="copyToClipboard(summary.info.differences, $event)"></el-button>
                    </div>
                    <div class="code-output">
                        <div class="highlight_code">
                            {{ summary.info.differences }}
                        </div>
                    </div>
                </el-col>
                <el-col :xs="24" :md="summaryColSpan" v-if="summary.info.summary">
                    <div class="summary-section-header">
                        <span class="summary-section-title">Model fitting result summaries</span>
                        <el-button size="mini" round type="success" icon="el-icon-document-copy" @click="copyToClipboard(summary.info.summary, $event)"></el-button>
                    </div>
                    <div class="code-output">
                        <div class="highlight_code">
                            {{ summary.info.summary }}
                        </div>
                    </div>
                </el-col>
            </el-row>
        </div>
        <!-- ELSE if Tab is DISABLED -->
        <div v-else>
            <el-alert title="Notification" description="Unfortunately this function is currently disabled." type="warning" style="margin-top: 12px" show-icon :closable="false"></el-alert>
        </div>
    </div>
</template>
<script>
import { fetchGraphSummary } from "@/api/plots";
import { md5String } from "@/utils";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";

import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

export default {
    name: "summaryTab",
    mixins: [responsiveMixin],
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
    },
    data() {
        return {
            loading: false,
            summary: {
                boxplot: false,
                boxplot_png: false,
                info: {
                    summary: false,
                    differences: false,
                },
            },
        };
    },
    computed: {
        isBoxplotFallback() {
            return this.summary.boxplot === line_chart_404;
        },
        boxplotImageSrc() {
            const png = this.summary.boxplot_png;
            if (!png) {
                return "";
            }
            if (png === line_chart_404 || png.indexOf("data:") === 0 || png.indexOf("static/") === 0 || png.indexOf("/") === 0) {
                return png;
            }
            return "data:image/png;base64," + png;
        },
        differencesColSpan() {
            // If there is no summary, expand to full width
            return this.summary.info.summary ? 12 : 24;
        },
        summaryColSpan() {
            // If there are no differences, expand to full width
            return this.summary.info.differences ? 12 : 24;
        },
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            },
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            }
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            },
        },
    },
    mounted() {
        console.log("mounted: summaryTab");
        if (this.isTabDisabled === false && this.selectedModelsIDs.length > 0) {
            this.handleFetchSummaryPlots();
        }
    },
    methods: {
        copyToClipboard(content, event) {
            clipboard(content, event);
        },

        downloadPlotImage(imageType, itemIndex = null) {
            if (typeof this.summary[imageType] === "undefined") {
                return;
            }
            let svgString = "";
            let downloadName = this.$options.name + "_" + imageType;
            if (itemIndex !== null) {
                if (typeof this.summary[imageType][itemIndex] !== "undefined") {
                    svgString = this.summary[imageType][itemIndex].svg;
                    downloadName = downloadName + "_" + itemIndex;
                }
            } else {
                svgString = this.summary[imageType];
            }
            if (svgString === "") {
                return;
            }

            downloadName = downloadName + ".svg";

            const svgImage = "data:image/svg+xml;base64," + svgString;
            const svgBlob = new Blob([window.atob(decodeURIComponent(svgImage.substring(26))) + "<!-- created by PANDORA: https://atomic-lab.org -->"], {
                type: "image/svg+xml;charset=utf-8",
            });

            const svgUrl = URL.createObjectURL(svgBlob);
            const downloadLink = document.createElement("a");
            downloadLink.href = svgUrl;
            downloadLink.download = downloadName;

            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            setTimeout(() => URL.revokeObjectURL(svgUrl), 100);
        },
        handleFetchSummaryPlots() {
            this.loading = true;

            fetchGraphSummary({
                    resampleID: this.selectedFeatureSetId,
                    modelsIDs: JSON.stringify(this.selectedModelsIDs),
                })
                .then((response) => {
                    let respData = response.data.message;

                    if (respData && typeof respData === "object") {
                        for (const [respIndex, respItem] of Object.entries(respData)) {
                            // Check if respItem is an object and not null
                            if (typeof respItem === "object" && respItem !== null) {
                                for (const [respSumIndex, encodedResult] of Object.entries(respItem)) {
                                    try {
                                        // Safely decode base64 encoded results
                                        if (typeof encodedResult === 'string') {
                                            this.$set(this.summary.info, respSumIndex, window.atob(encodedResult));
                                        }
                                    } catch (error) {
                                        console.error('Error decoding base64 string:', error);
                                        this.$set(this.summary.info, respSumIndex, false);
                                    }
                                }
                            } else if (typeof respItem === 'string') {
                                // Check the length of the string response item
                                if (respItem.length < 15) {
                                    this.$set(this.summary, respIndex, line_chart_404);
                                } else {
                                    try {
                                        this.$set(this.summary, respIndex, encodeURIComponent(respItem));
                                    } catch (error) {
                                        console.error('Error encoding URI component:', error);
                                        this.$set(this.summary, respIndex, false);
                                    }
                                }
                            } else {
                                console.error('Unexpected data type in response:', typeof respItem);
                                console.log(respItem);
                            }
                        }
                    }

                    this.loading = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.loading = false;
                });
        },
    },
    watch: {
        /**
         * Watch for model selection change
         * @param  {[type]} newVal [description]
         * @param  {[type]} oldVal [description]
         * @return {[type]}        [description]
         */
        selectedModelsIDs: function(newVal, oldVal) {
            console.log("summaryTab getting new handleFetchSummaryPlots based on model change");
            if (this.isTabDisabled === false) {
                // Remove any previously selected variables
                this.handleFetchSummaryPlots();
            }
        },
        /**
         * Once tab is enabled lets load the data
         * @param  boolean  newVal New item value
         * @param  boolean  oldVal Old item value
         * @return null
         */
        isTabDisabled: function(newVal, oldVal) {
            if (newVal === false) {
                this.handleFetchSummaryPlots();
            }
        },
    },
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.plot-placeholder {
    text-align: center;

    >i {
        font-size: 256px;
        color: #333333;
    }
}

.code-output {
    max-height: 360px;
    font-size: 12px;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    margin-top: 8px;
    background: #f6f8fa;
    border: 1px solid #e2e5ef;
    border-radius: 6px;
    padding: 10px 12px;

    .highlight_code {
        font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        white-space: pre;
        font-size: 11.5px;
        line-height: 1.45;
        color: #1f2328;
    }

    pre {
        margin: 0;

        code {
            max-height: 300px;
        }
    }
}

.summary-section-header {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid #ebeef5;

    .summary-section-title {
        flex: 1 1 auto;
        font-size: 14px;
        font-weight: 600;
        color: #2c2e3e;
        text-align: left;
        min-width: 0;
        word-break: break-word;
    }
}

@media (max-width: 767px) {
    .summary-section-header .summary-section-title {
        font-size: 13px;
    }

    .code-output {
        padding: 8px 10px;
        .highlight_code {
            font-size: 10.5px;
        }
    }
}

.summary-details-row {
    margin-top: 16px;
    row-gap: 16px;
}

/* Graphs */
#summary-boxplot {
    max-width: 100%;
    height: auto;
    display: block;
    margin: 0 auto;
}

#summary-rocplot {}

</style>
