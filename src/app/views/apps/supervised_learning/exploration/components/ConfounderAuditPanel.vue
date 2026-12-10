<template>
    <div class="confounder-audit-panel">
        <!-- Control Strip -->
        <div class="cap-toolbar">
            <div class="cap-controls-row">
                <div v-if="source === 'holdout' && normalizedRankedModels.length > 0" class="cap-field">
                    <label class="cap-label">Model</label>
                    <el-select
                        v-model="activeModelId"
                        size="mini"
                        class="cap-select-md"
                        placeholder="Select model"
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
                    <label class="cap-label">Score Column</label>
                    <el-select
                        v-model="selectedScoreColumn"
                        size="mini"
                        class="cap-select-lg"
                        placeholder="Select score column"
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
                    <label class="cap-label">Positive Class</label>
                    <el-select
                        v-model="selectedPositiveClass"
                        size="mini"
                        class="cap-select-sm"
                        placeholder="Class"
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
                    <label class="cap-label">Covariates (1&ndash;8)</label>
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
                        placeholder="Select candidate confounders..."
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
                                    <span class="cap-cov-type">{{ cov.dataType }}</span>
                                    <span v-if="cov.naPct > 0">{{ formatFixed(cov.naPct, 1) }}% NA</span>
                                    <span v-if="cov.isPredictor" class="cap-cov-tag is-pred">predictor</span>
                                    <span v-if="cov.status === 'excluded'" class="cap-cov-tag is-excl">
                                        {{ cov.excludeReason || "excluded" }}
                                    </span>
                                </span>
                            </div>
                        </el-option>
                    </el-select>
                </div>

                <div class="cap-switch-chip" title="Allow variables used inside the trained model to inspect variance inflation (collinearity audit)">
                    <el-switch v-model="includePredictors" size="mini"></el-switch>
                    <span class="cap-switch-text">Include model predictors (collinearity audit)</span>
                </div>
            </div>

            <div class="cap-actions-row">
                <div class="cap-meta-pills">
                    <span v-if="alignmentBadge" class="cap-pill" :class="'is-' + alignmentBadge.tone">
                        <i :class="alignmentBadge.icon" aria-hidden="true"></i>
                        {{ alignmentBadge.label }}
                    </span>
                    <span v-if="activeOutcomeDisplay" class="cap-pill is-slate">
                        Outcome: {{ activeOutcomeDisplay }}
                    </span>
                    <span v-if="activeMetaSource && activeMetaSource.nTotal != null" class="cap-pill is-slate">
                        n = {{ activeMetaSource.nTotal }}
                        <template v-if="auditResult && auditResult.nComplete != null">
                            ({{ auditResult.nComplete }} complete)
                        </template>
                    </span>
                    <span v-if="auditResult && auditResult.epv != null" class="cap-pill" :class="Number(auditResult.epv) < 10 ? 'is-amber' : 'is-slate'">
                        EPV: {{ formatFixed(auditResult.epv, 1) }}
                    </span>
                    <span v-if="auditResult && auditResult.estimator === 'bayesglm_separation_fallback'" class="cap-pill is-amber">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        BayesGLM separation fallback
                    </span>
                </div>

                <div class="cap-btn-group">
                    <el-radio-group v-model="scoreScale" size="mini" title="Model score scaling unit">
                        <el-radio-button label="sd">Per 1-SD</el-radio-button>
                        <el-radio-button label="raw">Raw</el-radio-button>
                    </el-radio-group>

                    <el-button
                        type="primary"
                        size="mini"
                        round
                        icon="el-icon-video-play"
                        :loading="auditLoading"
                        :disabled="!canRunAudit"
                        @click="runAudit(false)"
                    >
                        Run Audit
                    </el-button>

                    <el-button
                        v-if="auditResult"
                        size="mini"
                        plain
                        round
                        icon="el-icon-refresh"
                        :loading="auditLoading"
                        :disabled="!canRunAudit"
                        title="Recompute confounder audit bypassing cache"
                        @click="runAudit(true)"
                    ></el-button>

                    <el-button
                        v-if="auditResult && auditResult.saveCsvHash"
                        size="mini"
                        plain
                        round
                        icon="el-icon-download"
                        title="Download confounder audit results CSV"
                        @click="handleDownloadCsv"
                    >
                        CSV
                    </el-button>

                    <el-radio-group v-if="hasNonFlatAudit && publicationImageSrc" v-model="viewMode" size="mini">
                        <el-radio-button label="interactive">Interactive</el-radio-button>
                        <el-radio-button label="publication">Publication</el-radio-button>
                    </el-radio-group>
                </div>
            </div>
        </div>

        <!-- Contextual Notices & Guardrail Banners -->
        <el-alert
            v-if="activeMetaSource && activeMetaSource.isPermutedNull"
            type="warning"
            title="Permuted Null Twin Model"
            description="This model was trained on a permuted-label null control dataset. Model score associations represent empirical null behavior."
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

        <el-alert
            v-if="covariatesError"
            type="error"
            :title="covariatesError"
            show-icon
            :closable="true"
            class="cap-alert"
            @close="covariatesError = ''"
        ></el-alert>

        <el-alert
            v-if="auditError"
            type="error"
            :title="auditError"
            show-icon
            :closable="true"
            class="cap-alert"
            @close="auditError = ''"
        ></el-alert>

        <!-- Empty / Loading / Flat-Score Diagnostic States -->
        <div
            v-if="covariatesLoading"
            key="cap-state-cov-loading"
            class="cap-empty-card"
            v-loading="true"
            element-loading-text="Scanning cohort metadata for candidate covariates..."
        >
            <div class="cap-loading-spacer"></div>
        </div>

        <div
            v-else-if="!isInputReady"
            key="cap-state-not-ready"
            class="cap-empty-card"
        >
            <i class="el-icon-s-check cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">Confounder Independence Auditor</div>
            <p class="cap-empty-desc">
                {{ source === "external"
                    ? "Run external cohort predictions with a ground-truth outcome column to audit model score independence against clinical covariates."
                    : "Select a dataset split and at least one trained model to inspect candidate holdout covariates."
                }}
            </p>
        </div>

        <div
            v-else-if="covariatesMeta && eligibleCovariates.length === 0"
            key="cap-state-no-covariates"
            class="cap-empty-card is-muted"
        >
            <i class="el-icon-info cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">No unselected non-predictor covariates available</div>
            <p class="cap-empty-desc">
                All {{ covariateOptions.length }} auxiliary column(s) in this cohort were either used as model predictors or excluded due to constant values, excessive missingness, or high categorical cardinality.
                <template v-if="!includePredictors && predictorOverlapCount > 0">
                    You can enable <strong>Include model predictors (collinearity audit)</strong> to evaluate variance inflation across {{ predictorOverlapCount }} predictor column(s).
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
                Include Model Predictors ({{ predictorOverlapCount }})
            </el-button>
        </div>

        <div
            v-else-if="auditResult && isFlatAudit"
            key="cap-state-flat-score"
            class="cap-empty-card is-warn"
        >
            <i class="el-icon-warning-outline cap-empty-icon is-warn" aria-hidden="true"></i>
            <div class="cap-empty-title">Flat / Constant Model Score Detected</div>
            <p class="cap-empty-desc">
                {{ auditResult.headline || auditResult.warning || "This model outputs near-constant predictions on the audited rows, so adjusted regression effects and incremental discrimination cannot be estimated." }}
            </p>
        </div>

        <div
            v-else-if="!auditResult"
            key="cap-state-ready"
            class="cap-empty-card"
            v-loading="auditLoading"
            element-loading-text="Fitting multivariable adjusted regression, nested models, proxy checks & subgroup summaries..."
        >
            <i class="el-icon-s-check cap-empty-icon" aria-hidden="true"></i>
            <div class="cap-empty-title">Ready to Audit Score Independence</div>
            <p class="cap-empty-desc">
                {{ eligibleCovariates.length }} eligible covariate(s) detected
                <template v-if="selectedCovariates.length > 0">
                    &middot; <strong>{{ selectedCovariates.length }}</strong> preselected. Click <strong>Run Audit</strong> to test whether model predictions remain informative after covariate adjustment.
                </template>
                <template v-else>
                    &middot; Pick 1 to 8 covariates above, then click <strong>Run Audit</strong>.
                </template>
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
                Run Confounder Audit
            </el-button>
        </div>

        <!-- Full Audit Results -->
        <div
            v-else
            key="cap-state-results"
            class="cap-results"
            v-loading="auditLoading"
            element-loading-text="Updating confounder audit..."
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
                            <span class="cap-chart-title">Multivariable Effect Forest Plot</span>
                            <span class="cap-chart-sub">
                                {{ isRatioEffect ? "Log scale (" + effectMeasureLabel + ", 95% CI)" : "Linear scale (beta, 95% CI)" }}
                                <template v-if="forestHasClamped">
                                    &middot; Arrows indicate CI clipped to [0.02, 50]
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
                                {{ isForestPinned ? "Pinned" : "+ Pin" }}
                            </el-button>
                        </div>
                    </div>
                    <div ref="forestCanvas" class="cap-echarts-box" :style="{ height: forestHeightPx + 'px' }"></div>
                    <div v-if="aliasedTermsList.length > 0" class="cap-chart-footnote">
                        Aliased / dropped collinear term(s): {{ aliasedTermsList.join(", ") }}
                    </div>
                </div>

                <div class="cap-chart-card">
                    <div class="cap-chart-header">
                        <div class="cap-chart-title-wrap">
                            <span class="cap-chart-title">Nested Incremental Value</span>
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
                                {{ isNestedPinned ? "Pinned" : "+ Pin" }}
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
                        <span class="cap-chart-title">Publication Confounder Audit Figure</span>
                        <span class="cap-chart-sub">Server-rendered R multi-panel summary</span>
                    </div>
                    <div class="cap-chart-actions">
                        <el-button
                            v-if="auditResult.plotSvgHash || auditResult.plotSvg"
                            size="mini"
                            plain
                            icon="el-icon-download"
                            @click="handleDownloadPublicationSvg"
                        >
                            Download SVG
                        </el-button>
                    </div>
                </div>
                <div class="cap-pub-img-wrap">
                    <img
                        :src="publicationImageSrc"
                        alt="Publication confounder independence audit figure"
                        class="cap-pub-img"
                    />
                </div>
            </div>

            <!-- Detail Tables -->
            <el-card shadow="never" class="cap-tables-card">
                <el-tabs v-model="activeTableTab" class="cap-detail-tabs">
                    <el-tab-pane :label="'Adjusted Regression (' + adjustedRows.length + ')'" name="regression">
                        <div class="cap-table-scroll">
                            <el-table
                                :data="adjustedRows"
                                size="mini"
                                border
                                stripe
                                :row-class-name="getAdjustedRowClass"
                                empty-text="No adjusted regression terms returned"
                                style="width: 100%;"
                            >
                                <el-table-column prop="term" label="Term" min-width="165">
                                    <template slot-scope="scope">
                                        <span :class="{ 'cap-score-term': scope.row.isModelScore }">{{ scope.row.term }}</span>
                                        <el-tag v-if="scope.row.isModelScore" size="mini" type="primary" effect="plain" style="margin-left: 6px;">
                                            Score
                                        </el-tag>
                                        <el-tag v-if="scope.row.aliased" size="mini" type="warning" effect="plain" style="margin-left: 6px;">
                                            Aliased
                                        </el-tag>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="covariate" label="Covariate" min-width="130"></el-table-column>
                                <el-table-column prop="effectMeasure" label="Measure" width="84" align="center"></el-table-column>
                                <el-table-column label="Estimate (95% CI)" min-width="170" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatEffectCi(scope.row) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="SE" width="82" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatFixed(scope.row.se, 3) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="p-value" width="102" align="center">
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
                                <el-table-column label="BH q-value" width="102" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.qValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Adj. VIF" width="112" align="center">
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
                                <el-table-column prop="estimator" label="Estimator" min-width="135"></el-table-column>
                            </el-table>
                        </div>
                    </el-tab-pane>

                    <el-tab-pane :label="'Proxy Checks (' + proxyRows.length + ')'" name="proxy">
                        <div class="cap-table-scroll">
                            <el-table
                                :data="proxyRows"
                                size="mini"
                                border
                                stripe
                                :row-class-name="getProxyRowClass"
                                empty-text="No proxy association checks returned"
                                style="width: 100%;"
                            >
                                <el-table-column prop="covariate" label="Covariate" min-width="150"></el-table-column>
                                <el-table-column prop="dataType" label="Type" width="100" align="center"></el-table-column>
                                <el-table-column prop="test" label="Test" min-width="145"></el-table-column>
                                <el-table-column label="Strength" width="130" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">
                                            {{ formatMetricTag(scope.row.metricName) }} = {{ formatFixed(scope.row.strength, 3) }}
                                        </span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Rank-Biserial" width="110" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatFixed(scope.row.rankBiserial, 3) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="n" label="n" width="70" align="center"></el-table-column>
                                <el-table-column label="p-value" width="100" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.pValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="BH q-value" width="100" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatP(scope.row.qValue) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Proxy Signal" width="122" align="center">
                                    <template slot-scope="scope">
                                        <el-tag
                                            size="mini"
                                            :type="scope.row.proxyFlag ? 'warning' : 'success'"
                                            effect="plain"
                                        >
                                            {{ scope.row.proxyFlag ? "Potential Proxy" : "Low Assoc." }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>
                    </el-tab-pane>

                    <el-tab-pane :label="'Stratified Subgroups (' + subgroupRows.length + ')'" name="subgroups">
                        <div class="cap-table-scroll">
                            <el-table
                                :data="subgroupRows"
                                size="mini"
                                border
                                stripe
                                empty-text="No stratified subgroup rows returned"
                                style="width: 100%;"
                            >
                                <el-table-column prop="covariate" label="Covariate" min-width="135"></el-table-column>
                                <el-table-column prop="stratum" label="Stratum" min-width="125"></el-table-column>
                                <el-table-column prop="n" label="n" width="68" align="center"></el-table-column>
                                <el-table-column label="Events" width="78" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ scope.row.nEvents != null ? scope.row.nEvents : "-" }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Primary Metric (95% CI)" min-width="195" align="center">
                                    <template slot-scope="scope">
                                        <span class="cap-tabular">{{ formatSubgroupPrimary(scope.row) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Secondary Metric" min-width="135" align="center">
                                    <template slot-scope="scope">
                                        <span v-if="isFiniteNum(scope.row.secondaryMetric)" class="cap-tabular">
                                            {{ (scope.row.secondaryMetricName || "") + " " + formatFixed(scope.row.secondaryMetric, 3) }}
                                        </span>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Pred. vs. Observed" min-width="150" align="center">
                                    <template slot-scope="scope">
                                        <span v-if="isFiniteNum(scope.row.meanPredicted) || isFiniteNum(scope.row.observedRate)" class="cap-tabular">
                                            {{ formatFixed(scope.row.meanPredicted, 3) }} / {{ formatFixed(scope.row.observedRate, 3) }}
                                        </span>
                                        <span v-else>&mdash;</span>
                                    </template>
                                </el-table-column>
                                <el-table-column label="Status" width="118" align="center">
                                    <template slot-scope="scope">
                                        <el-tag
                                            size="mini"
                                            :type="scope.row.status === 'underpowered' ? 'warning' : 'success'"
                                            effect="plain"
                                        >
                                            {{ scope.row.status === "underpowered" ? "Underpowered" : "Adequate" }}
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
import { triggerBlobDownload, downloadBase64Svg } from "@/utils/plotMedia";
import {
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";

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
            covariatesMeta: null,
            auditLoading: false,
            auditError: "",
            auditResult: null,
            forestHasClamped: false,
            packTick: 0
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
                var lbl = item.label || item.method || item.modelName || (item.id && String(item.id) !== key ? String(item.id) : "Model #" + key);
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
                return { label: "Exact row index", tone: "emerald", icon: "el-icon-circle-check" };
            }
            if (mode === "verified_split_replay") {
                return { label: "Verified split replay", tone: "blue", icon: "el-icon-check" };
            }
            if (mode === "partition_auxiliary_only") {
                return { label: "Partition auxiliary only", tone: "amber", icon: "el-icon-warning-outline" };
            }
            if (mode === "external_cohort") {
                return { label: "External cohort", tone: "indigo", icon: "el-icon-connection" };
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
            if (!this.auditResult) {
                return "";
            }
            if (this.auditResult.plotPngDataUri) {
                return String(this.auditResult.plotPngDataUri);
            }
            if (this.auditResult.plotSvg) {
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
                return { label: "Independent Predictor", tone: "emerald", icon: "el-icon-circle-check" };
            }
            if (v === "marginal") {
                return { label: "Marginal Independence", tone: "amber", icon: "el-icon-warning-outline" };
            }
            if (v === "attenuated") {
                return { label: "Attenuated by Covariates", tone: "amber", icon: "el-icon-warning" };
            }
            return { label: "Not Statistically Significant", tone: "slate", icon: "el-icon-info" };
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
                parts.push("\u0394" + (nm.metricName || "Metric") + " " + (d >= 0 ? "+" : "") + d.toFixed(3));
            }
            var pVal = isFiniteNumber(nm.deltaPValue) ? nm.deltaPValue : nm.lrPValue;
            if (isFiniteNumber(pVal)) {
                parts.push("p = " + fmtPValue(pVal));
            }
            return parts.join(" · ");
        },
        phGlobalText: function() {
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : null;
            if (!nm || !isFiniteNumber(nm.phGlobalPValue)) {
                return "";
            }
            return "PH global p = " + fmtPValue(nm.phGlobalPValue);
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
                pieces.push("Likelihood-ratio p = " + fmtPValue(nm.lrPValue));
            }
            if (isFiniteNumber(nm.multinomialLrPValue)) {
                pieces.push("Multinomial LR p = " + fmtPValue(nm.multinomialLrPValue));
            }
            if (isFiniteNumber(nm.partialR2)) {
                pieces.push("Partial R\u00b2 = " + fmtFixed(nm.partialR2, 3));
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
            var unitTxt = res.scoreUnit ? String(res.scoreUnit) : (res.scoreScale === "raw" ? "Raw score unit" : "Per 1-SD score");

            var card1 = {
                eyebrow: "Unadjusted Effect",
                value: unadj && isFiniteNumber(unadj.estimate) ? unadjMeasure + " " + fmtFixed(unadj.estimate, 3) : "-",
                badge: unadj && isFiniteNumber(unadj.lower95) && isFiniteNumber(unadj.upper95)
                    ? "[" + fmtFixed(unadj.lower95, 2) + ", " + fmtFixed(unadj.upper95, 2) + "]"
                    : "",
                subtitle: (unadj && isFiniteNumber(unadj.pValue) ? "p = " + fmtPValue(unadj.pValue) + " · " : "") + unitTxt,
                tone: "blue"
            };

            var attenTxt = isFiniteNumber(sc.attenuationPct)
                ? "Attenuation " + (Number(sc.attenuationPct) >= 0 ? "+" : "") + fmtFixed(sc.attenuationPct, 1) + "%"
                : "Adjusted for " + this.selectedCovariates.length + " covariate(s)";
            var adjSig = adj && isFiniteNumber(adj.pValue) && Number(adj.pValue) < 0.05;
            var card2 = {
                eyebrow: "Adjusted Effect & p",
                value: adj && isFiniteNumber(adj.estimate) ? adjMeasure + " " + fmtFixed(adj.estimate, 3) : "-",
                badge: adj && isFiniteNumber(adj.pValue) ? "p = " + fmtPValue(adj.pValue) : "",
                subtitle: (adj && isFiniteNumber(adj.lower95) && isFiniteNumber(adj.upper95)
                    ? "95% CI [" + fmtFixed(adj.lower95, 2) + ", " + fmtFixed(adj.upper95, 2) + "] · "
                    : "") + attenTxt,
                tone: adjSig ? "emerald" : "amber"
            };

            var deltaStr = isFiniteNumber(nm.deltaMetric)
                ? (Number(nm.deltaMetric) >= 0 ? "+" : "") + fmtFixed(nm.deltaMetric, 3) + " " + (nm.metricName || "")
                : "-";
            var incP = isFiniteNumber(nm.deltaPValue) ? nm.deltaPValue : nm.lrPValue;
            var combVal = nm.combined && isFiniteNumber(nm.combined.value) ? fmtFixed(nm.combined.value, 3) : "-";
            var covVal = nm.covariatesOnly && isFiniteNumber(nm.covariatesOnly.value) ? fmtFixed(nm.covariatesOnly.value, 3) : "-";
            var card3 = {
                eyebrow: "Incremental Gain",
                value: deltaStr,
                badge: isFiniteNumber(incP) ? "p = " + fmtPValue(incP) : "",
                subtitle: "Combined " + combVal + " vs. covariates-only " + covVal +
                    (isFiniteNumber(nm.partialR2) ? " · partial R\u00b2 " + fmtFixed(nm.partialR2, 3) : ""),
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
            var card4 = {
                eyebrow: "Max Proxy Assoc / Max VIF",
                value: pValTxt + " / " + vValTxt,
                badge: proxyFlagCount > 0 ? proxyFlagCount + " proxy flag" + (proxyFlagCount > 1 ? "s" : "") : (vifWarn ? "VIF " + maxVif.status : "Low overlap"),
                subtitle: (maxProxy ? "Top proxy: " + maxProxy.covariate : "No proxy checks") +
                    (maxVif ? " · Max VIF: " + maxVif.covariate : ""),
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
        }
    },
    watch: {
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
        this._covCancelSource = null;
        this._auditCancelSource = null;
        this._forestChart = null;
        this._nestedChart = null;
        this._forestOption = null;
        this._nestedOption = null;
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
        this.cancelRequests();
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
            return name || "stat";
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
        loadCovariates: function() {
            this.cancelRequests();
            this.auditResult = null;
            this.auditError = "";
            this.covariatesError = "";
            this.disposeCharts();

            if (!this.isInputReady) {
                this.covariatesMeta = null;
                this.selectedCovariates = [];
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
                    var data = resp && resp.data ? resp.data : null;
                    if (!data || data.success === false || !data.message || typeof data.message !== "object") {
                        self.covariatesMeta = null;
                        self.selectedCovariates = [];
                        self.covariatesError = (data && (data.error || data.message)) || "Failed to load candidate covariates.";
                        return;
                    }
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

                    var retained = self.selectedCovariates.filter(function(k) {
                        return Boolean(eligibleMap[k]);
                    });
                    if (retained.length > 0) {
                        self.selectedCovariates = retained.slice(0, 8);
                    } else {
                        self.selectedCovariates = recommendedKeys.slice(0, 3);
                    }
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || self._covCancelSource !== cancelSrc) {
                        return;
                    }
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.covariatesError = errMsg || (err && err.message) || "Unable to fetch candidate covariates.";
                })
                .finally(function() {
                    if (self._covCancelSource === cancelSrc) {
                        self.covariatesLoading = false;
                    }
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
                    var data = resp && resp.data ? resp.data : null;
                    if (!data || data.success === false || !data.message || typeof data.message !== "object") {
                        self.auditError = (data && (data.error || data.message)) || "Confounder audit failed.";
                        return;
                    }
                    self.auditResult = data.message;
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
                    if (axios.isCancel(err) || self._auditCancelSource !== cancelSrc) {
                        return;
                    }
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.auditError = errMsg || (err && err.message) || "Failed to execute confounder audit.";
                })
                .finally(function() {
                    if (self._auditCancelSource === cancelSrc) {
                        self.auditLoading = false;
                    }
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
                    label: "Model Score (Unadjusted)",
                    covariate: unadj.covariate || "Model score",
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
                    label: r.isModelScore ? "Model Score (Adjusted)" : String(r.term || r.covariate || "Term"),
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
                    name: measure + " (log scale, 95% CI)",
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
                    name: "Regression Coefficient beta (95% CI)",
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
                        var clipNote = (v[4] === 1 || v[5] === 1) ? " <em>(axis clamped to [0.02, 50])</em>" : "";
                        var lines = [
                            "<strong>" + escapeHtml(meta.label) + "</strong>",
                            escapeHtml(measure) + ": <strong>" + escapeHtml(fmtFixed(meta.estimate, 3)) + "</strong>",
                            "95% CI: [" + escapeHtml(fmtFixed(meta.lower95, 3)) + ", " + escapeHtml(fmtFixed(meta.upper95, 3)) + "]" + clipNote,
                            "SE: " + escapeHtml(fmtFixed(meta.se, 3)) + " &middot; p = <strong>" + escapeHtml(fmtPValue(meta.pValue)) + "</strong>"
                        ];
                        if (isFiniteNumber(meta.qValue)) {
                            lines.push("BH q-value: " + escapeHtml(fmtPValue(meta.qValue)));
                        }
                        if (meta.estimator) {
                            lines.push("Estimator: " + escapeHtml(meta.estimator));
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
                        name: "Effect Estimate",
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
                                formatter: isRatio ? "Null (1.0)" : "Null (0.0)",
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
            var chart = this.ensureChartInstance("_nestedChart", this.$refs.nestedCanvas);
            if (!chart) {
                return;
            }
            var nm = this.auditResult && this.auditResult.nestedModels ? this.auditResult.nestedModels : {};
            var metricName = nm.metricName || "Metric";
            var entries = [
                { label: "Model Score\nOnly", full: "Model Score Only", obj: nm.scoreOnly || {}, color: PANDORA_PALETTE[0] },
                { label: "Covariates\nOnly", full: "Covariates Only", obj: nm.covariatesOnly || {}, color: "#64748b" },
                { label: "Covariates\n+ Score", full: "Covariates + Score", obj: nm.combined || {}, color: PANDORA_PALETTE[2] }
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
                            lines.push("95% CI: [" + escapeHtml(fmtFixed(d.lower95, 3)) + ", " + escapeHtml(fmtFixed(d.upper95, 3)) + "]");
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
                        name: "95% CI",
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
                this.$message.warning("Unable to export SVG right now.");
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
                ? "Confounder Audit Forest Plot (" + this.effectMeasureLabel + ")"
                : "Nested Incremental Value (" + ((this.auditResult && this.auditResult.nestedModels && this.auditResult.nestedModels.metricName) || "Metric") + ")";
            var subtitle = (this.auditResult && this.auditResult.modelLabel ? this.auditResult.modelLabel + " · " : "") +
                (this.source === "external" ? "External Cohort" : "Holdout Partition");
            var sig = this.pinBaseSignature + "|" + which;
            var svgXml = isFigurePinned(sig) ? "" : renderEchartsOptionToSvg(echarts, opt, 860, Math.max(420, this.forestHeightPx + 80));
            if (!isFigurePinned(sig) && !svgXml) {
                this.$message.warning("No rendered chart available to pin.");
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
                        self.$message.success("Pinned figure to Publication Pack.");
                    } else {
                        self.$message.info("Removed figure from Publication Pack.");
                    }
                })
                .catch(function(err) {
                    self.$message.warning((err && err.message) || "Could not update Publication Pack.");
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
            if (this.auditResult.plotSvgHash) {
                downloadSavedObject(this.auditResult.plotSvgHash, fname).catch(function() {});
            } else if (this.auditResult.plotSvg) {
                downloadBase64Svg(this.auditResult.plotSvg, fname);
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
