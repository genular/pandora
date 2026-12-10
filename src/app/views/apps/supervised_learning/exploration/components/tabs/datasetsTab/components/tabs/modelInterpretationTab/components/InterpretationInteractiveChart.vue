<template>
    <div class="interp-interactive-card">
        <!-- Micro-toolbar: Interactive Layer Toggles + Export SVG + Pin to Figure Pack -->
        <div class="interactive-stage-header">
            <div class="stage-title-wrap">
                <span class="stage-live-dot" aria-hidden="true"></span>
                <span class="stage-title-text">{{ chartTitle }}</span>
                <span v-if="chartSubtitle" class="stage-subtitle-text">{{ chartSubtitle }}</span>
            </div>

            <div class="stage-layer-controls">
                <!-- Mode 1 Instant Client-Side Layer Toggles (Mean Curve / ICE-Only / IQR / LOESS Trend / Rug) -->
                <template v-if="activeMode === 'effects' && !compareModels">
                    <el-checkbox v-model="showMeanCurve" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_mean_curve") }}</el-checkbox>
                    <el-checkbox v-if="effectType !== 'ale_1d'" v-model="showIceLines" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_ice_lines") }}</el-checkbox>
                    <span v-if="effectType !== 'ale_1d'" class="layer-toggle-item">
                        <el-checkbox v-model="showIqrBand" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_iqr_band") }}</el-checkbox>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_iqr_band')"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_iqr_help')"
                            :max-width="290"
                            placement="top"
                        ></help-tooltip>
                    </span>
                    <span class="layer-toggle-item">
                        <el-checkbox v-model="showLoessTrend" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_loess_trend") }}</el-checkbox>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_loess_trend')"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_loess_help')"
                            :max-width="290"
                            placement="top"
                        ></help-tooltip>
                    </span>
                    <span class="layer-toggle-item">
                        <el-checkbox v-model="showRugTicks" size="mini">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_rug") }}</el-checkbox>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_rug')"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_rug_help')"
                            :max-width="290"
                            placement="top"
                        ></help-tooltip>
                    </span>
                </template>

                <!-- Mode 2 Screening Toggle + Convex-Hull Extrapolation Mask + Sample Overlay -->
                <template v-if="activeMode === 'interactions'">
                    <span class="layer-toggle-item">
                        <el-radio-group v-model="hStatScope" size="mini">
                            <el-radio-button :label="'overall'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.h_stat_overall") }}</el-radio-button>
                            <el-radio-button :label="'pairwise'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.h_stat_pairwise") }}</el-radio-button>
                        </el-radio-group>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.h_stat_help_title')"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.h_stat_help')"
                            :max-width="330"
                            placement="top"
                        ></help-tooltip>
                    </span>
                    <span class="layer-toggle-item">
                        <el-checkbox v-model="maskConvexHull" size="mini">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_convex_hull") }}
                        </el-checkbox>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_convex_hull')"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toggle_convex_hull_help')"
                            :max-width="300"
                            placement="top"
                        ></help-tooltip>
                    </span>
                    <el-checkbox v-model="showSurfaceSamples" size="mini">{{ $t("globals.common.samples") }}</el-checkbox>
                </template>

                <help-tooltip
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.export_svg_tooltip')"
                    :wrap-focusable="true"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-download"
                        :disabled="!hasChartData"
                        @click="handleExportInteractiveSvg"
                    >
                        SVG
                    </el-button>
                </help-tooltip>

                <help-tooltip
                    :content="isPinned ? $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.pin_remove_tooltip') : $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.pin_add_tooltip')"
                    :wrap-focusable="true"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        plain
                        :type="isPinned ? 'success' : ''"
                        :icon="isPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                        :disabled="!hasChartData"
                        @click="handleTogglePin"
                    >
                        {{ isPinned ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.pin_add_label") }}
                    </el-button>
                </help-tooltip>
            </div>
        </div>

        <!-- Mode 2 Two-Column Linked Split Stage (H-Statistic Screening -> 2D Surface) -->
        <div v-if="activeMode === 'interactions'" key="stage-interactions" class="interactions-dual-grid">
            <div class="interaction-panel-box">
                <div class="mini-panel-caption">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_click_bar_interaction") }}</span>
                </div>
                <div ref="secondaryCanvas" class="echarts-canvas is-interaction-bar"></div>
            </div>
            <div class="interaction-panel-box">
                <div class="mini-panel-caption">
                    <span>{{ surfaceCaptionText }}</span>
                </div>
                <div ref="primaryCanvas" class="echarts-canvas is-interaction-surface"></div>
            </div>
        </div>

        <!-- Mode 3 Combined or Single Canvas + Surrogate Rule Table -->
        <div v-else-if="activeMode === 'global'" key="stage-global" class="global-stage-wrap">
            <div v-show="globalSubView === 'importance' || globalSubView === 'both'" class="global-block">
                <div class="mini-panel-caption">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_click_bar_effect") }}</span>
                </div>
                <div ref="primaryCanvas" class="echarts-canvas is-global-imp"></div>
            </div>

            <div v-show="globalSubView === 'surrogate' || globalSubView === 'both'" class="global-block">
                <div class="mini-panel-caption">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_surrogate_tree") }}</span>
                </div>
                <div ref="secondaryCanvas" class="echarts-canvas is-surrogate-tree"></div>

                <div v-if="surrogateRules.length > 0" class="surrogate-rules-table-wrap">
                    <div class="rules-table-heading">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.rules_table_heading") }}</div>
                    <el-table :data="surrogateRules" size="mini" border stripe style="width: 100%">
                        <el-table-column prop="nodeId" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_leaf')" width="68" align="center">
                            <template slot-scope="scope">#{{ scope.row.nodeId }}</template>
                        </el-table-column>
                        <el-table-column prop="rule" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_condition')" min-width="240"></el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_support')" width="144" align="center">
                            <template slot-scope="scope">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_support_value", { count: scope.row.nSamples, pct: scope.row.pctSamples }) }}
                            </template>
                        </el-table-column>
                        <el-table-column width="160" align="center">
                            <template slot="header">
                                <span class="table-header-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_surrogate_pred") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_surrogate_pred')"
                                        :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_surrogate_pred_help')"
                                        :max-width="290"
                                        placement="top"
                                    ></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <strong>{{ formatFixed(scope.row.surrogatePrediction, 3) }}</strong>
                            </template>
                        </el-table-column>
                        <el-table-column width="192" align="center">
                            <template slot="header">
                                <span class="table-header-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_blackbox_mean_iqr") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_blackbox_mean_iqr')"
                                        :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_blackbox_mean_iqr_help')"
                                        :max-width="300"
                                        placement="top"
                                    ></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope">
                                {{ formatFixed(scope.row.meanBlackBoxPrediction, 3) }}
                                [{{ formatFixed(scope.row.q25BlackBox, 2) }}–{{ formatFixed(scope.row.q75BlackBox, 2) }}]
                            </template>
                        </el-table-column>
                    </el-table>
                </div>
            </div>
        </div>

        <!-- Mode 4 Contrastive 2-Sample Side-by-Side Stage + Attribution Delta Table -->
        <div
            v-else-if="activeMode === 'local' && isLocalContrastActive"
            key="stage-local-contrast"
            class="local-contrast-stage-wrap"
        >
            <div class="local-contrast-dual-grid">
                <div class="interaction-panel-box">
                    <div class="mini-panel-caption contrast-panel-caption">
                        <span class="contrast-slot-badge is-a">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.sample_a") }}</span>
                        <strong>{{ localSampleA.sampleId }}</strong>
                        <span>
                            · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_meta_true") }}
                            <strong>{{ localSampleA.trueOutcome || $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.na") }}</strong>
                            · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_meta_pred") }}
                            <strong>{{ formatFixed(localSampleA.prediction, 4) }}</strong>
                        </span>
                    </div>
                    <div ref="primaryCanvas" class="echarts-canvas is-local-contrast"></div>
                </div>

                <div class="interaction-panel-box">
                    <div class="mini-panel-caption contrast-panel-caption">
                        <span class="contrast-slot-badge is-b">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.sample_b") }}</span>
                        <strong>{{ localSampleB.sampleId }}</strong>
                        <span>
                            · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_meta_true") }}
                            <strong>{{ localSampleB.trueOutcome || $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.na") }}</strong>
                            · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_meta_pred") }}
                            <strong>{{ formatFixed(localSampleB.prediction, 4) }}</strong>
                        </span>
                    </div>
                    <div ref="secondaryCanvas" class="echarts-canvas is-local-contrast"></div>
                </div>
            </div>

            <div v-if="contrastRows.length > 0" class="surrogate-rules-table-wrap">
                <div class="rules-table-heading">
                    {{
                        localView === "lime"
                            ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_table_heading_lime")
                            : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.contrast_table_heading_shapley")
                    }}
                </div>
                <el-table :data="contrastRows" size="mini" border stripe style="width: 100%">
                    <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_biomarker')" min-width="170">
                        <template slot-scope="scope">
                            <help-tooltip
                                v-if="scope.row.remapped && scope.row.remapped !== '_other'"
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.inspect_effect_tooltip')"
                                placement="top"
                            >
                                <button
                                    type="button"
                                    class="contrast-feat-link"
                                    @click="$emit('inspect-feature-effect', scope.row.remapped)"
                                >
                                    {{ scope.row.display }}
                                </button>
                            </help-tooltip>
                            <span v-else>{{ scope.row.display }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_sample_a', { sampleId: localSampleA.sampleId })" min-width="165" align="center">
                        <template slot-scope="scope">
                            <span class="contrast-val-meta">{{ scope.row.valA }}</span>
                            <span
                                class="contrast-attr-tag"
                                :class="scope.row.attrA >= 0 ? 'is-pos' : 'is-neg'"
                            >
                                {{ formatSigned(scope.row.attrA, 4) }}
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_sample_b', { sampleId: localSampleB.sampleId })" min-width="165" align="center">
                        <template slot-scope="scope">
                            <span class="contrast-val-meta">{{ scope.row.valB }}</span>
                            <span
                                class="contrast-attr-tag"
                                :class="scope.row.attrB >= 0 ? 'is-pos' : 'is-neg'"
                            >
                                {{ formatSigned(scope.row.attrB, 4) }}
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.col_net_diff')" width="172" align="center">
                        <template slot-scope="scope">
                            <strong
                                class="contrast-delta-pill"
                                :class="scope.row.delta >= 0 ? 'is-pos' : 'is-neg'"
                            >
                                {{ formatSigned(scope.row.delta, 4) }}
                            </strong>
                        </template>
                    </el-table-column>
                </el-table>
            </div>
        </div>

        <!-- Mode 1 (Feature Effects) & Mode 4 (Single-Sample Local Shapley / LIME Waterfall) Single Canvas -->
        <div v-else key="stage-single" class="single-canvas-wrap">
            <div ref="primaryCanvas" class="echarts-canvas is-main-stage"></div>
        </div>
    </div>
</template>

<script>
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { triggerBlobDownload } from "@/utils/plotMedia";
import {
    initFigurePack,
    isFigurePinned,
    pinFigure,
    unpinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg,
} from "@/utils/figurePack";

function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function fmtNum(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "-";
    }
    return n.toFixed(typeof digits === "number" ? digits : 4);
}

function fmtSigned(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "-";
    }
    var d = typeof digits === "number" ? digits : 4;
    return (n >= 0 ? "+" : "") + n.toFixed(d);
}

export default {
    name: "InterpretationInteractiveChart",
    props: {
        activeMode: {
            type: String,
            default: "effects",
        },
        activeModel: {
            type: String,
            default: "",
        },
        compareModels: {
            type: Boolean,
            default: false,
        },
        effectType: {
            type: String,
            default: "pdp_ice",
        },
        surfaceType: {
            type: String,
            default: "ale_2d",
        },
        globalSubView: {
            type: String,
            default: "importance",
        },
        localView: {
            type: String,
            default: "shapley",
        },
        activeFeature: {
            type: String,
            default: "",
        },
        activeSampleId: {
            type: String,
            default: "",
        },
        compareSampleId: {
            type: String,
            default: "",
        },
        initialLayerFlags: {
            type: Object,
            default: function () {
                return {};
            },
        },
        yAxisLabel: {
            type: String,
            default: "",
        },
        structured: {
            type: Object,
            default: null,
        },
        rankedModels: {
            type: Array,
            default: function () {
                return [];
            },
        },
        queueId: {
            type: [Number, String],
            default: "",
        },
        resampleId: {
            type: [Number, String],
            default: "",
        },
    },
    data: function () {
        var init = this.initialLayerFlags || {};
        return {
            showMeanCurve: init.showMeanCurve !== undefined ? Boolean(init.showMeanCurve) : true,
            showIceLines: init.showIceLines !== undefined ? Boolean(init.showIceLines) : true,
            showIqrBand: init.showIqrBand !== undefined ? Boolean(init.showIqrBand) : true,
            showLoessTrend: init.showLoessTrend !== undefined ? Boolean(init.showLoessTrend) : false,
            showRugTicks: init.showRugTicks !== undefined ? Boolean(init.showRugTicks) : true,
            maskConvexHull: init.maskConvexHull !== undefined ? Boolean(init.maskConvexHull) : false,
            showSurfaceSamples: true,
            hStatScope: "overall",
            hasChartData: false,
            packTick: 0,
        };
    },
    computed: {
        localModelEntry: function () {
            if (!this.structured || !this.structured.local || typeof this.structured.local !== "object") {
                return null;
            }
            var locAll = this.structured.local;
            var keys = Object.keys(locAll);
            if (keys.length === 0) {
                return null;
            }
            return locAll[this.activeModel] || locAll[keys[0]] || null;
        },
        localSampleA: function () {
            var lm = this.localModelEntry;
            if (!lm || !lm.samples || typeof lm.samples !== "object") {
                return null;
            }
            if (this.activeSampleId && lm.samples[this.activeSampleId]) {
                return lm.samples[this.activeSampleId];
            }
            var sKeys = Object.keys(lm.samples);
            return sKeys.length > 0 ? lm.samples[sKeys[0]] : null;
        },
        localSampleB: function () {
            if (!this.compareSampleId) {
                return null;
            }
            var lm = this.localModelEntry;
            if (!lm || !lm.samples || typeof lm.samples !== "object") {
                return null;
            }
            var sA = this.localSampleA;
            if (sA && sA.sampleId === this.compareSampleId) {
                return null;
            }
            return lm.samples[this.compareSampleId] || null;
        },
        isLocalContrastActive: function () {
            return Boolean(this.activeMode === "local" && this.localSampleA && this.localSampleB);
        },
        contrastRows: function () {
            if (!this.isLocalContrastActive) {
                return [];
            }
            var sA = this.localSampleA;
            var sB = this.localSampleB;
            var useLime = this.localView === "lime" && sA.lime && sB.lime;
            var listA = useLime
                ? sA.lime.contributions || []
                : sA.shapley
                ? sA.shapley.contributions || []
                : [];
            var listB = useLime
                ? sB.lime.contributions || []
                : sB.shapley
                ? sB.shapley.contributions || []
                : [];

            var mapA = Object.create(null);
            var mapB = Object.create(null);
            var orderKeys = [];
            var seen = Object.create(null);
            var i;
            for (i = 0; i < listA.length; i++) {
                var ca = listA[i];
                if (ca && !ca.isRemainder && ca.remapped) {
                    mapA[ca.remapped] = ca;
                    if (!seen[ca.remapped]) {
                        seen[ca.remapped] = true;
                        orderKeys.push(ca.remapped);
                    }
                }
            }
            for (i = 0; i < listB.length; i++) {
                var cb = listB[i];
                if (cb && !cb.isRemainder && cb.remapped) {
                    mapB[cb.remapped] = cb;
                    if (!seen[cb.remapped]) {
                        seen[cb.remapped] = true;
                        orderKeys.push(cb.remapped);
                    }
                }
            }

            var rows = [];
            for (var k = 0; k < orderKeys.length; k++) {
                var rem = orderKeys[k];
                var itemA = mapA[rem] || null;
                var itemB = mapB[rem] || null;
                var disp = (itemA && itemA.display) || (itemB && itemB.display) || rem;
                var vA = itemA ? (itemA.value !== undefined && itemA.value !== "" ? String(itemA.value) : "-") : "-";
                var vB = itemB ? (itemB.value !== undefined && itemB.value !== "" ? String(itemB.value) : "-") : "-";
                if (!useLime) {
                    if (itemA && itemA.cohortPercentile !== null && itemA.cohortPercentile !== undefined) {
                        vA = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.percentile_suffix", {
                            value: vA,
                            percentile: itemA.cohortPercentile,
                        });
                    }
                    if (itemB && itemB.cohortPercentile !== null && itemB.cohortPercentile !== undefined) {
                        vB = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.percentile_suffix", {
                            value: vB,
                            percentile: itemB.cohortPercentile,
                        });
                    }
                }
                var aVal = itemA ? (useLime ? Number(itemA.weight) || 0 : Number(itemA.phi) || 0) : 0;
                var bVal = itemB ? (useLime ? Number(itemB.weight) || 0 : Number(itemB.phi) || 0) : 0;
                rows.push({
                    remapped: rem,
                    display: disp,
                    valA: vA,
                    attrA: aVal,
                    valB: vB,
                    attrB: bVal,
                    delta: aVal - bVal,
                });
            }
            rows.sort(function (x, y) {
                return Math.abs(y.delta) - Math.abs(x.delta);
            });
            return rows.slice(0, 14);
        },
        activeSurfaceCoveragePct: function () {
            if (!this.structured || !this.structured.interactions) {
                return null;
            }
            var iaAll = this.structured.interactions;
            var ia = iaAll[this.activeModel] || iaAll[Object.keys(iaAll)[0]];
            if (!ia || !ia.surfaces) {
                return null;
            }
            var surf = ia.surfaces[this.surfaceType] || ia.surfaces.ale_2d || ia.surfaces.pdp_2d;
            if (!surf || surf.inHullCoveragePct === undefined || surf.inHullCoveragePct === null) {
                return null;
            }
            return surf.inHullCoveragePct;
        },
        resolvedYAxisLabel: function () {
            return (
                this.yAxisLabel ||
                this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.y_axis.default")
            );
        },
        surfaceCaptionText: function () {
            var base =
                this.surfaceType === "ale_2d"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_surface_ale")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_surface_pdp");
            if (this.maskConvexHull && this.activeSurfaceCoveragePct !== null) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.caption_surface_masked_suffix", {
                    surface: base,
                    pct: this.activeSurfaceCoveragePct,
                });
            }
            return base;
        },
        chartTitle: function () {
            var modelFallback = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.model_fallback");
            var activeModelLabel = this.activeModel || modelFallback;
            var modelPart = this.compareModels
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.multi_model_label")
                : activeModelLabel;
            if (this.activeMode === "effects") {
                var effMap = {
                    pdp_ice:
                        !this.showMeanCurve && this.showIceLines
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_ice_only")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_pdp_ice"),
                    c_ice:
                        !this.showMeanCurve && this.showIceLines
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_c_ice_only")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_c_ice"),
                    ale_1d: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_ale_1d"),
                };
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_format", {
                    model: modelPart,
                    detail:
                        effMap[this.effectType] ||
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_effect_default"),
                });
            }
            if (this.activeMode === "interactions") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_interactions", {
                    model: activeModelLabel,
                });
            }
            if (this.activeMode === "global") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_global", {
                    model: modelPart,
                });
            }
            if (this.activeMode === "local") {
                if (this.isLocalContrastActive) {
                    return this.localView === "lime"
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_contrast_lime", {
                              model: activeModelLabel,
                              sampleA: this.localSampleA.sampleId,
                              sampleB: this.localSampleB.sampleId,
                          })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_contrast_shapley", {
                              model: activeModelLabel,
                              sampleA: this.localSampleA.sampleId,
                              sampleB: this.localSampleB.sampleId,
                          });
                }
                if (this.localView === "lime") {
                    return this.activeSampleId
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_lime_sample", {
                              model: activeModelLabel,
                              sampleId: this.activeSampleId,
                          })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_lime", {
                              model: activeModelLabel,
                          });
                }
                return this.activeSampleId
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_shapley_sample", {
                          model: activeModelLabel,
                          sampleId: this.activeSampleId,
                      })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_local_shapley", {
                          model: activeModelLabel,
                      });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.title_default");
        },
        chartSubtitle: function () {
            if (this.activeMode === "effects") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.subtitle_effects");
            }
            if (this.activeMode === "local") {
                if (this.isLocalContrastActive) {
                    return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.subtitle_local_contrast");
                }
                return this.localView === "lime"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.subtitle_local_lime")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.subtitle_local_shapley");
            }
            return "";
        },
        surrogateRules: function () {
            if (!this.structured || !this.structured.global) {
                return [];
            }
            var gl = this.structured.global[this.activeModel];
            if (!gl || !gl.surrogate || !Array.isArray(gl.surrogate.rules)) {
                return [];
            }
            return gl.surrogate.rules;
        },
        pinSignature: function () {
            return [
                "iml_interactive",
                String(this.queueId || 0),
                String(this.resampleId || 0),
                this.activeMode,
                this.compareModels ? "compare" : this.activeModel,
                this.effectType,
                this.surfaceType,
                this.globalSubView,
                this.localView,
                this.activeFeature,
                this.activeSampleId,
                this.compareSampleId || "single",
                this.showMeanCurve ? "m1" : "m0",
                this.showLoessTrend ? "l1" : "l0",
                this.maskConvexHull ? "h1" : "h0",
            ].join("|");
        },
        isPinned: function () {
            void this.packTick;
            return isFigurePinned(this.pinSignature);
        },
    },
    watch: {
        structured: function () {
            this.scheduleRender();
        },
        activeMode: function () {
            this.scheduleRender();
        },
        activeModel: function () {
            this.scheduleRender();
        },
        compareModels: function () {
            this.scheduleRender();
        },
        effectType: function () {
            if (this.effectType === "ale_1d" && !this.showMeanCurve && !this.showLoessTrend) {
                this.showMeanCurve = true;
            }
            this.scheduleRender();
        },
        surfaceType: function () {
            this.scheduleRender();
        },
        globalSubView: function () {
            this.scheduleRender();
        },
        localView: function () {
            this.scheduleRender();
        },
        activeFeature: function () {
            this.scheduleRender();
        },
        activeSampleId: function () {
            this.scheduleRender();
        },
        compareSampleId: function () {
            this.scheduleRender();
        },
        showMeanCurve: function (val) {
            if (!val) {
                if (this.effectType === "ale_1d") {
                    if (!this.showLoessTrend) {
                        this.showLoessTrend = true;
                    }
                } else if (!this.showIceLines && !this.showLoessTrend) {
                    this.showIceLines = true;
                }
            }
            this.emitLayerFlags();
            this.scheduleRender();
        },
        showIceLines: function (val) {
            if (!val && !this.showMeanCurve && !this.showLoessTrend) {
                this.showMeanCurve = true;
            }
            this.emitLayerFlags();
            this.scheduleRender();
        },
        showIqrBand: function () {
            this.emitLayerFlags();
            this.scheduleRender();
        },
        showLoessTrend: function (val) {
            if (!val && !this.showMeanCurve && (this.effectType === "ale_1d" || !this.showIceLines)) {
                this.showMeanCurve = true;
            }
            this.emitLayerFlags();
            this.scheduleRender();
        },
        showRugTicks: function () {
            this.emitLayerFlags();
            this.scheduleRender();
        },
        maskConvexHull: function () {
            this.emitLayerFlags();
            this.scheduleRender();
        },
        showSurfaceSamples: function () {
            this.scheduleRender();
        },
        hStatScope: function () {
            this.scheduleRender();
        },
        "$i18n.locale": function () {
            this.scheduleRender();
        },
    },
    mounted: function () {
        var self = this;
        this._primaryChart = null;
        this._secondaryChart = null;
        this._lastPrimaryOption = null;
        this._unsubPack = subscribeFigurePack(function () {
            self.packTick += 1;
        });
        initFigurePack();

        this._onWindowResize = function () {
            self.resizeCharts();
        };
        window.addEventListener("resize", this._onWindowResize);
        if (typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver(function () {
                self.resizeCharts();
            });
            if (this.$el) {
                this._resizeObserver.observe(this.$el);
            }
        }
        this.scheduleRender();
    },
    beforeDestroy: function () {
        if (this._unsubPack) {
            this._unsubPack();
            this._unsubPack = null;
        }
        if (this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        this.disposeCharts();
    },
    methods: {
        formatFixed: function (v, d) {
            return fmtNum(v, d);
        },
        formatSigned: function (v, d) {
            return fmtSigned(v, d);
        },
        emitLayerFlags: function () {
            this.$emit("layer-change", {
                showMeanCurve: Boolean(this.showMeanCurve),
                showIceLines: Boolean(this.showIceLines),
                showIqrBand: Boolean(this.showIqrBand),
                showLoessTrend: Boolean(this.showLoessTrend),
                showRugTicks: Boolean(this.showRugTicks),
                maskConvexHull: Boolean(this.maskConvexHull),
            });
        },
        disposeCharts: function () {
            if (this._primaryChart) {
                try {
                    this._primaryChart.dispose();
                } catch (e) {}
                this._primaryChart = null;
            }
            if (this._secondaryChart) {
                try {
                    this._secondaryChart.dispose();
                } catch (e2) {}
                this._secondaryChart = null;
            }
        },
        resizeCharts: function () {
            if (this._primaryChart) {
                try {
                    this._primaryChart.resize();
                } catch (e) {}
            }
            if (this._secondaryChart) {
                try {
                    this._secondaryChart.resize();
                } catch (e2) {}
            }
        },
        ensureChart: function (slotName, domRef) {
            var el = this.$refs[domRef];
            if (!el) {
                return null;
            }
            var existing = this[slotName];
            if (existing && existing.getDom && existing.getDom() !== el) {
                try {
                    existing.dispose();
                } catch (e) {}
                existing = null;
            }
            if (!existing) {
                existing = echarts.init(el, null, { renderer: "canvas" });
                this[slotName] = existing;
            }
            return existing;
        },
        scheduleRender: function () {
            var self = this;
            this.$nextTick(function () {
                self.renderActiveMode();
            });
        },
        renderActiveMode: function () {
            if (!this.structured) {
                this.hasChartData = false;
                return;
            }
            if (this.activeMode === "effects") {
                if (this._secondaryChart) {
                    this._secondaryChart.dispose();
                    this._secondaryChart = null;
                }
                this.renderEffectsChart();
            } else if (this.activeMode === "interactions") {
                this.renderInteractionsCharts();
            } else if (this.activeMode === "global") {
                this.renderGlobalCharts();
            } else if (this.activeMode === "local") {
                if (!this.isLocalContrastActive && this._secondaryChart) {
                    this._secondaryChart.dispose();
                    this._secondaryChart = null;
                }
                this.renderLocalChart();
            }
            this.resizeCharts();
        },

        // ------------------------------------------------------------------
        // Mode 1: 1D Feature Effects (PDP/ICE/ICE-Only/LOESS/c-ICE/ALE & Multi-Model)
        // ------------------------------------------------------------------
        renderEffectsChart: function () {
            var chart = this.ensureChart("_primaryChart", "primaryCanvas");
            if (!chart) {
                return;
            }
            chart.off("click");
            var effAll = this.structured.effects;
            if (!effAll || typeof effAll !== "object") {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            if (this.compareModels && Object.keys(effAll).length >= 2) {
                this.renderMultiModelEffects(chart, effAll);
                return;
            }

            var mEffs = effAll[this.activeModel] || effAll[Object.keys(effAll)[0]];
            if (!mEffs) {
                chart.clear();
                this.hasChartData = false;
                return;
            }
            var fObj = mEffs[this.activeFeature] || mEffs[Object.keys(mEffs)[0]];
            if (!fObj) {
                chart.clear();
                this.hasChartData = false;
                return;
            }

            var self = this;
            var isNum = Boolean(fObj.isNumeric);
            var isAle = this.effectType === "ale_1d";
            var isCentered = this.effectType === "c_ice";
            var series = [];
            var baseYAxis = this.resolvedYAxisLabel;
            var yLabel = isAle
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_centered_ale", { yAxisLabel: baseYAxis })
                : isCentered
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_centered_ice", { yAxisLabel: baseYAxis })
                : baseYAxis;

            var gridX = isAle && Array.isArray(fObj.aleX) && fObj.aleX.length > 0 ? fObj.aleX : fObj.gridX || [];
            var meanY = isAle && Array.isArray(fObj.aleY) && fObj.aleY.length > 0 ? fObj.aleY : isCentered ? fObj.cPdpY || [] : fObj.pdpY || [];
            var loessSrc = isAle
                ? fObj.aleLoessY
                : isCentered
                ? fObj.cLoessY
                : fObj.loessY;
            var loessY = Array.isArray(loessSrc) && loessSrc.length === meanY.length ? loessSrc : meanY;

            var minY = Infinity;
            var maxY = -Infinity;
            var trackY = function (val) {
                var n = Number(val);
                if (isFinite(n)) {
                    if (n < minY) minY = n;
                    if (n > maxY) maxY = n;
                }
            };
            if (this.showMeanCurve || this.showLoessTrend) {
                for (var mi = 0; mi < meanY.length; mi++) {
                    trackY(meanY[mi]);
                }
            }
            if (this.showLoessTrend) {
                for (var li = 0; li < loessY.length; li++) {
                    trackY(loessY[li]);
                }
            }

            var isPureIceOnly = !isAle && !this.showMeanCurve && !this.showLoessTrend && this.showIceLines;

            // 1. Individual ICE Curves
            if (!isAle && this.showIceLines && Array.isArray(fObj.iceCurves)) {
                for (var c = 0; c < fObj.iceCurves.length; c++) {
                    var ic = fObj.iceCurves[c];
                    var yArr = isCentered ? ic.cy : ic.y;
                    if (!Array.isArray(yArr)) continue;
                    var pts = [];
                    for (var g = 0; g < gridX.length && g < yArr.length; g++) {
                        trackY(yArr[g]);
                        pts.push({
                            value: isNum ? [gridX[g], yArr[g]] : yArr[g],
                            sampleId: ic.sampleId,
                            trueOutcome: ic.trueOutcome,
                            observedX: ic.observedX,
                            observedPred: ic.observedPred,
                        });
                    }
                    series.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_ice_sample", { sampleId: ic.sampleId }),
                        type: "line",
                        data: pts,
                        showSymbol: false,
                        silent: false,
                        lineStyle: {
                            color: isPureIceOnly ? "rgba(37, 99, 235, 0.34)" : "rgba(100, 116, 139, 0.24)",
                            width: isPureIceOnly ? 1.35 : 1.15,
                        },
                        emphasis: {
                            lineStyle: {
                                color: "#0f172a",
                                width: 2.6,
                            },
                        },
                        z: 2,
                    });
                }
            }

            // 2. 25-75% IQR Bounds
            if (!isAle && this.showIqrBand && isNum) {
                var loArr = isCentered ? fObj.cQ25 || [] : fObj.q25 || [];
                var hiArr = isCentered ? fObj.cQ75 || [] : fObj.q75 || [];
                var q25Pts = [];
                var q75Pts = [];
                for (var bi = 0; bi < gridX.length; bi++) {
                    trackY(loArr[bi]);
                    trackY(hiArr[bi]);
                    q25Pts.push([gridX[bi], loArr[bi]]);
                    q75Pts.push([gridX[bi], hiArr[bi]]);
                }
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_ice_q25"),
                    type: "line",
                    data: q25Pts,
                    showSymbol: false,
                    lineStyle: { color: "rgba(37, 99, 235, 0.38)", width: 1, type: "dotted" },
                    z: 3,
                });
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_ice_q75"),
                    type: "line",
                    data: q75Pts,
                    showSymbol: false,
                    lineStyle: { color: "rgba(37, 99, 235, 0.38)", width: 1, type: "dotted" },
                    z: 3,
                });
            }

            // Baseline reference markLine config
            var refLineVal = isAle || isCentered ? 0 : fObj.summary ? fObj.summary.baselineMean : null;
            if (refLineVal !== null && isFinite(Number(refLineVal))) {
                trackY(refLineVal);
            }
            var baselineMarkLine =
                refLineVal !== null && isFinite(Number(refLineVal))
                    ? {
                          silent: true,
                          symbol: "none",
                          lineStyle: { color: "#64748b", type: "dashed", width: 1.2 },
                          label: {
                              formatter:
                                  isAle || isCentered
                                      ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.mark_zero_shift")
                                      : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.mark_baseline", {
                                            value: fmtNum(refLineVal, 3),
                                        }),
                              position: "insideEndTop",
                              color: "#475569",
                              fontSize: 11,
                          },
                          data: [{ yAxis: Number(refLineVal) }],
                      }
                    : undefined;
            var markLineAttached = false;

            // 3. Bold Cohort Mean PDP / c-PDP / 1D ALE Curve (or Scatter Grid Points when Scatter+LOESS mode is selected)
            var meanPts = [];
            for (var k = 0; k < gridX.length && k < meanY.length; k++) {
                meanPts.push(isNum ? [gridX[k], meanY[k]] : meanY[k]);
            }
            if (this.showMeanCurve) {
                series.push({
                    name: isAle
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_ale_curve")
                        : isCentered
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_c_pdp_curve")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_pdp_curve"),
                    type: "line",
                    data: meanPts,
                    symbol: "circle",
                    symbolSize: 6,
                    itemStyle: { color: "#2563eb" },
                    lineStyle: { color: "#2563eb", width: 3.4 },
                    markLine: baselineMarkLine,
                    z: 10,
                });
                markLineAttached = true;
            } else if (this.showLoessTrend && !this.showIceLines) {
                series.push({
                    name: isAle
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_ale_grid")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_pdp_grid"),
                    type: "scatter",
                    data: meanPts,
                    symbolSize: 6,
                    itemStyle: { color: "rgba(37, 99, 235, 0.58)" },
                    z: 8,
                });
            }

            // 4. Smooth LOESS Macro Trend Overlay
            if (this.showLoessTrend && loessY.length > 0) {
                var loessPts = [];
                for (var lk = 0; lk < gridX.length && lk < loessY.length; lk++) {
                    loessPts.push(isNum ? [gridX[lk], loessY[lk]] : loessY[lk]);
                }
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_loess_trend"),
                    type: "line",
                    data: loessPts,
                    smooth: 0.22,
                    showSymbol: false,
                    itemStyle: { color: "#d97706" },
                    lineStyle: {
                        color: "#d97706",
                        width: 3.0,
                        type: this.showMeanCurve ? "dashed" : "solid",
                    },
                    markLine: !markLineAttached ? baselineMarkLine : undefined,
                    z: 11,
                });
                markLineAttached = true;
            }

            if (!markLineAttached && baselineMarkLine && series.length > 0) {
                series[0].markLine = baselineMarkLine;
            }

            if (!isFinite(minY) || !isFinite(maxY)) {
                minY = 0;
                maxY = 1;
            }
            var spanY = Math.max(0.04, maxY - minY);
            var yFloor = minY - spanY * 0.12;
            var yCeil = maxY + spanY * 0.1;

            // 5. Cohort Sample Rug Ticks along floor
            if (this.showRugTicks && isNum && Array.isArray(fObj.rugPoints) && fObj.rugPoints.length > 0) {
                var rugY = minY - spanY * 0.06;
                var rugData = [];
                for (var ri = 0; ri < fObj.rugPoints.length; ri++) {
                    var rp = fObj.rugPoints[ri];
                    if (rp && rp.x !== null && isFinite(Number(rp.x))) {
                        rugData.push({
                            value: [Number(rp.x), rugY],
                            sampleId: rp.sampleId,
                            trueOutcome: rp.trueOutcome,
                            pred: rp.pred,
                        });
                    }
                }
                series.push({
                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_rug"),
                    type: "scatter",
                    symbol: "rect",
                    symbolSize: [2.5, 11],
                    itemStyle: { color: "rgba(15, 23, 42, 0.45)" },
                    data: rugData,
                    z: 6,
                });
            }

            var opt = {
                backgroundColor: "#ffffff",
                grid: { left: 74, right: 28, top: 26, bottom: 52, containLabel: false },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.92)",
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function (params) {
                        var d = params && params.data;
                        var xv = Array.isArray(params.value) ? params.value[0] : params.name;
                        var yv = Array.isArray(params.value) ? params.value[1] : params.value;
                        if (d && d.sampleId) {
                            var naStr = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.na");
                            return (
                                "<strong>" +
                                escapeHtml(d.sampleId) +
                                "</strong><br/>" +
                                escapeHtml(
                                    self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_observed_truth", {
                                        value: d.trueOutcome || naStr,
                                    })
                                ) +
                                (d.observedX !== undefined
                                    ? "<br/>" +
                                      escapeHtml(
                                          self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_observed_feature", {
                                              value: fmtNum(d.observedX, 3),
                                          })
                                      )
                                    : "") +
                                "<br/>" +
                                escapeHtml(
                                    self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_profile_at_x", {
                                        x: fmtNum(xv, 3),
                                    })
                                ) +
                                " <strong>" +
                                escapeHtml(fmtNum(yv, 4)) +
                                "</strong>"
                            );
                        }
                        return (
                            "<strong>" +
                            escapeHtml(params.seriesName) +
                            "</strong><br/>" +
                            escapeHtml(fObj.display) +
                            ": " +
                            escapeHtml(isNum ? fmtNum(xv, 3) : xv) +
                            "<br/>" +
                            escapeHtml(
                                self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_effect")
                            ) +
                            " <strong>" +
                            escapeHtml(fmtNum(yv, 4)) +
                            "</strong>"
                        );
                    },
                },
                xAxis: isNum
                    ? {
                          type: "value",
                          name: fObj.display,
                          nameLocation: "middle",
                          nameGap: 30,
                          scale: true,
                          nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 12.5 },
                          axisLabel: { color: "#334155" },
                          splitLine: { lineStyle: { color: "#f1f5f9" } },
                      }
                    : {
                          type: "category",
                          data: gridX,
                          name: fObj.display,
                          nameLocation: "middle",
                          nameGap: 30,
                          nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 12.5 },
                      },
                        yAxis: {
                            type: "value",
                            name: yLabel,
                            nameLocation: "middle",
                            nameGap: 52,
                            min: Number(yFloor.toFixed(4)),
                            max: Number(yCeil.toFixed(4)),
                            nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 12 },
                            axisLabel: { color: "#334155", showMaxLabel: false, showMinLabel: false },
                            splitLine: { lineStyle: { color: "#f1f5f9" } },
                        },
                series: series,
            };

            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        renderMultiModelEffects: function (chart, effAll) {
            var modelNames = Object.keys(effAll);
            var isAle = this.effectType === "ale_1d";
            var isCentered = this.effectType === "c_ice";
            var series = [];
            var featDisplay = this.activeFeature;
            var isNum = true;
            var catX = [];

            var flatLookup = Object.create(null);
            for (var r = 0; r < this.rankedModels.length; r++) {
                var rm = this.rankedModels[r];
                flatLookup[rm.method] = Boolean(rm.isDegenerateFlat);
            }

            for (var i = 0; i < modelNames.length; i++) {
                var mName = modelNames[i];
                var mMap = effAll[mName];
                if (!mMap) continue;
                var fObj = mMap[this.activeFeature] || mMap[Object.keys(mMap)[0]];
                if (!fObj) continue;
                featDisplay = fObj.display;
                isNum = Boolean(fObj.isNumeric);

                var gx = isAle && Array.isArray(fObj.aleX) && fObj.aleX.length > 0 ? fObj.aleX : fObj.gridX || [];
                var gy = isAle && Array.isArray(fObj.aleY) && fObj.aleY.length > 0 ? fObj.aleY : isCentered ? fObj.cPdpY || [] : fObj.pdpY || [];
                if (!isNum && catX.length === 0) {
                    catX = gx;
                }
                var pts = [];
                for (var g = 0; g < gx.length && g < gy.length; g++) {
                    pts.push(isNum ? [gx[g], gy[g]] : gy[g]);
                }
                var col = PANDORA_PALETTE[i % PANDORA_PALETTE.length];
                var isFlat = Boolean(flatLookup[mName]);
                series.push({
                    name: isFlat
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_model_flat", { model: mName })
                        : mName,
                    type: "line",
                    data: pts,
                    symbol: "circle",
                    symbolSize: 5,
                    itemStyle: { color: col },
                    lineStyle: {
                        color: col,
                        width: isFlat ? 1.8 : 3.0,
                        type: isFlat ? "dashed" : "solid",
                    },
                });
            }

            var baseYAxisLbl = this.resolvedYAxisLabel;
            var yLbl = isAle
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_centered_ale", { yAxisLabel: baseYAxisLbl })
                : isCentered
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_centered_ice", { yAxisLabel: baseYAxisLbl })
                : baseYAxisLbl;

            var opt = {
                backgroundColor: "#ffffff",
                legend: { top: 4, type: "scroll" },
                grid: { left: 74, right: 28, top: 40, bottom: 52 },
                tooltip: {
                    trigger: "axis",
                    confine: true,
                },
                xAxis: isNum
                    ? {
                          type: "value",
                          name: featDisplay,
                          nameLocation: "middle",
                          nameGap: 30,
                          scale: true,
                          nameTextStyle: { fontWeight: "bold", color: "#1e293b" },
                      }
                    : {
                          type: "category",
                          data: catX,
                          name: featDisplay,
                          nameLocation: "middle",
                          nameGap: 30,
                      },
                yAxis: {
                    type: "value",
                    name: yLbl,
                    nameLocation: "middle",
                    nameGap: 52,
                    scale: true,
                    nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 12 },
                },
                series: series,
            };
            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = series.length > 0;
        },

        // ------------------------------------------------------------------
        // Mode 2: 2D Feature Interactions (H-Statistic Bar + Convex-Hull 2D ALE / PDP Heatmap)
        // ------------------------------------------------------------------
        renderInteractionsCharts: function () {
            var barChart = this.ensureChart("_secondaryChart", "secondaryCanvas");
            var surfChart = this.ensureChart("_primaryChart", "primaryCanvas");
            var iaAll = this.structured.interactions;
            if (!iaAll || typeof iaAll !== "object") {
                this.hasChartData = false;
                return;
            }
            var ia = iaAll[this.activeModel] || iaAll[Object.keys(iaAll)[0]];
            if (!ia) {
                this.hasChartData = false;
                return;
            }

            var self = this;
            // Left panel: Friedman's H-statistic bar chart
            if (barChart) {
                barChart.off("click");
                var usePair = this.hStatScope === "pairwise" && Array.isArray(ia.pairwiseH) && ia.pairwiseH.length > 0;
                var hList = (usePair ? ia.pairwiseH : ia.overallH || []).slice(0, 12).reverse();
                var labels = hList.map(function (it) {
                    return usePair ? it.partnerDisplay : it.display;
                });
                var vals = hList.map(function (it) {
                    return {
                        value: Number(it.hScore) || 0,
                        remapped: usePair ? it.partnerRemapped : it.remapped,
                        isPair: usePair,
                        focalRemapped: ia.focalFeature ? ia.focalFeature.remapped : "",
                    };
                });

                barChart.setOption(
                    {
                        backgroundColor: "#ffffff",
                        grid: { left: 135, right: 24, top: 18, bottom: 38 },
                        tooltip: {
                            trigger: "axis",
                            axisPointer: { type: "shadow" },
                            confine: true,
                        },
                        xAxis: {
                            type: "value",
                            name: usePair
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_pairwise_h", {
                                      feature: ia.focalFeature
                                          ? ia.focalFeature.display
                                          : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_focal_fallback"),
                                  })
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_overall_h"),
                            nameLocation: "middle",
                            nameGap: 24,
                            min: 0,
                            nameTextStyle: { fontWeight: "bold", fontSize: 11.5 },
                        },
                        yAxis: {
                            type: "category",
                            data: labels,
                            axisLabel: {
                                width: 122,
                                overflow: "truncate",
                                fontSize: 11.5,
                                color: "#1e293b",
                            },
                        },
                        series: [
                            {
                                name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_interaction_h"),
                                type: "bar",
                                data: vals,
                                barMaxWidth: 20,
                                itemStyle: {
                                    color: "#2563eb",
                                    borderRadius: [0, 4, 4, 0],
                                },
                            },
                        ],
                    },
                    true
                );

                barChart.on("click", function (params) {
                    var d = params && params.data;
                    if (!d || !d.remapped) return;
                    if (d.isPair && d.focalRemapped && d.remapped !== d.focalRemapped) {
                        self.$emit("select-pair", [d.focalRemapped, d.remapped]);
                    } else {
                        var partner = ia.partnerFeature ? ia.partnerFeature.remapped : "";
                        if (partner === d.remapped && ia.focalFeature) {
                            partner = ia.focalFeature.remapped;
                        }
                        self.$emit("select-pair", [d.remapped, partner]);
                    }
                });
            }

            // Right panel: 2D ALE / 2D PDP Heatmap + Convex-Hull Mask + Observed Sample Overlay
            if (surfChart) {
                var surf = ia.surfaces ? ia.surfaces[this.surfaceType] || ia.surfaces.ale_2d || ia.surfaces.pdp_2d : null;
                if (!surf || !Array.isArray(surf.cells) || surf.cells.length === 0) {
                    surfChart.clear();
                    this.hasChartData = false;
                    return;
                }
                var xCats = (surf.xCategories || []).map(function (v) {
                    var n = Number(v);
                    return isFinite(n) ? n.toFixed(2) : String(v);
                });
                var yCats = (surf.yCategories || []).map(function (v) {
                    var n = Number(v);
                    return isFinite(n) ? n.toFixed(2) : String(v);
                });

                // Strictly slice 3-element [xi, yi, z] tuples so ECharts visualMap maps dimension 2 (z) and never ih_flag!
                var visibleCells = [];
                var visZMin = Infinity;
                var visZMax = -Infinity;
                var ci;
                for (ci = 0; ci < surf.cells.length; ci++) {
                    var cl = surf.cells[ci];
                    if (!Array.isArray(cl) || cl.length < 3) continue;
                    var inHull = cl.length < 4 || Number(cl[3]) === 1;
                    if (this.maskConvexHull && !inHull) {
                        continue;
                    }
                    var zv = Number(cl[2]);
                    if (!isFinite(zv)) continue;
                    if (zv < visZMin) visZMin = zv;
                    if (zv > visZMax) visZMax = zv;
                    visibleCells.push([cl[0], cl[1], zv]);
                }
                if (visibleCells.length === 0) {
                    for (ci = 0; ci < surf.cells.length; ci++) {
                        var fcl = surf.cells[ci];
                        if (Array.isArray(fcl) && fcl.length >= 3 && isFinite(Number(fcl[2]))) {
                            var fz = Number(fcl[2]);
                            if (fz < visZMin) visZMin = fz;
                            if (fz > visZMax) visZMax = fz;
                            visibleCells.push([fcl[0], fcl[1], fz]);
                        }
                    }
                }

                var surfSeries = [
                    {
                        name:
                            this.surfaceType === "ale_2d"
                                ? "2D ALE"
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_pdp_2d"),
                        type: "heatmap",
                        data: visibleCells,
                        emphasis: {
                            itemStyle: {
                                borderColor: "#0f172a",
                                borderWidth: 1.5,
                            },
                        },
                    },
                ];

                // Map observed sample coordinates onto nearest heatmap category cell index for visual support
                if (
                    this.showSurfaceSamples &&
                    ia.focalFeature &&
                    ia.focalFeature.isNumeric &&
                    ia.partnerFeature &&
                    ia.partnerFeature.isNumeric &&
                    Array.isArray(ia.observedPoints)
                ) {
                    var ux = (surf.xValues || []).map(Number);
                    var uy = (surf.yValues || []).map(Number);
                    var nearestIdx = function (arr, target) {
                        var best = 0;
                        var bestD = Infinity;
                        for (var q = 0; q < arr.length; q++) {
                            var dist = Math.abs(arr[q] - target);
                            if (dist < bestD) {
                                bestD = dist;
                                best = q;
                            }
                        }
                        return best;
                    };
                    var sampleCells = [];
                    for (var s = 0; s < ia.observedPoints.length; s++) {
                        var pt = ia.observedPoints[s];
                        if (pt && isFinite(Number(pt.x)) && isFinite(Number(pt.y))) {
                            sampleCells.push({
                                value: [nearestIdx(ux, Number(pt.x)), nearestIdx(uy, Number(pt.y))],
                                sampleId: pt.sampleId,
                                rawX: pt.x,
                                rawY: pt.y,
                                trueOutcome: pt.trueOutcome,
                            });
                        }
                    }
                    surfSeries.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_holdout_samples"),
                        type: "scatter",
                        data: sampleCells,
                        symbolSize: 7,
                        itemStyle: {
                            color: "#ffffff",
                            borderColor: "#0f172a",
                            borderWidth: 1.4,
                        },
                        z: 8,
                    });
                }

                var zMin = isFinite(visZMin) ? visZMin : Number(surf.zMin) || 0;
                var zMax = isFinite(visZMax) ? visZMax : Number(surf.zMax) || 0;
                if (Math.abs(zMax - zMin) < 1e-6) {
                    zMin -= 0.01;
                    zMax += 0.01;
                }

                var surfOpt = {
                    backgroundColor: "#ffffff",
                    grid: {
                        left: 78,
                        right: 74,
                        top: 20,
                        bottom: 54,
                        show: Boolean(this.maskConvexHull),
                        backgroundColor: this.maskConvexHull ? "#f1f5f9" : "transparent",
                        borderColor: "#cbd5e1",
                    },
                    tooltip: {
                        confine: true,
                        formatter: function (params) {
                            if (params.seriesType === "scatter" && params.data) {
                                return (
                                    "<strong>" +
                                    escapeHtml(params.data.sampleId) +
                                    "</strong><br/>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_truth", {
                                            value: params.data.trueOutcome,
                                        })
                                    ) +
                                    "<br/>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_xy", {
                                            x: fmtNum(params.data.rawX, 3),
                                            y: fmtNum(params.data.rawY, 3),
                                        })
                                    )
                                );
                            }
                            var v = params.value || [];
                            return (
                                escapeHtml(ia.focalFeature ? ia.focalFeature.display : "X") +
                                ": <strong>" +
                                escapeHtml(xCats[v[0]] || "") +
                                "</strong><br/>" +
                                escapeHtml(ia.partnerFeature ? ia.partnerFeature.display : "Y") +
                                ": <strong>" +
                                escapeHtml(yCats[v[1]] || "") +
                                "</strong><br/>" +
                                escapeHtml(
                                    self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_effect")
                                ) +
                                " <strong>" +
                                escapeHtml(fmtNum(v[2], 4)) +
                                "</strong>"
                            );
                        },
                    },
                    xAxis: {
                        type: "category",
                        data: xCats,
                        name: ia.focalFeature
                            ? ia.focalFeature.display
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_feature_x_fallback"),
                        nameLocation: "middle",
                        nameGap: 32,
                        nameTextStyle: { fontWeight: "bold", fontSize: 11.5 },
                        axisLabel: { rotate: 28, fontSize: 10.5 },
                    },
                    yAxis: {
                        type: "category",
                        data: yCats,
                        name: ia.partnerFeature
                            ? ia.partnerFeature.display
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_feature_y_fallback"),
                        nameLocation: "middle",
                        nameGap: 56,
                        nameTextStyle: { fontWeight: "bold", fontSize: 11.5 },
                        axisLabel: { fontSize: 10.5 },
                    },
                    visualMap: {
                        dimension: 2,
                        min: zMin,
                        max: zMax,
                        calculable: true,
                        orient: "vertical",
                        right: 4,
                        top: "center",
                        itemHeight: 140,
                        inRange: {
                            color: ["#1e3a8a", "#0284c7", "#10b981", "#f59e0b", "#fef08a"],
                        },
                    },
                    series: surfSeries,
                };
                this._lastPrimaryOption = surfOpt;
                surfChart.setOption(surfOpt, true);
                this.hasChartData = true;
            }
        },

        // ------------------------------------------------------------------
        // Mode 3: Global Attribution (Permutation Loss + Tree Surrogate)
        // ------------------------------------------------------------------
        renderGlobalCharts: function () {
            var glAll = this.structured.global;
            if (!glAll || typeof glAll !== "object") {
                this.hasChartData = false;
                return;
            }
            var self = this;

            // 1) Permutation Importance Canvas
            if (this.globalSubView === "importance" || this.globalSubView === "both") {
                var impChart = this.ensureChart("_primaryChart", "primaryCanvas");
                if (impChart) {
                    impChart.off("click");
                    var mKeys = Object.keys(glAll);
                    if (this.compareModels && mKeys.length >= 2) {
                        var refList = (glAll[this.activeModel] || glAll[mKeys[0]]).permutationImportance || [];
                        var topFeats = refList.slice(0, 12).reverse();
                        var yLabels = topFeats.map(function (f) {
                            return f.display;
                        });
                        var grpSeries = mKeys.map(function (mk, idx) {
                            var mapScore = Object.create(null);
                            var pList = (glAll[mk] && glAll[mk].permutationImportance) || [];
                            for (var j = 0; j < pList.length; j++) {
                                mapScore[pList[j].remapped] = Number(pList[j].normalizedScore) || 0;
                            }
                            return {
                                name: mk,
                                type: "bar",
                                data: topFeats.map(function (f) {
                                    return {
                                        value: mapScore[f.remapped] || 0,
                                        remapped: f.remapped,
                                    };
                                }),
                                itemStyle: { color: PANDORA_PALETTE[idx % PANDORA_PALETTE.length] },
                            };
                        });
                        var mmOpt = {
                            backgroundColor: "#ffffff",
                            legend: { top: 4 },
                            grid: { left: 160, right: 28, top: 38, bottom: 42 },
                            tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
                            xAxis: {
                                type: "value",
                                name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_norm_importance"),
                                nameLocation: "middle",
                                nameGap: 26,
                                max: 100,
                                nameTextStyle: { fontWeight: "bold" },
                            },
                            yAxis: {
                                type: "category",
                                data: yLabels,
                                axisLabel: { width: 145, overflow: "truncate", color: "#1e293b" },
                            },
                            series: grpSeries,
                        };
                        this._lastPrimaryOption = mmOpt;
                        impChart.setOption(mmOpt, true);
                        this.hasChartData = true;
                    } else {
                        var gl = glAll[this.activeModel] || glAll[mKeys[0]];
                        var impRows = ((gl && gl.permutationImportance) || []).slice(0, 16).reverse();
                        var fNames = impRows.map(function (r) {
                            return r.display;
                        });
                        var barData = impRows.map(function (r) {
                            return {
                                value: Number(r.lossDrop) || 0,
                                q05: Number(r.lossDropQ05) || 0,
                                q95: Number(r.lossDropQ95) || 0,
                                remapped: r.remapped,
                                display: r.display,
                            };
                        });
                        var impOpt = {
                            backgroundColor: "#ffffff",
                            grid: { left: 165, right: 32, top: 18, bottom: 44 },
                            tooltip: {
                                trigger: "axis",
                                axisPointer: { type: "shadow" },
                                confine: true,
                                formatter: function (params) {
                                    var p = Array.isArray(params) ? params[0] : params;
                                    var d = p && p.data;
                                    if (!d) return "";
                                    return (
                                        "<strong>" +
                                        escapeHtml(d.display) +
                                        "</strong><br/>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_median_loss")
                                        ) +
                                        " <strong>+" +
                                        escapeHtml(fmtNum(d.value, 4)) +
                                        "</strong><br/>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_interval_q05_q95", {
                                                q05: fmtNum(d.q05, 4),
                                                q95: fmtNum(d.q95, 4),
                                            })
                                        )
                                    );
                                },
                            },
                            xAxis: {
                                type: "value",
                                name:
                                    (gl && gl.lossMetricLabel) ||
                                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_perm_loss"),
                                nameLocation: "middle",
                                nameGap: 28,
                                nameTextStyle: { fontWeight: "bold", color: "#1e293b" },
                            },
                            yAxis: {
                                type: "category",
                                data: fNames,
                                axisLabel: { width: 150, overflow: "truncate", color: "#1e293b", fontWeight: 600 },
                            },
                            series: [
                                {
                                    name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_perm_loss"),
                                    type: "bar",
                                    data: barData,
                                    barMaxWidth: 22,
                                    itemStyle: {
                                        color: "#2563eb",
                                        borderRadius: [0, 5, 5, 0],
                                    },
                                },
                            ],
                        };
                        this._lastPrimaryOption = impOpt;
                        impChart.setOption(impOpt, true);
                        this.hasChartData = barData.length > 0;
                    }

                    impChart.on("click", function (params) {
                        var d = params && params.data;
                        if (d && d.remapped) {
                            self.$emit("inspect-feature-effect", d.remapped);
                        }
                    });
                }
            }

            // 2) Decision-Tree Surrogate Diagram
            if (this.globalSubView === "surrogate" || this.globalSubView === "both") {
                var treeChart = this.ensureChart("_secondaryChart", "secondaryCanvas");
                var glS = glAll[this.activeModel] || glAll[Object.keys(glAll)[0]];
                var treeJson = glS && glS.surrogate ? glS.surrogate.treeDiagram : null;
                if (treeChart && treeJson) {
                    var treeOpt = {
                        backgroundColor: "#ffffff",
                        tooltip: {
                            trigger: "item",
                            triggerOn: "mousemove",
                            confine: true,
                            formatter: function (params) {
                                var d = (params && params.data) || {};
                                if (d.isLeaf) {
                                    return (
                                        "<strong>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_leaf_header", {
                                                nodeId: d.nodeId,
                                                count: d.nSamples,
                                            })
                                        ) +
                                        "</strong><br/>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_branch", {
                                                condition: d.condition,
                                            })
                                        ) +
                                        "<br/>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_surrogate_pred")
                                        ) +
                                        " <strong>" +
                                        escapeHtml(fmtNum(d.prediction, 4)) +
                                        "</strong><br/>" +
                                        escapeHtml(
                                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_blackbox_mean", {
                                                value: fmtNum(d.meanBlackBox, 4),
                                            })
                                        )
                                    );
                                }
                                return (
                                    "<strong>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_node_header", {
                                            nodeId: d.nodeId,
                                            count: d.nSamples,
                                        })
                                    ) +
                                    "</strong><br/>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_split_biomarker")
                                    ) +
                                    " <strong>" +
                                    escapeHtml(d.splitFeature || "") +
                                    "</strong>"
                                );
                            },
                        },
                        series: [
                            {
                                type: "tree",
                                data: [treeJson],
                                top: "8%",
                                left: "12%",
                                bottom: "8%",
                                right: "24%",
                                symbol: "roundRect",
                                symbolSize: [14, 14],
                                edgeShape: "curve",
                                orient: "LR",
                                expandAndCollapse: true,
                                initialTreeDepth: 4,
                                itemStyle: {
                                    color: "#2563eb",
                                    borderColor: "#1e40af",
                                },
                                label: {
                                    position: "top",
                                    verticalAlign: "middle",
                                    align: "center",
                                    fontSize: 11,
                                    lineHeight: 14,
                                    color: "#0f172a",
                                    backgroundColor: "#f8fafc",
                                    borderColor: "#cbd5e1",
                                    borderWidth: 1,
                                    borderRadius: 6,
                                    padding: [4, 7],
                                },
                                leaves: {
                                    itemStyle: { color: "#059669", borderColor: "#047857" },
                                    label: {
                                        position: "right",
                                        verticalAlign: "middle",
                                        align: "left",
                                        backgroundColor: "#ecfdf5",
                                        borderColor: "#6ee7b7",
                                    },
                                },
                            },
                        ],
                    };
                    if (this.globalSubView === "surrogate") {
                        this._lastPrimaryOption = treeOpt;
                    }
                    treeChart.setOption(treeOpt, true);
                    this.hasChartData = true;
                } else if (treeChart) {
                    treeChart.clear();
                }
            }
        },

        // ------------------------------------------------------------------
        // Mode 4: Local Sample Explanations (Single-Sample & 2-Sample Contrastive)
        // ------------------------------------------------------------------
        prepareLocalSampleSpec: function (sExp, isCompactContrast) {
            if (!sExp) {
                return null;
            }
            var self = this;
            var yAxisLbl = this.resolvedYAxisLabel;
            var leftGrid = isCompactContrast ? 166 : 215;
            var labelW = isCompactContrast ? 152 : 200;

            if (this.localView === "lime" && sExp.lime && Array.isArray(sExp.lime.contributions) && sExp.lime.contributions.length > 0) {
                var lContribs = sExp.lime.contributions.slice().reverse();
                var lLabels = lContribs.map(function (c) {
                    return c.ruleDescription || c.display;
                });
                var lMin = 0;
                var lMax = 0;
                var lData = lContribs.map(function (c) {
                    var w = Number(c.weight) || 0;
                    if (w < lMin) lMin = w;
                    if (w > lMax) lMax = w;
                    return {
                        value: w,
                        display: c.display,
                        rawVal: c.value,
                        itemStyle: {
                            color: w >= 0 ? "#2563eb" : "#dc2626",
                            borderRadius: w >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4],
                        },
                    };
                });
                return {
                    minX: lMin,
                    maxX: lMax,
                    buildOption: function (xLo, xHi) {
                        return {
                            backgroundColor: "#ffffff",
                            grid: { left: leftGrid, right: 30, top: 20, bottom: 44 },
                            tooltip: {
                                trigger: "axis",
                                axisPointer: { type: "shadow" },
                                confine: true,
                            },
                            xAxis: {
                                type: "value",
                                name: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.axis_lime_weight", {
                                    yAxisLabel: yAxisLbl,
                                }),
                                nameLocation: "middle",
                                nameGap: 28,
                                min: xLo,
                                max: xHi,
                                axisLabel: { hideOverlap: true, showMaxLabel: false, showMinLabel: false },
                                nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 11.5 },
                            },
                            yAxis: {
                                type: "category",
                                data: lLabels,
                                axisLabel: { width: labelW, overflow: "truncate", fontSize: 11, color: "#0f172a" },
                            },
                            series: [
                                {
                                    name: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_lime_weight"),
                                    type: "bar",
                                    data: lData,
                                    barMaxWidth: 20,
                                },
                            ],
                        };
                    },
                };
            }

            var sh = sExp.shapley;
            if (!sh || !Array.isArray(sh.contributions) || sh.contributions.length === 0) {
                return null;
            }
            var baseV = Number(sh.baseline) || 0;
            var predV = Number(sh.prediction) || 0;
            var steps = [];
            var cur = baseV;
            for (var i = 0; i < sh.contributions.length; i++) {
                var cb = sh.contributions[i];
                var phi = Number(cb.phi) || 0;
                var next = cur + phi;
                var lbl = cb.featureValueLabel || cb.display;
                if (cb.cohortPercentile !== null && cb.cohortPercentile !== undefined && !cb.isRemainder) {
                    lbl = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.percentile_suffix", {
                        value: lbl,
                        percentile: cb.cohortPercentile,
                    });
                }
                steps.push({
                    label: lbl,
                    start: cur,
                    end: next,
                    low: Math.min(cur, next),
                    span: Math.abs(phi),
                    phi: phi,
                    isRemainder: Boolean(cb.isRemainder),
                });
                cur = next;
            }

            var revSteps = steps.slice().reverse();
            var yCats = revSteps.map(function (st) {
                return st.label;
            });
            var minX = Math.min(baseV, predV);
            var maxX = Math.max(baseV, predV);
            for (var sIdx = 0; sIdx < revSteps.length; sIdx++) {
                if (revSteps[sIdx].low < minX) minX = revSteps[sIdx].low;
                if (revSteps[sIdx].low + revSteps[sIdx].span > maxX) maxX = revSteps[sIdx].low + revSteps[sIdx].span;
            }

            var customData = revSteps.map(function (st, rowIdx) {
                return {
                    value: [rowIdx, st.start, st.end, st.phi],
                    labelName: st.label,
                    isRemainder: st.isRemainder,
                };
            });

            return {
                minX: minX,
                maxX: maxX,
                buildOption: function (xLo, xHi) {
                    return {
                        backgroundColor: "#ffffff",
                        grid: { left: leftGrid, right: 38, top: 28, bottom: 48 },
                        tooltip: {
                            trigger: "item",
                            confine: true,
                            formatter: function (params) {
                                var d = params && params.data;
                                var v = (d && d.value) || [];
                                var phiVal = Number(v[3]) || 0;
                                return (
                                    "<strong>" +
                                    escapeHtml(d ? d.labelName : "") +
                                    "</strong><br/>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_shapley_phi")
                                    ) +
                                    " <strong>" +
                                    (phiVal >= 0 ? "+" : "") +
                                    escapeHtml(fmtNum(phiVal, 4)) +
                                    "</strong><br/>" +
                                    escapeHtml(
                                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.tooltip_cumulative")
                                    ) +
                                    " " +
                                    escapeHtml(fmtNum(v[1], 4)) +
                                    " &rarr; <strong>" +
                                    escapeHtml(fmtNum(v[2], 4)) +
                                    "</strong>"
                                );
                            },
                        },
                        xAxis: {
                            type: "value",
                            name: yAxisLbl,
                            nameLocation: "middle",
                            nameGap: 30,
                            min: xLo,
                            max: xHi,
                            axisLabel: { hideOverlap: true, showMaxLabel: false, showMinLabel: false },
                            nameTextStyle: { fontWeight: "bold", color: "#1e293b", fontSize: 11.5 },
                            splitLine: { lineStyle: { color: "#f1f5f9" } },
                        },
                        yAxis: {
                            type: "category",
                            data: yCats,
                            axisLabel: { width: labelW, overflow: "truncate", fontSize: 11, color: "#0f172a", fontWeight: 600 },
                        },
                        series: [
                            {
                                name: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.series_shapley_attr"),
                                type: "custom",
                                renderItem: function (params, api) {
                                    var catIndex = api.value(0);
                                    var startVal = api.value(1);
                                    var endVal = api.value(2);
                                    var phiVal = api.value(3);
                                    var startCoord = api.coord([startVal, catIndex]);
                                    var endCoord = api.coord([endVal, catIndex]);
                                    var bandSize = api.size([0, 1])[1] * 0.62;
                                    var xLeft = Math.min(startCoord[0], endCoord[0]);
                                    var width = Math.max(2.5, Math.abs(endCoord[0] - startCoord[0]));
                                    var fillCol = phiVal >= 0 ? "#2563eb" : "#dc2626";
                                    return {
                                        type: "rect",
                                        shape: {
                                            x: xLeft,
                                            y: startCoord[1] - bandSize / 2,
                                            width: width,
                                            height: bandSize,
                                            r: 3,
                                        },
                                        style: api.style({
                                            fill: fillCol,
                                        }),
                                    };
                                },
                                data: customData,
                                markLine: {
                                    silent: true,
                                    symbol: "none",
                                    data: [
                                        {
                                            xAxis: baseV,
                                            lineStyle: { color: "#64748b", type: "dashed", width: 1.4 },
                                            label: {
                                                formatter: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.mark_baseline_expectation", {
                                                    value: fmtNum(baseV, 3),
                                                }),
                                                position: "end",
                                                color: "#475569",
                                                fontSize: 10.5,
                                            },
                                        },
                                        {
                                            xAxis: predV,
                                            lineStyle: { color: "#0f172a", type: "solid", width: 1.8 },
                                            label: {
                                                formatter: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.mark_sample_prediction", {
                                                    value: fmtNum(predV, 3),
                                                }),
                                                position: "end",
                                                color: "#0f172a",
                                                fontWeight: "bold",
                                                fontSize: 10.5,
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    };
                },
            };
        },

        renderLocalChart: function () {
            if (this.isLocalContrastActive) {
                var chartA = this.ensureChart("_primaryChart", "primaryCanvas");
                var chartB = this.ensureChart("_secondaryChart", "secondaryCanvas");
                if (!chartA || !chartB) {
                    return;
                }
                chartA.off("click");
                chartB.off("click");

                var specA = this.prepareLocalSampleSpec(this.localSampleA, true);
                var specB = this.prepareLocalSampleSpec(this.localSampleB, true);
                if (!specA || !specB) {
                    chartA.clear();
                    chartB.clear();
                    this.hasChartData = false;
                    return;
                }
                var gMin = Math.min(specA.minX, specB.minX);
                var gMax = Math.max(specA.maxX, specB.maxX);
                var gPad = Math.max(0.03, (gMax - gMin) * 0.16);
                var xLo = Number((gMin - gPad).toFixed(4));
                var xHi = Number((gMax + gPad).toFixed(4));

                var optA = specA.buildOption(xLo, xHi);
                var optB = specB.buildOption(xLo, xHi);
                this._lastPrimaryOption = optA;
                chartA.setOption(optA, true);
                chartB.setOption(optB, true);
                this.hasChartData = true;
                return;
            }

            var chart = this.ensureChart("_primaryChart", "primaryCanvas");
            if (!chart) return;
            chart.off("click");

            var spec = this.prepareLocalSampleSpec(this.localSampleA, false);
            if (!spec) {
                chart.clear();
                this.hasChartData = false;
                return;
            }
            var padX = Math.max(0.03, (spec.maxX - spec.minX) * 0.16);
            var opt = spec.buildOption(Number((spec.minX - padX).toFixed(4)), Number((spec.maxX + padX).toFixed(4)));
            this._lastPrimaryOption = opt;
            chart.setOption(opt, true);
            this.hasChartData = true;
        },

        // ------------------------------------------------------------------
        // Export & Publication Figure Pack Pinning
        // ------------------------------------------------------------------
        buildStandaloneSvg: function () {
            if (!this._lastPrimaryOption) {
                return "";
            }
            return renderEchartsOptionToSvg(echarts, this._lastPrimaryOption, 1020, 620);
        },
        handleExportInteractiveSvg: function () {
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toast_export_svg_failed")
                );
                return;
            }
            var slug = (this.chartTitle || "model_interpretation").toLowerCase().replace(/[^a-z0-9]+/g, "_");
            triggerBlobDownload(new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" }), slug + ".svg");
        },
        handleTogglePin: function () {
            var self = this;
            if (this.isPinned) {
                unpinFigure(this.pinSignature).then(function () {
                    self.$message.info(
                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toast_unpinned")
                    );
                });
                return;
            }
            var svgXml = this.buildStandaloneSvg();
            if (!svgXml) {
                this.$message.warning(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toast_pin_empty")
                );
                return;
            }
            pinFigure({
                signature: this.pinSignature,
                stage: "exploration_interpretation",
                title: this.chartTitle,
                subtitle: this.chartSubtitle,
                svgText: svgXml,
                caption: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.pin_caption", {
                    title: this.chartTitle,
                    yAxisLabel: this.resolvedYAxisLabel,
                }),
            })
                .then(function () {
                    self.$message.success(
                        self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toast_pinned")
                    );
                })
                .catch(function (err) {
                    self.$message.warning(
                        (err && err.message) ||
                            self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.chart.toast_pin_failed")
                    );
                });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.interp-interactive-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-sizing: border-box;
    max-width: 100%;
}

.interactive-stage-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 10px;
    margin-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.stage-title-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.stage-live-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #2563eb;
    flex-shrink: 0;
}

.stage-title-text {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
}

.stage-subtitle-text {
    font-size: 12px;
    color: #64748b;
}

.stage-layer-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
}

.layer-toggle-item,
.table-header-help {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
}

.echarts-canvas {
    width: 100%;
    min-height: 410px;

    &.is-interaction-bar,
    &.is-interaction-surface {
        min-height: 390px;
    }
    &.is-surrogate-tree {
        min-height: 340px;
    }
    &.is-local-contrast {
        min-height: 375px;
    }
}

.interactions-dual-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
    gap: 12px;
}

.local-contrast-stage-wrap {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.local-contrast-dual-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}

.interaction-panel-box {
    border: 1px solid #f1f5f9;
    border-radius: 8px;
    padding: 8px;
    min-width: 0;
}

.mini-panel-caption {
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
    margin-bottom: 6px;
}

.contrast-panel-caption {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    color: #334155;
}

.contrast-slot-badge {
    font-size: 10.5px;
    font-weight: 800;
    padding: 1px 6px;
    border-radius: 4px;
    text-transform: uppercase;

    &.is-a {
        background: #dbeafe;
        color: #1e40af;
    }
    &.is-b {
        background: #ede9fe;
        color: #5b21b6;
    }
}

.contrast-feat-link {
    padding: 0;
    border: none;
    background: transparent;
    color: #1e40af;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    text-align: left;

    &:hover {
        text-decoration: underline;
    }
}

.contrast-val-meta {
    color: #475569;
    margin-right: 6px;
}

.contrast-attr-tag {
    font-weight: 700;
    font-size: 11.5px;

    &.is-pos {
        color: #1d4ed8;
    }
    &.is-neg {
        color: #b91c1c;
    }
}

.contrast-delta-pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11.5px;

    &.is-pos {
        background: #dbeafe;
        color: #1e40af;
    }
    &.is-neg {
        background: #fee2e2;
        color: #991b1b;
    }
}

.global-stage-wrap {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.surrogate-rules-table-wrap {
    margin-top: 10px;
}

.rules-table-heading {
    font-size: 12.5px;
    font-weight: 700;
    color: #1e293b;
    margin-bottom: 6px;
}

@media (max-width: 960px) {
    .interactions-dual-grid,
    .local-contrast-dual-grid {
        grid-template-columns: minmax(0, 1fr);
    }
    .echarts-canvas {
        min-height: 340px;
    }
}
</style>
