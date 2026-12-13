<template>
    <div class="permutation-chance-tab permutationChanceTab-container">
        <el-alert
            v-if="isTabDisabled"
            type="warning"
            :title="$t('globals.alerts.feature_unavailable_title')"
            :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.disabled_description')"
            show-icon
            :closable="false"
            style="margin-top: 12px"
        ></el-alert>

        <el-alert
            v-else-if="isNullTwinResample"
            type="warning"
            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.null_twin_title')"
            :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.null_twin_description')"
            show-icon
            :closable="false"
        ></el-alert>

        <template v-else>
            <!-- Compact Unified 1-Row Workbench Toolbar (No column1 input leak!) -->
            <div class="perm-toolbar-card">
                <div class="perm-top-row">
                    <div class="perm-target-group">
                        <help-tooltip :content="outcomeTooltipText" placement="top">
                            <div class="target-outcome-badge">
                                <span class="badge-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.target_label") }}</span>
                                <strong class="badge-outcome-name">{{ humanOutcomeLabel }}</strong>
                                <span v-if="humanClassesBadge" class="badge-classes-pill">{{ humanClassesBadge }}</span>
                            </div>
                        </help-tooltip>

                        <div class="toolbar-ctrl-inline">
                            <span class="perm-ctrl-with-help">
                                <el-radio-group v-model="form.iter" size="mini">
                                    <el-radio-button :label="5">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.folds_5") }}</el-radio-button>
                                    <el-radio-button :label="10">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.folds_10") }}</el-radio-button>
                                </el-radio-group>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.cv_folds')"
                                    placement="top"
                                ></help-tooltip>
                            </span>

                            <div class="inline-field-chip">
                                <span class="chip-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.perms_label") }}</span>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.perms_count')"
                                    placement="top"
                                ></help-tooltip>
                                <el-input-number
                                    v-model="form.iter2"
                                    size="mini"
                                    :min="20"
                                    :max="200"
                                    :step="10"
                                    controls-position="right"
                                    class="perms-input-num"
                                ></el-input-number>
                            </div>

                            <span class="perm-ctrl-with-help">
                                <el-select
                                    v-model="form.permMode"
                                    size="mini"
                                    class="null-mode-select"
                                >
                                    <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.perm_mode_exact')" value="permute"></el-option>
                                    <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.perm_mode_random')" value="uniform_rand"></el-option>
                                </el-select>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.perm_mode')"
                                    placement="top"
                                ></help-tooltip>
                            </span>

                            <div
                                v-if="resolvedMode !== 'survival'"
                                class="inline-field-chip"
                            >
                                <span class="chip-lbl">{{ resolvedMode === "regression" ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.plsr_vip") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.plsda_vip") }}</span>
                                <help-tooltip
                                    :content="resolvedMode === 'regression' ? $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.plsr_vip') : $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.plsda_vip')"
                                    placement="top"
                                ></help-tooltip>
                                <el-switch v-model="form.includePlsda"></el-switch>
                            </div>

                            <el-popover placement="bottom" width="276" trigger="click">
                                <div class="perm-adv-popover">
                                    <div class="adv-pop-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.advanced_title") }}</div>
                                    <div class="adv-pop-field">
                                        <div class="pandora-field-label-row">
                                            <label class="adv-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.feature_scaling") }}</label>
                                            <help-tooltip
                                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.scale_mode')"
                                                placement="top"
                                            ></help-tooltip>
                                        </div>
                                        <el-select v-model="form.scaleMode" size="mini" style="width: 100%">
                                            <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.scale_standard')" value="standard"></el-option>
                                            <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.scale_pareto')" value="pareto"></el-option>
                                        </el-select>
                                    </div>
                                    <div class="adv-pop-field">
                                        <div class="pandora-field-label-row">
                                            <label class="adv-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.random_seed") }}</label>
                                            <help-tooltip
                                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.random_seed')"
                                                placement="top"
                                            ></help-tooltip>
                                        </div>
                                        <el-input-number
                                            v-model="form.seed"
                                            size="mini"
                                            :min="1"
                                            :max="999999"
                                            controls-position="right"
                                            style="width: 100%"
                                        ></el-input-number>
                                    </div>
                                    <div v-if="form.includePlsda && resolvedMode !== 'survival'" class="adv-pop-field">
                                        <div class="pandora-field-label-row">
                                            <label class="adv-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.pls_ncomp") }}</label>
                                            <help-tooltip
                                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.ncomp')"
                                                placement="top"
                                            ></help-tooltip>
                                        </div>
                                        <el-input-number
                                            v-model="form.ncomp"
                                            size="mini"
                                            :min="1"
                                            :max="5"
                                            controls-position="right"
                                            style="width: 100%"
                                        ></el-input-number>
                                    </div>
                                </div>
                                <span slot="reference">
                                    <help-tooltip
                                        :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.advanced_button')"
                                        placement="top"
                                    >
                                        <el-button
                                            size="mini"
                                            plain
                                            round
                                            icon="el-icon-setting"
                                        >
                                            {{ $t("globals.help.advanced") }}
                                        </el-button>
                                    </help-tooltip>
                                </span>
                            </el-popover>
                        </div>
                    </div>

                    <div class="perm-actions-group">
                        <el-button
                            type="primary"
                            size="mini"
                            round
                            icon="el-icon-video-play"
                            :loading="loading"
                            :disabled="!canRun"
                            @click="runValidation(false)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.run_permutations") }}
                        </el-button>

                        <help-tooltip
                            v-if="result"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.force_recompute_perm')"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-refresh"
                                :loading="loading"
                                :disabled="!canRun"
                                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.force_recompute_perm')"
                                @click="runValidation(true)"
                            ></el-button>
                        </help-tooltip>

                        <help-tooltip
                            v-if="result && result.rawFoldsCsvHash"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.download_folds_csv')"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-download"
                                @click="downloadCsv('folds')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.folds_csv") }}
                            </el-button>
                        </help-tooltip>

                        <help-tooltip
                            v-if="result && result.vipCumCsvHash && vipRows.length > 0"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.download_vip_csv')"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-download"
                                @click="downloadCsv('vip')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.vip_csv") }}
                            </el-button>
                        </help-tooltip>
                    </div>
                </div>

                <!-- Sub-row: Interactive View Pills + Stage Switcher -->
                <div class="perm-sub-row">
                    <div class="perm-view-pills" role="tablist" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.views_aria')">
                        <help-tooltip
                            v-for="vItem in interactiveViews"
                            :key="vItem.key"
                            :content="vItem.hint"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <button
                                type="button"
                                class="perm-view-pill"
                                :class="{
                                    'is-active': activeInteractiveView === vItem.key,
                                    'is-disabled': vItem.disabled
                                }"
                                :disabled="vItem.disabled"
                                @click="handleSelectInteractiveView(vItem)"
                            >
                                <i :class="vItem.icon" class="view-pill-icon" aria-hidden="true"></i>
                                <span>{{ vItem.title }}</span>
                                <span v-if="vItem.badge" class="view-pill-badge">{{ vItem.badge }}</span>
                            </button>
                        </help-tooltip>
                    </div>

                    <div v-if="showStageControls" class="perm-stage-controls">
                        <span v-if="activeStageIsCached" class="cached-pill">{{ $t("globals.common.cached") }}</span>
                        <el-radio-group v-model="stageView" size="mini">
                            <el-radio-button :label="'interactive'">{{ $t("globals.common.interactive") }}</el-radio-button>
                            <el-radio-button :label="'publication'">{{ $t("globals.common.publication") }}</el-radio-button>
                            <el-radio-button :label="'split'">{{ $t("globals.common.split") }}</el-radio-button>
                        </el-radio-group>
                    </div>
                </div>

                <!-- Inline Learning-Curve Sample-Size Forecast Toolbar -->
                <div v-if="activeInteractiveView === 'learningCurve'" class="lc-toolbar-row">
                    <div class="lc-toolbar-fields">
                        <div class="inline-field-chip">
                            <span class="chip-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.metric_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.lc_metric')"
                                placement="top"
                            ></help-tooltip>
                            <el-select v-model="lcForm.metric" size="mini" class="lc-select-sm">
                                <el-option
                                    v-for="mOpt in lcMetricOptions"
                                    :key="'lcm-' + mOpt.value"
                                    :label="mOpt.label"
                                    :value="mOpt.value"
                                ></el-option>
                            </el-select>
                        </div>

                        <div class="inline-field-chip">
                            <span class="chip-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.repeats_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.lc_repeats')"
                                placement="top"
                            ></help-tooltip>
                            <el-input-number
                                v-model="lcForm.repeats"
                                size="mini"
                                :min="5"
                                :max="30"
                                :step="5"
                                controls-position="right"
                                class="perms-input-num"
                            ></el-input-number>
                        </div>

                        <div class="inline-field-chip">
                            <span class="chip-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.target_grid_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.lc_target_grid')"
                                placement="top"
                            ></help-tooltip>
                            <el-select v-model="lcForm.targetSizesPreset" size="mini" class="lc-select-md">
                                <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.grid_standard')" value="standard"></el-option>
                                <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.grid_clinical')" value="clinical"></el-option>
                                <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.grid_pilot')" value="pilot"></el-option>
                            </el-select>
                        </div>

                        <div class="inline-field-chip">
                            <span class="chip-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.alpha_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.lc_alpha')"
                                placement="top"
                            ></help-tooltip>
                            <el-select v-model="lcForm.alpha" size="mini" class="lc-select-xs">
                                <el-option label="0.05" :value="0.05"></el-option>
                                <el-option label="0.01" :value="0.01"></el-option>
                                <el-option label="0.001" :value="0.001"></el-option>
                            </el-select>
                        </div>
                    </div>

                    <div class="lc-toolbar-actions">
                        <el-button
                            type="primary"
                            size="mini"
                            round
                            icon="el-icon-video-play"
                            :loading="lcLoading"
                            :disabled="!canRun"
                            @click="runLearningCurve(false)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.run_forecast") }}
                        </el-button>

                        <help-tooltip
                            v-if="lcResult"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.force_recompute_lc')"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-refresh"
                                :loading="lcLoading"
                                :disabled="!canRun"
                                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.force_recompute_lc')"
                                @click="runLearningCurve(true)"
                            ></el-button>
                        </help-tooltip>

                        <help-tooltip
                            v-if="lcResult && lcResult.saveCsvHash"
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.download_lc_csv')"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-download"
                                @click="downloadCsv('learningCurve')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.download_forecast_csv") }}
                            </el-button>
                        </help-tooltip>
                    </div>
                </div>

                <div v-if="selectedModelsIDs.length > 3" class="perm-cap-note">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.model_cap_note") }}</span>
                </div>
            </div>

            <!-- Collapsible How-to-Read Statistical Guide -->
            <el-collapse v-model="helpOpen" class="pandora-help-collapse">
                <el-collapse-item name="guide">
                    <template slot="title">
                        <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.help_box.title") }}</span>
                    </template>
                    <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.help_box.analytical") }}</p>
                    <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.help_box.empirical") }}</p>
                    <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.help_box.learning_curve") }}</p>
                </el-collapse-item>
            </el-collapse>

            <!-- Instant (0 ms) 4 Exact Chance & Empirical Permutation KPI Cards -->
            <div class="perm-kpi-grid">
                <div
                    v-for="(card, idx) in kpiCards"
                    :key="'perm-kpi-' + idx"
                    class="perm-kpi-card"
                    :class="card.tone ? 'is-' + card.tone : ''"
                >
                    <div class="kpi-eyebrow">{{ card.eyebrow }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value" :title="card.value">{{ card.value }}</span>
                        <span v-if="card.badge" class="kpi-badge">{{ card.badge }}</span>
                    </div>
                    <div class="kpi-sub">{{ card.subtitle }}</div>
                </div>
            </div>

            <el-alert
                v-if="activeInteractiveView !== 'learningCurve' && errorMessage"
                :title="errorMessage"
                type="error"
                show-icon
                :closable="true"
                style="margin-bottom: 12px"
                @close="errorMessage = ''"
            ></el-alert>

            <el-alert
                v-if="activeInteractiveView === 'learningCurve' && lcError"
                :title="lcError"
                type="error"
                show-icon
                :closable="true"
                style="margin-bottom: 12px"
                @close="lcError = ''"
            ></el-alert>

            <el-alert
                v-if="activeInteractiveView === 'learningCurve' && lcResult && lcResult.truncatedByBudget"
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.lc_truncated')"
                type="warning"
                show-icon
                :closable="false"
                style="margin-bottom: 8px"
            ></el-alert>

            <el-alert
                v-if="activeInteractiveView === 'learningCurve' && lcAllModelsUnconverged"
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.lc_unconverged_title')"
                :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.alerts.lc_unconverged_description')"
                type="warning"
                show-icon
                :closable="false"
                style="margin-bottom: 8px"
            ></el-alert>

            <div v-if="activeInteractiveView !== 'learningCurve' && warningList.length > 0" class="perm-warnings">
                <el-alert
                    v-for="(warnMsg, idx) in warningList"
                    :key="'warn-' + idx"
                    :title="warnMsg"
                    type="warning"
                    show-icon
                    :closable="false"
                    style="margin-bottom: 8px"
                ></el-alert>
            </div>

            <div v-if="activeInteractiveView === 'learningCurve' && lcWarningList.length > 0" class="perm-warnings">
                <el-alert
                    v-for="(warnMsg, idx) in lcWarningList"
                    :key="'lc-warn-' + idx"
                    :title="warnMsg"
                    type="warning"
                    show-icon
                    :closable="false"
                    style="margin-bottom: 8px"
                ></el-alert>
            </div>

            <!-- Main Visualization Stage: Learning-Curve Forecast vs. Permutation & Chance -->
            <div
                v-if="activeInteractiveView === 'learningCurve'"
                key="stage-grid-learning-curve"
                class="perm-stage-grid"
                :class="{ 'is-split': Boolean(lcResult && lcPublicationSrc) && stageView === 'split' }"
                v-loading="lcLoading"
                :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.lc_loading')"
            >
                <div v-if="!lcResult" key="lc-empty-stage" class="lc-empty-card">
                    <i class="el-icon-s-marketing lc-empty-icon" aria-hidden="true"></i>
                    <div class="lc-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.lc_empty_title") }}</div>
                    <p class="lc-empty-desc">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.lc_empty_desc") }}
                    </p>
                    <el-button
                        type="primary"
                        size="small"
                        round
                        icon="el-icon-video-play"
                        :loading="lcLoading"
                        :disabled="!canRun"
                        @click="runLearningCurve(false)"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.run_forecast") }}
                    </el-button>
                </div>

                <template v-else>
                    <div
                        v-if="!lcPublicationSrc || stageView === 'interactive' || stageView === 'split'"
                        key="lc-stage-interactive"
                        class="stage-col"
                    >
                        <permutation-interactive-chart
                            key="perm-chart-lc"
                            active-view="learningCurve"
                            :outcome-mode="resolvedMode"
                            :learning-curve="lcResult"
                            :lc-unit-mode.sync="lcUnitMode"
                            :queue-id="effectiveQueueId"
                            :resample-id="resampleID"
                        ></permutation-interactive-chart>
                    </div>

                    <div
                        v-if="lcPublicationSrc && (stageView === 'publication' || stageView === 'split')"
                        key="lc-stage-pub"
                        class="stage-col"
                    >
                        <div class="lc-pub-card">
                            <div class="lc-pub-header">
                                <span class="lc-pub-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.lc_pub_title", { metric: lcResult.metric }) }}</span>
                                <el-button
                                    v-if="lcResult.plotSvgHash || (lcResult.plots && lcResult.plots.learningCurve)"
                                    size="mini"
                                    plain
                                    icon="el-icon-download"
                                    @click="downloadLearningCurveSvg"
                                >
                                    SVG
                                </el-button>
                            </div>
                            <div class="lc-pub-img-wrap">
                                <img
                                    :src="lcPublicationSrc"
                                    :alt="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.lc_pub_alt')"
                                    class="lc-pub-img"
                                />
                            </div>
                        </div>
                    </div>
                </template>
            </div>

            <div
                v-else
                key="stage-grid-permutation"
                class="perm-stage-grid"
                :class="{ 'is-split': Boolean(result) && stageView === 'split' }"
                v-loading="loading"
                :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.stages.perm_loading')"
            >
                <div v-if="!result || stageView === 'interactive' || stageView === 'split'" key="perm-stage-interactive" class="stage-col">
                    <permutation-interactive-chart
                        key="perm-chart-main"
                        :active-view="activeInteractiveView"
                        :outcome-mode="resolvedMode"
                        :analytical-spec="analyticalSpec"
                        :observed-models="observedModelMarkers"
                        :empirical-distributions="empiricalDistributions"
                        :learning-curve="lcResult"
                        :lc-unit-mode="lcUnitMode"
                        :queue-id="effectiveQueueId"
                        :resample-id="resampleID"
                    ></permutation-interactive-chart>
                </div>

                <div v-if="result && (stageView === 'publication' || stageView === 'split')" key="perm-stage-pub" class="stage-col">
                    <div class="permutation-plot-grid" :class="{ 'is-single-col': stageView === 'split' }">
                        <div
                            v-for="plotItem in plotCards"
                            :key="plotItem.key"
                            class="perm-plot-card"
                        >
                            <plot-viewer
                                :src="plotItem.src"
                                :title="plotItem.title"
                                :filename="plotItem.filename"
                                :loading="loading"
                                :show-svg-download="Boolean(plotItem.svgRaw)"
                                :has-svg-listener="true"
                                stage="exploration_permutation"
                                :pin-signature="'perm_pub|' + resampleID + '|' + plotItem.key"
                                :svg-base64="plotItem.svgRaw"
                                :cached="isCached"
                                :cached-at="cachedAt"
                                compact
                                @rerender="runValidation(true)"
                                @download-svg="downloadSvg(plotItem.svgRaw, plotItem.filename)"
                            ></plot-viewer>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Learning-Curve Sample-Size Projections & Grant Power Statements -->
            <div v-if="activeInteractiveView === 'learningCurve' && lcResult" class="perm-results-wrap">
                <div class="perm-summary-pills">
                    <el-tag size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.pilot_pill", { units: lcResult.pilotUnits, unitLabel: formatUnitLabel(lcResult.unitLabel), rows: lcResult.pilotRows }) }}
                    </el-tag>
                    <el-tag size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.pool_eval_pill", { pool: lcResult.poolUnits, eval: lcResult.evalUnits }) }}
                    </el-tag>
                    <el-tag v-if="lcResult.groupBlocked" size="small" type="success" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.group_blocked") }}
                    </el-tag>
                    <el-tag v-if="lcResult.batchRefitApplied" size="small" type="success" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.batch_refit") }}
                    </el-tag>
                    <el-tag v-if="resolvedMode === 'survival' && lcResult.eventRate != null" size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.event_rate", { rate: formatPercent(Number(lcResult.eventRate) * 100) }) }}
                    </el-tag>
                    <el-tag v-if="lcResult.elapsedSec != null" size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.runtime", { sec: formatNumber(lcResult.elapsedSec, 1) }) }}
                    </el-tag>
                </div>

                <div
                    v-for="(lcModel, mIdx) in lcModels"
                    :key="'lc-mod-' + (lcModel.modelID || mIdx)"
                    class="lc-model-block"
                >
                    <el-card shadow="never" class="perm-section-card">
                        <div slot="header" class="card-hdr">
                            <div class="lc-model-hdr-left">
                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.model_header", { model: lcModel.label || lcModel.method, metric: lcResult.metric }) }}</span>
                                <el-tag size="mini" :type="lcFitTagType(lcModel.fit)" effect="plain">
                                    {{ lcFitStatusLabel(lcModel.fit) }}
                                </el-tag>
                            </div>
                            <span v-if="lcModel.fit && lcModel.fit.status === 'converged'" class="cache-badge">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.fit_params", { a: formatNumber(lcModel.fit.a, 3), b: formatNumber(lcModel.fit.b, 3), c: formatNumber(lcModel.fit.c, 2), r2: formatNumber(lcModel.fit.rSquared, 3) }) }}
                            </span>
                        </div>

                        <div v-if="Array.isArray(lcModel.powerTargets) && lcModel.powerTargets.length > 0" class="lc-target-chips">
                            <span
                                v-for="(pt, ptIdx) in lcModel.powerTargets"
                                :key="'lc-pt-' + mIdx + '-' + ptIdx"
                                class="lc-target-chip"
                                :class="pt.alreadyAchieved ? 'is-achieved' : ''"
                            >
                                <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.power_target_label", { power: Math.round(Number(pt.power || 0) * 100) }) }}</strong>
                                {{ pt.nStarUniformDisplay || formatTargetN(pt.nStarUniform, lcResult.unitLabel) }}
                                <template v-if="pt.nStarUniformConservative != null">
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.conservative_parens", { n: pt.nStarUniformConservative }) }}
                                </template>
                                <template v-if="resolvedMode === 'survival' && pt.requiredEvents != null">
                                    &middot; {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.required_events_inline", { events: pt.requiredEvents }) }}
                                </template>
                            </span>
                        </div>

                        <div class="lc-table-scroll">
                            <el-table
                                :data="lcModel.projections || []"
                                size="mini"
                                border
                                stripe
                                :empty-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.empty_table')"
                                style="width: 100%"
                            >
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_target_n')" width="118" align="center">
                                    <template slot-scope="scope">
                                        <strong>{{ scope.row.targetSize != null ? scope.row.targetSize : scope.row.nTotal }}</strong>
                                        <span class="lc-unit-muted"> {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.train_n_parens", { n: scope.row.nTrain != null ? scope.row.nTrain : "-" }) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_projected_score')" min-width="125" align="center">
                                    <template slot-scope="scope">
                                        <strong>{{ formatNumber(scope.row.projected, 3) }}</strong>
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_ci_95')" min-width="150" align="center">
                                    <template slot-scope="scope">
                                        {{ formatCiPair(scope.row.lower95, scope.row.upper95) }}
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_chance_threshold')" min-width="135" align="center">
                                    <template slot-scope="scope">
                                        {{ formatNumber(scope.row.chanceUniform, 3) }}
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_power')" width="102" align="center">
                                    <template slot-scope="scope">
                                        <el-tag
                                            v-if="scope.row.powerUniform != null && !isNaN(Number(scope.row.powerUniform))"
                                            size="mini"
                                            :type="Number(scope.row.powerUniform) >= 0.8 ? 'success' : 'info'"
                                            effect="plain"
                                        >
                                            {{ (Number(scope.row.powerUniform) * 100).toFixed(1) }}%
                                        </el-tag>
                                        <span v-else>-</span>
                                    </template>
                                </el-table-column>
                                <el-table-column
                                    v-if="resolvedMode === 'survival'"
                                    :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_required_events')"
                                    width="142"
                                    align="center"
                                >
                                    <template slot-scope="scope">
                                        {{ formatExpectedEvents(scope.row) }}
                                    </template>
                                </el-table-column>
                                <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.col_extrapolation')" width="128" align="center">
                                    <template slot-scope="scope">
                                        <el-tag
                                            size="mini"
                                            :type="scope.row.highExtrapolation ? 'warning' : 'success'"
                                            effect="plain"
                                        >
                                            {{ scope.row.highExtrapolation ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.extrap_high") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.extrap_within") }}
                                        </el-tag>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </div>

                        <div v-if="lcModel.grantStatement" class="lc-grant-card">
                            <div class="lc-grant-head">
                                <span class="lc-grant-label">
                                    <i class="el-icon-document" aria-hidden="true"></i>
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.grant_heading") }}
                                </span>
                                <el-button
                                    size="mini"
                                    plain
                                    round
                                    icon="el-icon-document-copy"
                                    @click="copyGrantStatement(lcModel.grantStatement)"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.copy_statement") }}
                                </el-button>
                            </div>
                            <p class="lc-grant-text">{{ lcModel.grantStatement }}</p>
                        </div>
                    </el-card>
                </div>
            </div>

            <!-- Empirical Summary Statistics & PLS VIP Biomarker Table -->
            <div v-if="activeInteractiveView !== 'learningCurve' && result" class="perm-results-wrap">
                <div class="perm-summary-pills">
                    <el-tag size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.total_n", { n: result.nTotal != null ? result.nTotal : "-" }) }}
                    </el-tag>
                    <el-tag v-if="resolvedMode === 'classification'" size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.balanced_n", { n: result.nBalanced != null ? result.nBalanced : "-" }) }}
                    </el-tag>
                    <el-tag v-if="result.nEvents != null" size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.observed_events", { n: result.nEvents }) }}
                    </el-tag>
                    <el-tag size="small" type="info" effect="plain">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.holdout_test_n", { n: result.nTest != null ? result.nTest : analyticalSpec.nTest }) }}
                    </el-tag>
                    <el-tag
                        v-if="result.params && result.params.groupBlocked"
                        size="small"
                        type="success"
                        effect="plain"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.group_blocked") }}
                    </el-tag>
                </div>

                <el-card shadow="never" class="perm-section-card">
                    <div slot="header" class="card-hdr">
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.summary_header") }}</span>
                        <span v-if="isCached" class="cache-badge">{{ $t("globals.common.cached") }}</span>
                    </div>
                    <el-table
                        :data="summaryStatsRows"
                        size="mini"
                        border
                        stripe
                        style="width: 100%"
                    >
                        <el-table-column prop="model" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_model')" min-width="115"></el-table-column>
                        <el-table-column prop="metric" :label="$t('globals.common.metric')" min-width="105"></el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_real_mean_sd')" min-width="140" align="center">
                            <template slot-scope="scope">
                                {{ formatMeanSd(scope.row.realMean, scope.row.realSD) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_real_median_iqr')" min-width="142" align="center">
                            <template slot-scope="scope">
                                {{ formatMedianIqr(scope.row.realMedian, scope.row.realIQR) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_null_mean_sd')" min-width="140" align="center">
                            <template slot-scope="scope">
                                {{ formatMeanSd(scope.row.randMean, scope.row.randSD) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_null_median_iqr')" min-width="142" align="center">
                            <template slot-scope="scope">
                                {{ formatMedianIqr(scope.row.randMedian, scope.row.randIQR) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_p_paired')" width="110" align="center">
                            <template slot-scope="scope">
                                <el-tag
                                    size="mini"
                                    :type="isSignificantP(scope.row.pPermPaired) ? 'success' : 'info'"
                                >
                                    {{ formatPValue(scope.row.pPermPaired) }}
                                </el-tag>
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_p_unpaired')" width="110" align="center">
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.pPermUnpaired) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_wilcoxon_p')" width="105" align="center">
                            <template slot-scope="scope">
                                {{ formatPValue(scope.row.wilcoxP) }}
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_cohens_d')" width="95" align="center">
                            <template slot-scope="scope">
                                {{ formatNumber(scope.row.cohensD, 3) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="nValidIter" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_valid_iter')" width="85" align="center"></el-table-column>
                    </el-table>
                </el-card>

                <!-- VIP Biomarker Stability Card with 1-Click Jump to PDP/ICE -->
                <el-card v-if="vipRows.length > 0" shadow="never" class="perm-section-card">
                    <div slot="header" class="card-hdr">
                        <div class="vip-hdr-left">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.vip_header", { method: resolvedMode === "regression" ? "PLS-R" : "PLS-DA", count: vipRows.length }) }}</span>
                        </div>
                        <div class="vip-hdr-actions">
                            <el-button
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-right"
                                @click="explainTopVipInPdp"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.explain_top_vip") }}
                            </el-button>
                        </div>
                    </div>

                    <el-table
                        :data="vipRows"
                        size="mini"
                        border
                        stripe
                        max-height="380"
                        style="width: 100%"
                    >
                        <el-table-column prop="rank" :label="$t('globals.common.rank')" width="72" align="center" sortable></el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_biomarker')" min-width="190">
                            <template slot-scope="scope">
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.tooltips.inspect_vip_pdp')" placement="top">
                                    <button
                                        type="button"
                                        class="vip-feat-link"
                                        @click="explainSingleVipFeature(scope.row)"
                                    >
                                        {{ scope.row.original || scope.row.feature }}
                                    </button>
                                </help-tooltip>
                            </template>
                        </el-table-column>
                        <el-table-column prop="vipMean" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_vip_mean_sd')" min-width="145" align="center" sortable>
                            <template slot-scope="scope">
                                {{ formatMeanSd(scope.row.vipMean, scope.row.vipSD) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="vipMedian" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_vip_median_iqr')" min-width="148" align="center" sortable>
                            <template slot-scope="scope">
                                {{ formatMedianIqr(scope.row.vipMedian, scope.row.vipIQR) }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="pctAbove1" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.emp_results.col_pct_above_1')" width="145" align="center" sortable>
                            <template slot-scope="scope">
                                <el-tag size="mini" :type="Number(scope.row.pctAbove1) >= 80 ? 'success' : 'info'">
                                    {{ formatPercent(scope.row.pctAbove1) }}
                                </el-tag>
                            </template>
                        </el-table-column>
                    </el-table>
                </el-card>
            </div>
        </template>
    </div>
</template>

<script>
import axios from "axios";
import { fetchPermutationChance, fetchLearningCurve, downloadSavedObject } from "@/api/plots";

var LC_TARGET_PRESETS = {
    standard: [50, 100, 150, 200, 300, 500],
    clinical: [100, 200, 350, 500, 750, 1000],
    pilot: [30, 50, 80, 120, 180, 250]
};
import { normalizeArray } from "@/utils/helpers";
import { parsePositiveInt } from "@/utils/viewState";
import { withPlotCache } from "@/utils/plotCache";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import PlotViewer from "@/components/PlotViewer";
import PermutationInteractiveChart from "./components/PermutationInteractiveChart";

function computeClientBinomialStats(nInt, p0, obsAcc) {
    var N = Math.max(2, Math.min(1200, Math.round(Number(nInt) || 20)));
    var p = Math.max(1e-6, Math.min(1 - 1e-6, Number(p0) || 0.5));
    var logFact = new Array(N + 1);
    logFact[0] = 0;
    var i;
    for (i = 1; i <= N; i++) {
        logFact[i] = logFact[i - 1] + Math.log(i);
    }
    var logP = Math.log(p);
    var logQ = Math.log(1 - p);
    var pmf = new Array(N + 1);
    for (i = 0; i <= N; i++) {
        pmf[i] = Math.exp(logFact[N] - logFact[i] - logFact[N - i] + i * logP + (N - i) * logQ);
    }

    var cdf = 0;
    var k05 = N;
    var k01 = N;
    var f05 = false;
    var f01 = false;
    for (i = 0; i <= N; i++) {
        cdf += pmf[i];
        if (!f05 && cdf >= 0.95 - 1e-12) {
            k05 = i;
            f05 = true;
        }
        if (!f01 && cdf >= 0.99 - 1e-12) {
            k01 = i;
            f01 = true;
        }
    }

    var pValObs = null;
    if (obsAcc !== null && obsAcc !== undefined && isFinite(Number(obsAcc))) {
        var kObs = Math.max(0, Math.min(N, Math.round(Number(obsAcc) * N)));
        var tail = 0;
        for (i = kObs; i <= N; i++) {
            tail += pmf[i];
        }
        pValObs = Math.min(1, tail);
    }

    return {
        n: N,
        alpha05: k05 / N,
        alpha01: k01 / N,
        binomPValue: pValObs
    };
}

export default {
    name: "permutationChanceTab",
    components: {
        PlotViewer: PlotViewer,
        PermutationInteractiveChart: PermutationInteractiveChart
    },
    props: {
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        selectedModels: {
            type: Array,
            default: function() {
                return [];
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
    data: function() {
        return {
            form: {
                iter: 5,
                iter2: 50,
                permMode: "permute",
                scaleMode: "standard",
                includePlsda: false,
                ncomp: 2,
                seed: 34
            },
            activeInteractiveView: "analytical",
            stageView: "interactive",
            helpOpen: [],
            loading: false,
            errorMessage: "",
            result: null,
            isCached: false,
            cachedAt: 0,
            plotUrls: {
                distributions: "",
                chanceCurve: "",
                stabilityTrace: "",
                vipStability: ""
            },
            lcForm: {
                metric: "auto",
                repeats: 10,
                alpha: 0.05,
                targetSizesPreset: "standard",
                scaleMode: "standard"
            },
            lcLoading: false,
            lcResult: null,
            lcError: "",
            lcIsCached: false,
            lcCachedAt: 0,
            lcUnitMode: "total"
        };
    },
    computed: {
        effectiveQueueId: function() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            return parsePositiveInt(qdId) || parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID) || 0;
        },
        resolvedMode: function() {
            if (this.result && this.result.outcomeMode) {
                return String(this.result.outcomeMode);
            }
            if (this.outcomeMode === "regression" || this.outcomeMode === "survival" || this.outcomeMode === "classification") {
                return this.outcomeMode;
            }
            if (this.selectedResample && this.selectedResample.problemType) {
                var pt = Number(this.selectedResample.problemType);
                if (pt === 2) return "regression";
                if (pt === 4) return "survival";
            }
            return "classification";
        },
        isNullTwinResample: function() {
            if (!this.selectedResample || typeof this.selectedResample !== "object") {
                return false;
            }
            return Boolean(this.selectedResample.isPermutedNull) || Number(this.selectedResample.dataSource) === 3;
        },
        resampleID: function() {
            if (this.selectedResample && this.selectedResample.resampleID) {
                return Number(this.selectedResample.resampleID);
            }
            return Number(this.$store.getters.pandoraExplorationSelectedFeatureSetId || 0);
        },
        resolvedOutcomeMeta: function() {
            var qd = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails : null;
            var remapped = "";
            var original = "";
            if (qd && qd.selectedOptions && Array.isArray(qd.selectedOptions.outcome) && qd.selectedOptions.outcome.length > 0) {
                var first = qd.selectedOptions.outcome[0];
                if (first && first.remapped) remapped = String(first.remapped);
                if (first && first.original) original = String(first.original);
            }
            if (!remapped && qd && Array.isArray(qd.outcomeMappings) && qd.outcomeMappings.length > 0) {
                if (qd.outcomeMappings[0] && qd.outcomeMappings[0].class_column) {
                    remapped = String(qd.outcomeMappings[0].class_column);
                }
            }

            var classLabels = [];
            if (this.result && Array.isArray(this.result.outcomeClasses) && this.result.outcomeClasses.length > 0) {
                classLabels = this.result.outcomeClasses.map(String);
            } else if (qd && Array.isArray(qd.outcomeMappings) && qd.outcomeMappings.length > 0) {
                var targetDrid = this.resampleID;
                var seen = Object.create(null);
                for (var i = 0; i < qd.outcomeMappings.length; i++) {
                    var om = qd.outcomeMappings[i];
                    if (!om || !om.class_original) continue;
                    if (targetDrid > 0 && om.drid && Number(om.drid) !== targetDrid) continue;
                    if (remapped && om.class_column && String(om.class_column) !== remapped) continue;
                    var clsName = String(om.class_original).trim();
                    if (clsName && !seen[clsName]) {
                        seen[clsName] = true;
                        classLabels.push(clsName);
                    }
                }
            }

            if (this.result && this.result.outcomeDisplay) {
                original = String(this.result.outcomeDisplay);
            }
            var cleanOriginal = original && original !== "column1" ? original : original || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.outcome_fallback");
            return {
                remapped: remapped,
                original: cleanOriginal,
                classes: classLabels
            };
        },
        humanOutcomeLabel: function() {
            return this.resolvedOutcomeMeta.original || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.outcome_fallback");
        },
        humanClassesBadge: function() {
            if (this.resolvedMode === "regression") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.badge_continuous");
            }
            if (this.resolvedMode === "survival") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.badge_time_to_event");
            }
            var cls = this.resolvedOutcomeMeta.classes;
            if (cls.length >= 2 && cls.length <= 4) {
                return cls.join(" · ");
            }
            if (cls.length > 4) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.badge_classes_count", { count: cls.length });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.badge_classes_count", { count: this.analyticalSpec.numClasses });
        },
        outcomeTooltipText: function() {
            var parts = [this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.outcome_tooltip_target", { name: this.humanOutcomeLabel })];
            if (this.resolvedOutcomeMeta.classes.length > 0) {
                parts.push(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.outcome_tooltip_classes", { classes: this.resolvedOutcomeMeta.classes.join(", ") }));
            }
            return parts.join(" | ");
        },
        canRun: function() {
            return (
                !this.isNullTwinResample &&
                this.resampleID > 0 &&
                normalizeArray(this.selectedModelsIDs).length > 0
            );
        },
        analyticalSpec: function() {
            var sr = this.selectedResample && typeof this.selectedResample === "object" ? this.selectedResample : {};
            var cs = sr.chanceStats && typeof sr.chanceStats === "object" ? sr.chanceStats : null;

            var nTest = Number((this.result && this.result.nTest) || (cs && cs.nTest) || sr.samplesTesting || 24);
            if (!isFinite(nTest) || nTest < 2) nTest = 24;

            var numClasses = Number(
                (cs && cs.numClasses) ||
                (this.resolvedOutcomeMeta.classes.length >= 2 ? this.resolvedOutcomeMeta.classes.length : 2)
            );
            if (!isFinite(numClasses) || numClasses < 2) numClasses = 2;

            var pTheo = cs && cs.theoreticalChance ? Number(cs.theoreticalChance) : 1 / numClasses;
            var pNir = cs && cs.majorityClassNIR ? Number(cs.majorityClassNIR) : pTheo;

            var theoCalc = computeClientBinomialStats(nTest, pTheo, null);
            var nirCalc = computeClientBinomialStats(nTest, pNir, null);

            var theo05 = cs && cs.thresholds && cs.thresholds.theoretical && cs.thresholds.theoretical.alpha05
                ? Number(cs.thresholds.theoretical.alpha05)
                : theoCalc.alpha05;
            var theo01 = cs && cs.thresholds && cs.thresholds.theoretical && cs.thresholds.theoretical.alpha01
                ? Number(cs.thresholds.theoretical.alpha01)
                : theoCalc.alpha01;
            var nir05 = cs && cs.thresholds && cs.thresholds.nir && cs.thresholds.nir.alpha05
                ? Number(cs.thresholds.nir.alpha05)
                : nirCalc.alpha05;

            return {
                nTest: nTest,
                nTotal: Number((this.result && this.result.nTotal) || sr.samplesTotal || 0),
                numClasses: numClasses,
                theoreticalChance: pTheo,
                majorityClassNIR: pNir,
                theoAlpha05: theo05,
                theoAlpha01: theo01,
                nirAlpha05: nir05
            };
        },
        observedModelMarkers: function() {
            var list = Array.isArray(this.selectedModels) ? this.selectedModels : [];
            var out = [];
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                if (!m || typeof m !== "object") continue;
                var perf = m.performance && typeof m.performance === "object" ? m.performance : {};
                var mName = m.modelName || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.model_fallback", { id: m.modelID });
                if (this.resolvedMode === "regression") {
                    var r2 = perf.Rsquared !== undefined && perf.Rsquared !== null ? Number(perf.Rsquared) : NaN;
                    var rmse = perf.RMSE !== undefined && perf.RMSE !== null ? Number(perf.RMSE) : NaN;
                    out.push({
                        modelID: m.modelID,
                        name: mName,
                        score: isFinite(rmse) ? rmse : null,
                        r2: isFinite(r2) ? r2 : null
                    });
                } else if (this.resolvedMode === "survival") {
                    var cIdx = perf.CIndex !== undefined && perf.CIndex !== null ? Number(perf.CIndex) : NaN;
                    out.push({
                        modelID: m.modelID,
                        name: mName,
                        score: isFinite(cIdx) ? cIdx : null
                    });
                } else {
                    var acc = perf.Accuracy !== undefined && perf.Accuracy !== null ? Number(perf.Accuracy) : NaN;
                    var auc = perf.PredictAUC !== undefined && perf.PredictAUC !== null ? Number(perf.PredictAUC) : NaN;
                    var binomP = m.chanceStats && m.chanceStats.binomPValueTheoretical != null
                        ? Number(m.chanceStats.binomPValueTheoretical)
                        : isFinite(acc)
                            ? computeClientBinomialStats(this.analyticalSpec.nTest, this.analyticalSpec.theoreticalChance, acc).binomPValue
                            : null;
                    out.push({
                        modelID: m.modelID,
                        name: mName,
                        score: isFinite(acc) ? acc : null,
                        auroc: isFinite(auc) ? auc : null,
                        binomP: binomP
                    });
                }
            }
            return out;
        },
        empiricalDistributions: function() {
            if (!this.result || !Array.isArray(this.result.empiricalDistributions)) {
                return [];
            }
            return this.result.empiricalDistributions;
        },
        interactiveViews: function() {
            var hasEmp = this.empiricalDistributions.length > 0;
            return [
                {
                    key: "analytical",
                    icon: "el-icon-data-analysis",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.analytical_title"),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.analytical_badge"),
                    disabled: false,
                    hint: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.analytical_hint")
                },
                {
                    key: "density",
                    icon: "el-icon-data-line",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.density_title"),
                    badge: hasEmp
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.density_badge_perms", { count: this.empiricalDistributions[0].nIter })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.density_badge_pending"),
                    disabled: !hasEmp,
                    hint: hasEmp
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.density_hint_ready")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.density_hint_pending")
                },
                {
                    key: "convergence",
                    icon: "el-icon-trend-charts",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.convergence_title"),
                    badge: "",
                    disabled: !hasEmp,
                    hint: hasEmp
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.convergence_hint_ready")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.convergence_hint_pending")
                },
                {
                    key: "learningCurve",
                    icon: "el-icon-s-marketing",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.learning_curve_title"),
                    badge: this.lcResult && this.lcResult.metric
                        ? String(this.lcResult.metric)
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.learning_curve_badge_default"),
                    disabled: false,
                    hint: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.views.learning_curve_hint")
                }
            ];
        },
        lcMetricOptions: function() {
            if (this.resolvedMode === "regression") {
                return [
                    { value: "auto", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.auto_default") },
                    { value: "R2", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.r2") },
                    { value: "RMSE", label: "RMSE" }
                ];
            }
            if (this.resolvedMode === "survival") {
                return [
                    { value: "auto", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.auto_cindex") },
                    { value: "CIndex", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.cindex") }
                ];
            }
            return [
                { value: "auto", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.auto_default") },
                { value: "AUROC", label: "AUROC" },
                { value: "Accuracy", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.accuracy") },
                { value: "BalancedAccuracy", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_metrics.balanced_accuracy") }
            ];
        },
        lcModels: function() {
            if (!this.lcResult || !Array.isArray(this.lcResult.models)) {
                return [];
            }
            return this.lcResult.models;
        },
        lcWarningList: function() {
            if (!this.lcResult) {
                return [];
            }
            return normalizeArray(this.lcResult.warnings).filter(function(w) {
                return Boolean(w);
            });
        },
        lcAllModelsUnconverged: function() {
            if (!this.lcResult || this.lcModels.length === 0) {
                return false;
            }
            for (var i = 0; i < this.lcModels.length; i++) {
                var st = this.lcModels[i] && this.lcModels[i].fit ? this.lcModels[i].fit.status : "";
                if (st !== "flat_signal" && st !== "insufficient_points") {
                    return false;
                }
            }
            return true;
        },
        lcPublicationSrc: function() {
            if (!this.lcResult) {
                return "";
            }
            if (this.lcResult.plotPngDataUri) {
                return String(this.lcResult.plotPngDataUri);
            }
            if (this.lcResult.plots && this.lcResult.plots.learningCurvePngDataUri) {
                return String(this.lcResult.plots.learningCurvePngDataUri);
            }
            return "";
        },
        showStageControls: function() {
            if (this.activeInteractiveView === "learningCurve") {
                return Boolean(this.lcResult && this.lcPublicationSrc);
            }
            return Boolean(this.result);
        },
        activeStageIsCached: function() {
            return this.activeInteractiveView === "learningCurve" ? this.lcIsCached : this.isCached;
        },
        lcKpiCards: function() {
            var self = this;
            var lc = this.lcResult;
            var spec = this.analyticalSpec;
            if (!lc) {
                return [
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_eyebrow"),
                        value: spec.nTotal > 0
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_samples", { n: spec.nTotal })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_test_n", { n: spec.nTest }),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_eval_split_badge"),
                        tone: "neutral",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_empty_sub")
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_eyebrow"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_ready"),
                        badge: this.lcForm.metric === "auto"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_auto_metric")
                            : this.lcForm.metric,
                        tone: "neutral",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_empty_sub")
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_80"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pending"),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_alpha_badge", { alpha: this.lcForm.alpha }),
                        tone: "neutral",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_80_empty_sub")
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_90"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pending"),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_repeats_badge", { count: this.lcForm.repeats }),
                        tone: "neutral",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_90_empty_sub")
                    }
                ];
            }

            var unitLbl = this.formatUnitLabel(lc.unitLabel);
            var models = this.lcModels;
            var isMinimize = lc.direction === "minimize" || lc.metric === "RMSE";
            var bestModel = null;
            for (var i = 0; i < models.length; i++) {
                var m = models[i];
                if (!m || !m.fit || m.fit.status !== "converged" || m.fit.a === null || m.fit.a === undefined || !isFinite(Number(m.fit.a))) {
                    continue;
                }
                if (!bestModel) {
                    bestModel = m;
                } else if (isMinimize ? Number(m.fit.a) < Number(bestModel.fit.a) : Number(m.fit.a) > Number(bestModel.fit.a)) {
                    bestModel = m;
                }
            }

            var pickMinTarget = function(targetPower) {
                var chosen = null;
                var chosenModel = "";
                for (var mi = 0; mi < models.length; mi++) {
                    var mo = models[mi];
                    var pts = mo && Array.isArray(mo.powerTargets) ? mo.powerTargets : [];
                    for (var pi = 0; pi < pts.length; pi++) {
                        var pt = pts[pi];
                        if (!pt || Math.abs(Number(pt.power) - targetPower) > 0.02) {
                            continue;
                        }
                        var curVal = pt.nStarUniform !== null && pt.nStarUniform !== undefined && isFinite(Number(pt.nStarUniform))
                            ? Number(pt.nStarUniform)
                            : Infinity;
                        var prevVal = chosen && chosen.nStarUniform !== null && chosen.nStarUniform !== undefined && isFinite(Number(chosen.nStarUniform))
                            ? Number(chosen.nStarUniform)
                            : Infinity;
                        if (!chosen || curVal < prevVal) {
                            chosen = pt;
                            chosenModel = mo.label || mo.method || "";
                        }
                    }
                }
                return { target: chosen, model: chosenModel };
            };

            var p80 = pickMinTarget(0.8);
            var p90 = pickMinTarget(0.9);
            var lcAlpha = (lc.params && lc.params.alpha != null) ? lc.params.alpha : (lc.alpha != null ? lc.alpha : this.lcForm.alpha);
            var buildPowerCard = function(label, picked) {
                var t = picked.target;
                if (!t) {
                    return {
                        eyebrow: label,
                        value: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.not_reached"),
                        badge: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_alpha_badge", { alpha: lcAlpha }),
                        tone: "warn",
                        subtitle: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_no_converged_sub")
                    };
                }
                var disp = t.nStarUniformDisplay
                    ? String(t.nStarUniformDisplay)
                    : (t.nStarUniform != null
                        ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.target_n_units", { n: String(t.nStarUniform), unit: unitLbl })
                        : self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.not_reached"));
                var subParts = [];
                if (picked.model) subParts.push(picked.model);
                if (t.nStarUniformConservative != null) {
                    subParts.push(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_conservative_sub", { n: t.nStarUniformConservative, unit: unitLbl }));
                }
                if (t.requiredEvents != null) {
                    subParts.push(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_events_sub", { events: t.requiredEvents }));
                }
                return {
                    eyebrow: label,
                    value: disp,
                    badge: t.alreadyAchieved
                        ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_achieved")
                        : self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_alpha_badge", { alpha: lcAlpha }),
                    tone: t.alreadyAchieved ? "pos" : (t.nStarUniform != null ? "neutral" : "warn"),
                    subtitle: subParts.length > 0 ? subParts.join(" · ") : self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_above_chance_sub")
                };
            };

            var firstFitStatus = models.length > 0 && models[0] && models[0].fit ? models[0].fit.status : "";
            var cardAsym = bestModel
                ? {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_val", { metric: lc.metric, value: this.formatNumber(bestModel.fit.a, 3) }),
                    badge: bestModel.label || bestModel.method,
                    tone: "pos",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_sub", { r2: this.formatNumber(bestModel.fit.rSquared, 3), count: bestModel.fit.nBootOk || 0 })
                }
                : {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_asym_eyebrow"),
                    value: firstFitStatus === "insufficient_points"
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_insufficient_pts")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_flat_signal"),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_unconverged"),
                    tone: "warn",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_unconverged_sub")
                };

            var rowsPrefix = lc.pilotRows != null
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_rows_prefix", { rows: lc.pilotRows })
                : "";
            return [
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_val", { n: String(lc.pilotUnits != null ? lc.pilotUnits : "-"), unit: unitLbl }),
                    badge: lc.groupBlocked
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_badge_group_blocked")
                        : (lc.batchRefitApplied
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_badge_batch_refit")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_badge_pool", { n: lc.poolUnits != null ? lc.poolUnits : "-" })),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_pilot_sub", { rowsPrefix: rowsPrefix, pool: lc.poolUnits != null ? lc.poolUnits : "-", eval: lc.evalUnits != null ? lc.evalUnits : "-", unit: unitLbl })
                },
                cardAsym,
                buildPowerCard(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_80"), p80),
                buildPowerCard(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.lc_min_n_90"), p90)
            ];
        },
        kpiCards: function() {
            if (this.activeInteractiveView === "learningCurve") {
                return this.lcKpiCards;
            }
            var spec = this.analyticalSpec;
            var obsList = this.observedModelMarkers;
            var empList = this.empiricalDistributions;
            var topEmp = empList.length > 0 ? empList[0] : null;

            // Card 1: Holdout Sample Size & Prior
            var card1;
            if (this.resolvedMode === "regression") {
                var totalPrefix = spec.nTotal > 0
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.total_cohort_prefix", { n: spec.nTotal })
                    : "";
                card1 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.holdout_null_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.test_n_val", { n: spec.nTest }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.toolbar.badge_continuous"),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.reg_h0_sub", { totalPrefix: totalPrefix })
                };
            } else if (this.resolvedMode === "survival") {
                var eventsPrefix = this.result && this.result.nEvents
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.events_prefix", { count: this.result.nEvents })
                    : "";
                card1 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.holdout_prior_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.test_n_val", { n: spec.nTest }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.surv_chance_badge"),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.surv_h0_sub", { eventsPrefix: eventsPrefix })
                };
            } else {
                card1 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.holdout_prior_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.test_n_classes_val", { n: spec.nTest, classes: spec.numClasses }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cls_prior_badge", { pct: (spec.theoreticalChance * 100).toFixed(1) }),
                    tone: spec.nTest < 20 ? "warn" : "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cls_h0_sub", { theo: (spec.theoreticalChance * 100).toFixed(1), nir: (spec.majorityClassNIR * 100).toFixed(1) })
                };
            }

            // Card 2: Exact p < 0.05 Cutoff
            var card2;
            if (this.resolvedMode === "regression") {
                var df = Math.max(2, spec.nTest - 2);
                var z975 = 1.95996 + 2.37 / df;
                var z995 = 2.5758 + 4.1 / df;
                var r2Cut05 = (z975 * z975) / (z975 * z975 + df);
                var r2Cut01 = (z995 * z995) / (z995 * z995 + df);
                card2 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.reg_cut_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.reg_cut_val", { value: r2Cut05.toFixed(3) }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p01_badge", { value: r2Cut01.toFixed(3) }),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.reg_cut_sub", { n: spec.nTest })
                };
            } else if (this.resolvedMode === "survival") {
                var sig0 = Math.max(0.035, 1 / Math.sqrt(2.4 * spec.nTest));
                var cCut05 = Math.min(0.95, 0.5 + 1.64485 * sig0);
                var cCut01 = Math.min(0.98, 0.5 + 2.32635 * sig0);
                card2 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.surv_cut_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.surv_cut_val", { value: cCut05.toFixed(3) }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p01_badge", { value: cCut01.toFixed(3) }),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.surv_cut_sub", { n: spec.nTest })
                };
            } else {
                card2 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cls_cut_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cls_cut_val", { pct: (spec.theoAlpha05 * 100).toFixed(1) }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p01_pct_badge", { pct: (spec.theoAlpha01 * 100).toFixed(1) }),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cls_cut_sub", { n: spec.nTest, nir: (spec.nirAlpha05 * 100).toFixed(1) })
                };
            }

            // Card 3: Best Model vs. Chance
            var card3;
            if (obsList.length > 0) {
                var bestObs = obsList[0];
                var bIdx;
                if (this.resolvedMode === "regression") {
                    for (bIdx = 1; bIdx < obsList.length; bIdx++) {
                        if (obsList[bIdx].score !== null && (bestObs.score === null || obsList[bIdx].score < bestObs.score)) {
                            bestObs = obsList[bIdx];
                        }
                    }
                    card3 = {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_model_eyebrow"),
                        value: bestObs.r2 !== null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_reg_val", { name: bestObs.name, r2: bestObs.r2.toFixed(3) })
                            : bestObs.name,
                        badge: topEmp
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p_perm_badge", { p: this.formatPValue(topEmp.pPermPaired) })
                            : (bestObs.score !== null
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.rmse_badge", { value: bestObs.score.toFixed(3) })
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.selected_badge")),
                        tone: topEmp ? (topEmp.pPermPaired < 0.05 ? "pos" : "warn") : "pos",
                        subtitle: topEmp
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_reg_emp_sub", { real: this.formatNumber(topEmp.realMean, 3), nullVal: this.formatNumber(topEmp.nullMean, 3) })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_reg_obs_sub", { value: this.formatNumber(bestObs.score, 3) })
                    };
                } else if (this.resolvedMode === "survival") {
                    for (bIdx = 1; bIdx < obsList.length; bIdx++) {
                        if (obsList[bIdx].score !== null && (bestObs.score === null || obsList[bIdx].score > bestObs.score)) {
                            bestObs = obsList[bIdx];
                        }
                    }
                    card3 = {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_model_eyebrow"),
                        value: bestObs.score !== null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_surv_val", { name: bestObs.name, cIndex: bestObs.score.toFixed(3) })
                            : bestObs.name,
                        badge: topEmp
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p_perm_badge", { p: this.formatPValue(topEmp.pPermPaired) })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.vs_050_badge"),
                        tone: (topEmp ? topEmp.pPermPaired < 0.05 : (bestObs.score || 0) > 0.55) ? "pos" : "warn",
                        subtitle: topEmp
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_surv_emp_sub", { real: this.formatNumber(topEmp.realMean, 3), nullVal: this.formatNumber(topEmp.nullMean, 3) })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_surv_obs_sub", { value: this.formatNumber(bestObs.score, 3) })
                    };
                } else {
                    for (bIdx = 1; bIdx < obsList.length; bIdx++) {
                        if (obsList[bIdx].score !== null && (bestObs.score === null || obsList[bIdx].score > bestObs.score)) {
                            bestObs = obsList[bIdx];
                        }
                    }
                    var accPctStr = bestObs.score !== null ? (bestObs.score * 100).toFixed(1) + "%" : "-";
                    var pBadge = topEmp
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p_perm_badge", { p: this.formatPValue(topEmp.pPermPaired) })
                        : bestObs.binomP !== null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p_binom_badge", { p: this.formatPValue(bestObs.binomP) })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.selected_badge");
                    var passes = topEmp ? topEmp.pPermPaired < 0.05 : (bestObs.binomP !== null ? bestObs.binomP < 0.05 : false);
                    card3 = {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_model_eyebrow"),
                        value: bestObs.name + " (" + accPctStr + ")",
                        badge: pBadge,
                        tone: passes ? "pos" : "warn",
                        subtitle: bestObs.auroc !== null
                            ? (passes
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_cls_auroc_pass", { auroc: bestObs.auroc.toFixed(3) })
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_cls_auroc_chance", { auroc: bestObs.auroc.toFixed(3) }))
                            : passes
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_cls_pass")
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_cls_chance")
                    };
                }
            } else {
                card3 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.best_model_eyebrow"),
                    value: topEmp ? topEmp.model : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.select_model_placeholder"),
                    badge: topEmp ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.p_short_badge", { p: this.formatPValue(topEmp.pPermPaired) }) : "-",
                    tone: topEmp && topEmp.pPermPaired < 0.05 ? "pos" : "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.select_model_sub")
                };
            }

            // Card 4: Empirical Null Separation
            var card4;
            if (topEmp) {
                card4 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_eyebrow_metric", { metric: topEmp.primaryMetric }),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.cohens_d_val", { value: this.formatNumber(topEmp.cohensD, 2) }),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.paired_p_badge", { p: this.formatPValue(topEmp.pPermPaired) }),
                    tone: topEmp.pPermPaired < 0.05 ? "pos" : "warn",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_sub", { model: topEmp.model, real: this.formatNumber(topEmp.realMean, 3), nullVal: this.formatNumber(topEmp.nullMean, 3), count: topEmp.nIter })
                };
            } else {
                card4 = {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_eyebrow"),
                    value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_ready_val"),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_plan_badge", { perms: this.form.iter2, folds: this.form.iter }),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.kpi.emp_sep_ready_sub")
                };
            }

            return [card1, card2, card3, card4];
        },
        warningList: function() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.warnings).filter(function(w) {
                return Boolean(w);
            });
        },
        summaryStatsRows: function() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.summaryStats);
        },
        vipRows: function() {
            if (!this.result) {
                return [];
            }
            return normalizeArray(this.result.vipSummary);
        },
        plotCards: function() {
            if (!this.result || !this.result.plots) {
                return [];
            }
            var plots = this.result.plots;
            var isCls = this.resolvedMode === "classification";
            var defs = [
                {
                    key: "distributions",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.pub_plots.distributions"),
                    filename: "perm_distributions"
                },
                {
                    key: "chanceCurve",
                    title: isCls
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.pub_plots.chance_curve_cls")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.pub_plots.chance_curve_emp"),
                    filename: "perm_chance_curve"
                },
                {
                    key: "stabilityTrace",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.pub_plots.stability_trace"),
                    filename: "perm_stability_trace"
                }
            ];
            if (this.vipRows.length > 0) {
                defs.push({
                    key: "vipStability",
                    title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.pub_plots.vip_stability", { method: this.resolvedMode === "regression" ? "PLS-R" : "PLS-DA" }),
                    filename: "perm_vip_stability"
                });
            }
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
        isActive: function(active) {
            if (!active) {
                this.cancelValidation();
                this.cancelLearningCurve();
            }
        },
        resampleID: function() {
            this.resetState();
        },
        outcomeMode: function() {
            this.resetState();
        }
    },
    created: function() {
        this._blobRegistry = createBlobRegistry();
        this._permCancelSource = null;
        this._permReqSeq = 0;
        this._lcCancelSource = null;
    },
    deactivated: function() {
        this.cancelValidation();
        this.cancelLearningCurve();
    },
    beforeDestroy: function() {
        this.cancelValidation();
        this.cancelLearningCurve();
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
    },
    methods: {
        cancelValidation: function() {
            this._permReqSeq += 1;
            if (this._permCancelSource) {
                try {
                    this._permCancelSource.cancel("PERM_VALIDATION_CANCELED");
                } catch (e) {
                    // Ignore cancel error
                }
                this._permCancelSource = null;
            }
            this.loading = false;
        },
        cancelLearningCurve: function() {
            if (this._lcCancelSource) {
                try {
                    this._lcCancelSource.cancel("LC_FORECAST_CANCELED");
                } catch (e) {
                    // Ignore cancel error
                }
                this._lcCancelSource = null;
            }
            this.lcLoading = false;
        },
        handleSelectInteractiveView: function(vItem) {
            if (!vItem || vItem.disabled) {
                return;
            }
            this.activeInteractiveView = vItem.key;
        },
        resetState: function() {
            this.cancelValidation();
            this.cancelLearningCurve();
            this.result = null;
            this.errorMessage = "";
            this.isCached = false;
            this.cachedAt = 0;
            this.lcLoading = false;
            this.lcResult = null;
            this.lcError = "";
            this.lcIsCached = false;
            this.lcCachedAt = 0;
            this.lcForm.metric = "auto";
            this.activeInteractiveView = "analytical";
            this.stageView = "interactive";
            this.clearPlotUrls();
        },
        clearPlotUrls: function() {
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
        hydratePlotUrls: function(plots) {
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
        runValidation: function(forceRefresh) {
            if (!this.canRun) {
                return;
            }
            this.cancelValidation();
            var self = this;
            var cancelSrc = axios.CancelToken.source();
            this._permCancelSource = cancelSrc;
            var reqSeq = this._permReqSeq;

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
                outcomeColumn: this.resolvedOutcomeMeta.remapped || "",
                iter: Number(this.form.iter || 5),
                iter2: Number(this.form.iter2 || 50),
                permMode: this.form.permMode || "permute",
                scaleMode: this.form.scaleMode || "standard",
                includePlsda: this.resolvedMode !== "survival" && Boolean(this.form.includePlsda),
                ncomp: Number(this.form.ncomp || 2),
                seed: Number(this.form.seed || 34),
                forceRefresh: Boolean(forceRefresh)
            };
            this.loading = true;
            this.errorMessage = "";
            var userId = (this.$store && this.$store.getters && this.$store.getters.user_id) || "anon";
            var cacheParams = Object.assign({ v: 3, mode: this.resolvedMode }, payload);
            delete cacheParams.forceRefresh;

            withPlotCache(
                "plots/exploration/permutation-chance",
                cacheParams,
                function() {
                    return fetchPermutationChance(payload, { cancelToken: cancelSrc.token });
                },
                {
                    forceRefresh: Boolean(forceRefresh),
                    userId: userId
                }
            )
                .then(function(cacheRes) {
                    if (reqSeq !== self._permReqSeq || self._permCancelSource !== cancelSrc) {
                        return;
                    }
                    self._permCancelSource = null;
                    var resp = cacheRes && cacheRes.response ? cacheRes.response : null;
                    var data = resp && resp.data ? resp.data : null;
                    var msg = data && data.message ? data.message : data;
                    if (!msg || typeof msg !== "object" || (data && data.success === false)) {
                        self.errorMessage = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.perm_failed");
                        self.loading = false;
                        return;
                    }
                    self.result = msg;
                    self.isCached = Boolean(cacheRes && cacheRes.cached);
                    self.cachedAt = cacheRes && cacheRes.cachedAt ? cacheRes.cachedAt : Date.now();
                    self.hydratePlotUrls(msg.plots || {});
                    if (Array.isArray(msg.empiricalDistributions) && msg.empiricalDistributions.length > 0) {
                        self.activeInteractiveView = "density";
                    }
                    self.loading = false;
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || reqSeq !== self._permReqSeq || self._permCancelSource !== cancelSrc) {
                        return;
                    }
                    self._permCancelSource = null;
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.errorMessage = errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.perm_request_failed");
                    self.loading = false;
                });
        },
        explainTopVipInPdp: function() {
            var rows = this.vipRows;
            if (!Array.isArray(rows) || rows.length === 0) {
                return;
            }
            var topFeatures = [];
            for (var i = 0; i < rows.length && topFeatures.length < 4; i++) {
                var r = rows[i];
                var key = (r && (r.feature || r.original)) || "";
                if (key) {
                    topFeatures.push(String(key));
                }
            }
            if (topFeatures.length === 0) {
                return;
            }
            this.$emit("explain-features", {
                features: topFeatures,
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "Permutation VIP"
            });
        },
        explainSingleVipFeature: function(row) {
            if (!row) {
                return;
            }
            var key = row.feature || row.original;
            if (!key) {
                return;
            }
            this.$emit("explain-features", {
                features: [String(key)],
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "Permutation VIP"
            });
        },
        downloadSvg: function(svgRaw, filename) {
            if (!svgRaw) {
                return;
            }
            downloadBase64Svg(svgRaw, (filename || "permutation_plot") + ".svg");
        },
        runLearningCurve: function(forceRefresh) {
            if (!this.canRun) {
                return;
            }
            this.cancelLearningCurve();
            var self = this;
            var cancelSrc = axios.CancelToken.source();
            this._lcCancelSource = cancelSrc;

            var modelIds = normalizeArray(this.selectedModelsIDs)
                .slice(0, 3)
                .map(function(id) {
                    return Number(id);
                })
                .filter(function(id) {
                    return !isNaN(id);
                });
            var presetKey = this.lcForm.targetSizesPreset || "standard";
            var targetSizes = (LC_TARGET_PRESETS[presetKey] || LC_TARGET_PRESETS.standard).slice();
            var payload = {
                resampleID: Number(this.resampleID),
                modelsIDs: modelIds,
                repeats: Number(this.lcForm.repeats || 10),
                evalSplit: 0.25,
                alpha: Number(this.lcForm.alpha || 0.05),
                powerLevels: [0.80, 0.90],
                targetSizes: targetSizes,
                scaleMode: this.lcForm.scaleMode || this.form.scaleMode || "standard",
                seed: 42,
                forceRefresh: Boolean(forceRefresh)
            };
            if (this.lcForm.metric && this.lcForm.metric !== "auto") {
                payload.metric = this.lcForm.metric;
            }

            this.lcLoading = true;
            this.lcError = "";
            var userId = (this.$store && this.$store.getters && this.$store.getters.user_id) || "anon";
            var cacheParams = Object.assign({ v: 1, mode: this.resolvedMode }, payload);
            delete cacheParams.forceRefresh;

            withPlotCache(
                "plots/exploration/learning-curve",
                cacheParams,
                function() {
                    return fetchLearningCurve(payload, { cancelToken: cancelSrc.token });
                },
                {
                    forceRefresh: Boolean(forceRefresh),
                    userId: userId
                }
            )
                .then(function(cacheRes) {
                    if (self._lcCancelSource !== cancelSrc) {
                        return;
                    }
                    var resp = cacheRes && cacheRes.response ? cacheRes.response : null;
                    var data = resp && resp.data ? resp.data : null;
                    var msg = data && data.message ? data.message : data;
                    if (!msg || typeof msg !== "object" || (data && data.success === false)) {
                        self.lcError = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.lc_failed");
                        self.lcLoading = false;
                        return;
                    }
                    self.lcResult = msg;
                    self.lcIsCached = Boolean(cacheRes && cacheRes.cached);
                    self.lcCachedAt = cacheRes && cacheRes.cachedAt ? cacheRes.cachedAt : Date.now();
                    self.lcLoading = false;
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || self._lcCancelSource !== cancelSrc) {
                        return;
                    }
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.lcError = errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.lc_request_failed");
                    self.lcLoading = false;
                });
        },
        downloadLearningCurveSvg: function() {
            if (!this.lcResult) {
                return;
            }
            var fname = "pandora_r" + String(this.resampleID) + "_learning_curve.svg";
            if (this.lcResult.plotSvgHash) {
                downloadSavedObject(this.lcResult.plotSvgHash, fname).catch(function() {});
            } else if (this.lcResult.plots && this.lcResult.plots.learningCurve) {
                downloadBase64Svg(this.lcResult.plots.learningCurve, fname);
            }
        },
        lcFitTagType: function(fit) {
            var st = fit && fit.status ? String(fit.status) : "";
            if (st === "converged") {
                return "success";
            }
            return "warning";
        },
        formatUnitLabel: function(rawUnit) {
            if (!rawUnit || String(rawUnit).toLowerCase() === "samples") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.units.samples");
            }
            return String(rawUnit);
        },
        lcFitStatusLabel: function(fit) {
            var st = fit && fit.status ? String(fit.status) : "";
            if (st === "converged") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.fit_converged");
            }
            if (st === "insufficient_points") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.fit_insufficient");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.fit_flat");
        },
        formatTargetN: function(nVal, unitLabel) {
            if (nVal === null || typeof nVal === "undefined" || !isFinite(Number(nVal))) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.not_reached");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.lc_results.target_n_units", {
                n: String(Math.round(Number(nVal))),
                unit: this.formatUnitLabel(unitLabel)
            });
        },
        formatCiPair: function(lo, hi) {
            if (lo === null || typeof lo === "undefined" || hi === null || typeof hi === "undefined" || isNaN(Number(lo)) || isNaN(Number(hi))) {
                return "-";
            }
            return "[" + Number(lo).toFixed(3) + ", " + Number(hi).toFixed(3) + "]";
        },
        formatExpectedEvents: function(row) {
            if (!row) {
                return "-";
            }
            if (row.requiredEvents != null && !isNaN(Number(row.requiredEvents))) {
                return String(Math.round(Number(row.requiredEvents)));
            }
            var nTot = row.nTotal != null ? Number(row.nTotal) : Number(row.targetSize);
            var evRate = this.lcResult && this.lcResult.eventRate != null ? Number(this.lcResult.eventRate) : NaN;
            if (isFinite(nTot) && isFinite(evRate) && evRate > 0) {
                return String(Math.ceil(nTot * evRate));
            }
            return "-";
        },
        copyGrantStatement: function(text) {
            var self = this;
            var str = String(text || "");
            if (!str) {
                return;
            }
            if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard.writeText(str)
                    .then(function() {
                        self.$message.success(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.grant_copied"));
                    })
                    .catch(function() {
                        self.fallbackCopyText(str);
                    });
                return;
            }
            this.fallbackCopyText(str);
        },
        fallbackCopyText: function(str) {
            try {
                var ta = document.createElement("textarea");
                ta.value = str;
                ta.setAttribute("readonly", "");
                ta.style.position = "fixed";
                ta.style.left = "-9999px";
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
                this.$message.success(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.grant_copied"));
            } catch (e) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.permutationChanceTab.messages.grant_copy_fallback"));
            }
        },
        downloadCsv: function(kind) {
            var prefix = "pandora_r" + String(this.resampleID);
            if (kind === "learningCurve") {
                if (!this.lcResult || !this.lcResult.saveCsvHash) {
                    return;
                }
                downloadSavedObject(this.lcResult.saveCsvHash, prefix + "_learning_curve_forecast.csv");
                return;
            }
            if (!this.result) {
                return;
            }
            var hash = kind === "vip" ? this.result.vipCumCsvHash : this.result.rawFoldsCsvHash;
            if (!hash) {
                return;
            }
            var fname = kind === "vip" ? prefix + "_vip_stability.csv" : prefix + "_permutation_folds.csv";
            downloadSavedObject(hash, fname);
        },
        formatNumber: function(val, decimals) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(typeof decimals === "number" ? decimals : 3);
        },
        formatMeanSd: function(meanVal, sdVal) {
            if (meanVal === null || typeof meanVal === "undefined" || isNaN(Number(meanVal))) {
                return "-";
            }
            var m = Number(meanVal).toFixed(3);
            var s = sdVal !== null && typeof sdVal !== "undefined" && !isNaN(Number(sdVal)) ? Number(sdVal).toFixed(3) : "-";
            return m + " +/- " + s;
        },
        formatMedianIqr: function(medVal, iqrVal) {
            if (medVal === null || typeof medVal === "undefined" || isNaN(Number(medVal))) {
                return "-";
            }
            var m = Number(medVal).toFixed(3);
            var iqr = iqrVal !== null && typeof iqrVal !== "undefined" && !isNaN(Number(iqrVal)) ? Number(iqrVal).toFixed(3) : "-";
            return m + " (" + iqr + ")";
        },
        formatPValue: function(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var num = Number(val);
            if (num < 0.0001) {
                return num.toExponential(2);
            }
            return num.toFixed(4);
        },
        formatPercent: function(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(1) + "%";
        },
        isSignificantP: function(val) {
            return val !== null && typeof val !== "undefined" && !isNaN(Number(val)) && Number(val) < 0.05;
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.permutation-chance-tab {
    padding: 2px 0;
    box-sizing: border-box;
    max-width: 100%;
    min-width: 0;
}

.perm-toolbar-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.perm-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
}

.perm-target-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.target-outcome-badge {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    max-width: 100%;
}

.badge-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #64748b;
}

.badge-outcome-name {
    font-size: 12.5px;
    font-weight: 800;
    color: #0f172a;
}

.badge-classes-pill {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 7px;
    border-radius: 999px;
    background: #dbeafe;
    color: #1e40af;
}

.toolbar-ctrl-inline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.perm-ctrl-with-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.inline-field-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 8px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
}

.chip-lbl {
    font-size: 11.5px;
    font-weight: 700;
    color: #475569;
    white-space: nowrap;
}

.perms-input-num {
    width: 92px;
}

.null-mode-select {
    width: 172px;
    max-width: 100%;
}

.perm-actions-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}

.perm-sub-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 10px;
}

.perm-view-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.perm-view-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #1e293b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
    max-width: 100%;

    &:hover:not(.is-disabled) {
        border-color: #93c5fd;
        background: #f0f9ff;
    }

    &.is-active {
        border-color: #2563eb;
        background: linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%);
        color: #1e3a8a;

        .view-pill-icon {
            color: #2563eb;
        }
        .view-pill-badge {
            background: #2563eb;
            color: #ffffff;
        }
    }

    &.is-disabled {
        opacity: 0.52;
        cursor: not-allowed;
    }
}

.view-pill-icon {
    font-size: 13.5px;
    color: #64748b;
}

.view-pill-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #475569;
}

.perm-stage-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.cached-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #475569;
}

.perm-cap-note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
    font-size: 11.5px;
    color: #92400e;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    padding: 5px 10px;
}

.perm-adv-popover {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.adv-pop-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 6px;
}

.adv-pop-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.adv-lbl {
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
}

.perm-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.perm-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #64748b;
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    &.is-pos {
        border-left-color: #2563eb;
        .kpi-badge {
            background: #dbeafe;
            color: #1e40af;
        }
    }
    &.is-neg {
        border-left-color: #dc2626;
        .kpi-badge {
            background: #fee2e2;
            color: #991b1b;
        }
    }
    &.is-warn {
        border-left-color: #d97706;
        background: #fffbeb;
        .kpi-badge {
            background: #fef3c7;
            color: #92400e;
        }
    }
}

.kpi-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #64748b;
    margin-bottom: 4px;
}

.kpi-main-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.kpi-value {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
}

.kpi-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
}

.kpi-sub {
    margin-top: 4px;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}

.perm-stage-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    margin-bottom: 14px;
    box-sizing: border-box;
    max-width: 100%;

    &.is-split {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.stage-col {
    min-width: 0;
    max-width: 100%;
}

.permutation-plot-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;

    &.is-single-col {
        grid-template-columns: minmax(0, 1fr);
    }
}

.perm-plot-card {
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    padding: 8px;
    min-width: 0;
}

.perm-summary-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
}

.perm-section-card {
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    margin-bottom: 14px;
}

.card-hdr {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
}

.cache-badge {
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
    background: #f1f5f9;
    padding: 2px 8px;
    border-radius: 999px;
}

.vip-feat-link {
    padding: 0;
    border: none;
    background: transparent;
    color: #1e40af;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    text-align: left;

    &:hover {
        text-decoration: underline;
    }
}

@media (max-width: 1024px) {
    .perm-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .perm-stage-grid.is-split,
    .permutation-plot-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media (max-width: 600px) {
    .perm-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }
    .kpi-value {
        font-size: 14.5px;
    }
}

.lc-toolbar-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed #e2e8f0;
}

.lc-toolbar-fields,
.lc-toolbar-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.lc-select-xs {
    width: 82px;
}

.lc-select-sm {
    width: 150px;
}

.lc-select-md {
    width: 162px;
}

.lc-empty-card {
    background: #ffffff;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    padding: 32px 20px;
    text-align: center;
}

.lc-empty-icon {
    font-size: 28px;
    color: #2563eb;
    margin-bottom: 8px;
}

.lc-empty-title {
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 6px;
}

.lc-empty-desc {
    max-width: 620px;
    margin: 0 auto 14px;
    font-size: 12.5px;
    color: #475569;
    line-height: 1.5;
}

.lc-pub-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-sizing: border-box;
    min-width: 0;
}

.lc-pub-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding-bottom: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid #f1f5f9;
}

.lc-pub-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.lc-pub-img-wrap {
    width: 100%;
    overflow-x: auto;
    text-align: center;
}

.lc-pub-img {
    max-width: 100%;
    height: auto;
    border-radius: 6px;
}

.lc-model-hdr-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.lc-target-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
}

.lc-target-chip {
    font-size: 11.5px;
    color: #1e293b;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    padding: 3px 10px;

    &.is-achieved {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #065f46;
    }
}

.lc-table-scroll {
    width: 100%;
    overflow-x: auto;
}

.lc-unit-muted {
    font-size: 11px;
    color: #64748b;
}

.lc-grant-card {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #dbeafe;
    background: #f8fbff;
}

.lc-grant-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 6px;
}

.lc-grant-label {
    font-size: 12px;
    font-weight: 700;
    color: #1e3a8a;
}

.lc-grant-text {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: #1e293b;
}

@media (max-width: 600px) {
    .lc-select-sm,
    .lc-select-md,
    .lc-select-xs {
        width: 100%;
    }
}
</style>
