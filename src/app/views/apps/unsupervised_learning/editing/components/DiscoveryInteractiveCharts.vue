<template>
    <div class="dic-card" :class="{ 'is-compact': isCompact }">
        <!-- Compact Contextual Top Bar -->
        <div class="dic-toolbar">
            <div class="dic-toolbar-left">
                <span class="dic-title" :title="resolvedTitle">{{ resolvedTitle }}</span>

                <!-- Overview inline switcher -->
                <el-radio-group
                    v-if="mode === 'overview' && hasOverviewData"
                    v-model="internalSubMode"
                    size="mini"
                    class="dic-mini-toggle"
                    @change="handleOverviewSubModeChange"
                >
                    <el-radio-button :label="'missingness'">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.missingness") }}</el-radio-button>
                    <el-radio-button :label="'distribution'" :disabled="distributionList.length === 0">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.distributions") }}</el-radio-button>
                </el-radio-group>

                <!-- Overview Distribution column selector & chart type -->
                <template v-if="mode === 'overview' && internalSubMode === 'distribution' && distributionList.length > 0">
                    <el-select
                        v-model="selectedDistColumn"
                        size="mini"
                        filterable
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.column_placeholder')"
                        class="dic-col-select"
                    >
                        <el-option
                            v-for="item in distributionList"
                            :key="item.column"
                            :label="item.column"
                            :value="item.column"
                        >
                            <span class="dic-opt-name">{{ item.column }}</span>
                            <span class="dic-opt-type">{{ item.type === "numeric" ? $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.type_num_short") : $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.type_cat_short") }}</span>
                        </el-option>
                    </el-select>

                    <el-radio-group
                        v-if="activeDistribution && activeDistribution.type === 'numeric'"
                        v-model="distChartType"
                        size="mini"
                        class="dic-mini-toggle"
                    >
                        <el-radio-button :label="'boxplot'">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.boxplot") }}</el-radio-button>
                        <el-radio-button :label="'histogram'">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.histogram") }}</el-radio-button>
                    </el-radio-group>
                </template>

                <!-- Correlation inline controls -->
                <template v-if="mode === 'correlation' && hasCorrelationMatrix">
                    <label class="dic-switch-label">
                        <el-switch v-model="showCorrValues" size="mini"></el-switch>
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.show_r_values") }}</span>
                    </label>
                    <el-button
                        v-if="topPairsRows.length > 0"
                        size="mini"
                        :type="showTopPairs ? 'primary' : 'default'"
                        plain
                        icon="el-icon-s-data"
                        @click="showTopPairs = !showTopPairs"
                    >
                        {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.top_pairs_btn", { count: topPairsRows.length }) }}
                    </el-button>
                </template>

                <!-- Clustering inline brush toggle -->
                <template v-if="mode === 'clustering' && canBrushSamples">
                    <el-button
                        size="mini"
                        :type="brushModeActive ? 'primary' : 'default'"
                        :plain="!brushModeActive"
                        icon="el-icon-crop"
                        @click="toggleBrushMode"
                    >
                        {{ brushModeActive ? $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.brushing_on") : $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.brush_samples") }}
                    </el-button>
                </template>
            </div>

            <div class="dic-toolbar-right">
                <el-button
                    v-if="canRenderChart"
                    size="mini"
                    plain
                    icon="el-icon-download"
                    :title="$t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.svg_title')"
                    @click="handleDownloadSvg"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.svg") }}
                </el-button>
                <el-button
                    v-if="canRenderChart"
                    size="mini"
                    :type="isPinned ? 'success' : 'default'"
                    :plain="!isPinned"
                    :icon="isPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                    :loading="pinBusy"
                    :title="isPinned ? $t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.pin_title_remove') : $t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.pin_title_add')"
                    @click="handleTogglePin"
                >
                    {{ isPinned ? $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.pinned") : $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.toolbar.pin") }}
                </el-button>
            </div>
        </div>

        <!-- Clustering Sample Brush Strip -->
        <div
            v-if="mode === 'clustering' && canBrushSamples && (brushModeActive || brushedRowIndices.length > 0)"
            key="dic-cluster-brush-strip"
            class="dic-brush-strip"
        >
            <span class="dic-brush-summary tabular-num">
                <i class="el-icon-crop"></i>
                <template v-if="brushedRowIndices.length > 0">
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.selected_summary", { selected: brushedRowIndices.length, total: totalBrushableSamples }) }}
                </template>
                <template v-else>
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.drag_hint") }}
                </template>
            </span>
            <div class="dic-brush-actions">
                <el-button
                    size="mini"
                    type="primary"
                    plain
                    icon="el-icon-document-add"
                    :loading="exporting"
                    :disabled="brushedRowIndices.length === 0 || exporting"
                    @click="emitExportBrushed('subset')"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.save_subset_csv") }}
                </el-button>
                <el-button
                    size="mini"
                    type="success"
                    plain
                    icon="el-icon-collection-tag"
                    :loading="exporting"
                    :disabled="brushedRowIndices.length === 0 || brushedRowIndices.length >= totalBrushableSamples || exporting"
                    :title="brushedRowIndices.length >= totalBrushableSamples ? $t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.annotated_disabled_title') : $t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.annotated_enabled_title')"
                    @click="emitExportBrushed('annotated')"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.brush.save_annotated_csv") }}
                </el-button>
                <el-button
                    size="mini"
                    plain
                    icon="el-icon-close"
                    :disabled="brushedRowIndices.length === 0 || exporting"
                    @click="clearBrushSelection"
                >
                    {{ $t("globals.common.clear") }}
                </el-button>
            </div>
        </div>

        <!-- Chart Canvas or Skeleton / Empty / Truncated State -->
        <div
            v-if="canRenderChart"
            :key="canvasWrapperKey"
            class="dic-chart-wrap"
        >
            <div v-if="loading" class="pandora-refresh-overlay" role="status" aria-live="polite">
                <span class="pandora-refresh-pill">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.updating_chart") }}</span>
                </span>
            </div>
            <div
                ref="chartEl"
                class="dic-chart-host"
                :class="{ 'pandora-stage-refreshing': loading }"
                :style="{ height: resolvedHeight + 'px' }"
            ></div>
        </div>
        <div
            v-else-if="loading"
            key="dic-skeleton-state"
            class="dic-skeleton-wrap"
        >
            <div class="pandora-refresh-overlay" role="status" aria-live="polite">
                <span class="pandora-refresh-pill">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.updating_chart") }}</span>
                </span>
            </div>
            <pandora-skeleton
                :variant="mode === 'overview' ? 'chart' : 'scatter'"
                :min-height="resolvedHeight + 'px'"
                class="dic-skeleton"
                :aria-label="$t('views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.updating_chart')"
            />
        </div>
        <div
            v-else-if="isTruncated"
            key="dic-truncated-state"
            class="dic-empty-state"
        >
            <i class="el-icon-warning-outline dic-empty-icon is-warn"></i>
            <div class="dic-empty-title">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.limit_reached") }}</div>
            <div class="dic-empty-desc">{{ truncatedReason }}</div>
        </div>
        <div
            v-else
            key="dic-empty-state"
            class="dic-empty-state"
        >
            <i class="el-icon-data-analysis dic-empty-icon"></i>
            <div class="dic-empty-title">{{ emptyStateTitle }}</div>
            <div class="dic-empty-desc">{{ emptyStateDescription }}</div>
        </div>

        <!-- Overview Missingness Color Key -->
        <div
            v-if="mode === 'overview' && internalSubMode === 'missingness' && missingnessRows.length > 0"
            key="dic-miss-legend"
            class="dic-meta-strip"
        >
            <span class="dic-key-item"><i class="dic-swatch" style="background: #10b981;"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.missingness.lt_5") }}</span>
            <span class="dic-key-item"><i class="dic-swatch" style="background: #f59e0b;"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.missingness.between_5_20") }}</span>
            <span class="dic-key-item"><i class="dic-swatch" style="background: #e11d48;"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.missingness.gte_20") }}</span>
            <span class="dic-key-note tabular-num">
                {{ $tc("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.missingness.showing_count", missingnessRows.length, { count: missingnessRows.length }) }}
            </span>
        </div>

        <!-- Correlation Selected Pair Readout Chip Strip -->
        <div
            v-if="mode === 'correlation' && selectedPair"
            key="dic-corr-selected-pair"
            class="dic-pair-strip tabular-num"
        >
            <span class="dic-pair-chip">
                <strong>{{ selectedPair.featureA }}</strong>
                <span class="dic-pair-sep">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.vs") }}</span>
                <strong>{{ selectedPair.featureB }}</strong>
                <span class="dic-pair-dot">&middot;</span>
                <span :class="corrValueClass(selectedPair.r)">r = {{ formatCorr(selectedPair.r, 3) }}</span>
                <template v-if="selectedPair.pValue !== null">
                    <span class="dic-pair-dot">&middot;</span>
                    <span>p = {{ formatPValue(selectedPair.pValue) }}</span>
                </template>
                <template v-if="selectedPair.qValue !== null">
                    <span class="dic-pair-dot">&middot;</span>
                    <span>q = {{ formatPValue(selectedPair.qValue) }}</span>
                </template>
            </span>
            <el-button
                type="text"
                size="mini"
                icon="el-icon-close"
                class="dic-pair-clear"
                @click="selectedPair = null"
            >
                {{ $t("globals.common.clear") }}
            </el-button>
        </div>
        <div
            v-else-if="mode === 'correlation' && hasCorrelationMatrix"
            key="dic-corr-pair-hint"
            class="dic-meta-strip"
        >
            <span class="dic-key-note">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.click_hint") }}</span>
        </div>

        <!-- Correlation Top 15 Strongest Pairs Table -->
        <div
            v-if="mode === 'correlation' && topPairsRows.length > 0 && (showTopPairs || isTruncated)"
            key="dic-corr-top-pairs"
            class="dic-top-pairs"
        >
            <div class="dic-top-pairs-header">
                <span>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.top_pairs_heading", { count: topPairsRows.length }) }}</span>
                <span class="dic-key-note">{{ correlationMethodLabel }}</span>
            </div>
            <div class="dic-table-scroll">
                <table class="dic-pairs-table tabular-num">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.col_feature_a") }}</th>
                            <th>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.col_feature_b") }}</th>
                            <th class="is-right">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.col_r") }}</th>
                            <th v-if="topPairsHasP" class="is-right">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.col_p_value") }}</th>
                            <th v-if="topPairsHasQ" class="is-right">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.col_q_value") }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="(pair, idx) in topPairsRows"
                            :key="'tp-' + idx + '-' + pair.featureA + '-' + pair.featureB"
                            :class="{ 'is-selected': isPairSelected(pair) }"
                            @click="selectTopPair(pair)"
                        >
                            <td>{{ idx + 1 }}</td>
                            <td :title="pair.featureA">{{ pair.featureA }}</td>
                            <td :title="pair.featureB">{{ pair.featureB }}</td>
                            <td class="is-right" :class="corrValueClass(pair.r)">{{ formatSignedCorr(pair.r, 3) }}</td>
                            <td v-if="topPairsHasP" class="is-right">{{ pair.pValue !== null ? formatPValue(pair.pValue) : "—" }}</td>
                            <td v-if="topPairsHasQ" class="is-right">{{ pair.qValue !== null ? formatPValue(pair.qValue) : "—" }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Clustering Annotation Track Legend -->
        <div
            v-if="mode === 'clustering' && hasClusteringMatrix && annotationLegends.length > 0"
            key="dic-cluster-ann-legend"
            class="dic-ann-legend"
        >
            <div
                v-for="track in annotationLegends"
                :key="'ann-' + track.name"
                class="dic-ann-track"
            >
                <span class="dic-ann-name">{{ track.name }}:</span>
                <template v-if="track.type === 'numeric'">
                    <span class="dic-ann-grad-wrap tabular-num">
                        <span>{{ formatCompactNum(track.min) }}</span>
                        <span class="dic-ann-grad"></span>
                        <span>{{ formatCompactNum(track.max) }}</span>
                    </span>
                </template>
                <template v-else>
                    <span
                        v-for="entry in track.entries"
                        :key="track.name + '-' + entry.label"
                        class="dic-key-item"
                    >
                        <i class="dic-swatch" :style="{ background: entry.color }"></i>
                        <span>{{ entry.label }}</span>
                    </span>
                    <span v-if="track.extraCount > 0" class="dic-key-note">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.annotations.more_count", { count: track.extraCount }) }}</span>
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import {
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";
import { triggerBlobDownload } from "@/utils/plotMedia";

var RDBU_COLORS = ["#2563eb", "#93c5fd", "#f8fafc", "#fca5a5", "#dc2626"];
var NUMERIC_ANN_STOPS = [
    [224, 242, 254],
    [56, 189, 248],
    [3, 105, 161],
    [30, 58, 138]
];
var NA_COLOR = "#cbd5e1";
var MAX_ANN_TRACKS = 8;

function asScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : null;
    }
    return val;
}

function asArray(val) {
    return Array.isArray(val) ? val : [];
}

function toFiniteNum(val) {
    var raw = asScalar(val);
    if (raw === null || typeof raw === "undefined" || raw === "" || typeof raw === "boolean") {
        return null;
    }
    var n = Number(raw);
    return isFinite(n) ? n : null;
}

function asString(val, fallback) {
    var raw = asScalar(val);
    if (raw === null || typeof raw === "undefined") {
        return typeof fallback === "string" ? fallback : "";
    }
    return String(raw);
}

function escapeHtml(raw) {
    return String(raw === null || typeof raw === "undefined" ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function truncateLabel(raw, maxLen) {
    var str = asString(raw, "");
    var cap = typeof maxLen === "number" && maxLen > 3 ? maxLen : 16;
    if (str.length <= cap) {
        return str;
    }
    return str.substring(0, cap - 1) + "\u2026";
}

function sanitizeSlug(raw, fallback) {
    var str = asString(raw, fallback || "figure")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return str || (fallback || "figure");
}

function formatCompactNum(val) {
    var n = toFiniteNum(val);
    if (n === null) {
        return "NA";
    }
    var abs = Math.abs(n);
    if (abs === 0) {
        return "0";
    }
    if (abs >= 10000 || abs < 0.001) {
        return n.toExponential(2);
    }
    if (abs >= 100) {
        return n.toFixed(1).replace(/\.0$/, "");
    }
    if (abs >= 1) {
        return n.toFixed(2).replace(/\.?0+$/, "");
    }
    return n.toFixed(3).replace(/\.?0+$/, "");
}

function formatPValue(val) {
    var n = toFiniteNum(val);
    if (n === null) {
        return "NA";
    }
    if (n < 0.0001) {
        return n === 0 ? "< 1e-16" : n.toExponential(2);
    }
    return n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function formatSignificanceStars(pVal, qVal, pAdjusted, sigLevel) {
    var metric = pAdjusted && qVal !== null ? qVal : pVal;
    if (metric === null) {
        return "";
    }
    var alpha = sigLevel !== null && sigLevel > 0 ? sigLevel : 0.05;
    if (metric < 0.001) {
        return "***";
    }
    if (metric < 0.01) {
        return "**";
    }
    if (metric < alpha) {
        return "*";
    }
    return "";
}

function hexToRgba(hex, alpha) {
    var clean = String(hex || "#2563eb").replace("#", "");
    if (clean.length === 3) {
        clean = clean.charAt(0) + clean.charAt(0) + clean.charAt(1) + clean.charAt(1) + clean.charAt(2) + clean.charAt(2);
    }
    var r = parseInt(clean.substring(0, 2), 16);
    var g = parseInt(clean.substring(2, 4), 16);
    var b = parseInt(clean.substring(4, 6), 16);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) {
        return "rgba(37, 99, 235, " + alpha + ")";
    }
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
}

function interpolateNumericAnnColor(t) {
    var clamped = Math.max(0, Math.min(1, isFinite(t) ? t : 0.5));
    var scaled = clamped * (NUMERIC_ANN_STOPS.length - 1);
    var idx = Math.min(NUMERIC_ANN_STOPS.length - 2, Math.floor(scaled));
    var frac = scaled - idx;
    var c0 = NUMERIC_ANN_STOPS[idx];
    var c1 = NUMERIC_ANN_STOPS[idx + 1];
    var r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
    var g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
    var b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
    return "rgb(" + r + "," + g + "," + b + ")";
}

function missingnessBarColor(naPct) {
    if (naPct >= 20) {
        return "#e11d48";
    }
    if (naPct >= 5) {
        return "#f59e0b";
    }
    return "#10b981";
}

function buildAnnotationMeta(rawAnnotations, nSamples, trackFallbackFn) {
    var list = asArray(rawAnnotations).slice(0, MAX_ANN_TRACKS);
    var tracks = [];
    var legends = [];
    for (var t = 0; t < list.length; t++) {
        var ann = list[t];
        if (!ann || typeof ann !== "object") {
            continue;
        }
        var fallbackName = typeof trackFallbackFn === "function" ? trackFallbackFn(t + 1) : String(t + 1);
        var name = asString(ann.name, fallbackName);
        var type = asString(ann.type, "categorical") === "numeric" ? "numeric" : "categorical";
        var vals = asArray(ann.values);
        if (type === "numeric") {
            var minV = Infinity;
            var maxV = -Infinity;
            var nums = [];
            for (var i = 0; i < nSamples; i++) {
                var nv = i < vals.length ? toFiniteNum(vals[i]) : null;
                nums.push(nv);
                if (nv !== null) {
                    if (nv < minV) {
                        minV = nv;
                    }
                    if (nv > maxV) {
                        maxV = nv;
                    }
                }
            }
            var span = isFinite(minV) && isFinite(maxV) ? maxV - minV : 0;
            var numColors = [];
            var numLabels = [];
            for (var j = 0; j < nSamples; j++) {
                if (nums[j] === null) {
                    numColors.push(NA_COLOR);
                    numLabels.push("NA");
                } else {
                    var ratio = span > 0 ? (nums[j] - minV) / span : 0.5;
                    numColors.push(interpolateNumericAnnColor(ratio));
                    numLabels.push(formatCompactNum(nums[j]));
                }
            }
            tracks.push({
                name: name,
                type: "numeric",
                colors: numColors,
                labels: numLabels
            });
            if (isFinite(minV) && isFinite(maxV)) {
                legends.push({
                    name: name,
                    type: "numeric",
                    min: minV,
                    max: maxV
                });
            }
        } else {
            var levelMap = Object.create(null);
            var levelOrder = [];
            var catLabels = [];
            for (var c = 0; c < nSamples; c++) {
                var raw = c < vals.length ? asScalar(vals[c]) : null;
                var txt = raw === null || typeof raw === "undefined" || String(raw).trim() === "" || String(raw) === "NA"
                    ? "NA"
                    : String(raw);
                catLabels.push(txt);
                if (txt !== "NA" && !levelMap[txt]) {
                    var colorIdx = (levelOrder.length + t * 3) % PANDORA_PALETTE.length;
                    levelMap[txt] = PANDORA_PALETTE[colorIdx];
                    levelOrder.push(txt);
                }
            }
            var catColors = [];
            for (var k = 0; k < nSamples; k++) {
                catColors.push(catLabels[k] === "NA" ? NA_COLOR : levelMap[catLabels[k]]);
            }
            tracks.push({
                name: name,
                type: "categorical",
                colors: catColors,
                labels: catLabels
            });
            var entries = [];
            var maxLegend = 10;
            for (var m = 0; m < levelOrder.length && m < maxLegend; m++) {
                entries.push({
                    label: levelOrder[m],
                    color: levelMap[levelOrder[m]]
                });
            }
            legends.push({
                name: name,
                type: "categorical",
                entries: entries,
                extraCount: Math.max(0, levelOrder.length - maxLegend)
            });
        }
    }
    return {
        tracks: tracks,
        legends: legends
    };
}

export default {
    name: "DiscoveryInteractiveCharts",
    props: {
        mode: {
            type: String,
            required: true,
            validator: function(v) {
                return v === "overview" || v === "correlation" || v === "clustering";
            }
        },
        interactiveData: {
            type: Object,
            default: null
        },
        subMode: {
            type: String,
            default: ""
        },
        title: {
            type: String,
            default: ""
        },
        height: {
            type: Number,
            default: 480
        },
        fileName: {
            type: String,
            default: "dataset"
        },
        loading: {
            type: Boolean,
            default: false
        },
        exporting: {
            type: Boolean,
            default: false
        }
    },
    data: function() {
        return {
            internalSubMode: this.subMode === "distribution" ? "distribution" : "missingness",
            selectedDistColumn: "",
            distChartType: "boxplot",
            showCorrValues: false,
            showTopPairs: false,
            selectedPair: null,
            brushModeActive: false,
            brushedColIndices: [],
            isPinned: false,
            pinBusy: false,
            viewportWidth: typeof window !== "undefined" ? window.innerWidth : 1440
        };
    },
    computed: {
        isCompact: function() {
            return this.viewportWidth < 640;
        },
        isTruncated: function() {
            return Boolean(this.interactiveData && asScalar(this.interactiveData.interactiveTruncated) === true);
        },
        truncatedReason: function() {
            var reason = this.interactiveData ? asString(this.interactiveData.interactiveLimitReason, "") : "";
            if (reason) {
                return reason;
            }
            if (this.mode === "correlation") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.truncated_correlation");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.truncated_clustering");
        },
        missingnessRows: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.missingness)) {
                return [];
            }
            var out = [];
            for (var i = 0; i < this.interactiveData.missingness.length; i++) {
                var r = this.interactiveData.missingness[i];
                if (!r || typeof r !== "object") {
                    continue;
                }
                var naPct = toFiniteNum(r.naPct);
                out.push({
                    column: asString(r.column, this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.col_fallback", { index: i + 1 })),
                    dataType: asString(r.dataType, this.$t("globals.common.unknown").toLowerCase()),
                    naCount: toFiniteNum(r.naCount) || 0,
                    naPct: naPct !== null ? naPct : 0,
                    completeCount: toFiniteNum(r.completeCount) || 0,
                    uniqueCount: toFiniteNum(r.uniqueCount) || 0
                });
            }
            out.sort(function(a, b) {
                return b.naPct - a.naPct;
            });
            return out;
        },
        distributionList: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.distributions)) {
                return [];
            }
            var out = [];
            for (var i = 0; i < this.interactiveData.distributions.length; i++) {
                var d = this.interactiveData.distributions[i];
                if (!d || typeof d !== "object") {
                    continue;
                }
                var col = asString(d.column, "");
                var type = asString(d.type, "");
                if (!col || (type !== "numeric" && type !== "categorical")) {
                    continue;
                }
                out.push({
                    column: col,
                    type: type,
                    groups: asArray(d.groups),
                    histogram: d.histogram && typeof d.histogram === "object" ? d.histogram : null,
                    categories: asArray(d.categories)
                });
            }
            return out;
        },
        activeDistribution: function() {
            var list = this.distributionList;
            if (list.length === 0) {
                return null;
            }
            for (var i = 0; i < list.length; i++) {
                if (list[i].column === this.selectedDistColumn) {
                    return list[i];
                }
            }
            return list[0];
        },
        hasOverviewData: function() {
            return this.missingnessRows.length > 0 || this.distributionList.length > 0;
        },
        corrLabels: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.labels)) {
                return [];
            }
            return this.interactiveData.labels.map(function(lbl) {
                return asString(lbl, "");
            });
        },
        corrCells: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.cells)) {
                return [];
            }
            var plotType = asString(this.interactiveData.plotType, "full").toLowerCase();
            var raw = this.interactiveData.cells;
            var out = [];
            for (var i = 0; i < raw.length; i++) {
                var c = raw[i];
                if (!Array.isArray(c) || c.length < 3) {
                    continue;
                }
                var ci = toFiniteNum(c[0]);
                var ri = toFiniteNum(c[1]);
                var rv = toFiniteNum(c[2]);
                if (ci === null || ri === null || rv === null) {
                    continue;
                }
                if (plotType === "lower" && ri < ci) {
                    continue;
                }
                if (plotType === "upper" && ri > ci) {
                    continue;
                }
                var pv = c.length >= 4 ? toFiniteNum(c[3]) : null;
                var qv = c.length >= 5 ? toFiniteNum(c[4]) : null;
                out.push([ci, ri, rv, pv, qv]);
            }
            return out;
        },
        hasCorrelationMatrix: function() {
            return !this.isTruncated && this.corrLabels.length > 0 && this.corrCells.length > 0;
        },
        correlationMethodRaw: function() {
            var m = this.interactiveData ? asString(this.interactiveData.method, "") : "";
            return m ? m.charAt(0).toUpperCase() + m.slice(1) : "";
        },
        correlationMethodLabel: function() {
            var m = this.interactiveData ? asString(this.interactiveData.method, "").toLowerCase() : "";
            if (!m) {
                return "";
            }
            if (m === "pearson") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.methods.pearson");
            }
            if (m === "spearman") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.methods.spearman");
            }
            if (m === "kendall") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.correlation.methods.kendall");
            }
            return m.charAt(0).toUpperCase() + m.slice(1);
        },
        topPairsRows: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.topPairs)) {
                return [];
            }
            var out = [];
            var raw = this.interactiveData.topPairs;
            for (var i = 0; i < raw.length && out.length < 15; i++) {
                var p = raw[i];
                if (!p || typeof p !== "object") {
                    continue;
                }
                var rv = toFiniteNum(p.r);
                if (rv === null) {
                    continue;
                }
                out.push({
                    featureA: asString(p.featureA, ""),
                    featureB: asString(p.featureB, ""),
                    r: rv,
                    pValue: toFiniteNum(p.pValue),
                    qValue: toFiniteNum(p.qValue)
                });
            }
            return out;
        },
        topPairsHasP: function() {
            for (var i = 0; i < this.topPairsRows.length; i++) {
                if (this.topPairsRows[i].pValue !== null) {
                    return true;
                }
            }
            return false;
        },
        topPairsHasQ: function() {
            for (var i = 0; i < this.topPairsRows.length; i++) {
                if (this.topPairsRows[i].qValue !== null) {
                    return true;
                }
            }
            return false;
        },
        clusterFeatureLabels: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.featureLabels)) {
                return [];
            }
            return this.interactiveData.featureLabels.map(function(s) {
                return asString(s, "");
            });
        },
        clusterSampleLabels: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.sampleLabels)) {
                return [];
            }
            return this.interactiveData.sampleLabels.map(function(s) {
                return asString(s, "");
            });
        },
        clusterRowIndices: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.rowIndices)) {
                return [];
            }
            var out = [];
            for (var i = 0; i < this.interactiveData.rowIndices.length; i++) {
                var idx = toFiniteNum(this.interactiveData.rowIndices[i]);
                out.push(idx !== null ? Math.round(idx) : null);
            }
            return out;
        },
        clusterValues: function() {
            if (!this.interactiveData || !Array.isArray(this.interactiveData.values)) {
                return [];
            }
            var raw = this.interactiveData.values;
            var out = [];
            for (var i = 0; i < raw.length; i++) {
                var item = raw[i];
                if (!Array.isArray(item) || item.length < 3) {
                    continue;
                }
                var ci = toFiniteNum(item[0]);
                var ri = toFiniteNum(item[1]);
                var vv = toFiniteNum(item[2]);
                if (ci !== null && ri !== null && vv !== null) {
                    out.push([ci, ri, vv]);
                }
            }
            return out;
        },
        hasClusteringMatrix: function() {
            return (
                !this.isTruncated &&
                this.clusterFeatureLabels.length > 0 &&
                this.clusterSampleLabels.length > 0 &&
                this.clusterValues.length > 0
            );
        },
        annotationMeta: function() {
            if (this.mode !== "clustering" || !this.hasClusteringMatrix) {
                return { tracks: [], legends: [] };
            }
            var self = this;
            return buildAnnotationMeta(this.interactiveData.annotations, this.clusterSampleLabels.length, function(idx) {
                return self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.track_fallback", { index: idx });
            });
        },
        annotationLegends: function() {
            return this.annotationMeta.legends;
        },
        canBrushSamples: function() {
            if (this.mode !== "clustering" || !this.hasClusteringMatrix || !this.interactiveData) {
                return false;
            }
            if (asScalar(this.interactiveData.grouped) === true) {
                return false;
            }
            return Array.isArray(this.interactiveData.rowIndices) && this.interactiveData.rowIndices.length > 0;
        },
        totalBrushableSamples: function() {
            if (!this.canBrushSamples) {
                return 0;
            }
            var seen = Object.create(null);
            var count = 0;
            var rows = this.clusterRowIndices;
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (r !== null && r > 0 && !seen[r]) {
                    seen[r] = true;
                    count += 1;
                }
            }
            return count;
        },
        brushedRowIndices: function() {
            if (!this.canBrushSamples || this.brushedColIndices.length === 0) {
                return [];
            }
            var rows = this.clusterRowIndices;
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < this.brushedColIndices.length; i++) {
                var ci = this.brushedColIndices[i];
                if (ci >= 0 && ci < rows.length) {
                    var rIdx = rows[ci];
                    if (rIdx !== null && rIdx > 0 && !seen[rIdx]) {
                        seen[rIdx] = true;
                        out.push(rIdx);
                    }
                }
            }
            return out;
        },
        canRenderChart: function() {
            if (!this.interactiveData || this.isTruncated) {
                return false;
            }
            if (this.mode === "overview") {
                if (this.internalSubMode === "distribution") {
                    return Boolean(this.activeDistribution);
                }
                return this.missingnessRows.length > 0;
            }
            if (this.mode === "correlation") {
                return this.hasCorrelationMatrix;
            }
            if (this.mode === "clustering") {
                return this.hasClusteringMatrix;
            }
            return false;
        },
        resolvedTitle: function() {
            if (this.mode === "overview") {
                if (this.internalSubMode === "distribution") {
                    return this.activeDistribution
                        ? this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.titles.distribution_col", { column: this.activeDistribution.column })
                        : this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.titles.distribution_explorer");
                }
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.titles.missingness_profile");
            }
            if (this.title) {
                return this.title;
            }
            if (this.mode === "correlation") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.titles.correlation_matrix");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.titles.clustered_heatmap");
        },
        resolvedHeight: function() {
            var base = typeof this.height === "number" && isFinite(this.height) && this.height >= 260 ? this.height : 480;
            if (this.mode === "clustering" && this.annotationMeta.tracks.length > 0) {
                return base + Math.min(120, this.annotationMeta.tracks.length * 14);
            }
            return base;
        },
        canvasWrapperKey: function() {
            return "dic-canvas-" + this.mode + "-" + (this.mode === "overview" ? this.internalSubMode : "matrix");
        },
        emptyStateTitle: function() {
            if (this.mode === "overview" && this.internalSubMode === "distribution") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.no_distributions_title");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.no_data_title");
        },
        emptyStateDescription: function() {
            if (this.mode === "overview" && this.internalSubMode === "distribution") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.no_distributions_desc");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.states.no_data_desc");
        },
        exportSlug: function() {
            var base = sanitizeSlug(this.fileName, "dataset");
            if (this.mode === "overview") {
                if (this.internalSubMode === "distribution" && this.activeDistribution) {
                    return base + "_dist_" + sanitizeSlug(this.activeDistribution.column, "column") + "_" + this.distChartType;
                }
                return base + "_missingness_profile";
            }
            if (this.mode === "correlation") {
                return base + "_correlation_interactive";
            }
            return base + "_clustering_interactive";
        },
        figureSignature: function() {
            var parts = ["dic", this.mode, sanitizeSlug(this.fileName, "dataset")];
            if (this.mode === "overview") {
                parts.push(this.internalSubMode);
                if (this.internalSubMode === "distribution" && this.activeDistribution) {
                    parts.push(this.activeDistribution.column);
                    parts.push(this.activeDistribution.type === "numeric" ? this.distChartType : "cat");
                } else {
                    parts.push(String(this.missingnessRows.length));
                }
            } else if (this.mode === "correlation") {
                parts.push(this.correlationMethodRaw);
                parts.push(String(this.corrLabels.length));
            } else if (this.mode === "clustering") {
                parts.push(String(this.clusterFeatureLabels.length) + "x" + String(this.clusterSampleLabels.length));
                parts.push(this.interactiveData ? asString(this.interactiveData.scale, "none") : "none");
            }
            return parts.join("|");
        }
    },
    watch: {
        "$i18n.locale": function() {
            this.scheduleRender();
        },
        subMode: function(next) {
            if (next === "missingness" || next === "distribution") {
                this.internalSubMode = next;
            }
        },
        interactiveData: {
            handler: function() {
                this.syncStateFromData();
                this.scheduleRender();
            },
            immediate: false
        },
        internalSubMode: function() {
            this.syncPinnedState();
            this.scheduleRender();
        },
        selectedDistColumn: function() {
            this.syncPinnedState();
            this.scheduleRender();
        },
        distChartType: function() {
            this.syncPinnedState();
            this.scheduleRender();
        },
        showCorrValues: function() {
            this.scheduleRender();
        },
        height: function() {
            this.scheduleRender();
        },
        figureSignature: function() {
            this.syncPinnedState();
        }
    },
    created: function() {
        this._chart = null;
        this._lastOption = null;
        this._resizeTimer = null;
        this._renderSeq = 0;
        this._resizeObserver = null;
        this._unsubFigurePack = null;
        this._onWindowResize = null;
        this.syncStateFromData();
    },
    mounted: function() {
        var self = this;
        this.syncPinnedState();
        this._unsubFigurePack = subscribeFigurePack(function() {
            self.syncPinnedState();
        });
        this._onWindowResize = function() {
            self.viewportWidth = window.innerWidth;
            self.scheduleResize();
        };
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._onWindowResize, { passive: true });
        }
        this.scheduleRender();
    },
    activated: function() {
        this.scheduleResize();
    },
    beforeDestroy: function() {
        this._renderSeq += 1;
        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (typeof window !== "undefined" && this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
            this._onWindowResize = null;
        }
        if (this._unsubFigurePack) {
            this._unsubFigurePack();
            this._unsubFigurePack = null;
        }
        this.detachResizeObserver();
        this.disposeChart();
    },
    methods: {
        formatCompactNum: formatCompactNum,
        formatPValue: formatPValue,
        formatCorr: function(val, digits) {
            var n = toFiniteNum(val);
            return n === null ? "NA" : n.toFixed(digits || 3);
        },
        formatSignedCorr: function(val, digits) {
            var n = toFiniteNum(val);
            if (n === null) {
                return "NA";
            }
            var str = n.toFixed(digits || 3);
            return n > 0 ? "+" + str : str;
        },
        corrValueClass: function(val) {
            var n = toFiniteNum(val);
            if (n === null) {
                return "";
            }
            if (n >= 0.4) {
                return "is-pos";
            }
            if (n <= -0.4) {
                return "is-neg";
            }
            return "";
        },
        handleOverviewSubModeChange: function(next) {
            this.$emit("update:subMode", next);
        },
        syncStateFromData: function() {
            if (this.mode === "overview") {
                var list = this.distributionList;
                var found = false;
                for (var i = 0; i < list.length; i++) {
                    if (list[i].column === this.selectedDistColumn) {
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    this.selectedDistColumn = list.length > 0 ? list[0].column : "";
                }
            } else if (this.mode === "correlation") {
                this.showCorrValues = this.corrLabels.length > 0 && this.corrLabels.length <= 16;
                this.selectedPair = null;
            } else if (this.mode === "clustering") {
                this.brushModeActive = false;
                this.brushedColIndices = [];
            }
            this.syncPinnedState();
        },
        syncPinnedState: function() {
            this.isPinned = isFigurePinned(this.figureSignature);
        },
        attachResizeObserver: function(el) {
            this.detachResizeObserver();
            if (!el || typeof window === "undefined" || typeof window.ResizeObserver !== "function") {
                return;
            }
            var self = this;
            this._resizeObserver = new window.ResizeObserver(function() {
                self.scheduleResize();
            });
            this._resizeObserver.observe(el);
        },
        detachResizeObserver: function() {
            if (this._resizeObserver) {
                try {
                    this._resizeObserver.disconnect();
                } catch (e) {
                    // Ignore disconnect errors
                }
                this._resizeObserver = null;
            }
        },
        disposeChart: function() {
            if (this._chart) {
                try {
                    if (typeof this._chart.isDisposed !== "function" || !this._chart.isDisposed()) {
                        this._chart.dispose();
                    }
                } catch (e) {
                    // Ignore dispose errors
                }
                this._chart = null;
            }
            this._lastOption = null;
        },
        scheduleResize: function() {
            var self = this;
            if (this._resizeTimer) {
                clearTimeout(this._resizeTimer);
            }
            this._resizeTimer = setTimeout(function() {
                self._resizeTimer = null;
                var el = self.$refs.chartEl;
                if (!el || !self.canRenderChart) {
                    return;
                }
                if (el.clientWidth <= 0 || el.clientHeight <= 0) {
                    return;
                }
                if (!self._chart || (typeof self._chart.isDisposed === "function" && self._chart.isDisposed())) {
                    self.renderChart();
                } else {
                    try {
                        self._chart.resize();
                    } catch (e) {
                        // Ignore resize errors
                    }
                }
            }, 90);
        },
        scheduleRender: function() {
            var self = this;
            var seq = ++this._renderSeq;
            this.$nextTick(function() {
                if (seq !== self._renderSeq) {
                    return;
                }
                self.renderChart();
            });
        },
        ensureChartInstance: function(el) {
            if (this._chart) {
                var sameDom = typeof this._chart.getDom === "function" && this._chart.getDom() === el;
                var alive = typeof this._chart.isDisposed !== "function" || !this._chart.isDisposed();
                if (sameDom && alive) {
                    return this._chart;
                }
                this.disposeChart();
            }
            var self = this;
            var inst = echarts.init(el);
            inst.on("click", function(params) {
                self.handleChartClick(params);
            });
            inst.on("brushSelected", function(params) {
                self.handleBrushEvent(params);
            });
            inst.on("brushEnd", function(params) {
                self.handleBrushEvent(params);
            });
            inst.on("brush", function(params) {
                if (params && Array.isArray(params.areas) && params.areas.length === 0) {
                    self.brushedColIndices = [];
                }
            });
            this._chart = inst;
            this.attachResizeObserver(el);
            return inst;
        },
        renderChart: function() {
            if (!this.canRenderChart) {
                this.detachResizeObserver();
                this.disposeChart();
                return;
            }
            var el = this.$refs.chartEl;
            if (!el) {
                return;
            }
            this.attachResizeObserver(el);
            if (el.clientWidth <= 0 || el.clientHeight <= 0) {
                return;
            }
            var option = this.buildOption();
            if (!option) {
                this.disposeChart();
                return;
            }
            var inst = this.ensureChartInstance(el);
            this._lastOption = option;
            inst.setOption(option, true);
            inst.resize();
            if (this.mode === "clustering" && this.canBrushSamples && this.brushModeActive) {
                this.applyBrushCursor(true);
            }
        },
        buildOption: function() {
            if (this.mode === "overview") {
                if (this.internalSubMode === "distribution") {
                    return this.buildDistributionOption();
                }
                return this.buildMissingnessOption();
            }
            if (this.mode === "correlation") {
                return this.buildCorrelationOption();
            }
            if (this.mode === "clustering") {
                return this.buildClusteringOption();
            }
            return null;
        },
        buildMissingnessOption: function() {
            var rows = this.missingnessRows;
            if (rows.length === 0) {
                return null;
            }
            var categories = [];
            var seriesData = [];
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                categories.push(r.column);
                seriesData.push({
                    value: r.naPct,
                    meta: r,
                    itemStyle: {
                        color: missingnessBarColor(r.naPct),
                        borderRadius: [0, 3, 3, 0]
                    }
                });
            }
            var self = this;
            var needsZoom = rows.length > 20;
            var maxLabelLen = this.isCompact ? 12 : 18;
            var gridLeft = this.isCompact ? 96 : 138;
            var option = {
                backgroundColor: "#ffffff",
                animationDuration: 260,
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var item = Array.isArray(params) && params.length > 0 ? params[0] : params;
                        var meta = item && item.data ? item.data.meta : null;
                        if (!meta) {
                            return "";
                        }
                        return (
                            "<div style=\"font-weight:600;margin-bottom:4px;\">" + escapeHtml(meta.column) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.missing_label")) + " <strong>" + escapeHtml(meta.naPct.toFixed(2)) + "%</strong> (" + escapeHtml(meta.naCount) + ")</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.complete_label")) + " " + escapeHtml(meta.completeCount) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.unique_values_label")) + " " + escapeHtml(meta.uniqueCount) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.type_label")) + " " + escapeHtml(meta.dataType) + "</div>"
                        );
                    }
                },
                grid: {
                    left: gridLeft,
                    right: needsZoom ? 44 : 28,
                    top: 20,
                    bottom: 48
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 100,
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.missing_axis"),
                    nameLocation: "middle",
                    nameGap: 30,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLabel: { color: "#475569", fontSize: 11, formatter: "{value}%" },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }}
                },
                yAxis: {
                    type: "category",
                    data: categories,
                    inverse: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: false },
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: 11,
                        formatter: function(val) {
                            return truncateLabel(val, maxLabelLen);
                        }
                    }
                },
                series: [
                    {
                        name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.missing_series"),
                        type: "bar",
                        barMaxWidth: 18,
                        data: seriesData,
                        label: {
                            show: rows.length <= 24,
                            position: "right",
                            fontSize: 10,
                            color: "#475569",
                            formatter: function(params) {
                                var v = toFiniteNum(params && params.value);
                                return v !== null ? v.toFixed(1) + "%" : "";
                            }
                        }
                    }
                ]
            };
            if (needsZoom) {
                option.dataZoom = [
                    {
                        type: "inside",
                        yAxisIndex: 0,
                        startValue: 0,
                        endValue: 19
                    },
                    {
                        type: "slider",
                        yAxisIndex: 0,
                        right: 10,
                        width: 14,
                        startValue: 0,
                        endValue: 19,
                        showDetail: false
                    }
                ];
            }
            return option;
        },
        buildDistributionOption: function() {
            var dist = this.activeDistribution;
            if (!dist) {
                return null;
            }
            if (dist.type === "categorical") {
                return this.buildCategoricalDistOption(dist);
            }
            if (this.distChartType === "histogram") {
                return this.buildHistogramDistOption(dist);
            }
            return this.buildBoxplotDistOption(dist);
        },
        buildBoxplotDistOption: function(dist) {
            var groups = asArray(dist.groups);
            if (groups.length === 0) {
                return null;
            }
            var labels = [];
            var boxData = [];
            for (var i = 0; i < groups.length; i++) {
                var g = groups[i];
                if (!g || typeof g !== "object") {
                    continue;
                }
                var minV = toFiniteNum(g.min);
                var q25 = toFiniteNum(g.q25);
                var med = toFiniteNum(g.median);
                var q75 = toFiniteNum(g.q75);
                var maxV = toFiniteNum(g.max);
                if (minV === null || q25 === null || med === null || q75 === null || maxV === null) {
                    continue;
                }
                var gName = asString(g.group, this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.group_fallback", { index: i + 1 }));
                var color = PANDORA_PALETTE[labels.length % PANDORA_PALETTE.length];
                labels.push(gName);
                boxData.push({
                    name: gName,
                    value: [minV, q25, med, q75, maxV],
                    meta: {
                        group: gName,
                        n: toFiniteNum(g.n) || 0,
                        mean: toFiniteNum(g.mean),
                        sd: toFiniteNum(g.sd),
                        min: minV,
                        q25: q25,
                        median: med,
                        q75: q75,
                        max: maxV
                    },
                    itemStyle: {
                        color: hexToRgba(color, 0.28),
                        borderColor: color,
                        borderWidth: 2
                    }
                });
            }
            if (boxData.length === 0) {
                return null;
            }
            var self = this;
            var rotate = labels.length > 5 || this.isCompact ? 28 : 0;
            var option = {
                backgroundColor: "#ffffff",
                animationDuration: 260,
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var m = params && params.data ? params.data.meta : null;
                        if (!m) {
                            return "";
                        }
                        var meanStr = m.mean !== null
                            ? formatCompactNum(m.mean) + (m.sd !== null ? " \u00b1 " + formatCompactNum(m.sd) : "")
                            : "NA";
                        var heading = self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.group_with_n", {
                            group: m.group,
                            n: m.n
                        });
                        return (
                            "<div style=\"font-weight:600;margin-bottom:4px;\">" + escapeHtml(heading) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_max")) + " " + escapeHtml(formatCompactNum(m.max)) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_q75")) + " " + escapeHtml(formatCompactNum(m.q75)) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_median")) + " <strong>" + escapeHtml(formatCompactNum(m.median)) + "</strong></div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_q25")) + " " + escapeHtml(formatCompactNum(m.q25)) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_min")) + " " + escapeHtml(formatCompactNum(m.min)) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.stat_mean_sd")) + " " + escapeHtml(meanStr) + "</div>"
                        );
                    }
                },
                grid: {
                    left: 68,
                    right: 24,
                    top: 24,
                    bottom: rotate > 0 ? 74 : 46
                },
                xAxis: {
                    type: "category",
                    data: labels,
                    boundaryGap: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: 11,
                        rotate: rotate,
                        formatter: function(val) {
                            return truncateLabel(val, 16);
                        }
                    },
                    splitArea: { show: false },
                    splitLine: { show: false }
                },
                yAxis: {
                    type: "value",
                    scale: true,
                    name: truncateLabel(dist.column, 26),
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLabel: {
                        color: "#475569",
                        fontSize: 11,
                        formatter: function(val) {
                            return formatCompactNum(val);
                        }
                    },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }}
                },
                series: [
                    {
                        name: dist.column,
                        type: "boxplot",
                        boxWidth: ["22%", "56%"],
                        data: boxData
                    }
                ]
            };
            if (labels.length > 8) {
                option.dataZoom = [{ type: "inside", xAxisIndex: 0 }];
            }
            return option;
        },
        buildHistogramDistOption: function(dist) {
            var hist = dist.histogram;
            if (!hist) {
                return null;
            }
            var edges = asArray(hist.edges);
            var counts = asArray(hist.counts);
            if (counts.length === 0) {
                return null;
            }
            var binLabels = [];
            for (var i = 0; i < counts.length; i++) {
                if (i + 1 < edges.length) {
                    binLabels.push(formatCompactNum(edges[i]) + " – " + formatCompactNum(edges[i + 1]));
                } else {
                    binLabels.push(this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.bin_fallback", { index: i + 1 }));
                }
            }
            var byGroup = hist.byGroup && typeof hist.byGroup === "object" && !Array.isArray(hist.byGroup)
                ? hist.byGroup
                : null;
            var groupKeys = byGroup ? Object.keys(byGroup) : [];
            var series = [];
            if (groupKeys.length > 0) {
                for (var g = 0; g < groupKeys.length; g++) {
                    var gk = groupKeys[g];
                    var gCounts = asArray(byGroup[gk]).map(function(v) {
                        return toFiniteNum(v) || 0;
                    });
                    if (gCounts.length === 0) {
                        continue;
                    }
                    series.push({
                        name: gk,
                        type: "bar",
                        stack: "hist",
                        barCategoryGap: "8%",
                        itemStyle: {
                            color: hexToRgba(PANDORA_PALETTE[g % PANDORA_PALETTE.length], 0.85)
                        },
                        data: gCounts
                    });
                }
            }
            if (series.length === 0) {
                series.push({
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.count_axis"),
                    type: "bar",
                    barCategoryGap: "8%",
                    itemStyle: {
                        color: "#2563eb",
                        borderRadius: [2, 2, 0, 0]
                    },
                    data: counts.map(function(v) {
                        return toFiniteNum(v) || 0;
                    })
                });
            }
            var self = this;
            var showLegend = series.length > 1;
            return {
                backgroundColor: "#ffffff",
                animationDuration: 260,
                legend: showLegend
                    ? {
                        type: "scroll",
                        top: 4,
                        left: 16,
                        right: 16,
                        textStyle: { fontSize: 11, color: "#334155" }
                    }
                    : { show: false },
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var arr = Array.isArray(params) ? params : [params];
                        if (arr.length === 0) {
                            return "";
                        }
                        var lines = ["<div style=\"font-weight:600;margin-bottom:4px;\">" + escapeHtml(arr[0].axisValue) + "</div>"];
                        var total = 0;
                        for (var p = 0; p < arr.length; p++) {
                            var val = toFiniteNum(arr[p].value) || 0;
                            total += val;
                            lines.push(
                                "<div><span style=\"display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:" +
                                escapeHtml(arr[p].color || "#2563eb") + ";\"></span>" +
                                escapeHtml(arr[p].seriesName) + ": <strong>" + escapeHtml(val) + "</strong></div>"
                            );
                        }
                        if (arr.length > 1) {
                            lines.push("<div style=\"margin-top:3px;border-top:1px solid #475569;padding-top:2px;\">" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.total_label")) + " <strong>" + escapeHtml(total) + "</strong></div>");
                        }
                        return lines.join("");
                    }
                },
                grid: {
                    left: 68,
                    right: 24,
                    top: showLegend ? 40 : 20,
                    bottom: 84
                },
                xAxis: {
                    type: "category",
                    data: binLabels,
                    name: truncateLabel(dist.column, 28),
                    nameLocation: "middle",
                    nameGap: 64,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisLabel: {
                        color: "#475569",
                        fontSize: 10,
                        rotate: 32,
                        interval: binLabels.length > 14 ? 1 : 0
                    }
                },
                yAxis: {
                    type: "value",
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.count_axis"),
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLabel: { color: "#475569", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }}
                },
                series: series
            };
        },
        buildCategoricalDistOption: function(dist) {
            var cats = asArray(dist.categories).slice(0, 15);
            if (cats.length === 0) {
                return null;
            }
            var self = this;
            var labels = [];
            var data = [];
            for (var i = 0; i < cats.length; i++) {
                var c = cats[i];
                if (!c || typeof c !== "object") {
                    continue;
                }
                var lbl = asString(c.label, this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.category_fallback", { index: i + 1 }));
                var cnt = toFiniteNum(c.count) || 0;
                var pct = toFiniteNum(c.pct);
                labels.push(lbl);
                data.push({
                    value: cnt,
                    meta: { label: lbl, count: cnt, pct: pct },
                    itemStyle: {
                        color: PANDORA_PALETTE[i % PANDORA_PALETTE.length],
                        borderRadius: [3, 3, 0, 0]
                    }
                });
            }
            var rotate = labels.length > 5 || this.isCompact ? 30 : 0;
            return {
                backgroundColor: "#ffffff",
                animationDuration: 260,
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var item = Array.isArray(params) && params.length > 0 ? params[0] : params;
                        var m = item && item.data ? item.data.meta : null;
                        if (!m) {
                            return "";
                        }
                        var pctTxt = m.pct !== null ? " (" + escapeHtml(m.pct.toFixed(1)) + "%)" : "";
                        return (
                            "<div style=\"font-weight:600;margin-bottom:4px;\">" + escapeHtml(m.label) + "</div>" +
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.count_label")) + " <strong>" + escapeHtml(m.count) + "</strong>" + pctTxt + "</div>"
                        );
                    }
                },
                grid: {
                    left: 68,
                    right: 24,
                    top: 24,
                    bottom: rotate > 0 ? 78 : 48
                },
                xAxis: {
                    type: "category",
                    data: labels,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: 11,
                        rotate: rotate,
                        formatter: function(val) {
                            return truncateLabel(val, 16);
                        }
                    }
                },
                yAxis: {
                    type: "value",
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.count_axis"),
                    nameLocation: "middle",
                    nameGap: 46,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLabel: { color: "#475569", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }}
                },
                series: [
                    {
                        name: dist.column,
                        type: "bar",
                        barMaxWidth: 42,
                        data: data
                    }
                ]
            };
        },
        buildCorrelationOption: function() {
            var labels = this.corrLabels;
            var cells = this.corrCells;
            if (labels.length === 0 || cells.length === 0) {
                return null;
            }
            var n = labels.length;
            var sigEnabled = Boolean(this.interactiveData && asScalar(this.interactiveData.significanceEnabled) === true);
            var sigLevel = this.interactiveData ? toFiniteNum(this.interactiveData.significanceLevel) : 0.05;
            var pAdjusted = Boolean(this.interactiveData && asScalar(this.interactiveData.pAdjusted) === true);
            var showLabels = Boolean(this.showCorrValues);
            var showStarsInCell = showLabels && sigEnabled && n <= 12;
            var needsZoom = n > 20;
            var maxLabelLen = this.isCompact ? 10 : 14;
            var tickFont = n > 35 ? 8 : n > 18 ? 9 : 11;
            var cellFont = n > 14 ? 8 : n > 10 ? 9 : 10;

            var seriesData = [];
            for (var i = 0; i < cells.length; i++) {
                var c = cells[i];
                if (showLabels) {
                    var darkBg = Math.abs(c[2]) >= 0.55;
                    seriesData.push({
                        value: c,
                        label: {
                            color: darkBg ? "#ffffff" : "#0f172a"
                        }
                    });
                } else {
                    seriesData.push(c);
                }
            }

            var self = this;
            var chartH = this.resolvedHeight;
            var option = {
                backgroundColor: "#ffffff",
                animation: n <= 40,
                animationDuration: 220,
                tooltip: {
                    position: "top",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var raw = params && params.data
                            ? (Array.isArray(params.data) ? params.data : params.data.value)
                            : null;
                        if (!Array.isArray(raw) || raw.length < 3) {
                            return "";
                        }
                        var colLbl = labels[raw[0]] || "";
                        var rowLbl = labels[raw[1]] || "";
                        var rv = raw[2];
                        var pv = raw.length >= 4 ? toFiniteNum(raw[3]) : null;
                        var qv = raw.length >= 5 ? toFiniteNum(raw[4]) : null;
                        var stars = sigEnabled ? formatSignificanceStars(pv, qv, pAdjusted, sigLevel) : "";
                        var pairTitle = self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.pair_title", {
                            row: rowLbl,
                            col: colLbl
                        });
                        var lines = [
                            "<div style=\"font-weight:600;margin-bottom:4px;\">" + escapeHtml(pairTitle) + "</div>",
                            "<div>r = <strong>" + escapeHtml(rv.toFixed(4)) + "</strong>" + (stars ? " <span style=\"color:#fbbf24;\">" + escapeHtml(stars) + "</span>" : "") + "</div>"
                        ];
                        if (pv !== null) {
                            lines.push("<div>p = " + escapeHtml(formatPValue(pv)) + "</div>");
                        }
                        if (qv !== null) {
                            lines.push("<div>q = " + escapeHtml(formatPValue(qv)) + "</div>");
                        }
                        if (sigEnabled && rowLbl !== colLbl && (pv !== null || qv !== null)) {
                            var alphaTxt = sigLevel !== null ? String(sigLevel) : "0.05";
                            var metricLabel = pAdjusted && qv !== null ? "q" : "p";
                            var sigText = stars
                                ? self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.significant", {
                                    metric: metricLabel,
                                    alpha: alphaTxt
                                })
                                : self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.not_significant");
                            lines.push(
                                "<div style=\"color:" + (stars ? "#6ee7b7" : "#94a3b8") + ";font-size:11px;margin-top:2px;\">" +
                                escapeHtml(sigText) +
                                "</div>"
                            );
                        }
                        return lines.join("");
                    }
                },
                grid: {
                    right: needsZoom ? 96 : 86,
                    left: this.isCompact ? 76 : 108,
                    top: 36,
                    bottom: needsZoom ? 98 : 76
                },
                xAxis: {
                    type: "category",
                    data: labels,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: n <= 40 },
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: tickFont,
                        rotate: 42,
                        interval: n > 50 ? "auto" : 0,
                        formatter: function(val) {
                            return truncateLabel(val, maxLabelLen);
                        }
                    },
                    splitArea: { show: false }
                },
                yAxis: {
                    type: "category",
                    data: labels,
                    inverse: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: n <= 40 },
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: tickFont,
                        interval: n > 50 ? "auto" : 0,
                        formatter: function(val) {
                            return truncateLabel(val, maxLabelLen);
                        }
                    },
                    splitArea: { show: false }
                },
                visualMap: {
                    type: "continuous",
                    dimension: 2,
                    min: -1,
                    max: 1,
                    calculable: true,
                    precision: 2,
                    orient: "vertical",
                    right: 12,
                    top: "middle",
                    itemWidth: 14,
                    itemHeight: Math.max(120, Math.min(240, chartH - 150)),
                    text: ["+1", "-1"],
                    textStyle: { color: "#475569", fontSize: 11 },
                    inRange: {
                        color: RDBU_COLORS
                    }
                },
                series: [
                    {
                        name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.series_correlation"),
                        type: "heatmap",
                        data: seriesData,
                        itemStyle: n <= 35 ? { borderColor: "#ffffff", borderWidth: 0.5 } : undefined,
                        label: {
                            show: showLabels,
                            fontSize: cellFont,
                            formatter: function(params) {
                                var raw = params && params.data
                                    ? (Array.isArray(params.data) ? params.data : params.data.value)
                                    : null;
                                if (!Array.isArray(raw) || raw.length < 3) {
                                    return "";
                                }
                                var txt = raw[2].toFixed(2);
                                if (showStarsInCell && raw[0] !== raw[1]) {
                                    var st = formatSignificanceStars(toFiniteNum(raw[3]), toFiniteNum(raw[4]), pAdjusted, sigLevel);
                                    if (st) {
                                        return txt + st;
                                    }
                                }
                                return txt;
                            }
                        },
                        emphasis: {
                            itemStyle: {
                                borderColor: "#0f172a",
                                borderWidth: 1.5
                            }
                        }
                    }
                ]
            };

            if (needsZoom) {
                option.dataZoom = [
                    { type: "inside", xAxisIndex: 0, start: 0, end: 100 },
                    { type: "inside", yAxisIndex: 0, start: 0, end: 100 },
                    { type: "slider", xAxisIndex: 0, bottom: 10, height: 14, showDetail: false },
                    { type: "slider", yAxisIndex: 0, right: 70, width: 12, showDetail: false }
                ];
            }
            return option;
        },
        buildClusteringOption: function() {
            var featLabels = this.clusterFeatureLabels;
            var sampleLabels = this.clusterSampleLabels;
            var values = this.clusterValues;
            if (featLabels.length === 0 || sampleLabels.length === 0 || values.length === 0) {
                return null;
            }
            var nFeat = featLabels.length;
            var nSamp = sampleLabels.length;
            var scaleMode = this.interactiveData ? asString(this.interactiveData.scale, "none") : "none";
            var rangeRaw = this.interactiveData ? asArray(this.interactiveData.valueRange) : [];
            var vMin = rangeRaw.length >= 2 ? toFiniteNum(rangeRaw[0]) : null;
            var vMax = rangeRaw.length >= 2 ? toFiniteNum(rangeRaw[1]) : null;
            if (vMin === null || vMax === null || vMin >= vMax) {
                vMin = -2;
                vMax = 2;
            }

            var tracks = this.annotationMeta.tracks;
            var hasAnn = tracks.length > 0;
            var annHeight = hasAnn ? tracks.length * 14 : 0;
            var needsXZoom = nSamp > 25;
            var needsYZoom = nFeat > 30;
            var gridLeft = this.isCompact ? 76 : 108;
            var gridRight = needsYZoom ? 96 : 86;
            var gridTop = hasAnn ? 14 + annHeight + 10 : 36;
            var gridBottom = needsXZoom ? 98 : 76;
            var maxFeatLen = this.isCompact ? 10 : 14;
            var maxSampLen = this.isCompact ? 10 : 14;
            var yTickFont = nFeat > 45 ? 8 : nFeat > 22 ? 9 : 10;
            var xTickFont = nSamp > 45 ? 8 : nSamp > 22 ? 9 : 10;

            var grids = [
                {
                    left: gridLeft,
                    right: gridRight,
                    top: gridTop,
                    bottom: gridBottom
                }
            ];
            var xAxes = [
                {
                    type: "category",
                    gridIndex: 0,
                    data: sampleLabels,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: nSamp <= 40 },
                    axisLabel: {
                        show: nSamp <= 90,
                        color: "#1e293b",
                        fontSize: xTickFont,
                        rotate: 42,
                        interval: nSamp > 45 ? "auto" : 0,
                        formatter: function(val) {
                            return truncateLabel(val, maxSampLen);
                        }
                    }
                }
            ];
            var yAxes = [
                {
                    type: "category",
                    gridIndex: 0,
                    data: featLabels,
                    inverse: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: nFeat <= 45 },
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: yTickFont,
                        interval: nFeat > 55 ? "auto" : 0,
                        formatter: function(val) {
                            return truncateLabel(val, maxFeatLen);
                        }
                    }
                }
            ];

            var self = this;
            var series = [
                {
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.series_heatmap"),
                    type: "heatmap",
                    xAxisIndex: 0,
                    yAxisIndex: 0,
                    data: values,
                    progressive: nFeat * nSamp > 4000 ? 2000 : 0,
                    itemStyle: nFeat * nSamp <= 1200 ? { borderColor: "rgba(255,255,255,0.35)", borderWidth: 0.5 } : undefined,
                    emphasis: {
                        itemStyle: {
                            borderColor: "#0f172a",
                            borderWidth: 1
                        }
                    }
                }
            ];

            if (hasAnn) {
                var trackNames = [];
                var annCells = [];
                for (var t = 0; t < tracks.length; t++) {
                    trackNames.push(tracks[t].name);
                    for (var s = 0; s < nSamp; s++) {
                        annCells.push({
                            value: [s, t, t],
                            trackName: tracks[t].name,
                            rawLabel: tracks[t].labels[s],
                            itemStyle: {
                                color: tracks[t].colors[s],
                                borderColor: nSamp <= 60 ? "rgba(255,255,255,0.4)" : "transparent",
                                borderWidth: nSamp <= 60 ? 0.5 : 0
                            }
                        });
                    }
                }
                grids.push({
                    left: gridLeft,
                    right: gridRight,
                    top: 14,
                    height: annHeight
                });
                xAxes.push({
                    type: "category",
                    gridIndex: 1,
                    data: sampleLabels,
                    axisLine: { show: false },
                    axisTick: { show: false },
                    axisLabel: { show: false }
                });
                yAxes.push({
                    type: "category",
                    gridIndex: 1,
                    data: trackNames,
                    inverse: true,
                    axisLine: { show: false },
                    axisTick: { show: false },
                    axisLabel: {
                        color: "#334155",
                        fontSize: 9.5,
                        fontWeight: 600,
                        interval: 0,
                        formatter: function(val) {
                            return truncateLabel(val, maxFeatLen);
                        }
                    }
                });
                series.push({
                    name: this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.series_annotations"),
                    type: "heatmap",
                    xAxisIndex: 1,
                    yAxisIndex: 1,
                    silent: false,
                    data: annCells
                });
            }

            var chartH = this.resolvedHeight;
            var option = {
                backgroundColor: "#ffffff",
                animation: false,
                toolbox: { show: false },
                tooltip: {
                    position: "top",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!params) {
                            return "";
                        }
                        if (params.seriesIndex === 1 && params.data) {
                            var sIdxAnn = Array.isArray(params.data.value) ? params.data.value[0] : -1;
                            var sNameAnn = sIdxAnn >= 0 && sIdxAnn < sampleLabels.length ? sampleLabels[sIdxAnn] : "";
                            return (
                                "<div style=\"font-weight:600;margin-bottom:3px;\">" + escapeHtml(sNameAnn) + "</div>" +
                                "<div>" + escapeHtml(params.data.trackName) + ": <strong>" + escapeHtml(params.data.rawLabel) + "</strong></div>"
                            );
                        }
                        var raw = Array.isArray(params.data) ? params.data : (params.data ? params.data.value : null);
                        if (!Array.isArray(raw) || raw.length < 3) {
                            return "";
                        }
                        var ci = raw[0];
                        var ri = raw[1];
                        var val = raw[2];
                        var sName = sampleLabels[ci] || "";
                        var fName = featLabels[ri] || "";
                        var valLabel = self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.value_with_scale", { scale: scaleMode });
                        var lines = [
                            "<div style=\"font-weight:600;margin-bottom:3px;\">" + escapeHtml(fName) + "</div>",
                            "<div>" + escapeHtml(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.chart.sample_label")) + " <strong>" + escapeHtml(sName) + "</strong></div>",
                            "<div>" + escapeHtml(valLabel) + " <strong>" + escapeHtml(formatCompactNum(val)) + "</strong></div>"
                        ];
                        for (var at = 0; at < tracks.length; at++) {
                            var tr = tracks[at];
                            lines.push(
                                "<div style=\"font-size:11px;color:#cbd5e1;\"><span style=\"display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:5px;background:" +
                                escapeHtml(tr.colors[ci]) + ";\"></span>" +
                                escapeHtml(tr.name) + ": " + escapeHtml(tr.labels[ci]) + "</div>"
                            );
                        }
                        return lines.join("");
                    }
                },
                grid: grids,
                xAxis: xAxes,
                yAxis: yAxes,
                visualMap: hasAnn
                    ? [
                        {
                            type: "continuous",
                            seriesIndex: 0,
                            dimension: 2,
                            min: vMin,
                            max: vMax,
                            calculable: true,
                            precision: 2,
                            orient: "vertical",
                            right: 12,
                            top: "middle",
                            itemWidth: 14,
                            itemHeight: Math.max(120, Math.min(240, chartH - gridTop - gridBottom)),
                            text: [formatCompactNum(vMax), formatCompactNum(vMin)],
                            textStyle: { color: "#475569", fontSize: 11 },
                            inRange: {
                                color: RDBU_COLORS
                            }
                        },
                        {
                            type: "continuous",
                            show: false,
                            seriesIndex: 1,
                            dimension: 2,
                            min: 0,
                            max: Math.max(1, tracks.length),
                            inRange: {
                                opacity: 1
                            }
                        }
                    ]
                    : {
                        type: "continuous",
                        seriesIndex: 0,
                        dimension: 2,
                        min: vMin,
                        max: vMax,
                        calculable: true,
                        precision: 2,
                        orient: "vertical",
                        right: 12,
                        top: "middle",
                        itemWidth: 14,
                        itemHeight: Math.max(120, Math.min(240, chartH - gridTop - gridBottom)),
                        text: [formatCompactNum(vMax), formatCompactNum(vMin)],
                        textStyle: { color: "#475569", fontSize: 11 },
                        inRange: {
                            color: RDBU_COLORS
                        }
                    },
                series: series
            };

            if (this.canBrushSamples) {
                option.brush = {
                    xAxisIndex: 0,
                    brushType: "lineX",
                    brushMode: "multiple",
                    transformable: true,
                    throttleType: "debounce",
                    throttleDelay: 80,
                    brushStyle: {
                        borderWidth: 1.5,
                        color: "rgba(37, 99, 235, 0.16)",
                        borderColor: "#1d4ed8"
                    },
                    inBrush: {
                        opacity: 1
                    },
                    outOfBrush: {
                        colorAlpha: 0.32
                    }
                };
            }

            var zooms = [];
            var xIdxTarget = hasAnn ? [0, 1] : [0];
            if (needsXZoom) {
                zooms.push({
                    type: "slider",
                    xAxisIndex: xIdxTarget,
                    bottom: 10,
                    height: 14,
                    showDetail: false
                });
                if (!this.canBrushSamples) {
                    zooms.push({
                        type: "inside",
                        xAxisIndex: xIdxTarget
                    });
                }
            }
            if (needsYZoom) {
                zooms.push({
                    type: "slider",
                    yAxisIndex: 0,
                    right: 70,
                    width: 12,
                    showDetail: false
                });
                if (!this.canBrushSamples) {
                    zooms.push({
                        type: "inside",
                        yAxisIndex: 0
                    });
                }
            }
            if (zooms.length > 0) {
                option.dataZoom = zooms;
            }
            return option;
        },
        handleChartClick: function(params) {
            if (this.mode !== "correlation" || !params || params.seriesIndex !== 0) {
                return;
            }
            var raw = params.data
                ? (Array.isArray(params.data) ? params.data : params.data.value)
                : null;
            if (!Array.isArray(raw) || raw.length < 3) {
                return;
            }
            var labels = this.corrLabels;
            this.selectedPair = {
                featureA: labels[raw[1]] || "",
                featureB: labels[raw[0]] || "",
                r: toFiniteNum(raw[2]),
                pValue: raw.length >= 4 ? toFiniteNum(raw[3]) : null,
                qValue: raw.length >= 5 ? toFiniteNum(raw[4]) : null
            };
        },
        selectTopPair: function(pair) {
            if (!pair) {
                return;
            }
            this.selectedPair = {
                featureA: pair.featureA,
                featureB: pair.featureB,
                r: pair.r,
                pValue: pair.pValue,
                qValue: pair.qValue
            };
        },
        isPairSelected: function(pair) {
            if (!pair || !this.selectedPair) {
                return false;
            }
            var a = this.selectedPair.featureA;
            var b = this.selectedPair.featureB;
            return (pair.featureA === a && pair.featureB === b) || (pair.featureA === b && pair.featureB === a);
        },
        applyBrushCursor: function(active) {
            if (!this._chart || (typeof this._chart.isDisposed === "function" && this._chart.isDisposed())) {
                return;
            }
            try {
                this._chart.dispatchAction({
                    type: "takeGlobalCursor",
                    key: "brush",
                    brushOption: {
                        brushType: active ? "lineX" : false,
                        brushMode: "multiple"
                    }
                });
            } catch (e) {
                // Ignore cursor dispatch errors if chart is transitioning
            }
        },
        toggleBrushMode: function() {
            if (!this.canBrushSamples) {
                return;
            }
            this.brushModeActive = !this.brushModeActive;
            this.applyBrushCursor(this.brushModeActive);
        },
        clearBrushSelection: function() {
            this.brushedColIndices = [];
            if (this._chart && (typeof this._chart.isDisposed !== "function" || !this._chart.isDisposed())) {
                try {
                    this._chart.dispatchAction({
                        type: "brush",
                        areas: []
                    });
                } catch (e) {
                    // Ignore brush clear errors
                }
            }
        },
        handleBrushEvent: function(params) {
            if (this.mode !== "clustering" || !this.canBrushSamples || !params) {
                return;
            }
            var batchItem = Array.isArray(params.batch) && params.batch.length > 0 ? params.batch[0] : null;
            var areas = batchItem && Array.isArray(batchItem.areas)
                ? batchItem.areas
                : (Array.isArray(params.areas) ? params.areas : null);
            var nSamp = this.clusterSampleLabels.length;
            var picked = Object.create(null);
            var hasRange = false;

            if (areas) {
                if (areas.length === 0) {
                    this.brushedColIndices = [];
                    return;
                }
                for (var a = 0; a < areas.length; a++) {
                    var area = areas[a];
                    var range = area && Array.isArray(area.coordRange) ? area.coordRange : null;
                    if (range && range.length >= 2) {
                        var r0 = Number(range[0]);
                        var r1 = Number(range[1]);
                        if (isFinite(r0) && isFinite(r1)) {
                            hasRange = true;
                            var lo = Math.max(0, Math.round(Math.min(r0, r1)));
                            var hi = Math.min(nSamp - 1, Math.round(Math.max(r0, r1)));
                            for (var ci = lo; ci <= hi; ci++) {
                                picked[ci] = true;
                            }
                        }
                    }
                }
            }

            if (!hasRange && batchItem && Array.isArray(batchItem.selected)) {
                var vals = this.clusterValues;
                for (var s = 0; s < batchItem.selected.length; s++) {
                    var sel = batchItem.selected[s];
                    if (sel && sel.seriesIndex === 0 && Array.isArray(sel.dataIndex)) {
                        for (var d = 0; d < sel.dataIndex.length; d++) {
                            var cell = vals[sel.dataIndex[d]];
                            if (cell && cell.length >= 1) {
                                picked[cell[0]] = true;
                            }
                        }
                    }
                }
            }

            var sortedCols = [];
            for (var col = 0; col < nSamp; col++) {
                if (picked[col]) {
                    sortedCols.push(col);
                }
            }
            this.brushedColIndices = sortedCols;
        },
        emitExportBrushed: function(exportMode) {
            if (this.brushedRowIndices.length === 0) {
                return;
            }
            this.$emit("export-brushed", {
                rowIndices: this.brushedRowIndices.slice(),
                exportMode: exportMode === "annotated" ? "annotated" : "subset"
            });
        },
        renderCurrentSvg: function() {
            if (!this._lastOption) {
                return "";
            }
            var el = this.$refs.chartEl;
            var w = el && el.clientWidth > 0 ? Math.max(720, Math.min(1400, Math.round(el.clientWidth))) : 960;
            var h = el && el.clientHeight > 0 ? Math.max(420, Math.min(960, Math.round(el.clientHeight))) : this.resolvedHeight;
            return renderEchartsOptionToSvg(echarts, this._lastOption, w, h);
        },
        handleDownloadSvg: function() {
            var svgText = this.renderCurrentSvg();
            if (!svgText) {
                this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.messages.svg_render_error"));
                return;
            }
            var blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
            triggerBlobDownload(blob, this.exportSlug + ".svg");
        },
        handleTogglePin: function() {
            if (this.pinBusy) {
                return;
            }
            var sig = this.figureSignature;
            var alreadyPinned = isFigurePinned(sig);
            var svgText = alreadyPinned ? "" : this.renderCurrentSvg();
            if (!alreadyPinned && !svgText) {
                this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.messages.svg_capture_error"));
                return;
            }
            this.pinBusy = true;
            var self = this;
            togglePinFigure({
                signature: sig,
                stage: "discovery",
                title: this.resolvedTitle,
                subtitle: asString(this.fileName, "dataset"),
                slug: this.exportSlug,
                svgText: svgText
            })
                .then(function(res) {
                    self.pinBusy = false;
                    self.syncPinnedState();
                    if (res && res.pinned) {
                        self.$message.success(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.messages.pinned_success"));
                    } else {
                        self.$message.info(self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.messages.unpinned_info"));
                    }
                })
                .catch(function(err) {
                    self.pinBusy = false;
                    self.$message.error(err && err.message ? err.message : self.$t("views.apps.unsupervised_learning.editing.components.DiscoveryInteractiveCharts.messages.figure_pack_error"));
                });
        }
    }
};
</script>

<style scoped>
.dic-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.dic-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    min-width: 0;
}

.dic-toolbar-left,
.dic-toolbar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
}

.dic-title {
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
    max-width: 240px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.dic-col-select {
    width: 170px;
    max-width: 100%;
}

.dic-opt-name {
    float: left;
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.dic-opt-type {
    float: right;
    color: #94a3b8;
    font-size: 11px;
    margin-left: 8px;
}

.dic-switch-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    color: #334155;
    cursor: pointer;
    user-select: none;
}

.dic-brush-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    background: #eff6ff;
    border-bottom: 1px solid #bfdbfe;
    font-size: 12px;
    color: #1e3a8a;
}

.dic-brush-summary {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.dic-brush-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}

.dic-chart-wrap {
    position: relative;
    width: 100%;
    min-width: 0;
    padding: 6px 4px;
    box-sizing: border-box;
}

.dic-skeleton-wrap {
    position: relative;
    width: 100%;
    min-width: 0;
}

.dic-skeleton >>> .ps-chart-frame,
.dic-skeleton >>> .ps-scatter-frame {
    border: none;
    border-radius: 0;
}

.dic-chart-host {
    width: 100%;
    min-width: 0;
}

.dic-empty-state {
    padding: 48px 20px;
    text-align: center;
    color: #64748b;
}

.dic-empty-icon {
    font-size: 30px;
    color: #94a3b8;
    margin-bottom: 8px;
}

.dic-empty-icon.is-warn {
    color: #d97706;
}

.dic-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 4px;
}

.dic-empty-desc {
    font-size: 12px;
    max-width: 460px;
    margin: 0 auto;
    line-height: 1.45;
}

.dic-meta-strip {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 6px 12px;
    border-top: 1px solid #f1f5f9;
    background: #fafafa;
    font-size: 11.5px;
    color: #475569;
}

.dic-key-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    color: #334155;
}

.dic-key-note {
    font-size: 11px;
    color: #64748b;
    margin-left: auto;
}

.dic-swatch {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 2px;
    flex-shrink: 0;
}

.dic-pair-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    padding: 7px 12px;
    border-top: 1px solid #e2e8f0;
    background: #f8fafc;
    font-size: 12px;
    color: #0f172a;
}

.dic-pair-chip {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    word-break: break-word;
}

.dic-pair-sep {
    color: #64748b;
}

.dic-pair-dot {
    color: #94a3b8;
    margin: 0 2px;
}

.dic-pair-clear {
    padding: 2px 4px;
}

.is-pos {
    color: #b91c1c;
    font-weight: 600;
}

.is-neg {
    color: #1d4ed8;
    font-weight: 600;
}

.dic-top-pairs {
    border-top: 1px solid #e2e8f0;
    background: #ffffff;
}

.dic-top-pairs-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 12px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
}

.dic-table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

.dic-pairs-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11.5px;
    color: #1e293b;
}

.dic-pairs-table th,
.dic-pairs-table td {
    padding: 5px 10px;
    border-bottom: 1px solid #f1f5f9;
    text-align: left;
    white-space: nowrap;
}

.dic-pairs-table th {
    font-weight: 600;
    color: #475569;
    background: #fafafa;
}

.dic-pairs-table th.is-right,
.dic-pairs-table td.is-right {
    text-align: right;
}

.dic-pairs-table tbody tr {
    cursor: pointer;
}

.dic-pairs-table tbody tr:hover {
    background: #f8fafc;
}

.dic-pairs-table tbody tr.is-selected {
    background: #eff6ff;
}

.dic-ann-legend {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 7px 12px;
    border-top: 1px solid #f1f5f9;
    background: #fafafa;
}

.dic-ann-track {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 10px;
    font-size: 11px;
}

.dic-ann-name {
    font-weight: 600;
    color: #334155;
}

.dic-ann-grad-wrap {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #475569;
    font-size: 10.5px;
}

.dic-ann-grad {
    display: inline-block;
    width: 72px;
    height: 8px;
    border-radius: 2px;
    background: linear-gradient(90deg, rgb(224, 242, 254) 0%, rgb(56, 189, 248) 33%, rgb(3, 105, 161) 66%, rgb(30, 58, 138) 100%);
}

.tabular-num {
    font-variant-numeric: tabular-nums;
}

.dic-card.is-compact .dic-toolbar {
    padding: 8px;
    gap: 6px;
}

.dic-card.is-compact .dic-title {
    max-width: 100%;
    width: 100%;
}

.dic-card.is-compact .dic-col-select {
    width: 100%;
}

.dic-card.is-compact .dic-key-note {
    margin-left: 0;
    width: 100%;
}
</style>
