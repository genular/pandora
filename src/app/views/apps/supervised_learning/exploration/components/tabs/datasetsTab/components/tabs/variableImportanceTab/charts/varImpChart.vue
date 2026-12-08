<template>
    <div class="var-imp-chart-wrap">
        <el-row>
            <el-col :span="24">
                <el-form :inline="true" class="varimp-settings-form">
                    <el-form-item label="Theme">
                        <el-select v-model="settingsForm.theme" size="mini" placeholder="Select" @change="redrawImage" style="width: 135px;">
                            <el-option v-for="item in settingOptions.theme" :key="item.id" :label="item.name" :value="item.id">
                                <span style="float: left">{{ item.name }}</span>
                                <span style="float: right; color: #8492a6; font-size: 13px">
                                    <el-tooltip placement="top">
                                        <div slot="content" style="text-align: center;">
                                            <img :src="'/static/images/plot_styles/' + item.id + '_' + settingsForm.colorPalette + '.svg'" style="height: 125px;" /><br />
                                            <span style="max-width: 125px; width: 150px; display: block;">{{ item.description }}</span>
                                        </div>
                                        <span class="el-icon-info"></span>
                                    </el-tooltip>
                                </span>
                            </el-option>
                        </el-select>
                    </el-form-item>

                    <el-form-item label="Color">
                        <el-select v-model="settingsForm.colorPalette" @change="redrawImage" size="mini" placeholder="Select" style="width: 130px;">
                            <el-option v-for="item in settingOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
                                <span style="float: left">{{ item.value }}</span>
                                <span style="float: right; color: #8492a6; font-size: 13px">
                                    <el-tooltip placement="top">
                                        <div slot="content" style="text-align: center;">
                                            <img :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'" style="height: 125px;" /><br />
                                            <span style="max-width: 125px; width: 150px; display: block;">colorblind: {{ item.colorblind }}</span>
                                        </div>
                                        <span class="el-icon-info"></span>
                                    </el-tooltip>
                                </span>
                            </el-option>
                        </el-select>
                    </el-form-item>

                    <el-form-item label="Font">
                        <el-input-number size="mini" v-model="settingsForm.fontSize" :step="1" :max="48" :min="6" style="width: 100px;"></el-input-number>
                    </el-form-item>

                    <el-form-item label="Dot">
                        <el-input-number size="mini" v-model="settingsForm.dotsize" :step="0.02" :max="75" :min="0.02" style="width: 100px;"></el-input-number>
                    </el-form-item>

                    <el-form-item label="Ratio">
                        <el-input-number size="mini" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1" style="width: 100px;"></el-input-number>
                    </el-form-item>
                </el-form>
            </el-col>
            <el-col :span="24" class="plot-action-bar">
                <el-button size="mini" type="primary" :loading="loadingPlot" round icon="el-icon-refresh" @click="redrawImage">Redraw Plot</el-button>
                <el-tag
                    v-if="selectionStale && Boolean(plotUrl)"
                    size="mini"
                    type="warning"
                    effect="light"
                    :disable-transitions="true"
                    class="stale-selection-badge"
                >
                    <i class="el-icon-warning-outline"></i>
                    {{ $te("views.apps.supervised_learning.exploration.varimp.selection_updated") ? $t("views.apps.supervised_learning.exploration.varimp.selection_updated") : "Selection updated — click Redraw" }}
                </el-tag>
            </el-col>
        </el-row>

        <plot-viewer
            :src="plotUrl"
            title="Feature Distribution Across Dataset"
            filename="variableImportance-boxplot"
            alt="Feature distribution boxplot"
            :loading="loadingPlot"
            loading-text="Rendering feature boxplot..."
            :show-svg-download="hasSvg"
            :error-message="errorMessage"
            empty-title="No boxplot generated yet"
            empty-description="Click Redraw Plot to render distributions for the selected features."
            :show-empty-action="true"
            empty-action-text="Redraw Plot"
            @cancel="cancelPlotRequest"
            @generate="redrawImage"
            @download-svg="downloadPlotImage"
        ></plot-viewer>
    </div>
</template>

<script>
import axios from "axios";
import { fetchGraphVariableImportance } from "@/api/plots";
import responsiveMixin from "@/utils/responsiveMixin";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

export default {
    name: "varImpChart",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
    },
    props: {
        selectedVariableImp: {
            type: Array,
            default: function () {
                return [];
            },
        },
        selectedOutcomeOptionsIDs: {
            type: Array,
            default: function () {
                return [];
            },
        },
    },
    data() {
        return {
            loadingPlot: false,
            plotUrl: "",
            hasSvg: false,
            errorMessage: "",
            selectionStale: false,
            settingOptions: {
                dotsize: 0.5,
                theme: plotThemes,
                colorPalette: plotColorPalettes,
            },
            settingsForm: {
                dotsize: 0.5,
                fontSize: 12,
                theme: "theme_bw",
                colorPalette: "Set1",
                aspect_ratio: 1,
            },
        };
    },
    computed: {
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
        selectionSignature() {
            var feats = (this.selectedVariableImp || [])
                .map(function (item) {
                    return item ? item.feature_name || item.original || "" : "";
                })
                .join(",");
            var outcomes = (this.selectedOutcomeOptionsIDs || []).join(",");
            return feats + "|" + outcomes;
        },
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = "";
        this._cancelSource = null;
        this._reqSeq = 0;
        this._renderedSignature = "";
    },
    mounted() {
        if (!this.plotUrl && this.selectedVariableImp.length > 0) {
            this.handleFetchGraphVariableImportance();
        }
    },
    beforeDestroy() {
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = "";
    },
    methods: {
        redrawImage() {
            this.handleFetchGraphVariableImportance();
        },
        cancelPlotRequest() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("Cancelled by user");
                this._cancelSource = null;
            }
            this.loadingPlot = false;
            this.$message({
                type: "info",
                message: "Plot request cancelled. Note: the single-threaded R plot server may still finish the active job in the background.",
                duration: 5000,
            });
        },
        downloadPlotImage() {
            if (!this._svgStore) {
                return;
            }
            var ok = downloadBase64Svg(this._svgStore, "variableImportance-boxplot.svg");
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this.plotUrl = "";
            this._svgStore = "";
            this.hasSvg = false;
        },
        handleFetchGraphVariableImportance() {
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded by new plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            var currentSig = this.selectionSignature;
            this.loadingPlot = true;
            this.errorMessage = "";
            this.selectionStale = false;

            fetchGraphVariableImportance(
                {
                    resampleID: this.selectedFeatureSetId,
                    modelsID: JSON.stringify(this.selectedModelsIDs),
                    variables: JSON.stringify(this.selectedVariableImp.map((item) => item.feature_name)),
                    selectedOutcomeOptionsIDs: JSON.stringify(this.selectedOutcomeOptionsIDs),
                    settings: JSON.stringify(this.settingsForm),
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    var data = response ? response.data : null;
                    var nextPng = data && isValidPlotPayload(data.image_png) ? data.image_png : "";
                    var nextSvg = data && isValidPlotPayload(data.image) ? data.image : "";

                    this.clearPlotAssets();

                    if (nextPng) {
                        this.plotUrl = this._blobRegistry.fromBase64(nextPng, "image/png");
                    } else if (nextSvg) {
                        this.plotUrl = this._blobRegistry.fromBase64(nextSvg, "image/svg+xml");
                    } else {
                        this.errorMessage = "The server returned an empty image payload.";
                    }

                    this._svgStore = nextSvg;
                    this.hasSvg = Boolean(nextSvg);
                    this._renderedSignature = currentSig;
                    this.selectionStale = this.selectionSignature !== currentSig;
                    this.loadingPlot = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    console.log("Server error occurred", error);
                    this.clearPlotAssets();
                    this.errorMessage = this.$t("globals.errors.request_general");
                    this.loadingPlot = false;
                });
        },
    },
    watch: {
        selectionSignature(nextSig) {
            if (this.plotUrl && this._renderedSignature && nextSig !== this._renderedSignature) {
                this.selectionStale = true;
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.var-imp-chart-wrap {
    width: 100%;
}

.varimp-settings-form {
    /deep/ .el-form-item {
        margin-bottom: 8px;
    }
}

.plot-action-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
}

.stale-selection-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
</style>
