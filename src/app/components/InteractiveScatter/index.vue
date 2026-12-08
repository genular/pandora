<template>
    <div class="pandora-interactive-scatter" :class="{ 'is-loading': loading }">
        <!-- Top Control Strip -->
        <div class="scatter-toolbar">
            <div class="toolbar-group toolbar-left">
                <div v-if="displayTitle" class="scatter-title-badge" :title="displayTitle">
                    <span class="scatter-mode-dot" aria-hidden="true"></span>
                    <span class="scatter-title-text">{{ displayTitle }}</span>
                    <span v-if="pointCount > 0" class="scatter-count-chip tabular-num">{{ formatCount(pointCount) }} pts</span>
                </div>

                <div v-if="hasValidData" class="control-inline">
                    <span class="control-label">Color by</span>
                    <el-select
                        v-model="activeColorBy"
                        size="mini"
                        class="color-by-select"
                        placeholder="Color by"
                        @change="handleColorByChange"
                    >
                        <el-option label="None (Uniform)" value="__none__"></el-option>
                        <el-option v-if="hasClusters" label="Cluster" value="__cluster__">
                            <span class="opt-row">
                                <i class="el-icon-connection opt-icon is-indigo" aria-hidden="true"></i>
                                <span>Cluster</span>
                                <span class="opt-meta tabular-num">{{ clusterCount }}</span>
                            </span>
                        </el-option>
                        <el-option v-if="hasMultiSplit" label="Train / Test Split" value="__split__">
                            <span class="opt-row">
                                <i class="el-icon-s-operation opt-icon is-emerald" aria-hidden="true"></i>
                                <span>Train / Test Split</span>
                            </span>
                        </el-option>
                        <el-option-group v-if="groupKeys.length > 0" label="Grouping Columns">
                            <el-option
                                v-for="gKey in groupKeys"
                                :key="'g_' + gKey"
                                :label="gKey"
                                :value="'group:' + gKey"
                            >
                                <span class="opt-row">
                                    <i class="el-icon-collection-tag opt-icon is-blue" aria-hidden="true"></i>
                                    <span class="opt-label-text">{{ gKey }}</span>
                                </span>
                            </el-option>
                        </el-option-group>
                        <el-option-group v-if="colorVarKeys.length > 0" label="Continuous Variables">
                            <el-option
                                v-for="cKey in colorVarKeys"
                                :key="'c_' + cKey"
                                :label="cKey"
                                :value="'cont:' + cKey"
                            >
                                <span class="opt-row">
                                    <i class="el-icon-odometer opt-icon is-amber" aria-hidden="true"></i>
                                    <span class="opt-label-text">{{ cKey }}</span>
                                </span>
                            </el-option>
                        </el-option-group>
                    </el-select>
                </div>

                <div v-if="hasValidData && normalizedLoadings.length > 0" class="control-inline loadings-switch-wrap">
                    <el-switch
                        v-model="showLoadings"
                        active-color="#4f46e5"
                        inactive-color="#cbd5e1"
                        active-text="Show Loadings"
                        @change="renderChart"
                    ></el-switch>
                </div>
            </div>

            <div v-if="hasValidData" class="toolbar-group toolbar-right">
                <el-button-group class="lasso-btn-group">
                    <el-tooltip content="Pan, scroll-zoom & hover inspect" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'none' ? 'primary' : 'default'"
                            icon="el-icon-rank"
                            @click="setLassoMode('none')"
                        >
                            <span class="btn-text">Pan / Hover</span>
                        </el-button>
                    </el-tooltip>
                    <el-tooltip content="Drag a rectangle to select samples" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'rect' ? 'primary' : 'default'"
                            icon="el-icon-crop"
                            @click="setLassoMode('rect')"
                        >
                            <span class="btn-text">Box Lasso</span>
                        </el-button>
                    </el-tooltip>
                    <el-tooltip content="Draw a freeform polygon around samples" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'polygon' ? 'primary' : 'default'"
                            icon="el-icon-edit-outline"
                            @click="setLassoMode('polygon')"
                        >
                            <span class="btn-text">Polygon Lasso</span>
                        </el-button>
                    </el-tooltip>
                </el-button-group>

                <el-button
                    v-if="selectedPointIndices.length > 0"
                    size="mini"
                    type="danger"
                    plain
                    icon="el-icon-close"
                    @click="clearSelection"
                >
                    Clear
                </el-button>

                <el-tooltip content="Reset zoom & pan" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-refresh-left"
                        @click="resetZoom"
                    >
                        <span class="btn-text-lg">Reset Zoom</span>
                    </el-button>
                </el-tooltip>

                <el-tooltip content="Export high-resolution PNG (2x)" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-picture-outline"
                        @click="exportPng"
                    >
                        <span class="btn-text-lg">Export PNG</span>
                    </el-button>
                </el-tooltip>
            </div>
        </div>

        <!-- Subtle interaction hint when lasso active -->
        <div v-if="hasValidData && lassoMode !== 'none' && selectedPointIndices.length === 0" class="lasso-hint-strip">
            <i class="el-icon-info" aria-hidden="true"></i>
            <span v-if="lassoMode === 'rect'">Click and drag a box across the plot to select a sample cohort.</span>
            <span v-else>Click and trace a freeform polygon loop to select a sample cohort.</span>
        </div>

        <!-- Chart Canvas Stage -->
        <div ref="stageEl" class="scatter-stage" :style="{ height: resolvedHeight }">
            <div v-if="loading" class="scatter-loading-overlay" role="status" aria-live="polite">
                <i class="el-icon-loading scatter-loading-spinner" aria-hidden="true"></i>
                <span>Updating interactive embedding&hellip;</span>
            </div>

            <div v-if="!hasValidData && !loading" class="scatter-empty">
                <i class="el-icon-data-analysis scatter-empty-icon" aria-hidden="true"></i>
                <div class="scatter-empty-title">No interactive coordinates available</div>
                <div class="scatter-empty-desc">Render an embedding plot to explore points, re-color instantly, and lasso custom cohorts.</div>
            </div>

            <div
                v-show="hasValidData"
                ref="chartCanvas"
                class="scatter-canvas"
                :class="'mode-' + lassoMode"
            ></div>
        </div>

        <!-- Floating Cohort Action Bar (slides up when samples are selected) -->
        <transition name="cohort-bar-slide">
            <div v-if="hasValidData && selectedRowIndices.length > 0" class="cohort-action-bar" role="region" aria-label="Selected sample cohort actions">
                <div class="cohort-summary">
                    <div class="cohort-count-wrap">
                        <span class="cohort-badge-dot" aria-hidden="true"></span>
                        <strong class="cohort-count-text tabular-num">
                            {{ formatCount(selectedRowIndices.length) }} / {{ formatCount(pointCount) }}
                        </strong>
                        <span class="cohort-count-label">
                            samples selected (<span class="tabular-num">{{ selectedPctText }}</span>)
                        </span>
                    </div>
                    <div v-if="selectedCompositionPills.length > 0" class="cohort-comp-pills">
                        <span
                            v-for="(pill, pIdx) in selectedCompositionPills"
                            :key="'comp_' + pIdx"
                            class="comp-pill"
                            :title="pill.label + ': ' + pill.count + ' samples (' + pill.pct + '%)'"
                        >
                            <span class="comp-dot" :style="{ backgroundColor: pill.color }"></span>
                            <span class="comp-label">{{ pill.label }}</span>
                            <span class="comp-val tabular-num">{{ pill.count }} ({{ pill.pct }}%)</span>
                        </span>
                    </div>
                </div>

                <div class="cohort-buttons">
                    <el-button
                        size="mini"
                        plain
                        round
                        icon="el-icon-download"
                        :loading="actionLoading.download"
                        :disabled="anyActionLoading && !actionLoading.download"
                        @click="handleDownloadCsv"
                    >
                        Download CSV
                    </el-button>

                    <el-button
                        size="mini"
                        type="success"
                        plain
                        round
                        icon="el-icon-folder-add"
                        :loading="actionLoading.save"
                        :disabled="anyActionLoading && !actionLoading.save"
                        @click="handleSaveToWorkspace"
                    >
                        Save to Workspace
                    </el-button>

                    <el-tooltip
                        :disabled="canTrainVsRest"
                        :content="trainVsRestDisabledReason"
                        placement="top"
                    >
                        <span class="train-btn-tooltip-wrap">
                            <el-button
                                size="mini"
                                type="primary"
                                round
                                class="btn-train-cohort"
                                icon="el-icon-cpu"
                                :loading="actionLoading.train"
                                :disabled="!canTrainVsRest || (anyActionLoading && !actionLoading.train)"
                                @click="handleTrainVsRest"
                            >
                                Train ML vs. Rest
                            </el-button>
                        </span>
                    </el-tooltip>
                </div>

                <div v-if="lastSavedFile" class="cohort-saved-notice">
                    <i class="el-icon-circle-check" aria-hidden="true"></i>
                    <span>Saved <strong>{{ lastSavedFile.basename }}</strong> to Workspace.</span>
                    <el-button type="text" size="mini" class="saved-open-link" @click="openFileInDiscovery(lastSavedFile)">
                        Open in Discovery &rarr;
                    </el-button>
                </div>
            </div>
        </transition>
    </div>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { exportCohortCsv, getDatasetTempPath } from "@/api/plots";
import { uploadTempToWorkspace } from "@/api/backend";

var FALLBACK_PALETTE = [
    "#4f46e5",
    "#059669",
    "#d97706",
    "#dc2626",
    "#2563eb",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#65a30d",
    "#ea580c",
    "#0d9488",
    "#6366f1",
];

var VIRIDIS_STOPS = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"];
var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";

function toArr(v) {
    if (Array.isArray(v)) {
        return v;
    }
    if (v !== null && typeof v !== "undefined") {
        return [v];
    }
    return [];
}

function escapeHtml(val) {
    return String(val === null || typeof val === "undefined" ? "" : val)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function sanitizeFilenameBase(name, fallback) {
    var raw = String(name || fallback || "cohort").replace(/\.csv$/i, "");
    var cleaned = raw.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^_+|_+$/g, "");
    return cleaned || fallback || "cohort";
}

function formatTimestampTag() {
    var d = new Date();
    var pad = function (n) {
        return n < 10 ? "0" + n : String(n);
    };
    return (
        d.getFullYear() +
        pad(d.getMonth() + 1) +
        pad(d.getDate()) +
        "_" +
        pad(d.getHours()) +
        pad(d.getMinutes()) +
        pad(d.getSeconds())
    );
}

function formatCoord(val) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "NA";
    }
    var abs = Math.abs(n);
    if (abs > 0 && (abs >= 10000 || abs < 0.001)) {
        return n.toExponential(2);
    }
    return n.toFixed(3);
}

function percentile(sortedArr, p) {
    if (!sortedArr || sortedArr.length === 0) {
        return 0;
    }
    if (sortedArr.length === 1) {
        return sortedArr[0];
    }
    var idx = Math.max(0, Math.min(sortedArr.length - 1, (sortedArr.length - 1) * p));
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    if (lo === hi) {
        return sortedArr[lo];
    }
    return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
}

function normalizeLabelVal(v) {
    if (v === null || typeof v === "undefined" || v === "" || v === "NA") {
        return "NA";
    }
    return String(v);
}

function buildWorkspaceFileRecord(raw) {
    if (!raw || typeof raw !== "object") {
        return null;
    }
    var id = parseInt(raw.id, 10);
    if (!isFinite(id) || id <= 0) {
        return null;
    }
    var rawExt = String(raw.extension || "csv").replace(/^\./, "");
    var disp = String(raw.display_filename || ("cohort_" + id));
    var fullName = /\.csv$/i.test(disp) ? disp : disp + (rawExt ? "." + rawExt : ".csv");
    return {
        id: id,
        basename: fullName,
        extension: rawExt || "csv",
        item_type: parseInt(raw.item_type, 10) || 1,
    };
}

function findHeaderColumn(newFile, targetName) {
    if (!newFile || !newFile.details || !newFile.details.header || !newFile.details.header.formatted) {
        return null;
    }
    var formatted = newFile.details.header.formatted;
    var entries = Array.isArray(formatted)
        ? formatted
        : Object.keys(formatted).map(function (k) {
              return formatted[k];
          });
    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (!entry || typeof entry !== "object") {
            continue;
        }
        if (entry.original === targetName || entry.remapped === targetName) {
            var pos = Number(entry.position);
            return {
                original: String(entry.original || targetName),
                remapped: String(entry.remapped || targetName),
                position: isFinite(pos) ? pos : i + 1,
                unique_count: 2,
            };
        }
    }
    return null;
}

export default {
    name: "InteractiveScatter",
    props: {
        interactiveData: {
            type: Object,
            default: null,
        },
        fileId: {
            type: [Number, String],
            default: null,
        },
        fileName: {
            type: String,
            default: "dataset",
        },
        height: {
            type: String,
            default: "520px",
        },
        defaultColorBy: {
            type: String,
            default: "",
        },
        loading: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            activeColorBy: "__none__",
            showLoadings: false,
            lassoMode: "none",
            selectedPointIndices: [],
            lastSavedFile: null,
            actionLoading: {
                download: false,
                save: false,
                train: false,
            },
        };
    },
    created() {
        this._chart = null;
        this._resizeObserver = null;
        this._windowResizeHandler = null;
        this._resizeTimer = null;
        this._brushTimer = null;
        this._seriesPointMaps = [];
        this._colorMap = {};
        this._actionCancelSource = null;
        this._suppressNextEmptyBrush = false;
    },
    mounted() {
        this.syncDefaultColorBy();
        var self = this;
        this.$nextTick(function () {
            if (self.hasValidData) {
                self.ensureChart();
                self.renderChart();
            }
            self.bindResizeObserver();
        });
    },
    beforeDestroy() {
        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (this._brushTimer) {
            clearTimeout(this._brushTimer);
            this._brushTimer = null;
        }
        if (this._actionCancelSource) {
            this._actionCancelSource.cancel("Component destroyed");
            this._actionCancelSource = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this._windowResizeHandler) {
            window.removeEventListener("resize", this._windowResizeHandler);
            this._windowResizeHandler = null;
        }
        if (this._chart) {
            this._chart.dispose();
            this._chart = null;
        }
    },
    computed: {
        palette() {
            return Array.isArray(PANDORA_PALETTE) && PANDORA_PALETTE.length > 0 ? PANDORA_PALETTE : FALLBACK_PALETTE;
        },
        resolvedHeight() {
            return this.height || "520px";
        },
        normalized() {
            var d = this.interactiveData;
            if (!d || typeof d !== "object") {
                return {
                    mode: "",
                    title: "",
                    xLabel: "Dim 1",
                    yLabel: "Dim 2",
                    x: [],
                    y: [],
                    rowIndices: [],
                    sampleLabels: [],
                    split: [],
                    clusters: [],
                    groups: {},
                    colorVars: {},
                    topLoadings: [],
                    count: 0,
                };
            }
            var rawX = toArr(d.x);
            var rawY = toArr(d.y);
            var n = Math.min(rawX.length, rawY.length);
            var x = [];
            var y = [];
            for (var i = 0; i < n; i++) {
                var xv = Number(rawX[i]);
                var yv = Number(rawY[i]);
                x.push(isFinite(xv) ? xv : NaN);
                y.push(isFinite(yv) ? yv : NaN);
            }

            var rawRows = toArr(d.rowIndices);
            var rowIndices = [];
            for (var r = 0; r < n; r++) {
                var rv = r < rawRows.length ? parseInt(rawRows[r], 10) : r + 1;
                rowIndices.push(isFinite(rv) ? rv : r + 1);
            }

            var rawLabels = toArr(d.sampleLabels);
            var sampleLabels = [];
            for (var s = 0; s < n; s++) {
                var lv = s < rawLabels.length && rawLabels[s] !== null && typeof rawLabels[s] !== "undefined"
                    ? String(rawLabels[s])
                    : "Row " + rowIndices[s];
                sampleLabels.push(lv);
            }

            var rawSplit = toArr(d.split);
            var split = rawSplit.length === n ? rawSplit.map(normalizeLabelVal) : [];

            var rawClusters = toArr(d.clusters);
            var clusters = rawClusters.length === n ? rawClusters.map(normalizeLabelVal) : [];

            var groups = {};
            if (d.groups && typeof d.groups === "object" && !Array.isArray(d.groups)) {
                var gKeys = Object.keys(d.groups);
                for (var g = 0; g < gKeys.length; g++) {
                    var gk = gKeys[g];
                    var gv = toArr(d.groups[gk]);
                    if (gv.length === n) {
                        groups[gk] = gv.map(normalizeLabelVal);
                    }
                }
            }

            var colorVars = {};
            if (d.colorVars && typeof d.colorVars === "object" && !Array.isArray(d.colorVars)) {
                var cKeys = Object.keys(d.colorVars);
                for (var c = 0; c < cKeys.length; c++) {
                    var ck = cKeys[c];
                    var cv = toArr(d.colorVars[ck]);
                    if (cv.length === n) {
                        colorVars[ck] = cv.map(function (val) {
                            if (val === null || typeof val === "undefined" || val === "" || val === "NA") {
                                return NaN;
                            }
                            var num = Number(val);
                            return isFinite(num) ? num : NaN;
                        });
                    }
                }
            }

            var rawLoadings = toArr(d.topLoadings);
            var topLoadings = [];
            for (var l = 0; l < rawLoadings.length; l++) {
                var ld = rawLoadings[l];
                if (!ld || typeof ld !== "object") {
                    continue;
                }
                var lx = Number(typeof ld.x !== "undefined" ? ld.x : (typeof ld.dx !== "undefined" ? ld.dx : ld.pc1));
                var ly = Number(typeof ld.y !== "undefined" ? ld.y : (typeof ld.dy !== "undefined" ? ld.dy : ld.pc2));
                var lName = ld.feature || ld.label || ld.name || ld.variable || "";
                if (isFinite(lx) && isFinite(ly) && lName) {
                    topLoadings.push({
                        name: String(lName),
                        x: lx,
                        y: ly,
                    });
                }
            }

            return {
                mode: d.mode ? String(d.mode) : "",
                title: d.title ? String(d.title) : "",
                xLabel: d.xLabel ? String(d.xLabel) : "Dim 1",
                yLabel: d.yLabel ? String(d.yLabel) : "Dim 2",
                x: x,
                y: y,
                rowIndices: rowIndices,
                sampleLabels: sampleLabels,
                split: split,
                clusters: clusters,
                groups: groups,
                colorVars: colorVars,
                topLoadings: topLoadings,
                count: n,
            };
        },
        pointCount() {
            return this.normalized.count;
        },
        hasValidData() {
            return this.pointCount > 0;
        },
        displayTitle() {
            if (this.normalized.title) {
                return this.normalized.title;
            }
            if (this.normalized.mode) {
                return this.normalized.mode.toUpperCase() + " Embedding";
            }
            return "";
        },
        hasClusters() {
            if (this.normalized.clusters.length !== this.pointCount || this.pointCount === 0) {
                return false;
            }
            return this.normalized.clusters.some(function (v) {
                return v !== "NA";
            });
        },
        clusterCount() {
            if (!this.hasClusters) {
                return 0;
            }
            var seen = Object.create(null);
            var cnt = 0;
            for (var i = 0; i < this.normalized.clusters.length; i++) {
                var val = this.normalized.clusters[i];
                if (!seen[val]) {
                    seen[val] = true;
                    cnt += 1;
                }
            }
            return cnt;
        },
        hasMultiSplit() {
            if (this.normalized.split.length !== this.pointCount || this.pointCount === 0) {
                return false;
            }
            var seen = Object.create(null);
            var cnt = 0;
            for (var i = 0; i < this.normalized.split.length; i++) {
                var val = this.normalized.split[i];
                if (val !== "NA" && !seen[val]) {
                    seen[val] = true;
                    cnt += 1;
                }
            }
            return cnt > 1;
        },
        groupKeys() {
            return Object.keys(this.normalized.groups);
        },
        colorVarKeys() {
            return Object.keys(this.normalized.colorVars);
        },
        normalizedLoadings() {
            return this.normalized.topLoadings;
        },
        allRowIndices() {
            return this.normalized.rowIndices.slice();
        },
        selectedRowIndices() {
            var rows = this.normalized.rowIndices;
            var out = [];
            for (var i = 0; i < this.selectedPointIndices.length; i++) {
                var idx = this.selectedPointIndices[i];
                if (idx >= 0 && idx < rows.length) {
                    out.push(rows[idx]);
                }
            }
            return out;
        },
        unselectedCount() {
            return Math.max(0, this.pointCount - this.selectedRowIndices.length);
        },
        selectedPctText() {
            if (this.pointCount <= 0) {
                return "0%";
            }
            var pct = (this.selectedRowIndices.length / this.pointCount) * 100;
            if (pct > 0 && pct < 0.1) {
                return "<0.1%";
            }
            return pct.toFixed(1) + "%";
        },
        canTrainVsRest() {
            return this.selectedRowIndices.length >= 2 && this.unselectedCount >= 2;
        },
        trainVsRestDisabledReason() {
            if (this.selectedRowIndices.length < 2) {
                return "Select at least 2 samples to train a binary cohort classifier.";
            }
            if (this.unselectedCount < 2) {
                return "All (or nearly all) samples are selected — leave at least 2 unselected samples for the 'Other' class.";
            }
            return "";
        },
        anyActionLoading() {
            return Boolean(this.actionLoading.download || this.actionLoading.save || this.actionLoading.train);
        },
        selectedCompositionPills() {
            if (this.selectedPointIndices.length === 0) {
                return [];
            }
            var labelsArr = null;
            if (this.activeColorBy === "__cluster__" && this.hasClusters) {
                labelsArr = this.normalized.clusters;
            } else if (this.activeColorBy === "__split__" && this.hasMultiSplit) {
                labelsArr = this.normalized.split;
            } else if (this.activeColorBy.indexOf("group:") === 0) {
                var gk = this.activeColorBy.slice(6);
                if (this.normalized.groups[gk]) {
                    labelsArr = this.normalized.groups[gk];
                }
            }
            if (!labelsArr) {
                if (this.hasClusters) {
                    labelsArr = this.normalized.clusters;
                } else if (this.groupKeys.length > 0) {
                    labelsArr = this.normalized.groups[this.groupKeys[0]];
                } else if (this.hasMultiSplit) {
                    labelsArr = this.normalized.split;
                }
            }
            if (!labelsArr) {
                return [];
            }
            var counts = Object.create(null);
            var order = [];
            for (var i = 0; i < this.selectedPointIndices.length; i++) {
                var idx = this.selectedPointIndices[i];
                var lbl = labelsArr[idx] || "NA";
                if (typeof counts[lbl] === "undefined") {
                    counts[lbl] = 0;
                    order.push(lbl);
                }
                counts[lbl] += 1;
            }
            order.sort(function (a, b) {
                return counts[b] - counts[a];
            });
            var total = this.selectedPointIndices.length;
            var pal = this.palette;
            var colorMap = this._colorMap || {};
            return order.slice(0, 4).map(function (lbl, idx) {
                return {
                    label: lbl,
                    count: counts[lbl],
                    pct: Math.round((counts[lbl] / total) * 100),
                    color: colorMap[lbl] || (lbl === "NA" ? "#94a3b8" : pal[idx % pal.length]),
                };
            });
        },
    },
    watch: {
        interactiveData() {
            this.selectedPointIndices = [];
            this.lastSavedFile = null;
            this.showLoadings = false;
            this.syncDefaultColorBy();
            var self = this;
            this.$nextTick(function () {
                if (self.hasValidData) {
                    self.ensureChart();
                    self.renderChart();
                    self.applyBrushCursor();
                } else if (self._chart) {
                    self._chart.clear();
                }
            });
        },
        defaultColorBy() {
            this.syncDefaultColorBy();
            if (this.hasValidData) {
                this.renderChart();
            }
        },
        height() {
            var self = this;
            this.$nextTick(function () {
                if (self._chart) {
                    self._chart.resize();
                }
            });
        },
    },
    methods: {
        resolveColorByKey(raw) {
            if (!raw || raw === "__none__") {
                return raw === "__none__" ? "__none__" : null;
            }
            if (raw === "__cluster__" && this.hasClusters) {
                return "__cluster__";
            }
            if (raw === "__split__" && this.hasMultiSplit) {
                return "__split__";
            }
            if (raw.indexOf("group:") === 0 && this.normalized.groups[raw.slice(6)]) {
                return raw;
            }
            if (raw.indexOf("cont:") === 0 && this.normalized.colorVars[raw.slice(5)]) {
                return raw;
            }
            if (this.normalized.groups[raw]) {
                return "group:" + raw;
            }
            if (this.normalized.colorVars[raw]) {
                return "cont:" + raw;
            }
            return null;
        },
        syncDefaultColorBy() {
            var resolved = this.resolveColorByKey(this.defaultColorBy);
            if (resolved) {
                this.activeColorBy = resolved;
                return;
            }
            // Keep current selection if still valid on updated data
            var keepCurrent = this.resolveColorByKey(this.activeColorBy);
            if (keepCurrent && keepCurrent !== "__none__") {
                this.activeColorBy = keepCurrent;
                return;
            }
            if (this.hasClusters) {
                this.activeColorBy = "__cluster__";
            } else if (this.groupKeys.length > 0) {
                this.activeColorBy = "group:" + this.groupKeys[0];
            } else if (this.hasMultiSplit) {
                this.activeColorBy = "__split__";
            } else if (this.colorVarKeys.length > 0) {
                this.activeColorBy = "cont:" + this.colorVarKeys[0];
            } else {
                this.activeColorBy = "__none__";
            }
        },
        ensureChart() {
            if (this._chart) {
                return this._chart;
            }
            var el = this.$refs.chartCanvas;
            if (!el) {
                return null;
            }
            var chart = echarts.init(el, null, { renderer: "canvas" });
            var self = this;
            chart.on("brushSelected", function (params) {
                self.onBrushSelected(params);
            });
            this._chart = chart;
            return chart;
        },
        bindResizeObserver() {
            var self = this;
            var triggerResize = function () {
                if (self._resizeTimer) {
                    clearTimeout(self._resizeTimer);
                }
                self._resizeTimer = setTimeout(function () {
                    if (self._chart) {
                        self._chart.resize();
                    }
                }, 80);
            };

            if (typeof window !== "undefined" && typeof window.ResizeObserver === "function" && this.$refs.stageEl) {
                this._resizeObserver = new window.ResizeObserver(triggerResize);
                this._resizeObserver.observe(this.$refs.stageEl);
            } else if (typeof window !== "undefined") {
                this._windowResizeHandler = triggerResize;
                window.addEventListener("resize", triggerResize);
            }
        },
        handleColorByChange() {
            // Preserve selectedPointIndices across 0ms client-side re-coloring
            this._suppressNextEmptyBrush = this.selectedPointIndices.length > 0;
            this.renderChart();
            this.applyBrushCursor();
        },
        setLassoMode(mode) {
            this.lassoMode = mode;
            this.applyBrushCursor();
        },
        applyBrushCursor() {
            if (!this._chart || !this.hasValidData) {
                return;
            }
            if (this.lassoMode === "rect" || this.lassoMode === "polygon") {
                this._chart.dispatchAction({
                    type: "takeGlobalCursor",
                    key: "brush",
                    brushOption: {
                        brushType: this.lassoMode,
                        brushMode: "single",
                    },
                });
            } else {
                this._chart.dispatchAction({
                    type: "takeGlobalCursor",
                    key: "brush",
                    brushOption: {
                        brushType: false,
                    },
                });
            }
        },
        clearSelection() {
            this.selectedPointIndices = [];
            this.lastSavedFile = null;
            this.$emit("selection-change", []);
            if (this._chart) {
                this._chart.dispatchAction({
                    type: "brush",
                    areas: [],
                });
                this.renderChart();
                this.applyBrushCursor();
            }
        },
        resetZoom() {
            if (!this._chart) {
                return;
            }
            this._chart.dispatchAction({
                type: "dataZoom",
                dataZoomIndex: 0,
                start: 0,
                end: 100,
            });
            this._chart.dispatchAction({
                type: "dataZoom",
                dataZoomIndex: 1,
                start: 0,
                end: 100,
            });
        },
        exportPng() {
            if (!this._chart) {
                return;
            }
            try {
                var url = this._chart.getDataURL({
                    type: "png",
                    pixelRatio: 2,
                    backgroundColor: "#ffffff",
                });
                var link = document.createElement("a");
                link.href = url;
                var base = sanitizeFilenameBase(this.fileName, "embedding");
                var modeTag = this.normalized.mode ? "_" + sanitizeFilenameBase(this.normalized.mode, "scatter") : "_scatter";
                link.download = base + modeTag + ".png";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            } catch (err) {
                this.$message.error("Unable to export PNG image.");
            }
        },
        onBrushSelected(params) {
            var self = this;
            if (this._brushTimer) {
                clearTimeout(this._brushTimer);
            }
            this._brushTimer = setTimeout(function () {
                if (!params || !Array.isArray(params.batch) || params.batch.length === 0) {
                    return;
                }
                var batch = params.batch[0];
                var areas = Array.isArray(batch.areas) ? batch.areas : [];
                if (areas.length === 0) {
                    if (self._suppressNextEmptyBrush) {
                        self._suppressNextEmptyBrush = false;
                        return;
                    }
                    if (self.selectedPointIndices.length > 0 && self.lassoMode !== "none") {
                        self.selectedPointIndices = [];
                        self.lastSavedFile = null;
                        self.$emit("selection-change", []);
                    }
                    return;
                }
                self._suppressNextEmptyBrush = false;

                var selectedList = Array.isArray(batch.selected) ? batch.selected : [];
                var seen = Object.create(null);
                var collected = [];
                for (var i = 0; i < selectedList.length; i++) {
                    var sEntry = selectedList[i];
                    var sMap = self._seriesPointMaps[sEntry.seriesIndex];
                    if (!sMap) {
                        continue;
                    }
                    var dataIndices = Array.isArray(sEntry.dataIndex) ? sEntry.dataIndex : [];
                    for (var j = 0; j < dataIndices.length; j++) {
                        var ptIdx = sMap[dataIndices[j]];
                        if (typeof ptIdx === "number" && !seen[ptIdx]) {
                            seen[ptIdx] = true;
                            collected.push(ptIdx);
                        }
                    }
                }
                collected.sort(function (a, b) {
                    return a - b;
                });
                self.selectedPointIndices = collected;
                self.lastSavedFile = null;
                self.$emit("selection-change", self.selectedRowIndices.slice());
            }, 60);
        },
        buildLoadingsMarkLine() {
            var loadings = this.normalizedLoadings;
            if (!this.showLoadings || loadings.length === 0 || this.pointCount === 0) {
                return null;
            }
            var radii = [];
            for (var i = 0; i < this.pointCount; i++) {
                var xv = this.normalized.x[i];
                var yv = this.normalized.y[i];
                if (isFinite(xv) && isFinite(yv)) {
                    radii.push(Math.sqrt(xv * xv + yv * yv));
                }
            }
            if (radii.length === 0) {
                return null;
            }
            radii.sort(function (a, b) {
                return a - b;
            });
            var r75 = percentile(radii, 0.75);
            if (!isFinite(r75) || r75 <= 0) {
                r75 = 1;
            }
            var maxLoadR = 0;
            for (var j = 0; j < loadings.length; j++) {
                var lr = Math.sqrt(loadings[j].x * loadings[j].x + loadings[j].y * loadings[j].y);
                if (lr > maxLoadR) {
                    maxLoadR = lr;
                }
            }
            if (!isFinite(maxLoadR) || maxLoadR <= 0) {
                return null;
            }
            var scale = r75 / maxLoadR;
            var lines = [];
            for (var k = 0; k < loadings.length; k++) {
                var ld = loadings[k];
                var tx = ld.x * scale;
                var ty = ld.y * scale;
                lines.push([
                    { coord: [0, 0] },
                    {
                        coord: [tx, ty],
                        name: ld.name,
                        label: {
                            show: true,
                            position: "end",
                            formatter: ld.name,
                            color: "#0f172a",
                            fontSize: 10.5,
                            fontWeight: 600,
                            backgroundColor: "rgba(255, 255, 255, 0.85)",
                            borderColor: "#cbd5e1",
                            borderWidth: 1,
                            borderRadius: 4,
                            padding: [2, 5],
                        },
                    },
                ]);
            }
            return {
                silent: true,
                animation: false,
                symbol: ["none", "arrow"],
                symbolSize: 8,
                lineStyle: {
                    color: "#334155",
                    width: 1.5,
                    type: "solid",
                    opacity: 0.78,
                },
                data: lines,
            };
        },
        formatTooltip(params) {
            if (!params || !Array.isArray(params.value) || params.value.length < 3) {
                return "";
            }
            var ptIdx = params.value[2];
            var d = this.normalized;
            if (ptIdx < 0 || ptIdx >= d.count) {
                return "";
            }
            var label = escapeHtml(d.sampleLabels[ptIdx]);
            var rowNum = escapeHtml(d.rowIndices[ptIdx]);
            var lines = [];
            lines.push(
                '<div style="font-weight:700;color:#0f172a;font-size:12.5px;margin-bottom:3px;border-bottom:1px solid #e2e8f0;padding-bottom:3px;">' +
                    label +
                    ' <span style="font-weight:500;color:#64748b;font-size:11px;">(Row #' +
                    rowNum +
                    ")</span></div>"
            );
            lines.push(
                '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                    "<span>" +
                    escapeHtml(d.xLabel) +
                    ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                    escapeHtml(formatCoord(d.x[ptIdx])) +
                    "</strong></div>"
            );
            lines.push(
                '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                    "<span>" +
                    escapeHtml(d.yLabel) +
                    ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                    escapeHtml(formatCoord(d.y[ptIdx])) +
                    "</strong></div>"
            );
            if (this.hasClusters) {
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;margin-top:2px;">' +
                        "<span>Cluster:</span><strong>" +
                        escapeHtml(d.clusters[ptIdx]) +
                        "</strong></div>"
                );
            }
            if (d.split.length === d.count && d.split[ptIdx] !== "NA") {
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                        "<span>Split:</span><strong>" +
                        escapeHtml(d.split[ptIdx]) +
                        "</strong></div>"
                );
            }
            var gKeys = this.groupKeys;
            var gLimit = Math.min(6, gKeys.length);
            for (var g = 0; g < gLimit; g++) {
                var gk = gKeys[g];
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#475569;">' +
                        "<span>" +
                        escapeHtml(gk) +
                        ":</span><strong>" +
                        escapeHtml(d.groups[gk][ptIdx]) +
                        "</strong></div>"
                );
            }
            if (this.activeColorBy.indexOf("cont:") === 0) {
                var ck = this.activeColorBy.slice(5);
                var cArr = d.colorVars[ck];
                if (cArr) {
                    var cv = cArr[ptIdx];
                    lines.push(
                        '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#4338ca;margin-top:2px;border-top:1px dashed #e2e8f0;padding-top:2px;">' +
                            "<span>" +
                            escapeHtml(ck) +
                            ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                            escapeHtml(isFinite(cv) ? formatCoord(cv) : "NA") +
                            "</strong></div>"
                    );
                }
            }
            return '<div style="min-width:155px;max-width:280px;line-height:1.45;">' + lines.join("") + "</div>";
        },
        renderChart() {
            var chart = this.ensureChart();
            if (!chart || !this.hasValidData) {
                return;
            }
            var d = this.normalized;
            var n = d.count;
            var pal = this.palette;
            var mode = this.activeColorBy;
            var isLarge = n >= 2000;
            var pointSize = n > 5000 ? 4 : n > 1000 ? 5.5 : n > 200 ? 7 : 9;

            var series = [];
            var seriesPointMaps = [];
            var colorMap = {};
            var visualMap = null;
            var showLegend = false;

            if (mode.indexOf("cont:") === 0 && d.colorVars[mode.slice(5)]) {
                var contKey = mode.slice(5);
                var contVals = d.colorVars[contKey];
                var validData = [];
                var validMap = [];
                var naData = [];
                var naMap = [];
                var minV = Infinity;
                var maxV = -Infinity;

                for (var i = 0; i < n; i++) {
                    if (!isFinite(d.x[i]) || !isFinite(d.y[i])) {
                        continue;
                    }
                    var cv = contVals[i];
                    if (isFinite(cv)) {
                        if (cv < minV) {
                            minV = cv;
                        }
                        if (cv > maxV) {
                            maxV = cv;
                        }
                        validData.push([d.x[i], d.y[i], i, cv]);
                        validMap.push(i);
                    } else {
                        naData.push([d.x[i], d.y[i], i]);
                        naMap.push(i);
                    }
                }
                if (!isFinite(minV) || !isFinite(maxV)) {
                    minV = 0;
                    maxV = 1;
                } else if (minV === maxV) {
                    minV = minV - 0.5;
                    maxV = maxV + 0.5;
                }

                series.push({
                    name: contKey,
                    type: "scatter",
                    symbolSize: pointSize,
                    large: true,
                    largeThreshold: 2000,
                    itemStyle: {
                        opacity: isLarge ? 0.72 : 0.88,
                    },
                    data: validData,
                });
                seriesPointMaps.push(validMap);

                if (naData.length > 0) {
                    series.push({
                        name: "NA",
                        type: "scatter",
                        symbolSize: Math.max(4, pointSize - 1),
                        large: true,
                        largeThreshold: 2000,
                        itemStyle: {
                            color: "#cbd5e1",
                            opacity: 0.65,
                        },
                        data: naData,
                    });
                    seriesPointMaps.push(naMap);
                    showLegend = true;
                }

                visualMap = {
                    type: "continuous",
                    seriesIndex: 0,
                    dimension: 3,
                    min: minV,
                    max: maxV,
                    calculable: true,
                    orient: "vertical",
                    right: 10,
                    top: "middle",
                    itemWidth: 12,
                    itemHeight: 150,
                    text: [formatCoord(maxV), formatCoord(minV)],
                    textStyle: {
                        color: "#475569",
                        fontSize: 10.5,
                    },
                    inRange: {
                        color: VIRIDIS_STOPS,
                    },
                };
            } else {
                var catArr = null;
                if (mode === "__cluster__" && this.hasClusters) {
                    catArr = d.clusters;
                } else if (mode === "__split__" && this.hasMultiSplit) {
                    catArr = d.split;
                } else if (mode.indexOf("group:") === 0 && d.groups[mode.slice(6)]) {
                    catArr = d.groups[mode.slice(6)];
                }

                if (!catArr) {
                    var uniformData = [];
                    var uniformMap = [];
                    for (var u = 0; u < n; u++) {
                        if (!isFinite(d.x[u]) || !isFinite(d.y[u])) {
                            continue;
                        }
                        uniformData.push([d.x[u], d.y[u], u]);
                        uniformMap.push(u);
                    }
                    series.push({
                        name: "Samples",
                        type: "scatter",
                        symbolSize: pointSize,
                        large: true,
                        largeThreshold: 2000,
                        itemStyle: {
                            color: "#4f46e5",
                            opacity: isLarge ? 0.68 : 0.85,
                            borderColor: isLarge ? "transparent" : "rgba(255,255,255,0.65)",
                            borderWidth: isLarge ? 0 : 0.8,
                        },
                        data: uniformData,
                    });
                    seriesPointMaps.push(uniformMap);
                } else {
                    var buckets = Object.create(null);
                    var bucketMaps = Object.create(null);
                    var catOrder = [];
                    for (var p = 0; p < n; p++) {
                        if (!isFinite(d.x[p]) || !isFinite(d.y[p])) {
                            continue;
                        }
                        var key = catArr[p] || "NA";
                        if (!buckets[key]) {
                            buckets[key] = [];
                            bucketMaps[key] = [];
                            catOrder.push(key);
                        }
                        buckets[key].push([d.x[p], d.y[p], p]);
                        bucketMaps[key].push(p);
                    }
                    catOrder.sort(function (a, b) {
                        if (a === "NA") {
                            return 1;
                        }
                        if (b === "NA") {
                            return -1;
                        }
                        var na = Number(a);
                        var nb = Number(b);
                        if (isFinite(na) && isFinite(nb)) {
                            return na - nb;
                        }
                        return String(a).localeCompare(String(b));
                    });

                    var colorCursor = 0;
                    for (var b = 0; b < catOrder.length; b++) {
                        var catName = catOrder[b];
                        var colHex = catName === "NA" ? "#cbd5e1" : pal[colorCursor % pal.length];
                        if (catName !== "NA") {
                            colorCursor += 1;
                        }
                        colorMap[catName] = colHex;
                        series.push({
                            name: catName,
                            type: "scatter",
                            symbolSize: pointSize,
                            large: true,
                            largeThreshold: 2000,
                            itemStyle: {
                                color: colHex,
                                opacity: catName === "NA" ? 0.55 : (isLarge ? 0.72 : 0.86),
                                borderColor: isLarge ? "transparent" : "rgba(255,255,255,0.65)",
                                borderWidth: isLarge ? 0 : 0.8,
                            },
                            data: buckets[catName],
                        });
                        seriesPointMaps.push(bucketMaps[catName]);
                    }
                    showLegend = catOrder.length > 1 && catOrder.length <= 30;
                }
            }

            // Attach PCA biplot loading arrows to the first series if toggled on
            var loadingsMark = this.buildLoadingsMarkLine();
            if (loadingsMark && series.length > 0) {
                series[0].markLine = loadingsMark;
            }

            // Optional crisp halo ring overlay when user re-colors while holding an active cohort selection
            var brushableIndices = [];
            for (var si = 0; si < series.length; si++) {
                brushableIndices.push(si);
            }
            if (this._suppressNextEmptyBrush && this.selectedPointIndices.length > 0 && this.selectedPointIndices.length <= 5000) {
                var haloData = [];
                for (var h = 0; h < this.selectedPointIndices.length; h++) {
                    var hIdx = this.selectedPointIndices[h];
                    if (isFinite(d.x[hIdx]) && isFinite(d.y[hIdx])) {
                        haloData.push([d.x[hIdx], d.y[hIdx], hIdx]);
                    }
                }
                series.push({
                    name: "__selection_halo__",
                    type: "scatter",
                    silent: true,
                    animation: false,
                    symbolSize: pointSize + 5,
                    z: 10,
                    itemStyle: {
                        color: "transparent",
                        borderColor: "#0f172a",
                        borderWidth: 1.5,
                    },
                    data: haloData,
                });
                seriesPointMaps.push(null);
            }

            this._seriesPointMaps = seriesPointMaps;
            this._colorMap = colorMap;

            var self = this;
            var gridRight = visualMap ? 78 : 22;
            var gridTop = showLegend ? 44 : 20;

            var option = {
                animation: n <= 1500,
                animationDuration: 220,
                backgroundColor: "#ffffff",
                grid: {
                    left: 56,
                    right: gridRight,
                    top: gridTop,
                    bottom: 48,
                    containLabel: true,
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(255, 255, 255, 0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    padding: [8, 11],
                    textStyle: {
                        color: "#0f172a",
                        fontSize: 12,
                    },
                    extraCssText: "box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); border-radius: 8px;",
                    formatter: function (p) {
                        return self.formatTooltip(p);
                    },
                },
                legend: showLegend
                    ? {
                          type: "scroll",
                          top: 6,
                          left: 14,
                          right: visualMap ? 74 : 14,
                          itemWidth: 10,
                          itemHeight: 10,
                          icon: "circle",
                          textStyle: {
                              color: "#334155",
                              fontSize: 11.5,
                          },
                          data: series
                              .filter(function (s) {
                                  return s.name !== "__selection_halo__";
                              })
                              .map(function (s) {
                                  return s.name;
                              }),
                      }
                    : { show: false },
                toolbox: {
                    show: false,
                },
                brush: {
                    toolbox: ["rect", "polygon", "clear"],
                    seriesIndex: brushableIndices,
                    xAxisIndex: 0,
                    yAxisIndex: 0,
                    throttleType: "debounce",
                    throttleDelay: 100,
                    brushStyle: {
                        borderWidth: 1.5,
                        color: "rgba(79, 70, 229, 0.12)",
                        borderColor: "#4f46e5",
                    },
                    outOfBrush: {
                        colorAlpha: 0.2,
                    },
                },
                dataZoom: [
                    {
                        type: "inside",
                        xAxisIndex: 0,
                        filterMode: "none",
                    },
                    {
                        type: "inside",
                        yAxisIndex: 0,
                        filterMode: "none",
                    },
                ],
                xAxis: {
                    type: "value",
                    name: d.xLabel,
                    nameLocation: "middle",
                    nameGap: 28,
                    nameTextStyle: {
                        color: "#475569",
                        fontSize: 12,
                        fontWeight: 600,
                    },
                    scale: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                yAxis: {
                    type: "value",
                    name: d.yLabel,
                    nameLocation: "middle",
                    nameGap: 40,
                    nameTextStyle: {
                        color: "#475569",
                        fontSize: 12,
                        fontWeight: 600,
                    },
                    scale: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                series: series,
            };

            if (visualMap) {
                option.visualMap = visualMap;
            }

            chart.setOption(option, true);
        },
        checkDemoServer() {
            if (this.$config && this.$config.isDemoServer) {
                var msg = this.$te && this.$te("globals.demo_server.function_disabled")
                    ? this.$t("globals.demo_server.function_disabled")
                    : "This action is disabled on the demo server.";
                this.$message.warning(msg);
                return true;
            }
            return false;
        },
        ensureFileId() {
            if (this.fileId === null || typeof this.fileId === "undefined" || this.fileId === "") {
                this.$message.warning("Dataset ID is missing; cannot export cohort.");
                return false;
            }
            return true;
        },
        newActionCancelToken() {
            if (this._actionCancelSource) {
                this._actionCancelSource.cancel("Superseded cohort export request");
            }
            var source = axios.CancelToken.source();
            this._actionCancelSource = source;
            return source.token;
        },
        resolveTempFilePath(msg, cancelToken) {
            var direct = msg && (msg.filePath || msg.file_path || msg.localFilePath);
            if (direct) {
                return Promise.resolve(direct);
            }
            var hash = msg && (msg.objectHash || msg.saveObjectHash || msg.saveDatasetHash);
            if (!hash) {
                return Promise.reject(new Error("Missing exported file path and object hash."));
            }
            return getDatasetTempPath({ objectHash: hash }, { cancelToken: cancelToken }).then(function (resp) {
                if (resp && resp.data && resp.data.success === true && resp.data.message) {
                    return resp.data.message;
                }
                throw new Error("Could not resolve temporary CSV path.");
            });
        },
        handleDownloadCsv() {
            if (this.checkDemoServer() || !this.ensureFileId() || this.selectedRowIndices.length === 0) {
                return;
            }
            var cancelToken = this.newActionCancelToken();
            this.actionLoading.download = true;
            var self = this;

            exportCohortCsv(
                {
                    selectedFileID: this.fileId,
                    rowIndices: this.selectedRowIndices,
                    exportMode: "subset",
                },
                { cancelToken: cancelToken }
            )
                .then(function (response) {
                    self.actionLoading.download = false;
                    var msg = response && response.data && response.data.success === true ? response.data.message : null;
                    var objectHash = msg && (msg.objectHash || msg.saveObjectHash || msg.saveDatasetHash);
                    if (!objectHash) {
                        var errMsg = (msg && msg.error) || (response && response.data && response.data.error) || "Failed to generate cohort CSV.";
                        self.$message.error(String(errMsg));
                        return;
                    }
                    var plotsServer = self.$store.getters.user_settings_server_address_plots || "";
                    var cleanName = sanitizeFilenameBase(self.fileName, "dataset") + "_cohort_" + self.selectedRowIndices.length;
                    var url =
                        plotsServer +
                        "/plots/general/download-saved-object?objectHash=" +
                        encodeURIComponent(objectHash) +
                        "&downloadFilename=" +
                        encodeURIComponent(cleanName);
                    window.open(url, "_blank", "noopener,noreferrer");
                    self.$message.success("Downloading cohort CSV (" + self.selectedRowIndices.length + " samples).");
                })
                .catch(function (error) {
                    self.actionLoading.download = false;
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self.$message.error("Could not download cohort CSV. Please try again.");
                });
        },
        handleSaveToWorkspace() {
            if (this.checkDemoServer() || !this.ensureFileId() || this.selectedRowIndices.length === 0) {
                return;
            }
            var cancelToken = this.newActionCancelToken();
            this.actionLoading.save = true;
            var self = this;
            var base = sanitizeFilenameBase(this.fileName, "dataset");
            var cohortFilename = base + "_cohort_" + this.selectedRowIndices.length + "_" + formatTimestampTag() + ".csv";

            exportCohortCsv(
                {
                    selectedFileID: this.fileId,
                    rowIndices: this.selectedRowIndices,
                    exportMode: "subset",
                },
                { cancelToken: cancelToken }
            )
                .then(function (response) {
                    if (!response || !response.data || response.data.success !== true || !response.data.message) {
                        throw new Error("Cohort export failed.");
                    }
                    return self.resolveTempFilePath(response.data.message, cancelToken);
                })
                .then(function (filePath) {
                    return uploadTempToWorkspace(filePath, cohortFilename, { cancelToken: cancelToken });
                })
                .then(function (uploadResp) {
                    self.actionLoading.save = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error("Workspace upload failed.");
                    }
                    var rawFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(rawFile);
                    self.lastSavedFile = fileRecord;
                    self.$emit("saved-to-workspace", rawFile);

                    if (fileRecord && self.$notify) {
                        var h = self.$createElement;
                        self.$notify({
                            title: "Cohort saved to Workspace",
                            type: "success",
                            duration: 7000,
                            message: h("div", null, [
                                h("div", { style: "margin-bottom:4px;" }, fileRecord.basename + " (" + self.selectedRowIndices.length + " samples)"),
                                h(
                                    "a",
                                    {
                                        style: "color:#4f46e5;font-weight:600;cursor:pointer;text-decoration:underline;",
                                        on: {
                                            click: function () {
                                                self.openFileInDiscovery(fileRecord);
                                            },
                                        },
                                    },
                                    "Open in Discovery \u2192"
                                ),
                            ]),
                        });
                    } else {
                        self.$message.success("Saved cohort CSV to Workspace.");
                    }
                })
                .catch(function (error) {
                    self.actionLoading.save = false;
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self.$message.error(error && error.message ? error.message : "Could not save cohort CSV to Workspace.");
                });
        },
        handleTrainVsRest() {
            if (this.checkDemoServer() || !this.ensureFileId() || !this.canTrainVsRest) {
                return;
            }
            var cancelToken = this.newActionCancelToken();
            this.actionLoading.train = true;
            var self = this;
            var base = sanitizeFilenameBase(this.fileName, "dataset");
            var annotatedFilename = base + "_lasso_vs_rest_" + formatTimestampTag() + ".csv";

            var actualAnnCol = "lasso_cohort";

            exportCohortCsv(
                {
                    selectedFileID: this.fileId,
                    rowIndices: this.selectedRowIndices,
                    allRowIndices: this.allRowIndices,
                    exportMode: "annotated",
                    annotationColumn: "lasso_cohort",
                    selectedLabel: "Selected",
                    otherLabel: "Other",
                },
                { cancelToken: cancelToken }
            )
                .then(function (response) {
                    if (!response || !response.data || response.data.success !== true || !response.data.message) {
                        var serverMsg = response && response.data && typeof response.data.message === "string"
                            ? response.data.message
                            : "Annotated cohort export failed.";
                        throw new Error(serverMsg);
                    }
                    if (response.data.message.annotationColumn) {
                        actualAnnCol = String(response.data.message.annotationColumn);
                    }
                    return self.resolveTempFilePath(response.data.message, cancelToken);
                })
                .then(function (filePath) {
                    return uploadTempToWorkspace(filePath, annotatedFilename, { cancelToken: cancelToken });
                })
                .then(function (uploadResp) {
                    self.actionLoading.train = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error("Could not upload annotated cohort to Workspace.");
                    }
                    var newFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(newFile);
                    if (!fileRecord) {
                        throw new Error("Invalid file metadata returned from Workspace.");
                    }
                    var outcomeCol = findHeaderColumn(newFile, actualAnnCol);
                    self.$store.dispatch("setSelectedFiles", [fileRecord]);
                    if (outcomeCol) {
                        self.$store.dispatch("setSimonAnalysisSelectedOutcome", [outcomeCol]);
                        try {
                            window.sessionStorage.setItem(
                                PENDING_OUTCOME_STORAGE_KEY,
                                JSON.stringify({
                                    fileId: fileRecord.id,
                                    outcome: outcomeCol,
                                    enableAllPredictors: true,
                                    ts: Date.now(),
                                })
                            );
                        } catch (e) {
                            // Ignore storage errors
                        }
                    }
                    self.$emit("saved-to-workspace", newFile);
                    self.$message.success('Created "' + fileRecord.basename + '" with target column ' + actualAnnCol + ".");
                    self.$router.push({
                        path: "/apps/supervised-learning/start-analysis",
                        query: { file: String(fileRecord.id) },
                    });
                })
                .catch(function (error) {
                    self.actionLoading.train = false;
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self.$message.error(error && error.message ? error.message : "Could not launch cohort ML training.");
                });
        },
        openFileInDiscovery(fileRecord) {
            if (!fileRecord || !fileRecord.id) {
                return;
            }
            this.$store.dispatch("setSelectedFiles", [fileRecord]);
            this.$emit("open-in-discovery", fileRecord);
            this.$router.push({
                path: "/apps/unsupervised-learning/start-exploration",
                query: { file: String(fileRecord.id) },
            });
        },
        formatCount(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "0";
            }
            return Math.round(Number(val)).toLocaleString();
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-interactive-scatter {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }
}

.tabular-num {
    font-variant-numeric: tabular-nums;
}

/* Top Control Strip */
.scatter-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 10px 14px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
}

.toolbar-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;

    /deep/ .el-button {
        margin-left: 0;
    }
}

.scatter-title-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding-right: 4px;

    .scatter-mode-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #4f46e5;
        flex: 0 0 auto;
    }

    .scatter-title-text {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 220px;
    }

    .scatter-count-chip {
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 1px 7px;
        flex: 0 0 auto;
    }
}

.control-inline {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.control-label {
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
    white-space: nowrap;
}

.color-by-select {
    width: 175px;
}

.loadings-switch-wrap {
    padding: 0 4px;
    /deep/ .el-switch__label {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
    }
}

.lasso-btn-group {
    display: inline-flex;
    flex-wrap: nowrap;
}

.opt-row {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;

    .opt-icon {
        font-size: 13px;
        &.is-indigo {
            color: #4f46e5;
        }
        &.is-emerald {
            color: #059669;
        }
        &.is-blue {
            color: #2563eb;
        }
        &.is-amber {
            color: #d97706;
        }
    }

    .opt-label-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .opt-meta {
        margin-left: auto;
        font-size: 11px;
        color: #94a3b8;
    }
}

.lasso-hint-strip {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    font-size: 11.5px;
    font-weight: 500;
    color: #3730a3;
    background: #eef2ff;
    border-bottom: 1px solid #c7d2fe;
}

/* Stage */
.scatter-stage {
    position: relative;
    width: 100%;
    min-height: 280px;
    background: #ffffff;
}

.scatter-canvas {
    width: 100%;
    height: 100%;

    &.mode-rect,
    &.mode-polygon {
        cursor: crosshair;
    }
}

.scatter-loading-overlay {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 5;
    background: rgba(255, 255, 255, 0.82);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: #334155;
    font-size: 13px;
    font-weight: 600;

    .scatter-loading-spinner {
        font-size: 26px;
        color: #4f46e5;
    }
}

.scatter-empty {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 24px;
    color: #64748b;

    .scatter-empty-icon {
        font-size: 32px;
        color: #cbd5e1;
        margin-bottom: 10px;
    }

    .scatter-empty-title {
        font-size: 14px;
        font-weight: 700;
        color: #334155;
    }

    .scatter-empty-desc {
        margin-top: 4px;
        font-size: 12.5px;
        max-width: 360px;
    }
}

/* Floating Cohort Action Bar */
.cohort-action-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 14px;
    padding: 11px 14px;
    background: #f8fafc;
    border-top: 2px solid #4f46e5;
    box-shadow: 0 -4px 14px rgba(15, 23, 42, 0.06);
}

.cohort-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    min-width: 0;
    flex: 1 1 260px;
}

.cohort-count-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #0f172a;

    .cohort-badge-dot {
        width: 9px;
        height: 9px;
        border-radius: 999px;
        background: #4f46e5;
        flex: 0 0 auto;
    }

    .cohort-count-text {
        font-weight: 700;
        font-size: 13px;
    }

    .cohort-count-label {
        color: #475569;
    }
}

.cohort-comp-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
}

.comp-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    font-size: 11px;
    color: #334155;

    .comp-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        flex: 0 0 auto;
    }

    .comp-label {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 90px;
    }

    .comp-val {
        color: #64748b;
    }
}

.cohort-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;

    /deep/ .el-button {
        margin-left: 0 !important;
    }
}

.train-btn-tooltip-wrap {
    display: inline-flex;
}

.btn-train-cohort {
    background-color: #4f46e5;
    border-color: #4f46e5;
    font-weight: 600;

    &:hover,
    &:focus {
        background-color: #4338ca;
        border-color: #4338ca;
    }

    &.is-disabled {
        background-color: #a5b4fc;
        border-color: #a5b4fc;
    }
}

.cohort-saved-notice {
    flex: 1 1 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 8px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
    font-size: 12px;

    .saved-open-link {
        padding: 0;
        font-size: 12px;
        font-weight: 700;
        color: #4f46e5;
    }
}

/* Slide transition */
.cohort-bar-slide-enter-active,
.cohort-bar-slide-leave-active {
    transition: opacity 0.2s ease, transform 0.2s ease;
}

.cohort-bar-slide-enter,
.cohort-bar-slide-leave-to {
    opacity: 0;
    transform: translateY(8px);
}

/* Responsive (375px mobile & 1440px desktop) */
@media (max-width: 1023px) {
    .btn-text-lg {
        display: none;
    }
}

@media (max-width: 767px) {
    .scatter-toolbar {
        padding: 8px 10px;
        gap: 8px;
    }

    .toolbar-left,
    .toolbar-right {
        width: 100%;
    }

    .color-by-select {
        width: 155px;
    }

    .btn-text {
        display: none;
    }

    .cohort-action-bar {
        padding: 10px;
    }

    .cohort-buttons {
        width: 100%;

        > .el-button,
        .train-btn-tooltip-wrap,
        .train-btn-tooltip-wrap > .el-button {
            flex: 1 1 auto;
        }
    }
}
</style>
