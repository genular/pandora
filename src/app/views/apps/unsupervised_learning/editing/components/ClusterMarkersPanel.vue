<template>
    <div class="cluster-markers-panel">
        <div v-if="summaryStats" class="cluster-markers-summary">
            <el-tag size="small" type="info">
                {{ $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.summary.clusters_label") }} <strong>{{ summaryStats.nClusters }}</strong>
            </el-tag>
            <el-tag size="small" type="info">
                {{ $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.summary.features_tested_label") }} <strong>{{ summaryStats.nFeaturesTested }}</strong>
            </el-tag>
            <el-tag size="small" :type="summaryStats.nSignificantFdr05 > 0 ? 'success' : 'info'">
                {{ $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.summary.significant_label") }} <strong>{{ summaryStats.nSignificantFdr05 }}</strong>
            </el-tag>
            <el-tag size="small" type="info">
                {{ $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.summary.showing_label") }} <strong>{{ summaryStats.nRowsReturned }}</strong> / {{ summaryStats.nRowsFull }}
            </el-tag>
            <span v-if="summaryStats.nRowsFull > summaryStats.nRowsReturned && saveMarkerTableHash" class="cluster-markers-cap-note">
                {{ $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.summary.cap_note", { count: summaryStats.nRowsFull }) }}
            </span>
        </div>

        <div class="cluster-markers-toolbar">
            <el-input
                v-model="searchQuery"
                size="small"
                clearable
                prefix-icon="el-icon-search"
                class="markers-toolbar-search"
                :placeholder="$t('views.apps.unsupervised_learning.editing.index.clustering.marker_table.search_placeholder')"
            />

            <el-select
                v-model="selectedCluster"
                size="small"
                clearable
                class="markers-toolbar-select"
                :placeholder="$t('views.apps.unsupervised_learning.editing.index.clustering.marker_table.filter_cluster')"
            >
                <el-option
                    value=""
                    :label="$t('views.apps.unsupervised_learning.editing.index.clustering.marker_table.all_clusters')"
                />
                <el-option
                    v-for="cl in clusterOptions"
                    :key="'mk_cl_' + cl"
                    :value="cl"
                    :label="formatClusterLabel(cl)"
                />
            </el-select>

            <el-select v-model="directionFilter" size="small" class="markers-toolbar-dir">
                <el-option value="all" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.direction.all')" />
                <el-option value="up" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.direction.up')" />
                <el-option value="down" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.direction.down')" />
            </el-select>

            <label class="markers-sig-toggle">
                <el-switch v-model="significantOnly" />
                <span>{{ $t("views.apps.unsupervised_learning.editing.index.clustering.marker_table.significant_only") }}</span>
            </label>

            <el-button
                v-if="saveMarkerTableHash"
                size="small"
                type="primary"
                plain
                icon="el-icon-download"
                class="markers-export-btn"
                @click="downloadMarkerCsv"
            >
                {{ $t("views.apps.unsupervised_learning.editing.index.clustering.marker_table.download_csv") }}
            </el-button>
        </div>

        <div v-if="sortedRows.length > 0" class="cluster-markers-table-wrap">
            <el-table
                :data="pagedRows"
                size="mini"
                border
                stripe
                style="width: 100%"
                :default-sort="{ prop: 'fdr', order: 'ascending' }"
                @sort-change="handleSortChange"
            >
                <el-table-column prop="cluster" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.cluster')" sortable="custom" min-width="98">
                    <template slot-scope="scope">
                        <el-tag size="mini" :type="String(scope.row.cluster) === '100' ? 'info' : 'primary'">
                            {{ formatClusterLabel(scope.row.cluster) }}
                        </el-tag>
                    </template>
                </el-table-column>

                <el-table-column prop="feature" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.feature')" sortable="custom" min-width="145" show-overflow-tooltip />

                <el-table-column prop="direction" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.dir')" sortable="custom" width="84" align="center">
                    <template slot-scope="scope">
                        <span class="marker-dir-pill" :class="scope.row.direction === 'up' ? 'is-up' : 'is-down'">
                            {{ scope.row.direction === "up" ? $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.direction.up_pill") : $t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.direction.down_pill") }}
                        </span>
                    </template>
                </el-table-column>

                <el-table-column prop="log2FC" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.log2fc')" sortable="custom" width="96" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ formatNumber(scope.row.log2FC, 3) }}</span>
                    </template>
                </el-table-column>

                <el-table-column prop="meanCluster" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.mean_cluster_rest')" sortable="custom" min-width="145" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ formatNumber(scope.row.meanCluster, 3) }} / {{ formatNumber(scope.row.meanRest, 3) }}</span>
                    </template>
                </el-table-column>

                <el-table-column prop="medianCluster" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.median_cluster_rest')" sortable="custom" min-width="148" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ formatNumber(scope.row.medianCluster, 3) }} / {{ formatNumber(scope.row.medianRest, 3) }}</span>
                    </template>
                </el-table-column>

                <el-table-column prop="pValue" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.wilcoxon_p')" sortable="custom" width="106" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ formatPValue(scope.row.pValue) }}</span>
                    </template>
                </el-table-column>

                <el-table-column prop="fdr" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.bh_fdr')" sortable="custom" width="106" align="right">
                    <template slot-scope="scope">
                        <el-tag v-if="isSignificant(scope.row.fdr)" size="mini" type="success" class="tabular-num">
                            {{ formatPValue(scope.row.fdr) }}
                        </el-tag>
                        <span v-else class="tabular-num">{{ formatPValue(scope.row.fdr) }}</span>
                    </template>
                </el-table-column>

                <el-table-column prop="kruskalFdr" :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.kruskal_fdr')" sortable="custom" width="112" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ formatPValue(scope.row.kruskalFdr) }}</span>
                    </template>
                </el-table-column>

                <el-table-column :label="$t('views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.columns.n_cluster_rest')" width="100" align="right">
                    <template slot-scope="scope">
                        <span class="tabular-num">{{ scope.row.nCluster }} / {{ scope.row.nRest }}</span>
                    </template>
                </el-table-column>
            </el-table>

            <div v-if="sortedRows.length > pageSize" class="cluster-markers-pagination">
                <el-pagination
                    small
                    layout="prev, pager, next, total"
                    :current-page.sync="currentPage"
                    :page-size="pageSize"
                    :total="sortedRows.length"
                />
            </div>
        </div>

        <el-alert
            v-else
            :title="$t('views.apps.unsupervised_learning.editing.index.clustering.marker_table.empty')"
            type="info"
            show-icon
            :closable="false"
            style="margin-top: 8px"
        />

        <div v-if="heatmapUrl || loading" class="cluster-markers-heatmap-section">
            <h4 class="cluster-markers-heatmap-title">{{ resolvedHeatmapTitle }}</h4>
            <plot-viewer
                :src="heatmapUrl"
                :svg-hash="heatmapSvgHash"
                :title="resolvedHeatmapTitle"
                :filename="filenameBase + '_' + modeLabel + '_marker_heatmap'"
                :loading="loading"
                :show-svg-download="heatmapHasSvg || Boolean(heatmapSvgHash)"
                :resolve-svg="effectiveResolveSvg"
                :cached="cached"
                :cached-at="cachedAt"
                :show-empty-action="false"
                @rerender="$emit('rerender')"
                @cancel="$emit('cancel')"
                @download-svg="$emit('download-svg')"
            />
        </div>
    </div>
</template>
<script>
import PlotViewer from "@/components/PlotViewer";
import { downloadSavedObject } from "@/api/plots";

export default {
    name: "ClusterMarkersPanel",
    components: {
        PlotViewer
    },
    props: {
        markerTable: {
            type: Array,
            default: function() {
                return [];
            }
        },
        markerSummary: {
            type: Object,
            default: null
        },
        saveMarkerTableHash: {
            type: [String, Boolean],
            default: false
        },
        heatmapUrl: {
            type: String,
            default: ""
        },
        heatmapHasSvg: {
            type: Boolean,
            default: false
        },
        heatmapSvgHash: {
            type: String,
            default: ""
        },
        loading: {
            type: Boolean,
            default: false
        },
        cached: {
            type: Boolean,
            default: false
        },
        cachedAt: {
            type: Number,
            default: 0
        },
        filenameBase: {
            type: String,
            default: "dataset"
        },
        modeLabel: {
            type: String,
            default: "umap"
        },
        heatmapTitle: {
            type: String,
            default: ""
        },
        resolveSvg: {
            type: Function,
            default: null
        },
        resolveHeatmapSvg: {
            type: Function,
            default: null
        }
    },
    data() {
        return {
            searchQuery: "",
            selectedCluster: "",
            directionFilter: "all",
            significantOnly: false,
            sortProp: "fdr",
            sortOrder: "ascending",
            currentPage: 1,
            pageSize: 25
        };
    },
    computed: {
        effectiveResolveSvg() {
            return this.resolveSvg || this.resolveHeatmapSvg || null;
        },
        resolvedHeatmapTitle() {
            if (this.heatmapTitle) {
                return this.heatmapTitle;
            }
            return this.modeLabel === "tsne"
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.marker_heatmap")
                : this.$t("views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.marker_heatmap");
        },
        normalizedRows() {
            return Array.isArray(this.markerTable) ? this.markerTable : [];
        },
        summaryStats() {
            if (this.markerSummary && typeof this.markerSummary === "object") {
                return {
                    nClusters: Number(this.markerSummary.nClusters) || 0,
                    nFeaturesTested: Number(this.markerSummary.nFeaturesTested) || 0,
                    nSignificantFdr05: Number(this.markerSummary.nSignificantFdr05) || 0,
                    nRowsFull: Number(this.markerSummary.nRowsFull) || this.normalizedRows.length,
                    nRowsReturned: Number(this.markerSummary.nRowsReturned) || this.normalizedRows.length
                };
            }
            if (this.normalizedRows.length === 0) {
                return null;
            }
            return {
                nClusters: this.clusterOptions.length,
                nFeaturesTested: 0,
                nSignificantFdr05: this.normalizedRows.filter(function(r) {
                    return r && isFinite(Number(r.fdr)) && Number(r.fdr) < 0.05;
                }).length,
                nRowsFull: this.normalizedRows.length,
                nRowsReturned: this.normalizedRows.length
            };
        },
        clusterOptions() {
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < this.normalizedRows.length; i++) {
                var row = this.normalizedRows[i];
                if (!row || typeof row.cluster === "undefined" || row.cluster === null) {
                    continue;
                }
                var cl = String(row.cluster);
                if (!seen[cl]) {
                    seen[cl] = true;
                    out.push(cl);
                }
            }
            return out.sort(function(a, b) {
                var na = Number(a);
                var nb = Number(b);
                if (isFinite(na) && isFinite(nb)) {
                    return na - nb;
                }
                return a.localeCompare(b);
            });
        },
        filteredRows() {
            var q = String(this.searchQuery || "").trim().toLowerCase();
            var clFilter = String(this.selectedCluster || "");
            var dirFilter = String(this.directionFilter || "all");
            var sigOnly = Boolean(this.significantOnly);

            return this.normalizedRows.filter(function(row) {
                if (!row || typeof row !== "object") {
                    return false;
                }
                if (clFilter && String(row.cluster) !== clFilter) {
                    return false;
                }
                if (dirFilter !== "all" && String(row.direction) !== dirFilter) {
                    return false;
                }
                if (sigOnly) {
                    var fdrVal = Number(row.fdr);
                    if (!isFinite(fdrVal) || fdrVal >= 0.05) {
                        return false;
                    }
                }
                if (q) {
                    var feat = String(row.feature || "").toLowerCase();
                    if (feat.indexOf(q) === -1) {
                        return false;
                    }
                }
                return true;
            });
        },
        sortedRows() {
            var list = this.filteredRows.slice();
            var prop = this.sortProp || "fdr";
            var order = this.sortOrder || "ascending";
            var mult = order === "descending" ? -1 : 1;
            var numericProps = ["cluster", "log2FC", "meanCluster", "medianCluster", "pValue", "fdr", "kruskalFdr"];
            var isNumProp = numericProps.indexOf(prop) !== -1;

            list.sort(function(a, b) {
                var va = a ? a[prop] : null;
                var vb = b ? b[prop] : null;
                if (isNumProp) {
                    var na = Number(va);
                    var nb = Number(vb);
                    var fa = isFinite(na);
                    var fb = isFinite(nb);
                    if (!fa && !fb) {
                        return 0;
                    }
                    if (!fa) {
                        return 1;
                    }
                    if (!fb) {
                        return -1;
                    }
                    if (na !== nb) {
                        return (na - nb) * mult;
                    }
                    return 0;
                }
                var sa = String(va || "");
                var sb = String(vb || "");
                return sa.localeCompare(sb) * mult;
            });
            return list;
        },
        pagedRows() {
            var start = (this.currentPage - 1) * this.pageSize;
            return this.sortedRows.slice(start, start + this.pageSize);
        }
    },
    watch: {
        searchQuery() {
            this.currentPage = 1;
        },
        selectedCluster() {
            this.currentPage = 1;
        },
        directionFilter() {
            this.currentPage = 1;
        },
        significantOnly() {
            this.currentPage = 1;
        },
        markerTable() {
            this.currentPage = 1;
        }
    },
    methods: {
        formatClusterLabel(val) {
            if (val === null || val === undefined || val === "") {
                return "-";
            }
            var s = String(val);
            if (s === "100") {
                return this.$t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.cluster_label.outlier");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.ClusterMarkersPanel.cluster_label.numbered", { cluster: s });
        },
        formatNumber(val, decimals) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "NA";
            }
            return n.toFixed(typeof decimals === "number" ? decimals : 3);
        },
        formatPValue(val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "NA";
            }
            if (n === 0) {
                return "<1e-300";
            }
            if (n < 0.001) {
                return n.toExponential(2);
            }
            return n.toFixed(4);
        },
        isSignificant(val) {
            var n = Number(val);
            return isFinite(n) && n < 0.05;
        },
        handleSortChange(info) {
            if (!info || !info.prop || !info.order) {
                this.sortProp = "fdr";
                this.sortOrder = "ascending";
            } else {
                this.sortProp = info.prop;
                this.sortOrder = info.order;
            }
            this.currentPage = 1;
        },
        downloadMarkerCsv() {
            if (!this.saveMarkerTableHash) {
                return;
            }
            var fname = this.filenameBase + "_" + this.modeLabel + "_markers";
            downloadSavedObject(this.saveMarkerTableHash, fname);
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.cluster-markers-panel {
    width: 100%;
    min-width: 0;
}

.cluster-markers-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
}

.cluster-markers-cap-note {
    font-size: 12px;
    color: #64748b;
}

.cluster-markers-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding: 8px 10px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-sizing: border-box;
}

.markers-toolbar-search {
    flex: 1 1 180px;
    max-width: 260px;
    min-width: 140px;
}

.markers-toolbar-select {
    flex: 0 1 155px;
    min-width: 125px;
}

.markers-toolbar-dir {
    flex: 0 1 140px;
    min-width: 115px;
}

.markers-sig-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #334155;
    cursor: pointer;
    white-space: nowrap;
}

.markers-export-btn {
    margin-left: auto;
}

.cluster-markers-table-wrap {
    width: 100%;
    min-width: 0;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

.tabular-num {
    font-variant-numeric: tabular-nums;
}

.marker-dir-pill {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;

    &.is-up {
        background-color: #dcfce7;
        color: #166534;
    }

    &.is-down {
        background-color: #fee2e2;
        color: #991b1b;
    }
}

.cluster-markers-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
}

.cluster-markers-heatmap-section {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid #e2e8f0;
}

.cluster-markers-heatmap-title {
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
}

@media only screen and (max-width: 767px) {
    .markers-toolbar-search,
    .markers-toolbar-select,
    .markers-toolbar-dir {
        flex: 1 1 100%;
        max-width: 100%;
    }

    .markers-export-btn {
        margin-left: 0;
        width: 100%;
    }
}
</style>
