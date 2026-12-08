<template>
    <el-dialog
        :visible="visible"
        :width="isCompact ? '96%' : '84%'"
        top="4vh"
        append-to-body
        custom-class="pandora-predict-dialog"
        @update:visible="handleVisibleChange"
        @close="handleDialogClose"
    >
        <!-- Header -->
        <div slot="title" class="predict-dialog-header">
            <div class="predict-header-top">
                <span class="predict-header-icon" aria-hidden="true">
                    <i class="el-icon-cpu"></i>
                </span>
                <div class="predict-header-text">
                    <h3 class="predict-dialog-title">Predict on New Cohort CSV</h3>
                    <p class="predict-dialog-subtitle">
                        Align a Workspace CSV with your trained feature set, run batch inference, and optionally validate against ground truth.
                    </p>
                </div>
            </div>
            <div v-if="normalizedSelectedModels.length > 0" class="predict-model-pills">
                <span class="model-count-badge tabular-num">
                    {{ normalizedSelectedModels.length }} {{ normalizedSelectedModels.length === 1 ? "model" : "models" }}
                </span>
                <span
                    v-for="m in visibleHeaderModels"
                    :key="'hm_' + m.modelID"
                    class="model-name-pill"
                    :title="m.label + ' (ID #' + m.modelID + ')'"
                >
                    {{ m.label }}
                </span>
                <el-tooltip
                    v-if="overflowHeaderModels.length > 0"
                    :content="overflowHeaderModels.map(function (x) { return x.label; }).join(', ')"
                    placement="bottom"
                >
                    <span class="model-more-pill tabular-num">+{{ overflowHeaderModels.length }} more</span>
                </el-tooltip>
                <span v-if="normalizedSelectedModels.length > 10" class="model-cap-pill" title="Backend processes at most 10 models per batch request">
                    First 10 will run
                </span>
            </div>
        </div>

        <div class="predict-dialog-body">
            <!-- STEP A: Target CSV Picker & Pre-Flight Feature Check -->
            <section class="predict-card predict-step-a">
                <div class="step-head">
                    <div class="step-head-left">
                        <span class="step-num" :class="{ 'is-done': Boolean(preflightData && !preflightLoading) }">
                            <i v-if="preflightData && !preflightLoading" class="el-icon-check"></i>
                            <span v-else>1</span>
                        </span>
                        <span class="step-title">Select Target Cohort CSV &amp; Check Feature Alignment</span>
                    </div>
                    <div class="step-head-actions">
                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="filesLoading"
                            @click="loadWorkspaceCsvFiles"
                        >
                            Refresh
                        </el-button>
                        <el-button
                            size="mini"
                            type="text"
                            icon="el-icon-upload2"
                            class="upload-ws-link"
                            @click="goToWorkspaceUpload"
                        >
                            Upload New CSV in Workspace
                        </el-button>
                    </div>
                </div>

                <div class="picker-row">
                    <el-select
                        v-model="targetFileID"
                        filterable
                        clearable
                        size="small"
                        class="target-csv-select"
                        :loading="filesLoading"
                        :placeholder="filesLoading ? 'Loading Workspace CSV files...' : 'Choose a CSV file from Workspace (uploads)...'"
                        @change="handleTargetFileChange"
                    >
                        <el-option
                            v-for="f in workspaceCsvFiles"
                            :key="'wf_' + f.id"
                            :value="f.id"
                            :label="f.displayName"
                        >
                            <div class="file-option-row">
                                <span class="file-opt-name" :title="f.displayName">
                                    <i class="el-icon-document" aria-hidden="true"></i>
                                    {{ f.displayName }}
                                </span>
                                <span class="file-opt-meta tabular-num">
                                    <span v-if="f.sizeText">{{ f.sizeText }}</span>
                                    <span v-if="f.dateText"> &middot; {{ f.dateText }}</span>
                                </span>
                            </div>
                        </el-option>
                    </el-select>
                </div>

                <div v-if="filesError" class="inline-error-box" role="alert">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>{{ filesError }}</span>
                </div>

                <!-- Pre-flight Loading -->
                <div v-if="preflightLoading" class="preflight-loading-card" role="status" aria-live="polite">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>Checking feature overlap against trained model signatures&hellip;</span>
                </div>

                <!-- Pre-flight Error -->
                <div v-else-if="preflightError" class="inline-error-box" role="alert">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>{{ preflightError }}</span>
                </div>

                <!-- Pre-flight Alignment Card -->
                <div v-else-if="preflightData" class="preflight-card" :class="'status-' + preflightStatus">
                    <div class="preflight-top">
                        <div class="preflight-overlap-info">
                            <span class="pf-section-label">Feature Overlap</span>
                            <span class="pf-status-badge tabular-num" :class="'is-' + preflightStatus">
                                {{ formatCount(preflightData.matchedFeaturesCount) }} / {{ formatCount(preflightData.requiredFeaturesCount) }}
                                &middot; {{ formatPctOne(preflightData.matchPct) }}
                            </span>
                            <span v-if="preflightData.extraTargetColsCount > 0" class="pf-extra-note tabular-num">
                                +{{ formatCount(preflightData.extraTargetColsCount) }} extra cols preserved in export
                            </span>
                        </div>
                        <div class="preflight-meta-chips">
                            <span class="meta-chip tabular-num">
                                {{ formatCount(preflightData.targetRowCount) }} rows &times; {{ formatCount(preflightData.targetColCount) }} cols
                            </span>
                            <span class="meta-chip is-indigo">
                                {{ isRegression ? "Regression" : "Classification" }}
                            </span>
                            <span
                                v-for="(cls, cIdx) in preflightClasses"
                                :key="'pfc_' + cIdx"
                                class="meta-chip is-class"
                            >
                                <span class="meta-dot" :style="{ backgroundColor: getPaletteColor(cIdx) }"></span>
                                {{ cls }}
                            </span>
                        </div>
                    </div>

                    <div class="pf-progress-track">
                        <div
                            class="pf-progress-fill"
                            :class="'is-' + preflightStatus"
                            :style="{ width: clampPct(preflightData.matchPct) + '%' }"
                        ></div>
                    </div>

                    <!-- Missing Features Expandable + Impute Checkbox -->
                    <div v-if="preflightMissingFeatures.length > 0" class="pf-missing-box">
                        <div class="pf-missing-head">
                            <div class="pf-missing-title">
                                <i class="el-icon-warning" aria-hidden="true"></i>
                                <span>
                                    <strong class="tabular-num">{{ preflightMissingFeatures.length }}</strong>
                                    required {{ preflightMissingFeatures.length === 1 ? "feature is" : "features are" }} missing from this CSV
                                </span>
                            </div>
                            <el-button
                                type="text"
                                size="mini"
                                class="pf-toggle-missing"
                                @click="showMissingFeatures = !showMissingFeatures"
                            >
                                {{ showMissingFeatures ? "Hide list" : "Inspect missing (" + preflightMissingFeatures.length + ")" }}
                            </el-button>
                        </div>

                        <div v-if="showMissingFeatures" class="pf-missing-chips">
                            <code
                                v-for="(feat, fIdx) in visibleMissingFeatures"
                                :key="'mf_' + fIdx"
                                class="missing-feat-chip"
                            >{{ feat }}</code>
                            <span v-if="preflightMissingFeatures.length > 60 && !showAllMissingFeatures" class="missing-more-link">
                                <el-button type="text" size="mini" @click="showAllMissingFeatures = true">
                                    +{{ preflightMissingFeatures.length - 60 }} more
                                </el-button>
                            </span>
                        </div>

                        <div class="pf-impute-row">
                            <el-checkbox v-model="imputeMissingColumns">
                                Impute missing columns using training-set medians
                            </el-checkbox>
                        </div>
                    </div>

                    <!-- Other warnings (e.g. NA inside matched columns) -->
                    <div v-if="preflightData.hasMissingValuesInMatched" class="pf-notice-row">
                        <i class="el-icon-info" aria-hidden="true"></i>
                        <span>Matched feature columns contain some NA or non-numeric entries; models without built-in imputation may output NA for affected rows.</span>
                    </div>

                    <!-- Ground-Truth Evaluation Column Picker + Run CTA -->
                    <div class="pf-controls-footer">
                        <div class="gt-picker-wrap">
                            <label class="gt-label">
                                Ground-Truth Evaluation Column
                                <span v-if="isGroundTruthAutoDetected" class="gt-auto-pill">Auto-detected</span>
                            </label>
                            <el-select
                                v-model="selectedGroundTruthColumn"
                                filterable
                                size="small"
                                class="gt-select"
                                placeholder="None (Blind cohort prediction)"
                            >
                                <el-option label="None (Blind cohort prediction)" value="__none__"></el-option>
                                <el-option
                                    v-for="colName in preflightTargetColumns"
                                    :key="'gt_' + colName"
                                    :label="colName"
                                    :value="colName"
                                >
                                    <span class="gt-opt-row">
                                        <span>{{ colName }}</span>
                                        <span
                                            v-if="preflightData.detectedGroundTruthColumn && colName === preflightData.detectedGroundTruthColumn"
                                            class="gt-opt-tag"
                                        >Match</span>
                                    </span>
                                </el-option>
                            </el-select>
                        </div>

                        <div class="run-cta-wrap">
                            <el-button
                                v-if="inferenceLoading"
                                size="small"
                                type="danger"
                                plain
                                round
                                icon="el-icon-close"
                                @click="cancelInference"
                            >
                                Cancel
                            </el-button>
                            <el-button
                                size="small"
                                type="primary"
                                round
                                class="btn-run-inference"
                                icon="el-icon-cpu"
                                :loading="inferenceLoading"
                                :disabled="!canRunInference"
                                @click="runBatchInference"
                            >
                                {{ inferenceLoading ? "Running Batch Inference..." : "Run Batch Inference (" + activeModelCount + " " + (activeModelCount === 1 ? "model" : "models") + ")" }}
                            </el-button>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Inference Error -->
            <div v-if="inferenceError" class="inline-error-box is-standalone" role="alert">
                <i class="el-icon-warning-outline" aria-hidden="true"></i>
                <span>{{ inferenceError }}</span>
            </div>

            <!-- STEP B: Interactive Results Dashboard -->
            <section v-if="inferenceResult" class="predict-card predict-step-b">
                <div class="step-head">
                    <div class="step-head-left">
                        <span class="step-num is-done"><i class="el-icon-check"></i></span>
                        <span class="step-title">Inference Results &amp; External Validation</span>
                        <span v-if="activeGroundTruthLabel" class="gt-eval-badge">
                            Validated vs. <strong>{{ activeGroundTruthLabel }}</strong>
                        </span>
                        <span v-else class="gt-blind-badge">Blind Prediction</span>
                    </div>
                    <span v-if="savedWorkspaceFileName" class="saved-ws-pill">
                        <i class="el-icon-circle-check" aria-hidden="true"></i>
                        Saved: {{ savedWorkspaceFileName }}
                    </span>
                </div>

                <!-- Warnings from inference (if any) -->
                <div v-if="resultWarnings.length > 0" class="result-warnings-box">
                    <div v-for="(w, wIdx) in resultWarnings" :key="'rw_' + wIdx" class="rw-item">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        <span>{{ w }}</span>
                    </div>
                </div>

                <!-- KPI Summary Row -->
                <div class="results-kpi-grid" :class="{ 'has-eval': hasGroundTruthMetrics }">
                    <div class="res-kpi-card">
                        <span class="rk-label">Rows Predicted</span>
                        <span class="rk-value tabular-num">{{ formatCount(inferenceResult.totalPredictedRows) }}</span>
                        <span class="rk-sub tabular-num">{{ evaluatedRowsNote }}</span>
                    </div>

                    <div class="res-kpi-card">
                        <span class="rk-label">Active Models</span>
                        <span class="rk-value tabular-num" :class="failedModelsCount > 0 ? 'is-amber' : 'is-emerald'">
                            {{ okModels.length }} <small>/ {{ requestedModelsCount }}</small>
                        </span>
                        <span class="rk-sub">
                            <template v-if="failedModelsCount > 0">{{ failedModelsCount }} failed &mdash; see table</template>
                            <template v-else-if="hasEnsemble">{{ ensembleMethodLabel }}</template>
                            <template v-else>Single-model inference</template>
                        </span>
                    </div>

                    <div class="res-kpi-card">
                        <span class="rk-label">
                            {{ hasEnsemble && !isRegression ? "Ensemble Agreement" : "Mean Confidence" }}
                        </span>
                        <span class="rk-value tabular-num">
                            <template v-if="hasEnsemble && !isRegression && ensembleSummary.meanAgreementPct !== null">
                                {{ formatPctOne(ensembleSummary.meanAgreementPct) }}
                            </template>
                            <template v-else-if="headlineMeanConfidence !== null">
                                {{ formatPctOne(headlineMeanConfidence * 100) }}
                            </template>
                            <template v-else>&mdash;</template>
                        </span>
                        <span class="rk-sub tabular-num">
                            <template v-if="hasEnsemble && !isRegression && ensembleSummary.meanConfidence !== null">
                                Mean confidence: {{ formatPctOne(ensembleSummary.meanConfidence * 100) }}
                            </template>
                            <template v-else-if="isRegression && headlineRegressionSummary">
                                {{ headlineRegressionSummary }}
                            </template>
                            <template v-else>
                                {{ isRegression ? "Continuous target" : "Average top-class probability" }}
                            </template>
                        </span>
                    </div>

                    <!-- Highlighted Evaluation KPIs when Ground Truth Evaluated -->
                    <template v-if="hasGroundTruthMetrics && !isRegression">
                        <div class="res-kpi-card is-highlight-indigo">
                            <span class="rk-label">{{ headlineEvalSource }} AUROC</span>
                            <span class="rk-value tabular-num is-indigo">
                                {{ formatMetricDecimal(headlineEvalMetrics.auroc) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                Kappa: {{ formatMetricDecimal(headlineEvalMetrics.kappa) }}
                                &middot; F1: {{ formatMetricDecimal(headlineEvalMetrics.f1) }}
                            </span>
                        </div>
                        <div class="res-kpi-card is-highlight-emerald">
                            <span class="rk-label">{{ headlineEvalSource }} Accuracy</span>
                            <span class="rk-value tabular-num is-emerald">
                                {{ formatMetricPct(headlineEvalMetrics.accuracy) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                Bal. Acc: {{ formatMetricPct(headlineEvalMetrics.balancedAccuracy) }}
                            </span>
                        </div>
                    </template>

                    <template v-else-if="hasGroundTruthMetrics && isRegression">
                        <div class="res-kpi-card is-highlight-indigo">
                            <span class="rk-label">{{ headlineEvalSource }} R&sup2;</span>
                            <span class="rk-value tabular-num is-indigo">
                                {{ formatMetricDecimal(headlineEvalMetrics.rsquared) }}
                            </span>
                            <span class="rk-sub">Explained variance</span>
                        </div>
                        <div class="res-kpi-card is-highlight-emerald">
                            <span class="rk-label">{{ headlineEvalSource }} RMSE</span>
                            <span class="rk-value tabular-num is-emerald">
                                {{ formatMetricDecimal(headlineEvalMetrics.rmse) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                MAE: {{ formatMetricDecimal(headlineEvalMetrics.mae) }}
                            </span>
                        </div>
                    </template>
                </div>

                <!-- Sub-tabs: Summary & Validation | Sample Predictions -->
                <el-tabs v-model="resultsActiveTab" class="results-subtabs" @tab-click="handleResultsTabClick">
                    <!-- TAB 1: Summary & Validation -->
                    <el-tab-pane name="summary" label="Summary & Validation">
                        <div class="summary-table-wrap">
                            <el-table
                                :data="comparisonRows"
                                size="mini"
                                class="predict-el-table"
                                :row-class-name="getComparisonRowClass"
                                empty-text="No model results"
                            >
                                <el-table-column label="Model" min-width="180" fixed="left">
                                    <template slot-scope="scope">
                                        <div class="model-cell">
                                            <span v-if="scope.row.isEnsemble" class="ensemble-tag">Ensemble</span>
                                            <span class="model-cell-name" :title="scope.row.displayName">{{ scope.row.displayName }}</span>
                                            <span v-if="!scope.row.isEnsemble" class="model-cell-id tabular-num">#{{ scope.row.modelID }}</span>
                                        </div>
                                    </template>
                                </el-table-column>

                                <el-table-column label="Status" width="90">
                                    <template slot-scope="scope">
                                        <el-tooltip
                                            v-if="scope.row.status !== 'ok'"
                                            :content="scope.row.error || 'Inference error'"
                                            placement="top"
                                        >
                                            <span class="status-pill is-error">Error</span>
                                        </el-tooltip>
                                        <span v-else class="status-pill is-ok">OK</span>
                                    </template>
                                </el-table-column>

                                <el-table-column v-if="!isRegression" label="Mean Conf." width="128">
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.meanConfidence !== null" class="conf-cell">
                                            <div class="conf-track">
                                                <div class="conf-fill" :style="{ width: clampPct(scope.row.meanConfidence * 100) + '%' }"></div>
                                            </div>
                                            <span class="conf-pct tabular-num">{{ formatPctOne(scope.row.meanConfidence * 100) }}</span>
                                        </div>
                                        <span v-else class="muted-dash">&mdash;</span>
                                    </template>
                                </el-table-column>

                                <el-table-column :label="isRegression ? 'Mean \u00b1 SD' : 'Predicted Class Split'" min-width="200">
                                    <template slot-scope="scope">
                                        <template v-if="scope.row.status !== 'ok'">
                                            <span class="err-snippet" :title="scope.row.error">{{ scope.row.error || "Failed" }}</span>
                                        </template>
                                        <template v-else-if="isRegression">
                                            <span v-if="scope.row.meanPrediction !== null" class="tabular-num">
                                                {{ formatMetricDecimal(scope.row.meanPrediction) }}
                                                <span v-if="scope.row.sdPrediction !== null" class="muted-sd">&plusmn; {{ formatMetricDecimal(scope.row.sdPrediction) }}</span>
                                            </span>
                                            <span v-else class="muted-dash">&mdash;</span>
                                        </template>
                                        <template v-else>
                                            <div v-if="scope.row.splitEntries.length > 0" class="class-split-cell">
                                                <div class="cs-bar">
                                                    <span
                                                        v-for="(se, sIdx) in scope.row.splitEntries"
                                                        :key="sIdx"
                                                        class="cs-seg"
                                                        :style="{ width: Math.max(3, se.pct) + '%', backgroundColor: getClassColor(se.label) }"
                                                        :title="se.label + ': ' + se.count + ' (' + se.pct.toFixed(1) + '%)'"
                                                    ></span>
                                                </div>
                                                <span class="cs-text tabular-num">
                                                    <span v-for="(se, sIdx) in scope.row.splitEntries.slice(0, 3)" :key="'t_' + sIdx" class="cs-item">
                                                        {{ se.label }}: {{ se.count }}<span v-if="sIdx < Math.min(2, scope.row.splitEntries.length - 1)"> &middot; </span>
                                                    </span>
                                                </span>
                                            </div>
                                            <span v-else class="muted-dash">&mdash;</span>
                                        </template>
                                    </template>
                                </el-table-column>

                                <!-- Ground truth classification metrics -->
                                <template v-if="hasGroundTruthMetrics && !isRegression">
                                    <el-table-column label="AUROC" width="84" align="right">
                                        <template slot-scope="scope">
                                            <strong class="tabular-num metric-strong">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.auroc) }}</strong>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="Accuracy" width="86" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.accuracy) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="Bal. Acc" width="86" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.balancedAccuracy) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="Kappa" width="78" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.kappa) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="Sens." width="78" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.sensitivity) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="Spec." width="78" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.specificity) }}</span>
                                        </template>
                                    </el-table-column>
                                </template>

                                <!-- Ground truth regression metrics -->
                                <template v-else-if="hasGroundTruthMetrics && isRegression">
                                    <el-table-column label="RMSE" width="92" align="right">
                                        <template slot-scope="scope">
                                            <strong class="tabular-num metric-strong">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.rmse) }}</strong>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="R²" width="86" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.rsquared) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column label="MAE" width="92" align="right">
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.mae) }}</span>
                                        </template>
                                    </el-table-column>
                                </template>
                            </el-table>
                        </div>

                        <!-- Visual Analytics Row: Confusion Matrix + Confidence/Probability Distribution -->
                        <div
                            v-if="confusionMatrixOptions.length > 0 || normalizedHistogram !== null"
                            class="visuals-grid"
                            :class="{ 'is-single': !(confusionMatrixOptions.length > 0 && normalizedHistogram !== null) }"
                        >
                            <!-- Confusion Matrix Heatmap Grid -->
                            <div v-if="confusionMatrixOptions.length > 0" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">Confusion Matrix</h4>
                                        <span class="vp-sub">Rows: Actual &middot; Columns: Predicted</span>
                                    </div>
                                    <el-select
                                        v-model="selectedCmKey"
                                        size="mini"
                                        class="cm-model-select"
                                    >
                                        <el-option
                                            v-for="opt in confusionMatrixOptions"
                                            :key="opt.key"
                                            :label="opt.label"
                                            :value="opt.key"
                                        ></el-option>
                                    </el-select>
                                </div>

                                <div v-if="activeConfusionMatrix" class="cm-scroll-wrap">
                                    <table class="cm-table" aria-label="Confusion matrix heatmap">
                                        <thead>
                                            <tr>
                                                <th class="cm-corner">Actual \ Pred</th>
                                                <th
                                                    v-for="(lbl, cIdx) in activeConfusionMatrix.labels"
                                                    :key="'cmh_' + cIdx"
                                                    class="cm-col-head"
                                                    :title="'Predicted: ' + lbl"
                                                >
                                                    {{ lbl }}
                                                </th>
                                                <th class="cm-total-head">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="(rowLbl, rIdx) in activeConfusionMatrix.labels" :key="'cmr_' + rIdx">
                                                <th class="cm-row-head" :title="'Actual: ' + rowLbl">{{ rowLbl }}</th>
                                                <td
                                                    v-for="(colLbl, cIdx) in activeConfusionMatrix.labels"
                                                    :key="'cmc_' + rIdx + '_' + cIdx"
                                                    class="cm-cell tabular-num"
                                                    :class="{ 'is-diag': rIdx === cIdx }"
                                                    :style="getCmCellStyle(rIdx, cIdx)"
                                                    :title="'Actual ' + rowLbl + ' / Predicted ' + colLbl + ': ' + activeConfusionMatrix.matrix[rIdx][cIdx]"
                                                >
                                                    <div class="cm-count">{{ formatCount(activeConfusionMatrix.matrix[rIdx][cIdx]) }}</div>
                                                    <div class="cm-pct">{{ getCmRowPct(rIdx, cIdx) }}</div>
                                                </td>
                                                <td class="cm-row-total tabular-num">{{ formatCount(activeConfusionMatrix.rowTotals[rIdx]) }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <!-- Probability / Confidence Histogram (ECharts) -->
                            <div v-if="normalizedHistogram !== null" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">Confidence Distribution</h4>
                                        <span class="vp-sub">
                                            {{ normalizedHistogram.source ? normalizedHistogram.source + " · " : "" }}{{ normalizedHistogram.scoreLabel }}
                                        </span>
                                    </div>
                                </div>
                                <div ref="histStage" class="hist-stage">
                                    <div ref="histCanvas" class="hist-canvas"></div>
                                </div>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 2: Sample Predictions -->
                    <el-tab-pane name="samples">
                        <span slot="label">
                            Sample Predictions
                            <span class="tab-count-badge tabular-num">{{ formatCount(previewRows.length) }}</span>
                        </span>

                        <div v-if="inferenceResult.totalPredictedRows > previewRows.length" class="preview-cap-banner">
                            <i class="el-icon-info" aria-hidden="true"></i>
                            <span>
                                Showing first <strong class="tabular-num">{{ formatCount(previewRows.length) }}</strong> of
                                <strong class="tabular-num">{{ formatCount(inferenceResult.totalPredictedRows) }}</strong> predicted rows.
                                Download or save the full annotated CSV below to inspect all rows.
                            </span>
                        </div>

                        <div class="samples-filter-bar">
                            <el-input
                                v-model="sampleSearch"
                                size="mini"
                                clearable
                                prefix-icon="el-icon-search"
                                placeholder="Filter by sample label or row #..."
                                class="sample-search-input"
                                @input="samplePage = 1"
                            ></el-input>

                            <el-select
                                v-if="!isRegression && sampleClassFilterOptions.length > 0"
                                v-model="sampleClassFilter"
                                size="mini"
                                clearable
                                placeholder="All predicted classes"
                                class="sample-class-select"
                                @change="samplePage = 1"
                            >
                                <el-option
                                    v-for="cls in sampleClassFilterOptions"
                                    :key="'scf_' + cls"
                                    :label="cls"
                                    :value="cls"
                                ></el-option>
                            </el-select>

                            <div v-if="hasSampleGroundTruth && !isRegression" class="match-filter-pills">
                                <button
                                    v-for="mf in matchFilterTabs"
                                    :key="mf.key"
                                    type="button"
                                    class="mf-btn"
                                    :class="{ 'is-active': sampleMatchFilter === mf.key }"
                                    @click="setSampleMatchFilter(mf.key)"
                                >
                                    {{ mf.label }}
                                </button>
                            </div>

                            <span class="samples-shown-note tabular-num">
                                {{ formatCount(filteredSampleRows.length) }} shown
                            </span>
                        </div>

                        <div class="samples-table-wrap">
                            <el-table
                                :data="pagedSampleRows"
                                size="mini"
                                class="predict-el-table"
                                empty-text="No sample predictions match the current filter"
                            >
                                <el-table-column label="Row #" width="72" align="right" fixed="left">
                                    <template slot-scope="scope">
                                        <span class="row-num-cell tabular-num">{{ scope.row.rowIndex }}</span>
                                    </template>
                                </el-table-column>

                                <el-table-column label="Sample" min-width="150" fixed="left">
                                    <template slot-scope="scope">
                                        <span class="sample-label-cell" :title="scope.row.sampleLabel">{{ scope.row.sampleLabel }}</span>
                                    </template>
                                </el-table-column>

                                <el-table-column v-if="hasSampleGroundTruth" label="Ground Truth" min-width="140">
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.groundTruth !== null" class="gt-cell">
                                            <span class="gt-val">{{ scope.row.groundTruth }}</span>
                                            <span
                                                v-if="!isRegression && scope.row.isMatch === true"
                                                class="match-pill is-correct"
                                                title="Matches primary/ensemble prediction"
                                            >&check;</span>
                                            <span
                                                v-else-if="!isRegression && scope.row.isMatch === false"
                                                class="match-pill is-wrong"
                                                title="Differs from primary/ensemble prediction"
                                            >&times;</span>
                                        </div>
                                        <span v-else class="muted-dash">&mdash;</span>
                                    </template>
                                </el-table-column>

                                <!-- Ensemble Prediction column when >= 2 ok models -->
                                <el-table-column v-if="hasEnsemble" label="Ensemble Prediction" min-width="205">
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.ensemblePred !== null" class="ens-pred-cell">
                                            <span
                                                v-if="!isRegression"
                                                class="pred-class-pill"
                                                :style="getClassPillStyle(scope.row.ensemblePred)"
                                            >
                                                {{ scope.row.ensemblePred }}
                                            </span>
                                            <strong v-else class="tabular-num">{{ formatMetricDecimal(scope.row.ensemblePred) }}</strong>

                                            <div v-if="!isRegression && scope.row.ensembleConf !== null" class="mini-conf-wrap">
                                                <div class="mini-conf-track">
                                                    <div class="mini-conf-fill" :style="{ width: clampPct(scope.row.ensembleConf * 100) + '%' }"></div>
                                                </div>
                                                <span class="mini-conf-txt tabular-num">{{ Math.round(scope.row.ensembleConf * 100) }}%</span>
                                            </div>

                                            <span
                                                v-if="!isRegression && scope.row.ensembleAgree !== null"
                                                class="agree-pill tabular-num"
                                                :class="scope.row.ensembleAgree >= 100 ? 'is-full' : (scope.row.ensembleAgree >= 66 ? 'is-high' : 'is-split')"
                                                :title="scope.row.ensembleAgree + '% of active models agree'"
                                            >
                                                {{ Math.round(scope.row.ensembleAgree) }}%
                                            </span>
                                        </div>
                                        <span v-else class="muted-dash">NA</span>
                                    </template>
                                </el-table-column>

                                <!-- Per-model Prediction + Probability columns -->
                                <el-table-column
                                    v-for="mCol in perModelSampleColumns"
                                    :key="'pmc_' + mCol.key"
                                    :label="mCol.label"
                                    min-width="155"
                                >
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.modelPreds[mCol.key] && scope.row.modelPreds[mCol.key].pred !== null" class="model-pred-cell">
                                            <span
                                                v-if="!isRegression"
                                                class="pred-class-chip"
                                                :style="getClassPillStyle(scope.row.modelPreds[mCol.key].pred)"
                                            >
                                                {{ scope.row.modelPreds[mCol.key].pred }}
                                            </span>
                                            <span v-else class="tabular-num">{{ formatMetricDecimal(scope.row.modelPreds[mCol.key].pred) }}</span>
                                            <span
                                                v-if="!isRegression && scope.row.modelPreds[mCol.key].prob !== null"
                                                class="model-prob-txt tabular-num"
                                            >
                                                {{ formatPctOne(scope.row.modelPreds[mCol.key].prob * 100) }}
                                            </span>
                                        </div>
                                        <span v-else class="muted-dash">NA</span>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>

                        <div v-if="filteredSampleRows.length > samplePageSize" class="samples-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="samplePage"
                                :page-size.sync="samplePageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="filteredSampleRows.length"
                                :layout="compactPaginationLayout"
                                @size-change="samplePage = 1"
                            ></el-pagination>
                        </div>
                    </el-tab-pane>
                </el-tabs>
            </section>
        </div>

        <!-- Dialog Footer -->
        <div slot="footer" class="predict-dialog-footer">
            <div class="footer-export-actions">
                <template v-if="inferenceResult && inferenceResult.saveDatasetHash">
                    <el-button
                        size="small"
                        type="primary"
                        plain
                        round
                        icon="el-icon-download"
                        @click="handleDownloadAnnotatedCsv"
                    >
                        Download Full Annotated CSV
                    </el-button>
                    <el-button
                        size="small"
                        type="success"
                        plain
                        round
                        icon="el-icon-folder-add"
                        :loading="savingToWorkspace"
                        @click="handleSaveAnnotatedToWorkspace"
                    >
                        Save Annotated CSV to Workspace
                    </el-button>
                </template>
            </div>
            <el-button size="small" round @click="handleVisibleChange(false)">Close</el-button>
        </div>
    </el-dialog>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { predictOnCohort, getDatasetTempPath } from "@/api/plots";
import { readFilesInUserDirectory, uploadTempToWorkspace } from "@/api/backend";
import responsiveMixin from "@/utils/responsiveMixin";

var FALLBACK_PALETTE = [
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

function toFinite(v) {
    if (v === null || typeof v === "undefined" || v === "" || typeof v === "boolean") {
        return null;
    }
    var n = Number(v);
    return isFinite(n) ? n : null;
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

function formatFileSize(bytes) {
    var b = toFinite(bytes);
    if (b === null || b < 0) {
        return "";
    }
    if (b < 1024) {
        return b + " B";
    }
    if (b < 1024 * 1024) {
        return (b / 1024).toFixed(1) + " KB";
    }
    return (b / (1024 * 1024)).toFixed(1) + " MB";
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

function normalizeConfusionMatrix(rawCm) {
    if (!rawCm || typeof rawCm !== "object") {
        return null;
    }
    var labels = toArr(rawCm.labels || rawCm.classes).map(String);
    var rawMat = rawCm.matrix || rawCm.counts;
    if (!labels.length || !Array.isArray(rawMat) || rawMat.length === 0) {
        return null;
    }
    var k = labels.length;
    var matrix = [];
    var rowTotals = [];
    var grandTotal = 0;
    for (var r = 0; r < k; r++) {
        var rSrc = Array.isArray(rawMat[r]) ? rawMat[r] : toArr(rawMat[r]);
        var row = [];
        var rSum = 0;
        for (var c = 0; c < k; c++) {
            var val = rSrc[c] !== null && typeof rSrc[c] !== "undefined" ? parseInt(rSrc[c], 10) : 0;
            if (!isFinite(val) || val < 0) {
                val = 0;
            }
            row.push(val);
            rSum += val;
        }
        matrix.push(row);
        rowTotals.push(rSum);
        grandTotal += rSum;
    }
    return {
        labels: labels,
        matrix: matrix,
        rowTotals: rowTotals,
        grandTotal: grandTotal,
    };
}

function buildSplitEntries(predictedCounts) {
    if (!predictedCounts || typeof predictedCounts !== "object" || Array.isArray(predictedCounts)) {
        return [];
    }
    var keys = Object.keys(predictedCounts);
    var total = 0;
    var items = [];
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var cnt = parseInt(predictedCounts[k], 10);
        if (!isFinite(cnt) || cnt < 0) {
            cnt = 0;
        }
        total += cnt;
        items.push({ label: k, count: cnt, pct: 0 });
    }
    if (total > 0) {
        for (var j = 0; j < items.length; j++) {
            items[j].pct = (items[j].count / total) * 100;
        }
    }
    return items;
}

function hexToSoftTint(hex) {
    if (!hex || hex.charAt(0) !== "#" || hex.length !== 7) {
        return { backgroundColor: "#eef2ff", color: "#3730a3", borderColor: "#c7d2fe" };
    }
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return {
        backgroundColor: "rgba(" + r + ", " + g + ", " + b + ", 0.11)",
        color: hex,
        borderColor: "rgba(" + r + ", " + g + ", " + b + ", 0.35)",
    };
}

export default {
    name: "PredictCohortDialog",
    mixins: [responsiveMixin],
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
        resampleId: {
            type: [Number, String],
            default: null,
        },
        queueId: {
            type: [Number, String],
            default: null,
        },
        selectedModels: {
            type: Array,
            default: function () {
                return [];
            },
        },
    },
    data() {
        return {
            workspaceCsvFiles: [],
            filesLoading: false,
            filesError: "",
            targetFileID: null,

            preflightLoading: false,
            preflightError: "",
            preflightData: null,
            showMissingFeatures: false,
            showAllMissingFeatures: false,
            imputeMissingColumns: false,
            selectedGroundTruthColumn: "__none__",

            inferenceLoading: false,
            inferenceError: "",
            inferenceResult: null,
            resultsActiveTab: "summary",
            selectedCmKey: "",

            sampleSearch: "",
            sampleClassFilter: "",
            sampleMatchFilter: "all",
            samplePage: 1,
            samplePageSize: 25,

            savingToWorkspace: false,
            savedWorkspaceFileName: "",
        };
    },
    created() {
        this._filesCancelSource = null;
        this._preflightCancelSource = null;
        this._inferenceCancelSource = null;
        this._saveCancelSource = null;
        this._preflightSeq = 0;
        this._inferenceSeq = 0;
        this._histChart = null;
        this._histResizeObserver = null;
        this._histWindowResize = null;
        this._histResizeTimer = null;
    },
    mounted() {
        if (this.visible) {
            this.onDialogOpen();
        }
    },
    beforeDestroy() {
        this.cancelAllRequests();
        this.disposeHistChart();
    },
    computed: {
        palette() {
            return Array.isArray(PANDORA_PALETTE) && PANDORA_PALETTE.length > 0 ? PANDORA_PALETTE : FALLBACK_PALETTE;
        },
        normalizedSelectedModels() {
            var list = Array.isArray(this.selectedModels) ? this.selectedModels : [];
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                if (!m || typeof m !== "object") {
                    continue;
                }
                var id = parseInt(typeof m.modelID !== "undefined" ? m.modelID : m.id, 10);
                if (!isFinite(id) || id <= 0 || seen[id]) {
                    continue;
                }
                seen[id] = true;
                var label = m.modelName || m.model_name || m.modelInternalID || ("Model #" + id);
                out.push({
                    modelID: id,
                    modelInternalID: m.modelInternalID ? String(m.modelInternalID) : String(label),
                    label: String(label),
                });
            }
            return out;
        },
        selectedModelLabelMap() {
            var map = Object.create(null);
            for (var i = 0; i < this.normalizedSelectedModels.length; i++) {
                var m = this.normalizedSelectedModels[i];
                map[String(m.modelID)] = m.label;
            }
            return map;
        },
        selectedModelIds() {
            return this.normalizedSelectedModels.slice(0, 10).map(function (m) {
                return m.modelID;
            });
        },
        activeModelCount() {
            return this.selectedModelIds.length;
        },
        requestedModelsCount() {
            if (this.modelsSummary.length > 0) {
                return this.modelsSummary.length;
            }
            return this.activeModelCount;
        },
        visibleHeaderModels() {
            return this.normalizedSelectedModels.slice(0, 4);
        },
        overflowHeaderModels() {
            return this.normalizedSelectedModels.slice(4);
        },
        preflightMissingFeatures() {
            return this.preflightData ? toArr(this.preflightData.missingFeatures).filter(Boolean).map(String) : [];
        },
        visibleMissingFeatures() {
            if (this.showAllMissingFeatures) {
                return this.preflightMissingFeatures;
            }
            return this.preflightMissingFeatures.slice(0, 60);
        },
        preflightClasses() {
            return this.preflightData ? toArr(this.preflightData.modelClasses).filter(Boolean).map(String) : [];
        },
        preflightTargetColumns() {
            return this.preflightData ? toArr(this.preflightData.targetColumns).filter(Boolean).map(String) : [];
        },
        preflightStatus() {
            if (!this.preflightData) {
                return "neutral";
            }
            var matched = Number(this.preflightData.matchedFeaturesCount) || 0;
            var missing = this.preflightMissingFeatures.length;
            if (matched === 0) {
                return "rose";
            }
            if (missing === 0) {
                return "emerald";
            }
            return "amber";
        },
        isGroundTruthAutoDetected() {
            return Boolean(
                this.preflightData &&
                    this.preflightData.detectedGroundTruthColumn &&
                    this.selectedGroundTruthColumn === this.preflightData.detectedGroundTruthColumn
            );
        },
        isRegression() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            return Boolean(pf && String(pf.problemType || "").toLowerCase() === "regression");
        },
        canRunInference() {
            if (!this.targetFileID || this.preflightLoading || !this.preflightData || this.selectedModelIds.length === 0) {
                return false;
            }
            var matched = Number(this.preflightData.matchedFeaturesCount) || 0;
            var rows = Number(this.preflightData.targetRowCount) || 0;
            if (matched <= 0 || rows <= 0) {
                return false;
            }
            if (this.preflightMissingFeatures.length > 0 && !this.imputeMissingColumns) {
                return false;
            }
            return true;
        },
        modelsSummary() {
            if (!this.inferenceResult) {
                return [];
            }
            return toArr(this.inferenceResult.modelsSummary).filter(function (x) {
                return x && typeof x === "object";
            });
        },
        okModels() {
            return this.modelsSummary.filter(function (m) {
                return m.status === "ok";
            });
        },
        failedModelsCount() {
            return this.modelsSummary.length - this.okModels.length;
        },
        ensembleSummary() {
            if (!this.inferenceResult || !this.inferenceResult.ensembleSummary || typeof this.inferenceResult.ensembleSummary !== "object") {
                return null;
            }
            return this.inferenceResult.ensembleSummary;
        },
        hasEnsemble() {
            return Boolean(this.ensembleSummary && this.okModels.length >= 2);
        },
        ensembleMethodLabel() {
            if (!this.ensembleSummary) {
                return "";
            }
            var m = this.ensembleSummary.method;
            if (m === "soft_voting") {
                return "Soft-voting probability average";
            }
            if (m === "majority_voting") {
                return "Majority-vote consensus";
            }
            if (m === "mean") {
                return "Mean prediction ensemble";
            }
            return "Ensemble consensus";
        },
        activeGroundTruthLabel() {
            var pf = this.inferenceResult && this.inferenceResult.preflight;
            return pf && pf.activeGroundTruthColumn ? String(pf.activeGroundTruthColumn) : "";
        },
        resultWarnings() {
            var pf = this.inferenceResult && this.inferenceResult.preflight;
            if (!pf) {
                return [];
            }
            return toArr(pf.warnings).filter(Boolean).map(String);
        },
        allClassColorMap() {
            var map = Object.create(null);
            var classes = this.preflightClasses.slice();
            if (this.ensembleSummary && this.ensembleSummary.predictedCounts) {
                Object.keys(this.ensembleSummary.predictedCounts).forEach(function (k) {
                    if (classes.indexOf(k) === -1) {
                        classes.push(k);
                    }
                });
            }
            for (var i = 0; i < this.okModels.length; i++) {
                var pc = this.okModels[i].predictedCounts;
                if (pc && typeof pc === "object") {
                    Object.keys(pc).forEach(function (k) {
                        if (classes.indexOf(k) === -1) {
                            classes.push(k);
                        }
                    });
                }
            }
            var pal = this.palette;
            for (var j = 0; j < classes.length; j++) {
                map[classes[j]] = pal[j % pal.length];
            }
            return map;
        },
        comparisonRows() {
            var rows = [];
            var labelMap = this.selectedModelLabelMap;
            if (this.hasEnsemble) {
                rows.push({
                    key: "__ensemble__",
                    isEnsemble: true,
                    modelID: null,
                    displayName: "Ensemble Consensus (" + this.okModels.length + " models)",
                    status: "ok",
                    error: null,
                    meanConfidence: toFinite(this.ensembleSummary.meanConfidence),
                    meanPrediction: toFinite(this.ensembleSummary.meanPrediction),
                    sdPrediction: toFinite(this.ensembleSummary.sdPrediction),
                    splitEntries: buildSplitEntries(this.ensembleSummary.predictedCounts),
                    metrics: this.ensembleSummary.metrics || null,
                    evaluatedRows: Number(this.ensembleSummary.evaluatedRows) || 0,
                });
            }
            for (var i = 0; i < this.modelsSummary.length; i++) {
                var m = this.modelsSummary[i];
                var mId = m.modelID;
                var disp = labelMap[String(mId)] || m.modelInternalID || ("Model #" + mId);
                rows.push({
                    key: "m_" + mId,
                    isEnsemble: false,
                    modelID: mId,
                    displayName: disp,
                    status: m.status || "error",
                    error: m.error ? String(m.error) : "",
                    meanConfidence: toFinite(m.meanConfidence),
                    meanPrediction: toFinite(m.meanPrediction),
                    sdPrediction: toFinite(m.sdPrediction),
                    splitEntries: buildSplitEntries(m.predictedCounts),
                    metrics: m.metrics || null,
                    evaluatedRows: Number(m.evaluatedRows) || 0,
                });
            }
            return rows;
        },
        headlineMeanConfidence() {
            if (this.hasEnsemble && toFinite(this.ensembleSummary.meanConfidence) !== null) {
                return toFinite(this.ensembleSummary.meanConfidence);
            }
            var sum = 0;
            var cnt = 0;
            for (var i = 0; i < this.okModels.length; i++) {
                var c = toFinite(this.okModels[i].meanConfidence);
                if (c !== null) {
                    sum += c;
                    cnt += 1;
                }
            }
            return cnt > 0 ? sum / cnt : null;
        },
        headlineRegressionSummary() {
            var src = this.hasEnsemble ? this.ensembleSummary : this.okModels[0];
            if (!src || toFinite(src.meanPrediction) === null) {
                return "";
            }
            var txt = "Mean: " + this.formatMetricDecimal(src.meanPrediction);
            if (toFinite(src.sdPrediction) !== null) {
                txt += " \u00b1 " + this.formatMetricDecimal(src.sdPrediction);
            }
            return txt;
        },
        headlineEvalTarget() {
            if (this.hasEnsemble && this.ensembleSummary.metrics && typeof this.ensembleSummary.metrics === "object") {
                return { source: "Ensemble", metrics: this.ensembleSummary.metrics, evaluatedRows: this.ensembleSummary.evaluatedRows || 0 };
            }
            var best = null;
            var bestScore = -Infinity;
            for (var i = 0; i < this.okModels.length; i++) {
                var m = this.okModels[i];
                if (!m.metrics || typeof m.metrics !== "object") {
                    continue;
                }
                var score = this.isRegression
                    ? (toFinite(m.metrics.rsquared) !== null ? toFinite(m.metrics.rsquared) : -Infinity)
                    : (toFinite(m.metrics.auroc) !== null ? toFinite(m.metrics.auroc) : (toFinite(m.metrics.accuracy) !== null ? toFinite(m.metrics.accuracy) : -Infinity));
                if (!best || score > bestScore) {
                    bestScore = score;
                    best = {
                        source: this.okModels.length > 1 ? "Best Model" : "Model",
                        metrics: m.metrics,
                        evaluatedRows: m.evaluatedRows || 0,
                    };
                }
            }
            return best;
        },
        hasGroundTruthMetrics() {
            return Boolean(this.headlineEvalTarget && this.headlineEvalTarget.metrics);
        },
        headlineEvalSource() {
            return this.headlineEvalTarget ? this.headlineEvalTarget.source : "";
        },
        headlineEvalMetrics() {
            return this.headlineEvalTarget ? this.headlineEvalTarget.metrics : {};
        },
        evaluatedRowsNote() {
            if (!this.inferenceResult) {
                return "";
            }
            if (this.hasGroundTruthMetrics && this.headlineEvalTarget.evaluatedRows > 0) {
                return this.formatCount(this.headlineEvalTarget.evaluatedRows) + " matched ground truth";
            }
            var previewLen = this.previewRows.length;
            if (this.inferenceResult.totalPredictedRows > previewLen) {
                return "Previewing first " + this.formatCount(previewLen);
            }
            return "Full cohort in preview";
        },
        confusionMatrixOptions() {
            if (this.isRegression) {
                return [];
            }
            var opts = [];
            var labelMap = this.selectedModelLabelMap;
            if (this.hasEnsemble) {
                var ensCm = normalizeConfusionMatrix(this.ensembleSummary.confusionMatrix);
                if (ensCm) {
                    opts.push({ key: "__ensemble__", label: "Ensemble Consensus", cm: ensCm });
                }
            }
            for (var i = 0; i < this.okModels.length; i++) {
                var m = this.okModels[i];
                var mCm = normalizeConfusionMatrix(m.confusionMatrix);
                if (mCm) {
                    var disp = labelMap[String(m.modelID)] || m.modelInternalID || ("Model #" + m.modelID);
                    opts.push({ key: "m_" + m.modelID, label: disp + " (#" + m.modelID + ")", cm: mCm });
                }
            }
            return opts;
        },
        activeConfusionMatrix() {
            if (this.confusionMatrixOptions.length === 0) {
                return null;
            }
            for (var i = 0; i < this.confusionMatrixOptions.length; i++) {
                if (this.confusionMatrixOptions[i].key === this.selectedCmKey) {
                    return this.confusionMatrixOptions[i].cm;
                }
            }
            return this.confusionMatrixOptions[0].cm;
        },
        normalizedHistogram() {
            if (!this.inferenceResult || this.isRegression) {
                return null;
            }
            var h = this.inferenceResult.probabilityHistogram;
            if (!h || typeof h !== "object") {
                return null;
            }
            var bins = toArr(h.bins || h.labels).map(String);
            var rawSeries = toArr(h.series);
            if (bins.length === 0 || rawSeries.length === 0) {
                return null;
            }
            var series = [];
            for (var i = 0; i < rawSeries.length; i++) {
                var s = rawSeries[i];
                if (!s || typeof s !== "object") {
                    continue;
                }
                var counts = toArr(s.counts).map(function (v) {
                    var n = parseInt(v, 10);
                    return isFinite(n) && n >= 0 ? n : 0;
                });
                series.push({
                    name: String(s.name || ("Class " + (i + 1))),
                    counts: counts,
                });
            }
            if (series.length === 0) {
                return null;
            }
            return {
                mode: h.mode || "binary",
                source: h.source ? String(h.source) : "",
                scoreLabel: h.scoreLabel ? String(h.scoreLabel) : "Predicted Probability",
                bins: bins,
                series: series,
            };
        },
        perModelSampleColumns() {
            var labelMap = this.selectedModelLabelMap;
            var predCols = this.inferenceResult ? toArr(this.inferenceResult.predictionColumns).map(String) : [];
            return this.okModels.map(function (m) {
                var safeInternal = String(m.modelInternalID || ("model_" + m.modelID)).replace(/[^A-Za-z0-9_.-]/g, "_");
                var prefix = safeInternal + "_" + m.modelID;
                var predKey = prefix + "_pred";
                var probPrefix = prefix + "_prob_";
                var probKeys = predCols.filter(function (cn) {
                    return cn.indexOf(probPrefix) === 0;
                });
                return {
                    key: String(m.modelID),
                    label: labelMap[String(m.modelID)] || m.modelInternalID || ("Model #" + m.modelID),
                    predKey: predKey,
                    probPrefix: probPrefix,
                    probKeys: probKeys,
                };
            });
        },
        previewRows() {
            if (!this.inferenceResult || !Array.isArray(this.inferenceResult.previewRows)) {
                return [];
            }
            return this.inferenceResult.previewRows;
        },
        normalizedSampleRows() {
            var raw = this.previewRows;
            var mCols = this.perModelSampleColumns;
            var hasEns = this.hasEnsemble;
            var isReg = this.isRegression;
            var gtCol = this.activeGroundTruthLabel;
            var out = [];

            for (var i = 0; i < raw.length; i++) {
                var r = raw[i];
                if (!r || typeof r !== "object") {
                    continue;
                }
                var rowIdx = typeof r._rowIndex !== "undefined" && r._rowIndex !== null ? r._rowIndex : i + 1;
                var sampleLabel = r._sampleLabel !== null && typeof r._sampleLabel !== "undefined" ? String(r._sampleLabel) : "Row " + rowIdx;
                var rawGt = typeof r._groundTruth !== "undefined" ? r._groundTruth : (gtCol && typeof r[gtCol] !== "undefined" ? r[gtCol] : null);
                var gtVal = rawGt !== null && typeof rawGt !== "undefined" && String(rawGt).trim() !== "" ? String(rawGt).trim() : null;

                var ensPred = hasEns && r.Ensemble_pred !== null && typeof r.Ensemble_pred !== "undefined" && r.Ensemble_pred !== ""
                    ? (isReg ? toFinite(r.Ensemble_pred) : String(r.Ensemble_pred))
                    : null;
                var ensConf = hasEns ? toFinite(r.Ensemble_confidence) : null;
                var ensAgree = hasEns ? toFinite(r.Ensemble_agreement_pct) : null;

                var modelPreds = {};
                var primaryPred = ensPred;
                for (var j = 0; j < mCols.length; j++) {
                    var mc = mCols[j];
                    var pv = r[mc.predKey];
                    var predNorm = pv !== null && typeof pv !== "undefined" && pv !== ""
                        ? (isReg ? toFinite(pv) : String(pv))
                        : null;
                    if (primaryPred === null && predNorm !== null) {
                        primaryPred = predNorm;
                    }
                    var topProb = null;
                    if (!isReg && predNorm !== null) {
                        var expectedProbKey = mc.probPrefix + String(predNorm).replace(/[^A-Za-z0-9_.-]/g, "_");
                        topProb = toFinite(r[expectedProbKey]);
                        if (topProb === null && mc.probKeys.length > 0) {
                            var bestP = -Infinity;
                            for (var pk = 0; pk < mc.probKeys.length; pk++) {
                                var candP = toFinite(r[mc.probKeys[pk]]);
                                if (candP !== null && candP > bestP) {
                                    bestP = candP;
                                }
                            }
                            if (isFinite(bestP)) {
                                topProb = bestP;
                            }
                        }
                    }
                    modelPreds[mc.key] = {
                        pred: predNorm,
                        prob: topProb,
                    };
                }

                var isMatch = null;
                if (!isReg && gtVal !== null && primaryPred !== null) {
                    isMatch = gtVal.toLowerCase() === String(primaryPred).trim().toLowerCase();
                }

                out.push({
                    rowIndex: rowIdx,
                    rowIndexStr: String(rowIdx),
                    sampleLabel: sampleLabel,
                    sampleLabelLower: sampleLabel.toLowerCase(),
                    groundTruth: gtVal,
                    ensemblePred: ensPred,
                    ensembleConf: ensConf,
                    ensembleAgree: ensAgree,
                    primaryPred: primaryPred,
                    isMatch: isMatch,
                    modelPreds: modelPreds,
                });
            }
            return out;
        },
        hasSampleGroundTruth() {
            if (this.activeGroundTruthLabel) {
                return true;
            }
            return this.normalizedSampleRows.some(function (r) {
                return r.groundTruth !== null;
            });
        },
        sampleClassFilterOptions() {
            var seen = Object.create(null);
            var list = [];
            for (var i = 0; i < this.normalizedSampleRows.length; i++) {
                var p = this.normalizedSampleRows[i].primaryPred;
                if (p !== null && !seen[String(p)]) {
                    seen[String(p)] = true;
                    list.push(String(p));
                }
            }
            return list;
        },
        matchFilterTabs() {
            return [
                { key: "all", label: "All" },
                { key: "correct", label: "Correct" },
                { key: "mismatch", label: "Mismatch" },
            ];
        },
        filteredSampleRows() {
            var rows = this.normalizedSampleRows;
            var q = this.sampleSearch ? this.sampleSearch.toLowerCase().trim() : "";
            var cls = this.sampleClassFilter;
            var mf = this.sampleMatchFilter;

            if (!q && !cls && mf === "all") {
                return rows;
            }
            var out = [];
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (q && r.sampleLabelLower.indexOf(q) === -1 && r.rowIndexStr !== q && ("#" + r.rowIndexStr) !== q) {
                    continue;
                }
                if (cls && String(r.primaryPred) !== cls) {
                    continue;
                }
                if (mf === "correct" && r.isMatch !== true) {
                    continue;
                }
                if (mf === "mismatch" && r.isMatch !== false) {
                    continue;
                }
                out.push(r);
            }
            return out;
        },
        pagedSampleRows() {
            var start = (this.samplePage - 1) * this.samplePageSize;
            return this.filteredSampleRows.slice(start, start + this.samplePageSize);
        },
    },
    watch: {
        visible(val) {
            if (val) {
                this.onDialogOpen();
            } else {
                this.cancelAllRequests();
                this.disposeHistChart();
            }
        },
        selectedModelIds(nextIds, prevIds) {
            if (!this.visible || !this.targetFileID) {
                return;
            }
            var a = Array.isArray(nextIds) ? nextIds.join(",") : "";
            var b = Array.isArray(prevIds) ? prevIds.join(",") : "";
            if (a !== b && nextIds.length > 0) {
                this.inferenceResult = null;
                this.inferenceError = "";
                this.runPreflight(this.targetFileID);
            }
        },
        confusionMatrixOptions(opts) {
            if (opts.length > 0) {
                var exists = opts.some(function (o) {
                    return o.key === this.selectedCmKey;
                }, this);
                if (!exists) {
                    this.selectedCmKey = opts[0].key;
                }
            } else {
                this.selectedCmKey = "";
            }
        },
    },
    methods: {
        handleVisibleChange(val) {
            this.$emit("update:visible", Boolean(val));
        },
        onDialogOpen() {
            this.loadWorkspaceCsvFiles();
            if (this.targetFileID && !this.preflightData && !this.preflightLoading && this.selectedModelIds.length > 0) {
                this.runPreflight(this.targetFileID);
            }
            var self = this;
            this.$nextTick(function () {
                if (self.normalizedHistogram && self.resultsActiveTab === "summary") {
                    self.renderHistogram();
                }
            });
        },
        handleDialogClose() {
            this.cancelAllRequests();
            this.disposeHistChart();
            this.$emit("update:visible", false);
        },
        cancelAllRequests() {
            if (this._filesCancelSource) {
                this._filesCancelSource.cancel("Dialog closed");
                this._filesCancelSource = null;
            }
            if (this._preflightCancelSource) {
                this._preflightCancelSource.cancel("Dialog closed");
                this._preflightCancelSource = null;
            }
            if (this._inferenceCancelSource) {
                this._inferenceCancelSource.cancel("Dialog closed");
                this._inferenceCancelSource = null;
            }
            if (this._saveCancelSource) {
                this._saveCancelSource.cancel("Dialog closed");
                this._saveCancelSource = null;
            }
            this.filesLoading = false;
            this.preflightLoading = false;
            this.inferenceLoading = false;
            this.savingToWorkspace = false;
        },
        loadWorkspaceCsvFiles() {
            if (this._filesCancelSource) {
                this._filesCancelSource.cancel("Superseded file list request");
            }
            var source = axios.CancelToken.source();
            this._filesCancelSource = source;
            this.filesLoading = true;
            this.filesError = "";
            var self = this;

            readFilesInUserDirectory(
                {
                    selectedDirectory: "uploads",
                    settings: { sort_by: "created", sort: false },
                },
                { cancelToken: source.token, silentError: true }
            )
                .then(function (response) {
                    self._filesCancelSource = null;
                    self.filesLoading = false;
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                        var csvs = [];
                        var list = response.data.message;
                        for (var i = 0; i < list.length; i++) {
                            var item = list[i];
                            if (!item || parseInt(item.item_type, 10) === 3) {
                                continue;
                            }
                            var id = parseInt(item.id, 10);
                            if (!isFinite(id) || id <= 0) {
                                continue;
                            }
                            var rawExt = String(item.extension || "").replace(/^\./, "").toLowerCase();
                            var disp = String(item.display_filename || ("file_" + id));
                            var isCsv = rawExt === "csv" || /\.csv$/i.test(disp);
                            if (!isCsv) {
                                continue;
                            }
                            var fullName = /\.csv$/i.test(disp) ? disp : disp + ".csv";
                            var dateText = item.created ? String(item.created).slice(0, 10) : "";
                            csvs.push({
                                id: id,
                                displayName: fullName,
                                sizeText: formatFileSize(item.size),
                                dateText: dateText,
                            });
                        }
                        self.workspaceCsvFiles = csvs;
                        if (csvs.length === 0) {
                            self.filesError = "No CSV files found in Workspace (uploads). Upload a target CSV first.";
                        }
                    } else {
                        self.filesError = "Could not load Workspace files.";
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self._filesCancelSource = null;
                    self.filesLoading = false;
                    self.filesError = "Failed to fetch Workspace CSV list.";
                });
        },
        goToWorkspaceUpload() {
            this.handleVisibleChange(false);
            this.$router.push({ path: "/workspace/index" });
        },
        handleTargetFileChange(newFileId) {
            this.preflightData = null;
            this.preflightError = "";
            this.showMissingFeatures = false;
            this.showAllMissingFeatures = false;
            this.imputeMissingColumns = false;
            this.selectedGroundTruthColumn = "__none__";
            this.inferenceResult = null;
            this.inferenceError = "";
            this.savedWorkspaceFileName = "";
            this.disposeHistChart();

            if (!newFileId) {
                if (this._preflightCancelSource) {
                    this._preflightCancelSource.cancel("Cleared target file");
                    this._preflightCancelSource = null;
                }
                this.preflightLoading = false;
                return;
            }
            this.runPreflight(newFileId);
        },
        runPreflight(fileId) {
            if (!fileId || this.selectedModelIds.length === 0) {
                this.preflightError = "Select at least one completed model before running pre-flight alignment.";
                return;
            }
            if (this._preflightCancelSource) {
                this._preflightCancelSource.cancel("Superseded preflight check");
            }
            var source = axios.CancelToken.source();
            this._preflightCancelSource = source;
            var seq = (this._preflightSeq || 0) + 1;
            this._preflightSeq = seq;

            this.preflightLoading = true;
            this.preflightError = "";
            var self = this;

            predictOnCohort(
                {
                    resampleID: this.resampleId,
                    modelsIDs: this.selectedModelIds,
                    targetFileID: fileId,
                    dryRun: true,
                },
                { cancelToken: source.token, silentError: true }
            )
                .then(function (response) {
                    if (seq !== self._preflightSeq) {
                        return;
                    }
                    self._preflightCancelSource = null;
                    self.preflightLoading = false;
                    var msg = response && response.data ? response.data.message : null;
                    if (response && response.data && response.data.success === true && msg && msg.preflight) {
                        self.preflightData = msg.preflight;
                        var detected = msg.preflight.detectedGroundTruthColumn;
                        self.selectedGroundTruthColumn = detected ? String(detected) : "__none__";
                    } else {
                        self.preflightError = typeof msg === "string" ? msg : "Pre-flight feature check failed.";
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._preflightSeq) {
                        return;
                    }
                    self._preflightCancelSource = null;
                    self.preflightLoading = false;
                    var errMsg =
                        error && error.response && error.response.data && typeof error.response.data.message === "string"
                            ? error.response.data.message
                            : "Could not complete pre-flight feature alignment check.";
                    self.preflightError = errMsg;
                });
        },
        cancelInference() {
            if (this._inferenceCancelSource) {
                this._inferenceCancelSource.cancel("Canceled by user");
                this._inferenceCancelSource = null;
            }
            this.inferenceLoading = false;
            this.$message.info("Batch inference canceled.");
        },
        runBatchInference() {
            if (!this.canRunInference) {
                return;
            }
            if (this._inferenceCancelSource) {
                this._inferenceCancelSource.cancel("Superseded inference request");
            }
            var source = axios.CancelToken.source();
            this._inferenceCancelSource = source;
            var seq = (this._inferenceSeq || 0) + 1;
            this._inferenceSeq = seq;

            this.inferenceLoading = true;
            this.inferenceError = "";
            this.savedWorkspaceFileName = "";
            this.sampleSearch = "";
            this.sampleClassFilter = "";
            this.sampleMatchFilter = "all";
            this.samplePage = 1;

            var self = this;
            predictOnCohort(
                {
                    resampleID: this.resampleId,
                    modelsIDs: this.selectedModelIds,
                    targetFileID: this.targetFileID,
                    dryRun: false,
                    imputeMissingColumns: Boolean(this.imputeMissingColumns),
                    groundTruthColumn: this.selectedGroundTruthColumn || "__none__",
                },
                { cancelToken: source.token, silentError: true, timeout: 300000 }
            )
                .then(function (response) {
                    if (seq !== self._inferenceSeq) {
                        return;
                    }
                    self._inferenceCancelSource = null;
                    self.inferenceLoading = false;
                    var data = response && response.data;
                    if (data && data.success === true && data.message && typeof data.message === "object") {
                        if (data.message.preflight) {
                            self.preflightData = data.message.preflight;
                        }
                        if (data.message.blockedByMissingFeatures) {
                            self.inferenceError = "Missing required features blocked inference. Enable median imputation to proceed.";
                            return;
                        }
                        self.inferenceResult = data.message;
                        self.resultsActiveTab = "summary";
                        if (self.confusionMatrixOptions.length > 0) {
                            self.selectedCmKey = self.confusionMatrixOptions[0].key;
                        }
                        self.$nextTick(function () {
                            self.renderHistogram();
                        });
                        var okCnt = self.okModels.length;
                        if (okCnt > 0) {
                            self.$message.success(
                                "Predicted " +
                                    self.formatCount(data.message.totalPredictedRows) +
                                    " rows across " +
                                    okCnt +
                                    " " +
                                    (okCnt === 1 ? "model" : "models") +
                                    "."
                            );
                        } else {
                            self.$message.warning("All selected models returned errors. Inspect the table for details.");
                        }
                    } else {
                        self.inferenceError = data && typeof data.message === "string" ? data.message : "Batch inference failed.";
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._inferenceSeq) {
                        return;
                    }
                    self._inferenceCancelSource = null;
                    self.inferenceLoading = false;
                    var errMsg =
                        error && error.response && error.response.data && typeof error.response.data.message === "string"
                            ? error.response.data.message
                            : "Batch inference failed or timed out. Please try again.";
                    self.inferenceError = errMsg;
                });
        },
        handleResultsTabClick() {
            if (this.resultsActiveTab === "summary") {
                var self = this;
                this.$nextTick(function () {
                    if (self._histChart) {
                        self._histChart.resize();
                    } else if (self.normalizedHistogram) {
                        self.renderHistogram();
                    }
                });
            }
        },
        disposeHistChart() {
            if (this._histResizeTimer) {
                clearTimeout(this._histResizeTimer);
                this._histResizeTimer = null;
            }
            if (this._histResizeObserver) {
                this._histResizeObserver.disconnect();
                this._histResizeObserver = null;
            }
            if (this._histWindowResize) {
                window.removeEventListener("resize", this._histWindowResize);
                this._histWindowResize = null;
            }
            if (this._histChart) {
                this._histChart.dispose();
                this._histChart = null;
            }
        },
        renderHistogram() {
            var hist = this.normalizedHistogram;
            var el = this.$refs.histCanvas;
            if (!hist || !el) {
                this.disposeHistChart();
                return;
            }
            if (!this._histChart) {
                this._histChart = echarts.init(el, null, { renderer: "canvas" });
                var self = this;
                var doResize = function () {
                    if (self._histResizeTimer) {
                        clearTimeout(self._histResizeTimer);
                    }
                    self._histResizeTimer = setTimeout(function () {
                        if (self._histChart) {
                            self._histChart.resize();
                        }
                    }, 80);
                };
                if (typeof window !== "undefined" && typeof window.ResizeObserver === "function" && this.$refs.histStage) {
                    this._histResizeObserver = new window.ResizeObserver(doResize);
                    this._histResizeObserver.observe(this.$refs.histStage);
                } else if (typeof window !== "undefined") {
                    this._histWindowResize = doResize;
                    window.addEventListener("resize", doResize);
                }
            }

            var selfRef = this;
            var isStacked = hist.series.length > 2;
            var chartSeries = hist.series.map(function (s) {
                return {
                    name: s.name,
                    type: "bar",
                    stack: isStacked ? "total" : undefined,
                    barMaxWidth: isStacked ? 30 : 18,
                    itemStyle: {
                        color: selfRef.getClassColor(s.name),
                        borderRadius: isStacked ? [0, 0, 0, 0] : [4, 4, 0, 0],
                    },
                    data: s.counts,
                };
            });

            this._histChart.setOption(
                {
                    animationDuration: 260,
                    backgroundColor: "#ffffff",
                    grid: {
                        left: 44,
                        right: 16,
                        top: hist.series.length > 1 ? 36 : 16,
                        bottom: 42,
                        containLabel: true,
                    },
                    tooltip: {
                        trigger: "axis",
                        axisPointer: { type: "shadow" },
                        confine: true,
                        backgroundColor: "rgba(255,255,255,0.97)",
                        borderColor: "#cbd5e1",
                        borderWidth: 1,
                        textStyle: { color: "#0f172a", fontSize: 11.5 },
                        formatter: function (items) {
                            if (!Array.isArray(items) || items.length === 0) {
                                return "";
                            }
                            var head = '<div style="font-weight:700;margin-bottom:3px;">' + escapeHtml(items[0].axisValue) + "</div>";
                            var rows = items.map(function (it) {
                                return (
                                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
                                    '<span><span style="display:inline-block;width:8px;height:8px;border-radius:99px;background:' +
                                    escapeHtml(it.color) +
                                    ';margin-right:5px;"></span>' +
                                    escapeHtml(it.seriesName) +
                                    "</span><strong style='font-variant-numeric:tabular-nums;'>" +
                                    escapeHtml(it.value) +
                                    "</strong></div>"
                                );
                            });
                            return head + rows.join("");
                        },
                    },
                    legend:
                        hist.series.length > 1
                            ? {
                                  type: "scroll",
                                  top: 4,
                                  itemWidth: 10,
                                  itemHeight: 10,
                                  textStyle: { color: "#475569", fontSize: 11 },
                              }
                            : { show: false },
                    xAxis: {
                        type: "category",
                        data: hist.bins,
                        name: hist.scoreLabel,
                        nameLocation: "middle",
                        nameGap: 28,
                        nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" } },
                        axisLabel: { color: "#64748b", fontSize: 10, rotate: 28 },
                    },
                    yAxis: {
                        type: "value",
                        name: "Samples",
                        minInterval: 1,
                        nameTextStyle: { color: "#475569", fontSize: 11 },
                        axisLabel: { color: "#64748b", fontSize: 10.5 },
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    series: chartSeries,
                },
                true
            );
            this._histChart.resize();
        },
        getCmCellStyle(rIdx, cIdx) {
            var cm = this.activeConfusionMatrix;
            if (!cm) {
                return {};
            }
            var val = cm.matrix[rIdx][cIdx];
            var denom = cm.rowTotals[rIdx] || 1;
            var ratio = Math.max(0, Math.min(1, val / denom));
            if (val === 0) {
                return { backgroundColor: "#f8fafc", color: "#94a3b8" };
            }
            if (rIdx === cIdx) {
                var alphaOk = (0.12 + ratio * 0.58).toFixed(2);
                return {
                    backgroundColor: "rgba(5, 150, 105, " + alphaOk + ")",
                    color: ratio > 0.65 ? "#ffffff" : "#064e3b",
                };
            }
            var alphaErr = (0.1 + ratio * 0.52).toFixed(2);
            return {
                backgroundColor: "rgba(220, 38, 38, " + alphaErr + ")",
                color: ratio > 0.6 ? "#ffffff" : "#7f1d1d",
            };
        },
        getCmRowPct(rIdx, cIdx) {
            var cm = this.activeConfusionMatrix;
            if (!cm || !cm.rowTotals[rIdx]) {
                return "0%";
            }
            return ((cm.matrix[rIdx][cIdx] / cm.rowTotals[rIdx]) * 100).toFixed(1) + "%";
        },
        getComparisonRowClass(param) {
            return param && param.row && param.row.isEnsemble ? "is-ensemble-row" : "";
        },
        setSampleMatchFilter(key) {
            this.sampleMatchFilter = key;
            this.samplePage = 1;
        },
        getPaletteColor(idx) {
            return this.palette[idx % this.palette.length];
        },
        getClassColor(label) {
            var key = String(label);
            if (this.allClassColorMap[key]) {
                return this.allClassColorMap[key];
            }
            return "#4f46e5";
        },
        getClassPillStyle(label) {
            return hexToSoftTint(this.getClassColor(label));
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
        buildExportBaseName() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            var rawName = pf && pf.targetFilename ? pf.targetFilename : "cohort";
            return sanitizeFilenameBase(rawName, "cohort") + "_predictions";
        },
        handleDownloadAnnotatedCsv() {
            if (this.checkDemoServer()) {
                return;
            }
            var hash = this.inferenceResult && this.inferenceResult.saveDatasetHash;
            if (!hash) {
                this.$message.warning("Annotated CSV hash is unavailable.");
                return;
            }
            var plotsServer = this.$store.getters.user_settings_server_address_plots || "";
            var cleanName = this.buildExportBaseName();
            var url =
                plotsServer +
                "/plots/general/download-saved-object?objectHash=" +
                encodeURIComponent(hash) +
                "&downloadFilename=" +
                encodeURIComponent(cleanName);
            window.open(url, "_blank", "noopener,noreferrer");
            this.$message.success("Downloading full annotated predictions CSV.");
        },
        handleSaveAnnotatedToWorkspace() {
            if (this.checkDemoServer() || !this.inferenceResult) {
                return;
            }
            if (this._saveCancelSource) {
                this._saveCancelSource.cancel("Superseded save request");
            }
            var source = axios.CancelToken.source();
            this._saveCancelSource = source;
            this.savingToWorkspace = true;

            var self = this;
            var filename = this.buildExportBaseName() + "_" + formatTimestampTag() + ".csv";
            var directPath = this.inferenceResult.filePath;
            var hash = this.inferenceResult.saveDatasetHash;

            var resolvePath = directPath
                ? Promise.resolve(directPath)
                : getDatasetTempPath({ objectHash: hash }, { cancelToken: source.token }).then(function (resp) {
                      if (resp && resp.data && resp.data.success === true && resp.data.message) {
                          return resp.data.message;
                      }
                      throw new Error("Could not resolve temporary CSV file path.");
                  });

            resolvePath
                .then(function (filePath) {
                    return uploadTempToWorkspace(filePath, filename, { cancelToken: source.token });
                })
                .then(function (resp) {
                    self._saveCancelSource = null;
                    self.savingToWorkspace = false;
                    if (resp && resp.data && resp.data.success === true && resp.data.message) {
                        var newFile = resp.data.message;
                        self.savedWorkspaceFileName = newFile.display_filename || filename;
                        self.$emit("saved-to-workspace", newFile);
                        self.$message.success("Saved annotated predictions to Workspace: " + self.savedWorkspaceFileName);
                    } else {
                        self.$message.error("Could not save annotated CSV to Workspace.");
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self._saveCancelSource = null;
                    self.savingToWorkspace = false;
                    self.$message.error(error && error.message ? error.message : "Failed to save annotated CSV to Workspace.");
                });
        },
        clampPct(val) {
            var n = toFinite(val);
            if (n === null) {
                return 0;
            }
            return Math.max(0, Math.min(100, n));
        },
        formatCount(val) {
            var n = toFinite(val);
            if (n === null) {
                return "—";
            }
            return Math.round(n).toLocaleString();
        },
        formatPctOne(val) {
            var n = toFinite(val);
            if (n === null) {
                return "—";
            }
            return n.toFixed(1) + "%";
        },
        formatMetricDecimal(val) {
            var n = toFinite(val);
            if (n === null) {
                return "—";
            }
            return n.toFixed(3);
        },
        formatMetricPct(val) {
            var n = toFinite(val);
            if (n === null) {
                return "—";
            }
            var pct = n <= 1 && n >= 0 ? n * 100 : n;
            return pct.toFixed(1) + "%";
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
/* Unscoped rules targeting append-to-body custom-class dialog */
.pandora-predict-dialog {
    border-radius: 14px;
    overflow: hidden;
    max-width: 1360px;

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }

    .tabular-num {
        font-variant-numeric: tabular-nums;
    }

    .el-dialog__header {
        padding: 15px 44px 13px 20px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
    }

    .el-dialog__body {
        padding: 16px 20px;
        max-height: 75vh;
        overflow-y: auto;
        background: #f1f5f9;
        color: #0f172a;
    }

    .el-dialog__footer {
        padding: 12px 20px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
    }

    /* Header */
    .predict-dialog-header {
        display: flex;
        flex-direction: column;
        gap: 9px;
    }

    .predict-header-top {
        display: flex;
        align-items: flex-start;
        gap: 10px;
    }

    .predict-header-icon {
        width: 34px;
        height: 34px;
        border-radius: 9px;
        background: #eef2ff;
        border: 1px solid #c7d2fe;
        color: #4f46e5;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 17px;
        flex: 0 0 auto;
    }

    .predict-dialog-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
    }

    .predict-dialog-subtitle {
        margin: 2px 0 0;
        font-size: 12px;
        color: #64748b;
        line-height: 1.4;
    }

    .predict-model-pills {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
    }

    .model-count-badge {
        padding: 2px 8px;
        border-radius: 999px;
        background: #0f172a;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
    }

    .model-name-pill {
        padding: 2px 8px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #334155;
        font-size: 11px;
        font-weight: 600;
        max-width: 190px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .model-more-pill {
        padding: 2px 8px;
        border-radius: 999px;
        background: #eef2ff;
        border: 1px solid #c7d2fe;
        color: #4338ca;
        font-size: 11px;
        font-weight: 600;
        cursor: default;
    }

    .model-cap-pill {
        padding: 2px 8px;
        border-radius: 999px;
        background: #fffbeb;
        border: 1px solid #fde68a;
        color: #b45309;
        font-size: 11px;
        font-weight: 600;
    }

    /* Body & Step Cards */
    .predict-dialog-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .predict-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 14px 16px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
    }

    .step-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
    }

    .step-head-left {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .step-num {
        width: 22px;
        height: 22px;
        border-radius: 999px;
        background: #4f46e5;
        color: #ffffff;
        font-size: 11.5px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;

        &.is-done {
            background: #059669;
        }
    }

    .step-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
    }

    .step-head-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .upload-ws-link {
        font-size: 12px;
        font-weight: 600;
        color: #4f46e5;
        padding: 3px 4px;
    }

    .picker-row {
        width: 100%;
    }

    .target-csv-select {
        width: 100%;
    }

    .inline-error-box {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 9px 12px;
        border-radius: 8px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        font-size: 12.5px;
        line-height: 1.4;

        i {
            font-size: 15px;
            margin-top: 1px;
            flex: 0 0 auto;
        }
    }

    .preflight-loading-card {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 16px;
        border-radius: 10px;
        background: #f8fafc;
        border: 1px dashed #cbd5e1;
        color: #475569;
        font-size: 13px;

        i {
            font-size: 18px;
            color: #4f46e5;
        }
    }

    /* Pre-flight Alignment Card */
    .preflight-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 13px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;

        &.status-emerald {
            border-color: #a7f3d0;
            background: #f0fdf4;
        }
        &.status-amber {
            border-color: #fde68a;
            background: #fffbeb;
        }
        &.status-rose {
            border-color: #fecaca;
            background: #fef2f2;
        }
    }

    .preflight-top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
    }

    .preflight-overlap-info {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
    }

    .pf-section-label {
        font-size: 11.5px;
        font-weight: 700;
        color: #475569;
        text-transform: uppercase;
        letter-spacing: 0.03em;
    }

    .pf-status-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;

        &.is-emerald {
            background: #059669;
            color: #ffffff;
        }
        &.is-amber {
            background: #d97706;
            color: #ffffff;
        }
        &.is-rose {
            background: #dc2626;
            color: #ffffff;
        }
    }

    .pf-extra-note {
        font-size: 11.5px;
        color: #64748b;
    }

    .preflight-meta-chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
    }

    .meta-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #334155;
        font-size: 11px;
        font-weight: 600;

        &.is-indigo {
            background: #eef2ff;
            border-color: #c7d2fe;
            color: #4338ca;
        }

        .meta-dot {
            width: 7px;
            height: 7px;
            border-radius: 999px;
        }
    }

    .pf-progress-track {
        width: 100%;
        height: 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.09);
        overflow: hidden;
    }

    .pf-progress-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.25s ease;

        &.is-emerald {
            background: #059669;
        }
        &.is-amber {
            background: #d97706;
        }
        &.is-rose {
            background: #dc2626;
        }
    }

    .pf-missing-box {
        background: #ffffff;
        border: 1px solid #fde68a;
        border-radius: 8px;
        padding: 9px 11px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .pf-missing-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
    }

    .pf-missing-title {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: #92400e;

        i {
            color: #d97706;
        }
    }

    .pf-toggle-missing {
        padding: 0;
        font-size: 11.5px;
        font-weight: 600;
        color: #4f46e5;
    }

    .pf-missing-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        max-height: 120px;
        overflow-y: auto;
        padding: 6px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
    }

    .missing-feat-chip {
        font-size: 11px;
        padding: 1px 6px;
        border-radius: 4px;
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fde68a;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .pf-impute-row {
        padding-top: 2px;
    }

    .pf-notice-row {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        font-size: 11.5px;
        color: #475569;
        line-height: 1.4;
    }

    .pf-controls-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 10px 14px;
        padding-top: 8px;
        border-top: 1px solid rgba(15, 23, 42, 0.08);
    }

    .gt-picker-wrap {
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex: 1 1 260px;
        max-width: 380px;
        min-width: 0;
    }

    .gt-label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11.5px;
        font-weight: 700;
        color: #334155;
    }

    .gt-auto-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 0 6px;
        border-radius: 999px;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #047857;
    }

    .gt-select {
        width: 100%;
    }

    .run-cta-wrap {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .btn-run-inference {
        background: #4f46e5;
        border-color: #4f46e5;
        font-weight: 600;
        padding-left: 16px;
        padding-right: 16px;

        &:hover,
        &:focus {
            background: #4338ca;
            border-color: #4338ca;
        }
        &.is-disabled {
            background: #a5b4fc;
            border-color: #a5b4fc;
        }
    }

    /* Step B Results */
    .gt-eval-badge {
        padding: 2px 9px;
        border-radius: 999px;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #065f46;
        font-size: 11px;
    }

    .gt-blind-badge {
        padding: 2px 9px;
        border-radius: 999px;
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        color: #475569;
        font-size: 11px;
        font-weight: 600;
    }

    .saved-ws-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11.5px;
        font-weight: 600;
        color: #047857;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        padding: 2px 9px;
        border-radius: 999px;
    }

    .result-warnings-box {
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: 8px;
        padding: 8px 11px;
        display: flex;
        flex-direction: column;
        gap: 4px;

        .rw-item {
            display: flex;
            align-items: flex-start;
            gap: 6px;
            font-size: 11.5px;
            color: #92400e;
        }
    }

    .results-kpi-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;

        &.has-eval {
            grid-template-columns: repeat(5, minmax(0, 1fr));
        }
    }

    .res-kpi-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 11px 13px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;

        &.is-highlight-indigo {
            background: #eef2ff;
            border-color: #c7d2fe;
        }
        &.is-highlight-emerald {
            background: #ecfdf5;
            border-color: #a7f3d0;
        }

        .rk-label {
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.03em;
            color: #64748b;
        }

        .rk-value {
            font-size: 20px;
            font-weight: 700;
            color: #0f172a;
            line-height: 1.2;

            small {
                font-size: 13px;
                font-weight: 600;
                color: #64748b;
            }
            &.is-indigo {
                color: #4338ca;
            }
            &.is-emerald {
                color: #059669;
            }
            &.is-amber {
                color: #d97706;
            }
        }

        .rk-sub {
            font-size: 11px;
            color: #64748b;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .results-subtabs {
        .el-tabs__header {
            margin-bottom: 12px;
        }
        .el-tabs__item {
            font-weight: 600;
            color: #475569;
            &.is-active {
                color: #4f46e5;
            }
        }
        .el-tabs__active-bar {
            background-color: #4f46e5;
        }
    }

    .tab-count-badge {
        display: inline-flex;
        align-items: center;
        padding: 0 6px;
        margin-left: 4px;
        border-radius: 999px;
        font-size: 10.5px;
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #e2e8f0;
    }

    .summary-table-wrap,
    .samples-table-wrap {
        width: 100%;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        background: #ffffff;
    }

    .predict-el-table {
        width: 100%;

        th {
            background: #f8fafc !important;
            color: #475569;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.025em;
        }

        .is-ensemble-row td {
            background: #eef2ff !important;
            font-weight: 600;
        }
    }

    .model-cell {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
    }

    .ensemble-tag {
        padding: 1px 6px;
        border-radius: 999px;
        background: #4f46e5;
        color: #ffffff;
        font-size: 9.5px;
        font-weight: 700;
        text-transform: uppercase;
        flex: 0 0 auto;
    }

    .model-cell-name {
        font-weight: 600;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .model-cell-id {
        font-size: 10.5px;
        color: #94a3b8;
        flex: 0 0 auto;
    }

    .status-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;

        &.is-ok {
            background: #ecfdf5;
            color: #047857;
            border: 1px solid #a7f3d0;
        }
        &.is-error {
            background: #fef2f2;
            color: #b91c1c;
            border: 1px solid #fecaca;
            cursor: help;
        }
    }

    .conf-cell {
        display: flex;
        align-items: center;
        gap: 6px;

        .conf-track {
            flex: 1 1 50px;
            height: 6px;
            border-radius: 999px;
            background: #e2e8f0;
            overflow: hidden;
        }
        .conf-fill {
            height: 100%;
            background: #4f46e5;
            border-radius: 999px;
        }
        .conf-pct {
            width: 42px;
            text-align: right;
            font-size: 11px;
            color: #334155;
        }
    }

    .class-split-cell {
        display: flex;
        flex-direction: column;
        gap: 3px;

        .cs-bar {
            display: flex;
            width: 100%;
            max-width: 180px;
            height: 6px;
            border-radius: 999px;
            overflow: hidden;
            background: #e2e8f0;
            gap: 1px;
        }
        .cs-seg {
            height: 100%;
        }
        .cs-text {
            font-size: 11px;
            color: #475569;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
    }

    .metric-strong {
        color: #0f172a;
        font-weight: 700;
    }

    .muted-dash,
    .muted-sd {
        color: #94a3b8;
    }

    .err-snippet {
        color: #dc2626;
        font-size: 11px;
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 220px;
    }

    /* Visuals Grid (Confusion Matrix + Histogram) */
    .visuals-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        margin-top: 14px;

        &.is-single {
            grid-template-columns: minmax(0, 1fr);
        }
    }

    .visual-panel {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
    }

    .vp-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .vp-title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
    }

    .vp-sub {
        font-size: 11px;
        color: #64748b;
    }

    .cm-model-select {
        width: 195px;
    }

    .cm-scroll-wrap {
        width: 100%;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    .cm-table {
        width: 100%;
        border-collapse: separate;
        border-spacing: 3px;
        font-size: 11.5px;

        th {
            padding: 6px 8px;
            font-weight: 700;
            color: #475569;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 5px;
            max-width: 110px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .cm-corner {
            font-size: 10px;
            text-transform: uppercase;
            color: #64748b;
            text-align: left;
            background: #f1f5f9;
        }

        .cm-row-head {
            text-align: left;
        }

        .cm-total-head,
        .cm-row-total {
            background: #f1f5f9;
            color: #334155;
            font-weight: 700;
            text-align: center;
            border-radius: 5px;
            padding: 6px 8px;
            border: 1px solid #e2e8f0;
        }

        .cm-cell {
            text-align: center;
            padding: 8px 6px;
            border-radius: 6px;
            min-width: 64px;
            border: 1px solid rgba(15, 23, 42, 0.06);

            &.is-diag {
                font-weight: 700;
                box-shadow: inset 0 0 0 1px rgba(5, 150, 105, 0.35);
            }

            .cm-count {
                font-size: 14px;
                font-weight: 700;
                line-height: 1.2;
            }

            .cm-pct {
                font-size: 10px;
                opacity: 0.85;
            }
        }
    }

    .hist-stage {
        width: 100%;
        height: 250px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        overflow: hidden;
    }

    .hist-canvas {
        width: 100%;
        height: 100%;
    }

    /* Sample Predictions Tab */
    .preview-cap-banner {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 7px 11px;
        border-radius: 8px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1e40af;
        font-size: 12px;
        margin-bottom: 10px;
    }

    .samples-filter-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 10px;

        .sample-search-input {
            width: 230px;
            max-width: 100%;
        }

        .sample-class-select {
            width: 175px;
        }

        .samples-shown-note {
            margin-left: auto;
            font-size: 11.5px;
            font-weight: 600;
            color: #64748b;
        }
    }

    .match-filter-pills {
        display: inline-flex;
        align-items: center;
        gap: 3px;

        .mf-btn {
            border: 1px solid #cbd5e1;
            background: #ffffff;
            color: #475569;
            font-size: 11px;
            font-weight: 600;
            padding: 3px 9px;
            border-radius: 999px;
            cursor: pointer;

            &.is-active {
                background: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
            }
        }
    }

    .row-num-cell {
        color: #94a3b8;
        font-size: 11.5px;
    }

    .sample-label-cell {
        font-weight: 600;
        color: #0f172a;
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .gt-cell {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .match-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;

        &.is-correct {
            background: #dcfce7;
            color: #15803d;
        }
        &.is-wrong {
            background: #fee2e2;
            color: #b91c1c;
        }
    }

    .ens-pred-cell,
    .model-pred-cell {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: nowrap;
    }

    .pred-class-pill,
    .pred-class-chip {
        display: inline-flex;
        align-items: center;
        padding: 1px 7px;
        border-radius: 999px;
        border: 1px solid transparent;
        font-size: 11px;
        font-weight: 700;
        max-width: 96px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .mini-conf-wrap {
        display: inline-flex;
        align-items: center;
        gap: 4px;

        .mini-conf-track {
            width: 34px;
            height: 5px;
            border-radius: 999px;
            background: #e2e8f0;
            overflow: hidden;
        }
        .mini-conf-fill {
            height: 100%;
            background: #4f46e5;
        }
        .mini-conf-txt {
            font-size: 10.5px;
            color: #475569;
        }
    }

    .agree-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 0 5px;
        border-radius: 999px;

        &.is-full {
            background: #ecfdf5;
            color: #047857;
            border: 1px solid #a7f3d0;
        }
        &.is-high {
            background: #eff6ff;
            color: #1d4ed8;
            border: 1px solid #bfdbfe;
        }
        &.is-split {
            background: #fffbeb;
            color: #b45309;
            border: 1px solid #fde68a;
        }
    }

    .model-prob-txt {
        font-size: 10.5px;
        color: #64748b;
    }

    .samples-pagination {
        display: flex;
        justify-content: flex-end;
        margin-top: 10px;
        overflow-x: auto;
    }

    /* Footer */
    .predict-dialog-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .footer-export-actions {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px;

            .el-button {
                margin-left: 0 !important;
            }
        }
    }
}

/* File dropdown option row (in el-select popper appended to body) */
.file-option-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;

    .file-opt-name {
        font-weight: 600;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;

        i {
            color: #64748b;
            margin-right: 4px;
        }
    }

    .file-opt-meta {
        font-size: 11px;
        color: #94a3b8;
        flex: 0 0 auto;
    }
}

.gt-opt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;

    .gt-opt-tag {
        font-size: 10px;
        font-weight: 700;
        color: #047857;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        border-radius: 999px;
        padding: 0 6px;
    }
}

@media (max-width: 1023px) {
    .pandora-predict-dialog {
        .results-kpi-grid.has-eval {
            grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .visuals-grid {
            grid-template-columns: minmax(0, 1fr);
        }
    }
}

@media (max-width: 767px) {
    .pandora-predict-dialog {
        .el-dialog__header {
            padding: 12px 36px 10px 12px;
        }
        .el-dialog__body {
            padding: 10px 12px;
        }
        .el-dialog__footer {
            padding: 10px 12px;
        }
        .predict-card {
            padding: 11px 12px;
        }
        .results-kpi-grid,
        .results-kpi-grid.has-eval {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
        }
        .gt-picker-wrap {
            max-width: 100%;
            flex: 1 1 100%;
        }
        .run-cta-wrap {
            width: 100%;
            .el-button {
                flex: 1 1 auto;
            }
        }
        .samples-filter-bar {
            .sample-search-input,
            .sample-class-select {
                width: 100%;
            }
            .samples-shown-note {
                margin-left: 0;
            }
        }
        .predict-dialog-footer {
            .footer-export-actions {
                width: 100%;
                .el-button {
                    flex: 1 1 auto;
                }
            }
        }
        .samples-pagination {
            justify-content: center;
        }
    }
}
</style>
