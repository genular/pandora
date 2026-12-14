<template>
    <div class="correlationTab-container">
        <el-row v-if="tabEnabled">
            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :md="9">
                    <el-form class="corrolation-form pandora-settings-form" ref="settingsForm" :model="settingsForm" :label-position="isCompact ? 'top' : 'left'" label-width="200px">
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.correlation_method.label')">
                            <el-select
                                v-model="settingsForm.correlation_method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.correlation_method.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.correlation_method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.correlation_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.correlation_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.na_action.label')">
                            <el-select v-model="settingsForm.na_action" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.na_action.placeholder')">
                                <el-option
                                    v-for="item in settingOptions.na_action"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.na_action.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.na_action.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item
                            v-if="settingsForm.confidence.enable === false"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method.label')"
                        >
                            <el-select
                                v-model="settingsForm.plot_method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.plot_method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item
                            v-if="settingsForm.plot_method === 'mixed' && settingsForm.confidence.enable === false"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.lower_method.label')"
                        >
                            <el-select
                                v-model="settingsForm.plot_method_mixed.lower_method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.lower_method.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.plot_method_mixed.lower_method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.lower_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item
                            v-if="settingsForm.plot_method === 'mixed' && settingsForm.confidence.enable === false"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.upper_method.label')"
                        >
                            <el-select
                                v-model="settingsForm.plot_method_mixed.upper_method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.upper_method.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.plot_method_mixed.upper_method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_method_mixed.upper_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item v-if="settingsForm.plot_method !== 'mixed'" :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_type.label')">
                            <el-select v-model="settingsForm.plot_type" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_type.placeholder')">
                                <el-option
                                    v-for="item in settingOptions.plot_type"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_type.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.plot_type.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation.label')">
                            <el-select
                                v-model="settingsForm.reorder_correlation"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.reorder_correlation"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item
                            v-if="settingsForm.reorder_correlation === 'hclust'"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')"
                        >
                            <el-select
                                v-model="settingsForm.reorder_correlation_hclust.method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation_hclust.method.label')"
                            >
                                <el-option
                                    v-for="item in settingOptions.reorder_correlation_hclust.method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation_hclust.method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item
                            v-if="settingsForm.reorder_correlation === 'hclust'"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.reorder_correlation_hclust.number_of_rectangles')"
                        >
                            <el-input-number v-model="settingsForm.reorder_correlation_hclust.number_of_rectangles" :min="1"></el-input-number>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.text_size')">
                            <el-input-number
                                v-model="settingsForm.text_size.value"
                                :value="settingsForm.text_size.value"
                                :min="settingOptions.text_size.min"
                                :max="settingOptions.text_size.max"
                                :step="settingOptions.text_size.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.enable')">
                            <el-checkbox v-model="settingsForm.significance.enable"></el-checkbox>
                        </el-form-item>
                        <el-form-item
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.level')"
                            v-if="settingsForm.significance.enable === true"
                        >
                            <el-input-number
                                v-model="settingsForm.significance.level.value"
                                :value="settingsForm.significance.level.value"
                                :min="settingOptions.significance.level.min"
                                :max="settingOptions.significance.level.max"
                                :step="settingOptions.significance.level.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.insignificant_action.label')"
                            v-if="settingsForm.significance.enable === true"
                        >
                            <el-select
                                v-model="settingsForm.significance.insignificant_action"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.insignificant_action.placeholder')"
                            >
                                <el-option
                                    v-for="item in settingOptions.significance.insignificant_action"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.insignificant_action.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.significance.insignificant_action.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>

                        <el-form-item
                            v-if="settingsForm.significance.enable === true"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.adjust_p_value')"
                        >
                            <el-checkbox v-model="settingsForm.significance.adjust_p_value"></el-checkbox>
                        </el-form-item>

                        <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.enable')">
                            <el-checkbox v-model="settingsForm.confidence.enable"></el-checkbox>
                        </el-form-item>
                        <el-form-item
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.level')"
                            v-if="settingsForm.confidence.enable === true"
                        >
                            <el-input-number
                                v-model="settingsForm.confidence.level.value"
                                :min="settingOptions.confidence.level.min"
                                :max="settingOptions.confidence.level.max"
                                :step="settingOptions.confidence.level.step"
                                controls-position="right"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.ploting_method.label')"
                            v-if="settingsForm.confidence.enable === true"
                        >
                            <el-select
                                v-model="settingsForm.confidence.ploting_method"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.ploting_method.placeholder')"
                            >
                                <el-option
                                    v-for="(item, index) in settingOptions.confidence.ploting_method"
                                    :key="item.id"
                                    :label="$t(['views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.ploting_method.options.', item.id].join(''))"
                                    :value="item.id"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.form.confidence.ploting_method.options." + item.id) }}</span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item>
                            <el-button type="danger" round @click="redrawImage">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.buttons.plot_image") }}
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
                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.plot.title')"
                        :loading="loadingPlot"
                        :loading-text="$t('globals.page_loading')"
                        :cancelable="false"
                        empty-icon="el-icon-s-operation"
                        :show-empty-action="true"
                        :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.buttons.plot_image')"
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
import { fetchCorrPlotImage } from "@/api/plots";
import { md5String } from "@/utils";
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
    name: "correlationTab",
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
            loadingPlot: true,
            renderedImage: "",
            renderedImageData: "",
            renderedSvgBase64: "",
            renderedPngBase64: "",
            renderedSvgHash: "",
            renderedHasSvg: false,
            settingOptions: {
                correlation_method: [{ id: "pearson" }, { id: "kendall" }, { id: "spearman" }],
                na_action: [{ id: "everything" }, { id: "all.obs" }, { id: "complete.obs" }, { id: "na.or.complete" }, { id: "pairwise.complete.obs" }],
                plot_method: [{ id: "mixed" }, { id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                plot_method_mixed: {
                    lower_method: [{ id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                    upper_method: [{ id: "circle" }, { id: "square" }, { id: "ellipse" }, { id: "number" }, { id: "shade" }, { id: "color" }, { id: "pie" }],
                },
                plot_type: [{ id: "full" }, { id: "lower" }, { id: "upper" }],
                reorder_correlation: [{ id: "original" }, { id: "AOE" }, { id: "FPC" }, { id: "hclust" }, { id: "alphabet" }],
                reorder_correlation_hclust: {
                    method: [
                        { id: "complete" },
                        { id: "ward" },
                        { id: "ward.D" },
                        { id: "ward.D2" },
                        { id: "single" },
                        { id: "average" },
                        { id: "mcquitty" },
                        { id: "median" },
                        { id: "centroid" },
                    ],
                    number_of_rectangles: 3,
                },
                text_size: {
                    min: 0.2,
                    max: 3,
                    step: 0.2,
                },
                significance: {
                    level: {
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                    insignificant_action: [{ id: "pch" }, { id: "p-value" }, { id: "blank" }, { id: "n" }],
                },
                confidence: {
                    ploting_method: [{ id: "square" }, { id: "circle" }, { id: "rect" }],
                    level: {
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                },
            },
            settingsForm: {
                correlation_method: "pearson",
                na_action: "everything",
                // Only if confidence.enable is false
                plot_method: "circle",
                plot_method_mixed: {
                    lower_method: "circle",
                    upper_method: "circle",
                },
                // Only if plot_method is not mixed
                plot_type: "full",
                reorder_correlation: "original",
                reorder_correlation_hclust: {
                    method: "complete",
                    number_of_rectangles: 3,
                },
                text_size: {
                    value: 0.4,
                    min: 0.2,
                    max: 3,
                    step: 0.2,
                },
                significance: {
                    enable: false,
                    adjust_p_value: false,
                    level: {
                        value: 0.05,
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                    insignificant_action: "pch",
                },
                confidence: {
                    enable: false,
                    ploting_method: "square",
                    level: {
                        value: 0.95,
                        min: 0,
                        max: 1,
                        step: 0.05,
                    },
                },
            },
        };
    },
    computed: {
        activeTabName: {
            get() {
                return this.$store.getters.pandoraExplorationActiveTabName;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationnActiveTabName", value);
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
        hasValidPlot() {
            return Boolean(
                this.renderedImage &&
                this.renderedImage !== line_chart_404 &&
                (this.renderedHasSvg || this.renderedSvgHash || this.renderedSvgBase64 || this.renderedPngBase64 || this.renderedImage.indexOf("blob:") === 0)
            );
        },
        plotFilename() {
            return "resampleID_" + this.selectedFeatureSetId + "_correlation_plot";
        },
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
    methods: {
        redrawImage() {
            console.log(this.tabEnabled);
            if (this.tabEnabled === true) {
                this.handleFetchCorrPlotImage();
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
                        self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.messages.export_svg_error"));
                    }
                });
                return;
            }
            if (this.renderedImageData) {
                if (!downloadTextBlob(this.renderedImageData, this.plotFilename + ".svg", "image/svg+xml;charset=utf-8") && this.$message) {
                    this.$message.error(this.$t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.messages.export_svg_error"));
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
                        self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.messages.export_png_error"));
                    }
                });
            } else if (this.renderedImage) {
                downloadUrlAsFile(this.renderedImage, outName);
            }
        },
        handleFetchCorrPlotImage() {
            var self = this;
            var seq = (this._renderSeq || 0) + 1;
            this._renderSeq = seq;
            this.loadingPlot = true;
            this.renderedImageData = "";
            this.renderedSvgBase64 = "";
            this.renderedPngBase64 = "";
            this.renderedSvgHash = "";
            this.renderedHasSvg = false;

            fetchCorrPlotImage({ resampleID: this.selectedFeatureSetId, settings: this.settingsForm })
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
                console.log(featureSet.featuresTotal);

                if (featureSet.featuresTotal < 250 && featureSet.featuresTotal > 2) {
                    this.tabEnabled = true;
                    if (this.renderedImage === "") {
                        this.handleFetchCorrPlotImage();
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
.corrolation-form {
    /deep/ .el-form-item {
        margin-bottom: 8px;
        label {
            color: #333333;
            font-weight: 500;
        }
    }
}
</style>
