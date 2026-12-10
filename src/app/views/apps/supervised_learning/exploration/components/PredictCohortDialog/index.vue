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
                    <h3 class="predict-dialog-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.title") }}</h3>
                    <p class="predict-dialog-subtitle">
                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.subtitle") }}
                    </p>
                </div>
            </div>
            <div v-if="normalizedSelectedModels.length > 0" class="predict-model-pills">
                <span class="model-count-badge tabular-num">
                    {{ $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.model_count", normalizedSelectedModels.length, { count: normalizedSelectedModels.length }) }}
                </span>
                <span
                    v-for="m in visibleHeaderModels"
                    :key="'hm_' + m.modelID"
                    class="model-name-pill"
                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.model_pill_title', { label: m.label, id: m.modelID })"
                >
                    {{ m.label }}
                </span>
                <el-tooltip
                    v-if="overflowHeaderModels.length > 0"
                    :content="overflowHeaderModels.map(function (x) { return x.label; }).join(', ')"
                    placement="bottom"
                >
                    <span class="model-more-pill tabular-num">
                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.model_more", { count: overflowHeaderModels.length }) }}
                    </span>
                </el-tooltip>
                <help-tooltip
                    v-if="normalizedSelectedModels.length > 10"
                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.model_cap_tooltip')"
                    tone="warning"
                >
                    <span class="model-cap-pill">
                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.header.model_cap_badge") }}
                    </span>
                </help-tooltip>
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
                        <span class="step-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.title") }}</span>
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
                            {{ $t("globals.common.refresh") }}
                        </el-button>
                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.open_workspace_tooltip')">
                            <el-button
                                size="mini"
                                type="text"
                                icon="el-icon-folder-opened"
                                class="upload-ws-link"
                                @click="goToWorkspaceUpload"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.open_workspace") }}
                            </el-button>
                        </help-tooltip>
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
                        :placeholder="filesLoading
                            ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.select_loading')
                            : $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.select_placeholder')"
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

                <!-- Inline Drag-and-Drop / Browse CSV Upload Zone -->
                <div
                    class="inline-csv-dropzone"
                    :class="{
                        'is-dragover': inlineDragOver,
                        'is-uploading': inlineUploading,
                        'is-disabled': isDemoServerMode
                    }"
                    role="button"
                    tabindex="0"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.dropzone_aria')"
                    @dragenter.prevent="handleInlineDragEnter"
                    @dragover.prevent="handleInlineDragOver"
                    @dragleave.prevent="handleInlineDragLeave"
                    @drop.prevent="handleInlineDrop"
                    @click="triggerInlineCsvPicker"
                    @keydown.enter.prevent="triggerInlineCsvPicker"
                    @keydown.space.prevent="triggerInlineCsvPicker"
                >
                    <input
                        ref="inlineCsvInput"
                        type="file"
                        accept=".csv,text/csv"
                        class="inline-csv-file-input"
                        @change="handleInlineCsvInputChange"
                    />
                    <template v-if="inlineUploading">
                        <div class="inline-upload-progress-wrap">
                            <div class="inline-upload-progress-top">
                                <span class="inline-upload-name" :title="inlineUploadFilename">
                                    <i class="el-icon-loading" aria-hidden="true"></i>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.uploading_file", { filename: inlineUploadFilename }) }}
                                </span>
                                <div class="inline-upload-right">
                                    <span class="inline-upload-pct tabular-num">{{ inlineUploadPct }}%</span>
                                    <el-button
                                        size="mini"
                                        type="danger"
                                        plain
                                        round
                                        class="inline-upload-cancel-btn"
                                        @click.stop="cancelInlineUpload"
                                    >
                                        {{ $t("globals.buttons.cancel") }}
                                    </el-button>
                                </div>
                            </div>
                            <div class="inline-upload-track" role="progressbar" :aria-valuenow="inlineUploadPct" aria-valuemin="0" aria-valuemax="100">
                                <div class="inline-upload-fill" :style="{ width: inlineUploadPct + '%' }"></div>
                            </div>
                        </div>
                    </template>
                    <template v-else>
                        <div class="inline-dz-content">
                            <span class="inline-dz-icon" aria-hidden="true">
                                <i class="el-icon-upload2"></i>
                            </span>
                            <span class="inline-dz-text">
                                <template v-if="inlineDragOver">
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.drop_release") }}
                                </template>
                                <template v-else>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.drop_prompt") }}
                                </template>
                            </span>
                        </div>
                        <span class="inline-dz-browse-pill" @click.stop="triggerInlineCsvPicker">
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.browse_csv") }}
                        </span>
                    </template>
                </div>

                <div v-if="inlineUploadError" class="inline-error-box" role="alert">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>{{ inlineUploadError }}</span>
                </div>

                <div v-if="filesError" class="inline-error-box" role="alert">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>{{ filesError }}</span>
                </div>

                <!-- Pre-flight Loading -->
                <div v-if="preflightLoading" class="preflight-loading-card" role="status" aria-live="polite">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.preflight_loading") }}</span>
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
                            <span class="pf-section-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.feature_overlap") }}</span>
                            <span class="pf-status-badge tabular-num" :class="'is-' + preflightStatus">
                                {{ formatCount(preflightData.matchedFeaturesCount) }} / {{ formatCount(preflightData.requiredFeaturesCount) }}
                                &middot; {{ formatPctOne(preflightData.matchPct) }}
                            </span>
                            <span v-if="preflightData.extraTargetColsCount > 0" class="pf-extra-note tabular-num">
                                {{ $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.extra_cols_note", preflightData.extraTargetColsCount, { count: formatCount(preflightData.extraTargetColsCount) }) }}
                            </span>
                        </div>
                        <div class="preflight-meta-chips">
                            <span class="meta-chip tabular-num">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.matrix_shape", { rows: formatCount(preflightData.targetRowCount), cols: formatCount(preflightData.targetColCount) }) }}
                            </span>
                            <span class="meta-chip is-indigo">
                                {{ isSurvival ? $t("globals.common.survival") : (isRegression ? $t("globals.common.regression") : $t("globals.common.classification")) }}
                            </span>
                            <span
                                v-for="(cls, cIdx) in preflightClasses"
                                :key="'pfc_' + cIdx"
                                class="meta-chip is-class"
                            >
                                <span class="meta-dot" :style="{ backgroundColor: getPaletteColor(cIdx) }"></span>
                                {{ cls }}
                            </span>
                            <span
                                v-for="(tm, tIdx) in preflightAssayTransforms"
                                :key="'tm_' + tIdx"
                                class="meta-chip"
                                style="background: #fffbeb; color: #92400e; border-color: #fde68a;"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.transform_chip", { method: tm }) }}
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
                                    {{ $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.missing_features_summary", preflightMissingFeatures.length, { count: preflightMissingFeatures.length }) }}
                                </span>
                            </div>
                            <el-button
                                type="text"
                                size="mini"
                                class="pf-toggle-missing"
                                @click="showMissingFeatures = !showMissingFeatures"
                            >
                                {{ showMissingFeatures
                                    ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.hide_missing_list")
                                    : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.inspect_missing", { count: preflightMissingFeatures.length })
                                }}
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
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.missing_more", { count: preflightMissingFeatures.length - 60 }) }}
                                </el-button>
                            </span>
                        </div>

                        <div class="pf-impute-row pcd-inline-help">
                            <el-checkbox v-model="imputeMissingColumns">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.impute_missing_label") }}
                            </el-checkbox>
                            <help-tooltip
                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.impute_missing_label')"
                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.impute_missing')"
                                tone="warning"
                            ></help-tooltip>
                        </div>
                    </div>

                    <!-- Other warnings (e.g. NA inside matched columns) -->
                    <div v-if="preflightData.hasMissingValuesInMatched" class="pf-notice-row">
                        <i class="el-icon-info" aria-hidden="true"></i>
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.matched_na_notice") }}</span>
                    </div>

                    <!-- Ground-Truth Evaluation Column Picker + Survival Time + Run CTA -->
                    <div class="pf-controls-footer">
                        <div class="gt-picker-wrap">
                            <label class="gt-label pcd-inline-help">
                                <span>
                                    {{ isSurvival
                                        ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_event_label")
                                        : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_eval_label")
                                    }}
                                </span>
                                <help-tooltip
                                    :title="isSurvival
                                        ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_event_label')
                                        : $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_eval_label')"
                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ground_truth_column')"
                                ></help-tooltip>
                                <span v-if="isGroundTruthAutoDetected" class="gt-auto-pill">
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.auto_detected") }}
                                </span>
                            </label>
                            <el-select
                                v-model="selectedGroundTruthColumn"
                                filterable
                                size="small"
                                class="gt-select"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_none_option')"
                            >
                                <el-option
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_none_option')"
                                    value="__none__"
                                ></el-option>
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
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_match_tag") }}
                                        </span>
                                    </span>
                                </el-option>
                            </el-select>
                        </div>

                        <div v-if="isSurvival" class="gt-picker-wrap">
                            <label class="gt-label pcd-inline-help">
                                <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.survival_time_label") }}</span>
                                <help-tooltip
                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.survival_time_label')"
                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.survival_time_column')"
                                ></help-tooltip>
                                <span v-if="isSurvivalTimeAutoDetected" class="gt-auto-pill">
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.auto_detected") }}
                                </span>
                            </label>
                            <el-select
                                v-model="selectedSurvivalTimeColumn"
                                filterable
                                size="small"
                                class="gt-select"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.survival_time_none_option')"
                            >
                                <el-option
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.survival_time_none_option')"
                                    value="__none__"
                                ></el-option>
                                <el-option
                                    v-for="colName in preflightTargetColumns"
                                    :key="'st_' + colName"
                                    :label="colName"
                                    :value="colName"
                                >
                                    <span class="gt-opt-row">
                                        <span>{{ colName }}</span>
                                        <span
                                            v-if="preflightData.detectedSurvivalTimeColumn && colName === preflightData.detectedSurvivalTimeColumn"
                                            class="gt-opt-tag"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.gt_match_tag") }}
                                        </span>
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
                                {{ $t("globals.buttons.cancel") }}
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
                                {{ inferenceLoading
                                    ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.running_inference")
                                    : $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_a.run_inference_cta", activeModelCount, { count: activeModelCount })
                                }}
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
                        <span class="step-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.title") }}</span>
                        <span v-if="activeGroundTruthLabel" class="gt-eval-badge">
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.validated_vs", { column: activeGroundTruthLabel }) }}
                        </span>
                        <span v-else class="gt-blind-badge">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.blind_prediction") }}</span>
                    </div>
                    <div class="step-head-actions">
                        <span v-if="savedWorkspaceFileName" class="saved-ws-pill">
                            <i class="el-icon-circle-check" aria-hidden="true"></i>
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.saved_pill", { filename: savedWorkspaceFileName }) }}
                        </span>
                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-data-line"
                            class="btn-explain-drivers"
                            @click="handleExplainTopDrivers"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.explain_top_drivers") }}
                        </el-button>
                    </div>
                </div>

                <!-- Warnings from inference (if any) -->
                <div v-if="resultWarnings.length > 0" class="result-warnings-box">
                    <div v-for="(w, wIdx) in resultWarnings" :key="'rw_' + wIdx" class="rw-item">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        <span>{{ w }}</span>
                    </div>
                </div>

                <el-alert
                    v-if="failedModelErrors.length > 0"
                    type="warning"
                    show-icon
                    :closable="false"
                    style="margin-bottom: 12px;"
                    :title="$tc('views.apps.supervised_learning.exploration.components.PredictCohortDialog.step_b.failed_models_alert', failedModelErrors.length, { count: failedModelErrors.length })"
                >
                    <div class="failed-errors-list">
                        <div v-for="(errItem, eIdx) in failedModelErrors" :key="'ferr_' + eIdx">
                            <strong>{{ errItem.displayName }}:</strong> {{ errItem.error }}
                        </div>
                    </div>
                </el-alert>

                <!-- KPI Summary Row -->
                <div class="results-kpi-grid" :class="{ 'has-eval': hasGroundTruthMetrics }">
                    <div class="res-kpi-card">
                        <span class="rk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.rows_predicted") }}</span>
                        <span class="rk-value tabular-num">{{ formatCount(inferenceResult.totalPredictedRows) }}</span>
                        <span class="rk-sub tabular-num">{{ evaluatedRowsNote }}</span>
                    </div>

                    <div class="res-kpi-card">
                        <span class="rk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.active_models") }}</span>
                        <span class="rk-value tabular-num" :class="failedModelsCount > 0 ? 'is-amber' : 'is-emerald'">
                            {{ okModels.length }} <small>/ {{ requestedModelsCount }}</small>
                        </span>
                        <span class="rk-sub">
                            <template v-if="failedModelsCount > 0">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.failed_see_alert", { count: failedModelsCount }) }}
                            </template>
                            <template v-else-if="hasEnsemble">{{ ensembleMethodLabel }}</template>
                            <template v-else>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.single_model_inference") }}</template>
                        </span>
                    </div>

                    <div class="res-kpi-card">
                        <span class="rk-label pcd-inline-help">
                            <span>
                                {{ hasEnsemble && isClassification
                                    ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.ensemble_agreement")
                                    : (isSurvival
                                        ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mean_risk_score")
                                        : (isRegression
                                            ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.predicted_mean")
                                            : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mean_confidence")))
                                }}
                            </span>
                            <help-tooltip
                                v-if="hasEnsemble && isClassification"
                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.ensemble_agreement')"
                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ensemble_agreement')"
                            ></help-tooltip>
                        </span>
                        <span class="rk-value tabular-num">
                            <template v-if="hasEnsemble && isClassification && ensembleSummary.meanAgreementPct !== null">
                                {{ formatPctOne(ensembleSummary.meanAgreementPct) }}
                            </template>
                            <template v-else-if="(isRegression || isSurvival) && headlineRegressionSummary">
                                {{ formatMetricDecimal((hasEnsemble ? ensembleSummary : okModels[0]).meanPrediction) }}
                            </template>
                            <template v-else-if="headlineMeanConfidence !== null">
                                {{ formatPctOne(headlineMeanConfidence * 100) }}
                            </template>
                            <template v-else>&mdash;</template>
                        </span>
                        <span class="rk-sub tabular-num">
                            <template v-if="hasEnsemble && isClassification && ensembleSummary.meanConfidence !== null">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mean_confidence_inline", { pct: formatPctOne(ensembleSummary.meanConfidence * 100) }) }}
                            </template>
                            <template v-else-if="(isRegression || isSurvival) && headlineRegressionSummary">
                                {{ headlineRegressionSummary }}
                            </template>
                            <template v-else>
                                {{ isSurvival
                                    ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.survival_lp_sub")
                                    : (isRegression
                                        ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.continuous_target_sub")
                                        : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.avg_top_prob_sub"))
                                }}
                            </template>
                        </span>
                    </div>

                    <!-- Highlighted Evaluation KPIs when Ground Truth Evaluated -->
                    <template v-if="hasGroundTruthMetrics && isClassification">
                        <div class="res-kpi-card is-highlight-indigo">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_auroc", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-indigo">
                                {{ formatMetricDecimal(headlineEvalMetrics.auroc) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                <template v-if="headlineEvalMetrics.delongCI">
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.ci_95_inline", { range: formatCiRange(headlineEvalMetrics.delongCI) }) }}
                                </template>
                                <template v-else>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.kappa_f1_inline", { kappa: formatMetricDecimal(headlineEvalMetrics.kappa), f1: formatMetricDecimal(headlineEvalMetrics.f1) }) }}
                                </template>
                            </span>
                        </div>
                        <div class="res-kpi-card is-highlight-emerald">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_accuracy", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-emerald">
                                {{ formatMetricPct(headlineEvalMetrics.accuracy) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                <template v-if="headlineEvalMetrics.chancePValue != null">
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.bal_acc_with_p", { pct: formatMetricPct(headlineEvalMetrics.balancedAccuracy), p: formatShortPValue(headlineEvalMetrics.chancePValue) }) }}
                                </template>
                                <template v-else>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.bal_acc_inline", { pct: formatMetricPct(headlineEvalMetrics.balancedAccuracy) }) }}
                                </template>
                            </span>
                        </div>
                    </template>

                    <template v-else-if="hasGroundTruthMetrics && isRegression">
                        <div class="res-kpi-card is-highlight-indigo">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_r2", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-indigo">
                                {{ formatMetricDecimal(headlineEvalMetrics.rsquared) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.r_rho_inline", { r: formatMetricDecimal(headlineEvalMetrics.pearsonR), rho: formatMetricDecimal(headlineEvalMetrics.spearmanRho) }) }}
                            </span>
                        </div>
                        <div class="res-kpi-card is-highlight-emerald">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_rmse", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-emerald">
                                {{ formatMetricDecimal(headlineEvalMetrics.rmse) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mae_inline", { mae: formatMetricDecimal(headlineEvalMetrics.mae) }) }}
                            </span>
                        </div>
                    </template>

                    <template v-else-if="hasGroundTruthMetrics && isSurvival">
                        <div class="res-kpi-card is-highlight-indigo">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_cindex", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-indigo">
                                {{ formatMetricDecimal(headlineEvalMetrics.cIndex) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.log_rank_p_inline", { p: formatShortPValue(headlineEvalMetrics.logRankPValue) }) }}
                            </span>
                        </div>
                        <div class="res-kpi-card is-highlight-emerald">
                            <span class="rk-label">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.source_hr", { source: headlineEvalSource }) }}
                            </span>
                            <span class="rk-value tabular-num is-emerald">
                                {{ formatMetricDecimal(headlineEvalMetrics.hazardRatio) }}
                            </span>
                            <span class="rk-sub tabular-num">
                                {{ formatHrCiSub(headlineEvalMetrics) }}
                            </span>
                        </div>
                    </template>
                </div>

                <!-- Sub-tabs: Summary & Validation | Sample Predictions -->
                <el-tabs v-model="resultsActiveTab" class="results-subtabs" @tab-click="handleResultsTabClick">
                    <!-- TAB 1: Summary & Validation -->
                    <el-tab-pane
                        name="summary"
                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.summary')"
                    >
                        <div
                            v-if="batchAdjustmentReport"
                            class="batch-adjust-banner"
                            :class="batchAdjustmentUnseenList.length > 0 || batchAdjustmentReport.missingBatchRows > 0 ? 'is-warn' : 'is-info'"
                        >
                            <div class="bab-head">
                                <i
                                    :class="batchAdjustmentUnseenList.length > 0 || batchAdjustmentReport.missingBatchRows > 0 ? 'el-icon-warning-outline' : 'el-icon-info'"
                                    aria-hidden="true"
                                ></i>
                                <strong>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.heading", {
                                        method: formatBatchMethod(batchAdjustmentReport.method),
                                        column: batchAdjustmentReport.batchColumn || $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.default_column")
                                    }) }}
                                </strong>
                                <help-tooltip
                                    :title="formatBatchPolicy(batchAdjustmentReport.policy)"
                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.unseen_passthrough')"
                                    :tone="batchAdjustmentUnseenList.length > 0 || batchAdjustmentReport.missingBatchRows > 0 ? 'warning' : 'info'"
                                ></help-tooltip>
                            </div>
                            <div class="bab-meta">
                                <span>
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.matched_batches", { count: batchAdjustmentMatchedCount }) }}
                                </span>
                                <span v-if="batchAdjustmentUnseenList.length > 0" class="pcd-inline-help">
                                    <span>
                                        &middot; {{ $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.unseen_batches", batchAdjustmentUnseenList.length, {
                                            policy: formatBatchPolicy(batchAdjustmentReport.policy),
                                            batches: batchAdjustmentUnseenList.join(", ")
                                        }) }}
                                        <template v-if="batchAdjustmentReport.unseenRowCount > 0">
                                            {{ " " + $tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.unseen_rows", batchAdjustmentReport.unseenRowCount, { count: batchAdjustmentReport.unseenRowCount }) }}
                                        </template>
                                    </span>
                                </span>
                                <span v-if="batchAdjustmentReport.missingBatchRows > 0">
                                    &middot; {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.missing_batch_rows", { count: batchAdjustmentReport.missingBatchRows }) }}
                                </span>
                            </div>
                            <div v-if="batchAdjustmentWarnings.length > 0" class="bab-warns">
                                {{ batchAdjustmentWarnings.join(" · ") }}
                            </div>
                        </div>

                        <div class="summary-table-wrap">
                            <el-table
                                :data="comparisonRows"
                                size="mini"
                                class="predict-el-table"
                                :row-class-name="getComparisonRowClass"
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.empty')"
                            >
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_model')"
                                    min-width="205"
                                    fixed="left"
                                >
                                    <template slot-scope="scope">
                                        <div class="model-cell">
                                            <help-tooltip
                                                v-if="scope.row.isEnsemble"
                                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.tag')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ensemble_tag')"
                                            >
                                                <span class="ensemble-tag">
                                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.tag") }}
                                                </span>
                                            </help-tooltip>
                                            <span class="model-cell-name" :title="scope.row.displayName">{{ scope.row.displayName }}</span>
                                            <span v-if="!scope.row.isEnsemble" class="model-cell-id tabular-num">#{{ scope.row.modelID }}</span>
                                            <el-tag
                                                v-if="scope.row.assayTransformApplied"
                                                size="mini"
                                                type="warning"
                                                effect="plain"
                                                style="margin-left: 4px;"
                                            >
                                                {{ scope.row.assayTransformApplied }}
                                            </el-tag>
                                        </div>
                                    </template>
                                </el-table-column>

                                <el-table-column :label="$t('globals.common.status')" width="90">
                                    <template slot-scope="scope">
                                        <el-tooltip
                                            v-if="scope.row.status !== 'ok'"
                                            :content="scope.row.error || $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.inference_error_fallback')"
                                            placement="top"
                                        >
                                            <span class="status-pill is-error">{{ $t("globals.common.error") }}</span>
                                        </el-tooltip>
                                        <span v-else class="status-pill is-ok">{{ $t("globals.buttons.ok") }}</span>
                                    </template>
                                </el-table-column>

                                <el-table-column
                                    v-if="isClassification"
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_mean_conf')"
                                    width="128"
                                >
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

                                <el-table-column
                                    :label="isSurvival
                                        ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_risk_score')
                                        : (isRegression
                                            ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_mean_sd')
                                            : $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_class_split'))"
                                    min-width="200"
                                >
                                    <template slot-scope="scope">
                                        <template v-if="scope.row.status !== 'ok'">
                                            <span class="err-snippet" :title="scope.row.error">
                                                {{ scope.row.error || $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.failed_fallback") }}
                                            </span>
                                        </template>
                                        <template v-else-if="isRegression || isSurvival">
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
                                                        :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.class_split_title', { label: se.label, count: se.count, pct: se.pct.toFixed(1) })"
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
                                <template v-if="hasGroundTruthMetrics && isClassification">
                                    <el-table-column label="AUROC" width="84" align="right">
                                        <template slot-scope="scope">
                                            <strong class="tabular-num metric-strong">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.auroc) }}</strong>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_delong_ci')"
                                        width="148"
                                        align="center"
                                    >
                                        <template slot="header">
                                            <span class="pcd-th-help">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_delong_ci") }}</span>
                                                <help-tooltip
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_delong_ci')"
                                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.delong_ci')"
                                                ></help-tooltip>
                                            </span>
                                        </template>
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatCiRange(scope.row.delongCI || (scope.row.metrics && scope.row.metrics.delongCI)) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_accuracy')"
                                        width="86"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.accuracy) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_bal_acc')"
                                        width="86"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.balancedAccuracy) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_chance_p')"
                                        width="116"
                                        align="center"
                                    >
                                        <template slot="header">
                                            <span class="pcd-th-help">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_chance_p") }}</span>
                                                <help-tooltip
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_chance_p')"
                                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.chance_p')"
                                                ></help-tooltip>
                                            </span>
                                        </template>
                                        <template slot-scope="scope">
                                            <el-tag
                                                v-if="getRowChanceP(scope.row) !== null"
                                                size="mini"
                                                :type="scope.row.metrics && scope.row.metrics.passesSmallSampleAlpha05 === false ? 'warning' : 'success'"
                                            >
                                                {{ formatShortPValue(getRowChanceP(scope.row)) }}
                                            </el-tag>
                                            <span v-else class="muted-dash">&mdash;</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_kappa')"
                                        width="98"
                                        align="right"
                                    >
                                        <template slot="header">
                                            <span class="pcd-th-help is-right">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_kappa") }}</span>
                                                <help-tooltip
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_kappa')"
                                                    :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.kappa')"
                                                ></help-tooltip>
                                            </span>
                                        </template>
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.kappa) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_sens')"
                                        width="78"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricPct(scope.row.metrics && scope.row.metrics.sensitivity) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_spec')"
                                        width="78"
                                        align="right"
                                    >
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
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_pearson_r')"
                                        width="92"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.pearsonR) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_spearman_rho')"
                                        width="102"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.spearmanRho) }}</span>
                                        </template>
                                    </el-table-column>
                                </template>

                                <!-- Ground truth survival metrics -->
                                <template v-else-if="hasGroundTruthMetrics && isSurvival">
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_cindex')"
                                        width="90"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <strong class="tabular-num metric-strong">{{ formatMetricDecimal(scope.row.metrics && scope.row.metrics.cIndex) }}</strong>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_log_rank_p')"
                                        width="100"
                                        align="right"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatShortPValue(scope.row.metrics && scope.row.metrics.logRankPValue) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_hr_ci')"
                                        width="145"
                                        align="center"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatHrCiTable(scope.row.metrics) }}</span>
                                        </template>
                                    </el-table-column>
                                    <el-table-column
                                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.col_risk_groups')"
                                        width="120"
                                        align="center"
                                    >
                                        <template slot-scope="scope">
                                            <span class="tabular-num">{{ formatRiskGroupsSummary(scope.row) }}</span>
                                        </template>
                                    </el-table-column>
                                </template>
                            </el-table>
                        </div>

                        <!-- Interactive 0-ms Binary Decision Cutoff Bar -->
                        <div v-if="isBinaryThresholdAvailable" class="threshold-cutoff-bar">
                            <div class="threshold-bar-top">
                                <div class="threshold-title-group">
                                    <span class="threshold-title pcd-inline-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.title") }}</span>
                                        <help-tooltip
                                            :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.title')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.decision_cutoff')"
                                        ></help-tooltip>
                                    </span>
                                    <span class="threshold-pos-note">
                                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.positive_label", { label: thresholdPositiveClassLabel }) }}
                                    </span>
                                    <span v-if="isCustomThreshold" class="cutoff-custom-badge">
                                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.custom_badge") }}
                                    </span>
                                    <button
                                        v-if="isCustomThreshold"
                                        type="button"
                                        class="cutoff-reset-link"
                                        @click="resetDecisionThreshold"
                                    >
                                        {{ $t("globals.common.reset") }}
                                    </button>
                                </div>
                                <div class="threshold-preset-chips">
                                    <button
                                        type="button"
                                        class="thr-chip"
                                        :class="{ 'is-active': !isCustomThreshold }"
                                        @click="applyDecisionThreshold(0.5)"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.default_preset") }}
                                    </button>
                                    <help-tooltip
                                        v-if="optimalYoudenCutoff !== null"
                                        :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.youden_title')"
                                        :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.youden_preset', { threshold: optimalYoudenCutoff.toFixed(2) })"
                                    >
                                        <button
                                            type="button"
                                            class="thr-chip"
                                            :class="{ 'is-active': Math.abs(decisionThreshold - optimalYoudenCutoff) < 0.005 }"
                                            @click="applyDecisionThreshold(optimalYoudenCutoff)"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.youden_preset", { threshold: optimalYoudenCutoff.toFixed(2) }) }}
                                        </button>
                                    </help-tooltip>
                                    <help-tooltip
                                        v-if="highSensCutoffInfo !== null"
                                        :content="highSensCutoffInfo.achieved >= 0.9
                                            ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.high_sens_achieved')
                                            : $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.high_sens_fallback', { pct: (highSensCutoffInfo.achieved * 100).toFixed(1) })"
                                    >
                                        <button
                                            type="button"
                                            class="thr-chip"
                                            :class="{ 'is-active': Math.abs(decisionThreshold - highSensCutoffInfo.threshold) < 0.005 }"
                                            @click="applyDecisionThreshold(highSensCutoffInfo.threshold)"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.high_sens_preset", { threshold: highSensCutoffInfo.threshold.toFixed(2) }) }}
                                        </button>
                                    </help-tooltip>
                                </div>
                            </div>

                            <div class="threshold-slider-row">
                                <span class="thr-bound tabular-num">0.05</span>
                                <el-slider
                                    v-model="decisionThreshold"
                                    :min="0.05"
                                    :max="0.95"
                                    :step="0.01"
                                    :format-tooltip="formatCutoffTooltip"
                                    :disabled="!liveThresholdStats"
                                    class="thr-el-slider"
                                    @input="handleDecisionThresholdInput"
                                    @change="handleDecisionThresholdCommit"
                                ></el-slider>
                                <span class="thr-bound tabular-num">0.95</span>
                            </div>

                            <div v-if="liveThresholdStats" class="threshold-kpi-strip">
                                <div class="thr-kpi is-cutoff">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_cutoff") }}</span>
                                    <span class="tk-val tabular-num">{{ decisionThreshold.toFixed(2) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_accuracy") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricPct(liveThresholdStats.accuracy) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_bal_acc") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricPct(liveThresholdStats.balancedAccuracy) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_sensitivity") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricPct(liveThresholdStats.sensitivity) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_specificity") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricPct(liveThresholdStats.specificity) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_ppv") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricPct(liveThresholdStats.ppv) }}</span>
                                </div>
                                <div class="thr-kpi">
                                    <span class="tk-label">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.kpi_f1") }}</span>
                                    <span class="tk-val tabular-num">{{ formatMetricDecimal(liveThresholdStats.f1) }}</span>
                                </div>
                            </div>
                            <div v-else class="threshold-unavail-note">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.unavailable_note") }}
                            </div>
                        </div>

                        <!-- Visual Analytics Row: Confusion Matrix + ECharts Distribution / Obs-vs-Pred / KM -->
                        <div
                            v-if="confusionMatrixOptions.length > 0 || hasVisualChartData"
                            class="visuals-grid"
                            :class="{ 'is-single': !(confusionMatrixOptions.length > 0 && hasVisualChartData) }"
                        >
                            <!-- Confusion Matrix Heatmap Grid -->
                            <div v-if="confusionMatrixOptions.length > 0" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.title") }}</h4>
                                        <span class="vp-sub">
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.subtitle") }}
                                            <template v-if="isBinaryThresholdAvailable && liveThresholdStats">
                                                &middot; <span class="tabular-num">t = {{ decisionThreshold.toFixed(2) }}</span>
                                            </template>
                                        </span>
                                    </div>
                                    <div class="vp-actions">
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
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_cm_svg')">
                                            <el-button
                                                size="mini"
                                                plain
                                                round
                                                icon="el-icon-download"
                                                class="vp-action-btn"
                                                :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_cm_svg')"
                                                @click="handleDownloadConfusionMatrixSvg"
                                            >
                                                SVG
                                            </el-button>
                                        </help-tooltip>
                                        <el-button
                                            size="mini"
                                            :type="isPanelPinned(cmFigureSignature) ? 'success' : 'default'"
                                            :plain="!isPanelPinned(cmFigureSignature)"
                                            round
                                            :icon="isPanelPinned(cmFigureSignature) ? 'el-icon-check' : 'el-icon-paperclip'"
                                            class="vp-action-btn"
                                            :class="{ 'is-pinned': isPanelPinned(cmFigureSignature) }"
                                            @click="handlePinConfusionMatrix"
                                        >
                                            {{ isPanelPinned(cmFigureSignature) ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.pin_action") }}
                                        </el-button>
                                    </div>
                                </div>

                                <div v-if="activeConfusionMatrix" class="cm-scroll-wrap">
                                    <table
                                        class="cm-table"
                                        :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.aria_label')"
                                    >
                                        <thead>
                                            <tr>
                                                <th class="cm-corner">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.corner") }}</th>
                                                <th
                                                    v-for="(lbl, cIdx) in activeConfusionMatrix.labels"
                                                    :key="'cmh_' + cIdx"
                                                    class="cm-col-head"
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.predicted_title', { label: lbl })"
                                                >
                                                    {{ lbl }}
                                                </th>
                                                <th class="cm-total-head">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.total") }}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="(rowLbl, rIdx) in activeConfusionMatrix.labels" :key="'cmr_' + rIdx">
                                                <th
                                                    class="cm-row-head"
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.actual_title', { label: rowLbl })"
                                                >{{ rowLbl }}</th>
                                                <td
                                                    v-for="(colLbl, cIdx) in activeConfusionMatrix.labels"
                                                    :key="'cmc_' + rIdx + '_' + cIdx"
                                                    class="cm-cell tabular-num"
                                                    :class="{ 'is-diag': rIdx === cIdx }"
                                                    :style="getCmCellStyle(rIdx, cIdx)"
                                                    :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.cell_title', { actual: rowLbl, predicted: colLbl, count: activeConfusionMatrix.matrix[rIdx][cIdx] })"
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

                            <!-- ECharts Panel: Confidence Distribution | Observed vs. Predicted | Kaplan-Meier -->
                            <div v-if="hasVisualChartData" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">{{ visualChartTitle }}</h4>
                                        <span class="vp-sub">{{ visualChartSubtitle }}</span>
                                    </div>
                                    <div class="vp-actions">
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_chart_svg')">
                                            <el-button
                                                size="mini"
                                                plain
                                                round
                                                icon="el-icon-download"
                                                class="vp-action-btn"
                                                :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_chart_svg')"
                                                @click="handleDownloadHistSvg"
                                            >
                                                SVG
                                            </el-button>
                                        </help-tooltip>
                                        <el-button
                                            size="mini"
                                            :type="isPanelPinned(histFigureSignature) ? 'success' : 'default'"
                                            :plain="!isPanelPinned(histFigureSignature)"
                                            round
                                            :icon="isPanelPinned(histFigureSignature) ? 'el-icon-check' : 'el-icon-paperclip'"
                                            class="vp-action-btn"
                                            :class="{ 'is-pinned': isPanelPinned(histFigureSignature) }"
                                            @click="handlePinHistFigure"
                                        >
                                            {{ isPanelPinned(histFigureSignature) ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.pin_action") }}
                                        </el-button>
                                    </div>
                                </div>
                                <div ref="histStage" class="hist-stage">
                                    <div ref="histCanvas" class="hist-canvas"></div>
                                </div>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 2: External ROC & Calibration -->
                    <el-tab-pane v-if="hasRocOrCalibration" name="roc_calib">
                        <span slot="label">
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.roc_calib") }}
                            <span v-if="primaryRocCurve && primaryRocCurve.auc !== null" class="tab-count-badge is-indigo tabular-num">
                                {{ primaryRocCurve.auc.toFixed(2) }}
                            </span>
                        </span>

                        <el-collapse v-model="rocHelpOpen" class="pandora-help-collapse">
                            <el-collapse-item name="guide">
                                <template slot="title">
                                    <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.roc_calib_title") }}</span>
                                </template>
                                <ul>
                                    <li>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.roc_calib_roc") }}</li>
                                    <li>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.roc_calib_calib") }}</li>
                                </ul>
                            </el-collapse-item>
                        </el-collapse>

                        <div
                            class="visuals-grid is-analytics-pair"
                            :class="{ 'is-single': !(normalizedRocCurves && normalizedCalibrationCurve) }"
                        >
                            <!-- Panel A: External Multi-Model & Ensemble ROC Curve -->
                            <div v-if="normalizedRocCurves" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_title") }}</h4>
                                        <span class="vp-sub">{{ rocPanelSubtitle }}</span>
                                    </div>
                                    <div class="vp-actions">
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_roc_svg')">
                                            <el-button
                                                size="mini"
                                                plain
                                                round
                                                icon="el-icon-download"
                                                class="vp-action-btn"
                                                :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_roc_svg')"
                                                @click="handleDownloadRocSvg"
                                            >
                                                SVG
                                            </el-button>
                                        </help-tooltip>
                                        <el-button
                                            size="mini"
                                            :type="isPanelPinned(rocFigureSignature) ? 'success' : 'default'"
                                            :plain="!isPanelPinned(rocFigureSignature)"
                                            round
                                            :icon="isPanelPinned(rocFigureSignature) ? 'el-icon-check' : 'el-icon-paperclip'"
                                            class="vp-action-btn"
                                            :class="{ 'is-pinned': isPanelPinned(rocFigureSignature) }"
                                            @click="handlePinRocFigure"
                                        >
                                            {{ isPanelPinned(rocFigureSignature) ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.pin_action") }}
                                        </el-button>
                                    </div>
                                </div>

                                <div v-if="isBinaryThresholdAvailable && liveThresholdStats" class="roc-cutoff-mini-bar">
                                    <span class="rcm-label tabular-num">
                                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.operating_cutoff", {
                                            threshold: decisionThreshold.toFixed(2),
                                            sens: formatMetricPct(liveThresholdStats.sensitivity),
                                            spec: formatMetricPct(liveThresholdStats.specificity)
                                        }) }}
                                    </span>
                                    <div class="rcm-controls">
                                        <el-slider
                                            v-model="decisionThreshold"
                                            :min="0.05"
                                            :max="0.95"
                                            :step="0.01"
                                            :show-tooltip="false"
                                            class="rcm-slider"
                                            @input="handleDecisionThresholdInput"
                                            @change="handleDecisionThresholdCommit"
                                        ></el-slider>
                                        <button
                                            v-if="optimalYoudenCutoff !== null"
                                            type="button"
                                            class="thr-chip is-compact"
                                            :class="{ 'is-active': Math.abs(decisionThreshold - optimalYoudenCutoff) < 0.005 }"
                                            @click="applyDecisionThreshold(optimalYoudenCutoff)"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.youden_short") }}
                                        </button>
                                    </div>
                                </div>

                                <div ref="rocStage" class="analytics-chart-stage roc-stage">
                                    <div ref="rocCanvas" class="hist-canvas"></div>
                                </div>
                            </div>

                            <!-- Panel B: Calibration Reliability Curve -->
                            <div v-if="normalizedCalibrationCurve" class="visual-panel">
                                <div class="vp-head">
                                    <div class="vp-title-wrap">
                                        <h4 class="vp-title">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_title") }}</h4>
                                        <span class="vp-sub">{{ calibPanelSubtitle }}</span>
                                    </div>
                                    <div class="vp-actions">
                                        <help-tooltip
                                            v-if="normalizedCalibrationCurve.brierScore !== null"
                                            :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.brier_title')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.brier_score')"
                                        >
                                            <span class="metric-mini-chip tabular-num">
                                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_brier_chip", { value: normalizedCalibrationCurve.brierScore.toFixed(3) }) }}
                                            </span>
                                        </help-tooltip>
                                        <help-tooltip
                                            v-if="normalizedCalibrationCurve.ece !== null"
                                            :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ece_title')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ece')"
                                        >
                                            <span class="metric-mini-chip tabular-num">
                                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_ece_chip", { value: normalizedCalibrationCurve.ece.toFixed(3) }) }}
                                            </span>
                                        </help-tooltip>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_calib_svg')">
                                            <el-button
                                                size="mini"
                                                plain
                                                round
                                                icon="el-icon-download"
                                                class="vp-action-btn"
                                                :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_calib_svg')"
                                                @click="handleDownloadCalibSvg"
                                            >
                                                SVG
                                            </el-button>
                                        </help-tooltip>
                                        <el-button
                                            size="mini"
                                            :type="isPanelPinned(calibFigureSignature) ? 'success' : 'default'"
                                            :plain="!isPanelPinned(calibFigureSignature)"
                                            round
                                            :icon="isPanelPinned(calibFigureSignature) ? 'el-icon-check' : 'el-icon-paperclip'"
                                            class="vp-action-btn"
                                            :class="{ 'is-pinned': isPanelPinned(calibFigureSignature) }"
                                            @click="handlePinCalibFigure"
                                        >
                                            {{ isPanelPinned(calibFigureSignature) ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.pin_action") }}
                                        </el-button>
                                    </div>
                                </div>

                                <div ref="calibStage" class="analytics-chart-stage calib-stage">
                                    <div ref="calibCanvas" class="hist-canvas"></div>
                                </div>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 3: Domain Shift (PCA) -->
                    <el-tab-pane v-if="hasDomainProjection" name="domain_shift">
                        <span slot="label" class="pcd-inline-help">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.domain_shift") }}</span>
                            <help-tooltip
                                v-if="normalizedDomainProjection && normalizedDomainProjection.oodPct !== null"
                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ood_title')"
                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ood_badge')"
                            >
                                <span
                                    class="tab-count-badge tabular-num"
                                    :class="'is-drift-' + normalizedDomainProjection.driftLevel"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.ood_badge", { pct: normalizedDomainProjection.oodPct.toFixed(1) }) }}
                                </span>
                            </help-tooltip>
                        </span>

                        <el-collapse v-model="domainHelpOpen" class="pandora-help-collapse">
                            <el-collapse-item name="guide">
                                <template slot="title">
                                    <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.domain_title") }}</span>
                                </template>
                                <ul>
                                    <li>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.domain_projection") }}</li>
                                    <li>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.help.domain_envelope") }}</li>
                                </ul>
                            </el-collapse-item>
                        </el-collapse>

                        <div
                            v-if="normalizedDomainProjection"
                            class="domain-drift-banner"
                            :class="'is-' + normalizedDomainProjection.driftLevel"
                            role="status"
                        >
                            <i
                                :class="normalizedDomainProjection.driftLevel === 'low' ? 'el-icon-circle-check' : (normalizedDomainProjection.driftLevel === 'moderate' ? 'el-icon-warning-outline' : 'el-icon-warning')"
                                aria-hidden="true"
                            ></i>
                            <div class="domain-drift-text">{{ domainDriftBannerText }}</div>
                            <span class="domain-drift-meta tabular-num">
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_counts_meta", {
                                    train: formatCount(normalizedDomainProjection.trainCount),
                                    external: formatCount(normalizedDomainProjection.externalCount)
                                }) }}
                            </span>
                        </div>

                        <div v-if="normalizedDomainProjection" class="visual-panel">
                            <div class="vp-head">
                                <div class="vp-title-wrap">
                                    <h4 class="vp-title pcd-inline-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_title") }}</span>
                                        <help-tooltip
                                            :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.domain_shift')"
                                            :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.domain_shift_pca')"
                                        ></help-tooltip>
                                    </h4>
                                    <span class="vp-sub">{{ domainPanelSubtitle }}</span>
                                </div>
                                <div class="vp-actions">
                                    <div
                                        class="domain-color-pills"
                                        role="group"
                                        :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_color_group_aria')"
                                    >
                                        <button
                                            v-for="mode in domainColorOptions"
                                            :key="mode.key"
                                            type="button"
                                            class="mf-btn"
                                            :class="{ 'is-active': activeDomainColorBy === mode.key }"
                                            @click="setDomainColorBy(mode.key)"
                                        >
                                            {{ mode.label }}
                                        </button>
                                    </div>
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_domain_svg')">
                                        <el-button
                                            size="mini"
                                            plain
                                            round
                                            icon="el-icon-download"
                                            class="vp-action-btn"
                                            :aria-label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.download_domain_svg')"
                                            @click="handleDownloadDomainSvg"
                                        >
                                            SVG
                                        </el-button>
                                    </help-tooltip>
                                    <el-button
                                        size="mini"
                                        :type="isPanelPinned(domainFigureSignature) ? 'success' : 'default'"
                                        :plain="!isPanelPinned(domainFigureSignature)"
                                        round
                                        :icon="isPanelPinned(domainFigureSignature) ? 'el-icon-check' : 'el-icon-paperclip'"
                                        class="vp-action-btn"
                                        :class="{ 'is-pinned': isPanelPinned(domainFigureSignature) }"
                                        @click="handlePinDomainFigure"
                                    >
                                        {{ isPanelPinned(domainFigureSignature) ? $t("globals.common.pinned") : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.pin_action") }}
                                    </el-button>
                                </div>
                            </div>

                            <div ref="domainStage" class="analytics-chart-stage domain-stage">
                                <div ref="domainCanvas" class="hist-canvas"></div>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 4: Sample Predictions -->
                    <el-tab-pane name="samples">
                        <span slot="label">
                            {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.samples") }}
                            <span class="tab-count-badge tabular-num">{{ formatCount(previewRows.length) }}</span>
                        </span>

                        <div v-if="inferenceResult.totalPredictedRows > previewRows.length" class="preview-cap-banner">
                            <i class="el-icon-info" aria-hidden="true"></i>
                            <span>
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.preview_cap", {
                                    shown: formatCount(previewRows.length),
                                    total: formatCount(inferenceResult.totalPredictedRows)
                                }) }}
                            </span>
                        </div>

                        <div class="samples-filter-bar">
                            <el-input
                                v-model="sampleSearch"
                                size="mini"
                                clearable
                                prefix-icon="el-icon-search"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.search_placeholder')"
                                class="sample-search-input"
                                @input="samplePage = 1"
                            ></el-input>

                            <el-select
                                v-if="isClassification && sampleClassFilterOptions.length > 0"
                                v-model="sampleClassFilter"
                                size="mini"
                                clearable
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.class_filter_placeholder')"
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

                            <div v-if="hasSampleGroundTruth && isClassification" class="match-filter-pills">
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
                                {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.shown_count", { count: formatCount(filteredSampleRows.length) }) }}
                            </span>
                        </div>

                        <div class="samples-table-wrap">
                            <el-table
                                :data="pagedSampleRows"
                                size="mini"
                                class="predict-el-table"
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.empty_filtered')"
                            >
                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_row_num')"
                                    width="72"
                                    align="right"
                                    fixed="left"
                                >
                                    <template slot-scope="scope">
                                        <span class="row-num-cell tabular-num">{{ scope.row.rowIndex }}</span>
                                    </template>
                                </el-table-column>

                                <el-table-column
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_sample')"
                                    min-width="150"
                                    fixed="left"
                                >
                                    <template slot-scope="scope">
                                        <span class="sample-label-cell" :title="scope.row.sampleLabel">{{ scope.row.sampleLabel }}</span>
                                    </template>
                                </el-table-column>

                                <el-table-column
                                    v-if="hasSampleGroundTruth"
                                    :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_ground_truth')"
                                    min-width="140"
                                >
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.groundTruth !== null" class="gt-cell">
                                            <span class="gt-val">{{ scope.row.groundTruth }}</span>
                                            <span
                                                v-if="isClassification && scope.row.isMatch === true"
                                                class="match-pill is-correct"
                                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.match_correct')"
                                            >&check;</span>
                                            <span
                                                v-else-if="isClassification && scope.row.isMatch === false"
                                                class="match-pill is-wrong"
                                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.match_wrong')"
                                            >&times;</span>
                                        </div>
                                        <span v-else class="muted-dash">&mdash;</span>
                                    </template>
                                </el-table-column>

                                <!-- Ensemble Prediction column when >= 2 ok models -->
                                <el-table-column
                                    v-if="hasEnsemble"
                                    :label="isSurvival
                                        ? $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_ensemble_risk')
                                        : $t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_ensemble_pred')"
                                    min-width="205"
                                >
                                    <template slot="header">
                                        <span class="pcd-th-help">
                                            <span>
                                                {{ isSurvival
                                                    ? $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_ensemble_risk")
                                                    : $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.col_ensemble_pred")
                                                }}
                                            </span>
                                            <help-tooltip
                                                :title="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.tag')"
                                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.ensemble_tag')"
                                            ></help-tooltip>
                                        </span>
                                    </template>
                                    <template slot-scope="scope">
                                        <div v-if="scope.row.ensemblePred !== null" class="ens-pred-cell">
                                            <span
                                                v-if="isClassification"
                                                class="pred-class-pill"
                                                :style="getClassPillStyle(scope.row.ensemblePred)"
                                            >
                                                {{ scope.row.ensemblePred }}
                                            </span>
                                            <strong v-else class="tabular-num">{{ formatMetricDecimal(scope.row.ensemblePred) }}</strong>

                                            <span
                                                v-if="isSurvival && scope.row.ensembleRiskGroup"
                                                class="pred-class-pill"
                                                :style="getClassPillStyle(scope.row.ensembleRiskGroup)"
                                            >
                                                {{ scope.row.ensembleRiskGroup }}
                                            </span>

                                            <div v-if="isClassification && scope.row.ensembleConf !== null" class="mini-conf-wrap">
                                                <div class="mini-conf-track">
                                                    <div class="mini-conf-fill" :style="{ width: clampPct(scope.row.ensembleConf * 100) + '%' }"></div>
                                                </div>
                                                <span class="mini-conf-txt tabular-num">{{ Math.round(scope.row.ensembleConf * 100) }}%</span>
                                            </div>

                                            <help-tooltip
                                                v-if="isClassification && scope.row.ensembleAgree !== null"
                                                :content="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tooltips.sample_agreement', { pct: scope.row.ensembleAgree })"
                                            >
                                                <span
                                                    class="agree-pill tabular-num"
                                                    :class="scope.row.ensembleAgree >= 100 ? 'is-full' : (scope.row.ensembleAgree >= 66 ? 'is-high' : 'is-split')"
                                                >
                                                    {{ Math.round(scope.row.ensembleAgree) }}%
                                                </span>
                                            </help-tooltip>
                                        </div>
                                        <span v-else class="muted-dash">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.na_value") }}</span>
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
                                                v-if="isClassification"
                                                class="pred-class-chip"
                                                :style="getClassPillStyle(scope.row.modelPreds[mCol.key].pred)"
                                            >
                                                {{ scope.row.modelPreds[mCol.key].pred }}
                                            </span>
                                            <strong v-else class="tabular-num">{{ formatMetricDecimal(scope.row.modelPreds[mCol.key].pred) }}</strong>
                                            <span
                                                v-if="isSurvival && scope.row.modelPreds[mCol.key].riskGroup"
                                                class="pred-class-chip"
                                                :style="getClassPillStyle(scope.row.modelPreds[mCol.key].riskGroup)"
                                            >
                                                {{ scope.row.modelPreds[mCol.key].riskGroup }}
                                            </span>
                                            <span
                                                v-if="isClassification && scope.row.modelPreds[mCol.key].prob !== null"
                                                class="model-prob-txt tabular-num"
                                            >
                                                {{ formatPctOne(scope.row.modelPreds[mCol.key].prob * 100) }}
                                            </span>
                                        </div>
                                        <span v-else class="muted-dash">{{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.na_value") }}</span>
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

                    <!-- TAB: Confounder Independence Audit -->
                    <el-tab-pane
                        v-if="canRunConfounderAudit"
                        name="confounder_audit"
                        :label="$t('views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.confounder_audit')"
                    >
                        <confounder-audit-panel
                            v-if="resultsActiveTab === 'confounder_audit'"
                            key="ext-confounder-audit-panel"
                            source="external"
                            :predicted-object-hash="inferenceResult.saveDatasetHash"
                            :outcome-mode="effectiveProblemType"
                            :truth-column="activeGroundTruthLabel"
                            :event-column="isSurvival ? activeGroundTruthLabel : ''"
                            :time-column="isSurvival ? activeSurvivalTimeLabel : ''"
                        ></confounder-audit-panel>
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
                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.footer.download_annotated_csv") }}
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
                        {{ $t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.footer.save_to_workspace") }}
                    </el-button>
                </template>
            </div>
            <el-button size="small" round @click="handleVisibleChange(false)">{{ $t("globals.buttons.close") }}</el-button>
        </div>
    </el-dialog>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { predictOnCohort, getDatasetTempPath, downloadSavedObject, resolveTempArtifactToken } from "@/api/plots";
import { readFilesInUserDirectory, uploadTempToWorkspace } from "@/api/backend";
import { downloadTextBlob } from "@/utils/plotMedia";
import { updateValidationStage } from "@/utils/closedLoopSession";
import {
    togglePinFigure,
    isFigurePinned,
    subscribeFigurePack,
    setSessionArtifact,
    renderEchartsOptionToSvg,
} from "@/utils/figurePack";
import responsiveMixin from "@/utils/responsiveMixin";
import { translateBatchMethod, translateBatchPolicy, tKey } from "@/utils/i18n";
import ConfounderAuditPanel from "@/views/apps/supervised_learning/exploration/components/ConfounderAuditPanel.vue";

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

var ROC_MODEL_PALETTE = [
    "#0891b2",
    "#d97706",
    "#059669",
    "#dc2626",
    "#7c3aed",
    "#db2777",
    "#65a30d",
    "#ea580c",
    "#0284c7",
    "#64748b",
];

var PANDORA_SVG_FOOTER_COMMENT = "<!-- created by PANDORA: https://atomic-lab.org -->";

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

function toBoolFlag(v) {
    if (v === true || v === 1) {
        return true;
    }
    if (typeof v === "string") {
        var s = v.trim().toLowerCase();
        return s === "true" || s === "1" || s === "yes";
    }
    return false;
}

function csvEscapeCell(val) {
    if (val === null || typeof val === "undefined") {
        return "";
    }
    if (typeof val === "number" && !isFinite(val)) {
        return "";
    }
    var str = String(val);
    if (/[",\r\n]/.test(str)) {
        return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
}

function truncateSvgLabel(val, maxLen) {
    var str = String(val === null || typeof val === "undefined" ? "" : val);
    var lim = maxLen || 16;
    if (str.length <= lim) {
        return str;
    }
    return str.slice(0, Math.max(3, lim - 1)) + "\u2026";
}

function clampThresholdStep(val) {
    var n = toFinite(val);
    if (n === null) {
        return null;
    }
    var clamped = Math.min(0.95, Math.max(0.05, n));
    return Math.round(clamped * 100) / 100;
}

function computeBinaryStatsAtThreshold(pairs, threshold) {
    if (!Array.isArray(pairs) || pairs.length === 0) {
        return null;
    }
    var tp = 0;
    var fn = 0;
    var fp = 0;
    var tn = 0;
    for (var i = 0; i < pairs.length; i++) {
        var p = pairs[i];
        var predPos = p.prob >= threshold ? 1 : 0;
        if (p.truth === 1) {
            if (predPos === 1) {
                tp += 1;
            } else {
                fn += 1;
            }
        } else if (predPos === 1) {
            fp += 1;
        } else {
            tn += 1;
        }
    }
    var n = tp + fn + fp + tn;
    if (n === 0) {
        return null;
    }
    var acc = (tp + tn) / n;
    var sens = (tp + fn) > 0 ? tp / (tp + fn) : null;
    var spec = (tn + fp) > 0 ? tn / (tn + fp) : null;
    var balAcc = null;
    if (sens !== null && spec !== null) {
        balAcc = (sens + spec) / 2;
    } else if (sens !== null) {
        balAcc = sens;
    } else if (spec !== null) {
        balAcc = spec;
    }
    var ppv = (tp + fp) > 0 ? tp / (tp + fp) : null;
    var f1 = (2 * tp + fp + fn) > 0 ? (2 * tp) / (2 * tp + fp + fn) : null;
    var youdenJ = sens !== null && spec !== null ? sens + spec - 1 : null;
    return {
        tp: tp,
        fn: fn,
        fp: fp,
        tn: tn,
        n: n,
        accuracy: acc,
        balancedAccuracy: balAcc,
        sensitivity: sens,
        specificity: spec,
        ppv: ppv,
        f1: f1,
        youdenJ: youdenJ,
        fpr: spec !== null ? 1 - spec : null,
        tpr: sens,
    };
}

function scanOptimalYoudenThreshold(pairs) {
    if (!Array.isArray(pairs) || pairs.length < 2) {
        return null;
    }
    var bestThr = 0.5;
    var bestJ = -Infinity;
    var bestDist = Infinity;
    for (var step = 5; step <= 95; step++) {
        var t = step / 100;
        var st = computeBinaryStatsAtThreshold(pairs, t);
        if (!st || st.youdenJ === null) {
            continue;
        }
        var dist = Math.abs(t - 0.5);
        if (st.youdenJ > bestJ + 1e-9 || (Math.abs(st.youdenJ - bestJ) <= 1e-9 && dist < bestDist)) {
            bestJ = st.youdenJ;
            bestThr = t;
            bestDist = dist;
        }
    }
    return isFinite(bestJ) ? bestThr : null;
}

function scanHighSensitivityThreshold(pairs, targetSens) {
    if (!Array.isArray(pairs) || pairs.length < 2) {
        return null;
    }
    var goal = typeof targetSens === "number" ? targetSens : 0.9;
    var bestFallbackThr = 0.05;
    var bestFallbackSens = -1;
    for (var step = 95; step >= 5; step--) {
        var t = step / 100;
        var st = computeBinaryStatsAtThreshold(pairs, t);
        if (!st || st.sensitivity === null) {
            continue;
        }
        if (st.sensitivity >= goal - 1e-9) {
            return { threshold: t, achieved: st.sensitivity };
        }
        if (st.sensitivity > bestFallbackSens) {
            bestFallbackSens = st.sensitivity;
            bestFallbackThr = t;
        }
    }
    return bestFallbackSens >= 0 ? { threshold: bestFallbackThr, achieved: bestFallbackSens } : null;
}

function formatUploadServerError(msg) {
    if (Array.isArray(msg)) {
        var cleaned = msg.filter(Boolean).map(String);
        if (cleaned.length > 0) {
            return tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_rejected_detail", {
                details: cleaned.join(", ")
            });
        }
    }
    if (typeof msg === "string" && msg.trim() !== "") {
        return msg.trim();
    }
    return tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_rejected_generic");
}

function parseUploadResponseData(raw) {
    if (raw && typeof raw === "object") {
        return raw;
    }
    if (typeof raw === "string" && raw.trim() !== "") {
        try {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                return parsed;
            }
        } catch (e) {
            return null;
        }
    }
    return null;
}

function ensureSvgFooter(svgText) {
    if (!svgText || typeof svgText !== "string") {
        return "";
    }
    var trimmed = svgText.trim();
    if (trimmed.indexOf("<svg") === -1) {
        return "";
    }
    if (trimmed.indexOf("created by PANDORA") === -1) {
        trimmed = trimmed + "\n" + PANDORA_SVG_FOOTER_COMMENT;
    }
    return trimmed;
}

function buildStandaloneConfusionMatrixSvg(opts) {
    var cm = opts && opts.cm;
    if (!cm || !Array.isArray(cm.labels) || cm.labels.length === 0) {
        return "";
    }
    var k = cm.labels.length;
    var gap = 6;
    var cellW = k <= 2 ? 136 : (k <= 4 ? 104 : 88);
    var cellH = k <= 2 ? 72 : (k <= 4 ? 60 : 54);
    var axisGutter = 34;
    var rowLblW = k <= 3 ? 132 : 118;
    var totalColW = 78;
    var padX = 24;
    var headerH = 82;
    var colTitleH = 22;
    var colHeadH = 34;
    var footerTotalH = 32;
    var metricsBarH = opts.metricsSummary ? 34 : 18;
    var padBottom = 16;

    var gridW = k * cellW + (k - 1) * gap;
    var gridH = k * cellH + (k - 1) * gap;
    var width = Math.max(540, padX * 2 + axisGutter + rowLblW + gap + gridW + gap + totalColW);
    var matrixOriginX = padX + axisGutter + rowLblW + gap;
    var matrixOriginY = headerH + colTitleH + colHeadH + gap;
    var height = matrixOriginY + gridH + gap + footerTotalH + metricsBarH + padBottom;

    var fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    var lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
            width +
            '" height="' +
            height +
            '" viewBox="0 0 ' +
            width +
            " " +
            height +
            '">'
    );
    lines.push(
        '<rect x="0.5" y="0.5" width="' +
            (width - 1) +
            '" height="' +
            (height - 1) +
            '" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>'
    );

    // Header band
    lines.push(
        '<rect x="1" y="1" width="' +
            (width - 2) +
            '" height="' +
            (headerH - 8) +
            '" rx="9" fill="#f8fafc"/>'
    );
    lines.push(
        '<line x1="1" y1="' +
            (headerH - 8) +
            '" x2="' +
            (width - 1) +
            '" y2="' +
            (headerH - 8) +
            '" stroke="#e2e8f0" stroke-width="1"/>'
    );
    lines.push(
        '<text x="' +
            padX +
            '" y="32" font-family="' +
            fontStack +
            '" font-size="16" font-weight="700" fill="#0f172a">' +
            escapeHtml(opts.title || tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_default_title")) +
            "</text>"
    );
    var subtitle =
        (opts.modelLabel ? opts.modelLabel : tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.generic_label")) +
        (opts.cohortName ? " \u00b7 " + opts.cohortName : "") +
        " \u00b7 n = " +
        Math.round(cm.grandTotal || 0).toLocaleString();
    lines.push(
        '<text x="' +
            padX +
            '" y="54" font-family="' +
            fontStack +
            '" font-size="11.5" font-weight="500" fill="#475569">' +
            escapeHtml(truncateSvgLabel(subtitle, Math.floor((width - padX * 2 - (opts.cutoffBadge ? 168 : 0)) / 6.2))) +
            "</text>"
    );

    if (opts.cutoffBadge) {
        var badgeText = String(opts.cutoffBadge);
        var badgeW = Math.max(108, Math.min(200, badgeText.length * 6.8 + 20));
        var badgeX = width - padX - badgeW;
        var badgeBg = opts.isCustomCutoff ? "#eef2ff" : "#f1f5f9";
        var badgeStroke = opts.isCustomCutoff ? "#818cf8" : "#cbd5e1";
        var badgeColor = opts.isCustomCutoff ? "#3730a3" : "#334155";
        lines.push(
            '<rect x="' +
                badgeX +
                '" y="24" width="' +
                badgeW +
                '" height="26" rx="13" fill="' +
                badgeBg +
                '" stroke="' +
                badgeStroke +
                '" stroke-width="1"/>'
        );
        lines.push(
            '<text x="' +
                (badgeX + badgeW / 2) +
                '" y="41" text-anchor="middle" font-family="' +
                fontStack +
                '" font-size="11" font-weight="700" fill="' +
                badgeColor +
                '">' +
                escapeHtml(badgeText) +
                "</text>"
        );
    }

    // Predicted axis title
    var predCenterX = matrixOriginX + gridW / 2;
    lines.push(
        '<text x="' +
            predCenterX +
            '" y="' +
            (headerH + 14) +
            '" text-anchor="middle" font-family="' +
            fontStack +
            '" font-size="11" font-weight="700" letter-spacing="0.06em" fill="#475569">' +
            escapeHtml(tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_predicted_axis")) +
            "</text>"
    );

    // Actual axis title (rotated)
    var actualCenterY = matrixOriginY + gridH / 2;
    var actualTitleX = padX + 12;
    lines.push(
        '<text x="' +
            actualTitleX +
            '" y="' +
            actualCenterY +
            '" text-anchor="middle" transform="rotate(-90 ' +
            actualTitleX +
            " " +
            actualCenterY +
            ')" font-family="' +
            fontStack +
            '" font-size="11" font-weight="700" letter-spacing="0.06em" fill="#475569">' +
            escapeHtml(tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_actual_axis")) +
            "</text>"
    );

    // Corner cell
    var colHeadY = headerH + colTitleH;
    var rowLblX = padX + axisGutter;
    lines.push(
        '<rect x="' +
            rowLblX +
            '" y="' +
            colHeadY +
            '" width="' +
            rowLblW +
            '" height="' +
            colHeadH +
            '" rx="6" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1"/>'
    );
    lines.push(
        '<text x="' +
            (rowLblX + rowLblW / 2) +
            '" y="' +
            (colHeadY + colHeadH / 2 + 4) +
            '" text-anchor="middle" font-family="' +
            fontStack +
            '" font-size="10" font-weight="700" fill="#64748b">' +
            escapeHtml(tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_corner")) +
            "</text>"
    );

    // Column headers + column totals calculation
    var colTotals = [];
    for (var cInit = 0; cInit < k; cInit++) {
        colTotals.push(0);
    }
    for (var cIdx = 0; cIdx < k; cIdx++) {
        var cx = matrixOriginX + cIdx * (cellW + gap);
        lines.push(
            '<rect x="' +
                cx +
                '" y="' +
                colHeadY +
                '" width="' +
                cellW +
                '" height="' +
                colHeadH +
                '" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>'
        );
        lines.push(
            '<text x="' +
                (cx + cellW / 2) +
                '" y="' +
                (colHeadY + colHeadH / 2 + 4) +
                '" text-anchor="middle" font-family="' +
                fontStack +
                '" font-size="11.5" font-weight="700" fill="#1e293b">' +
                escapeHtml(truncateSvgLabel(cm.labels[cIdx], k <= 2 ? 18 : 13)) +
                "</text>"
        );
    }

    // Row total column header
    var totalColX = matrixOriginX + gridW + gap;
    lines.push(
        '<rect x="' +
            totalColX +
            '" y="' +
            colHeadY +
            '" width="' +
            totalColW +
            '" height="' +
            colHeadH +
            '" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/>'
    );
    lines.push(
        '<text x="' +
            (totalColX + totalColW / 2) +
            '" y="' +
            (colHeadY + colHeadH / 2 + 4) +
            '" text-anchor="middle" font-family="' +
            fontStack +
            '" font-size="10.5" font-weight="700" fill="#334155">' +
            escapeHtml(tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_row_total")) +
            "</text>"
    );

    // Matrix rows
    for (var rIdx = 0; rIdx < k; rIdx++) {
        var ry = matrixOriginY + rIdx * (cellH + gap);
        var rSum = cm.rowTotals[rIdx] || 0;
        lines.push(
            '<rect x="' +
                rowLblX +
                '" y="' +
                ry +
                '" width="' +
                rowLblW +
                '" height="' +
                cellH +
                '" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>'
        );
        lines.push(
            '<text x="' +
                (rowLblX + rowLblW - 10) +
                '" y="' +
                (ry + cellH / 2 + 4) +
                '" text-anchor="end" font-family="' +
                fontStack +
                '" font-size="11.5" font-weight="700" fill="#1e293b">' +
                escapeHtml(truncateSvgLabel(cm.labels[rIdx], 16)) +
                "</text>"
        );

        for (var c2 = 0; c2 < k; c2++) {
            var val = cm.matrix[rIdx][c2] || 0;
            colTotals[c2] += val;
            var denom = rSum > 0 ? rSum : 1;
            var ratio = Math.max(0, Math.min(1, val / denom));
            var pctText = rSum > 0 ? ((val / rSum) * 100).toFixed(1) + "%" : "0.0%";
            var cellFill = "#f8fafc";
            var cellStroke = "#e2e8f0";
            var countColor = "#94a3b8";
            var pctColor = "#94a3b8";

            if (val > 0 && rIdx === c2) {
                var br = Math.round(219 - 189 * ratio);
                var bg = Math.round(234 - 163 * ratio);
                var bb = Math.round(254 - 38 * ratio);
                cellFill = "rgb(" + br + "," + bg + "," + bb + ")";
                cellStroke = ratio > 0.5 ? "#1e40af" : "#93c5fd";
                countColor = ratio > 0.5 ? "#ffffff" : "#1e3a8a";
                pctColor = ratio > 0.5 ? "#dbeafe" : "#1d4ed8";
            } else if (val > 0) {
                var sr = Math.round(241 - 165 * ratio);
                var sg = Math.round(245 - 157 * ratio);
                var sb = Math.round(249 - 144 * ratio);
                cellFill = "rgb(" + sr + "," + sg + "," + sb + ")";
                cellStroke = "#cbd5e1";
                countColor = ratio > 0.52 ? "#ffffff" : "#1e293b";
                pctColor = ratio > 0.52 ? "#e2e8f0" : "#475569";
            }

            var cellX = matrixOriginX + c2 * (cellW + gap);
            lines.push(
                '<rect x="' +
                    cellX +
                    '" y="' +
                    ry +
                    '" width="' +
                    cellW +
                    '" height="' +
                    cellH +
                    '" rx="7" fill="' +
                    cellFill +
                    '" stroke="' +
                    cellStroke +
                    '" stroke-width="' +
                    (rIdx === c2 ? "1.5" : "1") +
                    '"/>'
            );
            lines.push(
                '<text x="' +
                    (cellX + cellW / 2) +
                    '" y="' +
                    (ry + cellH / 2 - 2) +
                    '" text-anchor="middle" font-family="' +
                    fontStack +
                    '" font-size="' +
                    (k <= 2 ? "20" : "16") +
                    '" font-weight="700" fill="' +
                    countColor +
                    '">' +
                    escapeHtml(Math.round(val).toLocaleString()) +
                    "</text>"
            );
            lines.push(
                '<text x="' +
                    (cellX + cellW / 2) +
                    '" y="' +
                    (ry + cellH / 2 + 16) +
                    '" text-anchor="middle" font-family="' +
                    fontStack +
                    '" font-size="11" font-weight="600" fill="' +
                    pctColor +
                    '">' +
                    escapeHtml(pctText) +
                    "</text>"
            );
        }

        // Row total cell
        lines.push(
            '<rect x="' +
                totalColX +
                '" y="' +
                ry +
                '" width="' +
                totalColW +
                '" height="' +
                cellH +
                '" rx="6" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1"/>'
        );
        lines.push(
            '<text x="' +
                (totalColX + totalColW / 2) +
                '" y="' +
                (ry + cellH / 2 + 4) +
                '" text-anchor="middle" font-family="' +
                fontStack +
                '" font-size="13" font-weight="700" fill="#0f172a">' +
                escapeHtml(Math.round(rSum).toLocaleString()) +
                "</text>"
        );
    }

    // Bottom column totals row
    var totRowY = matrixOriginY + gridH + gap;
    lines.push(
        '<rect x="' +
            rowLblX +
            '" y="' +
            totRowY +
            '" width="' +
            rowLblW +
            '" height="' +
            footerTotalH +
            '" rx="6" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1"/>'
    );
    lines.push(
        '<text x="' +
            (rowLblX + rowLblW - 10) +
            '" y="' +
            (totRowY + footerTotalH / 2 + 4) +
            '" text-anchor="end" font-family="' +
            fontStack +
            '" font-size="10.5" font-weight="700" fill="#334155">' +
            escapeHtml(tKey("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_pred_total")) +
            "</text>"
    );
    for (var c3 = 0; c3 < k; c3++) {
        var ctx = matrixOriginX + c3 * (cellW + gap);
        lines.push(
            '<rect x="' +
                ctx +
                '" y="' +
                totRowY +
                '" width="' +
                cellW +
                '" height="' +
                footerTotalH +
                '" rx="6" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1"/>'
        );
        lines.push(
            '<text x="' +
                (ctx + cellW / 2) +
                '" y="' +
                (totRowY + footerTotalH / 2 + 4) +
                '" text-anchor="middle" font-family="' +
                fontStack +
                '" font-size="12" font-weight="700" fill="#334155">' +
                escapeHtml(Math.round(colTotals[c3]).toLocaleString()) +
                "</text>"
        );
    }
    lines.push(
        '<rect x="' +
            totalColX +
            '" y="' +
            totRowY +
            '" width="' +
            totalColW +
            '" height="' +
            footerTotalH +
            '" rx="6" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="1"/>'
    );
    lines.push(
        '<text x="' +
            (totalColX + totalColW / 2) +
            '" y="' +
            (totRowY + footerTotalH / 2 + 4) +
            '" text-anchor="middle" font-family="' +
            fontStack +
            '" font-size="12" font-weight="700" fill="#0f172a">' +
            escapeHtml(Math.round(cm.grandTotal || 0).toLocaleString()) +
            "</text>"
    );

    if (opts.metricsSummary) {
        lines.push(
            '<text x="' +
                padX +
                '" y="' +
                (totRowY + footerTotalH + 24) +
                '" font-family="' +
                fontStack +
                '" font-size="11" font-weight="500" fill="#475569">' +
                escapeHtml(opts.metricsSummary) +
                "</text>"
        );
    }

    lines.push("</svg>");
    lines.push(PANDORA_SVG_FOOTER_COMMENT);
    return lines.join("\n");
}

export default {
    name: "PredictCohortDialog",
    mixins: [responsiveMixin],
    components: {
        ConfounderAuditPanel: ConfounderAuditPanel
    },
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

            inlineDragOver: false,
            inlineUploading: false,
            inlineUploadPct: 0,
            inlineUploadFilename: "",
            inlineUploadError: "",

            preflightLoading: false,
            preflightError: "",
            preflightData: null,
            showMissingFeatures: false,
            showAllMissingFeatures: false,
            imputeMissingColumns: false,
            selectedGroundTruthColumn: "__none__",
            selectedSurvivalTimeColumn: "__none__",

            inferenceLoading: false,
            inferenceError: "",
            inferenceResult: null,
            resultsActiveTab: "summary",
            rocHelpOpen: [],
            domainHelpOpen: [],
            selectedCmKey: "",
            decisionThreshold: 0.5,
            domainColorBy: "predClass",
            figurePackTick: 0,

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
        this._uploadCancelSource = null;
        this._preflightCancelSource = null;
        this._inferenceCancelSource = null;
        this._saveCancelSource = null;
        this._preflightSeq = 0;
        this._inferenceSeq = 0;
        this._uploadSeq = 0;
        this._dragDepth = 0;
        this._currentHistOption = null;
        this._chartSlots = {
            hist: { chart: null, observer: null, winResize: null, timer: null, renderer: null },
            roc: { chart: null, observer: null, winResize: null, timer: null, renderer: null },
            calib: { chart: null, observer: null, winResize: null, timer: null, renderer: null },
            domain: { chart: null, observer: null, winResize: null, timer: null, renderer: null },
        };
        this._tabResizeTimer = null;
        this._unsubscribeFigurePack = null;
    },
    mounted() {
        var self = this;
        if (typeof subscribeFigurePack === "function") {
            this._unsubscribeFigurePack = subscribeFigurePack(function () {
                self.figurePackTick += 1;
            });
        }
        if (this.visible) {
            this.onDialogOpen();
        }
    },
    beforeDestroy() {
        if (typeof this._unsubscribeFigurePack === "function") {
            this._unsubscribeFigurePack();
            this._unsubscribeFigurePack = null;
        }
        this.cancelAllRequests();
        this.disposeAllCharts();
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
                var label = m.modelName || m.model_name || m.modelInternalID || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.fallback_label", { id: id });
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
        preflightAssayTransforms() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            if (!pf) {
                return [];
            }
            return toArr(pf.assayTransformMethods).filter(Boolean).map(String);
        },
        isSurvival() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            return Boolean(pf && String(pf.problemType || "").toLowerCase() === "survival");
        },
        isRegression() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            return Boolean(pf && String(pf.problemType || "").toLowerCase() === "regression");
        },
        isClassification() {
            return !this.isRegression && !this.isSurvival;
        },
        effectiveProblemType: function() {
            if (this.isSurvival) {
                return "survival";
            }
            if (this.isRegression) {
                return "regression";
            }
            return "classification";
        },
        batchAdjustmentReport: function() {
            var rep = this.inferenceResult && this.inferenceResult.batchAdjustmentReport ? this.inferenceResult.batchAdjustmentReport : null;
            return rep && rep.applied ? rep : null;
        },
        batchAdjustmentMatchedCount: function() {
            var rep = this.batchAdjustmentReport;
            return rep ? toArr(rep.matchedBatches).filter(Boolean).length : 0;
        },
        batchAdjustmentUnseenList: function() {
            var rep = this.batchAdjustmentReport;
            return rep ? toArr(rep.unseenBatches).filter(Boolean).map(String) : [];
        },
        batchAdjustmentWarnings: function() {
            var rep = this.batchAdjustmentReport;
            return rep ? toArr(rep.warnings).filter(Boolean).map(String) : [];
        },
        canRunConfounderAudit: function() {
            if (!this.inferenceResult || !this.inferenceResult.saveDatasetHash) {
                return false;
            }
            if (this.isSurvival) {
                return Boolean(this.activeGroundTruthLabel && this.activeSurvivalTimeLabel);
            }
            return Boolean(this.activeGroundTruthLabel);
        },
        isSurvivalTimeAutoDetected() {
            return Boolean(
                this.preflightData &&
                    this.preflightData.detectedSurvivalTimeColumn &&
                    this.selectedSurvivalTimeColumn === this.preflightData.detectedSurvivalTimeColumn
            );
        },
        activeSurvivalTimeLabel() {
            var pf = this.inferenceResult && this.inferenceResult.preflight;
            if (pf && pf.activeSurvivalTimeColumn) {
                return String(pf.activeSurvivalTimeColumn);
            }
            if (this.selectedSurvivalTimeColumn && this.selectedSurvivalTimeColumn !== "__none__") {
                return String(this.selectedSurvivalTimeColumn);
            }
            return "";
        },
        failedModelErrors() {
            var out = [];
            var labelMap = this.selectedModelLabelMap;
            for (var i = 0; i < this.modelsSummary.length; i++) {
                var m = this.modelsSummary[i];
                if (m && m.status !== "ok") {
                    var disp = labelMap[String(m.modelID)] || m.modelInternalID || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.fallback_label", { id: m.modelID });
                    out.push({
                        modelID: m.modelID,
                        displayName: disp,
                        error: m.error ? String(m.error) : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.no_server_details")
                    });
                }
            }
            return out;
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
        ensembleMethodLabel: function () {
            if (!this.ensembleSummary) {
                return "";
            }
            var m = this.ensembleSummary.method;
            if (m === "soft_voting") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.soft_voting");
            }
            if (m === "majority_voting") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.majority_voting");
            }
            if (m === "mean") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.mean");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.consensus_fallback");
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
                    displayName: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.consensus_row_label", { count: this.okModels.length }),
                    status: "ok",
                    error: null,
                    assayTransformApplied: "",
                    delongCI: this.ensembleSummary.delongCI || null,
                    chancePValue: this.ensembleSummary.chancePValue != null ? this.ensembleSummary.chancePValue : null,
                    riskGroups: this.ensembleSummary.riskGroups || null,
                    meanConfidence: toFinite(this.ensembleSummary.meanConfidence),
                    meanPrediction: toFinite(this.ensembleSummary.meanPrediction),
                    sdPrediction: toFinite(this.ensembleSummary.sdPrediction),
                    splitEntries: buildSplitEntries(this.ensembleSummary.predictedCounts),
                    metrics: this.ensembleSummary.metrics || null,
                    evaluatedRows: Number(this.ensembleSummary.evaluatedRows) || 0
                });
            }
            for (var i = 0; i < this.modelsSummary.length; i++) {
                var m = this.modelsSummary[i];
                var mId = m.modelID;
                var disp = labelMap[String(mId)] || m.modelInternalID || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.fallback_label", { id: mId });
                rows.push({
                    key: "m_" + mId,
                    isEnsemble: false,
                    modelID: mId,
                    displayName: disp,
                    status: m.status || "error",
                    error: m.error ? String(m.error) : "",
                    assayTransformApplied: m.assayTransformApplied ? String(m.assayTransformApplied) : "",
                    delongCI: m.delongCI || null,
                    chancePValue: m.chancePValue != null ? m.chancePValue : null,
                    riskGroups: m.riskGroups || null,
                    meanConfidence: toFinite(m.meanConfidence),
                    meanPrediction: toFinite(m.meanPrediction),
                    sdPrediction: toFinite(m.sdPrediction),
                    splitEntries: buildSplitEntries(m.predictedCounts),
                    metrics: m.metrics || null,
                    evaluatedRows: Number(m.evaluatedRows) || 0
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
        headlineRegressionSummary: function () {
            var src = this.hasEnsemble ? this.ensembleSummary : this.okModels[0];
            if (!src || toFinite(src.meanPrediction) === null) {
                return "";
            }
            if (toFinite(src.sdPrediction) !== null) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mean_prediction_sd", {
                    mean: this.formatMetricDecimal(src.meanPrediction),
                    sd: this.formatMetricDecimal(src.sdPrediction)
                });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.mean_prediction_only", {
                mean: this.formatMetricDecimal(src.meanPrediction)
            });
        },
        headlineEvalTarget: function () {
            if (this.hasEnsemble && this.ensembleSummary.metrics && typeof this.ensembleSummary.metrics === "object") {
                return {
                    source: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.eval_source_ensemble"),
                    metrics: this.ensembleSummary.metrics,
                    evaluatedRows: this.ensembleSummary.evaluatedRows || 0
                };
            }
            var best = null;
            var bestScore = -Infinity;
            for (var i = 0; i < this.okModels.length; i++) {
                var m = this.okModels[i];
                if (!m.metrics || typeof m.metrics !== "object") {
                    continue;
                }
                var score = -Infinity;
                if (this.isSurvival) {
                    score = toFinite(m.metrics.cIndex) !== null ? toFinite(m.metrics.cIndex) : -Infinity;
                } else if (this.isRegression) {
                    score = toFinite(m.metrics.rsquared) !== null ? toFinite(m.metrics.rsquared) : -Infinity;
                } else {
                    score = toFinite(m.metrics.auroc) !== null ? toFinite(m.metrics.auroc) : (toFinite(m.metrics.accuracy) !== null ? toFinite(m.metrics.accuracy) : -Infinity);
                }
                if (!best || score > bestScore) {
                    bestScore = score;
                    best = {
                        source: this.okModels.length > 1
                            ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.eval_source_best_model")
                            : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.eval_source_model"),
                        metrics: m.metrics,
                        evaluatedRows: m.evaluatedRows || 0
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
        evaluatedRowsNote: function () {
            if (!this.inferenceResult) {
                return "";
            }
            if (this.hasGroundTruthMetrics && this.headlineEvalTarget.evaluatedRows > 0) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.matched_ground_truth", {
                    count: this.formatCount(this.headlineEvalTarget.evaluatedRows)
                });
            }
            var previewLen = this.previewRows.length;
            if (this.inferenceResult.totalPredictedRows > previewLen) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.previewing_first", {
                    count: this.formatCount(previewLen)
                });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.full_cohort_preview");
        },
        confusionMatrixOptions: function () {
            if (!this.isClassification) {
                return [];
            }
            var opts = [];
            var labelMap = this.selectedModelLabelMap;
            if (this.hasEnsemble) {
                var ensCm = normalizeConfusionMatrix(this.ensembleSummary.confusionMatrix);
                if (ensCm) {
                    opts.push({
                        key: "__ensemble__",
                        label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.consensus_short"),
                        cm: ensCm
                    });
                }
            }
            for (var i = 0; i < this.okModels.length; i++) {
                var m = this.okModels[i];
                var mCm = normalizeConfusionMatrix(m.confusionMatrix);
                if (mCm) {
                    var disp = labelMap[String(m.modelID)] || m.modelInternalID || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.fallback_label", { id: m.modelID });
                    opts.push({ key: "m_" + m.modelID, label: disp + " (#" + m.modelID + ")", cm: mCm });
                }
            }
            return opts;
        },
        isDemoServerMode() {
            return Boolean(this.$config && this.$config.isDemoServer);
        },
        activeTargetDisplayName() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            if (pf && pf.targetFilename) {
                return String(pf.targetFilename);
            }
            if (this.targetFileID) {
                for (var i = 0; i < this.workspaceCsvFiles.length; i++) {
                    if (String(this.workspaceCsvFiles[i].id) === String(this.targetFileID)) {
                        return this.workspaceCsvFiles[i].displayName;
                    }
                }
            }
            return "cohort";
        },
        activeCmOption() {
            if (this.confusionMatrixOptions.length === 0) {
                return null;
            }
            for (var i = 0; i < this.confusionMatrixOptions.length; i++) {
                if (this.confusionMatrixOptions[i].key === this.selectedCmKey) {
                    return this.confusionMatrixOptions[i];
                }
            }
            return this.confusionMatrixOptions[0];
        },
        normalizedThresholdEval() {
            if (!this.isClassification || !this.inferenceResult) {
                return null;
            }
            var raw = this.inferenceResult.thresholdEvalData;
            if (!raw || typeof raw !== "object") {
                return null;
            }
            var rawTruth = toArr(raw.truthBinary);
            if (rawTruth.length < 2 || !raw.series || typeof raw.series !== "object" || Array.isArray(raw.series)) {
                return null;
            }
            var truth = rawTruth.map(function (v) {
                var n = toFinite(v);
                return n === 0 || n === 1 ? n : null;
            });
            var series = Object.create(null);
            var rawKeys = Object.keys(raw.series);
            var validKeyCount = 0;
            for (var i = 0; i < rawKeys.length; i++) {
                var k = rawKeys[i];
                var arr = toArr(raw.series[k]);
                if (arr.length === 0) {
                    continue;
                }
                var probs = arr.map(toFinite);
                var pairs = [];
                var len = Math.min(truth.length, probs.length);
                for (var j = 0; j < len; j++) {
                    if (truth[j] !== null && probs[j] !== null) {
                        pairs.push({ truth: truth[j], prob: probs[j] });
                    }
                }
                if (pairs.length >= 2) {
                    series[k] = pairs;
                    validKeyCount += 1;
                }
            }
            if (validKeyCount === 0) {
                return null;
            }
            return {
                positiveClass: raw.positiveClass ? String(raw.positiveClass) : (this.preflightClasses[0] || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.positive_fallback")),
                negativeClass: raw.negativeClass ? String(raw.negativeClass) : (this.preflightClasses[1] || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.negative_fallback")),
                evaluatedCount: toFinite(raw.evaluatedCount) || truth.length,
                series: series,
                seriesKeys: Object.keys(series),
            };
        },
        isBinaryThresholdAvailable() {
            return Boolean(this.normalizedThresholdEval);
        },
        thresholdPositiveClassLabel() {
            return this.normalizedThresholdEval ? this.normalizedThresholdEval.positiveClass : "";
        },
        isCustomThreshold() {
            return Math.abs(this.decisionThreshold - 0.5) >= 0.005;
        },
        activeThresholdSeriesKey() {
            var td = this.normalizedThresholdEval;
            if (!td) {
                return "";
            }
            var cmKey = this.selectedCmKey || (this.activeCmOption ? this.activeCmOption.key : "");
            if (cmKey === "__ensemble__" || cmKey === "ensemble") {
                if (td.series.ensemble) {
                    return "ensemble";
                }
                if (td.series.__ensemble__) {
                    return "__ensemble__";
                }
                return "";
            }
            if (cmKey && td.series[cmKey]) {
                return cmKey;
            }
            if (!cmKey) {
                return td.series.ensemble ? "ensemble" : td.seriesKeys[0];
            }
            return "";
        },
        activeThresholdPairs() {
            var td = this.normalizedThresholdEval;
            var key = this.activeThresholdSeriesKey;
            if (!td || !key || !td.series[key]) {
                return null;
            }
            return td.series[key];
        },
        liveThresholdStats() {
            if (!this.activeThresholdPairs) {
                return null;
            }
            return computeBinaryStatsAtThreshold(this.activeThresholdPairs, this.decisionThreshold);
        },
        activeConfusionMatrix() {
            var opt = this.activeCmOption;
            var baseCm = opt ? opt.cm : null;
            if (this.isBinaryThresholdAvailable && this.liveThresholdStats && this.isCustomThreshold) {
                var td = this.normalizedThresholdEval;
                var labels =
                    baseCm && Array.isArray(baseCm.labels) && baseCm.labels.length === 2
                        ? baseCm.labels.slice()
                        : [td.positiveClass, td.negativeClass];
                var posIdx = 0;
                var posLower = td.positiveClass.trim().toLowerCase();
                if (labels[1] === td.positiveClass || String(labels[1]).trim().toLowerCase() === posLower) {
                    posIdx = 1;
                }
                var negIdx = 1 - posIdx;
                var st = this.liveThresholdStats;
                var mat = [
                    [0, 0],
                    [0, 0],
                ];
                mat[posIdx][posIdx] = st.tp;
                mat[posIdx][negIdx] = st.fn;
                mat[negIdx][posIdx] = st.fp;
                mat[negIdx][negIdx] = st.tn;
                return {
                    labels: labels,
                    matrix: mat,
                    rowTotals: [mat[0][0] + mat[0][1], mat[1][0] + mat[1][1]],
                    grandTotal: st.n,
                };
            }
            return baseCm;
        },
        normalizedRocCurves() {
            if (!this.isClassification || !this.inferenceResult) {
                return null;
            }
            var raw = this.inferenceResult.rocCurves;
            if (!raw || typeof raw !== "object") {
                return null;
            }
            var rawCurves = toArr(raw.curves);
            var labelMap = this.selectedModelLabelMap;
            var curves = [];
            for (var i = 0; i < rawCurves.length; i++) {
                var c = rawCurves[i];
                if (!c || typeof c !== "object") {
                    continue;
                }
                var fprArr = toArr(c.fpr);
                var tprArr = toArr(c.tpr);
                var thrArr = toArr(c.thresholds);
                var n = Math.min(fprArr.length, tprArr.length);
                if (n < 2) {
                    continue;
                }
                var pts = [];
                for (var j = 0; j < n; j++) {
                    var fx = toFinite(fprArr[j]);
                    var ty = toFinite(tprArr[j]);
                    if (fx === null || ty === null) {
                        continue;
                    }
                    pts.push({
                        fpr: Math.max(0, Math.min(1, fx)),
                        tpr: Math.max(0, Math.min(1, ty)),
                        thr: j < thrArr.length ? toFinite(thrArr[j]) : null,
                    });
                }
                if (pts.length < 2) {
                    continue;
                }
                pts.sort(function (a, b) {
                    if (a.fpr !== b.fpr) {
                        return a.fpr - b.fpr;
                    }
                    return a.tpr - b.tpr;
                });
                var key = String(c.key || ("curve_" + i));
                var isEns = Boolean(c.isEnsemble || key === "ensemble" || key === "__ensemble__");
                var label = c.label ? String(c.label) : "";
                if (!label) {
                    if (isEns) {
                        label = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.soft_voting_title");
                    } else if (key.indexOf("m_") === 0 && labelMap[key.slice(2)]) {
                        label = labelMap[key.slice(2)] + " (#" + key.slice(2) + ")";
                    } else {
                        label = key;
                    }
                }
                var ySens = toFinite(c.youdenSens);
                var ySpec = toFinite(c.youdenSpec);
                var yThr = toFinite(c.youdenThreshold);
                var yJ = toFinite(c.youdenJ);
                if (ySens === null || ySpec === null) {
                    var bestJ = -Infinity;
                    var bestPt = null;
                    for (var pIdx = 0; pIdx < pts.length; pIdx++) {
                        var candJ = pts[pIdx].tpr - pts[pIdx].fpr;
                        if (candJ > bestJ) {
                            bestJ = candJ;
                            bestPt = pts[pIdx];
                        }
                    }
                    if (bestPt) {
                        ySens = bestPt.tpr;
                        ySpec = 1 - bestPt.fpr;
                        yJ = bestJ;
                        if (yThr === null && bestPt.thr !== null && bestPt.thr > 0 && bestPt.thr < 1) {
                            yThr = bestPt.thr;
                        }
                    }
                }
                if (ySens !== null && (ySens < 0 || ySens > 1)) {
                    ySens = null;
                }
                if (ySpec !== null && (ySpec < 0 || ySpec > 1)) {
                    ySpec = null;
                }
                curves.push({
                    key: key,
                    label: label,
                    isEnsemble: isEns,
                    auc: toFinite(c.auc),
                    delongCI: c.delongCI && typeof c.delongCI === "object" ? c.delongCI : null,
                    youdenThreshold: yThr !== null && yThr > 0 && yThr < 1 ? yThr : null,
                    youdenSens: ySens,
                    youdenSpec: ySpec,
                    youdenJ: yJ,
                    points: pts,
                });
            }
            if (curves.length === 0) {
                return null;
            }
            return {
                mode: raw.mode === "multiclass_ovr" ? "multiclass_ovr" : "binary",
                positiveClass: raw.positiveClass ? String(raw.positiveClass) : "",
                negativeClass: raw.negativeClass ? String(raw.negativeClass) : "",
                curves: curves,
            };
        },
        primaryRocCurve() {
            var rc = this.normalizedRocCurves;
            if (!rc || rc.curves.length === 0) {
                return null;
            }
            var activeKey = this.activeThresholdSeriesKey;
            if (activeKey) {
                for (var i = 0; i < rc.curves.length; i++) {
                    var c = rc.curves[i];
                    if (c.key === activeKey || (activeKey === "ensemble" && c.isEnsemble)) {
                        return c;
                    }
                }
            }
            for (var j = 0; j < rc.curves.length; j++) {
                if (rc.curves[j].isEnsemble) {
                    return rc.curves[j];
                }
            }
            return rc.curves[0];
        },
        optimalYoudenCutoff() {
            if (!this.isBinaryThresholdAvailable) {
                return null;
            }
            var activeKey = this.activeThresholdSeriesKey;
            var rc = this.normalizedRocCurves;
            if (rc && activeKey) {
                for (var i = 0; i < rc.curves.length; i++) {
                    var c = rc.curves[i];
                    var matches = c.key === activeKey || (activeKey === "ensemble" && c.isEnsemble);
                    if (matches && c.youdenThreshold !== null) {
                        return clampThresholdStep(c.youdenThreshold);
                    }
                }
            }
            return scanOptimalYoudenThreshold(this.activeThresholdPairs);
        },
        highSensCutoffInfo() {
            if (!this.activeThresholdPairs) {
                return null;
            }
            return scanHighSensitivityThreshold(this.activeThresholdPairs, 0.9);
        },
        normalizedCalibrationCurve() {
            if (!this.isClassification || !this.inferenceResult) {
                return null;
            }
            var raw = this.inferenceResult.calibrationCurve;
            if (!raw || typeof raw !== "object") {
                return null;
            }
            var rawBins = toArr(raw.bins);
            var bins = [];
            for (var i = 0; i < rawBins.length; i++) {
                var b = rawBins[i];
                if (!b || typeof b !== "object") {
                    continue;
                }
                var cnt = parseInt(b.count, 10);
                var lower = toFinite(b.lower);
                var upper = toFinite(b.upper);
                var binMid = toFinite(b.binMid);
                if (binMid === null && lower !== null && upper !== null) {
                    binMid = (lower + upper) / 2;
                }
                var meanPred = toFinite(b.meanPredicted);
                var fracPos = toFinite(b.fractionPositive);
                if (!isFinite(cnt) || cnt < 0) {
                    cnt = 0;
                }
                if (cnt === 0 && binMid === null) {
                    continue;
                }
                bins.push({
                    binIndex: b.binIndex != null ? b.binIndex : i + 1,
                    lower: lower !== null ? lower : Math.max(0, (binMid || 0) - 0.05),
                    upper: upper !== null ? upper : Math.min(1, (binMid || 0) + 0.05),
                    binMid: binMid !== null ? binMid : (meanPred !== null ? meanPred : 0.5),
                    meanPredicted: meanPred !== null ? Math.max(0, Math.min(1, meanPred)) : null,
                    fractionPositive: fracPos !== null ? Math.max(0, Math.min(1, fracPos)) : null,
                    count: cnt,
                });
            }
            var populated = bins.filter(function (b) {
                return b.count > 0 && b.meanPredicted !== null && b.fractionPositive !== null;
            });
            if (populated.length === 0) {
                return null;
            }
            populated.sort(function (a, b) {
                return a.meanPredicted - b.meanPredicted;
            });
            return {
                source: raw.source
                    ? String(raw.source)
                    : (this.hasEnsemble
                        ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.soft_voting_title")
                        : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.ensemble.primary_model_title")),
                positiveClass: raw.positiveClass ? String(raw.positiveClass) : "",
                evaluatedCount: toFinite(raw.evaluatedCount),
                brierScore: toFinite(raw.brierScore),
                ece: toFinite(raw.ece),
                allBins: bins,
                populatedBins: populated,
            };
        },
        hasRocOrCalibration() {
            return Boolean(this.isClassification && (this.normalizedRocCurves || this.normalizedCalibrationCurve));
        },
        rocPanelSubtitle: function () {
            var rc = this.normalizedRocCurves;
            if (!rc) {
                return "";
            }
            var parts = [
                rc.mode === "multiclass_ovr"
                    ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_mode_ovr")
                    : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_mode_binary")
            ];
            if (rc.positiveClass) {
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_positive", { label: rc.positiveClass }));
            }
            parts.push(this.$tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_curve_count", rc.curves.length, { count: rc.curves.length }));
            return parts.join(" \u00b7 ");
        },
        calibPanelSubtitle() {
            var cc = this.normalizedCalibrationCurve;
            if (!cc) {
                return "";
            }
            var parts = [cc.source];
            if (cc.positiveClass) {
                parts.push("P(" + cc.positiveClass + ")");
            }
            if (cc.evaluatedCount !== null) {
                parts.push("n = " + Math.round(cc.evaluatedCount).toLocaleString());
            }
            return parts.join(" \u00b7 ");
        },
        normalizedDomainProjection() {
            if (!this.inferenceResult) {
                return null;
            }
            var raw = this.inferenceResult.domainProjection;
            if (!raw || typeof raw !== "object") {
                return null;
            }
            var ellipseCoords = [];
            if (raw.ellipse && typeof raw.ellipse === "object") {
                var ex = toArr(raw.ellipse.x);
                var ey = toArr(raw.ellipse.y);
                var eLen = Math.min(ex.length, ey.length);
                for (var ei = 0; ei < eLen; ei++) {
                    var evx = toFinite(ex[ei]);
                    var evy = toFinite(ey[ei]);
                    if (evx !== null && evy !== null) {
                        ellipseCoords.push([evx, evy]);
                    }
                }
                if (ellipseCoords.length >= 3) {
                    var firstE = ellipseCoords[0];
                    var lastE = ellipseCoords[ellipseCoords.length - 1];
                    if (Math.abs(firstE[0] - lastE[0]) > 1e-6 || Math.abs(firstE[1] - lastE[1]) > 1e-6) {
                        ellipseCoords.push([firstE[0], firstE[1]]);
                    }
                }
            }
            var trainPts = [];
            if (raw.trainPoints && typeof raw.trainPoints === "object") {
                var tx = toArr(raw.trainPoints.x);
                var ty = toArr(raw.trainPoints.y);
                var tOut = toArr(raw.trainPoints.outcome);
                var tLen = Math.min(tx.length, ty.length);
                for (var ti = 0; ti < tLen; ti++) {
                    var tvx = toFinite(tx[ti]);
                    var tvy = toFinite(ty[ti]);
                    if (tvx !== null && tvy !== null) {
                        var outLabel = ti < tOut.length && tOut[ti] !== null && typeof tOut[ti] !== "undefined" ? String(tOut[ti]) : "";
                        trainPts.push({ x: tvx, y: tvy, outcome: outLabel });
                    }
                }
            }
            var extPts = [];
            var hasPredClass = false;
            var hasConfidence = false;
            var computedOod = 0;
            if (raw.externalPoints && typeof raw.externalPoints === "object") {
                var px = toArr(raw.externalPoints.x);
                var py = toArr(raw.externalPoints.y);
                var pLbl = toArr(raw.externalPoints.sampleLabel);
                var pCls = toArr(raw.externalPoints.predClass);
                var pConf = toArr(raw.externalPoints.confidence);
                var pAgr = toArr(raw.externalPoints.agreementPct);
                var pOod = toArr(raw.externalPoints.isOod);
                var pMah = toArr(raw.externalPoints.mahalanobisSq);
                var pLen = Math.min(px.length, py.length);
                for (var pi = 0; pi < pLen; pi++) {
                    var pvx = toFinite(px[pi]);
                    var pvy = toFinite(py[pi]);
                    if (pvx === null || pvy === null) {
                        continue;
                    }
                    var clsStr =
                        pi < pCls.length && pCls[pi] !== null && typeof pCls[pi] !== "undefined" && String(pCls[pi]).trim() !== ""
                            ? String(pCls[pi])
                            : null;
                    if (clsStr !== null) {
                        hasPredClass = true;
                    }
                    var confVal = pi < pConf.length ? toFinite(pConf[pi]) : null;
                    if (confVal !== null) {
                        hasConfidence = true;
                    }
                    var isOodFlag = pi < pOod.length ? toBoolFlag(pOod[pi]) : false;
                    if (isOodFlag) {
                        computedOod += 1;
                    }
                    extPts.push({
                        x: pvx,
                        y: pvy,
                        sampleLabel:
                            pi < pLbl.length && pLbl[pi] !== null && typeof pLbl[pi] !== "undefined"
                                ? String(pLbl[pi])
                                : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.sample_fallback", { index: pi + 1 }),
                        predClass: clsStr,
                        confidence: confVal,
                        agreementPct: pi < pAgr.length ? toFinite(pAgr[pi]) : null,
                        isOod: isOodFlag,
                        mahalanobisSq: pi < pMah.length ? toFinite(pMah[pi]) : null,
                    });
                }
            }
            if (trainPts.length === 0 && extPts.length === 0) {
                return null;
            }
            var extCount = toFinite(raw.externalCount);
            if (extCount === null) {
                extCount = extPts.length;
            }
            var oodCount = toFinite(raw.oodCount);
            if (oodCount === null) {
                oodCount = computedOod;
            }
            var oodPct = toFinite(raw.oodPct);
            if (oodPct === null && extCount > 0) {
                oodPct = (oodCount / extCount) * 100;
            }
            var drift = raw.driftLevel ? String(raw.driftLevel).toLowerCase() : "";
            if (drift !== "low" && drift !== "moderate" && drift !== "high") {
                var pctVal = oodPct !== null ? oodPct : 0;
                drift = pctVal > 25 ? "high" : (pctVal >= 10 ? "moderate" : "low");
            }
            return {
                method: raw.method ? String(raw.method).toUpperCase() : "PCA",
                featuresUsed: toFinite(raw.featuresUsed),
                pc1VarPct: toFinite(raw.pc1VarPct),
                pc2VarPct: toFinite(raw.pc2VarPct),
                trainCount: toFinite(raw.trainCount) !== null ? toFinite(raw.trainCount) : trainPts.length,
                externalCount: extCount,
                oodCount: oodCount,
                oodPct: oodPct !== null ? oodPct : 0,
                driftLevel: drift,
                chiSqCutoff95: toFinite(raw.chiSqCutoff95),
                ellipse: ellipseCoords,
                trainPoints: trainPts,
                externalPoints: extPts,
                hasPredClass: hasPredClass && this.isClassification,
                hasConfidence: hasConfidence && this.isClassification,
            };
        },
        hasDomainProjection() {
            return Boolean(this.normalizedDomainProjection);
        },
        domainColorOptions: function () {
            var dp = this.normalizedDomainProjection;
            var opts = [];
            if (dp && dp.hasPredClass) {
                opts.push({ key: "predClass", label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_color_pred_class") });
            }
            opts.push({ key: "ood", label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_color_ood") });
            if (dp && dp.hasConfidence) {
                opts.push({ key: "confidence", label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_color_confidence") });
            }
            return opts;
        },
        activeDomainColorBy() {
            var opts = this.domainColorOptions;
            for (var i = 0; i < opts.length; i++) {
                if (opts[i].key === this.domainColorBy) {
                    return this.domainColorBy;
                }
            }
            return opts.length > 0 ? opts[0].key : "ood";
        },
        domainDriftBannerText: function () {
            var dp = this.normalizedDomainProjection;
            if (!dp) {
                return "";
            }
            var summary = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_summary", {
                ood: this.formatCount(dp.oodCount),
                total: this.formatCount(dp.externalCount),
                pct: dp.oodPct.toFixed(1)
            });
            if (dp.driftLevel === "low") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_low", { summary: summary });
            }
            if (dp.driftLevel === "moderate") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_moderate", { summary: summary });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_high", { summary: summary });
        },
        domainPanelSubtitle: function () {
            var dp = this.normalizedDomainProjection;
            if (!dp) {
                return "";
            }
            var parts = [
                this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_sub_method", { method: dp.method })
            ];
            if (dp.featuresUsed !== null) {
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_sub_features", { count: this.formatCount(dp.featuresUsed) }));
            }
            if (dp.chiSqCutoff95 !== null) {
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_sub_cutoff", { value: dp.chiSqCutoff95.toFixed(2) }));
            }
            return parts.join(" \u00b7 ");
        },
        cmFigureSignature() {
            var opt = this.activeCmOption;
            var cmKey = opt ? opt.key : "cm";
            var thrTag = this.isBinaryThresholdAvailable && this.liveThresholdStats ? "_t" + Math.round(this.decisionThreshold * 100) : "";
            return this.buildFigureSignature("confusion_matrix", cmKey + thrTag);
        },
        histFigureSignature() {
            var kind = this.regressionScatterData
                ? "obs_vs_pred"
                : (this.survivalKmData ? "kaplan_meier" : "prob_histogram");
            return this.buildFigureSignature("distribution", kind);
        },
        rocFigureSignature() {
            var thrTag = this.isBinaryThresholdAvailable && this.liveThresholdStats ? "_t" + Math.round(this.decisionThreshold * 100) : "";
            return this.buildFigureSignature("external_roc", "curves" + thrTag);
        },
        calibFigureSignature() {
            return this.buildFigureSignature("calibration", "reliability");
        },
        domainFigureSignature() {
            return this.buildFigureSignature("domain_pca", this.activeDomainColorBy);
        },
        normalizedHistogram() {
            if (!this.inferenceResult || !this.isClassification) {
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
                    name: String(s.name || this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.class_fallback", { index: i + 1 })),
                    counts: counts
                });
            }
            if (series.length === 0) {
                return null;
            }
            return {
                mode: h.mode || "binary",
                source: h.source ? String(h.source) : "",
                scoreLabel: h.scoreLabel ? String(h.scoreLabel) : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.default_score_label"),
                bins: bins,
                series: series
            };
        },
        regressionScatterData() {
            if (!this.isRegression || !this.activeGroundTruthLabel || this.previewRows.length === 0) {
                return null;
            }
            var mCols = this.perModelSampleColumns;
            if (!mCols || mCols.length === 0) {
                return null;
            }
            var targetKey = mCols[0].predKey;
            var modelLabel = mCols[0].label;
            var gtCol = this.activeGroundTruthLabel;
            var points = [];
            var minVal = Infinity;
            var maxVal = -Infinity;
            for (var i = 0; i < this.previewRows.length; i++) {
                var row = this.previewRows[i];
                if (!row || typeof row !== "object") {
                    continue;
                }
                var obs = Number(row[gtCol]);
                var pred = Number(row[targetKey]);
                if (!isNaN(obs) && isFinite(obs) && !isNaN(pred) && isFinite(pred)) {
                    points.push([obs, pred]);
                    if (obs < minVal) {
                        minVal = obs;
                    }
                    if (pred < minVal) {
                        minVal = pred;
                    }
                    if (obs > maxVal) {
                        maxVal = obs;
                    }
                    if (pred > maxVal) {
                        maxVal = pred;
                    }
                }
            }
            if (points.length < 2 || !isFinite(minVal) || !isFinite(maxVal)) {
                return null;
            }
            return {
                modelLabel: modelLabel,
                gtLabel: gtCol,
                points: points,
                minVal: minVal,
                maxVal: maxVal
            };
        },
        survivalKmData() {
            if (!this.isSurvival || !this.activeGroundTruthLabel || !this.activeSurvivalTimeLabel || this.previewRows.length === 0) {
                return null;
            }
            var mCols = this.perModelSampleColumns;
            if (!mCols || mCols.length === 0) {
                return null;
            }
            var firstCol = mCols[0];
            var riskKey = firstCol.riskGroupKey || (firstCol.predKey.replace(/_(?:pred|risk_score)$/, "") + "_risk_group");
            var gtCol = this.activeGroundTruthLabel;
            var timeCol = this.activeSurvivalTimeLabel;
            var lowRecords = [];
            var highRecords = [];
            var rawNumeric = [];
            for (var i = 0; i < this.previewRows.length; i++) {
                var row = this.previewRows[i];
                if (!row || typeof row !== "object") {
                    continue;
                }
                var t = Number(row[timeCol]);
                var ev = Number(row[gtCol]);
                if (isNaN(t) || !isFinite(t) || t < 0 || isNaN(ev)) {
                    continue;
                }
                var evBin = ev >= 1 ? 1 : 0;
                var grpVal = row[riskKey] !== undefined && row[riskKey] !== null ? String(row[riskKey]).toLowerCase() : "";
                rawNumeric.push({ t: t, ev: evBin, grp: grpVal, score: Number(row[firstCol.predKey]) });
            }
            if (rawNumeric.length < 4) {
                return null;
            }
            var hasExplicitGroup = rawNumeric.some(function(r) {
                return r.grp.indexOf("low") !== -1 || r.grp.indexOf("high") !== -1;
            });
            var medianCutoff = 0;
            if (!hasExplicitGroup) {
                var sortedScores = rawNumeric
                    .map(function(r) {
                        return r.score;
                    })
                    .filter(function(s) {
                        return !isNaN(s) && isFinite(s);
                    })
                    .sort(function(a, b) {
                        return a - b;
                    });
                if (sortedScores.length < 2) {
                    return null;
                }
                medianCutoff = sortedScores[Math.floor(sortedScores.length / 2)];
            }
            for (var j = 0; j < rawNumeric.length; j++) {
                var rec = rawNumeric[j];
                var isHigh = hasExplicitGroup ? rec.grp.indexOf("high") !== -1 : rec.score > medianCutoff;
                if (isHigh) {
                    highRecords.push(rec);
                } else {
                    lowRecords.push(rec);
                }
            }
            var computeKmCurve = function(records) {
                if (records.length === 0) {
                    return [];
                }
                var sorted = records.slice().sort(function(a, b) {
                    return a.t - b.t;
                });
                var nAtRisk = sorted.length;
                var surv = 1.0;
                var pts = [[0, 1.0]];
                var idx = 0;
                while (idx < sorted.length) {
                    var currentTime = sorted[idx].t;
                    var eventsHere = 0;
                    var totalHere = 0;
                    while (idx < sorted.length && sorted[idx].t === currentTime) {
                        totalHere += 1;
                        if (sorted[idx].ev === 1) {
                            eventsHere += 1;
                        }
                        idx += 1;
                    }
                    if (eventsHere > 0 && nAtRisk > 0) {
                        surv = surv * (1 - eventsHere / nAtRisk);
                        pts.push([Number(currentTime.toFixed(4)), Number(surv.toFixed(4))]);
                    }
                    nAtRisk -= totalHere;
                }
                var lastT = sorted[sorted.length - 1].t;
                if (pts[pts.length - 1][0] < lastT) {
                    pts.push([Number(lastT.toFixed(4)), Number(surv.toFixed(4))]);
                }
                return pts;
            };
            return {
                modelLabel: firstCol.label,
                timeLabel: timeCol,
                lowCurve: computeKmCurve(lowRecords),
                highCurve: computeKmCurve(highRecords),
                lowN: lowRecords.length,
                highN: highRecords.length
            };
        },
        hasVisualChartData() {
            return Boolean(this.normalizedHistogram || this.regressionScatterData || this.survivalKmData);
        },
        visualChartTitle: function () {
            if (this.regressionScatterData) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_title");
            }
            if (this.survivalKmData) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_title");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.conf_dist_title");
        },
        visualChartSubtitle: function () {
            if (this.regressionScatterData) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_subtitle", {
                    model: this.regressionScatterData.modelLabel
                });
            }
            if (this.survivalKmData) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_subtitle", {
                    model: this.survivalKmData.modelLabel,
                    low: this.survivalKmData.lowN,
                    high: this.survivalKmData.highN
                });
            }
            if (this.normalizedHistogram) {
                return (this.normalizedHistogram.source ? this.normalizedHistogram.source + " · " : "") + this.normalizedHistogram.scoreLabel;
            }
            return "";
        },
        perModelSampleColumns: function () {
            var self = this;
            var labelMap = this.selectedModelLabelMap;
            var predCols = this.inferenceResult ? toArr(this.inferenceResult.predictionColumns).map(String) : [];
            var isSurv = this.isSurvival;
            return this.okModels.map(function(m) {
                var safeInternal = String(m.modelInternalID || ("model_" + m.modelID)).replace(/[^A-Za-z0-9_.-]/g, "_");
                var prefix = safeInternal + "_" + m.modelID;
                var predKey = isSurv ? prefix + "_risk_score" : prefix + "_pred";
                var riskGroupKey = isSurv ? prefix + "_risk_group" : "";
                var probPrefix = prefix + "_prob_";
                var probKeys = predCols.filter(function(cn) {
                    return cn.indexOf(probPrefix) === 0;
                });
                return {
                    key: String(m.modelID),
                    label: labelMap[String(m.modelID)] || m.modelInternalID || self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.fallback_label", { id: m.modelID }),
                    predKey: predKey,
                    riskGroupKey: riskGroupKey,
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
            var isSurv = this.isSurvival;
            var isCls = !isReg && !isSurv;
            var gtCol = this.activeGroundTruthLabel;
            var out = [];

            for (var i = 0; i < raw.length; i++) {
                var r = raw[i];
                if (!r || typeof r !== "object") {
                    continue;
                }
                var rowIdx = typeof r._rowIndex !== "undefined" && r._rowIndex !== null ? r._rowIndex : i + 1;
                var sampleLabel = r._sampleLabel !== null && typeof r._sampleLabel !== "undefined" ? String(r._sampleLabel) : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.row_fallback", { index: rowIdx });
                var rawGt = typeof r._groundTruth !== "undefined" ? r._groundTruth : (gtCol && typeof r[gtCol] !== "undefined" ? r[gtCol] : null);
                var gtVal = rawGt !== null && typeof rawGt !== "undefined" && String(rawGt).trim() !== "" ? String(rawGt).trim() : null;

                var rawEnsPred = isSurv ? r.Ensemble_risk_score : r.Ensemble_pred;
                var ensPred = hasEns && rawEnsPred !== null && typeof rawEnsPred !== "undefined" && rawEnsPred !== ""
                    ? ((isReg || isSurv) ? toFinite(rawEnsPred) : String(rawEnsPred))
                    : null;
                var ensRiskGroup = hasEns && isSurv && r.Ensemble_risk_group !== null && typeof r.Ensemble_risk_group !== "undefined" && r.Ensemble_risk_group !== ""
                    ? String(r.Ensemble_risk_group)
                    : null;
                var ensConf = hasEns && isCls ? toFinite(r.Ensemble_confidence) : null;
                var ensAgree = hasEns && isCls ? toFinite(r.Ensemble_agreement_pct) : null;

                var modelPreds = {};
                var primaryPred = ensPred;
                for (var j = 0; j < mCols.length; j++) {
                    var mc = mCols[j];
                    var pv = r[mc.predKey];
                    var predNorm = pv !== null && typeof pv !== "undefined" && pv !== ""
                        ? ((isReg || isSurv) ? toFinite(pv) : String(pv))
                        : null;
                    var riskGroupNorm = isSurv && mc.riskGroupKey && r[mc.riskGroupKey] !== null && typeof r[mc.riskGroupKey] !== "undefined" && r[mc.riskGroupKey] !== ""
                        ? String(r[mc.riskGroupKey])
                        : null;
                    if (primaryPred === null && predNorm !== null) {
                        primaryPred = predNorm;
                    }
                    var topProb = null;
                    if (isCls && predNorm !== null) {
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
                        riskGroup: riskGroupNorm,
                        prob: topProb,
                    };
                }

                var isMatch = null;
                if (isCls && gtVal !== null && primaryPred !== null) {
                    isMatch = gtVal.toLowerCase() === String(primaryPred).trim().toLowerCase();
                }

                out.push({
                    rowIndex: rowIdx,
                    rowIndexStr: String(rowIdx),
                    sampleLabel: sampleLabel,
                    sampleLabelLower: sampleLabel.toLowerCase(),
                    groundTruth: gtVal,
                    ensemblePred: ensPred,
                    ensembleRiskGroup: ensRiskGroup,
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
        matchFilterTabs: function () {
            return [
                { key: "all", label: this.$t("globals.common.all") },
                { key: "correct", label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.filter_correct") },
                { key: "mismatch", label: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.samples.filter_mismatch") },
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
                this.disposeAllCharts();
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
                this.decisionThreshold = 0.5;
                this.disposeAllCharts();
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
        selectedCmKey() {
            if (this.resultsActiveTab === "roc_calib" && this.normalizedRocCurves) {
                var self = this;
                this.$nextTick(function () {
                    self.renderRocChart(true);
                });
            }
        },
    },
    methods: {
        formatBatchMethod: function (method) {
            if (!method) {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.batch_banner.default_method");
            }
            return translateBatchMethod(method);
        },
        formatBatchPolicy: function (policy) {
            return translateBatchPolicy(policy || "unseen_passthrough");
        },
        formatDriftLevel: function (level) {
            if (level === "low") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_level_low");
            }
            if (level === "moderate") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_level_moderate");
            }
            if (level === "high") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_drift_level_high");
            }
            return level ? String(level) : "";
        },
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
                self.renderActiveTabCharts();
            });
        },
        handleDialogClose() {
            this.cancelAllRequests();
            this.disposeAllCharts();
            this.$emit("update:visible", false);
        },
        cancelAllRequests() {
            if (this._filesCancelSource) {
                this._filesCancelSource.cancel("Dialog closed");
                this._filesCancelSource = null;
            }
            if (this._uploadCancelSource) {
                this._uploadCancelSource.cancel("Dialog closed");
                this._uploadCancelSource = null;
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
            this._dragDepth = 0;
            this.inlineDragOver = false;
            this.inlineUploading = false;
            this.inlineUploadPct = 0;
            this.filesLoading = false;
            this.preflightLoading = false;
            this.inferenceLoading = false;
            this.savingToWorkspace = false;
        },
        upsertWorkspaceCsvEntry(entry) {
            if (!entry || !entry.id) {
                return;
            }
            var exists = this.workspaceCsvFiles.some(function (item) {
                return String(item.id) === String(entry.id);
            });
            if (!exists) {
                this.workspaceCsvFiles = [entry].concat(this.workspaceCsvFiles);
            }
        },
        loadWorkspaceCsvFiles(ensureEntry) {
            if (this._filesCancelSource) {
                this._filesCancelSource.cancel("Superseded file list request");
            }
            var source = axios.CancelToken.source();
            this._filesCancelSource = source;
            this.filesLoading = true;
            this.filesError = "";
            var self = this;
            var fallbackEntry = ensureEntry && ensureEntry.id ? ensureEntry : null;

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
                        var hasFallback = false;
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
                            if (fallbackEntry && String(fallbackEntry.id) === String(id)) {
                                hasFallback = true;
                            }
                            csvs.push({
                                id: id,
                                displayName: fullName,
                                sizeText: formatFileSize(item.size),
                                dateText: dateText,
                            });
                        }
                        if (fallbackEntry && !hasFallback) {
                            csvs.unshift(fallbackEntry);
                        }
                        self.workspaceCsvFiles = csvs;
                        if (csvs.length === 0) {
                            self.filesError = self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.no_csv_files");
                        }
                    } else if (!fallbackEntry) {
                        self.filesError = self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.load_files_failed");
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self._filesCancelSource = null;
                    self.filesLoading = false;
                    if (!fallbackEntry) {
                        self.filesError = self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.fetch_files_failed");
                    }
                });
        },
        triggerInlineCsvPicker() {
            if (this.inlineUploading) {
                return;
            }
            if (this.checkDemoServer()) {
                return;
            }
            var input = this.$refs.inlineCsvInput;
            if (input && typeof input.click === "function") {
                input.click();
            }
        },
        handleInlineDragEnter() {
            if (this.inlineUploading || this.isDemoServerMode) {
                return;
            }
            this._dragDepth = (this._dragDepth || 0) + 1;
            this.inlineDragOver = true;
        },
        handleInlineDragOver(evt) {
            if (this.inlineUploading || this.isDemoServerMode) {
                return;
            }
            if (evt && evt.dataTransfer) {
                evt.dataTransfer.dropEffect = "copy";
            }
            this.inlineDragOver = true;
        },
        handleInlineDragLeave() {
            this._dragDepth = Math.max(0, (this._dragDepth || 1) - 1);
            if (this._dragDepth === 0) {
                this.inlineDragOver = false;
            }
        },
        handleInlineDrop(evt) {
            this._dragDepth = 0;
            this.inlineDragOver = false;
            if (this.inlineUploading) {
                return;
            }
            if (this.checkDemoServer()) {
                return;
            }
            var files = evt && evt.dataTransfer && evt.dataTransfer.files;
            if (!files || files.length === 0) {
                return;
            }
            this.uploadInlineCsvFile(files[0]);
        },
        handleInlineCsvInputChange(evt) {
            var input = evt && evt.target ? evt.target : this.$refs.inlineCsvInput;
            var file = input && input.files && input.files.length > 0 ? input.files[0] : null;
            if (input) {
                input.value = "";
            }
            if (!file) {
                return;
            }
            this.uploadInlineCsvFile(file);
        },
        cancelInlineUpload() {
            if (this._uploadCancelSource) {
                this._uploadCancelSource.cancel("Upload canceled by user");
                this._uploadCancelSource = null;
            }
            this.inlineUploading = false;
            this.inlineUploadPct = 0;
            this.inlineUploadFilename = "";
            this.$message.info(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_canceled"));
        },
        uploadInlineCsvFile: function (file) {
            this.inlineUploadError = "";
            if (this.checkDemoServer()) {
                return;
            }
            if (!file || !file.name) {
                this.inlineUploadError = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.select_valid_csv");
                return;
            }
            if (!/\.csv$/i.test(String(file.name))) {
                this.inlineUploadError = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.only_csv_supported", { filename: file.name });
                return;
            }
            if (typeof file.size === "number" && file.size <= 0) {
                this.inlineUploadError = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.file_empty", { filename: file.name });
                return;
            }
            if (this._uploadCancelSource) {
                this._uploadCancelSource.cancel("Superseded CSV upload");
            }
            var source = axios.CancelToken.source();
            this._uploadCancelSource = source;
            var seq = (this._uploadSeq || 0) + 1;
            this._uploadSeq = seq;

            this.inlineUploading = true;
            this.inlineUploadPct = 5;
            this.inlineUploadFilename = String(file.name);

            var backendBase = this.$store.getters.user_settings_server_address_backend || "";
            var uploadUrl = backendBase + "/backend/system/filesystem/upload";
            var formData = new FormData();
            formData.append("file", file);
            var self = this;

            axios
                .post(uploadUrl, formData, {
                    headers: {
                        "X-Token": this.$store.getters.auth_token || "",
                        "U-Path": "uploads",
                    },
                    cancelToken: source.token,
                    timeout: 300000,
                    onUploadProgress: function (progressEvent) {
                        if (seq !== self._uploadSeq) {
                            return;
                        }
                        if (progressEvent && progressEvent.total > 0) {
                            var pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                            self.inlineUploadPct = Math.max(5, Math.min(99, pct));
                        }
                    },
                })
                .then(function (response) {
                    if (seq !== self._uploadSeq) {
                        return;
                    }
                    self._uploadCancelSource = null;
                    self.inlineUploadPct = 100;
                    self.inlineUploading = false;
                    self.inlineUploadFilename = "";

                    var parsed = parseUploadResponseData(response ? response.data : null);
                    if (parsed && parsed.success === true && parsed.message && typeof parsed.message === "object") {
                        var info = parsed.message;
                        var newFileId = parseInt(info.id, 10);
                        if (!isFinite(newFileId) || newFileId <= 0) {
                            self.inlineUploadError = self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_missing_id");
                            return;
                        }
                        var rawDisp = String(info.display_filename || info.filename || file.name);
                        var rawExt = String(info.extension || ".csv").replace(/^\./, "");
                        var fullName = /\.csv$/i.test(rawDisp) ? rawDisp : rawDisp + "." + (rawExt || "csv");
                        var optimisticEntry = {
                            id: newFileId,
                            displayName: fullName,
                            sizeText: formatFileSize(info.size != null ? info.size : file.size),
                            dateText: new Date().toISOString().slice(0, 10),
                        };
                        self.filesError = "";
                        self.inlineUploadError = "";
                        self.upsertWorkspaceCsvEntry(optimisticEntry);
                        self.targetFileID = newFileId;
                        self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_success_checking", { filename: fullName }));
                        self.loadWorkspaceCsvFiles(optimisticEntry);
                        self.handleTargetFileChange(newFileId);
                    } else {
                        self.inlineUploadError = formatUploadServerError(parsed ? parsed.message : null);
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._uploadSeq) {
                        return;
                    }
                    self._uploadCancelSource = null;
                    self.inlineUploading = false;
                    self.inlineUploadPct = 0;
                    self.inlineUploadFilename = "";
                    var respParsed = parseUploadResponseData(error && error.response ? error.response.data : null);
                    self.inlineUploadError = respParsed && respParsed.message
                        ? formatUploadServerError(respParsed.message)
                        : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.upload_failed");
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
            this.selectedSurvivalTimeColumn = "__none__";
            this.inferenceResult = null;
            this.inferenceError = "";
            this.decisionThreshold = 0.5;
            this.savedWorkspaceFileName = "";
            this.disposeAllCharts();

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
        runPreflight: function (fileId) {
            if (!fileId || this.selectedModelIds.length === 0) {
                this.preflightError = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.select_model_before_preflight");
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
                    dryRun: true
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
                        var detectedSurv = msg.preflight.detectedSurvivalTimeColumn;
                        self.selectedSurvivalTimeColumn = detectedSurv ? String(detectedSurv) : "__none__";
                    } else {
                        self.preflightError = typeof msg === "string" ? msg : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.preflight_failed");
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
                            : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.preflight_incomplete");
                    self.preflightError = errMsg;
                });
        },
        cancelInference: function () {
            if (this._inferenceCancelSource) {
                this._inferenceCancelSource.cancel("Canceled by user");
                this._inferenceCancelSource = null;
            }
            this.inferenceLoading = false;
            this.$message.info(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.inference_canceled"));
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
            var payload = {
                resampleID: this.resampleId,
                modelsIDs: this.selectedModelIds,
                targetFileID: this.targetFileID,
                dryRun: false,
                imputeMissingColumns: Boolean(this.imputeMissingColumns),
                groundTruthColumn: this.selectedGroundTruthColumn || "__none__",
                survivalTimeColumn: this.isSurvival ? (this.selectedSurvivalTimeColumn || "__none__") : "__none__"
            };
            predictOnCohort(
                payload,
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
                            self.inferenceError = self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.blocked_missing_features");
                            return;
                        }
                        self.disposeAllCharts();
                        self.decisionThreshold = 0.5;
                        self.inferenceResult = data.message;
                        self.resultsActiveTab = "summary";
                        if (self.confusionMatrixOptions.length > 0) {
                            self.selectedCmKey = self.confusionMatrixOptions[0].key;
                        } else {
                            self.selectedCmKey = "";
                        }
                        if (self.normalizedDomainProjection && !self.normalizedDomainProjection.hasPredClass) {
                            self.domainColorBy = "ood";
                        } else {
                            self.domainColorBy = "predClass";
                        }
                        self.syncValidationSession();
                        self.$nextTick(function () {
                            self.renderActiveTabCharts();
                        });
                        self.$emit("prediction-complete", data.message);
                        var okCnt = self.okModels.length;
                        if (okCnt > 0) {
                            self.$message.success(
                                self.$tc("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.predicted_success", okCnt, {
                                    rows: self.formatCount(data.message.totalPredictedRows),
                                    count: okCnt
                                })
                            );
                        } else {
                            self.$message.warning(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.all_models_failed"));
                        }
                    } else {
                        self.inferenceError = data && typeof data.message === "string" ? data.message : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.inference_failed");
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
                            : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.inference_timeout");
                    self.inferenceError = errMsg;
                });
        },
        formatCutoffTooltip: function (val) {
            var n = toFinite(val);
            return n !== null ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.threshold.slider_tooltip", { value: n.toFixed(2) }) : "";
        },
        handleDecisionThresholdInput() {
            if (this.resultsActiveTab === "roc_calib" && this._chartSlots && this._chartSlots.roc && this._chartSlots.roc.chart) {
                this.renderRocChart(true);
            }
        },
        handleDecisionThresholdCommit() {
            this.handleDecisionThresholdInput();
            this.syncValidationSession();
        },
        applyDecisionThreshold(val) {
            var clamped = clampThresholdStep(val);
            if (clamped === null) {
                return;
            }
            this.decisionThreshold = clamped;
            this.handleDecisionThresholdCommit();
        },
        resetDecisionThreshold() {
            this.applyDecisionThreshold(0.5);
        },
        setDomainColorBy(modeKey) {
            if (this.domainColorBy === modeKey) {
                return;
            }
            this.domainColorBy = modeKey;
            var self = this;
            this.$nextTick(function () {
                self.renderDomainChart(true);
            });
        },
        handleExplainTopDrivers() {
            this.$emit("explain-features", {
                features: [],
                source: "external-validation",
            });
        },
        buildValidationMetricsCsv() {
            var rows = this.comparisonRows;
            if (!rows || rows.length === 0) {
                return "";
            }
            var calib = this.normalizedCalibrationCurve;
            var dp = this.normalizedDomainProjection;
            var cutoffVal = this.isBinaryThresholdAvailable ? this.decisionThreshold.toFixed(2) : "";
            var brierStr = calib && calib.brierScore !== null ? calib.brierScore.toFixed(4) : "";
            var eceStr = calib && calib.ece !== null ? calib.ece.toFixed(4) : "";
            var oodStr = dp && dp.oodPct !== null ? dp.oodPct.toFixed(2) : "";
            var driftStr = dp ? dp.driftLevel : "";
            var lines = [];
            var i;
            var r;
            var m;

            if (this.isSurvival) {
                lines.push("model_key,model_name,model_id,is_ensemble,status,evaluated_rows,mean_risk,sd_risk,c_index,log_rank_p_value,hazard_ratio,hr_lower95,hr_upper95,ood_pct,drift_level");
                for (i = 0; i < rows.length; i++) {
                    r = rows[i];
                    m = r.metrics || {};
                    lines.push(
                        [
                            r.key,
                            r.displayName,
                            r.modelID,
                            r.isEnsemble ? "true" : "false",
                            r.status,
                            r.evaluatedRows,
                            r.meanPrediction,
                            r.sdPrediction,
                            m.cIndex,
                            m.logRankPValue,
                            m.hazardRatio,
                            m.hrLower95,
                            m.hrUpper95,
                            oodStr,
                            driftStr,
                        ]
                            .map(csvEscapeCell)
                            .join(",")
                    );
                }
            } else if (this.isRegression) {
                lines.push("model_key,model_name,model_id,is_ensemble,status,evaluated_rows,mean_prediction,sd_prediction,rmse,rsquared,mae,pearson_r,spearman_rho,ood_pct,drift_level");
                for (i = 0; i < rows.length; i++) {
                    r = rows[i];
                    m = r.metrics || {};
                    lines.push(
                        [
                            r.key,
                            r.displayName,
                            r.modelID,
                            r.isEnsemble ? "true" : "false",
                            r.status,
                            r.evaluatedRows,
                            r.meanPrediction,
                            r.sdPrediction,
                            m.rmse,
                            m.rsquared,
                            m.mae,
                            m.pearsonR,
                            m.spearmanRho,
                            oodStr,
                            driftStr,
                        ]
                            .map(csvEscapeCell)
                            .join(",")
                    );
                }
            } else {
                lines.push("model_key,model_name,model_id,is_ensemble,status,evaluated_rows,mean_confidence,auroc,delong_ci_lower95,delong_ci_upper95,accuracy,balanced_accuracy,chance_p_value,kappa,sensitivity,specificity,f1,active_cutoff,brier_score,ece,ood_pct,drift_level");
                var activeKey = this.activeCmOption ? this.activeCmOption.key : "";
                var liveSt = this.isBinaryThresholdAvailable && this.isCustomThreshold ? this.liveThresholdStats : null;
                for (i = 0; i < rows.length; i++) {
                    r = rows[i];
                    m = r.metrics || {};
                    var ci = r.delongCI || m.delongCI || null;
                    var useLive = Boolean(liveSt && r.key === activeKey);
                    lines.push(
                        [
                            r.key,
                            r.displayName,
                            r.modelID,
                            r.isEnsemble ? "true" : "false",
                            r.status,
                            r.evaluatedRows,
                            r.meanConfidence,
                            m.auroc,
                            ci ? (ci.lower95 != null ? ci.lower95 : ci.ciLower) : "",
                            ci ? (ci.upper95 != null ? ci.upper95 : ci.ciUpper) : "",
                            useLive ? liveSt.accuracy : m.accuracy,
                            useLive ? liveSt.balancedAccuracy : m.balancedAccuracy,
                            this.getRowChanceP(r),
                            m.kappa,
                            useLive ? liveSt.sensitivity : m.sensitivity,
                            useLive ? liveSt.specificity : m.specificity,
                            useLive ? liveSt.f1 : m.f1,
                            useLive ? cutoffVal : (this.isBinaryThresholdAvailable ? "0.50" : ""),
                            brierStr,
                            eceStr,
                            oodStr,
                            driftStr,
                        ]
                            .map(csvEscapeCell)
                            .join(",")
                    );
                }
            }
            return lines.join("\n") + "\n";
        },
        syncValidationSession() {
            var res = this.inferenceResult;
            if (!res) {
                return;
            }
            var pf = res.preflight || this.preflightData || null;
            var metrics = this.headlineEvalMetrics || {};
            var calib = this.normalizedCalibrationCurve;
            var dp = this.normalizedDomainProjection;
            var ensDelong =
                (this.hasEnsemble && this.ensembleSummary && (this.ensembleSummary.delongCI || (this.ensembleSummary.metrics && this.ensembleSummary.metrics.delongCI))) ||
                metrics.delongCI ||
                null;
            var liveSt = this.isBinaryThresholdAvailable ? this.liveThresholdStats : null;

            try {
                if (typeof updateValidationStage === "function") {
                    updateValidationStage({
                        queueId: this.queueId || null,
                        resampleId: this.resampleId || null,
                        targetFileId: this.targetFileID || null,
                        targetFileName: this.activeTargetDisplayName,
                        totalRows: toFinite(res.totalPredictedRows) || 0,
                        evaluatedRows: this.headlineEvalTarget ? (Number(this.headlineEvalTarget.evaluatedRows) || 0) : 0,
                        groundTruthColumn: this.activeGroundTruthLabel || null,
                        hasGroundTruth: Boolean(this.activeGroundTruthLabel && this.hasGroundTruthMetrics),
                        isBlind: !this.activeGroundTruthLabel,
                        problemType: this.isSurvival ? "survival" : (this.isRegression ? "regression" : "classification"),
                        ensembleMethod: this.hasEnsemble && this.ensembleSummary && this.ensembleSummary.method
                            ? String(this.ensembleSummary.method)
                            : (this.okModels.length === 1 ? "single_model" : ""),
                        modelsCount: this.okModels.length,
                        matchedFeaturesCount: pf ? (toFinite(pf.matchedFeaturesCount) || 0) : 0,
                        requiredFeaturesCount: pf ? (toFinite(pf.requiredFeaturesCount) || 0) : 0,
                        matchPct: pf ? toFinite(pf.matchPct) : null,
                        ensembleAuroc: toFinite(metrics.auroc),
                        delongCI: ensDelong,
                        accuracy: liveSt ? liveSt.accuracy : toFinite(metrics.accuracy),
                        balancedAccuracy: liveSt ? liveSt.balancedAccuracy : toFinite(metrics.balancedAccuracy),
                        sensitivity: liveSt ? liveSt.sensitivity : toFinite(metrics.sensitivity),
                        specificity: liveSt ? liveSt.specificity : toFinite(metrics.specificity),
                        decisionThreshold: this.isBinaryThresholdAvailable ? Number(this.decisionThreshold.toFixed(2)) : 0.5,
                        brierScore: calib ? calib.brierScore : null,
                        ece: calib ? calib.ece : null,
                        oodCount: dp ? dp.oodCount : null,
                        oodPct: dp ? dp.oodPct : null,
                        driftLevel: dp ? dp.driftLevel : "",
                        saveDatasetHash: res.saveDatasetHash || "",
                    });
                }
            } catch (e) {
                // Keep validation UI non-blocking if sessionStorage is unavailable
            }

            try {
                var csvContent = this.buildValidationMetricsCsv();
                if (csvContent && typeof setSessionArtifact === "function") {
                    setSessionArtifact("external_validation_metrics", {
                        filename: "external_validation_metrics.csv",
                        content: csvContent,
                        mimeType: "text/csv;charset=utf-8",
                    });
                }
            } catch (e2) {
                // Non-blocking artifact sync
            }
        },
        buildFigureSignature(panelKey, variant) {
            var hashPart =
                this.inferenceResult && this.inferenceResult.saveDatasetHash
                    ? String(this.inferenceResult.saveDatasetHash)
                    : String(this.targetFileID || "cohort") + "_" + this.selectedModelIds.join("-");
            return "val:" + hashPart + ":" + panelKey + ":" + (variant || "default");
        },
        isPanelPinned(sig) {
            // Track reactive updates emitted by subscribeFigurePack
            var tick = this.figurePackTick;
            if (tick < 0 || !sig || typeof isFigurePinned !== "function") {
                return false;
            }
            try {
                return Boolean(isFigurePinned(sig));
            } catch (e) {
                return false;
            }
        },
        toggleFigurePinWithFeedback: function (payload) {
            if (!payload || !payload.svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.render_svg_failed"));
                return;
            }
            var self = this;
            Promise.resolve(togglePinFigure(payload))
                .then(function (res) {
                    self.figurePackTick += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.pinned_success", { title: payload.title }));
                    } else {
                        self.$message.info(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.removed_info", { title: payload.title }));
                    }
                })
                .catch(function () {
                    self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.update_failed"));
                });
        },
        buildConfusionMatrixSvg: function () {
            var cm = this.activeConfusionMatrix;
            if (!cm) {
                return "";
            }
            var opt = this.activeCmOption;
            var modelLabel = opt ? opt.label : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.generic_label");
            var cutoffBadge = "";
            var metricsSummary = "";
            if (this.isBinaryThresholdAvailable && this.liveThresholdStats) {
                var st = this.liveThresholdStats;
                cutoffBadge = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_cutoff_badge", {
                    threshold: this.decisionThreshold.toFixed(2)
                });
                metricsSummary = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_metrics_summary", {
                    positive: this.thresholdPositiveClassLabel,
                    acc: this.formatMetricPct(st.accuracy),
                    balAcc: this.formatMetricPct(st.balancedAccuracy),
                    sens: this.formatMetricPct(st.sensitivity),
                    spec: this.formatMetricPct(st.specificity),
                    ppv: this.formatMetricPct(st.ppv),
                    f1: this.formatMetricDecimal(st.f1)
                });
            }
            return buildStandaloneConfusionMatrixSvg({
                cm: cm,
                title: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.confusion_matrix.svg_export_title"),
                modelLabel: modelLabel,
                cohortName: this.activeTargetDisplayName,
                cutoffBadge: cutoffBadge,
                isCustomCutoff: this.isCustomThreshold,
                metricsSummary: metricsSummary,
            });
        },
        handleDownloadConfusionMatrixSvg: function () {
            var svgText = this.buildConfusionMatrixSvg();
            if (!svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.cm_svg_unavailable"));
                return;
            }
            var opt = this.activeCmOption;
            var modelSlug = sanitizeFilenameBase(opt ? opt.label : "model", "model");
            var thrSlug = this.isBinaryThresholdAvailable && this.liveThresholdStats ? "_t" + Math.round(this.decisionThreshold * 100) : "";
            var filename = sanitizeFilenameBase(this.activeTargetDisplayName, "cohort") + "_confusion_matrix_" + modelSlug + thrSlug + ".svg";
            downloadTextBlob(svgText, filename, "image/svg+xml;charset=utf-8");
        },
        handlePinConfusionMatrix: function () {
            var svgText = this.buildConfusionMatrixSvg();
            var opt = this.activeCmOption;
            var modelLabel = opt ? opt.label : this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.models.generic_label");
            var cutoffNote = this.isBinaryThresholdAvailable && this.liveThresholdStats
                ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.cm_cutoff_note", { threshold: this.decisionThreshold.toFixed(2) })
                : "";
            var truthPart = this.activeGroundTruthLabel
                ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.cm_caption_truth", { column: this.activeGroundTruthLabel })
                : "";
            var cutoffPart = cutoffNote
                ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.cm_caption_cutoff", { cutoff: cutoffNote })
                : "";
            this.toggleFigurePinWithFeedback({
                signature: this.cmFigureSignature,
                stage: "validation",
                title: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.cm_title"),
                subtitle: modelLabel + (cutoffNote ? " \u00b7 " + cutoffNote : ""),
                slug: "external_confusion_matrix_" + sanitizeFilenameBase(modelLabel, "model"),
                svgText: svgText,
                pngBase64: null,
                caption: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.cm_caption", {
                    cohort: this.activeTargetDisplayName,
                    model: modelLabel,
                    truthPart: truthPart,
                    cutoffPart: cutoffPart
                }),
                meta: {
                    targetFileName: this.activeTargetDisplayName,
                    modelKey: opt ? opt.key : null,
                    decisionThreshold: this.isBinaryThresholdAvailable ? Number(this.decisionThreshold.toFixed(2)) : 0.5,
                    groundTruthColumn: this.activeGroundTruthLabel || null,
                },
            });
        },
        exportOptionAsSvg(option, width, height) {
            if (!option) {
                return "";
            }
            try {
                var rawSvg = renderEchartsOptionToSvg(echarts, option, width || 860, height || 480);
                return ensureSvgFooter(rawSvg);
            } catch (e) {
                return "";
            }
        },
        handleDownloadHistSvg: function () {
            var opt = this.buildHistChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 860, 480);
            if (!svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.chart_svg_failed"));
                return;
            }
            var suffix = this.regressionScatterData
                ? "obs_vs_pred"
                : (this.survivalKmData ? "kaplan_meier" : "confidence_distribution");
            var filename = sanitizeFilenameBase(this.activeTargetDisplayName, "cohort") + "_" + suffix + ".svg";
            downloadTextBlob(svgText, filename, "image/svg+xml;charset=utf-8");
        },
        handlePinHistFigure: function () {
            var opt = this.buildHistChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 860, 480);
            var slug = this.regressionScatterData
                ? "external_obs_vs_pred"
                : (this.survivalKmData ? "external_kaplan_meier" : "external_confidence_dist");
            this.toggleFigurePinWithFeedback({
                signature: this.histFigureSignature,
                stage: "validation",
                title: this.visualChartTitle,
                subtitle: this.visualChartSubtitle,
                slug: slug,
                svgText: svgText,
                pngBase64: null,
                caption: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.hist_caption", {
                    title: this.visualChartTitle,
                    cohort: this.activeTargetDisplayName,
                    subtitle: this.visualChartSubtitle
                }),
                meta: {
                    targetFileName: this.activeTargetDisplayName,
                    groundTruthColumn: this.activeGroundTruthLabel || null,
                },
            });
        },
        handleDownloadRocSvg: function () {
            var opt = this.buildRocChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 820, 560);
            if (!svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.roc_svg_failed"));
                return;
            }
            var filename = sanitizeFilenameBase(this.activeTargetDisplayName, "cohort") + "_external_roc.svg";
            downloadTextBlob(svgText, filename, "image/svg+xml;charset=utf-8");
        },
        handlePinRocFigure: function () {
            var opt = this.buildRocChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 820, 560);
            var primary = this.primaryRocCurve;
            var aucNote = primary && primary.auc !== null ? "AUROC " + primary.auc.toFixed(3) : this.rocPanelSubtitle;
            var ciPart = primary && primary.delongCI
                ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.roc_caption_ci", { range: this.formatCiRange(primary.delongCI) })
                : "";
            var primaryPart = primary && primary.auc !== null
                ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.roc_caption_primary", {
                    label: primary.label,
                    auc: primary.auc.toFixed(3),
                    ciPart: ciPart
                })
                : "";
            this.toggleFigurePinWithFeedback({
                signature: this.rocFigureSignature,
                stage: "validation",
                title: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_title"),
                subtitle: aucNote + (primary && primary.delongCI ? " \u00b7 " + this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.ci_95_inline", { range: this.formatCiRange(primary.delongCI) }) : ""),
                slug: "external_roc_curve",
                svgText: svgText,
                pngBase64: null,
                caption: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.roc_caption", {
                    cohort: this.activeTargetDisplayName,
                    subtitle: this.rocPanelSubtitle,
                    primaryPart: primaryPart
                }),
                meta: {
                    targetFileName: this.activeTargetDisplayName,
                    decisionThreshold: this.isBinaryThresholdAvailable ? Number(this.decisionThreshold.toFixed(2)) : 0.5,
                    auroc: primary ? primary.auc : null,
                },
            });
        },
        handleDownloadCalibSvg: function () {
            var opt = this.buildCalibChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 820, 540);
            if (!svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.calib_svg_failed"));
                return;
            }
            var filename = sanitizeFilenameBase(this.activeTargetDisplayName, "cohort") + "_calibration_curve.svg";
            downloadTextBlob(svgText, filename, "image/svg+xml;charset=utf-8");
        },
        handlePinCalibFigure: function () {
            var opt = this.buildCalibChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 820, 540);
            var cc = this.normalizedCalibrationCurve;
            var metricBits = [];
            if (cc && cc.brierScore !== null) {
                metricBits.push(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_brier_chip", { value: cc.brierScore.toFixed(3) }));
            }
            if (cc && cc.ece !== null) {
                metricBits.push(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_ece_chip", { value: cc.ece.toFixed(3) }));
            }
            this.toggleFigurePinWithFeedback({
                signature: this.calibFigureSignature,
                stage: "validation",
                title: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_title"),
                subtitle: metricBits.length > 0 ? metricBits.join(" \u00b7 ") : this.calibPanelSubtitle,
                slug: "external_calibration_curve",
                svgText: svgText,
                pngBase64: null,
                caption: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.calib_caption", {
                    cohort: this.activeTargetDisplayName,
                    subtitle: this.calibPanelSubtitle,
                    metricsPart: metricBits.length > 0 ? "; " + metricBits.join(", ") : ""
                }),
                meta: {
                    targetFileName: this.activeTargetDisplayName,
                    brierScore: cc ? cc.brierScore : null,
                    ece: cc ? cc.ece : null,
                },
            });
        },
        handleDownloadDomainSvg: function () {
            var opt = this.buildDomainChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 900, 560);
            if (!svgText) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.domain_svg_failed"));
                return;
            }
            var filename = sanitizeFilenameBase(this.activeTargetDisplayName, "cohort") + "_domain_shift_pca.svg";
            downloadTextBlob(svgText, filename, "image/svg+xml;charset=utf-8");
        },
        handlePinDomainFigure: function () {
            var opt = this.buildDomainChartOption(true);
            var svgText = this.exportOptionAsSvg(opt, 900, 560);
            var dp = this.normalizedDomainProjection;
            this.toggleFigurePinWithFeedback({
                signature: this.domainFigureSignature,
                stage: "validation",
                title: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.domain_title"),
                subtitle: dp
                    ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.pin.domain_subtitle", {
                        pct: dp.oodPct.toFixed(1),
                        drift: this.formatDriftLevel(dp.driftLevel)
                    })
                    : "",
                slug: "external_domain_shift_pca",
                svgText: svgText,
                pngBase64: null,
                caption: this.domainDriftBannerText + " (" + this.domainPanelSubtitle + ").",
                meta: {
                    targetFileName: this.activeTargetDisplayName,
                    oodPct: dp ? dp.oodPct : null,
                    driftLevel: dp ? dp.driftLevel : null,
                    colorBy: this.activeDomainColorBy,
                },
            });
        },
        handleResultsTabClick() {
            var self = this;
            if (this._tabResizeTimer) {
                clearTimeout(this._tabResizeTimer);
                this._tabResizeTimer = null;
            }
            this.$nextTick(function () {
                self.renderActiveTabCharts();
                self._tabResizeTimer = setTimeout(function () {
                    self._tabResizeTimer = null;
                    self.resizeActiveTabCharts();
                }, 70);
            });
        },
        renderActiveTabCharts() {
            if (!this.inferenceResult) {
                return;
            }
            if (this.resultsActiveTab === "summary") {
                if (this.hasVisualChartData) {
                    this.renderHistogram();
                }
            } else if (this.resultsActiveTab === "roc_calib") {
                if (this.normalizedRocCurves) {
                    this.renderRocChart(false);
                }
                if (this.normalizedCalibrationCurve) {
                    this.renderCalibChart();
                }
            } else if (this.resultsActiveTab === "domain_shift") {
                if (this.normalizedDomainProjection) {
                    this.renderDomainChart(false);
                }
            }
        },
        resizeActiveTabCharts() {
            if (!this._chartSlots) {
                return;
            }
            var keys = [];
            if (this.resultsActiveTab === "summary") {
                keys = ["hist"];
            } else if (this.resultsActiveTab === "roc_calib") {
                keys = ["roc", "calib"];
            } else if (this.resultsActiveTab === "domain_shift") {
                keys = ["domain"];
            }
            for (var i = 0; i < keys.length; i++) {
                var slot = this._chartSlots[keys[i]];
                if (slot && slot.chart) {
                    slot.chart.resize();
                }
            }
        },
        ensureChartSlot(slotKey, canvasEl, stageEl, preferredRenderer) {
            if (!canvasEl || !this._chartSlots || !this._chartSlots[slotKey]) {
                return null;
            }
            var slot = this._chartSlots[slotKey];
            var renderer = preferredRenderer || "canvas";
            if (slot.chart && slot.renderer !== renderer) {
                this.disposeChartSlot(slotKey);
            }
            if (!slot.chart) {
                slot.chart = echarts.init(canvasEl, null, { renderer: renderer });
                slot.renderer = renderer;
                var doResize = function () {
                    if (slot.timer) {
                        clearTimeout(slot.timer);
                    }
                    slot.timer = setTimeout(function () {
                        slot.timer = null;
                        if (slot.chart) {
                            slot.chart.resize();
                        }
                    }, 80);
                };
                if (typeof window !== "undefined" && typeof window.ResizeObserver === "function" && stageEl) {
                    slot.observer = new window.ResizeObserver(doResize);
                    slot.observer.observe(stageEl);
                } else if (typeof window !== "undefined") {
                    slot.winResize = doResize;
                    window.addEventListener("resize", doResize);
                }
            }
            return slot.chart;
        },
        disposeChartSlot(slotKey) {
            if (!this._chartSlots || !this._chartSlots[slotKey]) {
                return;
            }
            var slot = this._chartSlots[slotKey];
            if (slot.timer) {
                clearTimeout(slot.timer);
                slot.timer = null;
            }
            if (slot.observer) {
                slot.observer.disconnect();
                slot.observer = null;
            }
            if (slot.winResize) {
                window.removeEventListener("resize", slot.winResize);
                slot.winResize = null;
            }
            if (slot.chart) {
                slot.chart.dispose();
                slot.chart = null;
            }
            slot.renderer = null;
        },
        disposeHistChart() {
            this.disposeChartSlot("hist");
        },
        disposeAllCharts() {
            if (this._tabResizeTimer) {
                clearTimeout(this._tabResizeTimer);
                this._tabResizeTimer = null;
            }
            this.disposeChartSlot("hist");
            this.disposeChartSlot("roc");
            this.disposeChartSlot("calib");
            this.disposeChartSlot("domain");
            this._currentHistOption = null;
        },
        buildHistChartOption: function (forExport) {
            var self = this;
            var regScatter = this.regressionScatterData;
            var kmData = this.survivalKmData;
            var hist = this.normalizedHistogram;
            var exportTitle = forExport
                ? {
                      text: this.visualChartTitle,
                      subtext: this.activeTargetDisplayName + (this.visualChartSubtitle ? " \u00b7 " + this.visualChartSubtitle : ""),
                      left: 16,
                      top: 10,
                      textStyle: { color: "#0f172a", fontSize: 14, fontWeight: 700 },
                      subtextStyle: { color: "#64748b", fontSize: 11 },
                  }
                : undefined;

            if (regScatter) {
                return {
                    animation: !forExport,
                    animationDuration: forExport ? 0 : 260,
                    backgroundColor: "#ffffff",
                    title: exportTitle,
                    grid: { left: 48, right: 20, top: forExport ? 64 : 28, bottom: 42, containLabel: true },
                    tooltip: {
                        trigger: "item",
                        confine: true,
                        formatter: function (param) {
                            if (!param || !Array.isArray(param.value)) {
                                return "";
                            }
                            return (
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_tt_observed", { value: Number(param.value[0]).toFixed(3) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_tt_predicted", { value: Number(param.value[1]).toFixed(3) }))
                            );
                        },
                    },
                    xAxis: {
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_xaxis", { label: regScatter.gtLabel }),
                        nameLocation: "middle",
                        nameGap: 26,
                        scale: true,
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    yAxis: {
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.obs_pred_yaxis"),
                        scale: true,
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    series: [
                        {
                            name: regScatter.modelLabel,
                            type: "scatter",
                            symbolSize: 8,
                            itemStyle: { color: "#4f46e5", opacity: 0.8 },
                            data: regScatter.points,
                        },
                        {
                            name: "y = x",
                            type: "line",
                            showSymbol: false,
                            lineStyle: { color: "#94a3b8", width: 1.5, type: "dashed" },
                            data: [
                                [regScatter.minVal, regScatter.minVal],
                                [regScatter.maxVal, regScatter.maxVal],
                            ],
                        },
                    ],
                };
            }

            if (kmData) {
                var kmSeries = [];
                if (kmData.lowCurve.length > 0) {
                    kmSeries.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_low_risk", { count: kmData.lowN }),
                        type: "line",
                        step: "end",
                        showSymbol: false,
                        lineStyle: { color: "#059669", width: 2 },
                        itemStyle: { color: "#059669" },
                        data: kmData.lowCurve,
                    });
                }
                if (kmData.highCurve.length > 0) {
                    kmSeries.push({
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_high_risk", { count: kmData.highN }),
                        type: "line",
                        step: "end",
                        showSymbol: false,
                        lineStyle: { color: "#dc2626", width: 2 },
                        itemStyle: { color: "#dc2626" },
                        data: kmData.highCurve,
                    });
                }
                return {
                    animation: !forExport,
                    animationDuration: forExport ? 0 : 260,
                    backgroundColor: "#ffffff",
                    title: exportTitle,
                    grid: { left: 48, right: 18, top: forExport ? 84 : 34, bottom: 42, containLabel: true },
                    legend: { top: forExport ? 54 : 4, textStyle: { color: "#475569", fontSize: 11 } },
                    tooltip: { trigger: "axis", confine: true },
                    xAxis: {
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_xaxis", { label: kmData.timeLabel }),
                        nameLocation: "middle",
                        nameGap: 26,
                        min: 0,
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    yAxis: {
                        type: "value",
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.km_yaxis"),
                        min: 0,
                        max: 1,
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    series: kmSeries,
                };
            }

            if (!hist) {
                return null;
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

            return {
                animation: !forExport,
                animationDuration: forExport ? 0 : 260,
                backgroundColor: "#ffffff",
                title: exportTitle,
                grid: {
                    left: 44,
                    right: 16,
                    top: forExport ? (hist.series.length > 1 ? 86 : 62) : (hist.series.length > 1 ? 36 : 16),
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
                              type: forExport ? "plain" : "scroll",
                              top: forExport ? 54 : 4,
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
                    name: this.$t("globals.common.samples"),
                    minInterval: 1,
                    nameTextStyle: { color: "#475569", fontSize: 11 },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                series: chartSeries,
            };
        },
        renderHistogram() {
            var el = this.$refs.histCanvas;
            var opt = this.buildHistChartOption(false);
            if (!opt || !el) {
                this.disposeHistChart();
                return;
            }
            var chart = this.ensureChartSlot("hist", el, this.$refs.histStage, "canvas");
            if (!chart) {
                return;
            }
            this._currentHistOption = opt;
            chart.setOption(opt, true);
            chart.resize();
        },
        buildRocChartOption: function (forExport, disableAnim) {
            var self = this;
            var rc = this.normalizedRocCurves;
            if (!rc || rc.curves.length === 0) {
                return null;
            }
            var primary = this.primaryRocCurve || rc.curves[0];
            var ordered = rc.curves.slice().sort(function (a, b) {
                if (a.isEnsemble && !b.isEnsemble) {
                    return 1;
                }
                if (!a.isEnsemble && b.isEnsemble) {
                    return -1;
                }
                return 0;
            });

            var legendNames = [];
            var series = [
                {
                    name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_chance_series"),
                    type: "line",
                    showSymbol: false,
                    silent: true,
                    z: 1,
                    lineStyle: { color: "#94a3b8", width: 1.4, type: "dashed" },
                    itemStyle: { color: "#94a3b8" },
                    data: [
                        [0, 0],
                        [1, 1],
                    ],
                },
            ];

            var modelColorIdx = 0;
            for (var i = 0; i < ordered.length; i++) {
                var c = ordered[i];
                var isHighlight = c.isEnsemble || ordered.length === 1;
                var isActiveSelected = primary && c.key === primary.key;
                var color = isHighlight ? "#4f46e5" : ROC_MODEL_PALETTE[modelColorIdx++ % ROC_MODEL_PALETTE.length];
                var legendLabel = c.label;
                if (c.auc !== null) {
                    if ((isHighlight || isActiveSelected) && c.delongCI) {
                        legendLabel = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_legend_with_ci", {
                            label: c.label,
                            auc: c.auc.toFixed(3),
                            ci: this.formatCiRange(c.delongCI)
                        });
                    } else {
                        legendLabel += " (" + c.auc.toFixed(3) + ")";
                    }
                }
                legendNames.push(legendLabel);
                var coords = c.points.map(function (pt) {
                    return [pt.fpr, pt.tpr, pt.thr];
                });
                series.push({
                    name: legendLabel,
                    type: "line",
                    smooth: false,
                    showSymbol: false,
                    symbol: "circle",
                    symbolSize: isHighlight ? 6 : 5,
                    z: isHighlight ? 6 : (isActiveSelected ? 5 : 3),
                    lineStyle: {
                        color: color,
                        width: isHighlight ? 3 : (isActiveSelected ? 2.2 : 1.5),
                        opacity: isHighlight ? 1 : (isActiveSelected ? 0.9 : 0.58),
                    },
                    itemStyle: {
                        color: color,
                        opacity: isHighlight ? 1 : 0.8,
                    },
                    areaStyle: isHighlight ? { color: "rgba(79, 70, 229, 0.06)" } : undefined,
                    data: coords,
                });
            }

            // Prominent diamond marker for Optimal Youden's J on primary/ensemble curve
            if (primary && primary.youdenSens !== null && primary.youdenSpec !== null) {
                var yFpr = Math.max(0, Math.min(1, 1 - primary.youdenSpec));
                var yTpr = Math.max(0, Math.min(1, primary.youdenSens));
                var yJVal = primary.youdenJ !== null ? primary.youdenJ : (yTpr - yFpr);
                var yName = primary.youdenThreshold !== null
                    ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_youden_with_thr", { threshold: primary.youdenThreshold.toFixed(2) })
                    : "Youden's J";
                legendNames.push(yName);
                series.push({
                    name: yName,
                    type: "scatter",
                    symbol: "diamond",
                    symbolSize: 13,
                    z: 9,
                    itemStyle: {
                        color: "#059669",
                        borderColor: "#ffffff",
                        borderWidth: 2,
                    },
                    data: [
                        {
                            value: [yFpr, yTpr],
                            metaKind: "youden",
                            curveLabel: primary.label,
                            threshold: primary.youdenThreshold,
                            sens: yTpr,
                            spec: primary.youdenSpec,
                            youdenJ: yJVal,
                        },
                    ],
                });
            }

            // Live moving operating point circle matching decisionThreshold slider
            if (
                this.isBinaryThresholdAvailable &&
                this.liveThresholdStats &&
                this.liveThresholdStats.fpr !== null &&
                this.liveThresholdStats.tpr !== null
            ) {
                var st = this.liveThresholdStats;
                var cutName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_active_cutoff_series", { threshold: this.decisionThreshold.toFixed(2) });
                legendNames.push(cutName);
                series.push({
                    name: cutName,
                    type: "scatter",
                    symbol: "circle",
                    symbolSize: 12,
                    z: 10,
                    itemStyle: {
                        color: "#f59e0b",
                        borderColor: "#0f172a",
                        borderWidth: 1.8,
                    },
                    label: {
                        show: true,
                        position: st.fpr > 0.72 ? "left" : "right",
                        distance: 7,
                        formatter: "t=" + this.decisionThreshold.toFixed(2),
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: "#92400e",
                        backgroundColor: "rgba(255, 251, 235, 0.92)",
                        borderColor: "#fcd34d",
                        borderWidth: 1,
                        borderRadius: 4,
                        padding: [2, 5],
                    },
                    data: [
                        {
                            value: [st.fpr, st.tpr],
                            metaKind: "cutoff",
                            threshold: this.decisionThreshold,
                            sens: st.sensitivity,
                            spec: st.specificity,
                            acc: st.accuracy,
                        },
                    ],
                });
            }

            return {
                animation: !(forExport || disableAnim),
                animationDuration: forExport || disableAnim ? 0 : 280,
                backgroundColor: "#ffffff",
                title: forExport
                    ? {
                          text: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_export_title"),
                          subtext: this.activeTargetDisplayName + " \u00b7 " + this.rocPanelSubtitle,
                          left: 16,
                          top: 10,
                          textStyle: { color: "#0f172a", fontSize: 14, fontWeight: 700 },
                          subtextStyle: { color: "#64748b", fontSize: 11 },
                      }
                    : undefined,
                grid: {
                    left: 52,
                    right: 22,
                    top: forExport ? 72 : 34,
                    bottom: forExport ? (legendNames.length > 4 ? 96 : 74) : 68,
                    containLabel: true,
                },
                legend: {
                    type: forExport ? "plain" : "scroll",
                    bottom: 4,
                    left: 12,
                    right: 12,
                    data: legendNames,
                    itemWidth: 14,
                    itemHeight: 9,
                    textStyle: { color: "#334155", fontSize: 10.5 },
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(255,255,255,0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a", fontSize: 11.5 },
                    formatter: function (param) {
                        if (!param || !param.data) {
                            return "";
                        }
                        var d = param.data;
                        if (d.metaKind === "youden") {
                            return (
                                '<div style="font-weight:700;color:#065f46;margin-bottom:3px;">' +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_youden_title", { label: d.curveLabel })) +
                                "</div>" +
                                (d.threshold !== null ? escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_cutoff", { value: d.threshold.toFixed(3) })) + "<br/>" : "") +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_sens", { pct: (d.sens * 100).toFixed(1) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_spec", { pct: (d.spec * 100).toFixed(1) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_youden_j", { value: d.youdenJ.toFixed(3) }))
                            );
                        }
                        if (d.metaKind === "cutoff") {
                            return (
                                '<div style="font-weight:700;color:#92400e;margin-bottom:3px;">' +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_active_title")) +
                                "</div>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_threshold", { value: d.threshold.toFixed(2) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_sens", { pct: (d.sens * 100).toFixed(1) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_spec", { pct: (d.spec * 100).toFixed(1) })) +
                                "<br/>" +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_accuracy", { pct: (d.acc * 100).toFixed(1) }))
                            );
                        }
                        var val = Array.isArray(param.value) ? param.value : d;
                        if (!Array.isArray(val) || val.length < 2) {
                            return "";
                        }
                        var fprV = Number(val[0]);
                        var tprV = Number(val[1]);
                        var thrV = val.length >= 3 ? toFinite(val[2]) : null;
                        return (
                            '<div style="font-weight:700;margin-bottom:3px;">' +
                            escapeHtml(param.seriesName) +
                            "</div>" +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_sens", { pct: (tprV * 100).toFixed(1) })) +
                            "<br/>" +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_spec_fpr", { spec: ((1 - fprV) * 100).toFixed(1), fpr: (fprV * 100).toFixed(1) })) +
                            (thrV !== null ? "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_tt_threshold", { value: thrV.toFixed(3) })) : "")
                        );
                    },
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_xaxis"),
                    nameLocation: "middle",
                    nameGap: 25,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                yAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.roc_yaxis"),
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                series: series,
            };
        },
        renderRocChart(disableAnim) {
            var el = this.$refs.rocCanvas;
            var opt = this.buildRocChartOption(false, Boolean(disableAnim));
            if (!opt || !el) {
                this.disposeChartSlot("roc");
                return;
            }
            var chart = this.ensureChartSlot("roc", el, this.$refs.rocStage, "svg");
            if (!chart) {
                return;
            }
            chart.setOption(opt, true);
            if (!disableAnim) {
                chart.resize();
            }
        },
        buildCalibChartOption: function (forExport) {
            var self = this;
            var cc = this.normalizedCalibrationCurve;
            if (!cc || cc.populatedBins.length === 0) {
                return null;
            }
            var maxCount = 1;
            for (var i = 0; i < cc.allBins.length; i++) {
                if (cc.allBins[i].count > maxCount) {
                    maxCount = cc.allBins[i].count;
                }
            }
            var barData = cc.allBins
                .filter(function (b) {
                    return b.count > 0;
                })
                .map(function (b) {
                    return {
                        value: [b.binMid, b.count],
                        bin: b,
                    };
                });
            var lineData = cc.populatedBins.map(function (b) {
                return {
                    value: [b.meanPredicted, b.fractionPositive, b.count],
                    symbolSize: 8 + Math.round(13 * Math.sqrt(b.count / maxCount)),
                    bin: b,
                };
            });

            var metricSubtitle = this.activeTargetDisplayName + " \u00b7 " + this.calibPanelSubtitle;
            if (cc.brierScore !== null) {
                metricSubtitle += " \u00b7 " + this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_brier_chip", { value: cc.brierScore.toFixed(3) });
            }
            if (cc.ece !== null) {
                metricSubtitle += " \u00b7 " + this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_ece_chip", { value: cc.ece.toFixed(3) });
            }

            return {
                animation: !forExport,
                animationDuration: forExport ? 0 : 280,
                backgroundColor: "#ffffff",
                title: forExport
                    ? {
                          text: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_export_title"),
                          subtext: metricSubtitle,
                          left: 16,
                          top: 10,
                          textStyle: { color: "#0f172a", fontSize: 14, fontWeight: 700 },
                          subtextStyle: { color: "#64748b", fontSize: 11 },
                      }
                    : undefined,
                grid: {
                    left: 52,
                    right: 22,
                    top: forExport ? 72 : 34,
                    bottom: 64,
                    containLabel: true,
                },
                legend: {
                    bottom: 4,
                    left: "center",
                    itemWidth: 14,
                    itemHeight: 9,
                    textStyle: { color: "#334155", fontSize: 10.5 },
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(255,255,255,0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a", fontSize: 11.5 },
                    formatter: function (param) {
                        var b = param && param.data && param.data.bin;
                        if (!b) {
                            return "";
                        }
                        var rangeTxt = "[" + (b.lower * 100).toFixed(0) + "%, " + (b.upper * 100).toFixed(0) + "%]";
                        var gap = b.meanPredicted !== null && b.fractionPositive !== null ? Math.abs(b.meanPredicted - b.fractionPositive) : null;
                        return (
                            '<div style="font-weight:700;margin-bottom:3px;">' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_tt_bin", { range: rangeTxt })) +
                            "</div>" +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_tt_samples", { count: Math.round(b.count).toLocaleString() })) +
                            (b.meanPredicted !== null ? "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_tt_mean_pred", { pct: (b.meanPredicted * 100).toFixed(1) })) : "") +
                            (b.fractionPositive !== null ? "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_tt_obs_pos", { pct: (b.fractionPositive * 100).toFixed(1) })) : "") +
                            (gap !== null ? "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_tt_gap", { pct: (gap * 100).toFixed(1) })) : "")
                        );
                    },
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 1,
                    name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_xaxis"),
                    nameLocation: "middle",
                    nameGap: 25,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                yAxis: [
                    {
                        type: "value",
                        min: 0,
                        max: 1,
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_yaxis"),
                        nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" } },
                        axisLabel: { color: "#64748b", fontSize: 10.5 },
                        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                    },
                    {
                        type: "value",
                        min: 0,
                        max: maxCount * 4,
                        show: false,
                        splitLine: { show: false },
                    },
                ],
                series: [
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_series_count"),
                        type: "bar",
                        yAxisIndex: 1,
                        barMaxWidth: 20,
                        z: 1,
                        itemStyle: {
                            color: "rgba(99, 102, 241, 0.14)",
                            borderColor: "rgba(99, 102, 241, 0.30)",
                            borderWidth: 1,
                            borderRadius: [3, 3, 0, 0],
                        },
                        data: barData,
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_series_perfect"),
                        type: "line",
                        showSymbol: false,
                        silent: true,
                        z: 2,
                        lineStyle: { color: "#94a3b8", width: 1.5, type: "dashed" },
                        itemStyle: { color: "#94a3b8" },
                        data: [
                            [0, 0],
                            [1, 1],
                        ],
                    },
                    {
                        name: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.calib_series_observed"),
                        type: "line",
                        smooth: false,
                        symbol: "circle",
                        showAllSymbol: true,
                        z: 6,
                        lineStyle: { color: "#4f46e5", width: 2.5 },
                        itemStyle: {
                            color: "#4f46e5",
                            borderColor: "#ffffff",
                            borderWidth: 2,
                        },
                        data: lineData,
                    },
                ],
            };
        },
        renderCalibChart() {
            var el = this.$refs.calibCanvas;
            var opt = this.buildCalibChartOption(false);
            if (!opt || !el) {
                this.disposeChartSlot("calib");
                return;
            }
            var chart = this.ensureChartSlot("calib", el, this.$refs.calibStage, "svg");
            if (!chart) {
                return;
            }
            chart.setOption(opt, true);
            chart.resize();
        },
        buildDomainChartOption: function (forExport, disableAnim) {
            var self = this;
            var dp = this.normalizedDomainProjection;
            if (!dp) {
                return null;
            }
            var colorBy = this.activeDomainColorBy;
            var pc1Label = dp.pc1VarPct !== null ? "PC1 (" + dp.pc1VarPct.toFixed(1) + "%)" : "PC1";
            var pc2Label = dp.pc2VarPct !== null ? "PC2 (" + dp.pc2VarPct.toFixed(1) + "%)" : "PC2";
            var series = [];
            var legendNames = [];
            var visualMapOpt;
            var cutoffChi = dp.chiSqCutoff95;

            if (dp.trainPoints.length > 0) {
                var trainName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_train_series", { count: dp.trainCount });
                legendNames.push(trainName);
                series.push({
                    name: trainName,
                    type: "scatter",
                    symbol: "circle",
                    symbolSize: dp.trainPoints.length > 400 ? 4.5 : 6,
                    z: 2,
                    itemStyle: {
                        color: "#94a3b8",
                        opacity: dp.trainPoints.length > 400 ? 0.28 : 0.42,
                    },
                    data: dp.trainPoints.map(function (tp) {
                        return { value: [tp.x, tp.y], kind: "train", outcome: tp.outcome };
                    }),
                });
            }

            if (dp.ellipse.length >= 3) {
                var ellName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_ellipse_series");
                legendNames.push(ellName);
                series.push({
                    name: ellName,
                    type: "line",
                    smooth: false,
                    showSymbol: false,
                    silent: true,
                    z: 4,
                    lineStyle: {
                        color: "#4f46e5",
                        width: 1.8,
                        type: "dashed",
                    },
                    itemStyle: { color: "#4f46e5" },
                    data: dp.ellipse,
                });
            }

            if (colorBy === "ood") {
                var inDom = [];
                var outDom = [];
                for (var oi = 0; oi < dp.externalPoints.length; oi++) {
                    var ep = dp.externalPoints[oi];
                    var itemObj = { value: [ep.x, ep.y], kind: "external", sample: ep };
                    if (ep.isOod) {
                        outDom.push(itemObj);
                    } else {
                        inDom.push(itemObj);
                    }
                }
                if (inDom.length > 0) {
                    var inName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_in_series", { count: inDom.length });
                    legendNames.push(inName);
                    series.push({
                        name: inName,
                        type: "scatter",
                        symbol: "circle",
                        symbolSize: 8.5,
                        z: 6,
                        itemStyle: {
                            color: "#059669",
                            borderColor: "#ffffff",
                            borderWidth: 1.4,
                            opacity: 0.92,
                        },
                        data: inDom,
                    });
                }
                if (outDom.length > 0) {
                    var outName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_ood_series", { count: outDom.length });
                    legendNames.push(outName);
                    series.push({
                        name: outName,
                        type: "scatter",
                        symbol: "circle",
                        symbolSize: 10.5,
                        z: 8,
                        itemStyle: {
                            color: "#ef4444",
                            borderColor: "#7f1d1d",
                            borderWidth: 2,
                            opacity: 0.96,
                        },
                        data: outDom,
                    });
                }
            } else if (colorBy === "confidence") {
                var extSeriesIdx = series.length;
                var confName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_ext_series", { count: dp.externalPoints.length });
                legendNames.push(confName);
                series.push({
                    name: confName,
                    type: "scatter",
                    symbol: "circle",
                    symbolSize: 9,
                    z: 7,
                    itemStyle: {
                        borderColor: "#ffffff",
                        borderWidth: 1.3,
                        opacity: 0.94,
                    },
                    data: dp.externalPoints.map(function (ep2) {
                        var hasC = ep2.confidence !== null;
                        return {
                            value: [ep2.x, ep2.y, hasC ? Math.max(0, Math.min(1, ep2.confidence)) : -1],
                            kind: "external",
                            sample: ep2,
                            itemStyle: hasC ? undefined : { color: "#64748b" },
                        };
                    }),
                });
                visualMapOpt = {
                    type: "continuous",
                    min: 0,
                    max: 1,
                    dimension: 2,
                    seriesIndex: extSeriesIdx,
                    orient: "vertical",
                    right: 6,
                    top: "middle",
                    itemHeight: 130,
                    itemWidth: 11,
                    text: ["100%", "0%"],
                    textStyle: { color: "#475569", fontSize: 10 },
                    calculable: false,
                    inRange: {
                        color: ["#dc2626", "#f59e0b", "#0d9488", "#2563eb"],
                    },
                    outOfRange: {
                        color: ["#64748b"],
                    },
                    formatter: function (v) {
                        return Math.round(Number(v) * 100) + "%";
                    },
                };
            } else {
                var unclassifiedKey = "__unclassified__";
                var grouped = Object.create(null);
                var groupOrder = [];
                for (var ci = 0; ci < dp.externalPoints.length; ci++) {
                    var ep3 = dp.externalPoints[ci];
                    var gKey = ep3.predClass !== null ? ep3.predClass : unclassifiedKey;
                    if (!grouped[gKey]) {
                        grouped[gKey] = [];
                        groupOrder.push(gKey);
                    }
                    grouped[gKey].push({
                        value: [ep3.x, ep3.y],
                        kind: "external",
                        sample: ep3,
                    });
                }
                for (var gi = 0; gi < groupOrder.length; gi++) {
                    var clsKey = groupOrder[gi];
                    var clsLabel = clsKey === unclassifiedKey
                        ? this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_unclassified")
                        : clsKey;
                    var gName = this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_ext_class_series", {
                        label: clsLabel,
                        count: grouped[clsKey].length
                    });
                    legendNames.push(gName);
                    series.push({
                        name: gName,
                        type: "scatter",
                        symbol: "circle",
                        symbolSize: 9,
                        z: 7,
                        itemStyle: {
                            color: clsKey === unclassifiedKey ? "#64748b" : this.getClassColor(clsKey),
                            borderColor: "#ffffff",
                            borderWidth: 1.4,
                            opacity: 0.94,
                        },
                        data: grouped[clsKey],
                    });
                }
            }

            return {
                animation: !(forExport || disableAnim),
                animationDuration: forExport || disableAnim ? 0 : 280,
                backgroundColor: "#ffffff",
                title: forExport
                    ? {
                          text: this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_export_title"),
                          subtext: this.activeTargetDisplayName + " \u00b7 " + this.domainPanelSubtitle + " \u00b7 " + this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.tabs.ood_badge", { pct: dp.oodPct.toFixed(1) }),
                          left: 16,
                          top: 10,
                          textStyle: { color: "#0f172a", fontSize: 14, fontWeight: 700 },
                          subtextStyle: { color: "#64748b", fontSize: 11 },
                      }
                    : undefined,
                visualMap: visualMapOpt,
                grid: {
                    left: 52,
                    right: colorBy === "confidence" ? 56 : 22,
                    top: forExport ? 72 : 34,
                    bottom: forExport ? (legendNames.length > 5 ? 92 : 70) : 64,
                    containLabel: true,
                },
                legend: {
                    type: forExport ? "plain" : "scroll",
                    bottom: 4,
                    left: 12,
                    right: colorBy === "confidence" ? 56 : 12,
                    data: legendNames,
                    itemWidth: 12,
                    itemHeight: 9,
                    textStyle: { color: "#334155", fontSize: 10.5 },
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(255,255,255,0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    textStyle: { color: "#0f172a", fontSize: 11.5 },
                    formatter: function (param) {
                        var d = param && param.data;
                        if (!d || !Array.isArray(d.value)) {
                            return "";
                        }
                        if (d.kind === "train") {
                            return (
                                '<div style="font-weight:700;color:#475569;margin-bottom:2px;">' +
                                escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_train_title")) +
                                "</div>" +
                                (d.outcome ? escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_outcome", { outcome: d.outcome })) + "<br/>" : "") +
                                escapeHtml(pc1Label) +
                                ": " +
                                Number(d.value[0]).toFixed(2) +
                                "<br/>" +
                                escapeHtml(pc2Label) +
                                ": " +
                                Number(d.value[1]).toFixed(2)
                            );
                        }
                        var s = d.sample;
                        if (!s) {
                            return "";
                        }
                        var statusText = s.isOod
                            ? self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_status_ood")
                            : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_status_in");
                        var statusColor = s.isOod ? "#b91c1c" : "#047857";
                        var html =
                            '<div style="font-weight:700;margin-bottom:3px;">' +
                            escapeHtml(s.sampleLabel) +
                            "</div>" +
                            '<span style="color:' +
                            statusColor +
                            ';font-weight:700;">' +
                            escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_domain_label", { status: statusText })) +
                            "</span>";
                        if (s.predClass !== null) {
                            html += "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_predicted", { value: s.predClass }));
                        }
                        if (s.confidence !== null) {
                            html += "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_confidence", { pct: (s.confidence * 100).toFixed(1) }));
                        }
                        if (s.agreementPct !== null) {
                            html += "<br/>" + escapeHtml(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_agreement", { pct: s.agreementPct.toFixed(1) }));
                        }
                        if (s.mahalanobisSq !== null) {
                            html +=
                                "<br/>" +
                                escapeHtml(
                                    cutoffChi !== null
                                        ? self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_mahalanobis_cutoff", {
                                              value: s.mahalanobisSq.toFixed(2),
                                              cutoff: cutoffChi.toFixed(2)
                                          })
                                        : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.charts.domain_tt_mahalanobis", {
                                              value: s.mahalanobisSq.toFixed(2)
                                          })
                                );
                        }
                        html +=
                            "<br/>" +
                            escapeHtml(pc1Label) +
                            ": " +
                            s.x.toFixed(2) +
                            " &middot; " +
                            escapeHtml(pc2Label) +
                            ": " +
                            s.y.toFixed(2);
                        return html;
                    },
                },
                xAxis: {
                    type: "value",
                    scale: true,
                    name: pc1Label,
                    nameLocation: "middle",
                    nameGap: 25,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                yAxis: {
                    type: "value",
                    scale: true,
                    name: pc2Label,
                    nameTextStyle: { color: "#475569", fontSize: 11, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 10.5 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                series: series,
            };
        },
        renderDomainChart(disableAnim) {
            var el = this.$refs.domainCanvas;
            var dp = this.normalizedDomainProjection;
            var opt = this.buildDomainChartOption(false, Boolean(disableAnim));
            if (!opt || !el || !dp) {
                this.disposeChartSlot("domain");
                return;
            }
            var totalPts = dp.trainPoints.length + dp.externalPoints.length;
            var renderer = totalPts > 1500 ? "canvas" : "svg";
            var chart = this.ensureChartSlot("domain", el, this.$refs.domainStage, renderer);
            if (!chart) {
                return;
            }
            chart.setOption(opt, true);
            chart.resize();
        },
        formatCiRange(ciObj) {
            if (!ciObj || typeof ciObj !== "object") {
                return "-";
            }
            var lo = ciObj.lower95 != null ? ciObj.lower95 : ciObj.ciLower;
            var hi = ciObj.upper95 != null ? ciObj.upper95 : ciObj.ciUpper;
            if (lo === null || typeof lo === "undefined" || hi === null || typeof hi === "undefined") {
                return "-";
            }
            if (isNaN(Number(lo)) || isNaN(Number(hi))) {
                return "-";
            }
            return "[" + Number(lo).toFixed(3) + ", " + Number(hi).toFixed(3) + "]";
        },
        formatShortPValue(pVal) {
            if (pVal === null || typeof pVal === "undefined" || pVal === "" || isNaN(Number(pVal))) {
                return "-";
            }
            var n = Number(pVal);
            if (n < 0.0001) {
                return n.toExponential(2);
            }
            return n.toFixed(4);
        },
        getRowChanceP(row) {
            if (!row || typeof row !== "object") {
                return null;
            }
            if (row.chancePValue !== null && typeof row.chancePValue !== "undefined") {
                return row.chancePValue;
            }
            if (row.metrics && row.metrics.chancePValue !== null && typeof row.metrics.chancePValue !== "undefined") {
                return row.metrics.chancePValue;
            }
            return null;
        },
        formatHrCiSub: function (metrics) {
            if (!metrics || typeof metrics !== "object") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.hr_high_vs_low");
            }
            if (typeof metrics.hrLower95 === "number" && typeof metrics.hrUpper95 === "number") {
                return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.hr_ci_inline", {
                    lower: metrics.hrLower95.toFixed(2),
                    upper: metrics.hrUpper95.toFixed(2)
                });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.kpi.hr_high_vs_low");
        },
        formatHrCiTable(metrics) {
            if (!metrics || typeof metrics.hazardRatio !== "number" || isNaN(metrics.hazardRatio)) {
                return "-";
            }
            var base = metrics.hazardRatio.toFixed(2);
            if (typeof metrics.hrLower95 === "number" && typeof metrics.hrUpper95 === "number") {
                return base + " (" + metrics.hrLower95.toFixed(2) + "-" + metrics.hrUpper95.toFixed(2) + ")";
            }
            return base;
        },
        formatRiskGroupsSummary: function (row) {
            if (!row || !row.riskGroups || typeof row.riskGroups !== "object") {
                return "-";
            }
            var rg = row.riskGroups;
            var low = rg.low != null ? rg.low : rg.Low;
            var high = rg.high != null ? rg.high : rg.High;
            if (low == null && high == null) {
                return "-";
            }
            return this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.summary_table.risk_groups_value", {
                low: String(low || 0),
                high: String(high || 0)
            });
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
        checkDemoServer: function () {
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning(this.$t("globals.demo_server.function_disabled"));
                return true;
            }
            return false;
        },
        buildExportBaseName() {
            var pf = (this.inferenceResult && this.inferenceResult.preflight) || this.preflightData;
            var rawName = pf && pf.targetFilename ? pf.targetFilename : "cohort";
            return sanitizeFilenameBase(rawName, "cohort") + "_predictions";
        },
        handleDownloadAnnotatedCsv: function () {
            if (this.checkDemoServer()) {
                return;
            }
            var hash = this.inferenceResult && this.inferenceResult.saveDatasetHash;
            if (!hash) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.csv_hash_unavailable"));
                return;
            }
            var self = this;
            var cleanName = this.buildExportBaseName();
            downloadSavedObject(hash, cleanName)
                .then(function () {
                    self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.downloading_csv"));
                })
                .catch(function () {});
        },
        handleSaveAnnotatedToWorkspace: function () {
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
            var hash = this.inferenceResult.objectHash || this.inferenceResult.artifactToken || this.inferenceResult.saveDatasetHash;

            var resolveArtifact = hash
                ? getDatasetTempPath({ objectHash: hash }, { cancelToken: source.token }).then(function (resp) {
                      if (resp && resp.data && resp.data.success === true) {
                          var artifactHash = resolveTempArtifactToken(resp.data.message, hash);
                          if (artifactHash) {
                              return artifactHash;
                          }
                      }
                      throw new Error(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.resolve_temp_failed"));
                  })
                : Promise.reject(new Error(this.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.missing_export_hash")));

            resolveArtifact
                .then(function (artifactHash) {
                    return uploadTempToWorkspace(artifactHash, filename, { cancelToken: source.token });
                })
                .then(function (resp) {
                    self._saveCancelSource = null;
                    self.savingToWorkspace = false;
                    if (resp && resp.data && resp.data.success === true && resp.data.message) {
                        var newFile = resp.data.message;
                        self.savedWorkspaceFileName = newFile.display_filename || filename;
                        self.$emit("saved-to-workspace", newFile);
                        self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.saved_to_workspace", { filename: self.savedWorkspaceFileName }));
                    } else {
                        self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.save_to_workspace_failed"));
                    }
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self._saveCancelSource = null;
                    self.savingToWorkspace = false;
                    self.$message.error(error && error.message ? error.message : self.$t("views.apps.supervised_learning.exploration.components.PredictCohortDialog.messages.save_to_workspace_error"));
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
.pandora-predict-dialog {
    .pcd-inline-help {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        flex-wrap: wrap;
    }

    .pcd-th-help {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        line-height: 1.25;

        &.is-right {
            justify-content: flex-end;
        }
    }
}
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
        overflow-x: hidden;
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

    /* Inline Drag-and-Drop CSV Upload Zone */
    .inline-csv-dropzone {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px;
        border-radius: 9px;
        border: 1.5px dashed #cbd5e1;
        background: #f8fafc;
        cursor: pointer;
        transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
        min-width: 0;

        &:hover,
        &:focus {
            border-color: #6366f1;
            background: #eef2ff;
            outline: none;
        }

        &.is-dragover {
            border-color: #4f46e5;
            background: #e0e7ff;
            box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
        }

        &.is-uploading {
            cursor: default;
            border-style: solid;
            border-color: #a5b4fc;
            background: #eef2ff;
        }

        &.is-disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
    }

    .inline-csv-file-input {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
    }

    .inline-dz-content {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .inline-dz-icon {
        width: 26px;
        height: 26px;
        border-radius: 7px;
        background: #ffffff;
        border: 1px solid #c7d2fe;
        color: #4f46e5;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        flex: 0 0 auto;
    }

    .inline-dz-text {
        font-size: 12px;
        color: #475569;
        line-height: 1.35;
        min-width: 0;

        code {
            font-size: 11px;
            padding: 0 4px;
            border-radius: 4px;
            background: #e2e8f0;
            color: #1e293b;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
    }

    .inline-dz-browse-pill {
        flex: 0 0 auto;
        padding: 3px 10px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #c7d2fe;
        color: #4338ca;
        font-size: 11px;
        font-weight: 700;
        white-space: nowrap;
        transition: background-color 0.15s ease, color 0.15s ease;

        &:hover {
            background: #4f46e5;
            border-color: #4f46e5;
            color: #ffffff;
        }
    }

    .inline-upload-progress-wrap {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
    }

    .inline-upload-progress-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
    }

    .inline-upload-name {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: #1e293b;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;

        i {
            color: #4f46e5;
            flex: 0 0 auto;
        }
    }

    .inline-upload-right {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
    }

    .inline-upload-pct {
        font-size: 11.5px;
        font-weight: 700;
        color: #4338ca;
    }

    .inline-upload-cancel-btn {
        padding: 2px 9px !important;
        font-size: 11px !important;
    }

    .inline-upload-track {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: #c7d2fe;
        overflow: hidden;
    }

    .inline-upload-fill {
        height: 100%;
        border-radius: 999px;
        background: #4f46e5;
        transition: width 0.15s ease;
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

        &.is-indigo {
            background: #eef2ff;
            color: #4338ca;
            border-color: #c7d2fe;
        }
        &.is-drift-low {
            background: #ecfdf5;
            color: #047857;
            border-color: #a7f3d0;
        }
        &.is-drift-moderate {
            background: #fffbeb;
            color: #b45309;
            border-color: #fde68a;
        }
        &.is-drift-high {
            background: #fef2f2;
            color: #b91c1c;
            border-color: #fecaca;
        }
    }

    /* Explainability CTA */
    .btn-explain-drivers {
        font-weight: 600;
    }

    /* Binary 0-ms Decision Cutoff Bar */
    .threshold-cutoff-bar {
        margin-top: 14px;
        padding: 11px 14px;
        border-radius: 10px;
        background: #f8fafc;
        border: 1px solid #c7d2fe;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .threshold-bar-top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 12px;
    }

    .threshold-title-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        min-width: 0;
    }

    .threshold-title {
        font-size: 12.5px;
        font-weight: 700;
        color: #0f172a;
    }

    .threshold-pos-note {
        font-size: 11.5px;
        color: #475569;
    }

    .cutoff-custom-badge {
        padding: 1px 7px;
        border-radius: 999px;
        background: #eef2ff;
        border: 1px solid #818cf8;
        color: #3730a3;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.02em;
    }

    .cutoff-reset-link {
        border: 0;
        background: transparent;
        padding: 0 2px;
        font-size: 11.5px;
        font-weight: 600;
        color: #4f46e5;
        cursor: pointer;
        text-decoration: underline;

        &:hover {
            color: #3730a3;
        }
    }

    .threshold-preset-chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
    }

    .thr-chip {
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        font-size: 11px;
        font-weight: 600;
        padding: 3px 9px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.14s ease;
        white-space: nowrap;

        &:hover {
            border-color: #6366f1;
            color: #4338ca;
        }

        &.is-active {
            background: #4f46e5;
            border-color: #4f46e5;
            color: #ffffff;
        }

        &.is-compact {
            padding: 2px 8px;
            font-size: 10.5px;
        }
    }

    .threshold-slider-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        padding: 0 2px;

        .thr-bound {
            font-size: 10.5px;
            font-weight: 600;
            color: #64748b;
            flex: 0 0 auto;
        }

        .thr-el-slider {
            flex: 1 1 auto;
            min-width: 0;

            .el-slider__runway {
                margin: 9px 0;
            }
            .el-slider__bar {
                background-color: #4f46e5;
            }
            .el-slider__button {
                border-color: #4f46e5;
                width: 14px;
                height: 14px;
            }
        }
    }

    .threshold-kpi-strip {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 6px;
    }

    .thr-kpi {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 7px;
        padding: 5px 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        min-width: 0;

        &.is-cutoff {
            background: #eef2ff;
            border-color: #c7d2fe;

            .tk-val {
                color: #3730a3;
            }
        }

        .tk-label {
            font-size: 9.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.03em;
            color: #64748b;
            white-space: nowrap;
        }

        .tk-val {
            font-size: 12.5px;
            font-weight: 700;
            color: #0f172a;
        }
    }

    .threshold-unavail-note {
        font-size: 11.5px;
        color: #64748b;
        font-style: italic;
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

    .vp-title-wrap {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
        flex: 1 1 160px;
    }

    .vp-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-width: 0;

        .el-button {
            margin-left: 0 !important;
        }
    }

    .vp-action-btn {
        padding: 4px 9px !important;
        font-size: 11px !important;
        font-weight: 600;

        &.is-pinned {
            font-weight: 700;
        }
    }

    .metric-mini-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #475569;
        font-size: 11px;

        strong {
            color: #0f172a;
            font-weight: 700;
        }
    }

    .cm-model-select {
        width: 185px;
        max-width: 100%;
    }

    .roc-cutoff-mini-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 12px;
        padding: 6px 10px;
        border-radius: 7px;
        background: #ffffff;
        border: 1px solid #e2e8f0;

        .rcm-label {
            font-size: 11px;
            color: #334155;
        }

        .rcm-controls {
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 1 1 140px;
            max-width: 220px;
            min-width: 0;
        }

        .rcm-slider {
            flex: 1 1 auto;
            min-width: 72px;

            .el-slider__runway {
                margin: 6px 0;
            }
            .el-slider__bar {
                background-color: #f59e0b;
            }
            .el-slider__button {
                border-color: #d97706;
                width: 12px;
                height: 12px;
            }
        }
    }

    .visuals-grid.is-analytics-pair {
        margin-top: 2px;
    }

    .analytics-chart-stage {
        width: 100%;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        overflow: hidden;
    }

    .roc-stage,
    .calib-stage {
        height: 330px;
    }

    .domain-stage {
        height: 380px;
    }

    /* Domain Shift Banner & Controls */
    .domain-drift-banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        padding: 9px 12px;
        border-radius: 9px;
        font-size: 12px;
        line-height: 1.4;
        margin-bottom: 12px;
        border: 1px solid transparent;

        i {
            font-size: 16px;
            flex: 0 0 auto;
        }

        .domain-drift-text {
            flex: 1 1 240px;
            font-weight: 600;
            min-width: 0;
        }

        .domain-drift-meta {
            font-size: 11px;
            opacity: 0.85;
            white-space: nowrap;
        }

        &.is-low {
            background: #ecfdf5;
            border-color: #a7f3d0;
            color: #065f46;

            i {
                color: #059669;
            }
        }

        &.is-moderate {
            background: #fffbeb;
            border-color: #fde68a;
            color: #92400e;

            i {
                color: #d97706;
            }
        }

        &.is-high {
            background: #fef2f2;
            border-color: #fecaca;
            color: #991b1b;

            i {
                color: #dc2626;
            }
        }
    }

    .domain-color-pills {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;

        .mf-btn {
            border: 1px solid #cbd5e1;
            background: #ffffff;
            color: #475569;
            font-size: 11px;
            font-weight: 600;
            padding: 3px 9px;
            border-radius: 999px;
            cursor: pointer;
            white-space: nowrap;

            &:hover {
                border-color: #6366f1;
                color: #4338ca;
            }

            &.is-active {
                background: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
            }
        }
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
        .threshold-kpi-strip {
            grid-template-columns: repeat(4, minmax(0, 1fr));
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
        .inline-csv-dropzone {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
            padding: 9px 10px;
        }
        .inline-dz-browse-pill {
            align-self: flex-start;
        }
        .results-kpi-grid,
        .results-kpi-grid.has-eval {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
        }
        .results-subtabs .el-tabs__item {
            padding: 0 11px;
            font-size: 12px;
        }
        .threshold-cutoff-bar {
            padding: 9px 10px;
        }
        .threshold-kpi-strip {
            grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
        }
        .vp-actions {
            width: 100%;
        }
        .cm-model-select {
            flex: 1 1 140px;
            width: auto;
        }
        .roc-cutoff-mini-bar .rcm-controls {
            max-width: 100%;
            flex: 1 1 100%;
        }
        .roc-stage,
        .calib-stage {
            height: 270px;
        }
        .domain-stage {
            height: 300px;
        }
        .btn-explain-drivers {
            width: 100%;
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
    .batch-adjust-banner {
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 12px;
        font-size: 12.5px;
        line-height: 1.45;
        border: 1px solid #bfdbfe;
        background: #eff6ff;
        color: #1e3a8a;

        &.is-warn {
            border-color: #fcd34d;
            background: #fffbeb;
            color: #92400e;
        }

        .bab-head {
            display: flex;
            align-items: center;
            gap: 6px;
            flex-wrap: wrap;
        }

        .bab-meta {
            margin-top: 3px;
            font-size: 12px;
        }

        .bab-warns {
            margin-top: 4px;
            font-size: 11.5px;
            opacity: 0.9;
        }
    }
}
</style>
