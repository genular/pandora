<template>
    <div class="var-imp-chart-wrap">
        <div class="varimp-controls-bar">
            <div class="varimp-controls-grid">
                <div class="varimp-control-field">
                    <label class="varimp-control-label">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.theme") }}</label>
                    <el-select v-model="settingsForm.theme" size="small" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.select_placeholder')" @change="redrawImage" class="varimp-control-input">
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
                </div>

                <div class="varimp-control-field">
                    <label class="varimp-control-label">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.color") }}</label>
                    <el-select v-model="settingsForm.colorPalette" size="small" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.select_placeholder')" @change="redrawImage" class="varimp-control-input">
                        <el-option v-for="item in settingOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
                            <span style="float: left">{{ item.value }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px">
                                <el-tooltip placement="top">
                                    <div slot="content" style="text-align: center;">
                                        <img :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'" style="height: 125px;" /><br />
                                        <span style="max-width: 125px; width: 150px; display: block;">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.colorblind", { value: item.colorblind }) }}</span>
                                    </div>
                                    <span class="el-icon-info"></span>
                                </el-tooltip>
                            </span>
                        </el-option>
                    </el-select>
                </div>

                <div class="varimp-control-field">
                    <label class="varimp-control-label">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.font") }}</label>
                    <el-input-number
                        size="small"
                        controls-position="right"
                        v-model="settingsForm.fontSize"
                        :step="1"
                        :max="48"
                        :min="6"
                        class="varimp-control-input"
                    ></el-input-number>
                </div>

                <div class="varimp-control-field">
                    <label class="varimp-control-label">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.dot") }}</label>
                    <el-input-number
                        size="small"
                        controls-position="right"
                        v-model="settingsForm.dotsize"
                        :step="0.02"
                        :max="75"
                        :min="0.02"
                        class="varimp-control-input"
                    ></el-input-number>
                </div>

                <div class="varimp-control-field">
                    <label class="varimp-control-label">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.ratio") }}</label>
                    <el-input-number
                        size="small"
                        controls-position="right"
                        v-model="settingsForm.aspect_ratio"
                        :step="0.1"
                        :max="4"
                        :min="1"
                        class="varimp-control-input"
                    ></el-input-number>
                </div>

                <div class="varimp-control-action">
                    <el-button
                        size="small"
                        type="primary"
                        class="varimp-redraw-btn"
                        :loading="loadingPlot"
                        icon="el-icon-refresh"
                        @click="redrawImage"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.controls.redraw_plot") }}
                    </el-button>
                </div>
            </div>

            <div v-if="selectionStale && Boolean(plotUrl)" class="plot-stale-row">
                <el-tag
                    size="mini"
                    type="warning"
                    effect="light"
                    :disable-transitions="true"
                    class="stale-selection-badge"
                >
                    <i class="el-icon-warning-outline"></i>
                    {{ $t("views.apps.supervised_learning.exploration.varimp.selection_updated") }}
                </el-tag>
            </div>
        </div>

        <plot-viewer
            :src="plotUrl"
            :svg-hash="plotSvgHash"
            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.title')"
            filename="variableImportance-boxplot"
            :alt="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.alt')"
            :loading="loadingPlot"
            :loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.loading_text')"
            :show-svg-download="hasSvg"
            :resolve-svg="resolvePlotSvg"
            :cached="isPlotCached"
            :cached-at="plotCachedAt"
            :error-message="errorMessage"
            :empty-title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.empty_title')"
            :empty-description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.empty_description')"
            :show-empty-action="true"
            :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.plot.empty_action_text')"
            @cancel="cancelPlotRequest"
            @generate="redrawImage"
            @rerender="redrawImage(true)"
            @download-svg="downloadPlotImage"
        ></plot-viewer>
    </div>
</template>

<script>
import axios from "axios";
import { fetchGraphVariableImportance } from "@/api/plots";
import responsiveMixin from "@/utils/responsiveMixin";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadPlotSvgAsset, makePlotSvgResolver, resolvePlotMediaSlot } from "@/utils/plotMedia";
import { deleteCachedPlotResponse, withPlotCache } from "@/utils/plotCache";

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
            plotSvgHash: "",
            hasSvg: false,
            isPlotCached: false,
            plotCachedAt: 0,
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
        this._isDestroyed = false;
        this._renderedSignature = "";
    },
    mounted() {
        if (!this.plotUrl && this.selectedVariableImp.length > 0) {
            this.handleFetchGraphVariableImportance();
        }
    },
    beforeDestroy() {
        this._isDestroyed = true;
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
        redrawImage(forceRefresh) {
            this.handleFetchGraphVariableImportance(forceRefresh === true);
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
                message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.messages.cancelled"),
                duration: 5000,
            });
        },
        resolvePlotSvg() {
            return makePlotSvgResolver(this.plotSvgHash || this._svgStore || "")();
        },
        downloadPlotImage() {
            var self = this;
            var target = this.plotSvgHash || this._svgStore || "";
            if (!target) {
                return;
            }
            downloadPlotSvgAsset(target, "variableImportance-boxplot.svg").then(function (ok) {
                if (!ok && self.$message) {
                    self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.messages.export_svg_error"));
                }
            });
        },
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this.plotUrl = "";
            this.plotSvgHash = "";
            this._svgStore = "";
            this.hasSvg = false;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        handleFetchGraphVariableImportance(forceRefresh, _isStaleRetry) {
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded by new plot request");
            }
            var self = this;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            var currentSig = this.selectionSignature;
            this.loadingPlot = true;
            this.errorMessage = "";
            this.selectionStale = false;

            var shouldForce = forceRefresh === true;
            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsID: JSON.stringify(this.selectedModelsIDs),
                variables: JSON.stringify(
                    (this.selectedVariableImp || []).map(function (item) {
                        return item.feature_name;
                    })
                ),
                selectedOutcomeOptionsIDs: JSON.stringify(this.selectedOutcomeOptionsIDs),
                settings: JSON.stringify(Object.assign({}, this.settingsForm)),
            };
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;

            withPlotCache(
                "/plots/variableImportance/render-plot",
                query,
                function () {
                    return fetchGraphVariableImportance(query, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then(function (result) {
                    if (self._isDestroyed || reqSeq !== self._reqSeq) {
                        return;
                    }
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var data = response ? response.data : null;
                    var rawPng = data ? data.image_png : null;
                    var rawSvg = data ? data.image : null;
                    var nextRegistry = createBlobRegistry();

                    return resolvePlotMediaSlot(rawPng, rawSvg, nextRegistry, { cancelToken: source.token }).then(function (slot) {
                        if (self._isDestroyed || reqSeq !== self._reqSeq) {
                            nextRegistry.revokeAll();
                            return;
                        }
                        if (slot && slot.stale404 && wasCached && _isStaleRetry !== true) {
                            nextRegistry.revokeAll();
                            self._cancelSource = null;
                            return deleteCachedPlotResponse("/plots/variableImportance/render-plot", query, userId)
                                .then(function () {
                                    if (!self._isDestroyed && reqSeq === self._reqSeq) {
                                        self.handleFetchGraphVariableImportance(true, true);
                                    }
                                })
                                .catch(function () {
                                    if (!self._isDestroyed && reqSeq === self._reqSeq) {
                                        self.handleFetchGraphVariableImportance(true, true);
                                    }
                                });
                        }

                        self._cancelSource = null;
                        if (self._blobRegistry) {
                            self._blobRegistry.revokeAll(450);
                        }
                        self._blobRegistry = nextRegistry;

                        self.plotUrl = slot && slot.url ? slot.url : "";
                        self.plotSvgHash = slot && slot.svgHash ? slot.svgHash : "";
                        self._svgStore = !self.plotSvgHash && typeof rawSvg === "string" ? rawSvg : "";
                        self.hasSvg = Boolean((slot && slot.hasSvg) || self.plotSvgHash || self._svgStore);

                        if (!self.plotUrl) {
                            self.errorMessage = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.charts.messages.empty_payload");
                        }

                        self.isPlotCached = wasCached && Boolean(self.plotUrl);
                        self.plotCachedAt = self.isPlotCached ? cachedAt : 0;
                        self._renderedSignature = currentSig;
                        self.selectionStale = self.selectionSignature !== currentSig;
                        self.loadingPlot = false;
                    });
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (self._isDestroyed || reqSeq !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    console.log("Server error occurred", error);
                    self.clearPlotAssets();
                    self.errorMessage = self.$t("globals.errors.request_general");
                    self.loadingPlot = false;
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
    min-width: 0;
}

.varimp-controls-bar {
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 12px;
    margin-bottom: 12px;
    box-sizing: border-box;
}

.varimp-controls-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr)) auto;
    gap: 8px 10px;
    align-items: end;
}

.varimp-control-field {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.varimp-control-label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #475569;
    line-height: 1.2;
    margin-bottom: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.varimp-control-input {
    width: 100%;
    min-width: 0;

    /deep/ .el-input__inner {
        height: 32px;
        line-height: 32px;
        padding-left: 8px;
        padding-right: 26px;
        font-size: 12px;
        border-radius: 6px;
    }

    /deep/ .el-input__suffix {
        right: 3px;
    }

    /deep/ .el-input-number__increase,
    /deep/ .el-input-number__decrease {
        width: 22px;
        line-height: 15px;
    }
}

.varimp-control-action {
    display: flex;
    align-items: flex-end;
    min-width: 0;

    .varimp-redraw-btn {
        height: 32px;
        padding: 0 14px;
        border-radius: 6px;
        font-weight: 600;
        white-space: nowrap;
    }
}

.plot-stale-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
}

.stale-selection-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

@media only screen and (max-width: 991px) {
    .varimp-controls-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .varimp-control-action .varimp-redraw-btn {
        width: 100%;
    }
}

@media only screen and (max-width: 767px) {
    .varimp-controls-bar {
        padding: 10px;
    }

    .varimp-controls-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
    }

    .varimp-control-action {
        grid-column: 1 / -1;
        margin-top: 2px;

        .varimp-redraw-btn {
            width: 100%;
        }
    }
}
</style>
