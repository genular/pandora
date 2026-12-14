<template>
    <div class="pandora-dataset-profiler" :class="{ 'is-compact-mode': compact }">
        <!-- Loading state (full mode) -->
        <div v-if="!compact && loading && normalizedColumns.length === 0" class="profiler-state-card" role="status" aria-live="polite">
            <i class="el-icon-loading profiler-state-spinner" aria-hidden="true"></i>
            <div class="profiler-state-title">{{ $t("components.DatasetProfiler.states.loading_title") }}</div>
            <div class="profiler-state-desc">{{ $t("components.DatasetProfiler.states.loading_desc") }}</div>
        </div>

        <!-- Error state (full mode) -->
        <div v-else-if="!compact && errorMessage && normalizedColumns.length === 0" class="profiler-state-card is-error" role="alert">
            <i class="el-icon-warning-outline profiler-state-icon" aria-hidden="true"></i>
            <div class="profiler-state-title">{{ $t("components.DatasetProfiler.states.error_title") }}</div>
            <div class="profiler-state-desc">{{ errorMessage }}</div>
        </div>

        <!-- Empty state (full mode) -->
        <div v-else-if="!compact && !loading && normalizedColumns.length === 0" class="profiler-state-card">
            <i class="el-icon-document profiler-state-icon" aria-hidden="true"></i>
            <div class="profiler-state-title">{{ $t("components.DatasetProfiler.states.empty_title") }}</div>
            <div class="profiler-state-desc">{{ $t("components.DatasetProfiler.states.empty_desc") }}</div>
        </div>

        <!-- COMPACT MODE (Step 1 Pre-Flight Assistant inside FileDetails) -->
        <div v-if="compact" class="profiler-compact-banner" :class="{ 'is-collapsed': isCompactCollapsed }">
            <div class="compact-banner-head" @click="toggleCompactCollapsed">
                <div class="compact-head-left">
                    <span class="compact-badge-icon" aria-hidden="true">
                        <i :class="loading ? 'el-icon-loading' : 'el-icon-magic-stick'"></i>
                    </span>
                    <span class="compact-title">{{ $t("components.DatasetProfiler.compact.title") }}</span>
                    <div v-if="!loading && normalizedColumns.length > 0" class="compact-kpi-pills">
                        <span class="kpi-pill kpi-pill-neutral">
                            <span class="tabular-num">{{ formatCount(resolvedSummary.total_rows) }}</span>
                            &times;
                            <span class="tabular-num">{{ formatCount(resolvedSummary.total_cols) }}</span>
                        </span>
                        <span class="kpi-pill" :class="naPillClass">
                            <span class="tabular-num">{{ $t("components.DatasetProfiler.compact.na_pill", { pct: formatPct(resolvedSummary.overall_na_pct) }) }}</span>
                        </span>
                        <el-tooltip
                            v-if="resolvedSummary.is_high_dimensional"
                            :content="$t('components.DatasetProfiler.geometry.high_dim_tooltip')"
                            placement="top"
                            :open-delay="120"
                        >
                            <span class="kpi-pill kpi-pill-indigo">
                                {{ $t("components.DatasetProfiler.geometry.high_dim_short") }}
                            </span>
                        </el-tooltip>
                        <span v-else-if="resolvedSummary.total_rows > 0" class="kpi-pill kpi-pill-emerald">
                            {{ $t("components.DatasetProfiler.geometry.balanced_short") }}
                        </span>
                        <span v-if="idOrConstantColumns.length > 0" class="kpi-pill kpi-pill-amber">
                            <span class="tabular-num">{{ $t("components.DatasetProfiler.compact.flagged_pill", { count: idOrConstantColumns.length }) }}</span>
                        </span>
                    </div>
                    <span v-else-if="loading" class="compact-loading-note">{{ $t("components.DatasetProfiler.compact.scanning") }}</span>
                    <span v-else-if="errorMessage" class="compact-error-note">{{ errorMessage }}</span>
                </div>
                <div class="compact-head-right" @click.stop>
                    <el-button
                        v-if="!loading && normalizedColumns.length > 0"
                        size="mini"
                        type="text"
                        class="compact-full-toggle"
                        :icon="showFullInline ? 'el-icon-arrow-up' : 'el-icon-data-analysis'"
                        @click="toggleFullInline"
                    >
                        {{ showFullInline ? $t("components.DatasetProfiler.compact.hide_full") : $t("components.DatasetProfiler.compact.show_full") }}
                    </el-button>
                    <el-tooltip
                        :content="isCompactCollapsed ? $t('components.DatasetProfiler.compact.expand_tooltip') : $t('components.DatasetProfiler.compact.collapse_tooltip')"
                        placement="top"
                        :open-delay="120"
                    >
                        <button
                            type="button"
                            class="compact-collapse-btn"
                            :aria-expanded="!isCompactCollapsed"
                            :aria-label="isCompactCollapsed ? $t('components.DatasetProfiler.compact.expand_tooltip') : $t('components.DatasetProfiler.compact.collapse_tooltip')"
                            @click="toggleCompactCollapsed"
                        >
                            <i :class="isCompactCollapsed ? 'el-icon-arrow-down' : 'el-icon-arrow-up'"></i>
                        </button>
                    </el-tooltip>
                </div>
            </div>

            <div v-if="!isCompactCollapsed && !loading && normalizedColumns.length > 0" class="compact-banner-body">
                <!-- Suggested Response chips (top 4) -->
                <div v-if="topCompactCandidates.length > 0" class="compact-row">
                    <span class="compact-row-label">{{ $t("components.DatasetProfiler.compact.suggested_response") }}</span>
                    <div class="compact-chips">
                        <el-tooltip
                            v-for="col in topCompactCandidates"
                            :key="'compact_cand_' + col.position"
                            placement="top"
                            :open-delay="120"
                        >
                            <div slot="content" class="profiler-tooltip-box">
                                <div class="tt-title">{{ col.original }} (#{{ col.position }})</div>
                                <div class="tt-meta">
                                    {{ col.uniqueCount === 2 ? $t("components.DatasetProfiler.compact.binary_label") : $t("components.DatasetProfiler.compact.classes_count", { count: col.uniqueCount }) }}
                                    &middot; {{ $t("components.DatasetProfiler.compact.na_pill", { pct: formatPct(col.naRatio * 100) }) }}
                                    <span v-if="col.imbalanceRatio !== null"> &middot; {{ $t("components.DatasetProfiler.compact.ratio_meta", { ratio: col.imbalanceRatio.toFixed(1) }) }}</span>
                                </div>
                                <div v-if="col.topLevels.length > 0" class="tt-levels">
                                    <div v-for="(lvl, lIdx) in col.topLevels.slice(0, 6)" :key="lIdx" class="tt-level-row">
                                        <span>{{ lvl.label }}:</span>
                                        <strong class="tabular-num">{{ formatCount(lvl.count) }} ({{ formatPct(lvl.pct) }})</strong>
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                class="suggested-response-chip"
                                :class="{
                                    'is-selected': isOutcomeSelected(col.position),
                                    'has-warning': col.hasMinorityWarning || col.hasImbalanceWarning
                                }"
                                @click="emitSelectOutcome(col)"
                            >
                                <i v-if="isOutcomeSelected(col.position)" class="el-icon-check chip-check" aria-hidden="true"></i>
                                <span class="chip-name">{{ col.original }}</span>
                                <span class="chip-count tabular-num">{{ $t("components.DatasetProfiler.compact.cls_short", { count: col.uniqueCount }) }}</span>
                                <span v-if="col.topLevels.length > 0" class="chip-mini-bar" aria-hidden="true">
                                    <span
                                        v-for="(lvl, sIdx) in col.topLevels.slice(0, 4)"
                                        :key="sIdx"
                                        class="chip-mini-seg"
                                        :style="{ width: Math.max(4, lvl.pct) + '%', backgroundColor: getPaletteColor(sIdx) }"
                                    ></span>
                                </span>
                            </button>
                        </el-tooltip>
                    </div>
                </div>

                <!-- Quick hygiene & recommended preprocessing row -->
                <div v-if="showAnalysisActions" class="compact-actions-row">
                    <div class="compact-action-group">
                        <el-button
                            v-if="unexcludedIdOrConstantColumns.length > 0"
                            size="mini"
                            type="warning"
                            plain
                            round
                            icon="el-icon-remove-outline"
                            @click="emitExcludeIdOrConstant"
                        >
                            {{ $tc("components.DatasetProfiler.compact.exclude_id_const", unexcludedIdOrConstantColumns.length, { count: unexcludedIdOrConstantColumns.length }) }}
                        </el-button>
                        <span v-else-if="idOrConstantColumns.length > 0" class="compact-done-pill">
                            <i class="el-icon-circle-check" aria-hidden="true"></i>
                            {{ $tc("components.DatasetProfiler.compact.id_const_excluded", idOrConstantColumns.length, { count: idOrConstantColumns.length }) }}
                        </span>
                        <span v-else class="compact-done-pill">
                            <i class="el-icon-circle-check" aria-hidden="true"></i>
                            {{ $t("components.DatasetProfiler.compact.no_id_const") }}
                        </span>
                    </div>

                    <div v-if="recommendedPreProcess.methods.length > 0" class="compact-preprocess-pill">
                        <span class="prep-label">{{ $t("components.DatasetProfiler.compact.recommended_preprocessing") }}</span>
                        <span class="prep-methods">
                            <code v-for="m in recommendedPreProcess.methods" :key="'cp_' + m" class="prep-code">{{ m }}</code>
                        </span>
                        <el-button
                            size="mini"
                            :type="isRecommendedPreProcessApplied ? 'success' : 'primary'"
                            plain
                            round
                            class="prep-apply-btn"
                            :disabled="isRecommendedPreProcessApplied"
                            @click="emitApplyPreprocess"
                        >
                            {{ isRecommendedPreProcessApplied ? $t("components.DatasetProfiler.compact.applied") : $t("globals.common.apply") }}
                        </el-button>
                    </div>

                    <div v-if="assaySuggestions.length > 0" class="compact-preprocess-pill">
                        <span class="prep-label">{{ $t("components.DatasetProfiler.compact.assay_cues") }}</span>
                        <el-tooltip
                            v-for="asg in assaySuggestions"
                            :key="'cas_' + asg.key"
                            :content="asg.reason"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                class="prep-apply-btn"
                                @click="emitApplyAssayMethods(asg.methods)"
                            >
                                {{ asg.label }} ({{ asg.methods.join("+") }})
                            </el-button>
                        </el-tooltip>
                    </div>
                </div>
            </div>
        </div>

        <!-- FULL MODE SECTIONS (direct in full mode, or inline expanded in compact mode) -->
        <div v-if="(!compact || showFullInline) && normalizedColumns.length > 0" class="profiler-full-body" :class="{ 'is-inline-expanded': compact && showFullInline }">
            <!-- Optional Workspace Header Bar -->
            <div v-if="showWorkspaceActions" class="profiler-workspace-bar">
                <div class="ws-bar-meta">
                    <i class="el-icon-document ws-file-icon" aria-hidden="true"></i>
                    <span class="ws-file-name" :title="fileName">{{ fileName || $t("components.DatasetProfiler.workspace_bar.default_filename") }}</span>
                    <el-tooltip
                        v-if="resolvedSummary.is_high_dimensional"
                        :content="$t('components.DatasetProfiler.geometry.high_dim_tooltip')"
                        placement="top"
                        :open-delay="120"
                    >
                        <span class="geom-pill is-high-dim">{{ $t("components.DatasetProfiler.geometry.high_dim_badge") }}</span>
                    </el-tooltip>
                    <span v-else-if="resolvedSummary.total_rows > 0" class="geom-pill is-balanced">{{ $t("components.DatasetProfiler.geometry.balanced_badge") }}</span>
                </div>
                <div class="ws-bar-actions">
                    <el-button
                        v-if="showCleanAction"
                        size="mini"
                        round
                        class="btn-ws-clean"
                        icon="el-icon-magic-stick"
                        @click="$emit('open-doctor')"
                    >
                        {{ $t("components.DatasetProfiler.workspace_bar.clean_fix") }}
                    </el-button>
                    <el-button
                        size="mini"
                        round
                        class="btn-ws-discovery"
                        icon="el-icon-data-line"
                        @click="$emit('open-discovery')"
                    >
                        {{ $t("components.DatasetProfiler.workspace_bar.open_discovery") }}
                    </el-button>
                    <el-button
                        size="mini"
                        type="primary"
                        round
                        class="btn-ws-analysis"
                        icon="el-icon-cpu"
                        @click="$emit('open-analysis', null)"
                    >
                        {{ $t("components.DatasetProfiler.workspace_bar.train_ml") }}
                    </el-button>
                </div>
            </div>

            <!-- 1. KPI STRIP (5 metric cards) -->
            <section class="profiler-kpi-grid" :aria-label="$t('components.DatasetProfiler.kpi.aria_label')">
                <div class="kpi-card">
                    <div class="kpi-card-label">
                        <span>{{ $t("components.DatasetProfiler.kpi.rows_x_columns") }}</span>
                        <el-tooltip
                            v-if="resolvedSummary.is_high_dimensional"
                            :content="$t('components.DatasetProfiler.geometry.high_dim_tooltip')"
                            placement="top"
                            :open-delay="120"
                        >
                            <span class="geom-pill is-high-dim">{{ $t("components.DatasetProfiler.geometry.high_dim_badge") }}</span>
                        </el-tooltip>
                        <span v-else-if="resolvedSummary.total_rows > 0" class="geom-pill is-balanced">{{ $t("components.DatasetProfiler.geometry.balanced_short") }}</span>
                    </div>
                    <div class="kpi-card-value tabular-num">
                        {{ resolvedSummary.total_rows > 0 ? formatCount(resolvedSummary.total_rows) : "—" }}
                        <span class="kpi-times">&times;</span>
                        {{ formatCount(resolvedSummary.total_cols) }}
                    </div>
                    <div class="kpi-card-sub tabular-num">
                        <template v-if="resolvedSummary.sample_feature_ratio !== null">
                            {{ $t("components.DatasetProfiler.kpi.np_ratio", { ratio: formatRatio(resolvedSummary.sample_feature_ratio) }) }}
                        </template>
                        <template v-else>
                            {{ $tc("components.DatasetProfiler.kpi.profiled_columns", resolvedSummary.total_cols, { count: formatCount(resolvedSummary.total_cols) }) }}
                        </template>
                    </div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-card-label">
                        <span>{{ $t("components.DatasetProfiler.kpi.complete_cases") }}</span>
                        <help-tooltip :content="$t('components.DatasetProfiler.kpi.complete_cases_tooltip')" placement="top"></help-tooltip>
                    </div>
                    <div class="kpi-card-value tabular-num">
                        {{ resolvedSummary.complete_rows_pct !== null ? formatPct(resolvedSummary.complete_rows_pct) : "—" }}
                    </div>
                    <div class="kpi-meter">
                        <div
                            class="kpi-meter-fill"
                            :class="completeBarClass"
                            :style="{ width: clampPct(resolvedSummary.complete_rows_pct) + '%' }"
                        ></div>
                    </div>
                    <div class="kpi-card-sub tabular-num">
                        <template v-if="resolvedSummary.complete_rows !== null && resolvedSummary.total_rows > 0">
                            {{ $t("components.DatasetProfiler.kpi.rows_of_total", { complete: formatCount(resolvedSummary.complete_rows), total: formatCount(resolvedSummary.total_rows) }) }}
                        </template>
                        <template v-else>
                            {{ $t("components.DatasetProfiler.kpi.row_summary_unavailable") }}
                        </template>
                    </div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-card-label">{{ $t("components.DatasetProfiler.kpi.overall_missingness") }}</div>
                    <div class="kpi-card-value tabular-num" :class="naValueClass">
                        {{ formatPct(resolvedSummary.overall_na_pct) }}
                    </div>
                    <div class="kpi-meter">
                        <div
                            class="kpi-meter-fill"
                            :class="naBarClass"
                            :style="{ width: clampPct(resolvedSummary.overall_na_pct) + '%' }"
                        ></div>
                    </div>
                    <div class="kpi-card-sub tabular-num">
                        {{ $tc("components.DatasetProfiler.kpi.cols_with_any_na", colsWithAnyNaCount, { count: formatCount(colsWithAnyNaCount) }) }}
                    </div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-card-label">{{ $t("components.DatasetProfiler.kpi.feature_types") }}</div>
                    <div class="kpi-card-value kpi-value-split tabular-num">
                        <span>{{ formatCount(resolvedSummary.numeric_cols) }} <small>{{ $t("components.DatasetProfiler.kpi.num_short") }}</small></span>
                        <span class="kpi-dot">&middot;</span>
                        <span>{{ formatCount(resolvedSummary.categorical_cols) }} <small>{{ $t("components.DatasetProfiler.kpi.cat_short") }}</small></span>
                    </div>
                    <div class="kpi-split-bar" aria-hidden="true">
                        <div class="split-seg-num" :style="{ width: numericSharePct + '%' }"></div>
                        <div class="split-seg-cat" :style="{ width: (100 - numericSharePct) + '%' }"></div>
                    </div>
                    <div class="kpi-card-sub tabular-num">
                        {{ $tc("components.DatasetProfiler.kpi.binary_columns", resolvedSummary.binary_cols, { count: formatCount(resolvedSummary.binary_cols) }) }}
                    </div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-card-label">
                        <span>{{ $t("components.DatasetProfiler.kpi.hygiene_flags") }}</span>
                        <help-tooltip :content="$t('components.DatasetProfiler.kpi.hygiene_flags_tooltip')" placement="top"></help-tooltip>
                    </div>
                    <div class="kpi-card-value tabular-num" :class="totalFlaggedCount > 0 ? 'is-amber' : 'is-emerald'">
                        {{ formatCount(totalFlaggedCount) }}
                    </div>
                    <div class="kpi-flag-breakdown tabular-num">
                        <span class="flag-mini flag-id">{{ $t("components.DatasetProfiler.kpi.flag_id_count", { count: resolvedSummary.id_like_cols }) }}</span>
                        <span class="kpi-dot">&middot;</span>
                        <span class="flag-mini flag-const">{{ $t("components.DatasetProfiler.kpi.flag_const_count", { count: resolvedSummary.zero_variance_cols }) }}</span>
                        <span class="kpi-dot">&middot;</span>
                        <span class="flag-mini flag-na">{{ $t("components.DatasetProfiler.kpi.flag_high_na_count", { count: resolvedSummary.high_na_cols }) }}</span>
                    </div>
                </div>
            </section>

            <!-- 2. CANDIDATE RESPONSE / GROUPING COLUMNS -->
            <section class="profiler-section">
                <div class="profiler-section-head">
                    <div class="section-head-left">
                        <h4 class="section-title">{{ $t("components.DatasetProfiler.candidates.title") }}</h4>
                        <span class="section-count tabular-num">{{ $t("components.DatasetProfiler.candidates.found_count", { count: candidateTargets.length }) }}</span>
                        <span class="section-hint">{{ $t("components.DatasetProfiler.candidates.hint") }}</span>
                    </div>
                    <div v-if="candidateTargets.length > 6" class="section-head-actions">
                        <el-button
                            v-if="visibleCandidates.length < candidateTargets.length"
                            size="mini"
                            type="text"
                            class="section-toggle-btn"
                            @click="expandCandidates"
                        >
                            {{
                                candidateTargets.length <= candidatesDisplayLimit + 24 && candidatesDisplayLimit === 6
                                    ? $t("components.DatasetProfiler.candidates.show_all", { count: candidateTargets.length })
                                    : $t("components.DatasetProfiler.candidates.show_more", { count: Math.min(24, candidateTargets.length - visibleCandidates.length) })
                            }}
                        </el-button>
                        <el-button
                            v-if="candidatesDisplayLimit > 6"
                            size="mini"
                            type="text"
                            class="section-toggle-btn"
                            @click="collapseCandidates"
                        >
                            {{ $t("components.DatasetProfiler.candidates.show_top", { count: 6 }) }}
                        </el-button>
                    </div>
                </div>

                <div v-if="candidateTargets.length === 0" class="profiler-empty-inline">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    <span>{{ $t("components.DatasetProfiler.candidates.empty") }}</span>
                </div>

                <div v-else class="candidates-grid">
                    <article
                        v-for="col in visibleCandidates"
                        :key="'cand_' + col.position"
                        class="candidate-card"
                        :class="{ 'is-selected': showAnalysisActions && isOutcomeSelected(col.position) }"
                    >
                        <div class="cand-card-top">
                            <div class="cand-name-wrap">
                                <span class="cand-name" :title="col.original">{{ col.original }}</span>
                                <span class="cand-pos tabular-num">#{{ col.position }}</span>
                            </div>
                            <div class="cand-badges">
                                <span class="type-pill" :class="col.uniqueCount === 2 ? 'is-binary' : 'is-multi'">
                                    {{ col.uniqueCount === 2 ? $t("components.DatasetProfiler.compact.binary_label") : $t("components.DatasetProfiler.compact.classes_count", { count: col.uniqueCount }) }}
                                </span>
                                <el-tooltip
                                    v-if="col.hasMinorityWarning"
                                    :content="$tc('components.DatasetProfiler.candidates.minority_tooltip', col.minClassCount, { count: col.minClassCount })"
                                    placement="top"
                                    :open-delay="120"
                                >
                                    <span class="warn-pill is-rose">
                                        {{ $t("components.DatasetProfiler.candidates.minority_badge") }}
                                    </span>
                                </el-tooltip>
                                <el-tooltip
                                    v-else-if="col.hasImbalanceWarning"
                                    :content="$t('components.DatasetProfiler.candidates.imbalanced_tooltip', { ratio: col.imbalanceRatio.toFixed(1) })"
                                    placement="top"
                                    :open-delay="120"
                                >
                                    <span class="warn-pill is-amber">
                                        {{ $t("components.DatasetProfiler.candidates.imbalanced_badge") }}
                                    </span>
                                </el-tooltip>
                                <span v-if="col.naRatio > 0" class="warn-pill is-muted tabular-num">
                                    {{ $t("components.DatasetProfiler.compact.na_pill", { pct: formatPct(col.naRatio * 100) }) }}
                                </span>
                            </div>
                        </div>

                        <!-- Stacked class-balance bar -->
                        <div class="cand-balance-wrap">
                            <div v-if="col.topLevels.length > 0" class="stacked-balance-bar" role="img" :aria-label="$t('components.DatasetProfiler.candidates.distribution_aria', { column: col.original })">
                                <el-tooltip
                                    v-for="(lvl, lIdx) in col.topLevels"
                                    :key="'seg_' + col.position + '_' + lIdx"
                                    :content="lvl.label + ': ' + formatCount(lvl.count) + ' (' + formatPct(lvl.pct) + ')'"
                                    placement="top"
                                    :open-delay="80"
                                >
                                    <div
                                        class="stacked-seg"
                                        :style="{ width: Math.max(2, lvl.pct) + '%', backgroundColor: getPaletteColor(lIdx) }"
                                    ></div>
                                </el-tooltip>
                            </div>
                            <div v-else class="stacked-balance-placeholder">
                                <span>{{ $t("components.DatasetProfiler.candidates.counts_pending") }}</span>
                            </div>

                            <div v-if="col.topLevels.length > 0" class="cand-legend">
                                <el-tooltip
                                    v-for="(lvl, lIdx) in col.topLevels.slice(0, 4)"
                                    :key="'leg_' + col.position + '_' + lIdx"
                                    :content="lvl.label + ': ' + formatCount(lvl.count) + ' (' + formatPct(lvl.pct) + ')'"
                                    placement="top"
                                    :open-delay="120"
                                >
                                    <span class="cand-legend-pill">
                                        <span class="legend-dot" :style="{ backgroundColor: getPaletteColor(lIdx) }"></span>
                                        <span class="legend-label">{{ lvl.label }}</span>
                                        <span class="legend-val tabular-num">{{ formatCount(lvl.count) }} ({{ Math.round(lvl.pct) }}%)</span>
                                    </span>
                                </el-tooltip>
                                <span v-if="col.topLevels.length > 4" class="cand-legend-more tabular-num">
                                    {{ $t("components.DatasetProfiler.candidates.more_levels", { count: col.topLevels.length - 4 }) }}
                                </span>
                            </div>
                        </div>

                        <div v-if="showAnalysisActions || showWorkspaceActions" class="cand-card-footer">
                            <el-button
                                v-if="showAnalysisActions"
                                size="mini"
                                :type="isOutcomeSelected(col.position) ? 'success' : 'primary'"
                                :plain="!isOutcomeSelected(col.position)"
                                round
                                :icon="isOutcomeSelected(col.position) ? 'el-icon-check' : 'el-icon-aim'"
                                @click="emitSelectOutcome(col)"
                            >
                                {{ isOutcomeSelected(col.position) ? $t("components.DatasetProfiler.candidates.selected_response") : $t("components.DatasetProfiler.candidates.use_as_response") }}
                            </el-button>
                            <el-button
                                v-if="showWorkspaceActions"
                                size="mini"
                                type="primary"
                                plain
                                round
                                class="btn-cand-train"
                                @click="emitOpenAnalysis(col)"
                            >
                                {{ $t("components.DatasetProfiler.candidates.train_ml") }}
                            </el-button>
                        </div>
                    </article>
                </div>
            </section>

            <!-- 3. HYGIENE & SMART RECOMMENDATIONS BAR -->
            <section class="profiler-hygiene-grid">
                <div class="hygiene-panel">
                    <div class="panel-head">
                        <div class="panel-title-wrap">
                            <i class="el-icon-warning-outline panel-icon is-amber" aria-hidden="true"></i>
                            <h4 class="panel-title">{{ $t("components.DatasetProfiler.hygiene.title") }}</h4>
                            <span class="section-count tabular-num">{{ allFlaggedColumns.length }}</span>
                        </div>
                        <div v-if="showAnalysisActions && activePendingExcludeColumns.length > 0" class="panel-head-action">
                            <el-button
                                size="mini"
                                type="warning"
                                plain
                                round
                                icon="el-icon-remove-outline"
                                @click="emitExcludePendingFlagged"
                            >
                                {{ $tc("components.DatasetProfiler.hygiene.exclude_flagged", activePendingExcludeColumns.length, { count: activePendingExcludeColumns.length }) }}
                            </el-button>
                        </div>
                    </div>

                    <div v-if="allFlaggedColumns.length === 0" class="hygiene-clean-banner">
                        <i class="el-icon-circle-check" aria-hidden="true"></i>
                        <span>{{ $t("components.DatasetProfiler.hygiene.all_clean") }}</span>
                    </div>

                    <div v-else class="hygiene-pills-area">
                        <virtual-list
                            v-if="useVirtualizedFlaggedList"
                            :items="unDismissedFlaggedColumns"
                            :item-height="34"
                            :overscan="8"
                            :max-height="220"
                            key-field="position"
                            class="hygiene-virtual-list"
                        >
                            <template slot-scope="row">
                                <div class="hygiene-virtual-row" :class="getFlagPillClass(row.item)">
                                    <span class="hp-tag">{{ getPrimaryFlagLabel(row.item) }}</span>
                                    <span class="hp-name" :title="getFlagTooltip(row.item)">{{ row.item.original }}</span>
                                    <span class="hp-pos tabular-num">#{{ row.item.position }}</span>
                                    <span
                                        v-if="showAnalysisActions && isColumnExcluded(row.item.position)"
                                        class="hp-done"
                                        :title="$t('components.DatasetProfiler.hygiene.already_excluded')"
                                    >&check;</span>
                                    <button
                                        v-else-if="showAnalysisActions"
                                        type="button"
                                        class="hp-dismiss"
                                        :title="$t('components.DatasetProfiler.hygiene.keep_tooltip', { column: row.item.original })"
                                        :aria-label="$t('components.DatasetProfiler.hygiene.keep_aria', { column: row.item.original })"
                                        @click="dismissFlaggedColumn(row.item.position)"
                                    >
                                        &times;
                                    </button>
                                </div>
                            </template>
                        </virtual-list>
                        <div v-else class="hygiene-pills-wrap">
                            <el-tooltip
                                v-for="col in visibleFlaggedColumns"
                                :key="'flag_' + col.position"
                                :content="getFlagTooltip(col)"
                                placement="top"
                                :open-delay="120"
                            >
                                <span
                                    class="hygiene-pill"
                                    :class="getFlagPillClass(col)"
                                >
                                    <span class="hp-tag">{{ getPrimaryFlagLabel(col) }}</span>
                                    <span class="hp-name">{{ col.original }}</span>
                                    <el-tooltip
                                        v-if="showAnalysisActions && isColumnExcluded(col.position)"
                                        :content="$t('components.DatasetProfiler.hygiene.already_excluded')"
                                        placement="bottom"
                                        :open-delay="100"
                                    >
                                        <span class="hp-done">&check;</span>
                                    </el-tooltip>
                                    <el-tooltip
                                        v-else-if="showAnalysisActions"
                                        :content="$t('components.DatasetProfiler.hygiene.keep_tooltip', { column: col.original })"
                                        placement="bottom"
                                        :open-delay="100"
                                    >
                                        <button
                                            type="button"
                                            class="hp-dismiss"
                                            :aria-label="$t('components.DatasetProfiler.hygiene.keep_aria', { column: col.original })"
                                            @click="dismissFlaggedColumn(col.position)"
                                        >
                                            &times;
                                        </button>
                                    </el-tooltip>
                                </span>
                            </el-tooltip>
                        </div>
                        <div class="hygiene-footer-links">
                            <el-button
                                v-if="unDismissedFlaggedColumns.length > flaggedInitialLimit"
                                size="mini"
                                type="text"
                                @click="showAllFlagged = !showAllFlagged"
                            >
                                {{ showAllFlagged ? $t("components.DatasetProfiler.hygiene.show_fewer") : $t("components.DatasetProfiler.hygiene.more_flagged", { count: unDismissedFlaggedColumns.length - flaggedInitialLimit }) }}
                            </el-button>
                            <el-button
                                v-if="dismissedFlagCount > 0"
                                size="mini"
                                type="text"
                                @click="resetDismissedFlags"
                            >
                                {{ $t("components.DatasetProfiler.hygiene.restore_dismissed", { count: dismissedFlagCount }) }}
                            </el-button>
                        </div>
                    </div>
                </div>

                <div class="hygiene-panel preprocess-panel">
                    <div class="panel-head">
                        <div class="panel-title-wrap">
                            <i class="el-icon-magic-stick panel-icon is-indigo" aria-hidden="true"></i>
                            <h4 class="panel-title">{{ $t("components.DatasetProfiler.preprocess.title") }}</h4>
                        </div>
                        <el-button
                            v-if="showAnalysisActions && recommendedPreProcess.methods.length > 0"
                            size="mini"
                            :type="isRecommendedPreProcessApplied ? 'success' : 'primary'"
                            plain
                            round
                            :icon="isRecommendedPreProcessApplied ? 'el-icon-check' : 'el-icon-finished'"
                            :disabled="isRecommendedPreProcessApplied"
                            @click="emitApplyPreprocess"
                        >
                            {{ isRecommendedPreProcessApplied ? $t("components.DatasetProfiler.compact.applied") : $t("components.DatasetProfiler.preprocess.apply_recommended") }}
                        </el-button>
                    </div>
                    <p class="preprocess-rationale">{{ recommendedPreProcess.rationale }}</p>
                    <div class="preprocess-chips">
                        <el-tooltip
                            v-for="item in recommendedPreProcess.details"
                            :key="'rec_' + item.method"
                            :content="item.reason"
                            placement="top"
                        >
                            <span class="rec-method-chip">
                                <span class="rec-method-code">{{ item.method }}</span>
                                <span class="rec-method-hint">{{ item.shortLabel }}</span>
                            </span>
                        </el-tooltip>
                    </div>
                    <div v-if="assaySuggestions.length > 0" class="assay-cues-row">
                        <span class="assay-cues-label">{{ $t("components.DatasetProfiler.preprocess.assay_detected") }}</span>
                        <el-tooltip
                            v-for="asg in assaySuggestions"
                            :key="'full_asg_' + asg.key"
                            :content="asg.reason"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                @click="emitApplyAssayMethods(asg.methods)"
                            >
                                {{ asg.label }}: {{ asg.methods.join(" + ") }}
                            </el-button>
                        </el-tooltip>
                    </div>
                </div>
            </section>

            <!-- 4. SEARCHABLE COLUMN HEALTH TABLE (paginated 25/page for wide omics CSVs) -->
            <section class="profiler-section">
                <div class="table-toolbar">
                    <div class="table-toolbar-left">
                        <h4 class="section-title">{{ $t("components.DatasetProfiler.table.title") }}</h4>
                        <div class="filter-pills" role="group" :aria-label="$t('components.DatasetProfiler.table.filter_aria')">
                            <button
                                v-for="tab in typeFilterTabs"
                                :key="tab.key"
                                type="button"
                                class="filter-pill-btn"
                                :class="{ 'is-active': typeFilter === tab.key }"
                                @click="setTypeFilter(tab.key)"
                            >
                                <span>{{ tab.label }}</span>
                                <span class="filter-pill-count tabular-num">{{ formatCount(tab.count) }}</span>
                            </button>
                        </div>
                    </div>
                    <div class="table-toolbar-right">
                        <el-input
                            v-model="searchInput"
                            size="mini"
                            clearable
                            prefix-icon="el-icon-search"
                            :placeholder="$t('components.DatasetProfiler.table.search_placeholder')"
                            class="column-search-input"
                            @input="handleSearchInput"
                            @clear="handleSearchClear"
                        ></el-input>
                    </div>
                </div>

                <div class="profiler-table-wrap">
                    <el-table
                        :data="pagedColumns"
                        size="mini"
                        class="profiler-el-table"
                        :row-key="getColumnRowKey"
                        :empty-text="$t('components.DatasetProfiler.table.empty')"
                    >
                        <el-table-column label="#" width="64" align="right">
                            <template slot-scope="scope">
                                <span class="col-pos-cell tabular-num">{{ scope.row.position }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_column')" min-width="180">
                            <template slot-scope="scope">
                                <div class="col-name-cell">
                                    <span class="col-original-name" :title="scope.row.original">{{ scope.row.original }}</span>
                                </div>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_type')" width="110">
                            <template slot-scope="scope">
                                <span class="type-pill" :class="'is-' + scope.row.typeBadgeKey">
                                    {{ scope.row.typeBadgeLabel }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_unique')" width="88" align="right">
                            <template slot-scope="scope">
                                <span class="tabular-num col-num-cell">
                                    {{ scope.row.uniqueCount !== null ? formatCount(scope.row.uniqueCount) : "—" }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_missing_pct')" width="136">
                            <template slot-scope="scope">
                                <div class="na-cell">
                                    <div class="na-mini-track">
                                        <div
                                            class="na-mini-fill"
                                            :class="getNaBarClass(scope.row.naRatio * 100)"
                                            :style="{ width: clampPct(scope.row.naRatio * 100) + '%' }"
                                        ></div>
                                    </div>
                                    <span class="na-cell-pct tabular-num">{{ formatPct(scope.row.naRatio * 100) }}</span>
                                </div>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_range_split')" min-width="210">
                            <template slot-scope="scope">
                                <div v-if="scope.row.topLevels.length > 0 && (scope.row.isBinary || !scope.row.isNumeric || scope.row.uniqueCount <= 12)" class="split-cell">
                                    <div class="split-micro-bar">
                                        <span
                                            v-for="(lvl, sIdx) in scope.row.topLevels.slice(0, 4)"
                                            :key="sIdx"
                                            class="split-micro-seg"
                                            :style="{ width: Math.max(4, lvl.pct) + '%', backgroundColor: getPaletteColor(sIdx) }"
                                            :title="lvl.label + ': ' + formatCount(lvl.count) + ' (' + formatPct(lvl.pct) + ')'"
                                        ></span>
                                    </div>
                                    <span class="split-micro-text" :title="scope.row.topLevelsSummary">
                                        {{ scope.row.topLevelsSummary }}
                                    </span>
                                </div>
                                <div v-else-if="scope.row.hasNumericRange" class="range-cell tabular-num">
                                    <span>{{ formatNumber(scope.row.minVal) }}</span>
                                    <span class="range-sep">&middot;</span>
                                    <el-tooltip :content="$t('components.DatasetProfiler.table.median_tooltip')" placement="top" :open-delay="120">
                                        <strong>{{ formatNumber(scope.row.medianVal) }}</strong>
                                    </el-tooltip>
                                    <span class="range-sep">&middot;</span>
                                    <span>{{ formatNumber(scope.row.maxVal) }}</span>
                                </div>
                                <span v-else class="col-muted-cell">&mdash;</span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('components.DatasetProfiler.table.col_flags')" width="145">
                            <template slot-scope="scope">
                                <div v-if="scope.row.isIdLike || scope.row.isConstant || scope.row.isHighNa" class="flags-cell">
                                    <span v-if="scope.row.isIdLike" class="flag-badge is-id">{{ $t("components.DatasetProfiler.hygiene.tag_id") }}</span>
                                    <span v-if="scope.row.isConstant" class="flag-badge is-const">{{ $t("components.DatasetProfiler.table.flag_const") }}</span>
                                    <span v-if="scope.row.isHighNa" class="flag-badge is-high-na">{{ $t("components.DatasetProfiler.table.flag_high_na") }}</span>
                                </div>
                                <span v-else class="col-ok-cell">{{ $t("components.DatasetProfiler.table.flag_ok") }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column v-if="showAnalysisActions" :label="$t('components.DatasetProfiler.table.col_action')" width="118" align="right">
                            <template slot-scope="scope">
                                <div class="table-action-btns">
                                    <el-button
                                        v-if="scope.row.uniqueCount >= 2 && scope.row.uniqueCount <= 50"
                                        type="text"
                                        size="mini"
                                        class="tbl-act-link"
                                        @click="emitSelectOutcome(scope.row)"
                                    >
                                        {{ isOutcomeSelected(scope.row.position) ? $t("components.DatasetProfiler.table.action_active") : $t("components.DatasetProfiler.table.action_use") }}
                                    </el-button>
                                    <el-button
                                        v-if="!isOutcomeSelected(scope.row.position)"
                                        type="text"
                                        size="mini"
                                        class="tbl-act-link is-muted"
                                        :disabled="isColumnExcluded(scope.row.position)"
                                        @click="emitExcludeSingle(scope.row)"
                                    >
                                        {{ isColumnExcluded(scope.row.position) ? $t("components.DatasetProfiler.table.action_excluded") : $t("components.DatasetProfiler.table.action_exclude") }}
                                    </el-button>
                                </div>
                            </template>
                        </el-table-column>
                    </el-table>
                </div>

                <div v-if="filteredColumns.length > 25" class="profiler-pagination">
                    <el-pagination
                        background
                        small
                        :current-page.sync="currentPage"
                        :page-size.sync="pageSize"
                        :page-sizes="[25, 50, 100]"
                        :total="filteredColumns.length"
                        :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                        @size-change="handlePageSizeChange"
                    ></el-pagination>
                </div>
            </section>
        </div>
    </div>
</template>

<script>
const PANDORA_PALETTE = [
    "#2563eb",
    "#dc2626",
    "#059669",
    "#d97706",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#4f46e5",
    "#65a30d",
    "#ea580c",
    "#0d9488",
    "#64748b",
];
import responsiveMixin from "@/utils/responsiveMixin";
import VirtualList from "@/components/VirtualList";

var ID_COL_NAME_RE = /^(sample|patient|subject|case|row|record|donor)?[_\-. ]?id$/i;
var DECIMAL_LABEL_RE = /\.\d+/;
var FLAGGED_PILL_INITIAL_LIMIT = 24;
var FLAGGED_VIRTUAL_THRESHOLD = 72;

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

function toArr(v) {
    if (Array.isArray(v)) {
        return v;
    }
    if (v !== null && typeof v !== "undefined") {
        return [v];
    }
    return [];
}

function toFiniteNumber(v) {
    if (v === null || typeof v === "undefined" || v === "" || typeof v === "boolean") {
        return null;
    }
    var n = Number(v);
    return isFinite(n) ? n : null;
}

function normalizeTopLevels(rawLevels, blankLabel, emptyLabel) {
    var list = toArr(rawLevels);
    var cleaned = [];
    var sumCount = 0;
    var sumRawPct = 0;

    for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || typeof item !== "object") {
            continue;
        }
        var label = item.label !== null && typeof item.label !== "undefined" ? String(item.label) : blankLabel;
        var count = toFiniteNumber(item.count);
        var pct = toFiniteNumber(item.pct);
        if (count !== null && count >= 0) {
            sumCount += count;
        }
        if (pct !== null && pct >= 0) {
            sumRawPct += pct;
        }
        cleaned.push({
            label: label === "" ? emptyLabel : label,
            count: count !== null ? count : 0,
            rawPct: pct,
        });
    }

    if (cleaned.length === 0) {
        return [];
    }

    // Determine whether backend pct is 0..1 fraction or 0..100 percentage
    var isFraction = false;
    if (sumRawPct > 0 && sumRawPct <= 1.05) {
        var anyGtOne = cleaned.some(function (c) {
            return c.rawPct !== null && c.rawPct > 1;
        });
        if (!anyGtOne) {
            if (sumCount > 0) {
                var firstWithPct = cleaned[0];
                if (firstWithPct.rawPct !== null) {
                    var ratio = firstWithPct.count / sumCount;
                    isFraction = Math.abs(firstWithPct.rawPct - ratio) <= Math.abs(firstWithPct.rawPct - ratio * 100);
                }
            } else {
                isFraction = true;
            }
        }
    }

    return cleaned.map(function (c) {
        var pctVal = 0;
        if (c.rawPct !== null) {
            pctVal = isFraction ? c.rawPct * 100 : c.rawPct;
        } else if (sumCount > 0) {
            pctVal = (c.count / sumCount) * 100;
        }
        return {
            label: c.label,
            count: c.count,
            pct: Math.max(0, Math.min(100, pctVal)),
        };
    });
}

function unwrapSummaryObject(raw) {
    if (!raw) {
        return null;
    }
    if (Array.isArray(raw)) {
        if (raw.length === 1 && raw[0] && typeof raw[0] === "object") {
            return raw[0];
        }
        return null;
    }
    if (typeof raw === "object") {
        var keys = Object.keys(raw);
        return keys.length > 0 ? raw : null;
    }
    return null;
}

export default {
    name: "DatasetProfiler",
    components: {
        VirtualList: VirtualList,
    },
    mixins: [responsiveMixin],
    props: {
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
        fileName: {
            type: String,
            default: "",
        },
        loading: {
            type: Boolean,
            default: false,
        },
        errorMessage: {
            type: String,
            default: "",
        },
        compact: {
            type: Boolean,
            default: false,
        },
        showAnalysisActions: {
            type: Boolean,
            default: false,
        },
        showWorkspaceActions: {
            type: Boolean,
            default: false,
        },
        showCleanAction: {
            type: Boolean,
            default: false,
        },
        selectedOutcomePositions: {
            type: Array,
            default: function () {
                return [];
            },
        },
        excludedPositions: {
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
        defaultExpanded: {
            type: Boolean,
            default: true,
        },
    },
    data() {
        return {
            isCompactCollapsed: !this.defaultExpanded,
            showFullInline: false,
            candidatesDisplayLimit: 6,
            showAllFlagged: false,
            flaggedInitialLimit: FLAGGED_PILL_INITIAL_LIMIT,
            searchInput: "",
            searchQuery: "",
            typeFilter: "all",
            currentPage: 1,
            pageSize: 25,
            dismissedPositions: {},
        };
    },
    created() {
        this._searchTimer = null;
    },
    beforeDestroy() {
        if (this._searchTimer) {
            clearTimeout(this._searchTimer);
            this._searchTimer = null;
        }
    },
    computed: {
        palette() {
            return Array.isArray(PANDORA_PALETTE) && PANDORA_PALETTE.length > 0 ? PANDORA_PALETTE : FALLBACK_PALETTE;
        },
        rawSummaryObj() {
            return unwrapSummaryObject(this.summary);
        },
        selectedOutcomePosMap() {
            var map = Object.create(null);
            var list = Array.isArray(this.selectedOutcomePositions) ? this.selectedOutcomePositions : [];
            for (var i = 0; i < list.length; i++) {
                map[String(list[i])] = true;
            }
            return map;
        },
        excludedPosMap() {
            var map = Object.create(null);
            var list = Array.isArray(this.excludedPositions) ? this.excludedPositions : [];
            for (var i = 0; i < list.length; i++) {
                map[String(list[i])] = true;
            }
            return map;
        },
        /** Single-pass normalization & summary stats so wide omics CSVs (30k+ cols) stay fast */
        profileBundle() {
            var rawCols = Array.isArray(this.columns) ? this.columns : [];
            var rawSum = this.rawSummaryObj;
            var knownTotalRows = rawSum ? toFiniteNumber(rawSum.total_rows) : null;

            // Hoist i18n lookups outside the 30k-column loop
            var lblCategorical = this.$t("components.DatasetProfiler.types.categorical");
            var lblConstant = this.$t("components.DatasetProfiler.types.constant");
            var lblTextId = this.$t("components.DatasetProfiler.types.text_id");
            var lblBinary = this.$t("components.DatasetProfiler.types.binary");
            var lblInteger = this.$t("components.DatasetProfiler.types.integer");
            var lblNumeric = this.$t("components.DatasetProfiler.types.numeric");
            var lblDate = this.$t("components.DatasetProfiler.types.date");
            var lblBlankValue = this.$t("components.DatasetProfiler.table.blank_value");
            var lblEmptyValue = this.$t("components.DatasetProfiler.table.empty_value");

            var normalized = [];
            var numCount = 0;
            var catCount = 0;
            var binCount = 0;
            var catOrBinCount = 0;
            var idCount = 0;
            var constCount = 0;
            var highNaCount = 0;
            var colsWithAnyNa = 0;
            var naRatioSum = 0;
            var naRatioMeasured = 0;
            var totalNaCells = 0;
            var naCountMeasured = 0;

            var candidates = [];
            var flaggedAll = [];
            var idOrConst = [];

            for (var i = 0; i < rawCols.length; i++) {
                var c = rawCols[i];
                if (!c || typeof c !== "object") {
                    continue;
                }
                var original = c.original !== null && typeof c.original !== "undefined" ? String(c.original) : "";
                var remapped = c.remapped !== null && typeof c.remapped !== "undefined" ? String(c.remapped) : original;
                var position = toFiniteNumber(c.position);
                if (position === null) {
                    position = i + 1;
                }
                var uniqueCount = toFiniteNumber(c.unique_count);
                var naCount = toFiniteNumber(c.na_count);
                var rawNaPct = toFiniteNumber(c.na_percentage);
                var naRatio = 0;
                if (rawNaPct !== null) {
                    naRatio = rawNaPct > 1 ? rawNaPct / 100 : rawNaPct;
                    naRatio = Math.max(0, Math.min(1, naRatio));
                    naRatioSum += naRatio;
                    naRatioMeasured += 1;
                } else if (naCount !== null && knownTotalRows && knownTotalRows > 0) {
                    naRatio = Math.max(0, Math.min(1, naCount / knownTotalRows));
                    naRatioSum += naRatio;
                    naRatioMeasured += 1;
                }
                if (naCount !== null && naCount >= 0) {
                    totalNaCells += naCount;
                    naCountMeasured += 1;
                }
                if (naRatio > 0 || (naCount !== null && naCount > 0)) {
                    colsWithAnyNa += 1;
                }

                var rawType = typeof c.data_type === "string" ? c.data_type.toLowerCase().trim() : "";
                var isNumeric =
                    rawType === "numeric" ||
                    rawType === "integer" ||
                    rawType === "double" ||
                    rawType === "float" ||
                    Number(c.valid_numeric) === 1;
                var isBinary = rawType === "binary" || rawType === "logical" || uniqueCount === 2;

                var typeBadgeKey = "categorical";
                var typeBadgeLabel = lblCategorical;
                if (rawType === "constant") {
                    typeBadgeKey = "constant";
                    typeBadgeLabel = lblConstant;
                } else if (rawType === "text_id") {
                    typeBadgeKey = "text-id";
                    typeBadgeLabel = lblTextId;
                } else if (isBinary) {
                    typeBadgeKey = "binary";
                    typeBadgeLabel = lblBinary;
                } else if (isNumeric) {
                    typeBadgeKey = "numeric";
                    typeBadgeLabel = rawType === "integer" ? lblInteger : lblNumeric;
                } else if (rawType === "date" || rawType === "datetime") {
                    typeBadgeKey = "categorical";
                    typeBadgeLabel = lblDate;
                }

                if (isNumeric) {
                    numCount += 1;
                } else {
                    catCount += 1;
                }
                if (isBinary) {
                    binCount += 1;
                }
                if (!isNumeric || isBinary) {
                    catOrBinCount += 1;
                }

                var isHighNa = naRatio > 0.3;
                var isConstant = false;
                if (typeof c.is_constant === "boolean") {
                    isConstant = c.is_constant;
                } else if (c.is_constant === 1 || c.is_constant === "1") {
                    isConstant = true;
                } else if (c.is_constant === 0 || c.is_constant === "0") {
                    isConstant = false;
                } else if (uniqueCount !== null && uniqueCount <= 1) {
                    isConstant = true;
                } else if (isNumeric && typeof c.valid_zv !== "undefined" && Number(c.valid_zv) === 0) {
                    isConstant = true;
                }

                var isIdLike = false;
                if (typeof c.is_id_like === "boolean") {
                    isIdLike = c.is_id_like;
                } else if (c.is_id_like === 1 || c.is_id_like === "1") {
                    isIdLike = true;
                } else if (c.is_id_like === 0 || c.is_id_like === "0") {
                    isIdLike = false;
                } else if (!isNumeric && knownTotalRows && knownTotalRows >= 15 && uniqueCount !== null && uniqueCount >= knownTotalRows * 0.95) {
                    isIdLike = true;
                } else if (!isBinary && uniqueCount !== null && uniqueCount >= 15 && ID_COL_NAME_RE.test(original.trim())) {
                    isIdLike = true;
                }

                if (isIdLike) {
                    idCount += 1;
                }
                if (isConstant) {
                    constCount += 1;
                }
                if (isHighNa) {
                    highNaCount += 1;
                }

                var hasRawTopLevels =
                    c.top_levels !== null &&
                    typeof c.top_levels !== "undefined" &&
                    (!Array.isArray(c.top_levels) || c.top_levels.length > 0);
                var topLevels = hasRawTopLevels
                    ? normalizeTopLevels(c.top_levels, lblBlankValue, lblEmptyValue)
                    : [];
                var topLevelsSummary = "";
                if (topLevels.length > 0) {
                    var parts = [];
                    var limit = Math.min(2, topLevels.length);
                    for (var t = 0; t < limit; t++) {
                        parts.push(topLevels[t].label + " (" + Math.round(topLevels[t].pct) + "%)");
                    }
                    if (topLevels.length > 2) {
                        parts.push("+" + (topLevels.length - 2));
                    }
                    topLevelsSummary = parts.join(", ");
                }

                var minClassCount = toFiniteNumber(c.min_class_count);
                var imbalanceRatio = toFiniteNumber(c.imbalance_ratio);
                if (topLevels.length >= 2) {
                    var minC = Infinity;
                    var maxC = -Infinity;
                    for (var k = 0; k < topLevels.length; k++) {
                        if (topLevels[k].count < minC) {
                            minC = topLevels[k].count;
                        }
                        if (topLevels[k].count > maxC) {
                            maxC = topLevels[k].count;
                        }
                    }
                    if (minClassCount === null && isFinite(minC)) {
                        minClassCount = minC;
                    }
                    if (imbalanceRatio === null && isFinite(minC) && minC > 0 && isFinite(maxC)) {
                        imbalanceRatio = maxC / minC;
                    }
                }

                var minVal = toFiniteNumber(c.min);
                var medianVal = toFiniteNumber(c.median);
                var maxVal = toFiniteNumber(c.max);
                var hasNumericRange = minVal !== null && maxVal !== null;

                var hasMinorityWarning = minClassCount !== null && minClassCount < 5;
                var hasImbalanceWarning = imbalanceRatio !== null && imbalanceRatio > 3;

                var entry = {
                    raw: c,
                    original: original,
                    originalLower: original.toLowerCase(),
                    remapped: remapped,
                    position: position,
                    posStr: String(position),
                    uniqueCount: uniqueCount,
                    naRatio: naRatio,
                    naCount: naCount,
                    isNumeric: isNumeric,
                    isBinary: isBinary,
                    typeBadgeKey: typeBadgeKey,
                    typeBadgeLabel: typeBadgeLabel,
                    isIdLike: isIdLike,
                    isConstant: isConstant,
                    isHighNa: isHighNa,
                    isFlagged: Boolean(isIdLike || isConstant || isHighNa),
                    minVal: minVal,
                    medianVal: medianVal !== null ? medianVal : minVal,
                    maxVal: maxVal,
                    hasNumericRange: hasNumericRange,
                    topLevels: topLevels,
                    topLevelsSummary: topLevelsSummary,
                    minClassCount: minClassCount,
                    imbalanceRatio: imbalanceRatio,
                    hasMinorityWarning: hasMinorityWarning,
                    hasImbalanceWarning: hasImbalanceWarning,
                };

                normalized.push(entry);

                if (entry.isFlagged) {
                    flaggedAll.push(entry);
                }
                if (isIdLike || isConstant) {
                    idOrConst.push(entry);
                }

                var isSparseFloat = false;
                if (entry.isNumeric && naRatio > 0.5 && topLevels.length > 0) {
                    for (var sf = 0; sf < topLevels.length; sf++) {
                        if (topLevels[sf] && typeof topLevels[sf].label === "string" && DECIMAL_LABEL_RE.test(topLevels[sf].label)) {
                            isSparseFloat = true;
                            break;
                        }
                    }
                }

                if (
                    uniqueCount !== null &&
                    uniqueCount >= 2 &&
                    uniqueCount <= 12 &&
                    !isIdLike &&
                    !isConstant &&
                    !isSparseFloat &&
                    naRatio < 1
                ) {
                    candidates.push(entry);
                }
            }

            // Sort table default order by column position ascending
            normalized.sort(function (a, b) {
                return a.position - b.position;
            });

            // Sort candidates: binary & balanced first, then other binary, then balanced multiclass, fewer classes, lower NA
            candidates.sort(function (a, b) {
                var aBin = a.uniqueCount === 2 ? 0 : 1;
                var bBin = b.uniqueCount === 2 ? 0 : 1;
                var aBal = !a.hasMinorityWarning && !a.hasImbalanceWarning ? 0 : 1;
                var bBal = !b.hasMinorityWarning && !b.hasImbalanceWarning ? 0 : 1;
                var aTier = aBin * 2 + aBal;
                var bTier = bBin * 2 + bBal;
                if (aTier !== bTier) {
                    return aTier - bTier;
                }
                // Prefer non-numeric / categorical labels slightly over arbitrary low-int numerics at same tier
                var aCat = a.isNumeric ? 1 : 0;
                var bCat = b.isNumeric ? 1 : 0;
                if (aCat !== bCat) {
                    return aCat - bCat;
                }
                if (a.uniqueCount !== b.uniqueCount) {
                    return a.uniqueCount - b.uniqueCount;
                }
                if (Math.abs(a.naRatio - b.naRatio) > 0.001) {
                    return a.naRatio - b.naRatio;
                }
                return a.position - b.position;
            });

            // Resolve summary metrics with graceful client-side fallbacks
            var totalCols = rawSum && toFiniteNumber(rawSum.total_cols) !== null ? toFiniteNumber(rawSum.total_cols) : normalized.length;
            var totalRows = knownTotalRows !== null ? knownTotalRows : 0;

            var completeRows = rawSum ? toFiniteNumber(rawSum.complete_rows) : null;
            var rawCompletePct = rawSum ? toFiniteNumber(rawSum.complete_rows_pct) : null;
            var completeRowsPct = null;
            if (completeRows !== null && totalRows > 0) {
                completeRowsPct = (completeRows / totalRows) * 100;
            } else if (rawCompletePct !== null) {
                completeRowsPct = rawCompletePct <= 1 && rawCompletePct > 0 ? rawCompletePct * 100 : rawCompletePct;
            } else if (colsWithAnyNa === 0 && normalized.length > 0 && totalRows > 0) {
                completeRowsPct = 100;
                completeRows = totalRows;
            }

            var meanColNaPct = naRatioMeasured > 0 ? (naRatioSum / naRatioMeasured) * 100 : 0;
            var rawOverallNa = rawSum ? toFiniteNumber(rawSum.overall_na_pct) : null;
            var overallNaPct = meanColNaPct;
            if (naCountMeasured === normalized.length && normalized.length > 0 && totalRows > 0) {
                overallNaPct = (totalNaCells / (totalRows * totalCols)) * 100;
            } else if (rawOverallNa !== null) {
                if (rawOverallNa === 0) {
                    overallNaPct = 0;
                } else if (rawOverallNa <= 1 && meanColNaPct > 0) {
                    overallNaPct = Math.abs(rawOverallNa * 100 - meanColNaPct) <= Math.abs(rawOverallNa - meanColNaPct)
                        ? rawOverallNa * 100
                        : rawOverallNa;
                } else if (rawOverallNa > 1) {
                    overallNaPct = rawOverallNa;
                } else {
                    overallNaPct = rawOverallNa * 100;
                }
            }

            var resolvedNum = rawSum && toFiniteNumber(rawSum.numeric_cols) !== null ? toFiniteNumber(rawSum.numeric_cols) : numCount;
            var resolvedCat = rawSum && toFiniteNumber(rawSum.categorical_cols) !== null ? toFiniteNumber(rawSum.categorical_cols) : catCount;
            var resolvedBin = rawSum && toFiniteNumber(rawSum.binary_cols) !== null ? toFiniteNumber(rawSum.binary_cols) : binCount;
            var resolvedId = rawSum && toFiniteNumber(rawSum.id_like_cols) !== null ? toFiniteNumber(rawSum.id_like_cols) : idCount;
            var resolvedConst = rawSum && toFiniteNumber(rawSum.zero_variance_cols) !== null ? toFiniteNumber(rawSum.zero_variance_cols) : constCount;
            var resolvedHighNa = rawSum && toFiniteNumber(rawSum.high_na_cols) !== null ? toFiniteNumber(rawSum.high_na_cols) : highNaCount;

            var ratio = rawSum ? toFiniteNumber(rawSum.sample_feature_ratio) : null;
            if (ratio === null && totalRows > 0 && totalCols > 0) {
                ratio = totalRows / totalCols;
            }
            var isHighDim = false;
            if (rawSum && typeof rawSum.is_high_dimensional === "boolean") {
                isHighDim = rawSum.is_high_dimensional;
            } else if (totalRows > 0 && totalCols > totalRows) {
                isHighDim = true;
            }

            return {
                columns: normalized,
                candidates: candidates,
                flaggedAll: flaggedAll,
                idOrConst: idOrConst,
                colsWithAnyNa: colsWithAnyNa,
                counts: {
                    all: normalized.length,
                    numeric: numCount,
                    catOrBin: catOrBinCount,
                    flagged: flaggedAll.length,
                },
                summary: {
                    total_rows: totalRows,
                    total_cols: totalCols,
                    numeric_cols: resolvedNum,
                    categorical_cols: resolvedCat,
                    binary_cols: resolvedBin,
                    id_like_cols: resolvedId,
                    zero_variance_cols: resolvedConst,
                    high_na_cols: resolvedHighNa,
                    overall_na_pct: Math.max(0, Math.min(100, overallNaPct)),
                    complete_rows: completeRows,
                    complete_rows_pct: completeRowsPct !== null ? Math.max(0, Math.min(100, completeRowsPct)) : null,
                    sample_feature_ratio: ratio,
                    is_high_dimensional: isHighDim,
                },
            };
        },
        normalizedColumns() {
            return this.profileBundle.columns;
        },
        resolvedSummary() {
            return this.profileBundle.summary;
        },
        candidateTargets() {
            return this.profileBundle.candidates;
        },
        visibleCandidates() {
            return this.candidateTargets.slice(0, this.candidatesDisplayLimit);
        },
        topCompactCandidates() {
            return this.candidateTargets.slice(0, 4);
        },
        allFlaggedColumns() {
            return this.profileBundle.flaggedAll;
        },
        idOrConstantColumns() {
            return this.profileBundle.idOrConst;
        },
        unexcludedIdOrConstantColumns() {
            var excluded = this.excludedPosMap;
            var selectedOut = this.selectedOutcomePosMap;
            return this.idOrConstantColumns.filter(function (c) {
                var key = String(c.position);
                return !excluded[key] && !selectedOut[key];
            });
        },
        unDismissedFlaggedColumns() {
            var dismissed = this.dismissedPositions;
            return this.allFlaggedColumns.filter(function (c) {
                return !dismissed[String(c.position)];
            });
        },
        useVirtualizedFlaggedList() {
            return this.showAllFlagged && this.unDismissedFlaggedColumns.length > FLAGGED_VIRTUAL_THRESHOLD;
        },
        visibleFlaggedColumns() {
            if (this.showAllFlagged) {
                return this.unDismissedFlaggedColumns.slice(0, FLAGGED_VIRTUAL_THRESHOLD);
            }
            return this.unDismissedFlaggedColumns.slice(0, this.flaggedInitialLimit);
        },
        activePendingExcludeColumns() {
            var excluded = this.excludedPosMap;
            var selectedOut = this.selectedOutcomePosMap;
            return this.unDismissedFlaggedColumns.filter(function (c) {
                var key = String(c.position);
                return !excluded[key] && !selectedOut[key];
            });
        },
        dismissedFlagCount() {
            return Object.keys(this.dismissedPositions).length;
        },
        colsWithAnyNaCount() {
            return this.profileBundle.colsWithAnyNa;
        },
        totalFlaggedCount() {
            return this.allFlaggedColumns.length;
        },
        numericSharePct() {
            var tot = (this.resolvedSummary.numeric_cols || 0) + (this.resolvedSummary.categorical_cols || 0);
            if (tot <= 0) {
                return 0;
            }
            return Math.round(((this.resolvedSummary.numeric_cols || 0) / tot) * 100);
        },
        naPillClass() {
            var p = this.resolvedSummary.overall_na_pct || 0;
            if (p <= 0.01) {
                return "kpi-pill-emerald";
            }
            if (p < 5) {
                return "kpi-pill-blue";
            }
            if (p < 20) {
                return "kpi-pill-amber";
            }
            return "kpi-pill-rose";
        },
        naBarClass() {
            return this.getNaBarClass(this.resolvedSummary.overall_na_pct || 0);
        },
        naValueClass() {
            var p = this.resolvedSummary.overall_na_pct || 0;
            if (p <= 0.01) {
                return "is-emerald";
            }
            if (p >= 20) {
                return "is-rose";
            }
            if (p >= 5) {
                return "is-amber";
            }
            return "";
        },
        completeBarClass() {
            var p = this.resolvedSummary.complete_rows_pct;
            if (p === null) {
                return "fill-slate";
            }
            if (p >= 95) {
                return "fill-emerald";
            }
            if (p >= 75) {
                return "fill-blue";
            }
            if (p >= 50) {
                return "fill-amber";
            }
            return "fill-rose";
        },
        recommendedPreProcess() {
            var s = this.resolvedSummary;
            var methods = [];
            var details = [];
            var reasons = [];

            if (s.overall_na_pct > 0 || this.colsWithAnyNaCount > 0) {
                methods.push("medianImpute");
                details.push({
                    method: "medianImpute",
                    shortLabel: this.$t("components.DatasetProfiler.preprocess.median_impute_short"),
                    reason: this.$t("components.DatasetProfiler.preprocess.median_impute_reason"),
                });
                reasons.push(this.$t("components.DatasetProfiler.preprocess.median_impute_summary", { pct: this.formatPct(s.overall_na_pct) }));
            }
            if (s.zero_variance_cols > 0) {
                methods.push("zv");
                details.push({
                    method: "zv",
                    shortLabel: this.$t("components.DatasetProfiler.preprocess.zv_short"),
                    reason: this.$t("components.DatasetProfiler.preprocess.zv_reason"),
                });
                reasons.push(this.$tc("components.DatasetProfiler.preprocess.zv_summary", s.zero_variance_cols, { count: s.zero_variance_cols }));
            }
            if (s.is_high_dimensional) {
                methods.push("nzv");
                details.push({
                    method: "nzv",
                    shortLabel: this.$t("components.DatasetProfiler.preprocess.nzv_short"),
                    reason: this.$t("components.DatasetProfiler.preprocess.nzv_reason"),
                });
                reasons.push(this.$t("components.DatasetProfiler.preprocess.nzv_summary"));
            }
            if (s.numeric_cols > 0 || methods.length === 0) {
                methods.push("center");
                details.push({
                    method: "center",
                    shortLabel: this.$t("components.DatasetProfiler.preprocess.center_short"),
                    reason: this.$t("components.DatasetProfiler.preprocess.center_reason"),
                });
                methods.push("scale");
                details.push({
                    method: "scale",
                    shortLabel: this.$t("components.DatasetProfiler.preprocess.scale_short"),
                    reason: this.$t("components.DatasetProfiler.preprocess.scale_reason"),
                });
            }

            var rationale = reasons.length > 0
                ? this.$t("components.DatasetProfiler.preprocess.rationale_tailored", { reasons: reasons.join(", ") })
                : this.$t("components.DatasetProfiler.preprocess.rationale_clean");

            return {
                methods: methods,
                details: details,
                rationale: rationale,
            };
        },
        isRecommendedPreProcessApplied() {
            var current = Array.isArray(this.currentPreProcess) ? this.currentPreProcess : [];
            var rec = this.recommendedPreProcess.methods;
            if (rec.length === 0 || current.length !== rec.length) {
                return false;
            }
            for (var i = 0; i < rec.length; i++) {
                if (current.indexOf(rec[i]) === -1) {
                    return false;
                }
            }
            return true;
        },
        assaySuggestions() {
            var cols = Array.isArray(this.normalizedColumns) ? this.normalizedColumns : [];
            var numericCols = [];
            for (var i = 0; i < cols.length; i++) {
                var c = cols[i];
                if (c && c.isNumeric && !c.isIdLike && !c.isConstant && !c.isBinary && c.hasNumericRange) {
                    numericCols.push(c);
                }
            }
            if (numericCols.length < 3) {
                return [];
            }
            var nonNegCount = 0;
            var highDynamicCount = 0;
            var moderateDynamicCount = 0;
            var unitFractionCount = 0;
            var pctFractionCount = 0;
            for (var j = 0; j < numericCols.length; j++) {
                var nc = numericCols[j];
                if (nc.minVal >= 0) {
                    nonNegCount += 1;
                    if (nc.maxVal > 10000) {
                        highDynamicCount += 1;
                    } else if (nc.maxVal > 100) {
                        moderateDynamicCount += 1;
                    }
                    if (nc.maxVal <= 1.05) {
                        unitFractionCount += 1;
                    } else if (nc.maxVal <= 100.5) {
                        pctFractionCount += 1;
                    }
                }
            }
            var total = numericCols.length;
            var hasNa = (this.resolvedSummary && this.resolvedSummary.overall_na_pct > 0) || this.colsWithAnyNaCount > 0;
            var out = [];
            if (nonNegCount / total >= 0.85 && (unitFractionCount / total >= 0.7 || pctFractionCount / total >= 0.7)) {
                out.push({
                    key: "compositional",
                    label: this.$t("components.DatasetProfiler.assay.compositional_label"),
                    methods: (hasNa ? ["medianImpute"] : []).concat(["clr", "center", "scale", "zv"]),
                    reason: this.$t("components.DatasetProfiler.assay.compositional_reason")
                });
            }
            if (nonNegCount / total >= 0.85 && highDynamicCount >= 2) {
                out.push({
                    key: "flow",
                    label: this.$t("components.DatasetProfiler.assay.flow_label"),
                    methods: (hasNa ? ["medianImpute"] : []).concat(["asinh150", "pareto", "zv", "nzv"]),
                    reason: this.$t("components.DatasetProfiler.assay.flow_reason")
                });
                out.push({
                    key: "cytokine",
                    label: this.$t("components.DatasetProfiler.assay.cytokine_label"),
                    methods: (hasNa ? ["medianImpute"] : []).concat(["log2_lod", "center", "scale", "zv"]),
                    reason: this.$t("components.DatasetProfiler.assay.cytokine_reason")
                });
            } else if (nonNegCount / total >= 0.85 && moderateDynamicCount >= 2) {
                out.push({
                    key: "cytof",
                    label: this.$t("components.DatasetProfiler.assay.cytof_label"),
                    methods: (hasNa ? ["medianImpute"] : []).concat(["asinh5", "pareto", "zv", "nzv"]),
                    reason: this.$t("components.DatasetProfiler.assay.cytof_reason")
                });
            }
            return out;
        },
        typeFilterTabs() {
            var c = this.profileBundle.counts;
            return [
                { key: "all", label: this.$t("components.DatasetProfiler.table.filter_all"), count: c.all },
                { key: "numeric", label: this.$t("components.DatasetProfiler.table.filter_numeric"), count: c.numeric },
                { key: "categorical", label: this.$t("components.DatasetProfiler.table.filter_cat_bin"), count: c.catOrBin },
                { key: "flagged", label: this.$t("components.DatasetProfiler.table.filter_flagged"), count: c.flagged },
            ];
        },
        filteredColumns() {
            var list = this.normalizedColumns;
            var filter = this.typeFilter;
            var q = this.searchQuery ? this.searchQuery.toLowerCase().trim() : "";

            if (filter === "all" && !q) {
                return list;
            }

            var out = [];
            for (var i = 0; i < list.length; i++) {
                var col = list[i];
                if (filter === "numeric" && !col.isNumeric) {
                    continue;
                }
                if (filter === "categorical" && col.isNumeric && !col.isBinary) {
                    continue;
                }
                if (filter === "flagged" && !col.isFlagged) {
                    continue;
                }
                if (q && col.originalLower.indexOf(q) === -1 && col.posStr !== q && ("#" + col.posStr) !== q) {
                    continue;
                }
                out.push(col);
            }
            return out;
        },
        pagedColumns() {
            var start = (this.currentPage - 1) * this.pageSize;
            return this.filteredColumns.slice(start, start + this.pageSize);
        },
    },
    watch: {
        columns() {
            this.currentPage = 1;
            this.candidatesDisplayLimit = 6;
            this.showAllFlagged = false;
            this.dismissedPositions = {};
        },
        fileName() {
            // Reset collapse state only when switching datasets, never mid-interaction while clicking chips
            this.isCompactCollapsed = !this.defaultExpanded;
            this.showFullInline = false;
        },
    },
    methods: {
        toggleCompactCollapsed() {
            this.isCompactCollapsed = !this.isCompactCollapsed;
            if (this.isCompactCollapsed) {
                this.showFullInline = false;
            }
        },
        toggleFullInline() {
            this.showFullInline = !this.showFullInline;
            if (this.showFullInline) {
                this.isCompactCollapsed = false;
            }
        },
        expandCandidates() {
            this.candidatesDisplayLimit = Math.min(this.candidateTargets.length, this.candidatesDisplayLimit + 24);
        },
        collapseCandidates() {
            this.candidatesDisplayLimit = 6;
        },
        getPaletteColor(idx) {
            return this.palette[idx % this.palette.length];
        },
        getColumnRowKey(row) {
            return row.position + "_" + row.remapped;
        },
        isOutcomeSelected(position) {
            return Boolean(this.selectedOutcomePosMap[String(position)]);
        },
        isColumnExcluded(position) {
            return Boolean(this.excludedPosMap[String(position)]);
        },
        setTypeFilter(key) {
            this.typeFilter = key;
            this.currentPage = 1;
        },
        handleSearchInput(val) {
            if (this._searchTimer) {
                clearTimeout(this._searchTimer);
            }
            var self = this;
            this._searchTimer = setTimeout(function () {
                self.searchQuery = val || "";
                self.currentPage = 1;
            }, 120);
        },
        handleSearchClear() {
            if (this._searchTimer) {
                clearTimeout(this._searchTimer);
            }
            this.searchQuery = "";
            this.currentPage = 1;
        },
        handlePageSizeChange() {
            this.currentPage = 1;
        },
        dismissFlaggedColumn(position) {
            this.$set(this.dismissedPositions, String(position), true);
        },
        resetDismissedFlags() {
            this.dismissedPositions = {};
        },
        buildEmitCol(entry) {
            return Object.assign({}, entry.raw, {
                original: entry.original,
                remapped: entry.remapped,
                position: entry.position,
                unique_count: entry.uniqueCount,
            });
        },
        emitSelectOutcome(entry) {
            this.$emit("select-outcome", this.buildEmitCol(entry));
        },
        emitOpenAnalysis(entry) {
            this.$emit("open-analysis", entry ? this.buildEmitCol(entry) : null);
        },
        emitExcludeIdOrConstant() {
            var self = this;
            var payload = this.unexcludedIdOrConstantColumns.map(function (c) {
                return self.buildEmitCol(c);
            });
            if (payload.length > 0) {
                this.$emit("exclude-columns", payload);
            }
        },
        emitExcludePendingFlagged() {
            var self = this;
            var payload = this.activePendingExcludeColumns.map(function (c) {
                return self.buildEmitCol(c);
            });
            if (payload.length > 0) {
                this.$emit("exclude-columns", payload);
            }
        },
        emitExcludeSingle(entry) {
            this.$emit("exclude-columns", [this.buildEmitCol(entry)]);
        },
        emitApplyPreprocess() {
            this.$emit("apply-preprocess", this.recommendedPreProcess.methods.slice());
        },
        emitApplyAssayMethods(methods) {
            if (Array.isArray(methods) && methods.length > 0) {
                this.$emit("apply-preprocess", methods.slice());
            }
        },
        getPrimaryFlagLabel(col) {
            if (col.isIdLike) {
                return this.$t("components.DatasetProfiler.hygiene.tag_id");
            }
            if (col.isConstant) {
                return this.$t("components.DatasetProfiler.hygiene.tag_const");
            }
            return this.$t("components.DatasetProfiler.hygiene.tag_high_na");
        },
        getFlagPillClass(col) {
            if (col.isHighNa && !col.isIdLike && !col.isConstant) {
                return "is-high-na";
            }
            if (col.isConstant && !col.isIdLike) {
                return "is-const";
            }
            return "is-id";
        },
        getFlagTooltip(col) {
            var tags = [];
            if (col.isIdLike) {
                tags.push(this.$t("components.DatasetProfiler.hygiene.reason_id"));
            }
            if (col.isConstant) {
                tags.push(this.$t("components.DatasetProfiler.hygiene.reason_const"));
            }
            if (col.isHighNa) {
                tags.push(this.$t("components.DatasetProfiler.hygiene.reason_high_na", { pct: this.formatPct(col.naRatio * 100) }));
            }
            return this.$t("components.DatasetProfiler.hygiene.tooltip_format", {
                column: col.original,
                position: col.position,
                reasons: tags.join("; "),
            });
        },
        getNaBarClass(pct) {
            if (pct <= 0.01) {
                return "fill-emerald";
            }
            if (pct < 5) {
                return "fill-blue";
            }
            if (pct < 20) {
                return "fill-amber";
            }
            return "fill-rose";
        },
        clampPct(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return 0;
            }
            return Math.max(0, Math.min(100, Number(val)));
        },
        formatCount(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "—";
            }
            return Math.round(Number(val)).toLocaleString();
        },
        formatPct(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "—";
            }
            var n = Number(val);
            if (n === 0) {
                return "0%";
            }
            if (n < 0.1) {
                return "<0.1%";
            }
            if (n >= 99.95) {
                return "100%";
            }
            return n.toFixed(1) + "%";
        },
        formatRatio(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "—";
            }
            var n = Number(val);
            if (n < 0.01) {
                return n.toExponential(1);
            }
            if (n < 10) {
                return n.toFixed(2);
            }
            return n.toFixed(1);
        },
        formatNumber(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "—";
            }
            var n = Number(val);
            var abs = Math.abs(n);
            if (abs === 0) {
                return "0";
            }
            if (abs >= 10000 || abs < 0.001) {
                return n.toExponential(2);
            }
            if (Math.floor(n) === n && abs < 10000) {
                return String(n);
            }
            return n.toFixed(abs >= 100 ? 1 : 2);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-dataset-profiler {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    color: #0f172a;
    font-size: 13px;

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }
}

.tabular-num {
    font-variant-numeric: tabular-nums;
}

/* State cards (loading / error / empty) */
.profiler-state-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 40px 20px;
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;

    &.is-error {
        background: #fef2f2;
        border-color: #fecaca;
        .profiler-state-icon {
            color: #dc2626;
        }
    }

    .profiler-state-spinner,
    .profiler-state-icon {
        font-size: 28px;
        color: #4f46e5;
        margin-bottom: 10px;
    }

    .profiler-state-title {
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }

    .profiler-state-desc {
        margin-top: 4px;
        font-size: 12.5px;
        color: #64748b;
        max-width: 420px;
    }
}

/* Compact Mode Pre-Flight Assistant Banner */
.profiler-compact-banner {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    transition: border-color 0.2s ease;

    &:hover {
        border-color: #cbd5e1;
    }
}

.compact-banner-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 9px 13px;
    cursor: pointer;
    user-select: none;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;

    .is-collapsed & {
        border-bottom-color: transparent;
    }
}

.compact-head-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px 9px;
    min-width: 0;
    flex: 1 1 220px;
}

.compact-badge-icon {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    background: #eef2ff;
    color: #4f46e5;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    flex: 0 0 auto;
}

.compact-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: -0.01em;
}

.compact-kpi-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
}

.kpi-pill {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    border: 1px solid transparent;

    &.kpi-pill-neutral {
        background: #f1f5f9;
        color: #334155;
        border-color: #e2e8f0;
    }
    &.kpi-pill-indigo {
        background: #eef2ff;
        color: #4338ca;
        border-color: #c7d2fe;
    }
    &.kpi-pill-blue {
        background: #eff6ff;
        color: #1d4ed8;
        border-color: #bfdbfe;
    }
    &.kpi-pill-emerald {
        background: #ecfdf5;
        color: #047857;
        border-color: #a7f3d0;
    }
    &.kpi-pill-amber {
        background: #fffbeb;
        color: #b45309;
        border-color: #fde68a;
    }
    &.kpi-pill-rose {
        background: #fef2f2;
        color: #b91c1c;
        border-color: #fecaca;
    }
}

.compact-loading-note {
    font-size: 12px;
    color: #64748b;
}

.compact-error-note {
    font-size: 12px;
    color: #dc2626;
}

.compact-head-right {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
}

.compact-full-toggle {
    padding: 3px 6px;
    font-size: 12px;
    font-weight: 600;
    color: #4f46e5;

    &:hover {
        color: #3730a3;
    }
}

.compact-collapse-btn {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #475569;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
        background: #e2e8f0;
        color: #0f172a;
    }
}

.compact-banner-body {
    padding: 10px 13px;
    display: flex;
    flex-direction: column;
    gap: 9px;
}

.compact-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
}

.compact-row-label {
    font-size: 11.5px;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    flex: 0 0 auto;
}

.compact-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.suggested-response-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    max-width: 100%;
    transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;

    &:hover {
        border-color: #4f46e5;
        background: #eef2ff;
        color: #312e81;
    }

    &.is-selected {
        border-color: #059669;
        background: #ecfdf5;
        color: #065f46;
        box-shadow: 0 0 0 1px rgba(5, 150, 105, 0.2);
    }

    &.has-warning:not(.is-selected) {
        border-color: #fcd34d;
    }

    .chip-check {
        color: #059669;
        font-weight: 700;
    }

    .chip-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 150px;
    }

    .chip-count {
        font-size: 10.5px;
        font-weight: 600;
        color: #64748b;
        background: #f1f5f9;
        padding: 1px 5px;
        border-radius: 999px;
    }

    .chip-mini-bar {
        display: inline-flex;
        width: 28px;
        height: 5px;
        border-radius: 999px;
        overflow: hidden;
        background: #e2e8f0;
    }

    .chip-mini-seg {
        height: 100%;
    }
}

.compact-actions-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
}

.compact-action-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.compact-done-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    font-weight: 600;
    color: #047857;
}

.compact-preprocess-pill {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #475569;
    max-width: 100%;
    min-width: 0;

    .prep-label {
        font-weight: 600;
    }

    .prep-methods {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .prep-code {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
        padding: 1px 6px;
        border-radius: 5px;
        font-size: 11px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .prep-apply-btn {
        padding: 4px 10px;
        max-width: 100%;
        white-space: normal;
        height: auto;
        line-height: 1.3;
        text-align: left;
        word-break: break-word;
        margin-left: 0;
    }
}

/* Full Profiler Body */
.profiler-full-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;

    &.is-inline-expanded {
        margin-top: 12px;
        padding: 14px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
    }
}

.profiler-workspace-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 14px;
    padding: 10px 14px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;

    .ws-bar-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 200px;
    }

    .ws-file-icon {
        font-size: 16px;
        color: #4f46e5;
    }

    .ws-file-name {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
    }

    .ws-bar-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;

        .el-button {
            margin-left: 0 !important;
        }
    }

    .btn-ws-clean {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #047857;
        font-weight: 600;

        &:hover,
        &:focus {
            background: #d1fae5;
            border-color: #6ee7b7;
            color: #065f46;
        }
    }

    .btn-ws-discovery {
        background: #eef2ff;
        border-color: #c7d2fe;
        color: #1d4ed8;
        font-weight: 600;

        &:hover {
            background: #e0e7ff;
            border-color: #93c5fd;
        }
    }

    .btn-ws-analysis {
        background: #0f172a;
        border-color: #0f172a;
        font-weight: 600;

        &:hover {
            background: #1e293b;
            border-color: #1e293b;
        }
    }
}

.geom-pill {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.45;
    white-space: nowrap;

    &.is-high-dim {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }

    &.is-balanced {
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
    }
}

/* KPI Strip */
.profiler-kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
}

.kpi-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 13px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.kpi-card-label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    font-size: 11px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.03em;
}

.kpi-card-value {
    font-size: 19px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.2;
    letter-spacing: -0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    &.is-emerald {
        color: #059669;
    }
    &.is-amber {
        color: #d97706;
    }
    &.is-rose {
        color: #dc2626;
    }

    .kpi-times {
        font-weight: 400;
        color: #94a3b8;
        margin: 0 2px;
    }

    small {
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
    }
}

.kpi-value-split {
    display: flex;
    align-items: baseline;
    gap: 5px;
    font-size: 17px;
}

.kpi-dot {
    color: #94a3b8;
}

.kpi-meter {
    width: 100%;
    height: 5px;
    border-radius: 999px;
    background: #e2e8f0;
    overflow: hidden;
    margin-top: 1px;
}

.kpi-meter-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;

    &.fill-emerald {
        background: #059669;
    }
    &.fill-blue {
        background: #2563eb;
    }
    &.fill-amber {
        background: #d97706;
    }
    &.fill-rose {
        background: #dc2626;
    }
    &.fill-slate {
        background: #94a3b8;
    }
}

.kpi-split-bar {
    display: flex;
    width: 100%;
    height: 5px;
    border-radius: 999px;
    overflow: hidden;
    background: #e2e8f0;
    margin-top: 1px;

    .split-seg-num {
        background: #2563eb;
        height: 100%;
    }
    .split-seg-cat {
        background: #4f46e5;
        height: 100%;
    }
}

.kpi-card-sub,
.kpi-flag-breakdown {
    font-size: 11.5px;
    color: #64748b;
    line-height: 1.35;
}

.kpi-flag-breakdown {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-top: 2px;

    .flag-mini {
        font-weight: 600;
        color: #475569;
    }
}

/* Sections */
.profiler-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
}

.profiler-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
}

.section-head-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    min-width: 0;
}

.section-title {
    margin: 0;
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
}

.section-count {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: #f1f5f9;
    color: #475569;
    border: 1px solid #e2e8f0;
}

.section-hint {
    font-size: 12px;
    color: #64748b;
}

.section-toggle-btn {
    font-size: 12px;
    font-weight: 600;
    color: #4f46e5;
    padding: 2px 4px;
}

.profiler-empty-inline {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 14px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    color: #475569;
    font-size: 12.5px;
}

/* Candidate Response Cards */
.candidates-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
}

.candidate-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 13px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;

    &:hover {
        border-color: #c7d2fe;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
    }

    &.is-selected {
        border-color: #059669;
        background: #f0fdf4;
    }
}

.cand-card-top {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.cand-name-wrap {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
}

.cand-name {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.cand-pos {
    font-size: 11px;
    color: #94a3b8;
    flex: 0 0 auto;
}

.cand-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.type-pill {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.45;

    &.is-binary {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }
    &.is-multi,
    &.is-categorical {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
    }
    &.is-numeric {
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #cbd5e1;
    }
    &.is-text-id {
        background: #f5f3ff;
        color: #6d28d9;
        border: 1px solid #ddd6fe;
    }
    &.is-constant {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }
}

.warn-pill {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1.45;

    &.is-rose {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
    }
    &.is-amber {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }
    &.is-muted {
        background: #f8fafc;
        color: #64748b;
        border: 1px solid #e2e8f0;
    }
}

.cand-balance-wrap {
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.stacked-balance-bar {
    display: flex;
    width: 100%;
    height: 9px;
    border-radius: 999px;
    overflow: hidden;
    background: #e2e8f0;
    gap: 1px;
}

.stacked-seg {
    height: 100%;
    min-width: 3px;
    transition: opacity 0.15s ease;

    &:hover {
        opacity: 0.85;
    }
}

.stacked-balance-placeholder {
    height: 22px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    border-radius: 6px;
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    color: #94a3b8;
    font-size: 11px;
}

.cand-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.cand-legend-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px;
    border-radius: 6px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 11px;
    color: #334155;
    max-width: 100%;

    .legend-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        flex: 0 0 auto;
    }

    .legend-label {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 78px;
    }

    .legend-val {
        color: #64748b;
        font-size: 10.5px;
    }
}

.cand-legend-more {
    display: inline-flex;
    align-items: center;
    padding: 2px 6px;
    font-size: 10.5px;
    color: #64748b;
}

.cand-card-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    padding-top: 6px;
    border-top: 1px solid #f1f5f9;
}

/* Hygiene & Recommendations Grid */
.profiler-hygiene-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}

.hygiene-panel {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
}

.panel-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
}

.panel-title-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.panel-icon {
    font-size: 15px;
    &.is-amber {
        color: #d97706;
    }
    &.is-indigo {
        color: #4f46e5;
    }
}

.panel-title {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.hygiene-clean-banner {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    font-size: 12px;
    line-height: 1.45;
    color: #047857;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    border-radius: 8px;
    padding: 8px 10px;

    i {
        font-size: 14px;
        margin-top: 1px;
        flex: 0 0 auto;
    }
}

.hygiene-pills-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
}

.hygiene-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    max-width: 100%;

    &.is-id {
        border-color: #c7d2fe;
        .hp-tag {
            color: #4338ca;
            background: #eef2ff;
        }
    }
    &.is-const {
        border-color: #fde68a;
        .hp-tag {
            color: #b45309;
            background: #fffbeb;
        }
    }
    &.is-high-na {
        border-color: #fecaca;
        .hp-tag {
            color: #b91c1c;
            background: #fef2f2;
        }
    }

    .hp-tag {
        font-size: 9.5px;
        font-weight: 700;
        padding: 0 5px;
        border-radius: 999px;
        text-transform: uppercase;
        flex: 0 0 auto;
    }

    .hp-name {
        font-weight: 600;
        color: #1e293b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 120px;
    }

    .hp-done {
        color: #059669;
        font-weight: 700;
    }

    .hp-dismiss {
        border: 0;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        font-size: 13px;
        line-height: 1;
        padding: 0 1px;

        &:hover {
            color: #dc2626;
        }
    }
}

.hygiene-virtual-list {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #ffffff;
    padding: 2px 4px;
}

.hygiene-virtual-row {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 6px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 11.5px;

    &.is-id .hp-tag {
        color: #4338ca;
        background: #eef2ff;
    }
    &.is-const .hp-tag {
        color: #b45309;
        background: #fffbeb;
    }
    &.is-high-na .hp-tag {
        color: #b91c1c;
        background: #fef2f2;
    }

    .hp-tag {
        font-size: 9.5px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 999px;
        text-transform: uppercase;
        flex: 0 0 auto;
    }

    .hp-name {
        font-weight: 600;
        color: #1e293b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1 1 auto;
        min-width: 0;
    }

    .hp-pos {
        font-size: 10.5px;
        color: #94a3b8;
        flex: 0 0 auto;
    }

    .hp-done {
        color: #059669;
        font-weight: 700;
        flex: 0 0 auto;
    }

    .hp-dismiss {
        border: 0;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        font-size: 13px;
        line-height: 1;
        padding: 0 2px;
        flex: 0 0 auto;

        &:hover {
            color: #dc2626;
        }
    }
}

.section-head-actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.hygiene-footer-links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 2px;
}

.preprocess-rationale {
    margin: 0;
    font-size: 12px;
    line-height: 1.45;
    color: #475569;
}

.preprocess-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.rec-method-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 7px;
    background: #ffffff;
    border: 1px solid #c7d2fe;

    .rec-method-code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11.5px;
        font-weight: 700;
        color: #4338ca;
    }

    .rec-method-hint {
        font-size: 11px;
        color: #64748b;
    }
}

.assay-cues-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed #e2e8f0;

    .assay-cues-label {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
    }

    /deep/ .el-button {
        max-width: 100%;
        white-space: normal;
        height: auto;
        line-height: 1.3;
        text-align: left;
        word-break: break-word;
        margin-left: 0;
    }
}

/* Column Health Table */
.table-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
}

.table-toolbar-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
    min-width: 0;
}

.filter-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
}

.filter-pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
        border-color: #cbd5e1;
        color: #0f172a;
    }

    &.is-active {
        background: #0f172a;
        border-color: #0f172a;
        color: #ffffff;

        .filter-pill-count {
            background: rgba(255, 255, 255, 0.2);
            color: #ffffff;
        }
    }

    .filter-pill-count {
        font-size: 10.5px;
        padding: 0 5px;
        border-radius: 999px;
        background: #f1f5f9;
        color: #64748b;
    }
}

.table-toolbar-right {
    flex: 0 1 240px;
    min-width: 170px;
}

.column-search-input {
    width: 100%;
}

.profiler-table-wrap {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
}

.profiler-el-table {
    width: 100%;

    /deep/ th {
        background: #f8fafc !important;
        color: #475569;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        border-bottom: 1px solid #e2e8f0;
    }

    /deep/ td {
        padding: 7px 0;
        border-bottom-color: #f1f5f9;
    }
}

.col-pos-cell {
    color: #94a3b8;
    font-size: 11.5px;
}

.col-name-cell {
    display: flex;
    align-items: center;
    min-width: 0;
}

.col-original-name {
    font-weight: 600;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.col-num-cell {
    color: #334155;
    font-size: 12px;
}

.na-cell {
    display: flex;
    align-items: center;
    gap: 7px;
}

.na-mini-track {
    flex: 1 1 56px;
    height: 6px;
    border-radius: 999px;
    background: #e2e8f0;
    overflow: hidden;
}

.na-mini-fill {
    height: 100%;
    border-radius: 999px;

    &.fill-emerald {
        background: #059669;
    }
    &.fill-blue {
        background: #2563eb;
    }
    &.fill-amber {
        background: #d97706;
    }
    &.fill-rose {
        background: #dc2626;
    }
}

.na-cell-pct {
    width: 42px;
    text-align: right;
    font-size: 11.5px;
    color: #475569;
    flex: 0 0 auto;
}

.split-cell {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
}

.split-micro-bar {
    display: inline-flex;
    width: 48px;
    height: 6px;
    border-radius: 999px;
    overflow: hidden;
    background: #e2e8f0;
    flex: 0 0 auto;
}

.split-micro-seg {
    height: 100%;
}

.split-micro-text {
    font-size: 11.5px;
    color: #475569;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.range-cell {
    font-size: 11.5px;
    color: #475569;
    white-space: nowrap;

    strong {
        color: #0f172a;
        font-weight: 700;
    }

    .range-sep {
        margin: 0 3px;
        color: #cbd5e1;
    }
}

.col-muted-cell {
    color: #94a3b8;
}

.col-ok-cell {
    font-size: 11px;
    font-weight: 600;
    color: #059669;
}

.flags-cell {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
}

.flag-badge {
    display: inline-flex;
    align-items: center;
    padding: 0 6px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.5;

    &.is-id {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }
    &.is-const {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }
    &.is-high-na {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
    }
}

.table-action-btns {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    .tbl-act-link {
        padding: 0;
        font-size: 11.5px;
        font-weight: 600;
        color: #4f46e5;

        &.is-muted {
            color: #64748b;
            &:hover {
                color: #dc2626;
            }
        }
    }
}

.profiler-pagination {
    display: flex;
    justify-content: flex-end;
    padding-top: 2px;
    overflow-x: auto;
}

/* Tooltip contents */
.profiler-tooltip-box {
    max-width: 240px;
    .tt-title {
        font-weight: 700;
        margin-bottom: 2px;
    }
    .tt-meta {
        font-size: 11px;
        opacity: 0.85;
        margin-bottom: 4px;
    }
    .tt-levels {
        border-top: 1px solid rgba(255, 255, 255, 0.2);
        padding-top: 4px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 11px;
    }
    .tt-level-row {
        display: flex;
        justify-content: space-between;
        gap: 10px;
    }
}

/* Responsive Breakpoints (zero horizontal overflow at 375px & 1440px) */
@media (max-width: 1199px) {
    .profiler-kpi-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .candidates-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 767px) {
    .profiler-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
    }

    .kpi-card {
        padding: 10px 11px;

        &:first-child {
            grid-column: span 2;
        }
    }

    .kpi-card-value {
        font-size: 16px;
    }

    .candidates-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .profiler-hygiene-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .table-toolbar-right {
        flex: 1 1 100%;
        min-width: 0;
    }

    .profiler-workspace-bar {
        .ws-bar-actions {
            width: 100%;
            .el-button {
                flex: 1 1 auto;
            }
        }
    }

    .compact-banner-head {
        padding: 8px 10px;
    }

    .compact-banner-body {
        padding: 9px 10px;
    }

    .compact-actions-row {
        flex-direction: column;
        align-items: flex-start;
    }

    .compact-preprocess-pill {
        width: 100%;
    }

    .profiler-full-body.is-inline-expanded {
        padding: 10px;
    }

    .profiler-pagination {
        justify-content: center;
    }
}
</style>
