<template>
    <div class="interp-toolbar-card">
        <!-- Row 1: Ranked Model Pill Bar + Target Class + Stage View & Global Actions -->
        <div class="interp-top-row">
            <div class="interp-models-bar">
                <span class="bar-eyebrow">Model:</span>
                <div class="model-pills-wrap" role="tablist" aria-label="Trained models ranked by holdout performance">
                    <button
                        v-for="(m, idx) in rankedModels"
                        :key="m.method"
                        type="button"
                        class="model-pill-btn"
                        :class="{
                            'is-active': !compareModels && activeModel === m.method,
                            'is-flat': m.isDegenerateFlat,
                            'is-top': idx === 0 && !m.isDegenerateFlat
                        }"
                        :title="formatModelTooltip(m, idx)"
                        @click="handleSelectModel(m.method)"
                    >
                        <i v-if="idx === 0 && !m.isDegenerateFlat" class="el-icon-trophy model-pill-icon is-trophy" aria-hidden="true"></i>
                        <i v-else-if="m.isDegenerateFlat" class="el-icon-warning-outline model-pill-icon is-warn" aria-hidden="true"></i>
                        <span class="model-pill-name">{{ m.method }}</span>
                        <span v-if="m.primaryMetricValue !== null && m.primaryMetricValue !== undefined" class="model-pill-metric">
                            {{ m.primaryMetricName }} {{ formatMetric(m.primaryMetricValue) }}
                        </span>
                        <span v-if="m.isDegenerateFlat" class="model-pill-flat-tag">Flat</span>
                    </button>

                    <button
                        v-if="canCompareModels"
                        type="button"
                        class="model-pill-btn is-compare-pill"
                        :class="{ 'is-active': compareModels }"
                        title="Overlay and compare response profiles across all selected models"
                        @click="$emit('update:compareModels', !compareModels)"
                    >
                        <i class="el-icon-data-line model-pill-icon" aria-hidden="true"></i>
                        <span>Compare All ({{ rankedModels.length }})</span>
                    </button>
                </div>
            </div>

            <div class="interp-global-actions">
                <div v-if="outcomeMode === 'classification' && targetClasses.length > 1" class="target-class-picker">
                    <span class="bar-eyebrow">Target:</span>
                    <el-select
                        :value="targetClass"
                        size="mini"
                        class="target-class-select"
                        placeholder="Target class"
                        @change="$emit('change-target-class', $event)"
                    >
                        <el-option
                            v-for="cls in targetClasses"
                            :key="cls.remapped"
                            :label="cls.original"
                            :value="cls.remapped"
                        ></el-option>
                    </el-select>
                </div>

                <el-radio-group
                    :value="stageView"
                    size="mini"
                    class="stage-view-switcher"
                    @input="$emit('update:stageView', $event)"
                >
                    <el-radio-button label="interactive">Interactive</el-radio-button>
                    <el-radio-button label="publication">Publication</el-radio-button>
                    <el-radio-button label="split">Split</el-radio-button>
                </el-radio-group>

                <el-button
                    v-if="hasCsvArtifact"
                    size="mini"
                    plain
                    round
                    icon="el-icon-download"
                    title="Download quantitative interpretation summary table (CSV)"
                    @click="$emit('download-csv')"
                >
                    CSV
                </el-button>

                <el-button
                    size="mini"
                    type="primary"
                    plain
                    round
                    icon="el-icon-refresh"
                    :loading="loading"
                    title="Recompute interpretation profiles on R server"
                    @click="$emit('refresh')"
                >
                    Refresh
                </el-button>
            </div>
        </div>

        <!-- Row 2: 4 Guided Scientific Question-Driven Modes -->
        <div class="interp-modes-grid" role="tablist" aria-label="Model interpretation workflow modes">
            <button
                v-for="mode in modeDefinitions"
                :key="mode.key"
                type="button"
                role="tab"
                :aria-selected="activeMode === mode.key ? 'true' : 'false'"
                class="interp-mode-card"
                :class="{ 'is-active': activeMode === mode.key }"
                @click="$emit('change-mode', mode.key)"
            >
                <div class="mode-card-head">
                    <span class="mode-step-badge">{{ mode.step }}</span>
                    <i :class="mode.icon" class="mode-card-icon" aria-hidden="true"></i>
                    <span class="mode-card-title">{{ mode.title }}</span>
                </div>
                <div class="mode-card-sub">{{ mode.subtitle }}</div>
            </button>
        </div>

        <!-- Row 3A: Mode 1 (Feature Effects) Contextual Sub-Bar -->
        <div v-if="activeMode === 'effects'" class="interp-subbar">
            <div class="subbar-group">
                <span class="bar-eyebrow">Profile:</span>
                <el-radio-group :value="effectType" size="mini" @input="$emit('change-effect-type', $event)">
                    <el-radio-button label="pdp_ice">PDP + ICE</el-radio-button>
                    <el-radio-button label="c_ice">Centered c-ICE</el-radio-button>
                    <el-radio-button label="ale_1d">1D ALE (Unbiased)</el-radio-button>
                </el-radio-group>
            </div>

            <div class="subbar-features-wrap">
                <span class="bar-eyebrow">Biomarkers:</span>
                <div class="feature-chips-list">
                    <button
                        v-for="fc in selectedFeatureObjects"
                        :key="fc.remapped"
                        type="button"
                        class="feature-chip-btn"
                        :class="{ 'is-active': activeFeature === fc.remapped }"
                        :title="fc.display + (fc.consensusScore != null ? ' (Consensus: ' + fc.consensusScore + '%)' : '')"
                        @click="$emit('update:activeFeature', fc.remapped)"
                    >
                        <span v-if="fc.rank" class="chip-rank">#{{ fc.rank }}</span>
                        <span class="chip-label">{{ truncateText(fc.display, 24) }}</span>
                        <span v-if="fc.consensusScore != null" class="chip-score">{{ Math.round(fc.consensusScore) }}%</span>
                    </button>
                </div>

                <div class="feature-picker-inline">
                    <el-select
                        :value="selectedFeatures"
                        multiple
                        filterable
                        collapse-tags
                        size="mini"
                        class="compact-feature-select"
                        placeholder="Add / filter features..."
                        @change="$emit('change-selected-features', $event)"
                    >
                        <el-option
                            v-for="item in featureCatalog"
                            :key="item.remapped"
                            :label="(item.rank ? '#' + item.rank + ' ' : '') + item.display"
                            :value="item.remapped"
                        >
                            <span style="float: left">{{ item.rank ? "#" + item.rank + " " : "" }}{{ item.display }}</span>
                            <span v-if="item.consensusScore != null" style="float: right; color: #64748b; font-size: 11.5px; margin-left: 10px">
                                {{ item.consensusScore.toFixed(1) }}%
                            </span>
                        </el-option>
                    </el-select>
                    <el-button size="mini" plain round @click="$emit('preset-top-features', 3)">Top 3</el-button>
                    <el-button v-if="featureCatalog.length > 3" size="mini" plain round @click="$emit('preset-top-features', 5)">Top 5</el-button>
                </div>
            </div>
        </div>

        <!-- Row 3B: Mode 2 (Feature Interactions) Contextual Sub-Bar -->
        <div v-else-if="activeMode === 'interactions'" class="interp-subbar">
            <div class="subbar-group">
                <span class="bar-eyebrow">2D Surface:</span>
                <el-radio-group :value="surfaceType" size="mini" @input="$emit('change-surface-type', $event)">
                    <el-radio-button label="ale_2d">2D ALE (Second-Order)</el-radio-button>
                    <el-radio-button label="pdp_2d">2D Joint PDP</el-radio-button>
                </el-radio-group>
            </div>

            <div class="subbar-group pair-selectors-group">
                <span class="bar-eyebrow">Pair (X × Y):</span>
                <el-select
                    :value="interactionPair[0] || ''"
                    filterable
                    size="mini"
                    class="pair-select"
                    placeholder="Focal feature (X)"
                    @change="handlePairChange(0, $event)"
                >
                    <el-option
                        v-for="item in featureCatalog"
                        :key="'fx-' + item.remapped"
                        :label="item.display"
                        :value="item.remapped"
                    ></el-option>
                </el-select>
                <span class="pair-times">×</span>
                <el-select
                    :value="interactionPair[1] || ''"
                    filterable
                    size="mini"
                    class="pair-select"
                    placeholder="Partner feature (Y)"
                    @change="handlePairChange(1, $event)"
                >
                    <el-option
                        v-for="item in featureCatalog"
                        :key="'fy-' + item.remapped"
                        :label="item.display"
                        :value="item.remapped"
                        :disabled="item.remapped === interactionPair[0]"
                    ></el-option>
                </el-select>
                <el-button
                    size="mini"
                    plain
                    round
                    icon="el-icon-sort"
                    title="Swap X and Y axes"
                    :disabled="!interactionPair[0] || !interactionPair[1]"
                    @click="swapPair"
                >
                    Swap
                </el-button>
            </div>
        </div>

        <!-- Row 3C: Mode 3 (Global Attribution & Decision-Tree Surrogate) Sub-Bar -->
        <div v-else-if="activeMode === 'global'" class="interp-subbar">
            <div class="subbar-group">
                <span class="bar-eyebrow">Global View:</span>
                <el-radio-group :value="globalSubView" size="mini" @input="$emit('update:globalSubView', $event)">
                    <el-radio-button label="importance">Permutation Loss</el-radio-button>
                    <el-radio-button label="surrogate">Decision-Tree Surrogate</el-radio-button>
                    <el-radio-button label="both">Combined</el-radio-button>
                </el-radio-group>
            </div>

            <div class="subbar-group">
                <span class="bar-eyebrow">Tree Depth:</span>
                <el-radio-group :value="surrogateDepth" size="mini" @input="$emit('change-surrogate-depth', $event)">
                    <el-radio-button :label="2">2</el-radio-button>
                    <el-radio-button :label="3">3</el-radio-button>
                    <el-radio-button :label="4">4</el-radio-button>
                </el-radio-group>

                <el-button
                    size="mini"
                    type="primary"
                    plain
                    round
                    icon="el-icon-right"
                    @click="$emit('explain-top-in-effects')"
                >
                    Top 3 in Feature Effects
                </el-button>
            </div>
        </div>
    </div>
</template>

<script>
export default {
    name: "InterpretationToolbar",
    props: {
        rankedModels: {
            type: Array,
            default: function () {
                return [];
            },
        },
        activeModel: {
            type: String,
            default: "",
        },
        compareModels: {
            type: Boolean,
            default: false,
        },
        activeMode: {
            type: String,
            default: "effects",
        },
        stageView: {
            type: String,
            default: "interactive",
        },
        outcomeMode: {
            type: String,
            default: "classification",
        },
        targetClasses: {
            type: Array,
            default: function () {
                return [];
            },
        },
        targetClass: {
            type: String,
            default: "",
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
        surrogateDepth: {
            type: Number,
            default: 3,
        },
        featureCatalog: {
            type: Array,
            default: function () {
                return [];
            },
        },
        selectedFeatures: {
            type: Array,
            default: function () {
                return [];
            },
        },
        activeFeature: {
            type: String,
            default: "",
        },
        interactionPair: {
            type: Array,
            default: function () {
                return [];
            },
        },
        hasCsvArtifact: {
            type: Boolean,
            default: false,
        },
        loading: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        modeDefinitions: function () {
            return [
                {
                    key: "effects",
                    step: "1",
                    icon: "el-icon-data-line",
                    title: "Feature Effects",
                    subtitle: "1D PDP, ICE, c-ICE & ALE",
                },
                {
                    key: "interactions",
                    step: "2",
                    icon: "el-icon-connection",
                    title: "Interactions",
                    subtitle: "H-Statistic & 2D Surfaces",
                },
                {
                    key: "global",
                    step: "3",
                    icon: "el-icon-s-operation",
                    title: "Global & Surrogate",
                    subtitle: "Permutation Loss & Rules",
                },
                {
                    key: "local",
                    step: "4",
                    icon: "el-icon-aim",
                    title: "Sample Explanations",
                    subtitle: "Shapley & LIME Waterfalls",
                },
            ];
        },
        canCompareModels: function () {
            return (
                this.rankedModels.length >= 2 &&
                (this.activeMode === "effects" || (this.activeMode === "global" && this.globalSubView === "importance"))
            );
        },
        selectedFeatureObjects: function () {
            var map = Object.create(null);
            for (var i = 0; i < this.featureCatalog.length; i++) {
                var fc = this.featureCatalog[i];
                if (fc && fc.remapped) {
                    map[fc.remapped] = fc;
                }
            }
            var out = [];
            for (var j = 0; j < this.selectedFeatures.length; j++) {
                var key = this.selectedFeatures[j];
                if (map[key]) {
                    out.push(map[key]);
                } else if (key) {
                    out.push({ remapped: key, display: key, original: key, rank: null, consensusScore: null });
                }
            }
            return out;
        },
    },
    methods: {
        handleSelectModel: function (methodName) {
            if (this.compareModels) {
                this.$emit("update:compareModels", false);
            }
            this.$emit("update:activeModel", methodName);
        },
        formatMetric: function (val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "-";
            }
            return n.toFixed(3);
        },
        formatModelTooltip: function (m, idx) {
            var parts = [m.method];
            if (m.primaryMetricValue !== null && m.primaryMetricValue !== undefined) {
                parts.push(m.primaryMetricName + ": " + this.formatMetric(m.primaryMetricValue));
            }
            if (m.isDegenerateFlat) {
                parts.push("Constant/flat predictions across cohort (SD = 0)");
            } else if (idx === 0) {
                parts.push("Top-ranked selected model");
            }
            return parts.join(" · ");
        },
        truncateText: function (str, maxLen) {
            var s = typeof str === "string" ? str : "";
            if (s.length <= maxLen) {
                return s;
            }
            return s.slice(0, maxLen - 1) + "…";
        },
        handlePairChange: function (slotIdx, nextVal) {
            var f1 = slotIdx === 0 ? nextVal : this.interactionPair[0] || "";
            var f2 = slotIdx === 1 ? nextVal : this.interactionPair[1] || "";
            if (f1 && f1 === f2) {
                for (var i = 0; i < this.featureCatalog.length; i++) {
                    var cand = this.featureCatalog[i].remapped;
                    if (cand !== f1) {
                        if (slotIdx === 0) {
                            f2 = cand;
                        } else {
                            f1 = cand;
                        }
                        break;
                    }
                }
            }
            this.$emit("change-interaction-pair", [f1, f2]);
        },
        swapPair: function () {
            if (this.interactionPair.length >= 2) {
                this.$emit("change-interaction-pair", [this.interactionPair[1], this.interactionPair[0]]);
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.interp-toolbar-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.interp-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.interp-models-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.bar-eyebrow {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    white-space: nowrap;
}

.model-pills-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.model-pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #1e293b;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.16s ease;
    max-width: 100%;

    &:hover {
        border-color: #93c5fd;
        background: #eff6ff;
    }

    &.is-active {
        background: #1d4ed8;
        border-color: #1d4ed8;
        color: #ffffff;

        .model-pill-metric {
            background: rgba(255, 255, 255, 0.2);
            color: #ffffff;
        }
        .model-pill-icon.is-trophy {
            color: #fde047;
        }
        .model-pill-icon.is-warn {
            color: #fed7aa;
        }
    }

    &.is-flat:not(.is-active) {
        border-style: dashed;
        border-color: #f59e0b;
        background: #fffbeb;
        color: #92400e;
    }

    &.is-compare-pill {
        border-color: #a5b4fc;
        background: #eef2ff;
        color: #3730a3;

        &.is-active {
            background: #4f46e5;
            border-color: #4f46e5;
            color: #ffffff;
        }
    }
}

.model-pill-icon {
    font-size: 13px;
    &.is-trophy {
        color: #d97706;
    }
    &.is-warn {
        color: #d97706;
    }
}

.model-pill-metric {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
}

.model-pill-flat-tag {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
    background: #fef3c7;
    color: #b45309;
}

.interp-global-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.target-class-picker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.target-class-select {
    width: 132px;
}

.interp-modes-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
}

.interp-mode-card {
    text-align: left;
    padding: 9px 11px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    cursor: pointer;
    transition: all 0.16s ease;
    min-width: 0;

    &:hover {
        border-color: #93c5fd;
        background: #f0f9ff;
    }

    &.is-active {
        border-color: #2563eb;
        background: linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%);
        box-shadow: 0 1px 3px rgba(37, 99, 235, 0.14);

        .mode-step-badge {
            background: #2563eb;
            color: #ffffff;
        }
        .mode-card-title {
            color: #1e3a8a;
        }
        .mode-card-icon {
            color: #2563eb;
        }
    }
}

.mode-card-head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.mode-step-badge {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #e2e8f0;
    color: #475569;
    font-size: 11px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mode-card-icon {
    font-size: 14px;
    color: #64748b;
    flex-shrink: 0;
}

.mode-card-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.mode-card-sub {
    margin-top: 3px;
    font-size: 11.5px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.interp-subbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
}

.subbar-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.subbar-features-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    flex: 1 1 auto;
    min-width: 0;
}

.feature-chips-list {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.feature-chip-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 9px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.14s ease;
    max-width: 100%;

    &:hover {
        border-color: #60a5fa;
        color: #1d4ed8;
    }

    &.is-active {
        background: #0f172a;
        border-color: #0f172a;
        color: #ffffff;

        .chip-rank {
            color: #93c5fd;
        }
        .chip-score {
            background: rgba(255, 255, 255, 0.16);
            color: #e2e8f0;
        }
    }
}

.chip-rank {
    font-size: 11px;
    font-weight: 700;
    color: #2563eb;
}

.chip-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.chip-score {
    font-size: 10.5px;
    padding: 0 5px;
    border-radius: 4px;
    background: #f1f5f9;
    color: #475569;
}

.feature-picker-inline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-left: auto;
}

.compact-feature-select {
    width: 190px;
    max-width: 100%;
}

.pair-selectors-group {
    .pair-select {
        width: 185px;
        max-width: 100%;
    }
    .pair-times {
        font-weight: 700;
        color: #64748b;
    }
}

@media (max-width: 992px) {
    .interp-modes-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .feature-picker-inline {
        margin-left: 0;
        width: 100%;
    }
    .compact-feature-select {
        flex: 1 1 160px;
    }
}

@media (max-width: 600px) {
    .interp-toolbar-card {
        padding: 9px 10px;
    }
    .mode-card-sub {
        display: none;
    }
    .interp-mode-card {
        padding: 7px 9px;
    }
    .model-pill-btn {
        padding: 4px 9px;
        font-size: 11.5px;
    }
    .pair-selectors-group .pair-select {
        width: 100%;
        flex: 1 1 125px;
    }
}
</style>
