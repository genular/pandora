<template>
    <div class="confounder-audit-panel">
        <!-- How to read collapsible help box -->
        <el-collapse v-model="helpOpen" class="pandora-help-collapse">
            <el-collapse-item name="guide">
                <template slot="title">
                    <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.help.title") }}</span>
                </template>
                <p>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.help.intro") }}</p>
                <ul>
                    <li>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.help.point_adjusted") }}</li>
                    <li>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.help.point_nested") }}</li>
                    <li>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.help.point_subgroups") }}</li>
                </ul>
            </el-collapse-item>
        </el-collapse>

        <!-- Control Strip -->
        <div class="cap-toolbar">
            <div class="cap-controls-row">
                <div v-if="source === 'holdout' && normalizedRankedModels.length > 0" class="cap-field">
                    <label class="cap-label">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.model_label") }}</label>
                    <el-select
                        v-model="activeModelId"
                        size="mini"
                        class="cap-select-md"
                        :placeholder="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.model_placeholder')"
                    >
                        <el-option
                            v-for="mItem in normalizedRankedModels"
                            :key="'cap-m-' + mItem.modelID"
                            :label="mItem.label"
                            :value="mItem.modelID"
                        ></el-option>
                    </el-select>
                </div>

                <div v-else-if="source === 'external' && availableScoreColumns.length > 0" class="cap-field">
                    <label class="cap-label cap-label-row">
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.score_column_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.score_column_label')"
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.score_column')"
                        ></help-tooltip>
                    </label>
                    <el-select
                        v-model="selectedScoreColumn"
                        size="mini"
                        class="cap-select-lg"
                        :placeholder="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.score_column_placeholder')"
                        @change="handleScoreColumnChange"
                    >
                        <el-option
                            v-for="sCol in availableScoreColumns"
                            :key="'cap-sc-' + sCol.key"
                            :label="sCol.label"
                            :value="sCol.key"
                        ></el-option>
                    </el-select>
                </div>

                <div v-if="availableClasses.length > 2" class="cap-field">
                    <label class="cap-label cap-label-row">
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.positive_class_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.positive_class_label')"
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.positive_class')"
                        ></help-tooltip>
                    </label>
                    <el-select
                        v-model="selectedPositiveClass"
                        size="mini"
                        class="cap-select-sm"
                        :placeholder="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.positive_class_placeholder')"
                    >
                        <el-option
                            v-for="clsName in availableClasses"
                            :key="'cap-cls-' + clsName"
                            :label="clsName"
                            :value="clsName"
                        ></el-option>
                    </el-select>
                </div>

                <div class="cap-field cap-field-covs">
                    <label class="cap-label cap-label-row">
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.covariates_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.covariates_label')"
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.covariates')"
                        ></help-tooltip>
                    </label>
                    <el-select
                        v-model="selectedCovariates"
                        multiple
                        filterable
                        collapse-tags
                        :multiple-limit="8"
                        size="mini"
                        class="cap-select-covs"
                        :loading="covariatesLoading"
                        :disabled="covariateOptions.length === 0"
                        :placeholder="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.covariates_placeholder')"
                    >
                        <el-option
                            v-for="cov in covariateOptions"
                            :key="'cap-cov-' + cov.key"
                            :label="cov.label"
                            :value="cov.key"
                            :disabled="cov.status === 'excluded'"
                        >
                            <div class="cap-cov-opt">
                                <span class="cap-cov-name">{{ cov.label }}</span>
                                <span class="cap-cov-meta">
                                    <span class="cap-cov-type">{{ formatDataType(cov.dataType) }}</span>
                                    <span v-if="cov.naPct > 0">
                                        {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.na_pct", { pct: formatFixed(cov.naPct, 1) }) }}
                                    </span>
                                    <span v-if="cov.isPredictor" class="cap-cov-tag is-pred">
                                        {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.tag_predictor") }}
                                    </span>
                                    <span v-if="cov.status === 'excluded'" class="cap-cov-tag is-excl">
                                        {{ cov.excludeReason || $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.tag_excluded") }}
                                    </span>
                                </span>
                            </div>
                        </el-option>
                    </el-select>
                </div>

                <div class="cap-switch-chip pandora-switch-row">
                    <el-switch v-model="includePredictors" size="mini"></el-switch>
                    <span class="cap-switch-text">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.include_predictors_label") }}</span>
                    <help-tooltip
                        :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.include_predictors_label')"
                        :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.include_predictors')"
                    ></help-tooltip>
                </div>
            </div>

            <div class="cap-actions-row">
                <div class="cap-meta-pills">
                    <span v-if="alignmentBadge" class="cap-pill" :class="'is-' + alignmentBadge.tone">
                        <i :class="alignmentBadge.icon" aria-hidden="true"></i>
                        {{ alignmentBadge.label }}
                    </span>
                    <span v-if="activeOutcomeDisplay" class="cap-pill is-slate">
                        {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.outcome_pill", { outcome: activeOutcomeDisplay }) }}
                    </span>
                    <span v-if="activeMetaSource && activeMetaSource.nTotal != null" class="cap-pill is-slate">
                        {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.n_pill", { total: activeMetaSource.nTotal }) }}
                        <template v-if="auditResult && auditResult.nComplete != null">
                            {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.n_complete_suffix", { count: auditResult.nComplete }) }}
                        </template>
                    </span>
                    <span v-if="auditResult && auditResult.epv != null" class="cap-pill" :class="Number(auditResult.epv) < 10 ? 'is-amber' : 'is-slate'">
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.epv_pill", { value: formatFixed(auditResult.epv, 1) }) }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.epv')"
                            :tone="Number(auditResult.epv) < 10 ? 'warning' : 'muted'"
                            aria-label="EPV"
                        ></help-tooltip>
                    </span>
                    <span v-if="auditResult && auditResult.estimator === 'bayesglm_separation_fallback'" class="cap-pill is-amber">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        <span>{{ formatEstimator(auditResult.estimator) }}</span>
                        <help-tooltip
                            :title="formatEstimator(auditResult.estimator)"
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.bayesglm_fallback')"
                            tone="warning"
                        ></help-tooltip>
                    </span>
                </div>

                <div class="cap-btn-group">
                    <span class="cap-scale-wrap">
                        <el-radio-group v-model="scoreScale" size="mini">
                            <el-radio-button label="sd">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.scale_sd") }}</el-radio-button>
                            <el-radio-button label="raw">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.scale_raw") }}</el-radio-button>
                        </el-radio-group>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.score_scale')"
                        ></help-tooltip>
                    </span>

                    <el-button
                        type="primary"
                        size="mini"
                        round
                        icon="el-icon-video-play"
                        :loading="auditLoading"
                        :disabled="!canRunAudit"
                        @click="runAudit(false)"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.run_audit") }}
                    </el-button>

                    <help-tooltip
                        v-if="auditResult"
                        :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.recompute_cache')"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="auditLoading"
                            :disabled="!canRunAudit"
                            :aria-label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.recompute_aria')"
                            @click="runAudit(true)"
                        ></el-button>
                    </help-tooltip>

                    <help-tooltip
                        v-if="auditResult && auditResult.saveCsvHash"
                        :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.download_csv')"
                        :wrap-focusable="true"
                    >
                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-download"
                            :aria-label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.download_csv_aria')"
                            @click="handleDownloadCsv"
                        >
                            CSV
                        </el-button>
                    </help-tooltip>

                    <el-radio-group v-if="hasNonFlatAudit && publicationImageSrc" v-model="viewMode" size="mini">
                        <el-radio-button label="interactive">{{ $t("globals.common.interactive") }}</el-radio-button>
                        <el-radio-button label="publication">{{ $t("globals.common.publication") }}</el-radio-button>
                    </el-radio-group>
                </div>
            </div>
        </div>

        <!-- Contextual Notices & Guardrail Banners -->
        <el-alert
            v-if="activeMetaSource && activeMetaSource.isPermutedNull"
            type="warning"
            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alerts.permuted_null_title')"
            :description="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alerts.permuted_null_description')"
            show-icon
            :closable="false"
            class="cap-alert"
        ></el-alert>

        <el-alert
            v-if="activeMetaSource && activeMetaSource.alignmentWarning"
            type="warning"
            :title="activeMetaSource.alignmentWarning"
            show-icon
            :closable="false"
            class="cap-alert"
        ></el-alert>

        <el-alert
            v-for="(wMsg, wIdx) in extraWarnings"
            :key="'cap-warn-' + wIdx"
            type="info"
            :title="wMsg"
            show-icon
            :closable="false"
            class="cap-alert"
        ></el-alert>

        <pandora-recovery-card
            v-if="covariatesErrorObj || covariatesError"
            :error="covariatesErrorObj || covariatesError"
            :context="confCovariatesRecoveryContext"
            :compact="true"
            :dismissible="true"
            class="cap-alert"
            @dismiss="clearCovariatesError"
            @action="handleCovariatesRecoveryAction"
        />

        <pandora-recovery-card
            v-if="auditErrorObj || auditError"
            :error="auditErrorObj || auditError"
            :context="confAuditRecoveryContext"
            :compact="true"
            :dismissible="true"
            class="cap-alert"
            @dismiss="clearAuditError"
            @action="handleAuditRecoveryAction"
        />

        <!-- Empty / Loading / Flat-Score Diagnostic States -->
        <div
            v-if="covariatesLoading"
            key="cap-state-cov-loading"
            class="cap-empty-card"
            v-loading="true"
            :element-loading-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.scanning_covariates')"
        >
            <div class="cap-loading-spacer"></div>
        </div>

        <div
            v-else-if="!isInputReady"
            key="cap-state-not-ready"
            class="cap-empty-card"
        >
            <i class="el-icon-s-check cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.not_ready_title") }}</div>
            <p class="cap-empty-desc">
                {{ source === "external"
                    ? $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.not_ready_external")
                    : $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.not_ready_holdout")
                }}
            </p>
        </div>

        <div
            v-else-if="covariatesMeta && eligibleCovariates.length === 0"
            key="cap-state-no-covariates"
            class="cap-empty-card is-muted"
        >
            <i class="el-icon-info cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.no_covariates_title") }}</div>
            <p class="cap-empty-desc">
                {{ $tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.no_covariates_desc", covariateOptions.length, { count: covariateOptions.length }) }}
                <template v-if="!includePredictors && predictorOverlapCount > 0">
                    {{ " " + $tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.no_covariates_predictor_hint", predictorOverlapCount, { count: predictorOverlapCount }) }}
                </template>
            </p>
            <el-button
                v-if="!includePredictors && predictorOverlapCount > 0"
                size="mini"
                type="primary"
                plain
                round
                @click="includePredictors = true"
            >
                {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.include_predictors_btn", { count: predictorOverlapCount }) }}
            </el-button>
        </div>

        <div
            v-else-if="auditResult && isFlatAudit"
            key="cap-state-flat-score"
            class="cap-empty-card is-warn"
        >
            <i class="el-icon-warning-outline cap-empty-icon is-warn" aria-hidden="true"></i>
            <div class="cap-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.flat_score_title") }}</div>
            <p class="cap-empty-desc">
                {{ auditResult.headline || auditResult.warning || $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.flat_score_fallback") }}
            </p>
        </div>

        <div
            v-else-if="!auditResult"
            key="cap-state-ready"
            class="cap-empty-card"
            v-loading="auditLoading"
            :element-loading-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.fitting_audit')"
        >
            <i class="el-icon-s-check cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.ready_title") }}</div>
            <p class="cap-empty-desc">
                {{ selectedCovariates.length > 0
                    ? $tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.ready_preselected", eligibleCovariates.length, { count: eligibleCovariates.length, selected: selectedCovariates.length })
                    : $tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.ready_pick", eligibleCovariates.length, { count: eligibleCovariates.length })
                }}
            </p>
            <el-button
                type="primary"
                size="small"
                round
                icon="el-icon-video-play"
                :loading="auditLoading"
                :disabled="!canRunAudit"
                @click="runAudit(false)"
            >
                {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.run_confounder_audit") }}
            </el-button>
        </div>

        <!-- Full Audit Results -->
        <div
            v-else
            key="cap-state-results"
            class="cap-results"
            v-loading="auditLoading"
            :element-loading-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.states.updating_audit')"
        >
            <!-- Verdict Banner -->
            <div class="cap-verdict-banner" :class="'is-' + verdictMeta.tone">
                <div class="cap-verdict-badge">
                    <i :class="verdictMeta.icon" aria-hidden="true"></i>
                    <span>{{ verdictMeta.label }}</span>
                </div>
                <div class="cap-verdict-headline">{{ auditResult.headline }}</div>
            </div>

            <!-- 4 KPI Cards -->
            <div class="cap-kpi-grid">
                <div
                    v-for="(card, cIdx) in kpiCards"
                    :key="'cap-kpi-' + cIdx"
                    class="cap-kpi-card"
                    :class="card.tone ? 'is-' + card.tone : ''"
                >
                    <div class="cap-kpi-eyebrow">{{ card.eyebrow }}</div>
                    <div class="cap-kpi-main">
                        <span class="cap-kpi-val" :title="card.value">{{ card.value }}</span>
                        <span v-if="card.badge" class="cap-kpi-badge">{{ card.badge }}</span>
                    </div>
                    <div class="cap-kpi-sub">{{ card.subtitle }}</div>
                </div>
            </div>

            <!-- Interactive 2-Column ECharts Row -->
            <div v-if="effectiveViewMode === 'interactive'" key="cap-interactive-charts-row" class="cap-charts-grid">
                <div class="cap-chart-card">
                    <div class="cap-chart-header">
                        <div class="cap-chart-title-wrap">
                            <span class="cap-chart-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.forest_title") }}</span>
                            <span class="cap-chart-sub">
                                {{ isRatioEffect
                                    ? $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.forest_sub_ratio", { measure: effectMeasureLabel })
                                    : $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.forest_sub_linear")
                                }}
                                <template v-if="forestHasClamped">
                                    &middot; {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.forest_clipped_note") }}
                                </template>
                            </span>
                        </div>
                        <div class="cap-chart-actions">
                            <el-button size="mini" plain icon="el-icon-download" @click="exportChartSvg('forest')">
                                SVG
                            </el-button>
                            <el-button
                                size="mini"
                                plain
                                :type="isForestPinned ? 'success' : ''"
                                :icon="isForestPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                                @click="handlePinChart('forest')"
                            >
                                {{ isForestPinned ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.pin_action") }}
                            </el-button>
                        </div>
                    </div>
                    <div ref="forestCanvas" class="cap-echarts-box" :style="{ height: forestHeightPx + 'px' }"></div>
                    <div v-if="aliasedTermsList.length > 0" class="cap-chart-footnote">
                        {{ $tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.aliased_footnote", aliasedTermsList.length, { terms: aliasedTermsList.join(", ") }) }}
                    </div>
                </div>

                <div class="cap-chart-card">
                    <div class="cap-chart-header">
                        <div class="cap-chart-title-wrap">
                            <span class="cap-chart-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_title") }}</span>
                            <span v-if="nestedCalloutText" class="cap-delta-pill">{{ nestedCalloutText }}</span>
                            <span v-if="phGlobalText" class="cap-ph-pill" :class="phGlobalViolation ? 'is-warn' : ''">
                                {{ phGlobalText }}
                            </span>
                        </div>
                        <div class="cap-chart-actions">
                            <el-button size="mini" plain icon="el-icon-download" @click="exportChartSvg('nested')">
                                SVG
                            </el-button>
                            <el-button
                                size="mini"
                                plain
                                :type="isNestedPinned ? 'success' : ''"
                                :icon="isNestedPinned ? 'el-icon-check' : 'el-icon-collection-tag'"
                                @click="handlePinChart('nested')"
                            >
                                {{ isNestedPinned ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.pin_action") }}
                            </el-button>
                        </div>
                    </div>
                    <div ref="nestedCanvas" class="cap-echarts-box" :style="{ height: forestHeightPx + 'px' }"></div>
                    <div v-if="nestedFootnoteText" class="cap-chart-footnote">{{ nestedFootnoteText }}</div>
                </div>
            </div>

            <!-- Publication Static Multi-Panel View -->
            <div v-else-if="publicationImageSrc" key="cap-publication-view" class="cap-pub-card">
                <div class="cap-chart-header">
                    <div class="cap-chart-title-wrap">
                        <span class="cap-chart-title">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.publication_title") }}</span>
                        <span class="cap-chart-sub">{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.publication_subtitle") }}</span>
                    </div>
                    <div class="cap-chart-actions">
                        <el-button
                            v-if="publicationHasSvg || auditResult.plotSvgHash || auditResult.plotSvg"
                            size="mini"
                            plain
                            icon="el-icon-download"
                            @click="handleDownloadPublicationSvg"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.download_svg") }}
                        </el-button>
                    </div>
                </div>
                <div class="cap-pub-img-wrap">
                    <img
                        :src="publicationImageSrc"
                        :alt="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.publication_alt')"
                        class="cap-pub-img"
                    />
                </div>
            </div>

            <!-- Detail Tables -->
            <el-card shadow="never" class="cap-tables-card">
                <el-tabs v-model="activeTableTab" class="cap-detail-tabs">
                    <el-tab-pane
                        :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tab_regression', { count: adjustedRows.length })"
                        name="regression"
                    >
                        <div class="cap-table-scroll">
                            <el-table
                                :data="adjustedRows"
                                size="mini"
                                border
                                stripe
                                :row-class-name="getAdjustedRowClass"
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.empty_regression')"
                                style="width: 100%;"
                            >
                                <el-table-column
                                    prop="term"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_term')"
                                    min-width="175"
                                >
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_term") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_term')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.term')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <span :class="{ 'cap-score-term': scope.row.isModelScore }">{{ scope.row.term }}</span>
                                        <el-tag v-if="scope.row.isModelScore" size="mini" type="primary" effect="plain" style="margin-left: 6px;">
                                            {{ $t("globals.common.score") }}
                                        </el-tag>
                                        <help-tooltip
                                            v-if="scope.row.aliased"
                                            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_aliased')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.aliased')"
                                            tone="warning"
                                        >
                                            <el-tag size="mini" type="warning" effect="plain" style="margin-left: 6px;">
                                                {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_aliased") }}
                                            </el-tag>
                                        </help-tooltip>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    prop="covariate"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_covariate')"
                                    min-width="130"
                                ></el-table-column>
                                <el-table-column
                                    prop="effectMeasure"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_measure')"
                                    width="84"
                                    align="center"
                                ></el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_estimate_ci')"
                                    min-width="170"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatEffectCi(scope.row) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="SE" width="82" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatFixed(scope.row.se, 3) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_pvalue')"
                                    width="102"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <el-tag
                                            v-if="isFiniteNum(scope.row.pValue)"
                                            size="mini"
                                            :type="Number(scope.row.pValue) < 0.05 ? 'success' : 'info'"
                                            effect="plain"
                                        >
                                            {{ formatP(scope.row.pValue) }}
                                        </el-tag>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue')"
                                    width="124"
                                    align="center"
                                >
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.bh_qvalue')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.qValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_adj_vif')" width="124" align="center">
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_adj_vif") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_adj_vif')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.adj_vif')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <el-tag
                                            v-if="scope.row.vifInfo && isFiniteNum(scope.row.vifInfo.gvifAdj)"
                                            size="mini"
                                            :type="vifTagType(scope.row.vifInfo.status)"
                                            effect="plain"
                                        >
                                            {{ formatFixed(scope.row.vifInfo.gvifAdj, 2) }}
                                        </el-tag>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    prop="estimator"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_estimator')"
                                    min-width="165"
                                >
                                    <template slot-scope="scope">
                                        <span>{{ formatEstimator(scope.row.estimator) }}</span>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>
                    </el-tab-pane>

                    <el-tab-pane
                        :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tab_proxy', { count: proxyRows.length })"
                        name="proxy"
                    >
                        <div class="cap-table-scroll">
                            <el-table
                                :data="pagedProxyRows"
                                size="mini"
                                border
                                stripe
                                :row-class-name="getProxyRowClass"
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.empty_proxy')"
                                style="width: 100%;"
                            >
                                <el-table-column
                                    prop="covariate"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_covariate')"
                                    min-width="150"
                                ></el-table-column>
                                <el-table-column prop="dataType" :label="$t('globals.common.type')" width="104" align="center">
                                    <template slot-scope="scope">
                                        <span>{{ formatDataType(scope.row.dataType) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    prop="test"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_test')"
                                    min-width="165"
                                >
                                    <template slot-scope="scope">
                                        <span>{{ formatProxyTest(scope.row.test) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_strength')"
                                    width="130"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">
                                            {{ formatMetricTag(scope.row.metricName) }} = {{ formatFixed(scope.row.strength, 3) }}
                                        </span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_rank_biserial')"
                                    width="136"
                                    align="center"
                                >
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_rank_biserial") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_rank_biserial')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.rank_biserial')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatFixed(scope.row.rankBiserial, 3) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    prop="n"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_n')"
                                    width="70"
                                    align="center"
                                ></el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_pvalue')"
                                    width="100"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.pValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue')"
                                    width="124"
                                    align="center"
                                >
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_bh_qvalue')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.bh_qvalue')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.qValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_proxy_signal')"
                                    width="136"
                                    align="center"
                                >
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_proxy_signal") }}</span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_proxy_signal')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.proxy_signal')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <el-tag
                                            size="mini"
                                            :type="scope.row.proxyFlag ? 'warning' : 'success'"
                                            effect="plain"
                                        >
                                            {{ scope.row.proxyFlag
                                                ? $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_potential_proxy")
                                                : $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_low_assoc")
                                            }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>
                        <div v-if="proxyRows.length > 25" class="cap-table-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="proxyPage"
                                :page-size.sync="proxyPageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="proxyRows.length"
                                :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                @size-change="proxyPage = 1"
                            ></el-pagination>
                        </div>
                    </el-tab-pane>

                    <el-tab-pane
                        :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tab_subgroups', { count: subgroupRows.length })"
                        name="subgroups"
                    >
                        <div class="cap-table-scroll">
                            <el-table
                                :data="subgroupRows"
                                size="mini"
                                border
                                stripe
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.empty_subgroups')"
                                style="width: 100%;"
                            >
                                <el-table-column
                                    prop="covariate"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_covariate')"
                                    min-width="135"
                                ></el-table-column>
                                <el-table-column
                                    prop="stratum"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_stratum')"
                                    min-width="125"
                                ></el-table-column>
                                <el-table-column
                                    prop="n"
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_n')"
                                    width="68"
                                    align="center"
                                ></el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_events')"
                                    width="78"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ scope.row.nEvents != null ? scope.row.nEvents : "-" }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_primary_metric')"
                                    min-width="195"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatSubgroupPrimary(scope.row) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_secondary_metric')"
                                    min-width="135"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span v-if="isFiniteNum(scope.row.secondaryMetric)" class="cap-tabular">
                                            {{ (scope.row.secondaryMetricName || "") + " " + formatFixed(scope.row.secondaryMetric, 3) }}
                                        </span>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.col_pred_obs')"
                                    min-width="150"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        <span v-if="isFiniteNum(scope.row.meanPredicted) || isFiniteNum(scope.row.observedRate)" class="cap-tabular">
                                            {{ formatFixed(scope.row.meanPredicted, 3) }} / {{ formatFixed(scope.row.observedRate, 3) }}
                                        </span>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('globals.common.status')" width="132" align="center">
                                    <template slot="header">
                                        <span class="cap-th-help">
                                            <span>{{ $t("globals.common.status") }}</span>
                                            <help-tooltip
                                                :title="$t('globals.common.status')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.subgroup_status')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <help-tooltip
                                            v-if="scope.row.status === 'underpowered'"
                                            :title="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_underpowered')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tooltips.underpowered')"
                                            tone="warning"
                                        >
                                            <el-tag size="mini" type="warning" effect="plain">
                                                {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_underpowered") }}
                                            </el-tag>
                                        </help-tooltip>
                                        <el-tag
                                            v-else
                                            size="mini"
                                            type="success"
                                            effect="plain"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.tag_adequate") }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>
                    </el-tab-pane>
                </el-tabs>
            </el-card>
        </div>
    </div>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { fetchConfounderAudit, downloadSavedObject } from "@/api/plots";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    isValidPlotPayload,
    resolvePlotMediaSlot,
    triggerBlobDownload,
} from "@/utils/plotMedia";
import {
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";
import { translateEstimator } from "@/utils/i18n";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt } from "@/utils/viewState";
import { extractStructuredError } from "@/utils/errorRecovery";
import responsiveMixin from "@/utils/responsiveMixin";

var LOG_CLAMP_MIN = 0.02;
var LOG_CLAMP_MAX = 50;

function asArray(val) {
    if (Array.isArray(val)) {
        return val;
    }
    if (val === null || val === undefined || val === "") {
        return [];
    }
    return [val];
}

function isFiniteNumber(val) {
    return val !== null && val !== undefined && val !== "" && isFinite(Number(val));
}

function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function fmtFixed(val, digits) {
    if (!isFiniteNumber(val)) {
        return "-";
    }
    return Number(val).toFixed(typeof digits === "number" ? digits : 3);
}

function fmtPValue(val) {
    if (!isFiniteNumber(val)) {
        return "-";
    }
    var n = Number(val);
    if (n < 0.0001) {
        return n.toExponential(2);
    }
    return n.toFixed(4);
}

function truncateLabel(text, maxLen) {
    var str = String(text === null || text === undefined ? "" : text);
    if (str.length <= maxLen) {
        return str;
    }
    return str.substring(0, Math.max(4, maxLen - 1)) + "\u2026";
}

function clampLogVal(val) {
    var n = Number(val);
    if (!isFinite(n) || n <= 0) {
        return LOG_CLAMP_MIN;
    }
    if (n < LOG_CLAMP_MIN) {
        return LOG_CLAMP_MIN;
    }
    if (n > LOG_CLAMP_MAX) {
        return LOG_CLAMP_MAX;
    }
    return n;
}

export default {
    name: "ConfounderAuditPanel",
    mixins: [responsiveMixin],
    props: {
        source: {
            type: String,
            default: "holdout"
        },
        resampleId: {
            type: [Number, String],
            default: null
        },
        modelId: {
            type: [Number, String],
            default: null
        },
        rankedModels: {
            type: Array,
            default: function() {
                return [];
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        },
        predictedObjectHash: {
            type: String,
            default: ""
        },
        truthColumn: {
            type: String,
            default: ""
        },
        timeColumn: {
            type: String,
            default: ""
        },
        eventColumn: {
            type: String,
            default: ""
        }
    },
    data: function() {
        return {
            helpOpen: [],
            activeModelId: null,
            selectedScoreColumn: "",
            selectedPositiveClass: "",
            selectedCovariates: [],
            includePredictors: false,
            scoreScale: "sd",
            robustSE: true,
            stratifyNumeric: "median",
            viewMode: "interactive",
            activeTableTab: "regression",
            covariatesLoading: false,
            covariatesError: "",
            covariatesErrorObj: null,
            covariatesMeta: null,
            auditLoading: false,
            auditError: "",
            auditErrorObj: null,
            auditResult: null,
            publicationBlobUrl: "",
            publicationSvgHash: "",
            publicationHasSvg: false,
            forestHasClamped: false,
            packTick: 0,
            proxyPage: 1,
            proxyPageSize: 25
        };
    },
    computed: {
        normalizedRankedModels: function() {
            var list = asArray(this.rankedModels);
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (!item || typeof item !== "object") {
                    continue;
                }
                var rawId = item.modelID !== undefined && item.modelID !== null ? item.modelID : item.id;
                var numId = Number(rawId);
                if (!isFinite(numId) || numId <= 0) {
                    continue;
                }
                var key = String(numId);
                if (seen[key]) {
                    continue;
                }
                seen[key] = true;
                var lbl = item.label || item.method || item.modelName || (item.id && String(item.id) !== key ? String(item.id) : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.toolbar.model_fallback", { id: key }));
                out.push({
                    modelID: numId,
                    label: String(lbl)
                });
            }
            return out;
        },
        resolvedModelId: function() {
            if (isFiniteNumber(this.activeModelId) && Number(this.activeModelId) > 0) {
                return Number(this.activeModelId);
            }
            if (isFiniteNumber(this.modelId) && Number(this.modelId) > 0) {
                return Number(this.modelId);
            }
            if (this.normalizedRankedModels.length > 0) {
                return this.normalizedRankedModels[0].modelID;
            }
            return 0;
        },
        resolvedOutcomeMode: function() {
            if (this.auditResult && this.auditResult.outcomeMode) {
                return String(this.auditResult.outcomeMode);
            }
            if (this.covariatesMeta && this.covariatesMeta.outcomeMode) {
                return String(this.covariatesMeta.outcomeMode);
            }
            if (this.outcomeMode === "regression" || this.outcomeMode === "survival") {
                return this.outcomeMode;
            }
            return "classification";
        },
        isInputReady: function() {
            if (this.source === "external") {
                return Boolean(this.predictedObjectHash && String(this.predictedObjectHash).trim());
            }
            return Number(this.resampleId) > 0 && this.resolvedModelId > 0;
        },
        covariateFetchSignature: function() {
            return [
                this.source,
                String(this.resampleId || ""),
                String(this.resolvedModelId || ""),
                String(this.predictedObjectHash || ""),
                String(this.truthColumn || ""),
                String(this.timeColumn || ""),
                String(this.eventColumn || ""),
                this.includePredictors ? "1" : "0"
            ].join("|");
        },
        activeMetaSource: function() {
            return this.auditResult || this.covariatesMeta || null;
        },
        activeOutcomeDisplay: function() {
            var meta = this.activeMetaSource;
            return meta && meta.outcomeDisplay ? String(meta.outcomeDisplay) : "";
        },
        availableScoreColumns: function() {
            var meta = this.covariatesMeta;
            var raw = meta ? asArray(meta.availableScoreColumns) : [];
            var out = [];
            for (var i = 0; i < raw.length; i++) {
                var entry = raw[i];
                if (entry && typeof entry === "object") {
                    var k = String(entry.key || entry.value || "");
                    if (k) {
                        out.push({ key: k, label: String(entry.label || k) });
                    }
                } else if (entry !== null && entry !== undefined && String(entry).trim()) {
                    var s = String(entry);
                    out.push({ key: s, label: s });
                }
            }
            return out;
        },
        availableClasses: function() {
            var meta = this.covariatesMeta || this.auditResult;
            return meta ? asArray(meta.classes).map(String).filter(Boolean) : [];
        },
        covariateOptions: function() {
            var meta = this.covariatesMeta;
            if (!meta || !Array.isArray(meta.covariates)) {
                return [];
            }
            return meta.covariates;
        },
        eligibleCovariates: function() {
            return this.covariateOptions.filter(function(c) {
                return c && c.status !== "excluded";
            });
        },
        predictorOverlapCount: function() {
            return this.covariateOptions.filter(function(c) {
                return c && Boolean(c.isPredictor);
            }).length;
        },
        canRunAudit: function() {
            return (
                this.isInputReady &&
                !this.covariatesLoading &&
                Array.isArray(this.selectedCovariates) &&
                this.selectedCovariates.length >= 1 &&
                this.selectedCovariates.length <= 8
            );
        },
        alignmentBadge: function() {
            var meta = this.activeMetaSource;
            var mode = meta && meta.alignmentMode ? String(meta.alignmentMode) : "";
            if (mode === "exact_row_index") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alignment.exact_row_index"), tone: "emerald", icon: "el-icon-circle-check" };
            }
            if (mode === "verified_split_replay") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alignment.verified_split_replay"), tone: "blue", icon: "el-icon-check" };
            }
            if (mode === "partition_auxiliary_only") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alignment.partition_auxiliary_only"), tone: "amber", icon: "el-icon-warning-outline" };
            }
            if (mode === "external_cohort") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.alignment.external_cohort"), tone: "indigo", icon: "el-icon-connection" };
            }
            return null;
        },
        extraWarnings: function() {
            var meta = this.activeMetaSource;
            if (!meta) {
                return [];
            }
            var alignMsg = meta.alignmentWarning ? String(meta.alignmentWarning).trim() : "";
            var raw = asArray(meta.warnings);
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < raw.length; i++) {
                var txt = String(raw[i] || "").trim();
                if (!txt || txt === alignMsg || seen[txt]) {
                    continue;
                }
                if (meta.isPermutedNull && txt.toLowerCase().indexOf("permuted-label null") !== -1) {
                    continue;
                }
                seen[txt] = true;
                out.push(txt);
            }
            return out;
        },
        isFlatAudit: function() {
            return Boolean(this.auditResult && (this.auditResult.isFlatScore || this.auditResult.verdict === "flat_score"));
        },
        hasNonFlatAudit: function() {
            return Boolean(this.auditResult && !this.isFlatAudit);
        },
        publicationImageSrc: function() {
            if (this.publicationBlobUrl) {
                return this.publicationBlobUrl;
            }
            if (!this.auditResult) {
                return "";
            }
            if (typeof this.auditResult.plotPngDataUri === "string" && isValidPlotPayload(this.auditResult.plotPngDataUri)) {
                return String(this.auditResult.plotPngDataUri);
            }
            if (typeof this.auditResult.plotSvg === "string" && isValidPlotPayload(this.auditResult.plotSvg)) {
                var raw = String(this.auditResult.plotSvg);
                return raw.indexOf("data:") === 0 ? raw : "data:image/svg+xml;base64," + raw;
            }
            return "";
        },
        effectiveViewMode: function() {
            if (this.viewMode === "publication" && this.publicationImageSrc) {
                return "publication";
            }
            return "interactive";
        },
        verdictMeta: function() {
            var v = this.auditResult && this.auditResult.verdict ? String(this.auditResult.verdict) : "";
            if (v === "independent") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.verdict.independent"), tone: "emerald", icon: "el-icon-circle-check" };
            }
            if (v === "marginal") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.verdict.marginal"), tone: "amber", icon: "el-icon-warning-outline" };
            }
            if (v === "attenuated") {
                return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.verdict.attenuated"), tone: "amber", icon: "el-icon-warning" };
            }
            return { label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.verdict.not_significant"), tone: "slate", icon: "el-icon-info" };
        },
        collinearityMap: function() {
            var map = Object.create(null);
            if (!this.auditResult || !Array.isArray(this.auditResult.collinearity)) {
                return map;
            }
            for (var i = 0; i < this.auditResult.collinearity.length; i++) {
                var row = this.auditResult.collinearity[i];
                if (!row) {
                    continue;
                }
                if (row.covariateKey) {
                    map[String(row.covariateKey)] = row;
                }
                if (row.covariate) {
                    map[String(row.covariate)] = row;
                }
            }
            return map;
        },
        adjustedRows: function() {
            if (!this.auditResult || !Array.isArray(this.auditResult.adjustedTerms)) {
                return [];
            }
            var cMap = this.collinearityMap;
            return this.auditResult.adjustedTerms.map(function(row) {
                var vif = null;
                if (row && row.covariateKey && cMap[String(row.covariateKey)]) {
                    vif = cMap[String(row.covariateKey)];
                } else if (row && row.covariate && cMap[String(row.covariate)]) {
                    vif = cMap[String(row.covariate)];
                }
                return Object.assign({}, row, { vifInfo: vif });
            });
        },
        proxyRows: function() {
            if (!this.auditResult || !Array.isArray(this.auditResult.proxyChecks)) {
                return [];
            }
            return this.auditResult.proxyChecks;
        },
        pagedProxyRows: function() {
            var rows = this.proxyRows;
            var start = (this.proxyPage - 1) * this.proxyPageSize;
            return rows.slice(start, start + this.proxyPageSize);
        },
        subgroupRows: function() {
            if (!this.auditResult || !Array.isArray(this.auditResult.subgroups)) {
                return [];
            }
            return this.auditResult.subgroups;
        },
        aliasedTermsList: function() {
            if (!this.auditResult) {
                return [];
            }
            return asArray(this.auditResult.aliasedTerms).map(String).filter(Boolean);
        },
        effectMeasureLabel: function() {
            var sc = this.auditResult && this.auditResult.scoreSummary ? this.auditResult.scoreSummary : null;
            if (sc && sc.adjusted && sc.adjusted.effectMeasure) {
                return String(sc.adjusted.effectMeasure);
            }
            if (this.adjustedRows.length > 0 && this.adjustedRows[0].effectMeasure) {
                return String(this.adjustedRows[0].effectMeasure);
            }
            if (this.resolvedOutcomeMode === "survival") {
                return "HR";
            }
            if (this.resolvedOutcomeMode === "regression") {
                return "beta";
            }
            return "OR";
        },
        isRatioEffect: function() {
            var m = this.effectMeasureLabel;
            return m === "OR" || m === "HR";
        },
        forestHeightPx: function() {
            var count = 1;
            for (var i = 0; i < this.adjustedRows.length; i++) {
                if (this.adjustedRows[i] && !this.adjustedRows[i].aliased && isFiniteNumber(this.adjustedRows[i].estimate)) {
                    count += 1;
                }
            }
            return Math.max(300, Math.min(540, 120 + count * 34));
        },
        nestedCalloutText: function() {
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : null;
            if (!nm) {
                return "";
            }
            var parts = [];
            if (isFiniteNumber(nm.deltaMetric)) {
                var d = Number(nm.deltaMetric);
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.delta_metric", {
                    metric: nm.metricName || this.$t("globals.common.metric"),
                    delta: (d >= 0 ? "+" : "") + d.toFixed(3)
                }));
            }
            var pVal = isFiniteNumber(nm.deltaPValue) ? nm.deltaPValue : nm.lrPValue;
            if (isFiniteNumber(pVal)) {
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.p_value_inline", { value: fmtPValue(pVal) }));
            }
            return parts.join(" · ");
        },
        phGlobalText: function() {
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : null;
            if (!nm || !isFiniteNumber(nm.phGlobalPValue)) {
                return "";
            }
            return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.ph_global_p", { value: fmtPValue(nm.phGlobalPValue) });
        },
        phGlobalViolation: function() {
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : null;
            return Boolean(nm && isFiniteNumber(nm.phGlobalPValue) && Number(nm.phGlobalPValue) < 0.05);
        },
        nestedFootnoteText: function() {
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : null;
            if (!nm) {
                return "";
            }
            var pieces = [];
            if (isFiniteNumber(nm.lrPValue) && isFiniteNumber(nm.deltaPValue)) {
                pieces.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.lr_p", { value: fmtPValue(nm.lrPValue) }));
            }
            if (isFiniteNumber(nm.multinomialLrPValue)) {
                pieces.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.multinomial_lr_p", { value: fmtPValue(nm.multinomialLrPValue) }));
            }
            if (isFiniteNumber(nm.partialR2)) {
                pieces.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.partial_r2", { value: fmtFixed(nm.partialR2, 3) }));
            }
            if (nm.note) {
                pieces.push(String(nm.note));
            }
            return pieces.join(" · ");
        },
        kpiCards: function() {
            if (!this.hasNonFlatAudit) {
                return [];
            }
            var res = this.auditResult;
            var sc = res.scoreSummary || {};
            var unadj = sc.unadjusted || null;
            var adj = sc.adjusted || null;
            var nm = res.nestedModels || {};

            var unadjMeasure = unadj && unadj.effectMeasure ? unadj.effectMeasure : this.effectMeasureLabel;
            var adjMeasure = adj && adj.effectMeasure ? adj.effectMeasure : this.effectMeasureLabel;
            var unitTxt = res.scoreUnit
                ? String(res.scoreUnit)
                : (res.scoreScale === "raw"
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.raw_score_unit")
                    : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.per_sd_score_unit"));

            var card1 = {
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.unadjusted_eyebrow"),
                value: unadj && isFiniteNumber(unadj.estimate) ? unadjMeasure + " " + fmtFixed(unadj.estimate, 3) : "-",
                badge: unadj && isFiniteNumber(unadj.lower95) && isFiniteNumber(unadj.upper95)
                    ? "[" + fmtFixed(unadj.lower95, 2) + ", " + fmtFixed(unadj.upper95, 2) + "]"
                    : "",
                subtitle: unadj && isFiniteNumber(unadj.pValue)
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.p_with_unit", { value: fmtPValue(unadj.pValue), unit: unitTxt })
                    : unitTxt,
                tone: "blue"
            };

            var attenTxt = isFiniteNumber(sc.attenuationPct)
                ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.attenuation_pct", {
                    value: (Number(sc.attenuationPct) >= 0 ? "+" : "") + fmtFixed(sc.attenuationPct, 1)
                })
                : this.$tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.adjusted_for_covariates", this.selectedCovariates.length, {
                    count: this.selectedCovariates.length
                });
            var adjSig = adj && isFiniteNumber(adj.pValue) && Number(adj.pValue) < 0.05;
            var card2 = {
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.adjusted_eyebrow"),
                value: adj && isFiniteNumber(adj.estimate) ? adjMeasure + " " + fmtFixed(adj.estimate, 3) : "-",
                badge: adj && isFiniteNumber(adj.pValue)
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.p_value_inline", { value: fmtPValue(adj.pValue) })
                    : "",
                subtitle: adj && isFiniteNumber(adj.lower95) && isFiniteNumber(adj.upper95)
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.ci_with_detail", {
                        lower: fmtFixed(adj.lower95, 2),
                        upper: fmtFixed(adj.upper95, 2),
                        detail: attenTxt
                    })
                    : attenTxt,
                tone: adjSig ? "emerald" : "amber"
            };

            var deltaStr = isFiniteNumber(nm.deltaMetric)
                ? (Number(nm.deltaMetric) >= 0 ? "+" : "") + fmtFixed(nm.deltaMetric, 3) + " " + (nm.metricName || "")
                : "-";
            var incP = isFiniteNumber(nm.deltaPValue) ? nm.deltaPValue : nm.lrPValue;
            var combVal = nm.combined && isFiniteNumber(nm.combined.value) ? fmtFixed(nm.combined.value, 3) : "-";
            var covVal = nm.covariatesOnly && isFiniteNumber(nm.covariatesOnly.value) ? fmtFixed(nm.covariatesOnly.value, 3) : "-";
            var card3 = {
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.incremental_eyebrow"),
                value: deltaStr,
                badge: isFiniteNumber(incP)
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.p_value_inline", { value: fmtPValue(incP) })
                    : "",
                subtitle: isFiniteNumber(nm.partialR2)
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.combined_vs_cov_r2", {
                        combined: combVal,
                        covariates: covVal,
                        r2: fmtFixed(nm.partialR2, 3)
                    })
                    : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.combined_vs_cov", {
                        combined: combVal,
                        covariates: covVal
                    }),
                tone: isFiniteNumber(nm.deltaMetric) && Number(nm.deltaMetric) > 0 && isFiniteNumber(incP) && Number(incP) < 0.05 ? "emerald" : "indigo"
            };

            var maxProxy = null;
            var maxProxyAbs = -1;
            var proxyFlagCount = 0;
            for (var p = 0; p < this.proxyRows.length; p++) {
                var pr = this.proxyRows[p];
                if (pr && pr.proxyFlag) {
                    proxyFlagCount += 1;
                }
                if (pr && isFiniteNumber(pr.strength)) {
                    var ab = Math.abs(Number(pr.strength));
                    if (ab > maxProxyAbs) {
                        maxProxyAbs = ab;
                        maxProxy = pr;
                    }
                }
            }
            var maxVif = null;
            var maxVifVal = -1;
            var colList = Array.isArray(res.collinearity) ? res.collinearity : [];
            for (var v = 0; v < colList.length; v++) {
                var cr = colList[v];
                if (cr && isFiniteNumber(cr.gvifAdj) && Number(cr.gvifAdj) > maxVifVal) {
                    maxVifVal = Number(cr.gvifAdj);
                    maxVif = cr;
                }
            }
            var pValTxt = maxProxy ? fmtFixed(maxProxy.strength, 2) : "-";
            var vValTxt = maxVif ? fmtFixed(maxVif.gvifAdj, 2) : "-";
            var vifWarn = maxVif && (maxVif.status === "moderate" || maxVif.status === "severe");
            var card4SubParts = [
                maxProxy
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.top_proxy", { name: maxProxy.covariate })
                    : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.no_proxy_checks")
            ];
            if (maxVif) {
                card4SubParts.push(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.max_vif_suffix", { name: maxVif.covariate }));
            }
            var card4 = {
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.proxy_vif_eyebrow"),
                value: pValTxt + " / " + vValTxt,
                badge: proxyFlagCount > 0
                    ? this.$tc("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.proxy_flag_count", proxyFlagCount, { count: proxyFlagCount })
                    : (vifWarn
                        ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.vif_status_badge", { status: this.formatVifStatus(maxVif.status) })
                        : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.kpi.low_overlap")),
                subtitle: card4SubParts.join(" · "),
                tone: proxyFlagCount > 0 || vifWarn ? "amber" : "slate"
            };

            return [card1, card2, card3, card4];
        },
        pinBaseSignature: function() {
            return [
                "confounder_audit",
                this.source,
                String(this.resampleId || 0),
                String(this.resolvedModelId || 0),
                String(this.predictedObjectHash || "").slice(0, 12),
                this.selectedScoreColumn || "score",
                this.scoreScale,
                this.selectedCovariates.slice().sort().join(",")
            ].join("|");
        },
        isForestPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinBaseSignature + "|forest");
        },
        isNestedPinned: function() {
            void this.packTick;
            return isFigurePinned(this.pinBaseSignature + "|nested");
        },
        effectiveQueueId: function() {
            var storeQid = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedQueueID : null;
            var routeQid = this.$route && this.$route.query ? this.$route.query.queue : null;
            return parsePositiveInt(storeQid) || parsePositiveInt(routeQid) || 0;
        },
        confStateScope: function() {
            if (this.effectiveQueueId > 0) {
                return "exp:q" + String(this.effectiveQueueId) + ":conf";
            }
            var rid = parsePositiveInt(this.resampleId);
            if (rid !== null && rid > 0) {
                return "exp:r" + String(rid) + ":conf";
            }
            return "exp:ext:conf";
        },
        confCovariatesRecoveryContext: function() {
            return {
                view: "exploration_confounder_covariates",
                queueId: this.effectiveQueueId,
                resampleId: Number(this.resampleId) || 0,
                modelId: this.resolvedModelId,
                source: this.source,
                outcomeMode: this.resolvedOutcomeMode,
                allowRetry: Boolean(this.isInputReady)
            };
        },
        confAuditRecoveryContext: function() {
            return {
                view: "exploration_confounder_audit",
                queueId: this.effectiveQueueId,
                resampleId: Number(this.resampleId) || 0,
                modelId: this.resolvedModelId,
                source: this.source,
                outcomeMode: this.resolvedOutcomeMode,
                covariates: this.selectedCovariates.slice(0, 8),
                allowRetry: Boolean(this.canRunAudit)
            };
        }
    },
    watch: {
        confStateScope: function(newScope, oldScope) {
            if (newScope && newScope !== oldScope) {
                this.hydrateConfState();
            }
        },
        selectedCovariates: function() {
            this.schedulePersistConfState();
        },
        includePredictors: function() {
            this.schedulePersistConfState();
        },
        scoreScale: function() {
            this.schedulePersistConfState();
        },
        robustSE: function() {
            this.schedulePersistConfState();
        },
        stratifyNumeric: function() {
            this.schedulePersistConfState();
        },
        viewMode: function() {
            this.schedulePersistConfState();
        },
        activeTableTab: function() {
            this.schedulePersistConfState();
        },
        proxyRows: function() {
            this.proxyPage = 1;
        },
        modelId: function(nextVal) {
            if (isFiniteNumber(nextVal) && Number(nextVal) > 0) {
                this.activeModelId = Number(nextVal);
            }
        },
        rankedModels: function() {
            this.syncActiveModelId();
        },
        covariateFetchSignature: function() {
            this.loadCovariates();
        },
        effectiveViewMode: function(nextMode) {
            var self = this;
            if (nextMode === "interactive" && this.hasNonFlatAudit) {
                this.$nextTick(function() {
                    self.renderCharts();
                });
            }
        }
    },
    created: function() {
        this._blobRegistry = createBlobRegistry();
        this._renderEpoch = 0;
        this._isDestroyed = false;
        this._isHydratingConf = false;
        this._restoredCovariates = [];
        this._covCancelSource = null;
        this._auditCancelSource = null;
        this._forestChart = null;
        this._nestedChart = null;
        this._forestOption = null;
        this._nestedOption = null;
        var self = this;
        this._debouncedPersistConf = debounce(function() {
            self.persistConfState();
        }, 200);
        this.hydrateConfState();
        this.syncActiveModelId();
    },
    mounted: function() {
        var self = this;
        this._unsubPack = subscribeFigurePack(function() {
            self.packTick += 1;
        });
        this._onWindowResize = function() {
            self.resizeCharts();
        };
        window.addEventListener("resize", this._onWindowResize);
        if (typeof ResizeObserver !== "undefined" && this.$el) {
            this._resizeObserver = new ResizeObserver(function() {
                self.resizeCharts();
            });
            this._resizeObserver.observe(this.$el);
        }
        this.loadCovariates();
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        this._renderEpoch += 1;
        this.cancelRequests();
        if (this._debouncedPersistConf && typeof this._debouncedPersistConf.clear === "function") {
            this._debouncedPersistConf.clear();
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        if (this._unsubPack) {
            this._unsubPack();
            this._unsubPack = null;
        }
        if (this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
            this._onWindowResize = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        this.disposeCharts();
    },
    methods: {
        hydrateConfState: function() {
            var scope = this.confStateScope;
            if (!scope) {
                return;
            }
            var saved = readSessionState(scope, null);
            if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
                return;
            }
            this._isHydratingConf = true;
            if (Array.isArray(saved.selectedCovariates)) {
                var cleanCovs = saved.selectedCovariates
                    .filter(function(item) {
                        return typeof item === "string" && item.trim() !== "";
                    })
                    .slice(0, 8);
                this._restoredCovariates = cleanCovs.slice();
                this.selectedCovariates = cleanCovs;
            }
            if (typeof saved.includePredictors === "boolean") {
                this.includePredictors = saved.includePredictors;
            }
            if (typeof saved.scoreScale === "string" && saved.scoreScale.trim() !== "") {
                this.scoreScale = saved.scoreScale.trim();
            }
            if (typeof saved.robustSE === "boolean") {
                this.robustSE = saved.robustSE;
            }
            if (typeof saved.stratifyNumeric === "string" && saved.stratifyNumeric.trim() !== "") {
                this.stratifyNumeric = saved.stratifyNumeric.trim();
            }
            if (saved.viewMode === "interactive" || saved.viewMode === "publication") {
                this.viewMode = saved.viewMode;
            }
            if (saved.activeTableTab === "regression" || saved.activeTableTab === "proxy" || saved.activeTableTab === "subgroups") {
                this.activeTableTab = saved.activeTableTab;
            }
            var self = this;
            this.$nextTick(function() {
                self._isHydratingConf = false;
            });
        },
        schedulePersistConfState: function() {
            if (this._isHydratingConf || !this.confStateScope) {
                return;
            }
            if (this._debouncedPersistConf) {
                this._debouncedPersistConf();
            } else {
                this.persistConfState();
            }
        },
        persistConfState: function() {
            if (this._isHydratingConf || !this.confStateScope) {
                return;
            }
            writeSessionState(this.confStateScope, {
                selectedCovariates: Array.isArray(this.selectedCovariates) ? this.selectedCovariates.slice(0, 8) : [],
                includePredictors: Boolean(this.includePredictors),
                scoreScale: this.scoreScale || "sd",
                robustSE: Boolean(this.robustSE),
                stratifyNumeric: this.stratifyNumeric || "median",
                viewMode: this.viewMode === "publication" ? "publication" : "interactive",
                activeTableTab: this.activeTableTab || "regression"
            });
        },
        clearCovariatesError: function() {
            this.covariatesError = "";
            this.covariatesErrorObj = null;
        },
        clearAuditError: function() {
            this.auditError = "";
            this.auditErrorObj = null;
        },
        handleCovariatesRecoveryAction: function(action) {
            if (action && action.id === "retry") {
                this.loadCovariates();
            }
        },
        handleAuditRecoveryAction: function(action) {
            if (action && action.id === "retry") {
                this.runAudit(false);
            }
        },
        isFiniteNum: isFiniteNumber,
        formatFixed: fmtFixed,
        formatP: fmtPValue,
        formatMetricTag: function(name) {
            if (name === "rho") {
                return "\u03c1";
            }
            if (name === "epsilon2") {
                return "\u03b5\u00b2";
            }
            return name || this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tables.stat_fallback");
        },
        formatEstimator: function(code) {
            var mapped = translateEstimator(code);
            return mapped || "\u2014";
        },
        formatProxyTest: function(testName) {
            var raw = testName === null || testName === undefined ? "" : String(testName).trim();
            if (!raw) {
                return "\u2014";
            }
            var norm = raw.toLowerCase().replace(/[\s-]+/g, "_");
            if (norm === "spearman") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.spearman");
            }
            if (norm === "kruskal_wallis" || norm === "kruskal") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.kruskal_wallis");
            }
            if (norm === "wilcoxon" || norm === "wilcoxon_rank_sum" || norm === "mann_whitney") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.wilcoxon");
            }
            if (norm === "pearson") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.pearson");
            }
            if (norm === "kendall") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.kendall");
            }
            if (norm === "chi_square" || norm === "chisq" || norm === "chi_squared") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.chi_square");
            }
            if (norm === "fisher" || norm === "fisher_exact") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.fisher_exact");
            }
            if (norm === "anova" || norm === "one_way_anova") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.anova");
            }
            if (norm === "welch_t" || norm === "t_test") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.tests.welch_t");
            }
            return raw;
        },
        formatDataType: function(dataType) {
            var raw = dataType === null || dataType === undefined ? "" : String(dataType).trim();
            if (!raw) {
                return "";
            }
            var norm = raw.toLowerCase();
            if (norm === "numeric") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.numeric");
            }
            if (norm === "categorical") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.categorical");
            }
            if (norm === "factor") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.factor");
            }
            if (norm === "binary") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.binary");
            }
            if (norm === "ordinal") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.ordinal");
            }
            if (norm === "logical" || norm === "boolean") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.data_types.boolean");
            }
            return raw;
        },
        formatVifStatus: function(status) {
            var raw = status === null || status === undefined ? "" : String(status).trim().toLowerCase();
            if (raw === "severe") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.vif_status.severe");
            }
            if (raw === "moderate") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.vif_status.moderate");
            }
            if (raw === "ok") {
                return this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.vif_status.ok");
            }
            return status ? String(status) : "";
        },
        formatEffectCi: function(row) {
            if (!row || row.aliased || !isFiniteNumber(row.estimate)) {
                return "-";
            }
            var est = fmtFixed(row.estimate, 3);
            if (isFiniteNumber(row.lower95) && isFiniteNumber(row.upper95)) {
                return est + " [" + fmtFixed(row.lower95, 2) + ", " + fmtFixed(row.upper95, 2) + "]";
            }
            return est;
        },
        formatSubgroupPrimary: function(row) {
            if (!row || !isFiniteNumber(row.primaryMetric)) {
                return "-";
            }
            var prefix = row.primaryMetricName ? row.primaryMetricName + " " : "";
            var val = fmtFixed(row.primaryMetric, 3);
            if (isFiniteNumber(row.lower95) && isFiniteNumber(row.upper95)) {
                return prefix + val + " [" + fmtFixed(row.lower95, 2) + ", " + fmtFixed(row.upper95, 2) + "]";
            }
            return prefix + val;
        },
        vifTagType: function(status) {
            if (status === "severe") {
                return "danger";
            }
            if (status === "moderate") {
                return "warning";
            }
            if (status === "ok") {
                return "success";
            }
            return "info";
        },
        getAdjustedRowClass: function(ctx) {
            return ctx && ctx.row && ctx.row.isModelScore ? "cap-row-score" : "";
        },
        getProxyRowClass: function(ctx) {
            return ctx && ctx.row && ctx.row.proxyFlag ? "cap-row-proxy-flag" : "";
        },
        syncActiveModelId: function() {
            if (this.source !== "holdout") {
                return;
            }
            var list = this.normalizedRankedModels;
            if (isFiniteNumber(this.activeModelId) && Number(this.activeModelId) > 0) {
                if (list.length === 0) {
                    return;
                }
                for (var i = 0; i < list.length; i++) {
                    if (list[i].modelID === Number(this.activeModelId)) {
                        return;
                    }
                }
            }
            if (isFiniteNumber(this.modelId) && Number(this.modelId) > 0) {
                this.activeModelId = Number(this.modelId);
                return;
            }
            if (list.length > 0) {
                this.activeModelId = list[0].modelID;
            }
        },
        cancelRequests: function() {
            if (this._covCancelSource) {
                try {
                    this._covCancelSource.cancel("Cancelled stale covariate query");
                } catch (e) {
                    // Ignore cancel error
                }
                this._covCancelSource = null;
            }
            if (this._auditCancelSource) {
                try {
                    this._auditCancelSource.cancel("Cancelled stale confounder audit query");
                } catch (e2) {
                    // Ignore cancel error
                }
                this._auditCancelSource = null;
            }
        },
        handleScoreColumnChange: function() {
            this.loadCovariates();
        },
        clearPublicationBlob: function() {
            this._renderEpoch += 1;
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this.publicationBlobUrl = "";
            this.publicationSvgHash = "";
            this.publicationHasSvg = false;
        },
        resolveAuditMedia: function(msg) {
            var self = this;
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();
            if (!msg || typeof msg !== "object") {
                this.clearPublicationBlob();
                return;
            }
            var rawPng = typeof msg.plotPng !== "undefined" ? msg.plotPng : msg.plotPngDataUri;
            resolvePlotMediaSlot(rawPng, msg.plotSvg, nextRegistry)
                .then(function(slot) {
                    if (self._isDestroyed || epoch !== self._renderEpoch) {
                        nextRegistry.revokeAll();
                        return;
                    }
                    if (self._blobRegistry) {
                        self._blobRegistry.revokeAll(450);
                    }
                    self._blobRegistry = nextRegistry;
                    self.publicationBlobUrl = slot.url || "";
                    self.publicationSvgHash = slot.svgHash || "";
                    self.publicationHasSvg = Boolean(slot.hasSvg);
                })
                .catch(function() {
                    nextRegistry.revokeAll();
                });
        },
        loadCovariates: function() {
            this.cancelRequests();
            this.auditResult = null;
            this.clearPublicationBlob();
            this.auditError = "";
            this.auditErrorObj = null;
            this.covariatesError = "";
            this.covariatesErrorObj = null;
            this.disposeCharts();

            if (!this.isInputReady) {
                this.covariatesMeta = null;
                this._isHydratingConf = true;
                this.selectedCovariates = [];
                var selfNotReady = this;
                this.$nextTick(function() {
                    selfNotReady._isHydratingConf = false;
                });
                this.covariatesLoading = false;
                return;
            }

            var self = this;
            var cancelSrc = axios.CancelToken.source();
            this._covCancelSource = cancelSrc;
            this.covariatesLoading = true;

            var payload = {
                action: "covariates",
                source: this.source,
                includePredictors: Boolean(this.includePredictors)
            };
            if (this.outcomeMode) {
                payload.outcomeMode = this.outcomeMode;
            }
            if (this.source === "holdout") {
                payload.resampleID = Number(this.resampleId);
                payload.modelID = Number(this.resolvedModelId);
            } else {
                payload.predictedObjectHash = String(this.predictedObjectHash);
                if (this.selectedScoreColumn) {
                    payload.scoreColumn = this.selectedScoreColumn;
                }
                if (this.truthColumn) {
                    payload.truthColumn = this.truthColumn;
                }
                if (this.timeColumn) {
                    payload.timeColumn = this.timeColumn;
                }
                if (this.eventColumn) {
                    payload.eventColumn = this.eventColumn;
                }
            }

            fetchConfounderAudit(payload, { cancelToken: cancelSrc.token })
                .then(function(resp) {
                    if (self._covCancelSource !== cancelSrc) {
                        return;
                    }
                    self.covariatesLoading = false;
                    var data = resp && resp.data ? resp.data : null;
                    if (!data || data.success === false || !data.message || typeof data.message !== "object") {
                        self.covariatesMeta = null;
                        self.selectedCovariates = [];
                        var covFailMsg = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.messages.load_covariates_failed");
                        self.covariatesErrorObj = extractStructuredError(
                            { response: resp, message: covFailMsg },
                            self.confCovariatesRecoveryContext
                        );
                        self.covariatesError = self.covariatesErrorObj.message || covFailMsg;
                        return;
                    }
                    self.covariatesErrorObj = null;
                    var msg = data.message;
                    self.covariatesMeta = msg;

                    if (self.source === "external") {
                        var scoreOpts = self.availableScoreColumns.map(function(o) {
                            return o.key;
                        });
                        if (scoreOpts.indexOf(self.selectedScoreColumn) === -1) {
                            self.selectedScoreColumn = msg.scoreColumn || (scoreOpts.length > 0 ? scoreOpts[0] : "");
                        }
                    }

                    var classes = asArray(msg.classes).map(String).filter(Boolean);
                    if (classes.indexOf(self.selectedPositiveClass) === -1) {
                        self.selectedPositiveClass = msg.positiveClass || (classes.length > 0 ? classes[0] : "");
                    }

                    var covs = Array.isArray(msg.covariates) ? msg.covariates : [];
                    var eligibleMap = Object.create(null);
                    var recommendedKeys = [];
                    for (var i = 0; i < covs.length; i++) {
                        if (!covs[i] || !covs[i].key || covs[i].status === "excluded") {
                            continue;
                        }
                        eligibleMap[covs[i].key] = true;
                        if (covs[i].status === "recommended") {
                            recommendedKeys.push(covs[i].key);
                        }
                    }

                    var candidatePrev =
                        Array.isArray(self.selectedCovariates) && self.selectedCovariates.length > 0
                            ? self.selectedCovariates
                            : Array.isArray(self._restoredCovariates)
                            ? self._restoredCovariates
                            : [];
                    var retained = candidatePrev.filter(function(k) {
                        return Boolean(eligibleMap[k]);
                    });
                    if (retained.length > 0) {
                        self.selectedCovariates = retained.slice(0, 8);
                    } else {
                        self.selectedCovariates = recommendedKeys.slice(0, 3);
                    }
                    self._restoredCovariates = [];
                })
                .catch(function(err) {
                    if (self._covCancelSource === cancelSrc) {
                        self.covariatesLoading = false;
                    }
                    if (axios.isCancel(err) || self._covCancelSource !== cancelSrc) {
                        return;
                    }
                    var covErrObj = extractStructuredError(err, self.confCovariatesRecoveryContext);
                    self.covariatesErrorObj = covErrObj;
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.covariatesError = covErrObj.message || errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.messages.fetch_covariates_failed");
                });
        },
        runAudit: function(forceRefresh) {
            if (!this.canRunAudit) {
                return;
            }
            if (this._auditCancelSource) {
                try {
                    this._auditCancelSource.cancel("Cancelled superseded confounder audit");
                } catch (e) {
                    // Ignore cancel error
                }
            }
            var self = this;
            var cancelSrc = axios.CancelToken.source();
            this._auditCancelSource = cancelSrc;
            this.auditLoading = true;
            this.auditError = "";
            this.auditErrorObj = null;

            var payload = {
                action: "audit",
                source: this.source,
                covariates: this.selectedCovariates.slice(0, 8),
                includePredictors: Boolean(this.includePredictors),
                scoreScale: this.scoreScale,
                robustSE: Boolean(this.robustSE),
                stratifyNumeric: this.stratifyNumeric,
                forceRefresh: Boolean(forceRefresh)
            };
            if (this.resolvedOutcomeMode) {
                payload.outcomeMode = this.resolvedOutcomeMode;
            }
            if (this.availableClasses.length > 2 && this.selectedPositiveClass) {
                payload.positiveClass = this.selectedPositiveClass;
            }
            if (this.source === "holdout") {
                payload.resampleID = Number(this.resampleId);
                payload.modelID = Number(this.resolvedModelId);
            } else {
                payload.predictedObjectHash = String(this.predictedObjectHash);
                if (this.selectedScoreColumn) {
                    payload.scoreColumn = this.selectedScoreColumn;
                }
                if (this.truthColumn) {
                    payload.truthColumn = this.truthColumn;
                }
                if (this.timeColumn) {
                    payload.timeColumn = this.timeColumn;
                }
                if (this.eventColumn) {
                    payload.eventColumn = this.eventColumn;
                }
            }

            fetchConfounderAudit(payload, { cancelToken: cancelSrc.token })
                .then(function(resp) {
                    if (self._auditCancelSource !== cancelSrc) {
                        return;
                    }
                    self.auditLoading = false;
                    var data = resp && resp.data ? resp.data : null;
                    if (!data || data.success === false || !data.message || typeof data.message !== "object") {
                        var audFailMsg = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.messages.audit_failed");
                        self.auditErrorObj = extractStructuredError(
                            { response: resp, message: audFailMsg },
                            self.confAuditRecoveryContext
                        );
                        self.auditError = self.auditErrorObj.message || audFailMsg;
                        return;
                    }
                    self.auditErrorObj = null;
                    self.auditResult = data.message;
                    self.resolveAuditMedia(data.message);
                    self.viewMode = "interactive";
                    self.$nextTick(function() {
                        if (self.hasNonFlatAudit) {
                            self.renderCharts();
                        } else {
                            self.disposeCharts();
                        }
                    });
                })
                .catch(function(err) {
                    if (self._auditCancelSource === cancelSrc) {
                        self.auditLoading = false;
                    }
                    if (axios.isCancel(err) || self._auditCancelSource !== cancelSrc) {
                        return;
                    }
                    var audErrObj = extractStructuredError(err, self.confAuditRecoveryContext);
                    self.auditErrorObj = audErrObj;
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.auditError = audErrObj.message || errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.messages.execute_audit_failed");
                });
        },
        ensureChartInstance: function(propName, el) {
            if (!el) {
                return null;
            }
            var existing = this[propName];
            if (existing && existing.getDom && existing.getDom() !== el) {
                try {
                    existing.dispose();
                } catch (e) {
                    // Ignore dispose error
                }
                existing = null;
            }
            if (!existing) {
                existing = echarts.init(el, null, { renderer: "canvas" });
                this[propName] = existing;
            }
            return existing;
        },
        disposeCharts: function() {
            var keys = ["_forestChart", "_nestedChart"];
            for (var i = 0; i < keys.length; i++) {
                if (this[keys[i]]) {
                    try {
                        this[keys[i]].dispose();
                    } catch (e) {
                        // Ignore dispose error
                    }
                    this[keys[i]] = null;
                }
            }
        },
        resizeCharts: function() {
            if (this._forestChart) {
                try {
                    this._forestChart.resize();
                } catch (e) {
                    // Ignore resize error
                }
            }
            if (this._nestedChart) {
                try {
                    this._nestedChart.resize();
                } catch (e2) {
                    // Ignore resize error
                }
            }
        },
        renderCharts: function() {
            if (!this.hasNonFlatAudit || this.effectiveViewMode !== "interactive") {
                return;
            }
            this.renderForestPlot();
            this.renderNestedPlot();
            this.resizeCharts();
        },
        renderForestPlot: function() {
            var self = this;
            var chart = this.ensureChartInstance("_forestChart", this.$refs.forestCanvas);
            if (!chart) {
                return;
            }
            var res = this.auditResult;
            var isRatio = this.isRatioEffect;
            var nullVal = isRatio ? 1.0 : 0.0;
            var measure = this.effectMeasureLabel;
            var items = [];

            var unadj = res.scoreSummary && res.scoreSummary.unadjusted ? res.scoreSummary.unadjusted : null;
            if (unadj && isFiniteNumber(unadj.estimate)) {
                items.push({
                    label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.score_unadjusted"),
                    covariate: unadj.covariate || this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.score_covariate_fallback"),
                    estimate: Number(unadj.estimate),
                    lower95: isFiniteNumber(unadj.lower95) ? Number(unadj.lower95) : Number(unadj.estimate),
                    upper95: isFiniteNumber(unadj.upper95) ? Number(unadj.upper95) : Number(unadj.estimate),
                    se: unadj.se,
                    pValue: unadj.pValue,
                    qValue: unadj.qValue,
                    estimator: unadj.estimator || res.estimator || "",
                    kind: "unadjusted_score"
                });
            }

            for (var i = 0; i < this.adjustedRows.length; i++) {
                var r = this.adjustedRows[i];
                if (!r || r.aliased || !isFiniteNumber(r.estimate)) {
                    continue;
                }
                items.push({
                    label: r.isModelScore
                        ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.score_adjusted")
                        : String(r.term || r.covariate || this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.term_fallback")),
                    covariate: String(r.covariate || r.term || ""),
                    estimate: Number(r.estimate),
                    lower95: isFiniteNumber(r.lower95) ? Number(r.lower95) : Number(r.estimate),
                    upper95: isFiniteNumber(r.upper95) ? Number(r.upper95) : Number(r.estimate),
                    se: r.se,
                    pValue: r.pValue,
                    qValue: r.qValue,
                    estimator: r.estimator || res.estimator || "",
                    kind: r.isModelScore ? "adjusted_score" : "covariate"
                });
            }

            // Reverse so Model Score (Unadjusted) sits visually at the top of the plot
            items.reverse();

            var clampedAny = false;
            var categories = [];
            var customData = [];
            var linMin = nullVal;
            var linMax = nullVal;
            var narrow = typeof window !== "undefined" && window.innerWidth < 520;
            var maxChars = narrow ? 15 : 22;

            for (var idx = 0; idx < items.length; idx++) {
                var it = items[idx];
                categories.push(truncateLabel(it.label, maxChars));
                var plotEst = it.estimate;
                var plotLo = it.lower95;
                var plotHi = it.upper95;
                var clipLo = 0;
                var clipHi = 0;

                if (isRatio) {
                    if (it.lower95 < LOG_CLAMP_MIN) {
                        clipLo = 1;
                        clampedAny = true;
                    }
                    if (it.upper95 > LOG_CLAMP_MAX) {
                        clipHi = 1;
                        clampedAny = true;
                    }
                    plotEst = clampLogVal(it.estimate);
                    plotLo = clampLogVal(it.lower95);
                    plotHi = clampLogVal(it.upper95);
                } else {
                    if (plotLo < linMin) {
                        linMin = plotLo;
                    }
                    if (plotHi > linMax) {
                        linMax = plotHi;
                    }
                    if (plotEst < linMin) {
                        linMin = plotEst;
                    }
                    if (plotEst > linMax) {
                        linMax = plotEst;
                    }
                }

                customData.push({
                    value: [plotEst, idx, plotLo, plotHi, clipLo, clipHi],
                    meta: it
                });
            }
            this.forestHasClamped = clampedAny;

            var xAxisCfg;
            if (isRatio) {
                var logMin = 0.5;
                var logMax = 2.0;
                for (var li = 0; li < customData.length; li++) {
                    var vArr = customData[li].value;
                    if (vArr[2] < logMin) {
                        logMin = vArr[2];
                    }
                    if (vArr[3] > logMax) {
                        logMax = vArr[3];
                    }
                }
                xAxisCfg = {
                    type: "log",
                    min: Math.max(LOG_CLAMP_MIN, Number((logMin * 0.78).toFixed(3))),
                    max: Math.min(LOG_CLAMP_MAX, Number((logMax * 1.28).toFixed(2))),
                    name: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.xaxis_ratio", { measure: measure }),
                    nameLocation: "middle",
                    nameGap: 30,
                    nameTextStyle: { fontWeight: "bold", color: "#334155", fontSize: 11.5 },
                    axisLabel: {
                        color: "#475569",
                        fontSize: 11,
                        formatter: function(val) {
                            return val >= 1 ? String(Number(val.toFixed(1))) : String(Number(val.toFixed(2)));
                        }
                    },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                };
            } else {
                var span = Math.max(0.2, linMax - linMin);
                var pad = span * 0.16;
                xAxisCfg = {
                    type: "value",
                    min: Number((linMin - pad).toFixed(3)),
                    max: Number((linMax + pad).toFixed(3)),
                    name: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.xaxis_linear"),
                    nameLocation: "middle",
                    nameGap: 30,
                    nameTextStyle: { fontWeight: "bold", color: "#334155", fontSize: 11.5 },
                    axisLabel: { color: "#475569", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                };
            }

            var leftMargin = narrow ? 116 : 164;
            var opt = {
                animationDuration: 240,
                backgroundColor: "#ffffff",
                grid: { left: leftMargin, right: 24, top: 24, bottom: 52, containLabel: false },
                tooltip: {
                    trigger: "item",
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        var meta = params && params.data && params.data.meta ? params.data.meta : null;
                        if (!meta) {
                            return "";
                        }
                        var v = params.data.value || [];
                        var clipNote = (v[4] === 1 || v[5] === 1)
                            ? " <em>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_clamped")) + "</em>"
                            : "";
                        var lines = [
                            "<strong>" + escapeHtml(meta.label) + "</strong>",
                            escapeHtml(measure) + ": <strong>" + escapeHtml(fmtFixed(meta.estimate, 3)) + "</strong>",
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_ci", {
                                lower: fmtFixed(meta.lower95, 3),
                                upper: fmtFixed(meta.upper95, 3)
                            })) + clipNote,
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_se_p", {
                                se: fmtFixed(meta.se, 3),
                                p: fmtPValue(meta.pValue)
                            }))
                        ];
                        if (isFiniteNumber(meta.qValue)) {
                            lines.push(escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_bh_q", {
                                q: fmtPValue(meta.qValue)
                            })));
                        }
                        if (meta.estimator) {
                            lines.push(escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_estimator", {
                                estimator: self.formatEstimator(meta.estimator)
                            })));
                        }
                        return lines.join("<br/>");
                    }
                },
                xAxis: xAxisCfg,
                yAxis: {
                    type: "category",
                    data: categories,
                    name: "",
                    nameLocation: "middle",
                    nameGap: 48,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: false },
                    axisLabel: { color: "#1e293b", fontSize: 11.5 }
                },
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.series_effect_estimate"),
                        type: "custom",
                        renderItem: function(params, api) {
                            var est = api.value(0);
                            var yIdx = api.value(1);
                            var lo = api.value(2);
                            var hi = api.value(3);
                            var clipLo = api.value(4);
                            var clipHi = api.value(5);
                            var pEst = api.coord([est, yIdx]);
                            var pLo = api.coord([lo, yIdx]);
                            var pHi = api.coord([hi, yIdx]);
                            if (!isFinite(pEst[0]) || !isFinite(pEst[1]) || !isFinite(pLo[0]) || !isFinite(pHi[0])) {
                                return null;
                            }
                            var rowObj = customData[params.dataIndex];
                            var kind = rowObj && rowObj.meta ? rowObj.meta.kind : "covariate";
                            var color = kind === "adjusted_score"
                                ? PANDORA_PALETTE[2]
                                : (kind === "unadjusted_score" ? PANDORA_PALETTE[0] : "#475569");
                            var y = pEst[1];
                            var children = [
                                {
                                    type: "line",
                                    shape: { x1: pLo[0], y1: y, x2: pHi[0], y2: y },
                                    style: { stroke: color, lineWidth: kind === "covariate" ? 1.8 : 2.5 }
                                }
                            ];
                            if (clipLo === 1) {
                                children.push({
                                    type: "polygon",
                                    shape: { points: [[pLo[0], y], [pLo[0] + 6, y - 4], [pLo[0] + 6, y + 4]] },
                                    style: { fill: color }
                                });
                            } else {
                                children.push({
                                    type: "line",
                                    shape: { x1: pLo[0], y1: y - 4.5, x2: pLo[0], y2: y + 4.5 },
                                    style: { stroke: color, lineWidth: 1.6 }
                                });
                            }
                            if (clipHi === 1) {
                                children.push({
                                    type: "polygon",
                                    shape: { points: [[pHi[0], y], [pHi[0] - 6, y - 4], [pHi[0] - 6, y + 4]] },
                                    style: { fill: color }
                                });
                            } else {
                                children.push({
                                    type: "line",
                                    shape: { x1: pHi[0], y1: y - 4.5, x2: pHi[0], y2: y + 4.5 },
                                    style: { stroke: color, lineWidth: 1.6 }
                                });
                            }
                            if (kind === "covariate") {
                                children.push({
                                    type: "circle",
                                    shape: { cx: pEst[0], cy: y, r: 5 },
                                    style: { fill: color, stroke: "#ffffff", lineWidth: 1.4 }
                                });
                            } else {
                                var rDia = 6.8;
                                children.push({
                                    type: "polygon",
                                    shape: {
                                        points: [
                                            [pEst[0], y - rDia],
                                            [pEst[0] + rDia, y],
                                            [pEst[0], y + rDia],
                                            [pEst[0] - rDia, y]
                                        ]
                                    },
                                    style: { fill: color, stroke: "#ffffff", lineWidth: 1.4 }
                                });
                            }
                            return { type: "group", children: children };
                        },
                        data: customData,
                        markLine: {
                            silent: true,
                            symbol: "none",
                            lineStyle: { color: "#94a3b8", type: "dashed", width: 1.6 },
                            label: {
                                formatter: isRatio
                                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.null_ratio")
                                    : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.null_linear"),
                                position: "insideEndTop",
                                color: "#64748b",
                                fontSize: 10.5
                            },
                            data: [{ xAxis: nullVal }]
                        }
                    }
                ]
            };

            this._forestOption = opt;
            chart.setOption(opt, true);
        },
        renderNestedPlot: function() {
            var self = this;
            var chart = this.ensureChartInstance("_nestedChart", this.$refs.nestedCanvas);
            if (!chart) {
                return;
            }
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : {};
            var metricName = nm.metricName || this.$t("globals.common.metric");
            var entries = [
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_score_only_axis"),
                    full: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_score_only_full"),
                    obj: nm.scoreOnly || {},
                    color: PANDORA_PALETTE[0]
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_cov_only_axis"),
                    full: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_cov_only_full"),
                    obj: nm.covariatesOnly || {},
                    color: "#64748b"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_combined_axis"),
                    full: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.nested_combined_full"),
                    obj: nm.combined || {},
                    color: PANDORA_PALETTE[2]
                }
            ];

            var cats = [];
            var barData = [];
            var errData = [];
            var minVal = null;
            var maxVal = null;

            for (var i = 0; i < entries.length; i++) {
                var e = entries[i];
                cats.push(e.label);
                var val = isFiniteNumber(e.obj.value) ? Number(e.obj.value) : null;
                var lo = isFiniteNumber(e.obj.lower95) ? Number(e.obj.lower95) : val;
                var hi = isFiniteNumber(e.obj.upper95) ? Number(e.obj.upper95) : val;
                if (val !== null) {
                    if (minVal === null || lo < minVal) {
                        minVal = lo;
                    }
                    if (maxVal === null || hi > maxVal) {
                        maxVal = hi;
                    }
                }
                barData.push({
                    value: val,
                    full: e.full,
                    lower95: lo,
                    upper95: hi,
                    itemStyle: { color: e.color, borderRadius: [6, 6, 0, 0] }
                });
                if (val !== null && lo !== null && hi !== null && hi > lo) {
                    errData.push([i, lo, hi, val]);
                }
            }

            var isBoundedUnit = metricName === "AUROC" || metricName === "C-Index" || metricName === "CIndex";
            var yMin = 0;
            var yMax = 1;
            if (isBoundedUnit) {
                yMin = minVal !== null && minVal < 0.4 ? Math.max(0, Number((minVal - 0.08).toFixed(2))) : 0.4;
                yMax = 1.02;
            } else if (minVal !== null && maxVal !== null) {
                var span = Math.max(0.15, maxVal - minVal);
                yMin = minVal >= 0 ? 0 : Number((minVal - span * 0.18).toFixed(3));
                yMax = Number((maxVal + span * 0.22).toFixed(3));
            }

            var opt = {
                animationDuration: 240,
                backgroundColor: "#ffffff",
                grid: { left: 68, right: 24, top: 28, bottom: 54, containLabel: false },
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(params) {
                        if (!Array.isArray(params) || params.length === 0) {
                            return "";
                        }
                        var d = params[0].data || {};
                        var lines = [
                            "<strong>" + escapeHtml(d.full || params[0].name) + "</strong>",
                            escapeHtml(metricName) + ": <strong>" + escapeHtml(fmtFixed(d.value, 3)) + "</strong>"
                        ];
                        if (isFiniteNumber(d.lower95) && isFiniteNumber(d.upper95)) {
                            lines.push(escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.tooltip_ci", {
                                lower: fmtFixed(d.lower95, 3),
                                upper: fmtFixed(d.upper95, 3)
                            })));
                        }
                        return lines.join("<br/>");
                    }
                },
                xAxis: {
                    type: "category",
                    data: cats,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { show: false },
                    axisLabel: { color: "#1e293b", fontSize: 11.5, lineHeight: 15 }
                },
                yAxis: {
                    type: "value",
                    min: yMin,
                    max: yMax,
                    name: metricName,
                    nameLocation: "middle",
                    nameGap: 48,
                    nameTextStyle: { fontWeight: "bold", color: "#334155", fontSize: 11.5 },
                    axisLabel: { color: "#475569", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9" }}
                },
                series: [
                    {
                        name: metricName,
                        type: "bar",
                        barMaxWidth: 58,
                        data: barData,
                        label: {
                            show: true,
                            position: "top",
                            distance: 10,
                            color: "#0f172a",
                            fontSize: 11.5,
                            fontWeight: "bold",
                            formatter: function(p) {
                                return isFiniteNumber(p.value) ? Number(p.value).toFixed(3) : "";
                            }
                        }
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.charts.ci_95_label"),
                        type: "custom",
                        silent: true,
                        z: 5,
                        renderItem: function(params, api) {
                            var xIdx = api.value(0);
                            var loPt = api.coord([xIdx, api.value(1)]);
                            var hiPt = api.coord([xIdx, api.value(2)]);
                            if (!isFinite(loPt[0]) || !isFinite(loPt[1]) || !isFinite(hiPt[1])) {
                                return null;
                            }
                            var x = loPt[0];
                            return {
                                type: "group",
                                children: [
                                    {
                                        type: "line",
                                        shape: { x1: x, y1: loPt[1], x2: x, y2: hiPt[1] },
                                        style: { stroke: "#0f172a", lineWidth: 2 }
                                    },
                                    {
                                        type: "line",
                                        shape: { x1: x - 6, y1: loPt[1], x2: x + 6, y2: loPt[1] },
                                        style: { stroke: "#0f172a", lineWidth: 2 }
                                    },
                                    {
                                        type: "line",
                                        shape: { x1: x - 6, y1: hiPt[1], x2: x + 6, y2: hiPt[1] },
                                        style: { stroke: "#0f172a", lineWidth: 2 }
                                    }
                                ]
                            };
                        },
                        data: errData
                    }
                ]
            };

            this._nestedOption = opt;
            chart.setOption(opt, true);
        },
        exportChartSvg: function(which) {
            var opt = which === "forest" ? this._forestOption : this._nestedOption;
            var svgXml = renderEchartsOptionToSvg(echarts, opt, 860, Math.max(420, this.forestHeightPx + 80));
            if (!svgXml) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.messages.export_svg_failed"));
                return;
            }
            var fname = "pandora_confounder_" + which + "_" + this.source + ".svg";
            triggerBlobDownload(new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" }), fname);
        },
        handlePinChart: function(which) {
            var self = this;
            var opt = which === "forest" ? this._forestOption : this._nestedOption;
            var isForest = which === "forest";
            var title = isForest
                ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.forest_title", { measure: this.effectMeasureLabel })
                : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.nested_title", {
                    metric: (this.auditResult && this.auditResult.nestedModels && this.auditResult.nestedModels.metricName) || this.$t("globals.common.metric")
                });
            var subtitle = (this.auditResult && this.auditResult.modelLabel ? this.auditResult.modelLabel + " · " : "") +
                (this.source === "external"
                    ? this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.source_external")
                    : this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.source_holdout"));
            var sig = this.pinBaseSignature + "|" + which;
            var svgXml = isFigurePinned(sig) ? "" : renderEchartsOptionToSvg(echarts, opt, 860, Math.max(420, this.forestHeightPx + 80));
            if (!isFigurePinned(sig) && !svgXml) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.no_chart"));
                return;
            }
            togglePinFigure({
                signature: sig,
                stage: this.source === "external" ? "external_validation" : "exploration_confounder",
                title: title,
                subtitle: subtitle,
                svgText: svgXml,
                caption: title + (this.auditResult && this.auditResult.headline ? " - " + this.auditResult.headline : "")
            })
                .then(function(res) {
                    if (res && res.pinned) {
                        self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.pinned_success"));
                    } else {
                        self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.removed_info"));
                    }
                })
                .catch(function(err) {
                    self.$message.warning((err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.ConfounderAuditPanel.pin.update_failed"));
                });
        },
        handleDownloadCsv: function() {
            if (!this.auditResult || !this.auditResult.saveCsvHash) {
                return;
            }
            var suffix = this.source === "external" ? "external" : "r" + String(this.resampleId || 0);
            downloadSavedObject(this.auditResult.saveCsvHash, "pandora_confounder_audit_" + suffix + ".csv").catch(function() {});
        },
        handleDownloadPublicationSvg: function() {
            if (!this.auditResult) {
                return;
            }
            var suffix = this.source === "external" ? "external" : "r" + String(this.resampleId || 0);
            var fname = "pandora_confounder_audit_" + suffix + ".svg";
            if (this.publicationSvgHash) {
                downloadPlotSvgAsset(this.publicationSvgHash, fname);
            } else if (this.auditResult.plotSvg && isValidPlotPayload(this.auditResult.plotSvg)) {
                downloadPlotSvgAsset(this.auditResult.plotSvg, fname);
            } else if (this.auditResult.plotSvgHash) {
                downloadSavedObject(this.auditResult.plotSvgHash, fname).catch(function() {});
            }
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.confounder-audit-panel {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    overflow-x: hidden;
}

.cap-toolbar {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.cap-controls-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 10px;
    min-width: 0;
}

.cap-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
}

.cap-field-covs {
    flex: 1 1 260px;
}

.cap-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #475569;
}

.cap-label-row {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.cap-scale-wrap {
    display: inline-flex;
    align-items: center;
}

.cap-th-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    line-height: 1.25;
}

.cap-select-sm {
    width: 145px;
    max-width: 100%;
}

.cap-select-md {
    width: 190px;
    max-width: 100%;
}

.cap-select-lg {
    width: 225px;
    max-width: 100%;
}

.cap-select-covs {
    width: 100%;
    min-width: 200px;
    max-width: 100%;
}

.cap-cov-opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.cap-cov-name {
    font-weight: 600;
    color: #0f172a;
}

.cap-cov-meta {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #64748b;
}

.cap-cov-tag {
    padding: 0 5px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 700;

    &.is-pred {
        background: #fef3c7;
        color: #92400e;
    }

    &.is-excl {
        background: #f1f5f9;
        color: #64748b;
    }
}

.cap-switch-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 10px;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    background: #f8fafc;
    min-height: 28px;
    max-width: 100%;
    box-sizing: border-box;
}

.cap-switch-text {
    font-size: 11.5px;
    font-weight: 600;
    color: #334155;
    line-height: 1.25;
}

.cap-actions-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid #f1f5f9;
}

.cap-meta-pills,
.cap-btn-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
    min-width: 0;
}

.cap-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;

    &.is-emerald {
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
    }

    &.is-blue {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
    }

    &.is-amber {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }

    &.is-indigo {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }

    &.is-slate {
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;
    }
}

.cap-alert {
    margin-bottom: 10px;
}

.cap-empty-card {
    background: #ffffff;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    padding: 28px 20px;
    text-align: center;
    margin-bottom: 12px;

    &.is-warn {
        background: #fffbeb;
        border-color: #f59e0b;
    }

    &.is-muted {
        background: #f8fafc;
    }
}

.cap-loading-spacer {
    height: 96px;
}

.cap-empty-icon {
    font-size: 28px;
    color: #2563eb;
    margin-bottom: 8px;

    &.is-warn {
        color: #d97706;
    }
}

.cap-empty-title {
    font-size: 14.5px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 6px;
}

.cap-empty-desc {
    max-width: 620px;
    margin: 0 auto 12px;
    font-size: 12.5px;
    line-height: 1.5;
    color: #475569;
}

.cap-verdict-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 11px 14px;
    border-radius: 10px;
    margin-bottom: 12px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;

    &.is-emerald {
        background: #ecfdf5;
        border-color: #6ee7b7;
        color: #065f46;
    }

    &.is-amber {
        background: #fffbeb;
        border-color: #fcd34d;
        color: #92400e;
    }

    &.is-slate {
        background: #f1f5f9;
        border-color: #cbd5e1;
        color: #1e293b;
    }
}

.cap-verdict-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    font-size: 11.5px;
    font-weight: 800;
    white-space: nowrap;
}

.cap-verdict-headline {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    flex: 1 1 260px;
}

.cap-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
}

.cap-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-top: 3px solid #94a3b8;
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;

    &.is-blue {
        border-top-color: #2563eb;
    }

    &.is-emerald {
        border-top-color: #059669;
    }

    &.is-indigo {
        border-top-color: #4f46e5;
    }

    &.is-amber {
        border-top-color: #d97706;
    }
}

.cap-kpi-eyebrow {
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
}

.cap-kpi-main {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
}

.cap-kpi-val {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
}

.cap-kpi-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
}

.cap-kpi-sub {
    margin-top: 4px;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.35;
}

.cap-charts-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 12px;
}

.cap-chart-card,
.cap-pub-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px;
    min-width: 0;
    box-sizing: border-box;
}

.cap-pub-card {
    margin-bottom: 12px;
}

.cap-chart-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 8px;
    margin-bottom: 6px;
    border-bottom: 1px solid #f1f5f9;
}

.cap-chart-title-wrap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.cap-chart-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.cap-chart-sub {
    font-size: 11.5px;
    color: #64748b;
}

.cap-delta-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
}

.cap-ph-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #eef2ff;
    color: #3730a3;
    border: 1px solid #c7d2fe;

    &.is-warn {
        background: #fffbeb;
        color: #b45309;
        border-color: #fde68a;
    }
}

.cap-chart-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
}

.cap-echarts-box {
    width: 100%;
    min-height: 300px;
}

.cap-chart-footnote {
    margin-top: 6px;
    font-size: 11px;
    color: #64748b;
    line-height: 1.35;
}

.cap-pub-img-wrap {
    width: 100%;
    overflow-x: auto;
    text-align: center;
}

.cap-pub-img {
    max-width: 100%;
    height: auto;
    display: inline-block;
    border-radius: 6px;
}

.cap-tables-card {
    border-radius: 12px;
    border: 1px solid #e2e8f0;
}

.cap-table-scroll {
    width: 100%;
    overflow-x: auto;
}

.cap-score-term {
    font-weight: 700;
    color: #0f172a;
}

.cap-tabular {
    font-variant-numeric: tabular-nums;
}

.confounder-audit-panel /deep/ .cap-row-score td {
    background-color: #eff6ff !important;
}

.confounder-audit-panel /deep/ .cap-row-proxy-flag td {
    background-color: #fffbeb !important;
}

.cap-table-pagination {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
}

@media (max-width: 1024px) {
    .cap-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .cap-charts-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media (max-width: 600px) {
    .cap-toolbar {
        padding: 10px;
    }
    .cap-select-sm,
    .cap-select-md,
    .cap-select-lg,
    .cap-field {
        width: 100%;
    }
    .cap-select-covs {
        min-width: 0;
    }
    .cap-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
