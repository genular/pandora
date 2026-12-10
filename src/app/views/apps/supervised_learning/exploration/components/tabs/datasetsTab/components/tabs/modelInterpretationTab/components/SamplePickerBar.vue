<template>
    <div class="sample-picker-card">
        <div class="sample-filter-row">
            <span class="picker-label-help">
                <span class="picker-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.cohort_filter_label") }}</span>
                <help-tooltip
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.cohort_filter_help_title')"
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.cohort_filter_help')"
                    :max-width="320"
                    placement="top"
                ></help-tooltip>
            </span>
            <div
                class="filter-pills-group"
                role="group"
                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_group_aria')"
            >
                <button
                    v-for="flt in filterOptions"
                    :key="flt.key"
                    type="button"
                    class="sample-filter-pill"
                    :class="{ 'is-active': activeFilter === flt.key }"
                    @click="setFilter(flt.key)"
                >
                    <span>{{ flt.label }}</span>
                    <span class="pill-count">{{ flt.count }}</span>
                </button>
            </div>

            <div class="local-engine-toggle">
                <help-tooltip
                    v-if="samples.length >= 2 && !compareSampleId"
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.compare_sample_tooltip')"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        type="primary"
                        plain
                        round
                        icon="el-icon-copy-document"
                        @click="enableAutoContrastSample"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.compare_sample") }}
                    </el-button>
                </help-tooltip>
                <help-tooltip
                    v-else-if="compareSampleId"
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.clear_contrast_tooltip')"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        type="warning"
                        plain
                        round
                        icon="el-icon-close"
                        @click="$emit('select-compare-sample', '')"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.clear_contrast") }}
                    </el-button>
                </help-tooltip>

                <span class="picker-label-help">
                    <span class="picker-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.attribution_label") }}</span>
                    <help-tooltip
                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.attribution_help_title')"
                        :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.attribution_help')"
                        :max-width="340"
                        placement="top"
                    ></help-tooltip>
                </span>
                <el-radio-group :value="localView" size="mini" @input="$emit('update:localView', $event)">
                    <el-radio-button :label="'shapley'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.attribution_shapley") }}</el-radio-button>
                    <el-radio-button :label="'lime'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.attribution_lime") }}</el-radio-button>
                </el-radio-group>
            </div>
        </div>

        <!-- Sample A Primary Picker Row -->
        <div class="sample-selector-row">
            <div class="sample-stepper-wrap">
                <span v-if="compareSampleId" class="sample-slot-tag is-a">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.sample_a") }}</span>
                <help-tooltip
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.prev_sample')"
                    :wrap-focusable="true"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        plain
                        circle
                        icon="el-icon-arrow-left"
                        :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.prev_sample')"
                        :disabled="filteredSamples.length <= 1"
                        @click="stepSample(-1)"
                    ></el-button>
                </help-tooltip>

                <el-select
                    :value="activeSampleId"
                    filterable
                    size="small"
                    class="sample-select-input"
                    :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.search_sample_a')"
                    @change="handleSelectSample"
                >
                    <el-option
                        v-for="s in filteredSamples"
                        :key="s.sampleId"
                        :label="formatSampleOptionLabel(s)"
                        :value="s.sampleId"
                    >
                        <div class="sample-option-row">
                            <span class="opt-id">{{ s.sampleId }}</span>
                            <span class="opt-meta">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_true_label") }}
                                <strong>{{ s.trueOutcome }}</strong> ·
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_pred_label") }}
                                <strong>{{ formatPredForModel(s) }}</strong>
                            </span>
                            <span v-if="isSampleError(s)" class="opt-err-badge">{{ $t("globals.common.error") }}</span>
                        </div>
                    </el-option>
                </el-select>

                <help-tooltip
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.next_sample')"
                    :wrap-focusable="true"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        plain
                        circle
                        icon="el-icon-arrow-right"
                        :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.next_sample')"
                        :disabled="filteredSamples.length <= 1"
                        @click="stepSample(1)"
                    ></el-button>
                </help-tooltip>
            </div>

            <div v-if="currentSampleObj" class="sample-status-badges">
                <span class="status-pill is-truth">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.observed_label") }} <strong>{{ currentSampleObj.trueOutcome }}</strong>
                </span>
                <span class="status-pill is-pred">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.model_pred_label", { model: activeModel }) }} <strong>{{ formatPredForModel(currentSampleObj) }}</strong>
                    <span v-if="getPredLabelForModel(currentSampleObj)">({{ getPredLabelForModel(currentSampleObj) }})</span>
                </span>
                <span
                    class="status-pill"
                    :class="isSampleError(currentSampleObj) ? 'is-mismatch' : 'is-match'"
                >
                    <i :class="isSampleError(currentSampleObj) ? 'el-icon-warning' : 'el-icon-circle-check'" aria-hidden="true"></i>
                    {{ formatSampleStatus(currentSampleObj) }}
                </span>
            </div>
        </div>

        <!-- Sample B Contrastive Picker Row (only visible when Compare 2 Samples is active) -->
        <div v-if="compareSampleId" class="sample-selector-row is-compare-row">
            <div class="sample-stepper-wrap">
                <span class="sample-slot-tag is-b">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.sample_b") }}</span>
                <el-select
                    :value="compareSampleId"
                    filterable
                    size="small"
                    class="sample-select-input"
                    :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.search_sample_b')"
                    @change="$emit('select-compare-sample', $event)"
                >
                    <el-option
                        v-for="s in samples"
                        :key="'cmp-' + s.sampleId"
                        :label="formatSampleOptionLabel(s)"
                        :value="s.sampleId"
                        :disabled="s.sampleId === activeSampleId"
                    >
                        <div class="sample-option-row">
                            <span class="opt-id">{{ s.sampleId }}</span>
                            <span class="opt-meta">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_true_label") }}
                                <strong>{{ s.trueOutcome }}</strong> ·
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_pred_label") }}
                                <strong>{{ formatPredForModel(s) }}</strong>
                            </span>
                            <span v-if="isSampleError(s)" class="opt-err-badge">{{ $t("globals.common.error") }}</span>
                        </div>
                    </el-option>
                </el-select>

                <help-tooltip
                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.swap_ab_tooltip')"
                    placement="top"
                >
                    <el-button
                        size="mini"
                        plain
                        round
                        icon="el-icon-sort"
                        @click="swapSamples"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.swap_ab") }}
                    </el-button>
                </help-tooltip>
            </div>

            <div v-if="compareSampleObj" class="sample-status-badges">
                <span class="status-pill is-truth">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.observed_label") }} <strong>{{ compareSampleObj.trueOutcome }}</strong>
                </span>
                <span class="status-pill is-pred">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.model_pred_label", { model: activeModel }) }} <strong>{{ formatPredForModel(compareSampleObj) }}</strong>
                    <span v-if="getPredLabelForModel(compareSampleObj)">({{ getPredLabelForModel(compareSampleObj) }})</span>
                </span>
                <span
                    class="status-pill"
                    :class="isSampleError(compareSampleObj) ? 'is-mismatch' : 'is-match'"
                >
                    <i :class="isSampleError(compareSampleObj) ? 'el-icon-warning' : 'el-icon-circle-check'" aria-hidden="true"></i>
                    {{ formatSampleStatus(compareSampleObj) }}
                </span>
            </div>
        </div>
    </div>
</template>

<script>
export default {
    name: "SamplePickerBar",
    props: {
        samples: {
            type: Array,
            default: function () {
                return [];
            },
        },
        activeModel: {
            type: String,
            default: "",
        },
        outcomeMode: {
            type: String,
            default: "classification",
        },
        activeSampleId: {
            type: String,
            default: "",
        },
        compareSampleId: {
            type: String,
            default: "",
        },
        localView: {
            type: String,
            default: "shapley",
        },
    },
    data: function () {
        return {
            activeFilter: "all",
        };
    },
    computed: {
        scoredSamples: function () {
            var self = this;
            return (this.samples || []).map(function (s) {
                var p = self.getPredNumForModel(s);
                return {
                    raw: s,
                    pred: p,
                    isError: self.isSampleError(s),
                    borderDist: self.getBorderDist(s, p),
                };
            });
        },
        highestList: function () {
            var copy = this.scoredSamples.slice().sort(function (a, b) {
                return b.pred - a.pred;
            });
            return copy.slice(0, Math.min(5, copy.length)).map(function (x) {
                return x.raw;
            });
        },
        lowestList: function () {
            var copy = this.scoredSamples.slice().sort(function (a, b) {
                return a.pred - b.pred;
            });
            return copy.slice(0, Math.min(5, copy.length)).map(function (x) {
                return x.raw;
            });
        },
        borderlineList: function () {
            var copy = this.scoredSamples.slice().sort(function (a, b) {
                return a.borderDist - b.borderDist;
            });
            return copy.slice(0, Math.min(5, copy.length)).map(function (x) {
                return x.raw;
            });
        },
        errorsList: function () {
            return this.scoredSamples
                .filter(function (x) {
                    return x.isError;
                })
                .map(function (x) {
                    return x.raw;
                });
        },
        filterOptions: function () {
            return [
                {
                    key: "all",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_all"),
                    count: this.samples.length,
                },
                {
                    key: "highest",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_highest"),
                    count: this.highestList.length,
                },
                {
                    key: "lowest",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_lowest"),
                    count: this.lowestList.length,
                },
                {
                    key: "borderline",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_borderline"),
                    count: this.borderlineList.length,
                },
                {
                    key: "errors",
                    label:
                        this.outcomeMode === "classification"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_misclassified")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.filter_high_error"),
                    count: this.errorsList.length,
                },
            ];
        },
        filteredSamples: function () {
            if (this.activeFilter === "highest") {
                return this.highestList;
            }
            if (this.activeFilter === "lowest") {
                return this.lowestList;
            }
            if (this.activeFilter === "borderline") {
                return this.borderlineList;
            }
            if (this.activeFilter === "errors" && this.errorsList.length > 0) {
                return this.errorsList;
            }
            return this.samples;
        },
        currentSampleObj: function () {
            for (var i = 0; i < this.samples.length; i++) {
                if (this.samples[i] && this.samples[i].sampleId === this.activeSampleId) {
                    return this.samples[i];
                }
            }
            return this.filteredSamples[0] || null;
        },
        compareSampleObj: function () {
            if (!this.compareSampleId) {
                return null;
            }
            for (var i = 0; i < this.samples.length; i++) {
                if (this.samples[i] && this.samples[i].sampleId === this.compareSampleId) {
                    return this.samples[i];
                }
            }
            return null;
        },
    },
    methods: {
        getPredNumForModel: function (s) {
            if (!s) {
                return 0;
            }
            var byM = s.predictionsByModel;
            if (byM && this.activeModel && byM[this.activeModel] !== undefined && byM[this.activeModel] !== null) {
                return Number(byM[this.activeModel]) || 0;
            }
            return Number(s.primaryPrediction) || 0;
        },
        getPredLabelForModel: function (s) {
            if (!s) {
                return "";
            }
            var byM = s.predictedLabelByModel;
            if (byM && this.activeModel && byM[this.activeModel]) {
                return String(byM[this.activeModel]);
            }
            return s.primaryPredictedLabel ? String(s.primaryPredictedLabel) : "";
        },
        isSampleError: function (s) {
            if (!s) {
                return false;
            }
            var byM = s.isErrorByModel;
            if (byM && this.activeModel && byM[this.activeModel] !== undefined) {
                return Boolean(byM[this.activeModel]);
            }
            return Boolean(s.primaryIsError);
        },
        getBorderDist: function (s, predVal) {
            if (this.outcomeMode === "classification") {
                return Math.abs(predVal - 0.5);
            }
            return typeof s.borderlineDistance === "number" ? s.borderlineDistance : Math.abs(predVal);
        },
        formatPredForModel: function (s) {
            var p = this.getPredNumForModel(s);
            return isFinite(p) ? p.toFixed(3) : "-";
        },
        formatSampleStatus: function (s) {
            if (this.isSampleError(s)) {
                return this.outcomeMode === "classification"
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.status_misclassified")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.status_high_residual");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.status_concordant");
        },
        formatSampleOptionLabel: function (s) {
            var params = {
                sampleId: s.sampleId,
                truth: s.trueOutcome,
                pred: this.formatPredForModel(s),
            };
            return this.isSampleError(s)
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_label_mismatch", params)
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.sample_picker.option_label", params);
        },
        setFilter: function (key) {
            this.activeFilter = key;
            var list = this.filteredSamples;
            if (list.length > 0) {
                var exists = list.some(
                    function (item) {
                        return item.sampleId === this.activeSampleId;
                    }.bind(this)
                );
                if (!exists) {
                    this.handleSelectSample(list[0].sampleId);
                }
            }
        },
        handleSelectSample: function (sampleId) {
            if (sampleId) {
                if (sampleId === this.compareSampleId) {
                    this.$emit("select-compare-sample", this.activeSampleId);
                }
                this.$emit("select-sample", sampleId);
            }
        },
        enableAutoContrastSample: function () {
            if (this.samples.length < 2) {
                return;
            }
            var cur = this.currentSampleObj;
            var curPred = this.getPredNumForModel(cur);
            var bestId = "";
            var bestGap = -1;
            for (var i = 0; i < this.samples.length; i++) {
                var cand = this.samples[i];
                if (!cand || cand.sampleId === this.activeSampleId) {
                    continue;
                }
                var gap = Math.abs(this.getPredNumForModel(cand) - curPred);
                if (gap > bestGap) {
                    bestGap = gap;
                    bestId = cand.sampleId;
                }
            }
            if (bestId) {
                this.$emit("select-compare-sample", bestId);
            }
        },
        swapSamples: function () {
            if (!this.compareSampleId || !this.activeSampleId) {
                return;
            }
            var a = this.activeSampleId;
            var b = this.compareSampleId;
            this.$emit("swap-samples", [b, a]);
        },
        stepSample: function (delta) {
            var list = this.filteredSamples;
            if (list.length <= 1) {
                return;
            }
            var idx = -1;
            for (var i = 0; i < list.length; i++) {
                if (list[i].sampleId === this.activeSampleId) {
                    idx = i;
                    break;
                }
            }
            var nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
            this.handleSelectSample(list[nextIdx].sampleId);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sample-picker-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 12px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.sample-filter-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 9px;
}

.picker-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
}

.picker-label-help {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
}

.filter-pills-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
}

.sample-filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
        border-color: #93c5fd;
    }

    &.is-active {
        background: #2563eb;
        border-color: #2563eb;
        color: #ffffff;

        .pill-count {
            background: rgba(255, 255, 255, 0.22);
            color: #ffffff;
        }
    }
}

.pill-count {
    font-size: 10.5px;
    padding: 0 5px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #64748b;
}

.local-engine-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.sample-selector-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;

    &.is-compare-row {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px dashed #cbd5e1;
    }
}

.sample-slot-tag {
    font-size: 11px;
    font-weight: 800;
    padding: 2px 7px;
    border-radius: 5px;
    text-transform: uppercase;
    white-space: nowrap;

    &.is-a {
        background: #dbeafe;
        color: #1e40af;
    }
    &.is-b {
        background: #ede9fe;
        color: #5b21b6;
    }
}

.sample-stepper-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1 1 280px;
    min-width: 0;
}

.sample-select-input {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 440px;
}

.sample-option-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12.5px;

    .opt-id {
        font-weight: 700;
        color: #0f172a;
    }
    .opt-meta {
        color: #475569;
        font-size: 12px;
    }
    .opt-err-badge {
        font-size: 10.5px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 4px;
        background: #fee2e2;
        color: #b91c1c;
    }
}

.sample-status-badges {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}

.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 12px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #334155;

    &.is-match {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #065f46;
        font-weight: 600;
    }

    &.is-mismatch {
        background: #fef2f2;
        border-color: #fecaca;
        color: #991b1b;
        font-weight: 600;
    }
}
</style>
