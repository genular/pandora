<template>
    <div class="distributionResample-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16">
                <el-col :xs="24" :md="8" class="distribution-col" v-loading="listLoading" :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.processing')">
                    <div v-if="plot_data.histogram_png !== false" class="plot-image-wrapper">
                        <plot-viewer
                            :compact="true"
                            stage="exploration"
                            :src="getPlotSrc(plot_data.histogram_png)"
                            :svg-hash="plot_data.histogram_svg_hash"
                            :svg-base64="typeof plot_data.histogram === 'string' && !isFallbackImage(plot_data.histogram) ? plot_data.histogram : ''"
                            :show-svg-download="Boolean(plot_data.histogram_svg_hash || (plot_data.histogram && !isFallbackImage(plot_data.histogram)))"
                            :show-png-download="Boolean(plot_data.histogram_png && !isFallbackImage(plot_data.histogram_png))"
                            :show-pin-action="Boolean((plot_data.histogram_png && !isFallbackImage(plot_data.histogram_png)) || plot_data.histogram_svg_hash || (plot_data.histogram && !isFallbackImage(plot_data.histogram)))"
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
                            :svg-hash="plot_data.density_svg_hash"
                            :svg-base64="typeof plot_data.density === 'string' && !isFallbackImage(plot_data.density) ? plot_data.density : ''"
                            :show-svg-download="Boolean(plot_data.density_svg_hash || (plot_data.density && !isFallbackImage(plot_data.density)))"
                            :show-png-download="Boolean(plot_data.density_png && !isFallbackImage(plot_data.density_png))"
                            :show-pin-action="Boolean((plot_data.density_png && !isFallbackImage(plot_data.density_png)) || plot_data.density_svg_hash || (plot_data.density && !isFallbackImage(plot_data.density)))"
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
                            :svg-hash="plot_data.boxplot_svg_hash"
                            :svg-base64="typeof plot_data.boxplot === 'string' && !isFallbackImage(plot_data.boxplot) ? plot_data.boxplot : ''"
                            :show-svg-download="Boolean(plot_data.boxplot_svg_hash || (plot_data.boxplot && !isFallbackImage(plot_data.boxplot)))"
                            :show-png-download="Boolean(plot_data.boxplot_png && !isFallbackImage(plot_data.boxplot_png))"
                            :show-pin-action="Boolean((plot_data.boxplot_png && !isFallbackImage(plot_data.boxplot_png)) || plot_data.boxplot_svg_hash || (plot_data.boxplot && !isFallbackImage(plot_data.boxplot)))"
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
import { createBlobRegistry, downloadPlotSvgAsset, isPlotAssetRef, resolvePlotMediaSlot } from "@/utils/plotMedia";
import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

var DIST_PLOT_KEYS = ["histogram", "density", "boxplot"];

function normalizeDistRaw(val) {
    if (isPlotAssetRef(val)) {
        return val;
    }
    if (typeof val === "string" && val.length >= 15) {
        return val;
    }
    return "";
}

export default {
    name: "distributionResample",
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
                histogram_svg_hash: "",
                density: false,
                density_png: false,
                density_svg_hash: "",
                boxplot: false,
                boxplot_png: false,
                boxplot_svg_hash: "",
            }
        };
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._renderEpoch = 0;
        this._isDestroyed = false;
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
    beforeDestroy() {
        this._isDestroyed = true;
        this._renderEpoch += 1;
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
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
            if (
                val === line_chart_404 ||
                val.indexOf("blob:") === 0 ||
                val.indexOf("data:") === 0 ||
                val.indexOf("static/") === 0 ||
                val.indexOf("/") === 0
            ) {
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
            var self = this;
            var svgHash = this.plot_data[imageType + "_svg_hash"];
            var rawSvg = this.plot_data[imageType];
            var target = svgHash || (rawSvg && !this.isFallbackImage(rawSvg) ? rawSvg : "");
            if (!target) {
                return;
            }
            downloadPlotSvgAsset(target, this.getPlotFilename(imageType)).then(function (ok) {
                if (!ok && self.$message) {
                    self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.distributionTab.subtabs.messages.export_svg_error"));
                }
            });
        },
        handleFetchDistributionPlot() {
            var self = this;
            var epoch = this._renderEpoch + 1;
            this._renderEpoch = epoch;
            this.listLoading = true;

            fetchGraphDistribution({
                resampleID: this.selectedFeatureSetId,
                remoteDataset: this.$options.name
            })
                .then(function (response) {
                    if (self._isDestroyed || epoch !== self._renderEpoch) {
                        return;
                    }
                    var respData = response && response.data ? response.data.message : null;
                    // Update the image data.
                    // list( boxplot = NULL, rocplot = NULL, info = list(summary = NULL, differences = NULL))
                    if (!respData || typeof respData !== "object") {
                        self.listLoading = false;
                        return;
                    }
                    var nextRegistry = createBlobRegistry();
                    var tasks = DIST_PLOT_KEYS.map(function (key) {
                        var rawPng = normalizeDistRaw(respData[key + "_png"]);
                        var rawSvg = normalizeDistRaw(respData[key]);
                        var legacySvg = typeof rawSvg === "string" ? rawSvg : "";
                        return resolvePlotMediaSlot(rawPng, rawSvg, nextRegistry).then(function (slot) {
                            return {
                                key: key,
                                slot: slot,
                                legacySvg: legacySvg
                            };
                        });
                    });
                    return Promise.all(tasks).then(function (results) {
                        if (self._isDestroyed || epoch !== self._renderEpoch) {
                            nextRegistry.revokeAll();
                            return;
                        }
                        if (self._blobRegistry) {
                            self._blobRegistry.revokeAll(450);
                        }
                        self._blobRegistry = nextRegistry;
                        for (var i = 0; i < results.length; i++) {
                            var entry = results[i];
                            var key = entry.key;
                            var slot = entry.slot;
                            var hasRespKey =
                                Object.prototype.hasOwnProperty.call(respData, key + "_png") ||
                                Object.prototype.hasOwnProperty.call(respData, key);
                            if (!hasRespKey) {
                                continue;
                            }
                            self.$set(self.plot_data, key + "_png", slot && slot.url ? slot.url : line_chart_404);
                            self.$set(self.plot_data, key + "_svg_hash", slot && slot.svgHash ? slot.svgHash : "");
                            if (slot && slot.svgHash) {
                                self.$set(self.plot_data, key, "");
                            } else if (entry.legacySvg) {
                                self.$set(self.plot_data, key, entry.legacySvg);
                            } else {
                                self.$set(self.plot_data, key, line_chart_404);
                            }
                        }
                        self.listLoading = false;
                    });
                })
                .catch(function (error) {
                    if (self._isDestroyed || epoch !== self._renderEpoch) {
                        return;
                    }
                    self.$message({
                        message: self.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    self.listLoading = false;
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
