<template>
    <div class="samrAnalysisTab-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :md="9" :lg="7" v-loading="loadingOptions" element-loading-text="Processing">
                    <el-form ref="settingsForm" :model="settingsForm" class="samr_form pandora-settings-form" size="small" :label-position="isCompact ? 'top' : 'left'" label-width="185px">
                        <el-form-item label="Delta">
                            <el-slider
                                v-model="settingsForm.deltaInput.value"
                                :min="settingOptions.deltaInput.min"
                                :max="settingOptions.deltaInput.max"
                                :step="settingOptions.deltaInput.step"
                                show-input
                            ></el-slider>
                        </el-form-item>
                        <el-form-item label="Response">
                            <el-select v-model="settingsForm.responseType_array" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.responseType_array" :key="item.value || index" :label="item.title" :value="item.value"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Test Statistic">
                            <el-select v-model="settingsForm.testStatistic" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.testStatistic" :key="item.value || index" :label="item.title" :value="item.value"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Median center the arrays">
                            <el-select v-model="settingsForm.centerArrays" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.centerArrays" :key="item.value || index" :label="item.title" :value="item.value"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Analysis Type">
                            <el-select v-model="settingsForm.analysisType" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.analysisType" :key="item.value || index" :label="item.title" :value="item.value"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item v-if="isTimecourseResponse" label="Time Summary Type">
                            <el-select v-model="settingsForm.timeSummaryType" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.timeSummaryType" :key="item.value || index" :label="item.title" :value="item.value"></el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="K-Nearest Neighbors">
                            <el-slider
                                v-model="settingsForm.numberOfNeighbors.value"
                                :min="settingOptions.numberOfNeighbors.min"
                                :max="settingOptions.numberOfNeighbors.max"
                                :step="settingOptions.numberOfNeighbors.step"
                                show-input
                            ></el-slider>
                        </el-form-item>
                        <el-form-item label="Number of Permutations">
                            <el-input-number
                                v-model="settingsForm.nperms.value"
                                :step="settingOptions.nperms.step"
                                :max="settingOptions.nperms.max"
                                :min="settingOptions.nperms.min"
                            ></el-input-number>
                        </el-form-item>
                        <el-form-item label="Random Seed">
                            <el-input-number v-model="settingsForm.random_seed" :min="1" :max="10000"></el-input-number>
                        </el-form-item>
                        <el-form-item>
                            <div class="pandora-action-buttons samr-action-row">
                                <el-button type="primary" size="small" :loading="loadingResults" round @click="recalculateSAM">Calculate</el-button>
                                <el-button
                                    v-if="loadingResults"
                                    type="danger"
                                    size="small"
                                    plain
                                    round
                                    icon="el-icon-close"
                                    @click="cancelSAMJob"
                                >
                                    Cancel ({{ formattedElapsed }})
                                </el-button>
                            </div>
                        </el-form-item>
                    </el-form>
                </el-col>
                <el-col :xs="24" :md="15" :lg="17" class="samr-results-col">
                    <div class="samr-results-toolbar">
                        <span class="results-count-label">
                            <template v-if="resultsData.sig_table.length > 0">
                                {{ resultsData.sig_table.length }} significant feature{{ resultsData.sig_table.length === 1 ? "" : "s" }}
                            </template>
                            <template v-else>
                                Significant features table
                            </template>
                            <span
                                v-if="resultsData.contrast_info && resultsData.contrast_info.direction_note"
                                style="display: block; font-size: 12px; font-weight: 400; color: #606266; margin-top: 2px;"
                            >
                                {{ resultsData.contrast_info.direction_note }}
                            </span>
                        </span>
                        <div v-if="resultsData.sig_table.length > 0" class="results-export-btns">
                            <el-button
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-data-line"
                                :disabled="topSamrFeatureNames.length === 0"
                                title="Explain top significant SAMR features in PDP / ICE"
                                @click="explainTopSamrInPdp"
                            >
                                Explain Top Features in PDP &rarr;
                            </el-button>
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-document"
                                @click="exportResultsCsv"
                            >
                                {{ $te("globals.buttons.export_csv") ? $t("globals.buttons.export_csv") : "Export CSV" }}
                            </el-button>
                            <el-button
                                size="mini"
                                type="success"
                                plain
                                round
                                icon="el-icon-download"
                                :loading="exportingExcel"
                                @click="exportResultsExcel"
                            >
                                {{ $te("globals.buttons.export_excel") ? $t("globals.buttons.export_excel") : "Export Excel" }}
                            </el-button>
                        </div>
                    </div>

                    <div class="samr-table-stage">
                        <div v-if="loadingResults" class="samr-scoped-loading" role="status" aria-live="polite">
                            <div class="loading-card">
                                <i class="el-icon-loading loading-spinner"></i>
                                <div class="loading-title">Running SAMR permutation analysis...</div>
                                <div class="loading-elapsed">Elapsed: {{ formattedElapsed }}</div>
                                <el-button size="mini" type="danger" plain round icon="el-icon-close" @click="cancelSAMJob">Cancel</el-button>
                            </div>
                        </div>
                        <el-row>
                            <el-col :span="24" style="text-align: center;">
                                <!--
                                    c("Row", "Gene ID", "Gene Name", "Score(d)", "Numerator(r)", "Denominator(s+s0)", "Fold Change", "q-value(%)", "status")
                                    c("row", "gene_id", "gene_name", "score", "numerator", "denominator", "fold_change", "q_value", "status")
                                -->
                                <el-table
                                    :data="resultsData.sig_table"
                                    :default-sort="{ prop: 'score', order: 'descending' }"
                                    :size="isMobile ? 'mini' : 'small'"
                                    border
                                    stripe
                                    empty-text="No data available. Adjust parameters and click Calculate."
                                    style="width: 100%;"
                                >
                                    <el-table-column prop="gene_name" label="Name" min-width="175" show-overflow-tooltip sortable></el-table-column>
                                    <el-table-column
                                        prop="score"
                                        label="Score"
                                        min-width="105"
                                        align="right"
                                        sortable
                                        :sort-method="sortByScore"
                                    >
                                        <template slot-scope="scope">
                                            <span :title="formatTooltipValue(scope.row.score)">{{ formatNumeric(scope.row.score) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        prop="fold_change"
                                        label="Fold Change"
                                        min-width="138"
                                        align="right"
                                        sortable
                                        :sort-method="sortByFoldChange"
                                    >
                                        <template slot-scope="scope">
                                            <span :title="formatTooltipValue(scope.row.fold_change)">{{ formatNumeric(scope.row.fold_change) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        prop="q_value"
                                        label="Q-Value"
                                        min-width="112"
                                        align="right"
                                        sortable
                                        :sort-method="sortByQValue"
                                    >
                                        <template slot-scope="scope">
                                            <span :title="formatTooltipValue(scope.row.q_value)">{{ formatNumeric(scope.row.q_value) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column prop="status" label="Status" min-width="96" align="center" sortable>
                                        <template slot-scope="scope">
                                            <el-tag size="mini" :disable-transitions="true" :type="scope.row.status === 'UP' ? 'success' : 'danger'">{{ scope.row.status }}</el-tag>
                                        </template>
                                    </el-table-column>
                                </el-table>
                            </el-col>
                        </el-row>
                    </div>
                    <el-row v-if="resultsData.request">
                        <el-col :span="24" style="margin-top: 12px;">
                            <div class="samr-params-label">Input parameters</div>
                            <pre class="code-output"><code class="highlight_code">{{ resultsData.request }}</code></pre>
                        </el-col>
                    </el-row>
                </el-col>
            </el-row>
        </div>
        <!-- ELSE if Tab is DISABLED -->
        <div v-else>
            <el-alert title="Notification" description="Unfortunately this function is currently disabled." type="warning" style="margin-top: 20px;" show-icon :closable="false">
            </el-alert>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { fetchSamrFormOptions, submitSAMJob } from "@/api/analysis";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce, encodeJsonBase64 } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import { downloadTextBlob } from "@/utils/plotMedia";

var NUMERIC_FIELDS = ["score", "fold_change", "q_value", "row", "numerator", "denominator"];

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function createDefaultSamSettings() {
    return {
        deltaInput: {
            value: 0.01,
        },
        responseType_array: "Two class unpaired",
        testStatistic: "standard",
        centerArrays: "No",
        analysisType: "Standard",
        timeSummaryType: "slope",
        numberOfNeighbors: {
            value: 10,
        },
        nperms: {
            value: 100,
        },
        random_seed: 6187,
    };
}

function clampNumericOption(value, optObj, fallback) {
    var num = typeof value === "number" && isFinite(value) ? value : fallback;
    if (optObj && typeof optObj === "object") {
        if (typeof optObj.min === "number" && isFinite(optObj.min) && num < optObj.min) {
            num = optObj.min;
        }
        if (typeof optObj.max === "number" && isFinite(optObj.max) && num > optObj.max) {
            num = optObj.max;
        }
    }
    return num;
}

function hasOptionValue(optionsList, targetValue) {
    if (!Array.isArray(optionsList) || optionsList.length === 0) {
        return true;
    }
    return optionsList.some(function (opt) {
        return opt && opt.value === targetValue;
    });
}

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "") {
        return null;
    }
    if (typeof val === "number") {
        return isFinite(val) ? val : null;
    }
    var trimmed = String(val).trim();
    if (!trimmed) {
        return null;
    }
    var num = Number(trimmed);
    return isFinite(num) ? num : null;
}

function compareNumericField(a, b, field) {
    var rawA = a ? a[field] : null;
    var rawB = b ? b[field] : null;
    var numA = typeof rawA === "number" && isFinite(rawA) ? rawA : toFiniteNumber(rawA);
    var numB = typeof rawB === "number" && isFinite(rawB) ? rawB : toFiniteNumber(rawB);

    if (numA === null && numB === null) {
        return 0;
    }
    // Always push missing / NaN / Infinity values below valid finite numbers
    if (numA === null) {
        return -1;
    }
    if (numB === null) {
        return 1;
    }
    if (numA === numB) {
        return 0;
    }
    return numA < numB ? -1 : 1;
}

function coerceSigTableRows(rows) {
    if (!Array.isArray(rows)) {
        return [];
    }
    return rows.map(function (row) {
        if (!row || typeof row !== "object") {
            return row;
        }
        var copy = Object.assign({}, row);
        for (var i = 0; i < NUMERIC_FIELDS.length; i++) {
            var field = NUMERIC_FIELDS[i];
            if (Object.prototype.hasOwnProperty.call(copy, field)) {
                var parsed = toFiniteNumber(copy[field]);
                copy[field] = parsed;
            }
        }
        return copy;
    });
}

function escapeCsvCell(val) {
    if (val === null || typeof val === "undefined") {
        return "";
    }
    var str = String(val);
    if (str.indexOf('"') !== -1 || str.indexOf(",") !== -1 || str.indexOf("\n") !== -1 || str.indexOf("\r") !== -1) {
        return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
}

export default {
    name: "samrAnalysisTab",
    mixins: [responsiveMixin],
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
            },
        },
    },
    data() {
        return {
            settingOptions: {
                deltaInput: {
                    value: 0.01,
                    min: 0.01,
                    max: 10,
                    step: 0.01,
                },
                responseType_array: [],
                testStatistic: [],
                centerArrays: [],
                analysisType: [],
                timeSummaryType: [],
                numberOfNeighbors: {
                    value: 10,
                    min: 1,
                    max: 50,
                    step: 1,
                },
                nperms: {
                    value: 100,
                    min: 25,
                    max: 5000,
                    step: 5,
                },
                random_seed: 1337,
            },
            settingsForm: {
                deltaInput: {
                    value: 0.01,
                },
                responseType_array: "Two class unpaired",
                testStatistic: "standard",
                centerArrays: "No",
                analysisType: "Standard",
                timeSummaryType: "slope",
                numberOfNeighbors: {
                    value: 10,
                },
                nperms: {
                    value: 100,
                },
                random_seed: 6187,
            },
            loadingOptions: false,
            loadingResults: false,
            exportingExcel: false,
            elapsedSec: 0,
            resultsData: {
                sig_table: [],
                request: null,
                contrast_info: null,
            },
        };
    },
    computed: {
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID) || 0;
        },
        isTimecourseResponse() {
            var resp = this.settingsForm && this.settingsForm.responseType_array ? String(this.settingsForm.responseType_array).toLowerCase() : "";
            return resp.indexOf("timecourse") !== -1;
        },
        formattedElapsed() {
            var mins = Math.floor(this.elapsedSec / 60);
            var secs = this.elapsedSec % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        topSamrFeatureNames() {
            var rows = this.resultsData && Array.isArray(this.resultsData.sig_table) ? this.resultsData.sig_table : [];
            if (rows.length === 0) {
                return [];
            }
            var candidateKeys = ["gene_name", "Gene Name", "feature_name", "original", "feature", "name", "gene_id", "Gene ID"];
            var ranked = rows.map(function (row, idx) {
                var qRaw = row && typeof row === "object" ? parseFloat(row.q_value) : NaN;
                var sRaw = row && typeof row === "object" ? parseFloat(row.score) : NaN;
                return {
                    row: row,
                    idx: idx,
                    qVal: isFinite(qRaw) ? qRaw : Infinity,
                    absScore: isFinite(sRaw) ? Math.abs(sRaw) : -Infinity,
                };
            });
            ranked.sort(function (a, b) {
                if (a.qVal !== b.qVal) {
                    return a.qVal - b.qVal;
                }
                if (b.absScore !== a.absScore) {
                    return b.absScore - a.absScore;
                }
                return a.idx - b.idx;
            });
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < ranked.length; i++) {
                var r = ranked[i].row;
                if (!r || typeof r !== "object") {
                    continue;
                }
                var label = "";
                for (var k = 0; k < candidateKeys.length; k++) {
                    var val = r[candidateKeys[k]];
                    if (val !== null && typeof val !== "undefined") {
                        var str = String(val).trim();
                        if (str && str.toUpperCase() !== "NA" && str.toLowerCase() !== "null") {
                            label = str;
                            break;
                        }
                    }
                }
                if (!label) {
                    continue;
                }
                var lk = label.toLowerCase();
                if (!seen[lk]) {
                    seen[lk] = true;
                    out.push(label);
                    if (out.length >= 4) {
                        break;
                    }
                }
            }
            return out;
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedOutcomeOptions() {
            return this.$store.getters.pandoraExplorationSelectedOutcomeOptions || [];
        },
    },
    created() {
        this._optionsCancelSource = null;
        this._jobCancelSource = null;
        this._jobSeq = 0;
        this._elapsedTimer = null;
        this._isHydratingSam = false;
        this._isAutoSyncingResponse = false;
        this._hasCustomResponseType = false;
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._debouncedPersist = debounce(() => {
            this.persistSamState();
        }, 150);
        this.hydrateSamState();
    },
    mounted() {
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this.syncDefaultResponseByClassCount();
        if (this.isTabDisabled === false) {
            this.handleFetchFormOptions();
        }
    },
    beforeDestroy() {
        if (this._debouncedPersist && typeof this._debouncedPersist.clear === "function") {
            this._debouncedPersist.clear();
        }
        this.stopElapsedTimer();
        this._jobSeq += 1;
        if (this._optionsCancelSource) {
            this._optionsCancelSource.cancel("Component destroyed");
            this._optionsCancelSource = null;
        }
        if (this._jobCancelSource) {
            this._jobCancelSource.cancel("Component destroyed");
            this._jobCancelSource = null;
        }
    },
    methods: {
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":sam";
        },
        hydrateSamState() {
            this._isHydratingSam = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var clean = saved && typeof saved === "object" && !Array.isArray(saved) ? sanitizeScalarObject(saved) : {};
            var nextForm = createDefaultSamSettings();

            if (typeof clean.deltaInputValue === "number" && isFinite(clean.deltaInputValue)) {
                nextForm.deltaInput.value = clampNumericOption(clean.deltaInputValue, this.settingOptions.deltaInput, 0.01);
            }
            if (typeof clean.numberOfNeighborsValue === "number" && isFinite(clean.numberOfNeighborsValue)) {
                nextForm.numberOfNeighbors.value = clampNumericOption(clean.numberOfNeighborsValue, this.settingOptions.numberOfNeighbors, 10);
            }
            if (typeof clean.npermsValue === "number" && isFinite(clean.npermsValue)) {
                nextForm.nperms.value = clampNumericOption(clean.npermsValue, this.settingOptions.nperms, 100);
            }
            if (typeof clean.random_seed === "number" && isFinite(clean.random_seed) && clean.random_seed >= 1 && clean.random_seed <= 10000) {
                nextForm.random_seed = Math.round(clean.random_seed);
            }
            if (typeof clean.responseType_array === "string" && clean.responseType_array.length > 0) {
                nextForm.responseType_array = clean.responseType_array;
            }
            if (typeof clean.testStatistic === "string" && clean.testStatistic.length > 0) {
                nextForm.testStatistic = clean.testStatistic;
            }
            if (typeof clean.centerArrays === "string" && clean.centerArrays.length > 0) {
                nextForm.centerArrays = clean.centerArrays;
            }
            if (typeof clean.analysisType === "string" && clean.analysisType.length > 0) {
                nextForm.analysisType = clean.analysisType;
            }
            if (typeof clean.timeSummaryType === "string" && clean.timeSummaryType.length > 0) {
                nextForm.timeSummaryType = clean.timeSummaryType;
            }

            this._hasCustomResponseType = Boolean(clean.hasCustomResponseType === true);
            this.settingsForm = nextForm;
            this.$nextTick(() => {
                this._isHydratingSam = false;
            });
        },
        persistSamState() {
            if (this._isHydratingSam) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var payload = sanitizeScalarObject({
                deltaInputValue: this.settingsForm.deltaInput ? Number(this.settingsForm.deltaInput.value) : 0.01,
                responseType_array: this.settingsForm.responseType_array || "Two class unpaired",
                testStatistic: this.settingsForm.testStatistic || "standard",
                centerArrays: this.settingsForm.centerArrays || "No",
                analysisType: this.settingsForm.analysisType || "Standard",
                timeSummaryType: this.settingsForm.timeSummaryType || "slope",
                numberOfNeighborsValue: this.settingsForm.numberOfNeighbors ? Number(this.settingsForm.numberOfNeighbors.value) : 10,
                npermsValue: this.settingsForm.nperms ? Number(this.settingsForm.nperms.value) : 100,
                random_seed: Number(this.settingsForm.random_seed),
                hasCustomResponseType: Boolean(this._hasCustomResponseType),
            });
            writeSessionState(scope, payload);
        },
        startElapsedTimer() {
            this.stopElapsedTimer();
            this.elapsedSec = 0;
            var self = this;
            this._elapsedTimer = setInterval(function () {
                if (!document.hidden) {
                    self.elapsedSec += 1;
                }
            }, 1000);
        },
        stopElapsedTimer() {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        sortByScore(a, b) {
            return compareNumericField(a, b, "score");
        },
        sortByFoldChange(a, b) {
            return compareNumericField(a, b, "fold_change");
        },
        sortByQValue(a, b) {
            return compareNumericField(a, b, "q_value");
        },
        formatTooltipValue(val) {
            return val === null || typeof val === "undefined" ? "N/A" : String(val);
        },
        formatNumeric(val) {
            if (val === null || typeof val === "undefined" || val === "") {
                return "N/A";
            }
            const num = typeof val === "number" ? val : toFiniteNumber(val);
            if (num === null) {
                return String(val);
            }
            return Number.isInteger(num) ? String(num) : num.toFixed(4);
        },
        cancelSAMJob(silent) {
            this._jobSeq += 1;
            if (this._jobCancelSource) {
                this._jobCancelSource.cancel("SAMR job cancelled");
                this._jobCancelSource = null;
            }
            this.loadingResults = false;
            this.stopElapsedTimer();
            if (silent !== true) {
                this.$message({
                    type: "info",
                    message: "SAMR request cancelled. Note: the single-threaded R backend may still finish the active job in the background.",
                    duration: 5000,
                });
            }
        },
        recalculateSAM() {
            this.handleSubmitSAMJob();
        },
        handleSubmitSAMJob() {
            if (this._jobCancelSource) {
                this._jobCancelSource.cancel("Superseded SAMR job");
            }
            var source = axios.CancelToken.source();
            this._jobCancelSource = source;
            var seq = this._jobSeq + 1;
            this._jobSeq = seq;

            var payloadSettings = Object.assign({}, this.settingsForm, {
                analysisType: this.settingsForm.analysisType || "Standard",
                timeSummaryType: this.settingsForm.timeSummaryType || "slope",
                deltaInput: {
                    value: typeof this.settingsForm.deltaInput.value === "number" && this.settingsForm.deltaInput.value >= this.settingOptions.deltaInput.min
                        ? this.settingsForm.deltaInput.value
                        : 0.01,
                },
            });

            this.loadingResults = true;
            this.startElapsedTimer();

            submitSAMJob(
                {
                    resampleID: this.selectedFeatureSetId,
                    settings: encodeJsonBase64(payloadSettings),
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (seq !== this._jobSeq) {
                        return;
                    }
                    this._jobCancelSource = null;
                    this.stopElapsedTimer();
                    if (response && response.data && response.data.status === "success" && response.data.message) {
                        if (
                            response.data.message.request &&
                            response.data.message.request.responseType_array &&
                            response.data.message.request.responseType_array !== this.settingsForm.responseType_array
                        ) {
                            this.settingsForm.responseType_array = response.data.message.request.responseType_array;
                        }
                        this.resultsData = {
                            sig_table: coerceSigTableRows(response.data.message.sig_table),
                            request: response.data.message.request ? JSON.stringify(response.data.message.request, null, 2) : null,
                            contrast_info: response.data.message.contrast_info || null,
                        };
                    } else {
                        const errMsg =
                            response && response.data && typeof response.data.message === "string"
                                ? response.data.message
                                : this.$t("globals.errors.request_general");
                        this.$message({ message: errMsg, type: "warning" });
                        console.log(response ? response.data : null);
                    }
                    this.loadingResults = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== this._jobSeq) {
                        return;
                    }
                    this._jobCancelSource = null;
                    this.stopElapsedTimer();
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.log(error);
                    this.loadingResults = false;
                });
        },
        syncDefaultResponseByClassCount() {
            if (this._hasCustomResponseType) {
                return;
            }
            var nonZeroClasses = (Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : []).filter(function (opt) {
                return opt && Number(opt.id) > 0;
            });
            this._isAutoSyncingResponse = true;
            if (nonZeroClasses.length >= 3 && this.settingsForm.responseType_array === "Two class unpaired") {
                this.settingsForm.responseType_array = "Multiclass";
            } else if (nonZeroClasses.length === 2 && this.settingsForm.responseType_array === "Multiclass") {
                this.settingsForm.responseType_array = "Two class unpaired";
            }
            this.$nextTick(() => {
                this._isAutoSyncingResponse = false;
            });
        },
        handleFetchFormOptions() {
            if (this._optionsCancelSource) {
                this._optionsCancelSource.cancel("Superseded SAMR options fetch");
            }
            var source = axios.CancelToken.source();
            this._optionsCancelSource = source;
            this.loadingOptions = true;

            fetchSamrFormOptions({ cancelToken: source.token })
                .then((response) => {
                    this._optionsCancelSource = null;
                    if (response && response.data && response.data.status === "success" && response.data.message) {
                        this.settingOptions = response.data.message;
                        this._isHydratingSam = true;
                        if (
                            Array.isArray(this.settingOptions.responseType_array) &&
                            this.settingOptions.responseType_array.length > 0 &&
                            (!this.settingsForm.responseType_array || !hasOptionValue(this.settingOptions.responseType_array, this.settingsForm.responseType_array))
                        ) {
                            this.settingsForm.responseType_array = this.settingOptions.responseType_array[0].value;
                        }
                        if (
                            Array.isArray(this.settingOptions.testStatistic) &&
                            this.settingOptions.testStatistic.length > 0 &&
                            (!this.settingsForm.testStatistic || !hasOptionValue(this.settingOptions.testStatistic, this.settingsForm.testStatistic))
                        ) {
                            this.settingsForm.testStatistic = this.settingOptions.testStatistic[0].value;
                        }
                        if (
                            Array.isArray(this.settingOptions.centerArrays) &&
                            this.settingOptions.centerArrays.length > 0 &&
                            (!this.settingsForm.centerArrays || !hasOptionValue(this.settingOptions.centerArrays, this.settingsForm.centerArrays))
                        ) {
                            this.settingsForm.centerArrays = this.settingOptions.centerArrays[0].value;
                        }
                        if (
                            Array.isArray(this.settingOptions.analysisType) &&
                            this.settingOptions.analysisType.length > 0 &&
                            (!this.settingsForm.analysisType || !hasOptionValue(this.settingOptions.analysisType, this.settingsForm.analysisType))
                        ) {
                            this.settingsForm.analysisType = this.settingOptions.analysisType[0].value;
                        }
                        if (
                            Array.isArray(this.settingOptions.timeSummaryType) &&
                            this.settingOptions.timeSummaryType.length > 0 &&
                            (!this.settingsForm.timeSummaryType || !hasOptionValue(this.settingOptions.timeSummaryType, this.settingsForm.timeSummaryType))
                        ) {
                            this.settingsForm.timeSummaryType = this.settingOptions.timeSummaryType[0].value;
                        }
                        if (typeof this.settingOptions.deltaInput === "object" && this.settingOptions.deltaInput !== null) {
                            var fallbackDelta =
                                typeof this.settingOptions.deltaInput.value === "number"
                                    ? this.settingOptions.deltaInput.value
                                    : typeof this.settingOptions.deltaInput.min === "number"
                                    ? this.settingOptions.deltaInput.min
                                    : 0.01;
                            this.settingsForm.deltaInput.value = clampNumericOption(
                                this.settingsForm.deltaInput.value,
                                this.settingOptions.deltaInput,
                                fallbackDelta
                            );
                        }
                        if (typeof this.settingOptions.numberOfNeighbors === "object" && this.settingOptions.numberOfNeighbors !== null) {
                            var fallbackKnn =
                                typeof this.settingOptions.numberOfNeighbors.value === "number" ? this.settingOptions.numberOfNeighbors.value : 10;
                            this.settingsForm.numberOfNeighbors.value = clampNumericOption(
                                this.settingsForm.numberOfNeighbors.value,
                                this.settingOptions.numberOfNeighbors,
                                fallbackKnn
                            );
                        }
                        if (typeof this.settingOptions.nperms === "object" && this.settingOptions.nperms !== null) {
                            var fallbackPerms = typeof this.settingOptions.nperms.value === "number" ? this.settingOptions.nperms.value : 100;
                            this.settingsForm.nperms.value = clampNumericOption(
                                this.settingsForm.nperms.value,
                                this.settingOptions.nperms,
                                fallbackPerms
                            );
                        }
                        this.$nextTick(() => {
                            this._isHydratingSam = false;
                        });
                    } else {
                        console.log(response ? response.data : null);
                    }
                    this.loadingOptions = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    this._optionsCancelSource = null;
                    console.log(error);
                    this.loadingOptions = false;
                });
        },
        getExportColumns() {
            var rows = this.resultsData.sig_table || [];
            var standardCols = ["row", "gene_id", "gene_name", "score", "numerator", "denominator", "fold_change", "q_value", "status"];
            if (rows.length === 0) {
                return standardCols;
            }
            var first = rows[0] || {};
            var present = standardCols.filter(function (c) {
                return Object.prototype.hasOwnProperty.call(first, c);
            });
            return present.length > 0 ? present : Object.keys(first);
        },
        exportResultsCsv() {
            var rows = this.resultsData.sig_table || [];
            if (rows.length === 0) {
                return;
            }
            var cols = this.getExportColumns();
            var lines = [cols.map(escapeCsvCell).join(",")];
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i] || {};
                lines.push(
                    cols
                        .map(function (c) {
                            return escapeCsvCell(r[c]);
                        })
                        .join(",")
                );
            }
            var filename = "samr_resample_" + this.selectedFeatureSetId + ".csv";
            downloadTextBlob(lines.join("\r\n"), filename, "text/csv;charset=utf-8");
        },
        explainTopSamrInPdp() {
            var feats = this.topSamrFeatureNames;
            if (!Array.isArray(feats) || feats.length === 0) {
                this.$message({
                    type: "info",
                    message: "No explainable feature names were found in the SAMR results table.",
                });
                return;
            }
            this.$emit("explain-features", {
                features: feats.slice(0, 4),
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "SAMR",
            });
        },
        exportResultsExcel() {
            var rows = this.resultsData.sig_table || [];
            if (rows.length === 0) {
                return;
            }
            var cols = this.getExportColumns();
            var matrix = rows.map(function (r) {
                return cols.map(function (c) {
                    return r && r[c] !== null && typeof r[c] !== "undefined" ? r[c] : "";
                });
            });
            this.exportingExcel = true;
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    excel.export_json_to_excel(cols, matrix, "samr_resample_" + this.selectedFeatureSetId);
                    this.exportingExcel = false;
                })
                .catch((error) => {
                    console.error("Failed to export SAMR Excel:", error);
                    this.$message.error("Unable to export Excel file.");
                    this.exportingExcel = false;
                });
        },
    },
    watch: {
        "settingsForm.responseType_array": function () {
            if (!this._isHydratingSam && !this._isAutoSyncingResponse) {
                this._hasCustomResponseType = true;
            }
        },
        settingsForm: {
            deep: true,
            handler() {
                if (!this._isHydratingSam && this._debouncedPersist) {
                    this._debouncedPersist();
                }
            },
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            if (this.loadingResults) {
                this.cancelSAMJob(true);
            }
            this.resultsData = {
                sig_table: [],
                request: null,
                contrast_info: null,
            };
            this.hydrateSamState();
            this.syncDefaultResponseByClassCount();
        },
        selectedOutcomeOptions() {
            this.syncDefaultResponseByClassCount();
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.syncDefaultResponseByClassCount();
                if (this.settingOptions.responseType_array.length === 0) {
                    this.handleFetchFormOptions();
                }
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.samr_form {
    .el-form-item {
        margin-bottom: 8px;
        label {
            color: #333333;
            font-weight: 500;
        }
    }
}

.samr-action-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.samr-results-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;

    .results-count-label {
        font-size: 13px;
        font-weight: 600;
        color: #2c2e3e;
    }

    .results-export-btns {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 6px;

        .el-button {
            margin-left: 0;
        }
    }
}

.samr-table-stage {
    position: relative;
    min-height: 160px;
}

.samr-scoped-loading {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 15;
    background: rgba(255, 255, 255, 0.86);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    border-radius: 6px;

    .loading-card {
        background: #ffffff;
        border: 1px solid #e2e5ef;
        border-radius: 8px;
        padding: 16px 22px;
        text-align: center;
        box-shadow: 0 6px 20px rgba(24, 28, 50, 0.08);
        max-width: 300px;
        width: 100%;
    }

    .loading-spinner {
        font-size: 24px;
        color: #181a24;
        margin-bottom: 8px;
        display: block;
    }

    .loading-title {
        font-size: 13px;
        font-weight: 600;
        color: #2c2e3e;
        margin-bottom: 4px;
    }

    .loading-elapsed {
        font-size: 12px;
        color: #6b7280;
        font-variant-numeric: tabular-nums;
        margin-bottom: 10px;
    }
}

.samr-params-label {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 6px;
}

.code-output {
    max-width: 100%;
    max-height: 280px;
    margin: 0;
    padding: 10px 12px;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    font-size: 12px;
    line-height: 1.45;
    background-color: #f6f8fa;
    border: 1px solid #e2e5ef;
    border-radius: 6px;
    color: #24292e;
    box-sizing: border-box;
    text-align: left;
    white-space: pre;
}
</style>
