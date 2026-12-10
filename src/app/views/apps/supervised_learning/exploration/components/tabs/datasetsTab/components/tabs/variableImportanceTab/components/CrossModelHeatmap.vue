<template>
    <div class="cross-model-heatmap-card">
        <div class="cm-header">
            <div class="cm-title-wrap">
                <span class="cm-live-dot" aria-hidden="true"></span>
                <span class="cm-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.title") }}</span>
                <span class="cm-sub">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.subtitle") }}</span>
            </div>
            <div class="cm-actions">
                <el-button
                    size="mini"
                    plain
                    icon="el-icon-download"
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.svg_title')"
                    :disabled="!hasData"
                    @click="exportSvg"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.svg") }}
                </el-button>
                <el-button
                    size="mini"
                    plain
                    :type="isPinned ? 'success' : ''"
                    :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                    :disabled="!hasData"
                    @click="togglePin"
                >
                    {{ isPinned ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.pin") }}
                </el-button>
            </div>
        </div>
        <div ref="canvas" class="cm-canvas" :style="{ height: canvasHeight }"></div>
    </div>
</template>

<script>
import echarts from "@/utils/echartsCore";
import { triggerBlobDownload } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    pinFigure,
    unpinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export default {
    name: "CrossModelHeatmap",
    props: {
        matrix: {
            type: Object,
            default: null
        },
        queueId: {
            type: [Number, String],
            default: ""
        },
        resampleId: {
            type: [Number, String],
            default: ""
        }
    },
    data: function() {
        return {
            hasData: false,
            packTick: 0
        };
    },
    computed: {
        featureList: function() {
            return this.matrix && Array.isArray(this.matrix.features) ? this.matrix.features : [];
        },
        modelList: function() {
            return this.matrix && Array.isArray(this.matrix.models) ? this.matrix.models : [];
        },
        canvasHeight: function() {
            var n = this.featureList.length || 6;
            var px = Math.max(300, Math.min(760, n * 28 + 115));
            return px + "px";
        },
        pinSignature: function() {
            return [
                "varimp_cm_heatmap",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.modelList.join(","),
                String(this.featureList.length)
            ].join("|");
        },
        isPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinSignature);
        }
    },
    watch: {
        matrix: function() {
            this.scheduleRender();
        },
        "$i18n.locale": function() {
            this.scheduleRender();
        }
    },
    mounted: function() {
        var self = this;
        this._chart = null;
        this._lastOpt = null;
        this._unsub = subscribeFigurePack(function() {
            self.packTick += 1;
        });
        initFigurePack();
        this._onResize = function() {
            if (self._chart) {
                try {
                    self._chart.resize();
                } catch (e) {
                    // ignore resize race
                }
            }
        };
        window.addEventListener("resize", this._onResize);
        if (typeof ResizeObserver !== "undefined" && this.$el) {
            this._ro = new ResizeObserver(this._onResize);
            this._ro.observe(this.$el);
        }
        this.scheduleRender();
    },
    beforeDestroy: function() {
        if (this._unsub) {
            this._unsub();
            this._unsub = null;
        }
        if (this._onResize) {
            window.removeEventListener("resize", this._onResize);
        }
        if (this._ro) {
            this._ro.disconnect();
            this._ro = null;
        }
        if (this._chart) {
            try {
                this._chart.dispose();
            } catch (e) {
                // ignore dispose race
            }
            this._chart = null;
        }
    },
    methods: {
        scheduleRender: function() {
            var self = this;
            this.$nextTick(function() {
                self.renderChart();
            });
        },
        renderChart: function() {
            var el = this.$refs.canvas;
            if (!el) return;
            if (!this._chart) {
                this._chart = echarts.init(el, null, { renderer: "canvas" });
            }
            this._chart.off("click");
            if (!this.matrix || this.featureList.length === 0 || this.modelList.length === 0) {
                this._chart.clear();
                this.hasData = false;
                return;
            }

            var models = this.modelList;
            var feats = this.featureList;
            var rems = Array.isArray(this.matrix.featureRemapped) ? this.matrix.featureRemapped : feats;
            var rawCells = Array.isArray(this.matrix.cells) ? this.matrix.cells : [];

            var cellData = [];
            for (var i = 0; i < rawCells.length; i++) {
                var c = rawCells[i];
                if (!Array.isArray(c) || c.length < 3) continue;
                var mi = Number(c[0]) || 0;
                var fi = Number(c[1]) || 0;
                var sp = Number(c[2]) || 0;
                var rk = c.length >= 4 ? Number(c[3]) || 0 : 0;
                cellData.push({
                    value: [mi, fi, sp],
                    rank: rk,
                    remapped: rems[fi] || feats[fi] || "",
                    featureLabel: feats[fi] || "",
                    modelLabel: models[mi] || ""
                });
            }

            var self = this;
            var modelLabelTxt = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.tooltip_model");
            var importanceLabelTxt = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.tooltip_importance");
            var ctaTxt = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.tooltip_cta");
            var showCellText = feats.length <= 22 && models.length <= 8;
            var opt = {
                backgroundColor: "#ffffff",
                grid: { left: 175, right: 64, top: 24, bottom: 46 },
                tooltip: {
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var d = (params && params.data) || {};
                        var val = Array.isArray(d.value) ? d.value[2] : 0;
                        var rankSuffix = d.rank
                            ? " " + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.tooltip_rank", { rank: d.rank }))
                            : "";
                        return (
                            "<strong>" +
                            escapeHtml(d.featureLabel) +
                            "</strong><br/>" +
                            escapeHtml(modelLabelTxt) +
                            " <strong>" +
                            escapeHtml(d.modelLabel) +
                            "</strong><br/>" +
                            escapeHtml(importanceLabelTxt) +
                            " <strong>" +
                            escapeHtml(Number(val).toFixed(1)) +
                            "</strong>" +
                            rankSuffix +
                            "<br/><span style='color:#93c5fd'>" +
                            escapeHtml(ctaTxt) +
                            "</span>"
                        );
                    }
                },
                xAxis: {
                    type: "category",
                    data: models,
                    axisLabel: { color: "#0f172a", fontWeight: "bold", fontSize: 11.5, rotate: models.length > 4 ? 18 : 0 },
                    splitArea: { show: true }
                },
                yAxis: {
                    type: "category",
                    inverse: true,
                    data: feats,
                    axisLabel: { width: 162, overflow: "truncate", color: "#1e293b", fontWeight: 600, fontSize: 11.5 }
                },
                visualMap: {
                    dimension: 2,
                    min: 0,
                    max: 100,
                    calculable: true,
                    orient: "vertical",
                    right: 4,
                    top: "center",
                    itemHeight: 140,
                    inRange: {
                        color: ["#f8fafc", "#dbeafe", "#60a5fa", "#2563eb", "#1e3a8a"]
                    }
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.series_name"),
                        type: "heatmap",
                        data: cellData,
                        label: {
                            show: showCellText,
                            fontSize: 10.5,
                            fontWeight: 600,
                            formatter: function(p) {
                                var v = p && p.value ? Number(p.value[2]) : 0;
                                return isFinite(v) ? Math.round(v) + "%" : "";
                            }
                        },
                        itemStyle: {
                            borderColor: "#ffffff",
                            borderWidth: 1.5
                        },
                        emphasis: {
                            itemStyle: {
                                borderColor: "#0f172a",
                                borderWidth: 2
                            }
                        }
                    }
                ]
            };

            this._lastOpt = opt;
            this._chart.setOption(opt, true);
            this._chart.resize();
            this._chart.on("click", function(params) {
                var d = params && params.data;
                if (d && d.remapped) {
                    self.$emit("explain-feature", d.remapped);
                }
            });
            this.hasData = cellData.length > 0;
        },
        buildSvg: function() {
            if (!this._lastOpt) return "";
            var h = Math.max(420, (this.featureList.length || 8) * 28 + 130);
            return renderEchartsOptionToSvg(echarts, this._lastOpt, 980, h);
        },
        exportSvg: function() {
            var svg = this.buildSvg();
            if (!svg) return;
            triggerBlobDownload(
                new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
                "pandora_cross_model_importance_r" + String(this.resampleId || 0) + ".svg"
            );
        },
        togglePin: function() {
            var self = this;
            if (this.isPinned) {
                unpinFigure(this.pinSignature).then(function() {
                    self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.unpinned_info"));
                });
                return;
            }
            var svg = this.buildSvg();
            if (!svg) return;
            pinFigure({
                signature: this.pinSignature,
                stage: "exploration_varimp",
                title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.pin_title"),
                subtitle: this.modelList.join(" · "),
                svgText: svg,
                caption: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.pin_caption")
            }).then(function() {
                self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap.pinned_success"));
            });
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.cross-model-heatmap-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 12px;
}

.cm-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding-bottom: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid #f1f5f9;
}

.cm-title-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 7px;
}

.cm-live-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #2563eb;
}

.cm-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.cm-sub {
    font-size: 11.5px;
    color: #64748b;
}

.cm-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.cm-canvas {
    width: 100%;
    min-height: 300px;
}
</style>
