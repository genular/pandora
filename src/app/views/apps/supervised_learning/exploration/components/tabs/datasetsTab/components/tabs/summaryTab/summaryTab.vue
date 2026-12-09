<template>
    <div class="summaryTab-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16">
                <el-col :span="24">
                    <plot-viewer
                        :src="boxplotUrl"
                        title="Comparison of model performance measurements"
                        filename="summaryTab_boxplot"
                        alt="Comparison of model performance measurements boxplot"
                        :loading="loading"
                        loading-text="Rendering model comparison boxplot..."
                        :show-svg-download="hasBoxplotSvg"
                        :cached="isPlotCached"
                        :cached-at="plotCachedAt"
                        :error-message="errorMessage"
                        empty-title="No comparison plot available"
                        :empty-description="minRequiredModels === 1 ? 'Select at least one valid model to render survival model summary metrics.' : 'Select at least two valid models to compare resampling performance distributions.'"
                        :show-empty-action="selectedModelsIDs.length >= minRequiredModels"
                        empty-action-text="Reload plot"
                        @cancel="cancelSummaryRequest"
                        @generate="handleFetchSummaryPlots"
                        @rerender="redrawImage(true)"
                        @download-svg="downloadPlotImage('boxplot')"
                    ></plot-viewer>
                </el-col>
            </el-row>
            <el-row type="flex" align="top" :gutter="16" class="is-responsive-wrap summary-details-row">
                <el-col :xs="24" :md="differencesColSpan" v-if="summaryInfo.differences">
                    <div class="summary-section-header">
                        <span class="summary-section-title">Performance measurements</span>
                        <el-button size="mini" round type="success" icon="el-icon-document-copy" title="Copy to clipboard" @click="copyToClipboard(summaryInfo.differences, $event)"></el-button>
                    </div>
                    <div ref="differencesOutput" class="code-output" @scroll.passive="onSummaryScroll">
                        <div class="highlight_code">{{ summaryInfo.differences }}</div>
                    </div>
                </el-col>
                <el-col :xs="24" :md="summaryColSpan" v-if="summaryInfo.summary">
                    <div class="summary-section-header">
                        <span class="summary-section-title">Model fitting result summaries</span>
                        <el-button size="mini" round type="success" icon="el-icon-document-copy" title="Copy to clipboard" @click="copyToClipboard(summaryInfo.summary, $event)"></el-button>
                    </div>
                    <div ref="summaryOutput" class="code-output" @scroll.passive="onSummaryScroll">
                        <div class="highlight_code">{{ summaryInfo.summary }}</div>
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
import axios from "axios";
import { fetchGraphSummary } from "@/api/plots";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, decodeBase64Utf8, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache } from "@/utils/plotCache";

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function arraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function (v) {
            return String(v);
        })
        .join(",");
}

var EMPTY_INFO = Object.freeze({
    summary: "",
    differences: "",
});

export default {
    name: "summaryTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
    },
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        jobDetailsData: {
            type: Object,
            default: function () {
                return {};
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        }
    },
    data() {
        return {
            loading: false,
            boxplotUrl: "",
            hasBoxplotSvg: false,
            isPlotCached: false,
            plotCachedAt: 0,
            errorMessage: "",
            summaryInfo: EMPTY_INFO,
        };
    },
    computed: {
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID) || 0;
        },
        differencesColSpan() {
            // If there is no summary, expand to full width
            return this.summaryInfo.summary ? 12 : 24;
        },
        summaryColSpan() {
            // If there are no differences, expand to full width
            return this.summaryInfo.differences ? 12 : 24;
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
            },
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
            }
        },
        minRequiredModels() {
            return this.outcomeMode === "survival" ? 1 : 2;
        }
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._cancelSource = null;
        this._reqSeq = 0;
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._savedScrollState = { differencesScrollTop: 0, summaryScrollTop: 0 };
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedPersistScroll = debounce(() => {
            this.persistSummaryState();
        }, 150);
        this._debouncedFetch = debounce(() => {
            if (!this._isViewActive || this.isTabDisabled || this.selectedModelsIDs.length < this.minRequiredModels) {
                this._isDirty = true;
                return;
            }
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        }, 250);
        this.hydrateSummaryState();
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.isTabDisabled === false && this.selectedModelsIDs.length >= this.minRequiredModels) {
            if (this._isViewActive) {
                this.handleFetchSummaryPlots();
            } else {
                this._isDirty = true;
            }
        }
    },
    activated() {
        this._isViewActive = true;
        if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length >= this.minRequiredModels) {
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        } else {
            this.restoreSummaryScroll();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        if (this._debouncedPersistScroll && typeof this._debouncedPersistScroll.clear === "function") {
            this._debouncedPersistScroll.clear();
        }
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = null;
    },
    methods: {
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":summary";
        },
        hydrateSummaryState() {
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var clean = saved && typeof saved === "object" ? sanitizeScalarObject(saved) : {};
            this._savedScrollState = {
                differencesScrollTop: typeof clean.differencesScrollTop === "number" && clean.differencesScrollTop > 0 ? clean.differencesScrollTop : 0,
                summaryScrollTop: typeof clean.summaryScrollTop === "number" && clean.summaryScrollTop > 0 ? clean.summaryScrollTop : 0,
            };
        },
        persistSummaryState() {
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var diffEl = this.$refs.differencesOutput;
            var sumEl = this.$refs.summaryOutput;
            var diffTop = diffEl ? Math.max(0, Math.round(diffEl.scrollTop || 0)) : this._savedScrollState.differencesScrollTop;
            var sumTop = sumEl ? Math.max(0, Math.round(sumEl.scrollTop || 0)) : this._savedScrollState.summaryScrollTop;
            this._savedScrollState = {
                differencesScrollTop: diffTop,
                summaryScrollTop: sumTop,
            };
            writeSessionState(scope, sanitizeScalarObject(this._savedScrollState));
        },
        onSummaryScroll() {
            if (this._debouncedPersistScroll) {
                this._debouncedPersistScroll();
            }
        },
        restoreSummaryScroll() {
            var saved = this._savedScrollState;
            if (!saved || (saved.differencesScrollTop <= 0 && saved.summaryScrollTop <= 0)) {
                return;
            }
            this.$nextTick(() => {
                if (this.$refs.differencesOutput && saved.differencesScrollTop > 0) {
                    this.$refs.differencesOutput.scrollTop = saved.differencesScrollTop;
                }
                if (this.$refs.summaryOutput && saved.summaryScrollTop > 0) {
                    this.$refs.summaryOutput.scrollTop = saved.summaryScrollTop;
                }
            });
        },
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.boxplotUrl = "";
            this.hasBoxplotSvg = false;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        cancelSummaryRequest() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("Cancelled by user");
                this._cancelSource = null;
            }
            this.loading = false;
            this.$message({
                type: "info",
                message: "Plot request cancelled. Note: the single-threaded R plot server may still finish the active job in the background.",
                duration: 5000,
            });
        },
        scheduleDirtyOrRefresh() {
            if (this.isTabDisabled || this.selectedModelsIDs.length < this.minRequiredModels) {
                this._isDirty = false;
                this.clearPlotAssets();
                this.summaryInfo = EMPTY_INFO;
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this._reqSeq += 1;
                if (this._cancelSource) {
                    this._cancelSource.cancel("Tab inactive");
                    this._cancelSource = null;
                }
                this.loading = false;
                return;
            }
            this._debouncedFetch();
        },
        downloadPlotImage(imageType) {
            var svgB64 = this._svgStore ? this._svgStore[imageType] : "";
            if (!svgB64) {
                return;
            }
            var ok = downloadBase64Svg(svgB64, this.$options.name + "_" + imageType + ".svg");
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        redrawImage(forceRefresh) {
            if (!this.isTabDisabled) {
                this.handleFetchSummaryPlots(forceRefresh === true);
            }
        },
        handleFetchSummaryPlots(forceRefresh) {
            if (!this.selectedFeatureSetId || this.selectedModelsIDs.length < this.minRequiredModels) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded summary plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loading = true;
            this.errorMessage = "";

            var shouldForce = forceRefresh === true;
            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
            };
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;

            withPlotCache(
                "/plots/summary/render-plot",
                query,
                function () {
                    return fetchGraphSummary(query, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then((result) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var respData = response && response.data ? response.data.message : null;

                    this.clearPlotAssets();
                    var nextSummaryText = "";
                    var nextDiffText = "";

                    if (respData && typeof respData === "object") {
                        var keys = Object.keys(respData);
                        for (var i = 0; i < keys.length; i++) {
                            var respIndex = keys[i];
                            var respItem = respData[respIndex];
                            if (respItem && typeof respItem === "object") {
                                var subKeys = Object.keys(respItem);
                                for (var j = 0; j < subKeys.length; j++) {
                                    var subKey = subKeys[j];
                                    var encoded = respItem[subKey];
                                    if (typeof encoded === "string" && encoded.length > 0) {
                                        var decoded = decodeBase64Utf8(encoded);
                                        if (subKey === "summary") {
                                            nextSummaryText = decoded;
                                        } else if (subKey === "differences") {
                                            nextDiffText = decoded;
                                        }
                                    }
                                }
                            } else if (typeof respItem === "string" && respItem.length >= 15 && isValidPlotPayload(respItem)) {
                                if (respIndex === "boxplot_png") {
                                    this.boxplotUrl = this._blobRegistry.fromBase64(respItem, "image/png");
                                } else if (respIndex === "boxplot") {
                                    this._svgStore.boxplot = respItem;
                                    this.hasBoxplotSvg = true;
                                } else if (respIndex.slice(-4) !== "_png") {
                                    this._svgStore[respIndex] = respItem;
                                }
                            }
                        }

                        if (!this.boxplotUrl && this._svgStore.boxplot) {
                            this.boxplotUrl = this._blobRegistry.fromBase64(this._svgStore.boxplot, "image/svg+xml");
                        }
                        if (!this.boxplotUrl) {
                            this.errorMessage = "Comparison boxplot could not be generated for the selected models.";
                        }
                        this.isPlotCached = wasCached && Boolean(this.boxplotUrl);
                        this.plotCachedAt = this.isPlotCached ? cachedAt : 0;
                    } else {
                        this.errorMessage = "No summary data returned by the server.";
                    }

                    this.summaryInfo = Object.freeze({
                        summary: nextSummaryText,
                        differences: nextDiffText,
                    });
                    this.restoreSummaryScroll();
                    this.loading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this.errorMessage = this.$t("globals.errors.request_general");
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
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (active && this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length >= this.minRequiredModels) {
                this._isDirty = false;
                this.handleFetchSummaryPlots();
            }
        },
        /** Watch for model selection change (gated by active-tab dirty flag + 250ms debounce) */
        selectedModelsIDs(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastModelsSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            this.scheduleDirtyOrRefresh();
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this.hydrateSummaryState();
            this.scheduleDirtyOrRefresh();
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.scheduleDirtyOrRefresh();
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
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
</style>
