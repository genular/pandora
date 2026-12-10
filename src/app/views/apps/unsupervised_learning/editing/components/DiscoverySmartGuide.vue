<template>
    <section
        v-if="hasColumns"
        class="discovery-smart-guide"
        :class="{ 'is-collapsed': collapsed }"
        :data-testid="'discovery-smart-guide-' + mode"
        :aria-label="$t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.aria_label')"
    >
        <!-- Header row -->
        <div class="dsg-header">
            <div class="dsg-header-left">
                <span class="dsg-icon-badge" aria-hidden="true">
                    <i class="el-icon-magic-stick"></i>
                </span>
                <div class="dsg-title-wrap">
                    <div class="dsg-title-line">
                        <span class="dsg-title">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.title") }}</span>
                        <span v-for="(hc, hi) in guide.headlineChips" :key="'hc_' + hi" class="dsg-stat-pill">
                            {{ hc }}
                        </span>
                    </div>
                    <p v-if="!collapsed && guide.starter.summary" class="dsg-subtitle">
                        {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.starter_recipe_prefix") }} <strong>{{ guide.starter.summary }}</strong>
                    </p>
                </div>
            </div>

            <div class="dsg-header-actions">
                <el-button
                    v-if="!collapsed"
                    size="mini"
                    plain
                    round
                    :type="learnOpen ? 'info' : 'default'"
                    icon="el-icon-reading"
                    class="dsg-btn"
                    @click="learnOpen = !learnOpen"
                >
                    {{ learnOpen ? $t("globals.help.hide_tips") : $t("globals.help.learn") }}
                </el-button>
                <el-button
                    size="mini"
                    type="primary"
                    plain
                    round
                    icon="el-icon-check"
                    class="dsg-btn"
                    :title="$t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.apply_title', { summary: guide.starter.summary })"
                    @click="emitStarter(false)"
                >
                    {{ $t("globals.common.apply") }}
                </el-button>
                <el-button
                    size="mini"
                    type="primary"
                    round
                    icon="el-icon-data-analysis"
                    class="dsg-btn"
                    :title="$t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.apply_and_plot_title')"
                    @click="emitStarter(true)"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.apply_and_plot") }}
                </el-button>
                <button
                    type="button"
                    class="dsg-collapse-btn"
                    :aria-expanded="collapsed ? 'false' : 'true'"
                    :title="collapsed ? $t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.expand_title') : $t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.collapse_title')"
                    @click="toggleCollapsed"
                >
                    <i :class="collapsed ? 'el-icon-arrow-down' : 'el-icon-arrow-up'" aria-hidden="true"></i>
                    <span>{{ collapsed ? $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.show") : $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.hide") }}</span>
                </button>
            </div>
        </div>

        <!-- Body -->
        <div v-if="!collapsed" class="dsg-body">
            <!-- Collapsible educational tips box -->
            <div v-if="learnOpen" class="dsg-learn-grid">
                <div class="dsg-learn-card">
                    <div class="dsg-learn-heading"><i class="el-icon-aim" aria-hidden="true"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.learn.goal_heading") }}</div>
                    <p>{{ guide.learn.goal }}</p>
                </div>
                <div class="dsg-learn-card">
                    <div class="dsg-learn-heading"><i class="el-icon-view" aria-hidden="true"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.learn.how_to_read_heading") }}</div>
                    <p>{{ guide.learn.howToRead }}</p>
                </div>
                <div class="dsg-learn-card">
                    <div class="dsg-learn-heading"><i class="el-icon-warning-outline" aria-hidden="true"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.learn.pitfall_heading") }}</div>
                    <p>{{ guide.learn.pitfall }}</p>
                </div>
                <div class="dsg-learn-card is-tip">
                    <div class="dsg-learn-heading"><i class="el-icon-sunny" aria-hidden="true"></i> {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.learn.tip_heading") }}</div>
                    <p>{{ guide.learn.tip }}</p>
                </div>
            </div>

            <!-- Grouping / Annotation variable chips (matching Prediction's Suggested Response style) -->
            <div v-if="showGroupingRow" class="dsg-chip-row">
                <span class="dsg-row-label">{{ groupingLabel }}:</span>
                <div class="dsg-chips">
                    <el-tooltip
                        v-for="col in guide.groupingCandidates"
                        :key="'grp_' + col.remapped"
                        placement="top"
                        :open-delay="120"
                    >
                        <div slot="content" class="dsg-tooltip">
                            <div class="dsg-tt-title">{{ col.original }}</div>
                            <div class="dsg-tt-meta">{{ col.reason }}</div>
                            <div v-if="col.topLevels.length > 0" class="dsg-tt-levels">
                                <div v-for="(lv, li) in col.topLevels.slice(0, 6)" :key="'lv_' + li" class="dsg-tt-level">
                                    <span>{{ lv.label }}</span>
                                    <strong>{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.level_count_pct", { count: lv.count, pct: formatPct(lv.pct, true) }) }}</strong>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            class="dsg-chip is-group"
                            :class="{ 'is-selected': isInSet(selectedGroupKeys, col.remapped), 'has-warning': col.hasWarning }"
                            @click="$emit('toggle-group', col.raw)"
                        >
                            <i v-if="isInSet(selectedGroupKeys, col.remapped)" class="el-icon-check dsg-chip-check" aria-hidden="true"></i>
                            <span class="dsg-chip-name">{{ col.original }}</span>
                            <span class="dsg-chip-meta">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.classes_short", { count: col.uniqueCount }) }}</span>
                            <span v-if="col.topLevels.length > 0" class="dsg-mini-bar" aria-hidden="true">
                                <span
                                    v-for="(lv, si) in col.topLevels.slice(0, 4)"
                                    :key="'sb_' + si"
                                    class="dsg-mini-seg"
                                    :style="{ width: Math.max(6, lv.pct) + '%', backgroundColor: paletteColor(si) }"
                                ></span>
                            </span>
                        </button>
                    </el-tooltip>
                </div>
            </div>

            <!-- Feature / Heatmap Row chips + quick-fill preset buttons -->
            <div v-if="guide.presets.length > 0 || guide.featureCandidates.length > 0" class="dsg-chip-row">
                <span class="dsg-row-label">{{ featureLabel }}:</span>
                <div class="dsg-chips">
                    <el-tooltip
                        v-for="preset in guide.presets"
                        :key="preset.key"
                        :content="preset.tooltip"
                        placement="top"
                        :open-delay="120"
                    >
                        <button
                            type="button"
                            class="dsg-chip is-preset"
                            :class="{ 'is-selected': isPresetSelected(preset) }"
                            @click="$emit('apply-feature-preset', preset)"
                        >
                            <i :class="isPresetSelected(preset) ? 'el-icon-check' : 'el-icon-plus'" aria-hidden="true"></i>
                            <span>{{ preset.label }}</span>
                        </button>
                    </el-tooltip>

                    <span v-if="guide.presets.length > 0 && guide.featureCandidates.length > 0" class="dsg-divider" aria-hidden="true"></span>

                    <el-tooltip
                        v-for="fc in guide.featureCandidates"
                        :key="'ft_' + fc.remapped"
                        placement="top"
                        :open-delay="120"
                    >
                        <div slot="content" class="dsg-tooltip">
                            <div class="dsg-tt-title">{{ fc.original }}</div>
                            <div class="dsg-tt-meta">{{ fc.reason }}</div>
                            <div class="dsg-tt-hint">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.feature_hint") }}</div>
                        </div>
                        <button
                            type="button"
                            class="dsg-chip is-feature"
                            :class="{ 'is-selected': isInSet(selectedFeatureKeys, fc.remapped) }"
                            @click="$emit('toggle-feature', fc.raw)"
                        >
                            <i v-if="isInSet(selectedFeatureKeys, fc.remapped)" class="el-icon-check dsg-chip-check" aria-hidden="true"></i>
                            <span class="dsg-chip-name">{{ fc.original }}</span>
                            <span v-if="fc.naRatio > 0" class="dsg-chip-meta">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.na_short", { pct: formatPct(fc.naRatio, false) }) }}</span>
                            <span v-else-if="fc.isSkewed" class="dsg-chip-meta is-skew">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.skew_badge") }}</span>
                        </button>
                    </el-tooltip>
                </div>
            </div>

            <!-- Continuous Color variable chips (t-SNE & UMAP) -->
            <div v-if="showColorRow" class="dsg-chip-row">
                <span class="dsg-row-label">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.color_by_value") }}</span>
                <div class="dsg-chips">
                    <el-tooltip
                        v-for="cc in guide.colorCandidates"
                        :key="'clr_' + cc.remapped"
                        placement="top"
                        :open-delay="120"
                    >
                        <div slot="content" class="dsg-tooltip">
                            <div class="dsg-tt-title">{{ cc.original }}</div>
                            <div class="dsg-tt-meta">{{ cc.reason }}</div>
                            <div class="dsg-tt-hint">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.chips.color_hint") }}</div>
                        </div>
                        <button
                            type="button"
                            class="dsg-chip is-color"
                            :class="{ 'is-selected': isInSet(selectedColorKeys, cc.remapped) }"
                            @click="$emit('toggle-color', cc.raw)"
                        >
                            <i v-if="isInSet(selectedColorKeys, cc.remapped)" class="el-icon-check dsg-chip-check" aria-hidden="true"></i>
                            <span class="dsg-chip-name">{{ cc.original }}</span>
                        </button>
                    </el-tooltip>
                </div>
            </div>

            <!-- Hygiene, Method & Preprocessing recommendations row -->
            <div class="dsg-actions-strip">
                <!-- Exclude ID / Constant pill (PCA, t-SNE, UMAP) -->
                <template v-if="supportsExclude">
                    <button
                        v-if="unexcludedIds.length > 0"
                        type="button"
                        class="dsg-pill-action is-warn"
                        :title="excludeButtonTitle"
                        @click="$emit('exclude-columns', guide.excludeCandidates.map(function (x) { return x.raw; }))"
                    >
                        <i class="el-icon-remove-outline" aria-hidden="true"></i>
                        <span>{{ $tc("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.exclude_button", unexcludedIds.length, { count: unexcludedIds.length }) }}</span>
                    </button>
                    <span v-else-if="guide.excludeCandidates.length > 0" class="dsg-done-badge">
                        <i class="el-icon-circle-check" aria-hidden="true"></i>
                        {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.excluded_done", { count: guide.excludeCandidates.length }) }}
                    </span>
                </template>

                <!-- Correlation method cue -->
                <div v-if="mode === 'correlation'" class="dsg-inline-group">
                    <el-tooltip :content="guide.recommendedCorrReason" placement="top">
                        <span class="dsg-inline-label">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.suggested_method") }}</span>
                    </el-tooltip>
                    <code class="dsg-code">{{ guide.recommendedCorrMethod }}</code>
                    <code class="dsg-code">hclust</code>
                    <code class="dsg-code">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.pairwise_na_tag") }}</code>
                    <button
                        type="button"
                        class="dsg-mini-apply"
                        :class="{ 'is-applied': isCorrMethodApplied }"
                        :disabled="isCorrMethodApplied"
                        @click="$emit('apply-corr-settings', { method: guide.recommendedCorrMethod, naAction: 'pairwise.complete.obs', reorder: 'hclust' })"
                    >
                        {{ isCorrMethodApplied ? $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.applied") : $t("globals.common.apply") }}
                    </button>
                </div>

                <!-- Standard preprocessing recommendation -->
                <div v-if="supportsPreProcess && guide.diagnostics.recommendedPreProcess.methods.length > 0" class="dsg-inline-group">
                    <el-tooltip :content="guide.diagnostics.recommendedPreProcess.rationale" placement="top">
                        <span class="dsg-inline-label">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.recommended_prep") }}</span>
                    </el-tooltip>
                    <code v-for="m in guide.diagnostics.recommendedPreProcess.methods" :key="'rp_' + m" class="dsg-code">{{ m }}</code>
                    <button
                        type="button"
                        class="dsg-mini-apply"
                        :class="{ 'is-applied': sameMethodList(guide.diagnostics.recommendedPreProcess.methods) }"
                        :disabled="sameMethodList(guide.diagnostics.recommendedPreProcess.methods)"
                        @click="$emit('apply-preprocess', guide.diagnostics.recommendedPreProcess.methods.slice())"
                    >
                        {{ sameMethodList(guide.diagnostics.recommendedPreProcess.methods) ? $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.applied") : $t("globals.common.apply") }}
                    </button>
                </div>

                <!-- Assay-specific transform cues -->
                <div v-if="supportsPreProcess && guide.diagnostics.assayCues.length > 0" class="dsg-inline-group">
                    <span class="dsg-inline-label">{{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.assay_cue") }}</span>
                    <el-tooltip
                        v-for="cue in guide.diagnostics.assayCues"
                        :key="'ac_' + cue.key"
                        :content="$t('views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.assay_cue_tooltip', { reason: cue.reason, methods: cue.methods.join(', ') })"
                        placement="top"
                    >
                        <button
                            type="button"
                            class="dsg-mini-apply is-assay"
                            :class="{ 'is-applied': sameMethodList(cue.methods) }"
                            @click="$emit('apply-preprocess', cue.methods.slice())"
                        >
                            {{ cue.label }}
                        </button>
                    </el-tooltip>
                </div>

                <!-- t-SNE perplexity hint -->
                <span v-if="mode === 'tsne' && guide.diagnostics.totalRows > 6" class="dsg-info-note">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.tsne_perplexity_hint", { rows: guide.diagnostics.totalRows, perplexity: guide.recommendedPerplexity }) }}
                </span>
            </div>

            <!-- Dataset-specific caution banner (repeated IDs, tiny n, >10% NA) -->
            <div v-if="guide.cautions.length > 0" class="dsg-caution-line">
                <i class="el-icon-warning-outline" aria-hidden="true"></i>
                <span>{{ guide.cautions.join(" ") }}</span>
            </div>
        </div>
    </section>
</template>

<script>
import { buildDiscoveryGuide, formatPctLabel } from "./discoverySuggestions";

var STORAGE_KEY = "pandora-discovery-guide-collapsed";
var BAR_COLORS = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6"];

function toKeyMap(input) {
    var map = Object.create(null);
    if (!input) {
        return map;
    }
    var arr = Array.isArray(input) ? input : [input];
    for (var i = 0; i < arr.length; i++) {
        var item = arr[i];
        var key = item && typeof item === "object" ? item.remapped : item;
        if (typeof key === "string" && key !== "") {
            map[key] = true;
        }
    }
    return map;
}

export default {
    name: "DiscoverySmartGuide",
    props: {
        mode: {
            type: String,
            required: true,
        },
        columns: {
            type: Array,
            default: function () {
                return [];
            },
        },
        summary: {
            type: [Object, Array],
            default: null,
        },
        selectedFeatures: {
            type: Array,
            default: function () {
                return [];
            },
        },
        selectedGroups: {
            type: [Array, Object, String],
            default: function () {
                return [];
            },
        },
        selectedColors: {
            type: Array,
            default: function () {
                return [];
            },
        },
        excludedColumns: {
            type: Array,
            default: function () {
                return [];
            },
        },
        currentPreProcess: {
            type: Array,
            default: function () {
                return [];
            },
        },
        currentCorrMethod: {
            type: String,
            default: "",
        },
        currentNaAction: {
            type: String,
            default: "",
        },
        currentReorder: {
            type: String,
            default: "",
        },
    },
    data: function () {
        var initiallyCollapsed = false;
        try {
            if (typeof window !== "undefined" && window.localStorage) {
                initiallyCollapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
            }
        } catch (e) {
            initiallyCollapsed = false;
        }
        return {
            collapsed: initiallyCollapsed,
            learnOpen: false,
        };
    },
    computed: {
        hasColumns: function () {
            return Array.isArray(this.columns) && this.columns.length > 0;
        },
        normalizedSummary: function () {
            if (Array.isArray(this.summary)) {
                return this.summary.length > 0 ? this.summary[0] : null;
            }
            return this.summary || null;
        },
        guide: function () {
            void (this.$i18n && this.$i18n.locale);
            return buildDiscoveryGuide(this.mode, this.columns, this.normalizedSummary);
        },
        selectedFeatureKeys: function () {
            return toKeyMap(this.selectedFeatures);
        },
        selectedGroupKeys: function () {
            return toKeyMap(this.selectedGroups);
        },
        selectedColorKeys: function () {
            return toKeyMap(this.selectedColors);
        },
        excludedKeys: function () {
            return toKeyMap(this.excludedColumns);
        },
        showGroupingRow: function () {
            return this.mode !== "correlation" && this.guide.groupingCandidates.length > 0;
        },
        showColorRow: function () {
            return (this.mode === "tsne" || this.mode === "umap") && this.guide.colorCandidates.length > 0;
        },
        supportsExclude: function () {
            return this.mode === "pca" || this.mode === "tsne" || this.mode === "umap";
        },
        supportsPreProcess: function () {
            return this.mode !== "overview";
        },
        groupingLabel: function () {
            if (this.mode === "clustering") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.grouping_clustering");
            }
            if (this.mode === "pca") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.grouping_pca");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.grouping_default");
        },
        featureLabel: function () {
            if (this.mode === "clustering") {
                return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.features_clustering");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.rows.features_default");
        },
        excludeButtonTitle: function () {
            var cols = this.unexcludedIds
                .map(function (x) {
                    return x.original;
                })
                .join(", ");
            return this.$t("views.apps.unsupervised_learning.editing.components.DiscoverySmartGuide.actions.exclude_title", {
                columns: cols,
            });
        },
        unexcludedIds: function () {
            var ex = this.excludedKeys;
            return this.guide.excludeCandidates.filter(function (c) {
                return !ex[c.remapped];
            });
        },
        isCorrMethodApplied: function () {
            return (
                this.currentCorrMethod === this.guide.recommendedCorrMethod &&
                this.currentNaAction === "pairwise.complete.obs" &&
                this.currentReorder === "hclust"
            );
        },
    },
    methods: {
        toggleCollapsed: function () {
            this.collapsed = !this.collapsed;
            try {
                if (typeof window !== "undefined" && window.localStorage) {
                    window.localStorage.setItem(STORAGE_KEY, this.collapsed ? "1" : "0");
                }
            } catch (e) {
                // Ignore storage quota / privacy restrictions
            }
        },
        isInSet: function (map, key) {
            return Boolean(map && map[key]);
        },
        isPresetSelected: function (preset) {
            if (!preset || !Array.isArray(preset.items) || preset.items.length === 0) {
                return false;
            }
            var current = Array.isArray(this.selectedFeatures) ? this.selectedFeatures : [];
            if (current.length !== preset.items.length) {
                return false;
            }
            var map = this.selectedFeatureKeys;
            for (var i = 0; i < preset.items.length; i++) {
                var k = preset.items[i] && preset.items[i].remapped;
                if (!k || !map[k]) {
                    return false;
                }
            }
            return true;
        },
        sameMethodList: function (targetMethods) {
            var cur = Array.isArray(this.currentPreProcess) ? this.currentPreProcess : [];
            var tgt = Array.isArray(targetMethods) ? targetMethods : [];
            if (cur.length !== tgt.length || tgt.length === 0) {
                return false;
            }
            for (var i = 0; i < tgt.length; i++) {
                if (cur.indexOf(tgt[i]) === -1) {
                    return false;
                }
            }
            return true;
        },
        emitStarter: function (andPlot) {
            this.$emit("apply-starter", {
                starter: this.guide.starter,
                andPlot: Boolean(andPlot),
            });
        },
        paletteColor: function (idx) {
            return BAR_COLORS[idx % BAR_COLORS.length];
        },
        formatPct: function (val, isAlreadyPct) {
            return formatPctLabel(val, isAlreadyPct);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.discovery-smart-guide {
    background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
    border: 1px solid #dbe4f0;
    border-left: 3px solid #2563eb;
    border-radius: 9px;
    padding: 9px 12px;
    margin-bottom: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);

    &.is-collapsed {
        padding: 6px 12px;
    }
}

.dsg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
}

.dsg-header-left {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    flex: 1 1 260px;
}

.dsg-icon-badge {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: #dbeafe;
    color: #1d4ed8;
    font-size: 14px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.dsg-title-wrap {
    min-width: 0;
}

.dsg-title-line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
}

.dsg-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: 0.01em;
}

.dsg-stat-pill {
    font-size: 10.5px;
    font-weight: 600;
    color: #334155;
    background: #e2e8f0;
    padding: 1px 7px;
    border-radius: 999px;
    white-space: nowrap;
}

.dsg-subtitle {
    margin: 2px 0 0;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.35;
    word-break: normal;
    overflow-wrap: break-word;

    strong {
        color: #1e293b;
        font-weight: 600;
    }
}

.dsg-header-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;

    .dsg-btn {
        margin-left: 0;
        padding: 5px 10px;
        font-size: 11.5px;
    }
}

.dsg-collapse-btn {
    border: 0;
    background: transparent;
    color: #64748b;
    font-size: 11.5px;
    font-weight: 600;
    padding: 4px 6px;
    border-radius: 6px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 3px;

    &:hover {
        color: #0f172a;
        background: #e2e8f0;
    }
}

.dsg-body {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed #e2e8f0;
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.dsg-learn-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 2px;
}

.dsg-learn-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    padding: 8px 10px;

    &.is-tip {
        background: #eff6ff;
        border-color: #bfdbfe;
    }

    p {
        margin: 3px 0 0;
        font-size: 11.5px;
        line-height: 1.42;
        color: #334155;
        word-break: normal;
        overflow-wrap: break-word;
    }
}

.dsg-learn-heading {
    font-size: 11px;
    font-weight: 700;
    color: #0f172a;
    display: inline-flex;
    align-items: center;
    gap: 4px;

    i {
        color: #2563eb;
    }
}

.dsg-chip-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px 8px;
}

.dsg-row-label {
    font-size: 11.5px;
    font-weight: 700;
    color: #475569;
    white-space: nowrap;
}

.dsg-chips {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    min-width: 0;
}

.dsg-divider {
    width: 1px;
    height: 16px;
    background: #cbd5e1;
    margin: 0 2px;
}

.dsg-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1e293b;
    font-size: 11.5px;
    font-weight: 500;
    padding: 3px 9px;
    border-radius: 999px;
    cursor: pointer;
    line-height: 1.35;
    max-width: 100%;
    transition: all 0.14s ease;

    &:hover {
        border-color: #3b82f6;
        background: #eff6ff;
        color: #1d4ed8;
    }

    &.is-selected {
        border-color: #2563eb;
        background: #dbeafe;
        color: #1e40af;
        font-weight: 600;
    }

    &.is-preset {
        border-color: #93c5fd;
        background: #eff6ff;
        color: #1d4ed8;
        font-weight: 600;

        &.is-selected {
            border-color: #10b981;
            background: #ecfdf5;
            color: #047857;
        }
    }

    &.is-color {
        border-color: #c4b5fd;
        color: #5b21b6;

        &:hover,
        &.is-selected {
            border-color: #7c3aed;
            background: #f3e8ff;
            color: #5b21b6;
        }
    }

    &.has-warning:not(.is-selected) {
        border-color: #fcd34d;
    }
}

.dsg-chip-check {
    font-size: 11px;
    font-weight: 700;
}

.dsg-chip-name {
    max-width: 185px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.dsg-chip-meta {
    font-size: 10px;
    font-weight: 600;
    color: #64748b;
    white-space: nowrap;

    &.is-skew {
        color: #b45309;
    }
}

.dsg-mini-bar {
    display: inline-flex;
    width: 26px;
    height: 6px;
    border-radius: 3px;
    overflow: hidden;
    background: #e2e8f0;
    flex-shrink: 0;
}

.dsg-mini-seg {
    height: 100%;
}

.dsg-actions-strip {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 12px;
    padding-top: 2px;
}

.dsg-inline-group {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
}

.dsg-inline-label {
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
    border-bottom: 1px dotted #94a3b8;
    cursor: help;
}

.dsg-code {
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    color: #0f172a;
    border-radius: 4px;
    padding: 0 5px;
    font-size: 10.5px;
    font-family: monospace;
    line-height: 1.6;
}

.dsg-mini-apply {
    border: 1px solid #93c5fd;
    background: #ffffff;
    color: #1d4ed8;
    font-size: 10.5px;
    font-weight: 600;
    padding: 1px 8px;
    border-radius: 999px;
    cursor: pointer;
    line-height: 1.5;

    &:hover:not(:disabled) {
        background: #eff6ff;
        border-color: #2563eb;
    }

    &.is-assay {
        border-color: #99f6e4;
        background: #f0fdfa;
        color: #0f766e;

        &:hover {
            border-color: #0d9488;
            background: #ccfbf1;
        }
    }

    &.is-applied {
        border-color: #86efac;
        background: #ecfdf5;
        color: #047857;
        cursor: default;
    }
}

.dsg-pill-action.is-warn {
    border: 1px solid #fcd34d;
    background: #fffbeb;
    color: #b45309;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;

    &:hover {
        background: #fef3c7;
        border-color: #f59e0b;
    }
}

.dsg-done-badge {
    font-size: 11px;
    font-weight: 600;
    color: #047857;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.dsg-info-note {
    font-size: 11px;
    color: #475569;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.dsg-caution-line {
    font-size: 11px;
    color: #92400e;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    padding: 4px 8px;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    line-height: 1.38;

    i {
        margin-top: 2px;
        flex-shrink: 0;
    }
}

.dsg-tooltip {
    max-width: 240px;

    .dsg-tt-title {
        font-weight: 700;
        font-size: 12px;
        margin-bottom: 2px;
    }
    .dsg-tt-meta {
        font-size: 11px;
        opacity: 0.92;
    }
    .dsg-tt-levels {
        margin-top: 5px;
        padding-top: 4px;
        border-top: 1px solid rgba(255, 255, 255, 0.2);
    }
    .dsg-tt-level {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        font-size: 11px;
    }
    .dsg-tt-hint {
        margin-top: 4px;
        font-size: 10.5px;
        opacity: 0.78;
    }
}

@media (max-width: 1023px) {
    .dsg-learn-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 639px) {
    .dsg-learn-grid {
        grid-template-columns: 1fr;
    }
    .dsg-header-actions {
        width: 100%;
    }
    .dsg-chip-name {
        max-width: 145px;
    }
}
</style>
