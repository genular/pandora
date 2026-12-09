<template>
    <div class="permutation-chance-tab">
        <el-alert
            v-if="!isClassificationMode"
            type="info"
            title="Classification Only"
            description="Repeated Permutation & Exact Chance Validation is available for Classification queues only."
            show-icon
            :closable="false"
        ></el-alert>

        <el-alert
            v-else-if="isNullTwinResample"
            type="warning"
            title="Permuted Null Twin Selected"
            description="You currently have a Permuted Null Twin resample selected. Select the paired real dataset split in Step 1 to run repeated permutation & chance validation."
            show-icon
            :closable="false"
        ></el-alert>

        <template v-else>
            <el-card class="perm-controls-card" shadow="never">
                <div class="perm-controls-header">
                    <div>
                        <h3 class="perm-title">Repeated Permutation &amp; Exact Chance Validation</h3>
                        <p class="perm-subtitle">
                            Evaluate real vs. permuted-label (or uniform random baseline) distributions across repeated CV runs, paired permutation p-values, Combrisson-Jerbi small-sample thresholds, and VIP stability.
                        </p>
                    </div>
                    <div class="perm-actions">
                        <el-button
                            type="primary"
                            size="small"
                            icon="el-icon-video-play"
                            :loading="loading"
                            :disabled="!canRun"
                            @click="runValidation(false)"
                        >
                            Run Validation
                        </el-button>
                        <el-button
                            size="small"
                            icon="el-icon-refresh"
                            :loading="loading"
                            :disabled="!canRun"
                            @click="runValidation(true)"
                        >
                            Force Refresh
                        </el-button>
                        <el-button
                            v-if="result && result.rawFoldsCsvHash"
                            size="small"
                            icon="el-icon-download"
                            @click="downloadCsv('folds')"
                        >
                            Folds CSV
                        </el-button>
                        <el-button
                            v-if="result && result.vipCumCsvHash"
                            size="small"
                            icon="el-icon-download"
                            @click="downloadCsv('vip')"
                        >
                            VIP CSV
                        </el-button>
                    </div>
                </div>

                <el-form :model="form" label-position="top" size="mini" class="perm-form-grid">
                    <el-form-item label="Outcome Column">
                        <el-input
                            v-model="form.outcomeColumn"
                            placeholder="Outcome column name"
                            clearable
                        ></el-input>
                    </el-form-item>

                    <el-form-item label="CV Folds (iter)">
                        <el-radio-group v-model="form.iter">
                            <el-radio-button :label="5">5-fold</el-radio-button>
                            <el-radio-button :label="10">10-fold</el-radio-button>
                        </el-radio-group>
                    </el-form-item>

                    <el-form-item label="Permutations (iter2)">
                        <el-input-number
                            v-model="form.iter2"
                            :min="20"
                            :max="200"
                            :step="10"
                            controls-position="right"
                            style="width: 100%;"
                        ></el-input-number>
                    </el-form-item>

                    <el-form-item label="Null Mode">
                        <el-select v-model="form.permMode" style="width: 100%;">
                            <el-option label="Permute Labels (Exact)" value="permute"></el-option>
                            <el-option label="Random Uniform Baseline" value="uniform_rand"></el-option>
                        </el-select>
                    </el-form-item>

                    <el-form-item label="Feature Scaling">
                        <el-select v-model="form.scaleMode" style="width: 100%;">
                            <el-option label="Standard (Z-score)" value="standard"></el-option>
                            <el-option label="Pareto" value="pareto"></el-option>
                        </el-select>
                    </el-form-item>

                    <el-form-item label="Random Seed">
                        <el-input-number
                            v-model="form.seed"
                            :min="1"
                            :max="999999"
                            controls-position="right"
                            style="width: 100%;"
                        ></el-input-number>
                    </el-form-item>

                    <el-form-item label="Include PLS-DA VIP">
                        <div class="plsda-inline">
                            <el-switch v-model="form.includePlsda"></el-switch>
                            <span v-if="form.includePlsda" class="ncomp-wrap">
                                <span>ncomp:</span>
                                <el-input-number
                                    v-model="form.ncomp"
                                    :min="1"
                                    :max="5"
                                    size="mini"
                                    controls-position="right"
                                    style="width: 82px;"
                                ></el-input-number>
                            </span>
                        </div>
                    </el-form-item>
                </el-form>

                <div v-if="selectedModelsIDs.length > 3" class="perm-note">
                    <el-alert
                        type="warning"
                        title="Maximum 3 models compared per permutation run — the first 3 selected models will be evaluated."
                        show-icon
                        :closable="false"
                    ></el-alert>
                </div>
            </el-card>

            <el-alert
                v-if="errorMessage"
                :title="errorMessage"
                type="error"
                show-icon
                :closable="false"
                style="margin-top: 12px;"
            ></el-alert>

            <div v-if="result" class="perm-results-wrap" v-loading="loading">
                <div v-if="warningList.length > 0" class="perm-warnings">
                    <el-alert
                        v-for="(warnMsg, idx) in warningList"
                        :key="'warn-' + idx"
                        :title="warnMsg"
                        type="warning"
                        show-icon
                        :closable="false"
                        style="margin-bottom: 8px;"
                    ></el-alert>
                </div>

                <div class="perm-summary-pills">
                    <el-tag size="small" type="info" effect="plain">
                        Total N: {{ result.nTotal != null ? result.nTotal : "-" }}
                    </el-tag>
                    <el-tag size="small" type="info" effect="plain">
                        Balanced N: {{ result.nBalanced != null ? result.nBalanced : "-" }}
                    </el-tag>
                    <el-tag size="small" type="info" effect="plain">
                        Holdout Test N: {{ result.nTest != null ? result.nTest : "-" }}
                    </el-tag>
                    <el-tag
                        v-if="result.params && result.params.groupBlocked"
                        size="small"
                        type="success"
                        effect="plain"
                    >
                        Group-Blocked Permutations
                    </el-tag>
                    <el-tag
                        v-if="theoreticalThresholdLabel"
                        size="small"
                        type="warning"
                        effect="plain"
                    >
                        {{ theoreticalThresholdLabel }}
                    </el-tag>
                </div>

                <el-card shadow="never" class="perm-section-card">
                    <div slot="header" class="card-hdr">
                        <span>Permutation Test Summary Statistics</span>
                        <span v-if="isCached" class="cache-badge">Cached</span>
                    </div>
                    <el-table
                        :data="summaryStatsRows"
                        size="mini"
                        border
                        stripe
                        style="width: 100%;"
                    >
                        <el-table-column prop="model" label="Model" min-width="110"></el-table-column>
                        <el-table-column prop="metric" label="Metric" min-width="110"></el-table-column>
                        <el-table-column label="Real Mean +/- SD" min-width="140" align="center">
                            <template slot-scope="scope">
                                {{ formatMeanSd(scope.row.realMean, scope.row.realSD) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="Real Median (IQR)" min-width="145" align="center">
                            <template slot-scope="scope">
                                {{ formatMedianIqr(scope.row.realMedian, scope.row.realIQR) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="Null Mean +/- SD" min-width="140" align="center">
                            <template slot-scope="scope">
                                {{ formatMeanSd(scope.row.randMean, scope.row.randSD) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="Null Median (IQR)" min-width="145" align="center">
                            <template slot-scope="scope">
                                {{ formatMedianIqr(scope.row.randMedian, scope.row.randIQR) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="p (Paired)" width="110" align="center">
                            <template slot-scope="scope">
                                <el-tag
                                    size="mini"
                                    :type="isSignificantP(scope.row.pPermPaired) ? 'success' : 'info'"
                                >
                                    {{ formatPValue(scope.row.pPermPaired) }}
                                </el-tag>
                            </template>
                        </el-table-column>
                        <el-table-column label="p (Unpaired)" width="110" align="center">
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.pPermUnpaired) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="Wilcoxon p" width="105" align="center">
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.wilcoxP) }}
                            </template>
                        </el-table-column>
                        <el-table-column label="Cohen's d" width="95" align="center">
                            <template slot-scope="scope">
                                {{ formatNumber(scope.row.cohensD, 3) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="nValidIter" label="Valid Iter" width="85" align="center"></el-table-column>
                    </el-table>
                </el-card>

                <div v-if="plotCards.length > 0" class="permutation-plot-grid">
                    <el-card
                        v-for="plotItem in plotCards"
                        :key="plotItem.key"
                        shadow="never"
                        class="perm-plot-card"
                    >
                        <plot-viewer
                            :src="plotItem.src"
                            :title="plotItem.title"
                            :filename="plotItem.filename"
                            :loading="loading"
                            :show-svg-download="Boolean(plotItem.svgRaw)"
                            :cached="isCached"
                            :cached-at="cachedAt"
                            compact
                            @rerender="runValidation(true)"
                            @download-svg="downloadSvg(plotItem.svgRaw, plotItem.filename)"
                        ></plot-viewer>
                    </el-card>
                </div>

                <el-collapse v-if="vipRows.length > 0" v-model="activeVipCollapse" style="margin-top: 14px;">
                    <el-collapse-item name="vip" :title="'PLS-DA VIP Stability Summary (' + vipRows.length + ' features)'">
                        <el-table
                            :data="vipRows"
                            size="mini"
                            border
                            stripe
                            max-height="380"
                            style="width: 100%;"
                        >
                            <el-table-column prop="rank" label="Rank" width="75" align="center" sortable></el-table-column>
                            <el-table-column prop="feature" label="Feature" min-width="180" sortable></el-table-column>
                            <el-table-column label="Original VIP" width="110" align="center" sortable>
                                <template slot-scope="scope">
                                    {{ formatNumber(scope.row.original, 3) }}
                                </template>
                            </el-table-column>
                            <el-table-column label="VIP Mean +/- SD" width="145" align="center">
                                <template slot-scope="scope">
                                    {{ formatMeanSd(scope.row.vipMean, scope.row.vipSD) }}
                                </template>
                            </el-table-column>
                            <el-table-column label="VIP Median (IQR)" width="150" align="center">
                                <template slot-scope="scope">
                                    {{ formatMedianIqr(scope.row.vipMedian, scope.row.vipIQR) }}
                                </template>
                            </el-table-column>
                            <el-table-column label="% Splits VIP > 1" width="135" align="center" sortable>
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="Number(scope.row.pctAbove1) >= 80 ? 'success' : 'info'">
                                        {{ formatPercent(scope.row.pctAbove1) }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-collapse-item>
                </el-collapse>
            </div>

            <div v-else-if="!loading && !errorMessage" class="perm-empty-state">
                <el-empty description="Configure settings above and click Run Validation to compute repeated permutation &amp; chance distributions."></el-empty>
            </div>
        </template>
    </div>
</template>

<script>
import { fetchPermutationChance, downloadSavedObject } from "@/api/plots";
import { normalizeArray } from "@/utils/helpers";
import { withPlotCache } from "@/utils/plotCache";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import PlotViewer from "@/components/PlotViewer";

export default {
    name: "permutationChanceTab",
    components: {
        PlotViewer
    },
    props: {
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        selectedModelsIDs: {
            type: Array,
            default: function() {
                return [];
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        },
        selectedResample: {
            type: Object,
            default: function() {
                return {};
            }
        },
        isTabDisabled: {
            type: Boolean,
            default: false
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    data() {
        return {
            form: {
                outcomeColumn: "",
                iter: 5,
                iter2: 50,
                permMode: "permute",
                scaleMode: "standard",
                includePlsda: false,
                ncomp: 2,
                seed: 34
            },
            loading: false,
            errorMessage: "",
            result: null,
            isCached: false,
            cachedAt: 0,
            activeVipCollapse: [],
            plotUrls: {
                distributions: "",
                chanceCurve: "",
                stabilityTrace: "",
                vipStability: ""
            }
        };
    },
    computed: {
        isClassificationMode() {
            return !this.outcomeMode || this.outcomeMode === "classification";
        },
        isNullTwinResample() {
            if (!this.selectedResample || typeof this.selectedResample !== "object") {
                return false;
            }
            return Boolean(this.selectedResample.isPermutedNull) || Number(this.selectedResample.dataSource) === 3;
        },
        resampleID() {
            if (this.selectedResample && this.selectedResample.resampleID) {
                return Number(this.selectedResample.resampleID);
            }
            return Number(this.$store.getters.pandoraExplorationSelectedFeatureSetId || 0);
        },
        defaultOutcomeColumn() {
            var qd = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails : null;
            if (qd && qd.selectedOptions && Array.isArray(qd.selectedOptions.outcome) && qd.selectedOptions.outcome.length > 0) {
                var first = qd.selectedOptions.outcome[0];
                if (first && first.remapped) {
                    return String(first.remapped);
                }
                if (first && first.original) {
                    return String(first.original);
                }
            }
            if (qd && Array.isArray(qd.outcomeMappings) && qd.outcomeMappings.length > 0) {
                if (qd.outcomeMappings[0] && qd.outcomeMappings[0].class_column) {
                    return String(qd.outcomeMappings[0].class_column);
                }
            }
            return "";
        },
        canRun() {
            return (
                this.isClassificationMode &&
                !this.isNullTwinResample &&
                this.resampleID > 0 &&
                normalizeArray(this.selectedModelsIDs).length > 0
            );
        },
        warningList() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.warnings).filter(function(w) {
                return Boolean(w);
            });
        },
        summaryStatsRows() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.summaryStats);
        },
        vipRows() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.vipSummary);
        },
        theoreticalThresholdLabel() {
            if (!this.result || !this.result.chanceThresholds) {
                return "";
            }
            var ct = this.result.chanceThresholds;
            var src = (ct.nTest && typeof ct.nTest.theoreticalChance === "number")
                ? ct.nTest
                : ((ct.nBalanced && typeof ct.nBalanced.theoreticalChance === "number") ? ct.nBalanced : ct);
            var parts = [];
            if (typeof src.theoreticalChance === "number") {
                parts.push("Chance: " + (src.theoreticalChance * 100).toFixed(1) + "%");
            }
            if (src.thresholds && src.thresholds.theoretical && typeof src.thresholds.theoretical.alpha05 === "number") {
                parts.push("p=0.05 threshold: " + (src.thresholds.theoretical.alpha05 * 100).toFixed(1) + "%");
            }
            if (typeof src.majorityClassNIR === "number") {
                parts.push("NIR: " + (src.majorityClassNIR * 100).toFixed(1) + "%");
            }
            return parts.join(" | ");
        },
        plotCards() {
            if (!this.result || !this.result.plots) {
                return [];
            }
            var plots = this.result.plots;
            var defs = [
                {
                    key: "distributions",
                    pngKey: "distributions_png",
                    title: "Real vs. Null Distributions",
                    filename: "perm_distributions"
                },
                {
                    key: "chanceCurve",
                    pngKey: "chanceCurve_png",
                    title: "Exact Binomial Chance Curve",
                    filename: "perm_chance_curve"
                },
                {
                    key: "stabilityTrace",
                    pngKey: "stabilityTrace_png",
                    title: "Cross-Iteration Stability Trace",
                    filename: "perm_stability_trace"
                },
                {
                    key: "vipStability",
                    pngKey: "vipStability_png",
                    title: "PLS-DA VIP Stability",
                    filename: "perm_vip_stability"
                }
            ];
            var cards = [];
            for (var i = 0; i < defs.length; i++) {
                var def = defs[i];
                var svgRaw = isValidPlotPayload(plots[def.key]) ? plots[def.key] : "";
                var src = this.plotUrls[def.key] || "";
                if (src || svgRaw) {
                    cards.push({
                        key: def.key,
                        title: def.title,
                        filename: def.filename + "_r" + String(this.resampleID),
                        src: src,
                        svgRaw: svgRaw
                    });
                }
            }
            return cards;
        }
    },
    watch: {
        defaultOutcomeColumn: {
            immediate: true,
            handler(val) {
                if (val && !this.form.outcomeColumn) {
                    this.form.outcomeColumn = val;
                }
            }
        },
        resampleID() {
            this.resetState();
        }
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        if (this.defaultOutcomeColumn && !this.form.outcomeColumn) {
            this.form.outcomeColumn = this.defaultOutcomeColumn;
        }
    },
    beforeDestroy() {
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
    },
    methods: {
        resetState() {
            this.result = null;
            this.errorMessage = "";
            this.isCached = false;
            this.cachedAt = 0;
            this.clearPlotUrls();
        },
        clearPlotUrls() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this.plotUrls = {
                distributions: "",
                chanceCurve: "",
                stabilityTrace: "",
                vipStability: ""
            };
        },
        hydratePlotUrls(plots) {
            this.clearPlotUrls();
            if (!plots || typeof plots !== "object" || !this._blobRegistry) {
                return;
            }
            var keys = ["distributions", "chanceCurve", "stabilityTrace", "vipStability"];
            var next = {
                distributions: "",
                chanceCurve: "",
                stabilityTrace: "",
                vipStability: ""
            };
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                var pngKey = k + "_png";
                if (isValidPlotPayload(plots[pngKey])) {
                    next[k] = this._blobRegistry.fromBase64(plots[pngKey], "image/png");
                } else if (isValidPlotPayload(plots[k])) {
                    next[k] = this._blobRegistry.fromBase64(plots[k], "image/svg+xml");
                }
            }
            this.plotUrls = next;
        },
        runValidation(forceRefresh) {
            if (!this.canRun) {
                return;
            }
            var self = this;
            var modelIds = normalizeArray(this.selectedModelsIDs)
                .slice(0, 3)
                .map(function(id) {
                    return Number(id);
                })
                .filter(function(id) {
                    return !isNaN(id);
                });
            var payload = {
                resampleID: Number(this.resampleID),
                modelsIDs: modelIds,
                outcomeColumn: this.form.outcomeColumn || this.defaultOutcomeColumn || "",
                iter: Number(this.form.iter || 5),
                iter2: Number(this.form.iter2 || 50),
                permMode: this.form.permMode || "permute",
                scaleMode: this.form.scaleMode || "standard",
                includePlsda: Boolean(this.form.includePlsda),
                ncomp: Number(this.form.ncomp || 2),
                seed: Number(this.form.seed || 34),
                forceRefresh: Boolean(forceRefresh)
            };
            this.loading = true;
            this.errorMessage = "";
            var userId = (this.$store && this.$store.getters && this.$store.getters.user_id) || "anon";
            var cacheParams = Object.assign({}, payload);
            delete cacheParams.forceRefresh;

            withPlotCache(
                "plots/exploration/permutation-chance",
                cacheParams,
                function() {
                    return fetchPermutationChance(payload);
                },
                {
                    forceRefresh: Boolean(forceRefresh),
                    userId: userId
                }
            )
                .then(function(cacheRes) {
                    var resp = cacheRes && cacheRes.response ? cacheRes.response : null;
                    var data = resp && resp.data ? resp.data : null;
                    var msg = data && data.message ? data.message : data;
                    if (!msg || typeof msg !== "object" || (data && data.success === false)) {
                        self.errorMessage = (data && (data.error || data.message)) || "Permutation validation failed.";
                        return;
                    }
                    self.result = msg;
                    self.isCached = Boolean(cacheRes && cacheRes.cached);
                    self.cachedAt = cacheRes && cacheRes.cachedAt ? cacheRes.cachedAt : Date.now();
                    self.hydratePlotUrls(msg.plots || {});
                })
                .catch(function(err) {
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.errorMessage = errMsg || (err && err.message) || "Failed to run permutation chance validation.";
                })
                .finally(function() {
                    self.loading = false;
                });
        },
        downloadSvg(svgRaw, filename) {
            if (!svgRaw) {
                return;
            }
            downloadBase64Svg(svgRaw, (filename || "permutation_plot") + ".svg");
        },
        downloadCsv(kind) {
            if (!this.result) {
                return;
            }
            var hash = kind === "vip" ? this.result.vipCumCsvHash : this.result.rawFoldsCsvHash;
            if (!hash) {
                return;
            }
            var prefix = "pandora_r" + String(this.resampleID);
            var fname = kind === "vip" ? prefix + "_vip_stability.csv" : prefix + "_permutation_folds.csv";
            downloadSavedObject(hash, fname);
        },
        formatNumber(val, decimals) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(decimals || 3);
        },
        formatMeanSd(meanVal, sdVal) {
            if (meanVal === null || typeof meanVal === "undefined" || isNaN(Number(meanVal))) {
                return "-";
            }
            var m = Number(meanVal).toFixed(3);
            var s = sdVal !== null && typeof sdVal !== "undefined" && !isNaN(Number(sdVal)) ? Number(sdVal).toFixed(3) : "-";
            return m + " +/- " + s;
        },
        formatMedianIqr(medVal, iqrVal) {
            if (medVal === null || typeof medVal === "undefined" || isNaN(Number(medVal))) {
                return "-";
            }
            var m = Number(medVal).toFixed(3);
            var iqr = iqrVal !== null && typeof iqrVal !== "undefined" && !isNaN(Number(iqrVal)) ? Number(iqrVal).toFixed(3) : "-";
            return m + " (" + iqr + ")";
        },
        formatPValue(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var num = Number(val);
            if (num < 0.0001) {
                return num.toExponential(2);
            }
            return num.toFixed(4);
        },
        formatPercent(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(1) + "%";
        },
        isSignificantP(val) {
            return val !== null && typeof val !== "undefined" && !isNaN(Number(val)) && Number(val) < 0.05;
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.permutation-chance-tab {
    padding: 4px 0;
}

.perm-controls-card {
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    margin-bottom: 14px;
}

.perm-controls-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
}

.perm-title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
}

.perm-subtitle {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: #64748b;
    max-width: 760px;
}

.perm-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.perm-form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
    gap: 10px 14px;
}

.plsda-inline {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
}

.ncomp-wrap {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: #475569;
}

.perm-note {
    margin-top: 8px;
}

.perm-summary-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
}

.perm-section-card {
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    margin-bottom: 14px;
}

.card-hdr {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13.5px;
    font-weight: 600;
    color: #1e293b;
}

.cache-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    background: #eff6ff;
    color: #1d4ed8;
}

.perm-plot-card {
    border-radius: 8px;
    border: 1px solid #e2e8f0;
}

.perm-empty-state {
    padding: 24px 0;
}
</style>
