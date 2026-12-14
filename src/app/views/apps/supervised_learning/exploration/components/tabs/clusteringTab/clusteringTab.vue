<template>
    <div class="clusteringTab-container">
        <el-row v-if="tabEnabled">
            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :md="9">
                    <el-form ref="settingsForm" :model="settingsForm" class="clustering_form pandora-settings-form" :label-position="isCompact ? 'top' : 'left'" label-width="200px">
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.columns.title')">
                            <el-select
                                v-model="settingsForm.selectedColumns"
                                multiple
                                filterable
                                remote
                                default-first-option
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.columns.placeholder')"
                                :remote-method="
                                    (userInput) => {
                                        filterAvaliableColumns(userInput, 'columns');
                                    }
                                "
                                :loading="loading['columns']"
                                @focus="selectAvaliableFeaturesDisplay('columns')"
                            >
                                <el-option v-for="item in settingOptions.columns" :key="item.remapped" :label="item.original" :value="item.remapped"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.rows.title')">
                            <el-select
                                v-model="settingsForm.selectedRows"
                                multiple
                                filterable
                                remote
                                default-first-option
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.rows.placeholder')"
                                :remote-method="
                                    (userInput) => {
                                        filterAvaliableColumns(userInput, 'features');
                                    }
                                "
                                :loading="loading['features']"
                                @focus="selectAvaliableFeaturesDisplay('features')"
                            >
                                <el-option v-for="item in settingOptions.features" :key="item.remapped" :label="item.original" :value="item.remapped"></el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.remove_na')">
                            <el-checkbox v-model="settingsForm.removeNA"></el-checkbox>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.scale.label')">
                            <el-select v-model="settingsForm.scale" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.scale.placeholder')">
                                <el-option
                                    v-for="item in settingOptions.scale"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.scale.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.scale.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <!-- ["numbers", "legend", "colnames", "rownames"] -->
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.display.label')">
                            <el-checkbox-group class="checkbox_group" v-model="settingsForm.displayOptions" size="mini">
                                <el-checkbox
                                    v-for="item in settingOptions.displayOptions"
                                    :key="item.id"
                                    :label="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.display.options." + item.id) }}</span>
                                </el-checkbox>
                            </el-checkbox-group>
                        </el-form-item>

                        <el-form-item
                            v-if="settingsForm.displayOptions.indexOf('numbers') !== -1"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.numbers_size')"
                        >
                            <el-input-number
                                v-model="settingsForm.fontSizeNumbers"
                                :value="settingsForm.fontSizeNumbers"
                                :min="settingOptions.fontSizeNumbers.min"
                                :max="settingOptions.fontSizeNumbers.max"
                                :step="settingOptions.fontSizeNumbers.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item
                            v-if="settingsForm.displayOptions.indexOf('colnames') !== -1"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.colnames_size')"
                        >
                            <el-input-number
                                v-model="settingsForm.fontSizeCol"
                                :value="settingsForm.fontSizeCol"
                                :min="settingOptions.fontSizeCol.min"
                                :max="settingOptions.fontSizeCol.max"
                                :step="settingOptions.fontSizeCol.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item
                            v-if="settingsForm.displayOptions.indexOf('rownames') !== -1"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.rownames_size')"
                        >
                            <el-input-number
                                v-model="settingsForm.fontSizeRow"
                                :value="settingsForm.fontSizeRow"
                                :min="settingOptions.fontSizeRow.min"
                                :max="settingOptions.fontSizeRow.max"
                                :step="settingOptions.fontSizeRow.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.plot_width')">
                            <el-input-number
                                v-model="settingsForm.plotWidth"
                                :value="settingsForm.plotWidth"
                                :min="settingOptions.plotWidth.min"
                                :max="settingOptions.plotWidth.max"
                                :step="settingOptions.plotWidth.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.plot_ratio')">
                            <el-input-number
                                v-model="settingsForm.plotRatio"
                                :value="settingsForm.plotRatio"
                                :min="settingOptions.plotRatio.min"
                                :max="settingOptions.plotRatio.max"
                                :step="settingOptions.plotRatio.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_distance.label')">
                            <el-select
                                v-model="settingsForm.clustDistance"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_distance.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.clustDistance"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_distance.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_distance.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_method.label')">
                            <el-select
                                v-model="settingsForm.clustLinkage"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_method.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.clustLinkage"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.clust_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.tree_ordering.label')">
                            <el-select
                                v-model="settingsForm.clustOrdering"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.tree_ordering.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.clustOrdering"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.tree_ordering.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.tree_ordering.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.form.font_size')">
                            <el-input-number
                                v-model="settingsForm.fontSizeGeneral"
                                :value="settingsForm.fontSizeGeneral"
                                :min="settingOptions.fontSizeGeneral.min"
                                :max="settingOptions.fontSizeGeneral.max"
                                :step="settingOptions.fontSizeGeneral.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item label="">
                            <el-button type="danger" size="mini" icon="el-icon-picture-outline" @click="redrawImage" round>
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.buttons.plot_image") }}
                            </el-button>
                        </el-form-item>
                    </el-form>
                </el-col>
                <el-col :xs="24" :md="15" class="correlation-svg-container plot-image-wrapper">
                    <plot-viewer
                        stage="exploration"
                        :src="renderedImage"
                        :png-base64="hasValidPlot ? renderedPngBase64 : ''"
                        :svg-base64="hasValidPlot ? renderedSvgBase64 : ''"
                        :svg-hash="hasValidPlot ? renderedSvgHash : ''"
                        :show-svg-download="Boolean(hasValidPlot && (renderedHasSvg || renderedSvgBase64 || renderedSvgHash))"
                        :show-png-download="Boolean(hasValidPlot)"
                        :show-pin-action="Boolean(hasValidPlot)"
                        :filename="plotFilename"
                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.plot.title')"
                        :loading="loadingPlot"
                        :loading-text="$t('globals.page_loading')"
                        :cancelable="false"
                        empty-icon="el-icon-s-grid"
                        :show-empty-action="true"
                        :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.clusteringTab.buttons.plot_image')"
                        @generate="redrawImage"
                        @download-svg="downloadPlotImage"
                        @download-png="downloadPngImage"
                    />
                </el-col>
            </el-row>
        </el-row>
        <!-- ELSE if Tab is DISABLED -->
        <el-row v-else>
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.title')"
                    :description="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.description')"
                    type="warning"
                    style="margin-top: 20px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
    </div>
</template>

<script>
import { resamplesFeaturesSuggest as ApiGetResamplesFeaturesSuggest } from "@/api/backend";
import { fetchHeatmapImage } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import {
    createBlobRegistry,
    decodeBase64Utf8,
    downloadBase64Png,
    downloadPlotSvgAsset,
    downloadTextBlob,
    downloadUrlAsFile,
    getRegisteredBlobEntry,
    resolvePlotMediaSlot,
    stripBase64Prefix,
} from "@/utils/plotMedia";

import { debounce } from "@/utils/helpers";
import responsiveMixin from "@/utils/responsiveMixin";

import line_chart_404 from "@/assets/404_images/charts/line_chart.svg";

function rasterizeSvgToPngBase64(svgText, callback) {
    if (typeof callback !== "function") {
        return;
    }
    if (typeof svgText !== "string" || !svgText.trim() || typeof document === "undefined" || typeof Image === "undefined") {
        callback("");
        return;
    }
    var markup = svgText.trim();
    var svgTagMatch = markup.match(/<svg\b[^>]*>/i);
    var fallbackW = 1000;
    var fallbackH = 800;
    if (svgTagMatch) {
        var tag = svgTagMatch[0];
        var vbMatch = tag.match(/\bviewBox\s*=\s*["']\s*[-+0-9.eE]+[,\s]+[-+0-9.eE]+[,\s]+([0-9.eE]+)[,\s]+([0-9.eE]+)\s*["']/i);
        var wMatch = tag.match(/\bwidth\s*=\s*["']\s*([0-9.]+)(px|pt|in|cm|mm)?\s*["']/i);
        var hMatch = tag.match(/\bheight\s*=\s*["']\s*([0-9.]+)(px|pt|in|cm|mm)?\s*["']/i);
        var unitScale = function (unit) {
            var u = (unit || "px").toLowerCase();
            if (u === "pt") {
                return 96 / 72;
            }
            if (u === "in") {
                return 96;
            }
            if (u === "cm") {
                return 96 / 2.54;
            }
            if (u === "mm") {
                return 96 / 25.4;
            }
            return 1;
        };
        if (wMatch && Number(wMatch[1]) > 0) {
            fallbackW = Math.round(Number(wMatch[1]) * unitScale(wMatch[2]));
        } else if (vbMatch && Number(vbMatch[1]) > 0) {
            fallbackW = Math.round(Number(vbMatch[1]));
        }
        if (hMatch && Number(hMatch[1]) > 0) {
            fallbackH = Math.round(Number(hMatch[1]) * unitScale(hMatch[2]));
        } else if (vbMatch && Number(vbMatch[2]) > 0) {
            fallbackH = Math.round(Number(vbMatch[2]));
        }
        if (!/\bxmlns\s*=/.test(tag)) {
            markup = markup.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        }
    }
    var blobUrl = "";
    var settled = false;
    var finish = function (result) {
        if (settled) {
            return;
        }
        settled = true;
        if (blobUrl) {
            try {
                URL.revokeObjectURL(blobUrl);
            } catch (e) {
                // Ignore revoke errors
            }
        }
        callback(result || "");
    };
    try {
        var blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
        blobUrl = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
            try {
                var baseW = img.naturalWidth > 0 ? img.naturalWidth : fallbackW;
                var baseH = img.naturalHeight > 0 ? img.naturalHeight : fallbackH;
                var maxDim = 4096;
                var scale = Math.min(2, maxDim / Math.max(baseW, baseH, 1));
                if (!isFinite(scale) || scale <= 0) {
                    scale = 1;
                }
                var canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(baseW * scale));
                canvas.height = Math.max(1, Math.round(baseH * scale));
                var ctx = canvas.getContext("2d");
                if (!ctx) {
                    finish("");
                    return;
                }
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                finish(canvas.toDataURL("image/png"));
            } catch (err) {
                finish("");
            }
        };
        img.onerror = function () {
            finish("");
        };
        img.src = blobUrl;
    } catch (e) {
        finish("");
    }
}

export default {
    name: "clusteringTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer: PlotViewer,
    },
    props: {
        jobDetailsData: {
            type: Object,
            default: () => ({}),
        },
    },
    data() {
        return {
            // This tab is disabled and we will enable it on initialization if there is no too much data
            tabEnabled: false,
            loadingOptions: true,
            loadingPlot: false,
            loading: {
                features: false,
                outcome: false,
                columns: false,
            },
            renderedImage: "",
            renderedImageData: "",
            renderedSvgBase64: "",
            renderedPngBase64: "",
            renderedSvgHash: "",
            renderedHasSvg: false,

            resample: [],
            settingOptions: {
                columns: [],
                features: [],
                // removeNA: false,
                scale: [{ id: "row" }, { id: "column" }, { id: "none" }],
                displayOptions: [{ id: "numbers" }, { id: "legend" }, { id: "colnames" }, { id: "rownames" }],

                plotWidth: {
                    min: 5,
                    max: 50,
                    step: 1,
                },
                plotRatio: {
                    min: 0.1,
                    max: 3,
                    step: 0.01,
                },
                clustDistance: [{ id: "correlation" }, { id: "euclidean" }, { id: "maximum" }, { id: "manhattan" }, { id: "canberra" }, { id: "binary" }, { id: "minkowski" }],
                clustLinkage: [
                    { id: "single" },
                    { id: "complete" },
                    { id: "average" },
                    { id: "mcquitty" },
                    { id: "median" },
                    { id: "centroid" },
                    { id: "ward.D2" },
                    { id: "ward.D" },
                ],
                clustOrdering: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],

                fontSizeGeneral: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeRow: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeCol: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeNumbers: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
            },
            settingsForm: {
                selectedColumns: [],
                selectedRows: [],

                removeNA: false,
                scale: "column",

                displayOptions: ["legend", "colnames", "rownames"],

                plotWidth: 20,
                plotRatio: 0.8,

                clustDistance: "correlation",
                clustLinkage: "ward.D2",
                clustOrdering: 1,

                fontSizeGeneral: 10,
                fontSizeRow: 9,
                fontSizeCol: 9,
                fontSizeNumbers: 7,
            },
        };
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._renderSeq = 0;
        this._isDestroyed = false;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this.isTabEnabled();
        this.redrawImage();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this.isTabEnabled();
        this.redrawImage();
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this._renderSeq += 1;
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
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
        hasValidPlot() {
            return Boolean(
                this.renderedImage &&
                this.renderedImage !== line_chart_404 &&
                (this.renderedHasSvg || this.renderedSvgHash || this.renderedSvgBase64 || this.renderedPngBase64 || this.renderedImage.indexOf("blob:") === 0)
            );
        },
        plotFilename() {
            return "resampleID_" + this.selectedFeatureSetId + "_clustering_plot";
        },
    },
    methods: {
        /** On user focus display first rand 50 Features in drop-down */
        selectAvaliableFeaturesDisplay(inputType) {
            if (this.settingOptions[inputType].length <= 1) {
                this.filterAvaliableColumns("", inputType);
            }
        },
        /** On user Input search available Features and suggest some results */
        filterAvaliableColumns: debounce(function (userInput, inputType) {
            this.loading[inputType] = true;
            ApiGetResamplesFeaturesSuggest({
                resampleID: this.selectedFeatureSetId,
                userInput: userInput,
                inputType: inputType,
            })
                .then((response) => {
                    if (response.data.success === true) {
                        this.settingOptions[inputType] = response.data.data;
                    }
                    this.loading[inputType] = false;
                })
                .catch((error) => {
                    this.loading[inputType] = false;
                    console.log(error);
                });
        }, 500),
        redrawImage() {
            const selectedRows = this.settingsForm.selectedRows.length;
            if (selectedRows === 0 || selectedRows > 2) {
                if (this.tabEnabled === true) {
                    this.handleFetchHeatmapImage();
                }
            } else {
                console.log("Please select more than 2 rows to cluster");
            }
        },
        downloadPlotImage() {
            if (!this.hasValidPlot) {
                return;
            }
            var self = this;
            if (this.renderedSvgHash || this.renderedSvgBase64) {
                downloadPlotSvgAsset(this.renderedSvgHash || this.renderedSvgBase64, this.plotFilename).then(function (ok) {
                    if (!ok && !self._isDestroyed && self.$message) {
                        self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.messages.export_svg_error"));
                    }
                });
                return;
            }
            if (this.renderedImageData) {
                if (!downloadTextBlob(this.renderedImageData, this.plotFilename + ".svg", "image/svg+xml;charset=utf-8") && this.$message) {
                    this.$message.error(this.$t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.messages.export_svg_error"));
                }
            }
        },
        downloadPngImage() {
            if (!this.hasValidPlot) {
                return;
            }
            var outName = this.plotFilename + ".png";
            if (this.renderedPngBase64) {
                downloadBase64Png(this.renderedPngBase64, outName);
                return;
            }
            var regEntry = getRegisteredBlobEntry(this.renderedImage);
            if (regEntry && regEntry.blob && String(regEntry.mimeType || "").toLowerCase().indexOf("png") !== -1) {
                downloadUrlAsFile(this.renderedImage, outName);
                return;
            }
            if (this.renderedImageData) {
                var self = this;
                rasterizeSvgToPngBase64(this.renderedImageData, function (pngDataUrl) {
                    if (pngDataUrl) {
                        if (!self._isDestroyed) {
                            self.renderedPngBase64 = stripBase64Prefix(pngDataUrl);
                        }
                        downloadBase64Png(pngDataUrl, outName);
                    } else if (self.$message) {
                        self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.clusteringTab.messages.export_png_error"));
                    }
                });
            } else if (this.renderedImage) {
                downloadUrlAsFile(this.renderedImage, outName);
            }
        },
        handleFetchHeatmapImage() {
            var self = this;
            var seq = (this._renderSeq || 0) + 1;
            this._renderSeq = seq;
            this.loadingPlot = true;
            this.renderedImageData = "";
            this.renderedSvgBase64 = "";
            this.renderedPngBase64 = "";
            this.renderedSvgHash = "";
            this.renderedHasSvg = false;
            fetchHeatmapImage({
                resampleID: this.selectedFeatureSetId,
                settings: this.settingsForm,
            })
                .then(function (response) {
                    if (self._isDestroyed || seq !== self._renderSeq) {
                        return;
                    }
                    var data = response && response.data ? response.data : null;
                    if (!data || data.status !== true) {
                        self.renderedImage = line_chart_404;
                        self.loadingPlot = false;
                        return;
                    }
                    var nextRegistry = createBlobRegistry();
                    return resolvePlotMediaSlot(data.image, data.svg, nextRegistry).then(function (slot) {
                        if (self._isDestroyed || seq !== self._renderSeq) {
                            nextRegistry.revokeAll();
                            return;
                        }
                        if (slot.isRef) {
                            if (self._blobRegistry) {
                                self._blobRegistry.revokeAll(450);
                            }
                            self._blobRegistry = nextRegistry;
                            self.renderedImage = slot.url || line_chart_404;
                            self.renderedSvgHash = slot.svgHash || "";
                            self.renderedHasSvg = Boolean(slot.hasSvg);
                            self.loadingPlot = false;
                            return;
                        }
                        nextRegistry.revokeAll();
                        var rawImage = typeof data.image === "string" ? data.image : "";
                        var cleanB64 = stripBase64Prefix(rawImage);
                        if (cleanB64 && (rawImage.indexOf("data:image/png") === 0 || cleanB64.indexOf("iVBORw0KGgo") === 0)) {
                            self.renderedPngBase64 = cleanB64;
                            self.renderedImage = "data:image/png;base64," + cleanB64;
                            if (typeof data.svg === "string" && data.svg) {
                                var cleanSvg = stripBase64Prefix(data.svg);
                                self.renderedSvgBase64 = cleanSvg;
                                self.renderedImageData = decodeBase64Utf8(cleanSvg);
                                self.renderedHasSvg = true;
                            }
                        } else if (cleanB64) {
                            var decoded = decodeBase64Utf8(cleanB64);
                            if (decoded.length < 15) {
                                self.renderedImage = line_chart_404;
                            } else {
                                self.renderedImageData = decoded;
                                self.renderedSvgBase64 = cleanB64;
                                self.renderedHasSvg = true;
                                self.renderedImage = "data:image/svg+xml;base64," + cleanB64;
                                rasterizeSvgToPngBase64(decoded, function (pngDataUrl) {
                                    if (!self._isDestroyed && seq === self._renderSeq && pngDataUrl) {
                                        self.renderedPngBase64 = stripBase64Prefix(pngDataUrl);
                                    }
                                });
                            }
                        } else {
                            self.renderedImage = line_chart_404;
                        }
                        self.loadingPlot = false;
                    });
                })
                .catch(function (error) {
                    if (self._isDestroyed || seq !== self._renderSeq) {
                        return;
                    }
                    console.log("Server error:", error);
                    self.renderedImage = line_chart_404;
                    self.loadingPlot = false;
                });
        },
        isTabEnabled() {
            const featureSet = this.jobDetailsData.resamplesList.find((obj) => {
                return obj.resampleID === this.selectedFeatureSetId;
            });

            if (typeof featureSet !== "undefined") {
                if (featureSet.featuresTotal > 2) {
                    this.tabEnabled = true;
                    if (this.renderedImage === "") {
                        this.handleFetchHeatmapImage();
                    }
                } else {
                    this.tabEnabled = false;
                    this.loadingPlot = false;
                }
            } else {
                this.tabEnabled = false;
                this.loadingPlot = false;
                this.activeTabName = "datasetsTab";
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.clustering_form {
    /deep/ .el-form-item {
        margin-bottom: 8px;
        .checkbox_group {
            display: flex;
            flex-wrap: wrap;
            gap: 6px 12px;
            .el-checkbox {
                margin-left: 0;
                margin-right: 0;
                min-width: 100px;
            }
        }
        label {
            color: #333333;
            font-weight: 500;
        }
    }
}
</style>
