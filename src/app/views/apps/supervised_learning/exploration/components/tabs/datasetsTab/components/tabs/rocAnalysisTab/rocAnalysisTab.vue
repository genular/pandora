<template>
    <div class="rocAnalysisTab-container">
        <div v-if="isTabDisabled === true">
            <el-alert
                :title="$t('globals.alerts.feature_unavailable_title')"
                :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.alert.disabled_description')"
                type="warning"
                style="margin-top: 16px"
                show-icon
                :closable="false"
            ></el-alert>
        </div>

        <div v-else class="roc-workbench">
            <!-- Unified Top Evaluation Workbench Toolbar (replaces permanent 8-input left sidebar wall) -->
            <div class="roc-toolbar-card">
                <div class="roc-toolbar-row roc-toolbar-top">
                    <!-- Best-First Ranked Model Pills + Overlay Toggle -->
                    <div class="roc-model-pills" role="tablist" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.evaluated_models_aria')">
                        <button
                            v-if="canOverlayModels"
                            type="button"
                            class="roc-model-pill is-overlay-pill"
                            :class="{ 'is-active': overlayModels }"
                            @click="toggleOverlayModels(true)"
                        >
                            <i class="el-icon-data-analysis" aria-hidden="true"></i>
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.overlay_all", { count: rankedModelPills.length }) }}</span>
                        </button>
                        <button
                            v-for="(mPill, mIdx) in rankedModelPills"
                            :key="'rmp-' + mPill.id"
                            type="button"
                            class="roc-model-pill"
                            :class="{
                                'is-active': !overlayModels && activeModelKey === mPill.id,
                                'is-flat': mPill.isFlat
                            }"
                            @click="selectSingleModel(mPill.id)"
                        >
                            <span class="rmp-rank">#{{ mIdx + 1 }}</span>
                            <span class="rmp-name">{{ mPill.id }}</span>
                            <span v-if="mPill.badge" class="rmp-metric">{{ mPill.badge }}</span>
                        </button>
                    </div>

                    <!-- Right Actions: Class Picker, Publication Styling Drawer, RData, Describe, Help -->
                    <div class="roc-top-actions">
                        <div v-if="resolvedPlotMode === 'classification' && availableClassNames.length > 1" class="roc-inline-field">
                            <span class="rif-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.target_class") }}</span>
                            <el-select v-model="activeTargetClass" size="mini" style="width: 138px;" @change="handleTargetClassSelect">
                                <el-option
                                    v-for="clsName in availableClassNames"
                                    :key="'tc-' + clsName"
                                    :label="clsName"
                                    :value="clsName"
                                ></el-option>
                            </el-select>
                        </div>

                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-brush"
                            :type="styleDrawerOpen ? 'primary' : 'default'"
                            @click="styleDrawerOpen = !styleDrawerOpen"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.publication_style") }}
                        </el-button>

                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.recompute_tooltip')" placement="top">
                            <el-button
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-refresh"
                                :loading="loadingPlot"
                                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.recompute_tooltip')"
                                @click="redrawImage(true)"
                            ></el-button>
                        </help-tooltip>

                        <help-tooltip v-if="saveObjectHash" :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.rdata_tooltip')" placement="top">
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-download"
                                @click="downloadRawData"
                            >
                                RData
                            </el-button>
                        </help-tooltip>

                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-document"
                            :disabled="!hasAnyRenderedPlot || loadingPlot"
                            @click="openDescribeDialog"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.describe") }}
                        </el-button>

                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-question"
                            @click="showHelpDialog = true"
                        >
                            {{ $t("globals.help.help") }}
                        </el-button>
                    </div>
                </div>

                <!-- Collapsible Publication R Plot Styling Drawer -->
                <div v-if="styleDrawerOpen" class="roc-style-drawer">
                    <div class="rsd-grid">
                        <div v-if="resolvedPlotMode === 'classification'" class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.outcome_filter") }}</label>
                            <el-select v-model="settingsForm.selectedOutcomeOptionsIDs" collapse-tags multiple size="mini" :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.all_classes_placeholder')">
                                <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="item.class_original" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.ggplot_theme") }}</label>
                            <el-select v-model="settingsForm.theme" size="mini">
                                <el-option v-for="item in selectedOptions.theme" :key="item.id" :label="item.name" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.color_palette") }}</label>
                            <el-select v-model="settingsForm.colorPalette" size="mini">
                                <el-option v-for="item in selectedOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.font_size") }}</label>
                            <el-input-number v-model="settingsForm.fontSize" size="mini" :min="8" :max="36" :step="1" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.point_size") }}</label>
                            <el-input-number v-model="settingsForm.pointSize" size="mini" :min="0.2" :max="8" :step="0.5" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.aspect_ratio") }}</label>
                            <el-input-number v-model="settingsForm.aspect_ratio" size="mini" :min="0.8" :max="2.5" :step="0.1" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.plot_size_in") }}</label>
                            <el-input-number v-model="settingsForm.plot_size" size="mini" :min="5" :max="24" :step="1" controls-position="right"></el-input-number>
                        </div>
                        <div v-if="resolvedPlotMode === 'classification'" class="rsd-item rsd-switch">
                            <div class="pandora-field-label-row">
                                <label>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.ci_ribbon") }}</label>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.ci_ribbon')"
                                    placement="top"
                                ></help-tooltip>
                            </div>
                            <el-switch v-model="settingsForm.showCiRibbon"></el-switch>
                        </div>
                    </div>
                    <div class="rsd-footer">
                        <el-button size="mini" plain @click="resetStyleSettings">{{ $t("globals.buttons.reset_defaults") }}</el-button>
                        <el-button size="mini" type="primary" :loading="loadingPlot" @click="applyPublicationStyling">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.style_drawer.apply_rerender") }}
                        </el-button>
                    </div>
                </div>

                <!-- Row 2: Diagnostic Mode Switcher + Partition Switcher + Interactive/Publication Stage Switcher -->
                <div class="roc-toolbar-row roc-toolbar-bottom">
                    <div class="roc-diag-pills" role="tablist" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.diagnostic_mode_aria')">
                        <help-tooltip
                            v-for="dOpt in diagnosticModeOptions"
                            :key="'dm-' + dOpt.key"
                            :content="dOpt.tooltip"
                            placement="top"
                        >
                            <button
                                type="button"
                                class="roc-diag-pill"
                                :class="{ 'is-active': activeDiagnosticView === dOpt.key }"
                                @click="setDiagnosticView(dOpt.key)"
                            >
                                <i :class="dOpt.icon" aria-hidden="true"></i>
                                <span>{{ dOpt.label }}</span>
                            </button>
                        </help-tooltip>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diagnostic_mode_group')"
                            placement="top"
                        ></help-tooltip>
                    </div>

                    <div class="roc-stage-controls">
                        <span v-if="activeDiagnosticView !== 'confounderAudit'" class="roc-ctrl-with-help">
                            <el-radio-group v-model="evalViewMode" size="mini">
                                <el-radio-button :label="'testing'">{{ $t("globals.common.testing") }}</el-radio-button>
                                <el-radio-button :label="'training'">{{ $t("globals.common.training") }}</el-radio-button>
                                <el-radio-button label="side-by-side">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.side_by_side") }}</el-radio-button>
                            </el-radio-group>
                            <help-tooltip
                                :title="$t('views.apps.supervised_learning.exploration.roc.view_mode')"
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.eval_partition')"
                                placement="top"
                            ></help-tooltip>
                        </span>

                        <span v-if="hasPublicationCounterpart" class="roc-ctrl-with-help">
                            <el-radio-group v-model="stageMode" size="mini">
                                <el-radio-button :label="'interactive'">{{ $t("globals.common.interactive") }}</el-radio-button>
                                <el-radio-button :label="'publication'">{{ $t("globals.common.publication") }}</el-radio-button>
                                <el-radio-button :label="'split'">{{ $t("globals.common.split") }}</el-radio-button>
                            </el-radio-group>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.stage_mode')"
                                placement="top"
                            ></help-tooltip>
                        </span>
                    </div>
                </div>
            </div>

            <!-- Flat Stump Guardrail Banner -->
            <div v-if="!overlayModels && activeModelIsFlat" class="roc-flat-banner">
                <div class="rfb-copy">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.flat_banner.message", { model: activeModelKey }) }}
                    </span>
                </div>
                <el-button
                    v-if="bestNonFlatModelId && bestNonFlatModelId !== activeModelKey"
                    size="mini"
                    type="warning"
                    plain
                    round
                    @click="selectSingleModel(bestNonFlatModelId)"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.flat_banner.switch_button", { model: bestNonFlatModelId }) }} &rarr;
                </el-button>
            </div>

            <!-- 4-Card Mode-Aware Clinical & Diagnostic KPI Strip -->
            <div v-if="activeDiagnosticView !== 'confounderAudit' && evalKpiCards.length > 0" class="roc-kpi-strip">
                <div
                    v-for="(card, idx) in evalKpiCards"
                    :key="'rkpi-' + idx"
                    class="roc-kpi-card"
                    :class="card.tone ? 'is-' + card.tone : ''"
                >
                    <div class="rkpi-eyebrow">{{ card.eyebrow }}</div>
                    <div class="rkpi-main">
                        <span class="rkpi-val">{{ card.value }}</span>
                        <span v-if="card.badge" class="rkpi-badge">{{ card.badge }}</span>
                    </div>
                    <div class="rkpi-sub">{{ card.subtitle }}</div>
                </div>
            </div>

            <!-- Confounder Independence Auditor Stage -->
            <div v-if="activeDiagnosticView === 'confounderAudit'" key="roc-confounder-audit-stage">
                <confounder-audit-panel
                    key="roc-confounder-audit-panel"
                    source="holdout"
                    :resample-id="Number(selectedFeatureSetId) || 0"
                    :model-id="primarySelectedModelId"
                    :ranked-models="availableRankedModels"
                    :outcome-mode="resolvedPlotMode"
                ></confounder-audit-panel>
            </div>

            <!-- Loading / Initial Empty State -->
            <div v-else-if="!hasAnyRenderedPlot && !structuredData" key="roc-empty-stage">
                <plot-viewer
                    src=""
                    :title="workbenchTitle"
                    :loading="loadingPlot"
                    :loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.empty.loading_text')"
                    :error-message="plotErrorMessage"
                    :error-object="plotErrorObj"
                    :error-context="rocRecoveryContext"
                    :empty-title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.empty.title')"
                    :empty-description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.empty.description')"
                    :show-empty-action="true"
                    :empty-action-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.empty.action')"
                    @cancel="cancelPlotRequest"
                    @generate="redrawImage(false)"
                    @recovery-action="handlePlotRecoveryAction"
                ></plot-viewer>
            </div>

            <!-- Main Visual Diagnostic Stage -->
            <div v-else key="roc-main-stage">
                <pandora-recovery-card
                    v-if="(plotErrorObj || plotErrorMessage) && !loadingPlot"
                    :error="plotErrorObj || plotErrorMessage"
                    :context="rocRecoveryContext"
                    :compact="true"
                    :dismissible="true"
                    style="margin-bottom: 12px;"
                    @dismiss="clearRocPlotError"
                    @action="handlePlotRecoveryAction"
                />
                <!-- Interactive Stage (Single Partition or Side-by-Side Testing vs Training) -->
                <div v-if="effectiveStageMode !== 'publication'" key="roc-stage-interactive" class="roc-interactive-stage">
                    <div v-if="loadingPlot" class="pandora-refresh-overlay" role="status" aria-live="polite">
                        <span class="pandora-refresh-pill">
                            <i class="el-icon-loading" aria-hidden="true"></i>
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.empty.updating_text") }}</span>
                        </span>
                    </div>
                    <div class="roc-interactive-grid" :class="{ 'is-dual': evalViewMode === 'side-by-side', 'pandora-stage-refreshing': loadingPlot }">
                        <div v-for="partKey in visiblePartitions" :key="'ic-part-' + partKey" class="roc-stage-col">
                            <roc-interactive-chart
                                :mode="resolvedPlotMode"
                                :sub-view="activeDiagnosticView"
                                :partition="partKey"
                                :structured="structuredData"
                                :pr-curves-raw="rawResponseData ? rawResponseData.prCurves : null"
                                :threshold-raw="rawResponseData ? rawResponseData.thresholdExplorer : null"
                                :delong-raw="rawResponseData ? rawResponseData.delongCI : null"
                                :active-model="activeModelKey"
                                :overlay-models="overlayModels && activeDiagnosticView !== 'cutoff'"
                                :target-class="activeTargetClass"
                                :cutoff-threshold="cutoffThreshold"
                                :queue-id="effectiveQueueId"
                                :resample-id="Number(selectedFeatureSetId) || 0"
                                @select-threshold="handleInteractiveThresholdSelect"
                                @explain-sample="handleExplainSampleInShapley"
                                @explain-feature="handleExplainFeatureInPdp"
                            ></roc-interactive-chart>
                        </div>
                    </div>
                </div>

                <!-- Publication R SVG/PNG Stage (Shown in 'publication' or 'split' modes) -->
                <div v-if="effectiveStageMode !== 'interactive' && hasPublicationCounterpart" key="roc-stage-pub" class="roc-pub-grid" :class="{ 'is-dual': evalViewMode === 'side-by-side' }">
                    <div v-for="partKey in visiblePartitions" :key="'pub-part-' + partKey" class="roc-stage-col">
                        <div class="roc-pub-header">
                            <span class="rph-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.publication.header_title", { partition: getPartitionLabel(partKey) }) }}</span>
                            <span
                                v-if="resolvedPlotMode === 'classification' && activeDiagnosticView === 'roc' && !overlayModels && hasMulticlassOvo(partKey)"
                                class="roc-ctrl-with-help"
                            >
                                <el-radio-group v-model="ovoToggle[partKey]" size="mini">
                                    <el-radio-button :label="'ova'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.publication.one_vs_all") }}</el-radio-button>
                                    <el-radio-button :label="'ovo'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.publication.one_vs_one") }}</el-radio-button>
                                </el-radio-group>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.ova_ovo')"
                                    placement="top"
                                ></help-tooltip>
                            </span>
                        </div>
                        <plot-viewer
                            :src="resolvePublicationUrl(partKey)"
                            :title="getPublicationViewerTitle(partKey)"
                            :filename="'eval_' + resolvedPlotMode + '_' + partKey + '_' + (overlayModels ? 'comparison' : activeModelKey)"
                            :loading="loadingPlot"
                            :error-message="plotErrorMessage"
                            :error-object="plotErrorObj"
                            :error-context="rocRecoveryContext"
                            :show-svg-download="Boolean(resolvePublicationSvg(partKey))"
                            :resolve-svg="buildPublicationSvgGetter(partKey)"
                            stage="exploration"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            compact
                            @cancel="cancelPlotRequest"
                            @generate="redrawImage(true)"
                            @recovery-action="handlePlotRecoveryAction"
                            @rerender="redrawImage(true)"
                            @download-svg="downloadPublicationSvg(partKey)"
                        ></plot-viewer>
                    </div>
                </div>

                <!-- CLASSIFICATION: Interactive Cutoff Operating Bar & Per-Sample Holdout Explorer -->
                <div
                    v-if="resolvedPlotMode === 'classification' && activeCutoffConfig"
                    class="roc-cutoff-workbench-card"
                >
                    <div class="rcw-header">
                        <div class="rcw-title-wrap">
                            <span class="rcw-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.title") }}</span>
                            <span class="rcw-sub">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.model_label") }} <strong>{{ activeModelKey }}</strong> &middot;
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.positive_class_label") }} <strong>{{ activeTargetClass }}</strong> &middot;
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.partition_label") }} <strong>{{ getPartitionLabel(primaryEvalPartition) }}</strong>
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.counts_parens", { nPos: activeCutoffConfig.nPos, nNeg: activeCutoffConfig.nNeg }) }}
                            </span>
                        </div>
                        <div class="rcw-presets">
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.preset_default_050')" placement="top">
                                <el-button size="mini" :type="Math.abs(cutoffThreshold - 0.5) < 0.005 ? 'primary' : 'default'" plain round @click="applyCutoffPreset('default_050')">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.preset_default_050") }}</el-button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.preset_youden')" placement="top">
                                <el-button size="mini" plain round @click="applyCutoffPreset('youden')">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.preset_youden") }}</el-button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.preset_f1')" placement="top">
                                <el-button size="mini" plain round @click="applyCutoffPreset('f1')">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.preset_f1") }}</el-button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.preset_sens90')" placement="top">
                                <el-button size="mini" plain round @click="applyCutoffPreset('sens90')">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.preset_sens90") }}</el-button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.preset_spec90')" placement="top">
                                <el-button size="mini" plain round @click="applyCutoffPreset('spec90')">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.preset_spec90") }}</el-button>
                            </help-tooltip>
                        </div>
                    </div>

                    <div class="rcw-slider-row">
                        <span class="rcw-slider-lbl">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.slider_label") }} <strong>{{ cutoffThreshold.toFixed(2) }}</strong></span>
                        <div class="rcw-slider-track">
                            <el-slider v-model="cutoffThreshold" :min="0.01" :max="0.99" :step="0.01" :show-tooltip="true"></el-slider>
                        </div>
                        <el-input-number v-model="cutoffThreshold" :min="0.01" :max="0.99" :step="0.01" :precision="2" size="mini" controls-position="right"></el-input-number>
                    </div>

                    <div v-if="activeCutoffPoint" class="rcw-metrics-layout">
                        <div class="rcw-cm-grid">
                            <div class="cm-box cm-tp">
                                <span class="cm-tag">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.cm_tp") }}</span>
                                <strong>{{ activeCutoffPoint.tp }}</strong>
                            </div>
                            <div class="cm-box cm-fp">
                                <span class="cm-tag">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.cm_fp") }}</span>
                                <strong>{{ activeCutoffPoint.fp }}</strong>
                            </div>
                            <div class="cm-box cm-fn">
                                <span class="cm-tag">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.cm_fn") }}</span>
                                <strong>{{ activeCutoffPoint.fn }}</strong>
                            </div>
                            <div class="cm-box cm-tn">
                                <span class="cm-tag">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.cm_tn") }}</span>
                                <strong>{{ activeCutoffPoint.tn }}</strong>
                            </div>
                        </div>

                        <div class="rcw-op-stats">
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_sensitivity") }}</span><strong>{{ formatEvalPct(activeCutoffPoint.sensitivity) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_specificity") }}</span><strong>{{ formatEvalPct(activeCutoffPoint.specificity) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_ppv") }}</span><strong>{{ formatEvalPct(activeCutoffPoint.ppv) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_npv") }}</span><strong>{{ formatEvalPct(activeCutoffPoint.npv) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_f1") }}</span><strong>{{ formatEvalNum(activeCutoffPoint.f1, 3) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_balanced_acc") }}</span><strong>{{ formatEvalPct(activeCutoffPoint.balancedAccuracy) }}</strong></div>
                            <div class="op-chip"><span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.stat_youden_j") }}</span><strong>{{ formatEvalNum(activeCutoffPoint.youdenJ, 3) }}</strong></div>
                        </div>
                    </div>

                    <!-- Per-Sample Holdout Table with 1-Click Shapley Handoff -->
                    <div v-if="holdoutSampleRows.length > 0" class="rcw-samples-section">
                        <div class="rcw-samples-bar">
                            <div class="rcw-samples-title">
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.samples_title", { threshold: cutoffThreshold.toFixed(2) }) }}
                                <el-tag size="mini" :type="misclassifiedHoldoutCount > 0 ? 'danger' : 'success'" effect="plain" style="margin-left: 6px;">
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.misclassified_tag", { errors: misclassifiedHoldoutCount, total: holdoutSampleRows.length }) }}
                                </el-tag>
                            </div>
                            <span class="roc-ctrl-with-help">
                                <el-radio-group v-model="sampleFilterMode" size="mini">
                                    <el-radio-button :label="'all'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.filter_all", { count: holdoutSampleRows.length }) }}</el-radio-button>
                                    <el-radio-button :label="'errors'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.filter_errors", { count: misclassifiedHoldoutCount }) }}</el-radio-button>
                                    <el-radio-button :label="'borderline'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.filter_borderline", { count: borderlineHoldoutCount }) }}</el-radio-button>
                                </el-radio-group>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.borderline_filter')"
                                    placement="top"
                                ></help-tooltip>
                            </span>
                        </div>

                        <el-table :data="pagedHoldoutSampleRows" size="mini" border stripe max-height="260" style="width: 100%;" @sort-change="handleHoldoutSortChange">
                            <el-table-column prop="sampleId" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.sample_id')" width="120" sortable="custom"></el-table-column>
                            <el-table-column prop="trueClass" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.observed_class')" min-width="115" sortable="custom"></el-table-column>
                            <el-table-column prop="predProb" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.p_positive')" width="115" align="center" sortable="custom">
                                <template slot-scope="scope">
                                    <strong>{{ formatEvalNum(scope.row.predProb, 3) }}</strong>
                                </template>
                            </el-table-column>
                            <el-table-column prop="predAtCutoff" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.call_at_cutoff')" min-width="115"></el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.outcome')" width="132" align="center">
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.isError ? 'danger' : 'success'" effect="plain">
                                        {{ scope.row.outcomeTag }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.local_attribution')" width="156" align="center">
                                <template slot-scope="scope">
                                    <el-button
                                        type="text"
                                        size="mini"
                                        icon="el-icon-aim"
                                        class="explain-sample-link"
                                        @click="handleExplainSampleInShapley({ sampleId: scope.row.sampleId, model: activeModelKey })"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.explain_in_shapley") }} &rarr;
                                    </el-button>
                                </template>
                            </el-table-column>
                        </el-table>
                        <div v-if="filteredHoldoutSampleRows.length > 25" class="roc-table-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="holdoutPage"
                                :page-size.sync="holdoutPageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="filteredHoldoutSampleRows.length"
                                :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                @size-change="holdoutPage = 1"
                            ></el-pagination>
                        </div>
                    </div>
                </div>

                <!-- CLASSIFICATION: Pairwise DeLong Model Comparison + Deduplicated DeLong 95% CI Tables -->
                <div v-if="resolvedPlotMode === 'classification' && (pairwiseDeLongRows.length > 0 || deduplicatedDelongRows.length > 0)" class="roc-tables-grid">
                    <el-card v-if="pairwiseDeLongRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.pairwise_delong_header", { partition: getPartitionLabel(primaryEvalPartition) }) }}</span>
                            <el-tag size="mini" type="info" effect="plain">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.positive_tag", { className: activeTargetClass }) }}</el-tag>
                        </div>
                        <el-table :data="pagedPairwiseDeLongRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.model_comparison')" min-width="165">
                                <template slot-scope="scope">
                                    <strong>{{ scope.row.modelA }}</strong> {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.vs_label") }} <span>{{ scope.row.modelB }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.auroc_ab')" width="132" align="center">
                                <template slot-scope="scope">
                                    {{ formatEvalNum(scope.row.aucA, 3) }} / {{ formatEvalNum(scope.row.aucB, 3) }}
                                </template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.delta_auroc')" width="108" align="center">
                                <template slot-scope="scope">
                                    <span :class="scope.row.deltaAuc > 0 ? 'pos-delta' : ''">{{ scope.row.deltaAuc >= 0 ? '+' : '' }}{{ formatEvalNum(scope.row.deltaAuc, 3) }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.delong_z')" width="110" align="center">
                                <template slot="header">
                                    <span class="roc-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.delong_z") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_delong_z')" placement="top"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.zStat, 2) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.p_value')" width="98" align="center">
                                <template slot-scope="scope">{{ formatEvalP(scope.row.pValue) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.bh_fdr_q')" width="118" align="center">
                                <template slot="header">
                                    <span class="roc-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.bh_fdr_q") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_bh_fdr_q')" placement="top"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.bhAdjP !== null && Number(scope.row.bhAdjP) < 0.05 ? 'success' : 'info'" effect="plain">
                                        {{ formatEvalP(scope.row.bhAdjP) }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                        </el-table>
                        <div v-if="pairwiseDeLongRows.length > 25" class="roc-table-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="pairwiseDeLongPage"
                                :page-size.sync="pairwiseDeLongPageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="pairwiseDeLongRows.length"
                                :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                @size-change="pairwiseDeLongPage = 1"
                            ></el-pagination>
                        </div>
                    </el-card>

                    <el-card v-if="deduplicatedDelongRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.delong_summary_header") }}</span>
                        </div>
                        <el-table :data="pagedDeduplicatedDelongRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column prop="split" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.partition')" width="92"></el-table-column>
                            <el-table-column prop="model" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.model')" min-width="110">
                                <template slot-scope="scope">
                                    <strong>{{ scope.row.model }}</strong>
                                </template>
                            </el-table-column>
                            <el-table-column prop="classLabel" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.class_col')" min-width="105" show-overflow-tooltip></el-table-column>
                            <el-table-column label="AUROC" width="84" align="center">
                                <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.auc, 3) }}</strong></template>
                            </el-table-column>
                            <el-table-column prop="ciRange" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.ci_95_delong')" width="142" align="center"></el-table-column>
                            <el-table-column label="PR-AUC" width="84" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.prAuc, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.brier_ece')" width="138" align="center">
                                <template slot="header">
                                    <span class="roc-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.brier_ece") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_brier_ece')" placement="top"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">{{ scope.row.brierEceLabel }}</template>
                            </el-table-column>
                            <el-table-column prop="countsLabel" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.pos_neg')" width="92" align="center"></el-table-column>
                        </el-table>
                        <div v-if="deduplicatedDelongRows.length > 25" class="roc-table-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="delongSummaryPage"
                                :page-size.sync="delongSummaryPageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="deduplicatedDelongRows.length"
                                :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                @size-change="delongSummaryPage = 1"
                            ></el-pagination>
                        </div>
                    </el-card>
                </div>

                <!-- REGRESSION: Metrics Summary + Holdout Outlier Table with Shapley Handoff -->
                <div v-if="resolvedPlotMode === 'regression'" class="roc-tables-grid">
                    <el-card v-if="regressionMetricsRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.regression_summary_header") }}</div>
                        <el-table :data="regressionMetricsRows" size="mini" border stripe style="width: 100%;">
                            <el-table-column prop="split" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.partition')" width="95"></el-table-column>
                            <el-table-column prop="model" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.model')" min-width="115"></el-table-column>
                            <el-table-column prop="n" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.n_col')" width="66" align="center"></el-table-column>
                            <el-table-column label="RMSE" width="90" align="center">
                                <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.RMSE, 3) }}</strong></template>
                            </el-table-column>
                            <el-table-column label="MAE" width="90" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.MAE, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="R²" width="86" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.Rsquared, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.pearson_r')" width="95" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.PearsonR, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.spearman_rho')" width="110" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.SpearmanRho, 3) }}</template>
                            </el-table-column>
                        </el-table>
                    </el-card>

                    <el-card v-if="regressionHoldoutSampleRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.regression_residuals_header", { model: activeModelKey }) }}</span>
                            <el-tag size="mini" type="info" effect="plain">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.sorted_by_std_resid") }}</el-tag>
                        </div>
                        <el-table :data="pagedRegressionHoldoutRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column prop="sampleId" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.sample_id')" width="118"></el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.observed')" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.observed, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.predicted')" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.predicted, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.residual')" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.residual, 3) }}</template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.std_resid')" width="96" align="center">
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.isOutlier ? 'danger' : 'info'" effect="plain">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.sd_value", { value: formatEvalNum(scope.row.stdResidual, 2) }) }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.local_attribution')" min-width="145" align="center">
                                <template slot-scope="scope">
                                    <el-button
                                        type="text"
                                        size="mini"
                                        icon="el-icon-aim"
                                        class="explain-sample-link"
                                        @click="handleExplainSampleInShapley({ sampleId: scope.row.sampleId, model: activeModelKey })"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.explain_in_shapley") }} &rarr;
                                    </el-button>
                                </template>
                            </el-table-column>
                        </el-table>
                        <div v-if="regressionHoldoutSampleRows.length > 25" class="roc-table-pagination">
                            <el-pagination
                                background
                                small
                                :current-page.sync="regHoldoutPage"
                                :page-size.sync="regHoldoutPageSize"
                                :page-sizes="[25, 50, 100]"
                                :total="regressionHoldoutSampleRows.length"
                                :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                @size-change="regHoldoutPage = 1"
                            ></el-pagination>
                        </div>
                    </el-card>
                </div>

                <!-- SURVIVAL: Concordance & Cox Summary Table -->
                <el-card v-if="resolvedPlotMode === 'survival' && survivalMetricsRows.length > 0" shadow="never" class="mode-metrics-card" style="margin-top: 12px;">
                    <div slot="header" class="mode-metrics-header">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.survival_summary_header") }}</div>
                    <el-table :data="survivalMetricsRows" size="mini" border stripe style="width: 100%;">
                        <el-table-column prop="model" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.model')" min-width="115"></el-table-column>
                        <el-table-column prop="engine" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.engine')" width="115"></el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.test_cindex')" width="132" align="center">
                            <template slot="header">
                                <span class="roc-th-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.test_cindex") }}</span>
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_test_cindex')" placement="top"></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.testCIndex, 3) }}</strong></template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.train_cindex')" width="134" align="center">
                            <template slot="header">
                                <span class="roc-th-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.train_cindex") }}</span>
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_train_cindex')" placement="top"></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope">{{ formatEvalNum(scope.row.trainCIndex, 3) }}</template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.logrank_p')" width="128" align="center">
                            <template slot="header">
                                <span class="roc-th-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.logrank_p") }}</span>
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_logrank_p')" placement="top"></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope">{{ formatEvalP(scope.row.logRankPValue) }}</template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.hazard_ratio_ci')" min-width="195" align="center">
                            <template slot="header">
                                <span class="roc-th-help">
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.hazard_ratio_ci") }}</span>
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.col_hr_ci')" placement="top"></help-tooltip>
                                </span>
                            </template>
                            <template slot-scope="scope">{{ formatHrCi(scope.row) }}</template>
                        </el-table-column>
                        <el-table-column prop="nActiveFeatures" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tables.active_features')" width="125" align="center"></el-table-column>
                    </el-table>
                </el-card>
            </div>

            <!-- Help Dialog -->
            <el-dialog :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.title')" :visible.sync="showHelpDialog" width="680px">
                <div class="help-dialog-content">
                    <h4>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.section_classification") }}</h4>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.roc_delong_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.roc_delong_body") }}
                    </p>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.pr_auc_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.pr_auc_body") }}
                    </p>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.calibration_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.calibration_body") }}
                    </p>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.dca_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.dca_body") }}
                    </p>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.shapley_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.shapley_body") }}
                    </p>

                    <h4>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.section_cutoffs") }}</h4>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.cutoffs_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.cutoffs_body") }}
                    </p>
                    <p>
                        <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.multiclass_label") }}</strong>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.multiclass_body") }}
                    </p>

                    <h4>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.section_regression") }}</h4>
                    <p>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.regression_body") }}
                    </p>

                    <h4>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.section_survival") }}</h4>
                    <p>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.survival_body") }}
                    </p>

                    <h4>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.section_confounder") }}</h4>
                    <p>
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.help_dialog.confounder_body") }}
                    </p>
                </div>
                <span slot="footer" class="dialog-footer">
                    <el-button size="small" @click="showHelpDialog = false">{{ $t("globals.buttons.close") }}</el-button>
                </span>
            </el-dialog>

            <!-- Safe Plain-Text Structured Describe Dialog -->
            <el-dialog
                :visible.sync="showDescribeDialog"
                fullscreen
                modal-append-to-body
                lock-scroll
                custom-class="full-dialog roc-full-dialog"
                @close="cancelDescribeRequest"
            >
                <template slot="title">
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.describe_dialog.title") }}</span>
                </template>
                <div
                    class="describe-dialog-body"
                    v-loading="describeLoading"
                    :element-loading-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.describe_dialog.loading_text')"
                >
                    <div v-if="describeBlocks.length > 0" class="description-content">
                        <template v-for="(blk, bIdx) in describeBlocks">
                            <h3 v-if="blk.type === 'heading'" :key="'db-' + bIdx" class="desc-heading">{{ blk.text }}</h3>
                            <p v-else :key="'db-' + bIdx" class="desc-para">{{ blk.text }}</p>
                        </template>
                    </div>
                    <div v-else-if="describeError" class="loading-message">
                        <el-alert :title="describeError" type="error" show-icon :closable="false"></el-alert>
                    </div>
                    <div v-else class="loading-message">
                        <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.describe_dialog.analyzing_text") }}</p>
                    </div>
                </div>
                <span slot="footer" class="dialog-footer">
                    <el-button :disabled="!describeResult" @click="copyToClipboard($event)">{{ $t("globals.buttons.copy") }}</el-button>
                    <el-button @click="showDescribeDialog = false">{{ $t("globals.buttons.close") }}</el-button>
                </span>
            </el-dialog>
        </div>
    </div>
</template>

<script>
import axios from "axios";
import { fetchGraphModelSummaryMultiClass, downloadSavedObject } from "@/api/plots";
import { openaiApi } from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import RocInteractiveChart from "./components/RocInteractiveChart";
import ConfounderAuditPanel from "@/views/apps/supervised_learning/exploration/components/ConfounderAuditPanel.vue";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    isValidPlotPayload,
    makePlotSvgResolver,
    readRegisteredBlobAsBase64,
    resolvePlotMediaSlot,
    stripBase64Prefix,
} from "@/utils/plotMedia";
import { withPlotCache, buildPlotCacheKey, deleteCachedPlotResponse } from "@/utils/plotCache";
import { extractStructuredError } from "@/utils/errorRecovery";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";
var VALID_VIEW_MODES = ["testing", "training", "side-by-side"];
var VALID_STAGE_MODES = ["interactive", "publication", "split"];
var DEFAULT_ROC_SETTINGS = {
    theme: "theme_bw",
    colorPalette: "Set1",
    aspect_ratio: 1,
    plot_size: 8,
    fontSize: 14,
    pointSize: 0.8,
    labelSize: 3.88,
    showCiRibbon: true,
    selectedOutcomeOptionsIDs: []
};

var EMPTY_PLOT_URLS = Object.freeze({
    training: {},
    testing: {}
});

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function arraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function(v) {
            return String(v);
        })
        .join(",");
}

function clampFinite(val, min, max, fallback) {
    if (typeof val !== "number" || !isFinite(val)) {
        return fallback;
    }
    if (val < min) return min;
    if (val > max) return max;
    return val;
}

function buildAssetKey(section, kind, modelKey) {
    return section + "|" + kind + "|" + modelKey;
}

export default {
    name: "rocAnalysisTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
        RocInteractiveChart,
        ConfounderAuditPanel
    },
    props: {
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        },
        isActive: {
            type: Boolean,
            default: true
        },
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        }
    },
    data: function() {
        return {
            loadingPlot: false,
            plotErrorMessage: "",
            plotErrorObj: null,
            isPlotCached: false,
            plotCachedAt: 0,

            evalViewMode: "testing",
            stageMode: "interactive",
            styleDrawerOpen: false,

            classificationView: "roc",
            regressionView: "obs_pred",
            survivalView: "km_curve",

            activeModelKey: "",
            overlayModels: false,
            activeTargetClass: "",
            ovoToggle: {
                testing: "ova",
                training: "ova"
            },

            cutoffThreshold: 0.5,
            sampleFilterMode: "all",
            holdoutPage: 1,
            holdoutPageSize: 25,
            holdoutSortProp: "",
            holdoutSortOrder: "",
            regHoldoutPage: 1,
            regHoldoutPageSize: 25,
            pairwiseDeLongPage: 1,
            pairwiseDeLongPageSize: 25,
            delongSummaryPage: 1,
            delongSummaryPageSize: 25,

            plotUrls: EMPTY_PLOT_URLS,
            svgAvailability: Object.freeze({}),
            publicationLoaded: false,
            trainingModelKeys: [],
            testingModelKeys: [],
            saveObjectHash: "",
            rawResponseData: null,

            selectedOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes
            },
            settingsForm: Object.assign({}, DEFAULT_ROC_SETTINGS),

            showHelpDialog: false,
            showDescribeDialog: false,
            describeLoading: false,
            describeError: "",
            describeResult: null
        };
    },
    computed: {
        effectiveQueueId: function() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.selectedQueueID) || 0;
        },
        selectedQueueID: function() {
            return this.$store.getters.pandoraExplorationSelectedQueueID;
        },
        selectedFeatureSetId: function() {
            return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
        },
        selectedModelsIDs: function() {
            return this.$store.getters.pandoraExplorationSelectedModelId || [];
        },
        selectedOutcomeOptions: function() {
            return this.$store.getters.pandoraExplorationSelectedOutcomeOptions || [];
        },
        selectedOutcomeOptionsIDs: function() {
            return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs || [];
        },
        displayVariableImportance: function() {
            return this.$store.getters.pandoraExplorationDisplayVariableImportance || [];
        },
        resolvedPlotMode: function() {
            if (this.rawResponseData && this.rawResponseData.outcomeMode) {
                return String(this.rawResponseData.outcomeMode);
            }
            if (this.outcomeMode === "regression" || this.outcomeMode === "survival") {
                return this.outcomeMode;
            }
            return "classification";
        },
        workbenchTitle: function() {
            if (this.resolvedPlotMode === "survival") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.titles.survival");
            }
            if (this.resolvedPlotMode === "regression") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.titles.regression");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.titles.classification");
        },
        structuredData: function() {
            return this.rawResponseData && this.rawResponseData.structured ? this.rawResponseData.structured : null;
        },
        rankedModelPills: function() {
            var struct = this.structuredData;
            var self = this;
            if (struct && Array.isArray(struct.rankedModels) && struct.rankedModels.length > 0) {
                return struct.rankedModels.map(function(rm) {
                    var badge = "";
                    if (rm.isFlat) {
                        badge = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.flat_stump_badge");
                    } else if (typeof rm.primaryMetricValue === "number" && isFinite(rm.primaryMetricValue)) {
                        badge = (rm.primaryMetricName || "") + " " + rm.primaryMetricValue.toFixed(3);
                    }
                    return {
                        id: String(rm.id),
                        modelID: rm.modelID,
                        isFlat: Boolean(rm.isFlat),
                        badge: badge
                    };
                });
            }
            var fallbackKeys = this.testingModelKeys.length > 0 ? this.testingModelKeys : this.trainingModelKeys;
            return fallbackKeys
                .filter(function(k) {
                    return k !== "comparison";
                })
                .map(function(k) {
                    return { id: String(k), modelID: null, isFlat: false, badge: "" };
                });
        },
        bestNonFlatModelId: function() {
            for (var i = 0; i < this.rankedModelPills.length; i++) {
                if (!this.rankedModelPills[i].isFlat) {
                    return this.rankedModelPills[i].id;
                }
            }
            return this.rankedModelPills.length > 0 ? this.rankedModelPills[0].id : "";
        },
        activeModelIsFlat: function() {
            for (var i = 0; i < this.rankedModelPills.length; i++) {
                if (this.rankedModelPills[i].id === this.activeModelKey) {
                    return Boolean(this.rankedModelPills[i].isFlat);
                }
            }
            return false;
        },
        canOverlayModels: function() {
            return this.resolvedPlotMode !== "survival" && this.rankedModelPills.length > 1;
        },
        availableClassNames: function() {
            var struct = this.structuredData;
            if (struct && Array.isArray(struct.classes) && struct.classes.length > 0) {
                return struct.classes.slice();
            }
            var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
            var out = [];
            for (var i = 0; i < opts.length; i++) {
                if (opts[i] && opts[i].class_original && out.indexOf(opts[i].class_original) === -1) {
                    out.push(opts[i].class_original);
                }
            }
            return out;
        },
        availableRankedModels: function() {
            var out = [];
            for (var i = 0; i < this.rankedModelPills.length; i++) {
                var p = this.rankedModelPills[i];
                if (p && p.modelID !== null && p.modelID !== undefined && isFinite(Number(p.modelID)) && Number(p.modelID) > 0) {
                    out.push({
                        modelID: Number(p.modelID),
                        id: p.id,
                        label: p.id + (p.badge ? " (" + p.badge + ")" : "")
                    });
                }
            }
            if (out.length === 0 && Array.isArray(this.selectedModelsIDs)) {
                for (var j = 0; j < this.selectedModelsIDs.length; j++) {
                    var mid = Number(this.selectedModelsIDs[j]);
                    if (isFinite(mid) && mid > 0) {
                        out.push({
                            modelID: mid,
                            label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.toolbar.model_fallback", { id: String(mid) })
                        });
                    }
                }
            }
            return out;
        },
        primarySelectedModelId: function() {
            for (var i = 0; i < this.rankedModelPills.length; i++) {
                var p = this.rankedModelPills[i];
                if (p && p.id === this.activeModelKey && p.modelID !== null && p.modelID !== undefined && isFinite(Number(p.modelID))) {
                    return Number(p.modelID);
                }
            }
            if (this.availableRankedModels.length > 0) {
                return this.availableRankedModels[0].modelID;
            }
            return 0;
        },
        diagnosticModeOptions: function() {
            if (this.resolvedPlotMode === "regression") {
                return [
                    {
                        key: "obs_pred",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.obs_pred"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_obs_pred"),
                        icon: "el-icon-data-line"
                    },
                    {
                        key: "residuals_pred",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.residuals_pred"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_residuals_pred"),
                        icon: "el-icon-aim"
                    },
                    {
                        key: "confounderAudit",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.confounder_audit"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_confounder_audit"),
                        icon: "el-icon-s-check"
                    }
                ];
            }
            if (this.resolvedPlotMode === "survival") {
                return [
                    {
                        key: "km_curve",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.km_curve"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_km_curve"),
                        icon: "el-icon-data-line"
                    },
                    {
                        key: "hr_forest",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.hr_forest"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_hr_forest"),
                        icon: "el-icon-s-operation"
                    },
                    {
                        key: "confounderAudit",
                        label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.confounder_audit"),
                        tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_confounder_audit"),
                        icon: "el-icon-s-check"
                    }
                ];
            }
            return [
                {
                    key: "roc",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.roc"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_roc"),
                    icon: "el-icon-data-line"
                },
                {
                    key: "pr",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.pr"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_pr"),
                    icon: "el-icon-s-marketing"
                },
                {
                    key: "calibration",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.calibration"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_calibration"),
                    icon: "el-icon-odometer"
                },
                {
                    key: "dca",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.dca"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_dca"),
                    icon: "el-icon-first-aid-kit"
                },
                {
                    key: "cutoff",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.cutoff"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_cutoff"),
                    icon: "el-icon-aim"
                },
                {
                    key: "confounderAudit",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.diagnostic_modes.confounder_audit"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.tooltips.diag_confounder_audit"),
                    icon: "el-icon-s-check"
                }
            ];
        },
        activeDiagnosticView: function() {
            if (this.resolvedPlotMode === "regression") {
                return this.regressionView;
            }
            if (this.resolvedPlotMode === "survival") {
                return this.survivalView;
            }
            return this.classificationView;
        },
        hasPublicationCounterpart: function() {
            if (this.activeDiagnosticView === "confounderAudit") {
                return false;
            }
            if (this.resolvedPlotMode === "classification") {
                return this.classificationView === "roc" || this.classificationView === "pr";
            }
            return true;
        },
        effectiveStageMode: function() {
            if (!this.hasPublicationCounterpart) {
                return "interactive";
            }
            return this.stageMode;
        },
        visiblePartitions: function() {
            if (this.resolvedPlotMode === "survival" && this.survivalView === "hr_forest") {
                return ["testing"];
            }
            if (this.evalViewMode === "side-by-side") {
                return ["testing", "training"];
            }
            return [this.evalViewMode === "training" ? "training" : "testing"];
        },
        primaryEvalPartition: function() {
            return this.evalViewMode === "training" ? "training" : "testing";
        },
        hasAnyRenderedPlot: function() {
            return this.trainingModelKeys.length > 0 || this.testingModelKeys.length > 0 || Boolean(this.structuredData);
        },
        rocRecoveryContext: function() {
            return {
                view: "exploration_roc",
                queueId: this.effectiveQueueId,
                resampleId: Number(this.selectedFeatureSetId) || 0,
                outcomeMode: this.resolvedPlotMode,
                diagnosticView: this.activeDiagnosticView,
                allowRetry: true
            };
        },
        activeCutoffConfig: function() {
            if (!this.rawResponseData || !this.rawResponseData.thresholdExplorer) {
                return null;
            }
            var partObj = this.rawResponseData.thresholdExplorer[this.primaryEvalPartition];
            if (!partObj || !this.activeModelKey || !partObj[this.activeModelKey]) {
                return null;
            }
            var byCls = partObj[this.activeModelKey];
            if (this.activeTargetClass && byCls[this.activeTargetClass]) {
                return byCls[this.activeTargetClass];
            }
            var keys = Object.keys(byCls);
            return keys.length > 0 ? byCls[keys[0]] : null;
        },
        activeCutoffPoint: function() {
            var cfg = this.activeCutoffConfig;
            if (!cfg || !Array.isArray(cfg.grid) || cfg.grid.length === 0) {
                return null;
            }
            var target = Number(this.cutoffThreshold || 0.5);
            var best = cfg.grid[0];
            var bestDiff = Math.abs(Number(best.threshold) - target);
            for (var i = 1; i < cfg.grid.length; i++) {
                var diff = Math.abs(Number(cfg.grid[i].threshold) - target);
                if (diff < bestDiff) {
                    bestDiff = diff;
                    best = cfg.grid[i];
                }
            }
            return best;
        },
        evalKpiCards: function() {
            var mk = this.activeModelKey;
            if (!mk && this.rankedModelPills.length > 0) {
                mk = this.rankedModelPills[0].id;
            }
            if (!mk || !this.rawResponseData) {
                return [];
            }

            var part = this.primaryEvalPartition;
            var partLbl = part === "testing"
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.holdout_short")
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.train_cv_short");

            if (this.resolvedPlotMode === "regression") {
                var regM = this.rawResponseData.regressionMetrics && this.rawResponseData.regressionMetrics[part]
                    ? this.rawResponseData.regressionMetrics[part][mk]
                    : null;
                var regTr = this.rawResponseData.regressionMetrics && this.rawResponseData.regressionMetrics.training
                    ? this.rawResponseData.regressionMetrics.training[mk]
                    : null;
                if (!regM) return [];
                return [
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_rmse_eyebrow", { partition: partLbl }),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_rmse_val", { value: this.formatEvalNum(regM.RMSE, 3) }),
                        badge: mk,
                        subtitle: regTr && part === "testing"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_rmse_sub_train", { value: this.formatEvalNum(regTr.RMSE, 3), n: regM.n || "-" })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_rmse_sub_n", { n: regM.n || "-" }),
                        tone: "primary"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_mae_eyebrow", { partition: partLbl }),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_mae_val", { value: this.formatEvalNum(regM.MAE, 3) }),
                        badge: this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_outliers_badge", this.regressionOutlierCount, { count: this.regressionOutlierCount }),
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_outliers_sub"),
                        tone: "emerald"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_r2_eyebrow"),
                        value: this.formatEvalNum(regM.Rsquared, 3),
                        badge: regTr && part === "testing" ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_train_badge", { value: this.formatEvalNum(regTr.Rsquared, 3) }) : "",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_r2_sub", { partition: String(partLbl).toLowerCase() }),
                        tone: "indigo"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_corr_eyebrow"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_r_val", { value: this.formatEvalNum(regM.PearsonR, 3) }),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_rho_badge", { value: this.formatEvalNum(regM.SpearmanRho, 3) }),
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.reg_corr_sub"),
                        tone: "amber"
                    }
                ];
            }

            if (this.resolvedPlotMode === "survival") {
                var sm = this.rawResponseData.survivalMetrics ? this.rawResponseData.survivalMetrics[mk] : null;
                if (!sm) return [];
                return [
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_cindex_eyebrow"),
                        value: this.formatEvalNum(sm.testCIndex, 3),
                        badge: mk,
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_cindex_sub", { value: this.formatEvalNum(sm.trainCIndex, 3) }),
                        tone: "primary"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_logrank_eyebrow"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_logrank_val", { value: this.formatEvalP(sm.logRankPValue) }),
                        badge: sm.logRankPValue != null && Number(sm.logRankPValue) < 0.05
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_significant")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_stratified"),
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_logrank_sub", { value: this.formatEvalNum(sm.riskMedianTrain, 3) }),
                        tone: sm.logRankPValue != null && Number(sm.logRankPValue) < 0.05 ? "emerald" : "neutral"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_hr_eyebrow"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_hr_val", { value: this.formatEvalNum(sm.hazardRatio, 2) }),
                        badge: sm.hrLower95 != null && sm.hrUpper95 != null ? "[" + Number(sm.hrLower95).toFixed(2) + ", " + Number(sm.hrUpper95).toFixed(2) + "]" : "",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_hr_sub"),
                        tone: "indigo"
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_features_eyebrow"),
                        value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_features_val", { count: String(sm.nActiveFeatures != null ? sm.nActiveFeatures : "-") }),
                        badge: sm.engine || mk,
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.surv_features_sub"),
                        tone: "amber"
                    }
                ];
            }

            // Classification KPI Cards
            var cls = this.activeTargetClass;
            var ciSec = this.rawResponseData.delongCI && this.rawResponseData.delongCI[part] ? this.rawResponseData.delongCI[part][mk] : null;
            var ciTrSec = this.rawResponseData.delongCI && this.rawResponseData.delongCI.training ? this.rawResponseData.delongCI.training[mk] : null;
            var ciEntry = ciSec && cls && ciSec[cls] ? ciSec[cls] : (ciSec ? ciSec[Object.keys(ciSec)[0]] : null);
            var ciTrEntry = ciTrSec && cls && ciTrSec[cls] ? ciTrSec[cls] : (ciTrSec ? ciTrSec[Object.keys(ciTrSec)[0]] : null);

            var prSec = this.rawResponseData.prCurves && this.rawResponseData.prCurves[part] && this.rawResponseData.prCurves[part][mk]
                ? this.rawResponseData.prCurves[part][mk]
                : null;
            var prEntry = prSec && cls && prSec[cls] ? prSec[cls] : (prSec ? prSec[Object.keys(prSec)[0]] : null);

            var structPart = this.structuredData && this.structuredData.partitions && this.structuredData.partitions[part]
                ? this.structuredData.partitions[part][mk]
                : null;
            var calEntry = structPart && structPart.calibration
                ? ((cls && structPart.calibration[cls]) || structPart.calibration[Object.keys(structPart.calibration)[0]])
                : null;
            var dcaEntry = structPart && structPart.dca
                ? ((cls && structPart.dca[cls]) || structPart.dca[Object.keys(structPart.dca)[0]])
                : null;

            var trainPrefix = ciTrEntry && part === "testing" && ciTrEntry.auc != null
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_train_prefix", { value: this.formatEvalNum(ciTrEntry.auc, 3) })
                : "";
            var targetLabel = cls || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_primary_fallback");

            var cards = [];
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_disc_eyebrow", { partition: partLbl, model: mk }),
                value: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_auroc_val", { value: ciEntry && ciEntry.auc != null ? this.formatEvalNum(ciEntry.auc, 3) : "-" }),
                badge: ciEntry ? this.formatCiBracket(ciEntry.lower95, ciEntry.upper95) : "",
                subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_target_sub", { trainPrefix: trainPrefix, target: targetLabel }),
                tone: "primary"
            });

            var prRatio = prEntry && prEntry.prAucIntegral != null && prEntry.prevalenceBaseline > 0
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_pr_ratio", { ratio: (Number(prEntry.prAucIntegral) / Number(prEntry.prevalenceBaseline)).toFixed(2) })
                : "";
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_pr_eyebrow"),
                value: prEntry && prEntry.prAucIntegral != null ? this.formatEvalNum(prEntry.prAucIntegral, 3) : "-",
                badge: prRatio,
                subtitle: prEntry && prEntry.prevalenceBaseline != null
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_pr_sub_prev", { baseline: this.formatEvalNum(prEntry.prevalenceBaseline, 3), nPos: prEntry.nPos, nNeg: prEntry.nNeg })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_pr_sub_default"),
                tone: "emerald"
            });

            var skillPrefix = calEntry && typeof calEntry.brierSkillScore === "number" && isFinite(calEntry.brierSkillScore)
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_skill_prefix", { signed: (calEntry.brierSkillScore >= 0 ? "+" : "") + (calEntry.brierSkillScore * 100).toFixed(1) })
                : "";
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_cal_eyebrow"),
                value: calEntry && calEntry.brierScore != null
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_brier_val", { value: this.formatEvalNum(calEntry.brierScore, 3) })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_pending"),
                badge: calEntry && calEntry.ece != null
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_ece_badge", { value: this.formatEvalNum(calEntry.ece, 3) })
                    : "",
                subtitle: calEntry
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_cal_sub_slope", { skillPrefix: skillPrefix, slope: this.formatEvalNum(calEntry.calibrationSlope, 2) })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_cal_sub_default"),
                tone: "indigo"
            });

            var youdenPreset = this.activeCutoffConfig && this.activeCutoffConfig.presets ? this.activeCutoffConfig.presets.youden : null;
            var dcaWindow = dcaEntry && typeof dcaEntry.usefulRangeMin === "number" && typeof dcaEntry.usefulRangeMax === "number"
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_dca_window", { min: dcaEntry.usefulRangeMin.toFixed(2), max: dcaEntry.usefulRangeMax.toFixed(2) })
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_dca_default");
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_cutoff_eyebrow"),
                value: youdenPreset && youdenPreset.threshold != null
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_thr_opt_val", { value: Number(youdenPreset.threshold).toFixed(2) })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_thr_cur_val", { value: this.cutoffThreshold.toFixed(2) }),
                badge: youdenPreset
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.kpi.cls_sens_spec_badge", { sens: this.formatEvalPct(youdenPreset.sensitivity), spec: this.formatEvalPct(youdenPreset.specificity) })
                    : "",
                subtitle: dcaWindow,
                tone: "amber"
            });

            return cards;
        },
        pairwiseDeLongRows: function() {
            if (!this.structuredData || !this.structuredData.pairwiseDeLong) {
                return [];
            }
            var sec = this.structuredData.pairwiseDeLong[this.primaryEvalPartition];
            if (!sec || !Array.isArray(sec.pairs)) {
                return [];
            }
            return sec.pairs;
        },
        pagedPairwiseDeLongRows: function() {
            var rows = this.pairwiseDeLongRows;
            var start = (this.pairwiseDeLongPage - 1) * this.pairwiseDeLongPageSize;
            return rows.slice(start, start + this.pairwiseDeLongPageSize);
        },
        deduplicatedDelongRows: function() {
            if (!this.rawResponseData || !this.rawResponseData.delongCI) {
                return [];
            }
            var isBin = Boolean(this.structuredData && this.structuredData.isBinary);
            var primaryCls = this.activeTargetClass || (this.structuredData && this.structuredData.primaryClass) || "";
            var ciObj = this.rawResponseData.delongCI;
            var prAll = this.rawResponseData.prCurves || {};
            var structParts = (this.structuredData && this.structuredData.partitions) || {};
            var rows = [];
            var splits = ["testing", "training"];

            for (var s = 0; s < splits.length; s++) {
                var sp = splits[s];
                var sec = ciObj[sp];
                if (!sec || typeof sec !== "object") continue;

                var orderedModels = this.rankedModelPills.map(function(p) {
                    return p.id;
                });
                var rawModels = Object.keys(sec);
                for (var rm = 0; rm < rawModels.length; rm++) {
                    if (rawModels[rm] !== "comparison" && rawModels[rm].indexOf("_multiclass") === -1 && orderedModels.indexOf(rawModels[rm]) === -1) {
                        orderedModels.push(rawModels[rm]);
                    }
                }

                for (var m = 0; m < orderedModels.length; m++) {
                    var mk = orderedModels[m];
                    var entry = sec[mk];
                    if (!entry || typeof entry !== "object") continue;

                    var subKeys = Object.keys(entry);
                    if (isBin && primaryCls && entry[primaryCls]) {
                        subKeys = [primaryCls];
                    } else if (isBin && subKeys.length > 1) {
                        subKeys = [subKeys[0]];
                    }

                    for (var k = 0; k < subKeys.length; k++) {
                        var ck = subKeys[k];
                        var sub = entry[ck];
                        if (!sub || typeof sub !== "object" || typeof sub.auc === "undefined") continue;

                        var prM = prAll[sp] && prAll[sp][mk] && prAll[sp][mk][ck] ? prAll[sp][mk][ck] : null;
                        var calM = structParts[sp] && structParts[sp][mk] && structParts[sp][mk].calibration && structParts[sp][mk].calibration[ck]
                            ? structParts[sp][mk].calibration[ck]
                            : null;
                        var brierEce = calM && calM.brierScore != null && calM.ece != null
                            ? Number(calM.brierScore).toFixed(3) + " / " + Number(calM.ece).toFixed(3)
                            : "-";

                        rows.push({
                            split: sp === "testing" ? this.$t("globals.common.testing") : this.$t("globals.common.training"),
                            model: mk,
                            classLabel: ck,
                            auc: sub.auc,
                            ciRange: this.formatCiBracket(sub.lower95, sub.upper95),
                            prAuc: prM ? prM.prAucIntegral : null,
                            brierEceLabel: brierEce,
                            countsLabel: sub.nPos != null && sub.nNeg != null ? String(sub.nPos) + " / " + String(sub.nNeg) : "-"
                        });
                    }
                }
            }
            return rows;
        },
        pagedDeduplicatedDelongRows: function() {
            var rows = this.deduplicatedDelongRows;
            var start = (this.delongSummaryPage - 1) * this.delongSummaryPageSize;
            return rows.slice(start, start + this.delongSummaryPageSize);
        },
        holdoutSampleRows: function() {
            if (!this.structuredData || !this.structuredData.partitions || !this.structuredData.partitions.testing) {
                return [];
            }
            var mObj = this.structuredData.partitions.testing[this.activeModelKey];
            if (!mObj || !Array.isArray(mObj.holdoutSamples) || mObj.holdoutSamples.length === 0) {
                return [];
            }
            var thr = Number(this.cutoffThreshold || 0.5);
            var self = this;
            var posCls = (this.structuredData && this.structuredData.primaryClass) || this.activeTargetClass || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.default_positive");
            var allCls = this.availableClassNames;
            var negCls = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.default_negative");
            for (var c = 0; c < allCls.length; c++) {
                if (allCls[c] !== posCls) {
                    negCls = allCls[c];
                    break;
                }
            }
            var isBin = Boolean(this.structuredData && this.structuredData.isBinary);

            return mObj.holdoutSamples.map(function(s) {
                var prob = Number(s.predProb);
                var callPos = isFinite(prob) && prob >= thr;
                var predLbl = isBin ? (callPos ? posCls : negCls) : (callPos ? posCls : self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.not_class", { className: posCls }));
                var truePos = Boolean(s.isPositive);
                var isErr = callPos !== truePos;
                var tag = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.tag_correct");
                if (callPos && truePos) tag = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.tag_tp");
                else if (!callPos && !truePos) tag = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.tag_tn");
                else if (callPos && !truePos) tag = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.tag_fp");
                else tag = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.cutoff.tag_fn");

                return {
                    sampleId: s.sampleId,
                    trueClass: s.trueClass,
                    predProb: s.predProb,
                    predAtCutoff: predLbl,
                    isError: isErr,
                    isBorderline: isFinite(prob) && Math.abs(prob - thr) <= 0.15,
                    outcomeTag: tag
                };
            });
        },
        misclassifiedHoldoutCount: function() {
            var c = 0;
            for (var i = 0; i < this.holdoutSampleRows.length; i++) {
                if (this.holdoutSampleRows[i].isError) c += 1;
            }
            return c;
        },
        borderlineHoldoutCount: function() {
            var c = 0;
            for (var i = 0; i < this.holdoutSampleRows.length; i++) {
                if (this.holdoutSampleRows[i].isBorderline) c += 1;
            }
            return c;
        },
        filteredHoldoutSampleRows: function() {
            if (this.sampleFilterMode === "errors") {
                return this.holdoutSampleRows.filter(function(r) {
                    return r.isError;
                });
            }
            if (this.sampleFilterMode === "borderline") {
                return this.holdoutSampleRows.filter(function(r) {
                    return r.isBorderline;
                });
            }
            return this.holdoutSampleRows;
        },
        sortedHoldoutSampleRows: function() {
            var rows = this.filteredHoldoutSampleRows;
            var prop = this.holdoutSortProp;
            var order = this.holdoutSortOrder;
            if (!prop || !order || rows.length <= 1) {
                return rows;
            }
            var dir = order === "descending" ? -1 : 1;
            return rows.slice().sort(function(a, b) {
                if (prop === "predProb") {
                    var n1 = a && a.predProb !== null && typeof a.predProb !== "undefined" ? Number(a.predProb) : NaN;
                    var n2 = b && b.predProb !== null && typeof b.predProb !== "undefined" ? Number(b.predProb) : NaN;
                    var f1 = isFinite(n1);
                    var f2 = isFinite(n2);
                    if (!f1 && !f2) return 0;
                    if (!f1) return 1;
                    if (!f2) return -1;
                    if (n1 === n2) return 0;
                    return (n1 < n2 ? -1 : 1) * dir;
                }
                var s1 = String((a && a[prop]) || "").toLowerCase();
                var s2 = String((b && b[prop]) || "").toLowerCase();
                if (s1 === s2) return 0;
                return (s1 < s2 ? -1 : 1) * dir;
            });
        },
        pagedHoldoutSampleRows: function() {
            var rows = this.sortedHoldoutSampleRows;
            var start = (this.holdoutPage - 1) * this.holdoutPageSize;
            return rows.slice(start, start + this.holdoutPageSize);
        },
        regressionMetricsRows: function() {
            if (!this.rawResponseData || !this.rawResponseData.regressionMetrics) {
                return [];
            }
            var rows = [];
            var reg = this.rawResponseData.regressionMetrics;
            var splits = ["testing", "training"];
            for (var s = 0; s < splits.length; s++) {
                var sp = splits[s];
                var sec = reg[sp];
                if (!sec || typeof sec !== "object") continue;
                var mks = Object.keys(sec);
                for (var m = 0; m < mks.length; m++) {
                    var mk = mks[m];
                    var val = sec[mk];
                    if (val && typeof val === "object") {
                        rows.push({
                            split: sp === "testing" ? this.$t("globals.common.testing") : this.$t("globals.common.training"),
                            model: mk,
                            n: val.n,
                            RMSE: val.RMSE,
                            MAE: val.MAE,
                            Rsquared: val.Rsquared,
                            PearsonR: val.PearsonR,
                            SpearmanRho: val.SpearmanRho
                        });
                    }
                }
            }
            return rows;
        },
        regressionHoldoutSampleRows: function() {
            if (!this.structuredData || !this.structuredData.partitions || !this.structuredData.partitions.testing) {
                return [];
            }
            var mObj = this.structuredData.partitions.testing[this.activeModelKey];
            if (!mObj || !Array.isArray(mObj.points)) {
                return [];
            }
            return mObj.points.slice().sort(function(a, b) {
                return Math.abs(Number(b.stdResidual || 0)) - Math.abs(Number(a.stdResidual || 0));
            });
        },
        pagedRegressionHoldoutRows: function() {
            var rows = this.regressionHoldoutSampleRows;
            var start = (this.regHoldoutPage - 1) * this.regHoldoutPageSize;
            return rows.slice(start, start + this.regHoldoutPageSize);
        },
        regressionOutlierCount: function() {
            var c = 0;
            for (var i = 0; i < this.regressionHoldoutSampleRows.length; i++) {
                if (this.regressionHoldoutSampleRows[i].isOutlier) c += 1;
            }
            return c;
        },
        survivalMetricsRows: function() {
            if (!this.rawResponseData || !this.rawResponseData.survivalMetrics) {
                return [];
            }
            var surv = this.rawResponseData.survivalMetrics;
            var keys = Object.keys(surv);
            var out = [];
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (surv[k] && typeof surv[k] === "object") {
                    out.push(Object.assign({ model: k }, surv[k]));
                }
            }
            return out;
        },
        describeBlocks: function() {
            if (!this.describeResult || typeof this.describeResult !== "string") {
                return [];
            }
            var lines = this.describeResult.split(/\r?\n/);
            var blocks = [];
            var buf = [];
            var flushBuf = function() {
                if (buf.length > 0) {
                    blocks.push({ type: "para", text: buf.join(" ").replace(/\*\*/g, "") });
                    buf = [];
                }
            };
            for (var i = 0; i < lines.length; i++) {
                var raw = lines[i].trim();
                if (!raw) {
                    flushBuf();
                    continue;
                }
                if (/^#{1,4}\s+/.test(raw)) {
                    flushBuf();
                    blocks.push({ type: "heading", text: raw.replace(/^#{1,4}\s+/, "").replace(/\*\*/g, "") });
                } else {
                    buf.push(raw);
                }
            }
            flushBuf();
            return blocks;
        }
    },
    created: function() {
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._isDestroyed = false;
        this._cancelSource = null;
        this._describeCancelSource = null;
        this._reqSeq = 0;
        this._renderEpoch = 0;
        this._pubEpoch = 0;
        this._isFullFetchInFlight = false;
        this._pubFetchInFlight = false;
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._pngStore = Object.create(null);
        this._svgResolvers = Object.create(null);
        this._isHydratingRoc = false;
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._lastOutcomeSig = arraySig(this.selectedOutcomeOptionsIDs);

        var self = this;
        this._debouncedFetch = debounce(function() {
            if (!self._isViewActive || self.isTabDisabled || self.selectedModelsIDs.length === 0) {
                self._isDirty = true;
                return;
            }
            self._isDirty = false;
            self.handleFetchSummaryPlots(false);
        }, 220);
        this._debouncedPersist = debounce(function() {
            self.persistRocState();
        }, 250);

        this.hydrateRocState(true);
    },
    mounted: function() {
        this._isViewActive = Boolean(this.isActive);
        if (this.settingsForm.selectedOutcomeOptionsIDs.length === 0) {
            this.settingsForm.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs.length > 0 ? this.selectedOutcomeOptionsIDs.slice() : [0];
        }
        if (this.isTabDisabled === false && this.selectedModelsIDs.length > 0) {
            if (this._isViewActive) {
                this.syncViewRouteQuery();
                this.handleFetchSummaryPlots(false);
            } else {
                this._isDirty = true;
            }
        }
    },
    activated: function() {
        this._isViewActive = true;
        this.syncViewRouteQuery();
        if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
            this._isDirty = false;
            this.handleFetchSummaryPlots(false);
        }
    },
    deactivated: function() {
        this._isViewActive = false;
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        if (this.loadingPlot || this._cancelSource) {
            this._isDirty = true;
        }
        this.cancelPlotRequest();
        this.cancelDescribeRequest();
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        this._renderEpoch += 1;
        this._pubEpoch += 1;
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        if (this._debouncedPersist && typeof this._debouncedPersist.clear === "function") {
            this._debouncedPersist.clear();
        }
        this.cancelPlotRequest();
        this.cancelDescribeRequest();
        this.clearPlotAssets();
    },
    methods: {
        getPartitionLabel: function(partKey) {
            return partKey === "testing"
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.testing_holdout")
                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.training_cv");
        },
        getPublicationViewerTitle: function(partKey) {
            var partition = partKey === "testing" ? this.$t("globals.common.testing") : this.$t("globals.common.training");
            var scope = this.overlayModels
                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.model_comparison")
                : this.activeModelKey;
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.partitions.pub_title", {
                partition: partition,
                scope: scope
            });
        },
        getStorageScope: function() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) return "";
            return "exp:q" + String(qid) + ":s" + String(sid) + ":roc_v2";
        },
        syncViewRouteQuery: function() {
            if (!this._isViewActive || this.isTabDisabled) return;
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            if (p !== EXPLORATION_ROUTE_PATH) return;
            replaceRouteQuery(
                this.$router,
                this.$route,
                { view: this.evalViewMode || "testing" },
                { view: "testing" }
            );
        },
        hydrateRocState: function(includeUrlQuery) {
            this._isHydratingRoc = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var hasSaved = saved !== null && typeof saved === "object" && !Array.isArray(saved);

            var rawUrlView = includeUrlQuery && this.$route && this.$route.query ? firstQueryScalar(this.$route.query.view) : undefined;
            if (typeof rawUrlView === "string" && VALID_VIEW_MODES.indexOf(rawUrlView) !== -1) {
                this.evalViewMode = rawUrlView;
            } else if (hasSaved && typeof saved.evalViewMode === "string" && VALID_VIEW_MODES.indexOf(saved.evalViewMode) !== -1) {
                this.evalViewMode = saved.evalViewMode;
            } else {
                this.evalViewMode = "testing";
            }

            if (hasSaved && typeof saved.stageMode === "string" && VALID_STAGE_MODES.indexOf(saved.stageMode) !== -1) {
                this.stageMode = saved.stageMode;
            } else {
                this.stageMode = "interactive";
            }

            if (hasSaved && typeof saved.classificationView === "string") {
                this.classificationView = saved.classificationView;
            }
            if (hasSaved && typeof saved.overlayModels === "boolean") {
                this.overlayModels = saved.overlayModels;
            }
            if (hasSaved && typeof saved.activeModelKey === "string") {
                this.activeModelKey = saved.activeModelKey;
            }

            var cleanSettings = sanitizeScalarObject(
                hasSaved && saved.settingsForm ? saved.settingsForm : null,
                DEFAULT_ROC_SETTINGS
            );
            this.settingsForm.theme = cleanSettings.theme;
            this.settingsForm.colorPalette = cleanSettings.colorPalette;
            this.settingsForm.aspect_ratio = clampFinite(Number(cleanSettings.aspect_ratio), 0.8, 4, DEFAULT_ROC_SETTINGS.aspect_ratio);
            this.settingsForm.plot_size = clampFinite(Number(cleanSettings.plot_size), 4, 48, DEFAULT_ROC_SETTINGS.plot_size);
            this.settingsForm.fontSize = clampFinite(Number(cleanSettings.fontSize), 8, 64, DEFAULT_ROC_SETTINGS.fontSize);
            this.settingsForm.pointSize = clampFinite(Number(cleanSettings.pointSize), 0.1, 12, DEFAULT_ROC_SETTINGS.pointSize);
            this.settingsForm.labelSize = clampFinite(Number(cleanSettings.labelSize), 0.1, 64, DEFAULT_ROC_SETTINGS.labelSize);
            this.settingsForm.showCiRibbon = hasSaved && saved.settingsForm && typeof saved.settingsForm.showCiRibbon === "boolean"
                ? saved.settingsForm.showCiRibbon
                : DEFAULT_ROC_SETTINGS.showCiRibbon;
            this.settingsForm.selectedOutcomeOptionsIDs = Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                ? this.selectedOutcomeOptionsIDs.slice()
                : [0];

            this._isHydratingRoc = false;
        },
        persistRocState: function() {
            if (this._isHydratingRoc) return;
            var scope = this.getStorageScope();
            if (!scope) return;
            writeSessionState(scope, {
                evalViewMode: this.evalViewMode,
                stageMode: this.stageMode,
                classificationView: this.classificationView,
                overlayModels: Boolean(this.overlayModels),
                activeModelKey: this.activeModelKey || "",
                settingsForm: {
                    theme: this.settingsForm.theme,
                    colorPalette: this.settingsForm.colorPalette,
                    aspect_ratio: this.settingsForm.aspect_ratio,
                    plot_size: this.settingsForm.plot_size,
                    fontSize: this.settingsForm.fontSize,
                    pointSize: this.settingsForm.pointSize,
                    labelSize: this.settingsForm.labelSize,
                    showCiRibbon: Boolean(this.settingsForm.showCiRibbon)
                }
            });
        },
        selectSingleModel: function(modelId) {
            if (!modelId) return;
            this.overlayModels = false;
            this.activeModelKey = String(modelId);
            this.holdoutPage = 1;
            this.regHoldoutPage = 1;
            this.persistRocState();
        },
        handleHoldoutSortChange: function(sortEvent) {
            this.holdoutSortProp = sortEvent && sortEvent.order ? sortEvent.prop : "";
            this.holdoutSortOrder = sortEvent && sortEvent.order ? sortEvent.order : "";
            this.holdoutPage = 1;
        },
        toggleOverlayModels: function(val) {
            this.overlayModels = Boolean(val);
            this.persistRocState();
        },
        setDiagnosticView: function(viewKey) {
            if (this.resolvedPlotMode === "regression") {
                this.regressionView = viewKey;
            } else if (this.resolvedPlotMode === "survival") {
                this.survivalView = viewKey;
            } else {
                this.classificationView = viewKey;
                if (viewKey === "cutoff") {
                    this.overlayModels = false;
                }
            }
            this.persistRocState();
        },
        handleTargetClassSelect: function() {
            this.persistRocState();
        },
        handleInteractiveThresholdSelect: function(thr) {
            if (typeof thr === "number" && isFinite(thr)) {
                this.cutoffThreshold = Math.max(0.01, Math.min(0.99, Number(thr.toFixed(2))));
            }
        },
        handleExplainSampleInShapley: function(payload) {
            if (!payload || !payload.sampleId) return;
            this.$emit("explain-features", {
                sampleId: String(payload.sampleId),
                model: String(payload.model || this.activeModelKey || ""),
                mode: "local",
                plotKeys: ["iml_shapley", "lime"],
                source: "rocAnalysisTab"
            });
        },
        handleExplainFeatureInPdp: function(featName) {
            if (!featName) return;
            this.$emit("explain-features", {
                features: [String(featName)],
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "rocAnalysisTab"
            });
        },
        resetStyleSettings: function() {
            var keepOut = this.settingsForm.selectedOutcomeOptionsIDs.slice();
            this.settingsForm = Object.assign({}, DEFAULT_ROC_SETTINGS, {
                selectedOutcomeOptionsIDs: keepOut
            });
            this.persistRocState();
        },
        applyPublicationStyling: function() {
            if (this.stageMode === "interactive" && this.hasPublicationCounterpart) {
                this.stageMode = "split";
            }
            this.styleDrawerOpen = false;
            this.redrawImage(true);
        },
        hasMulticlassOvo: function(partKey) {
            return Boolean(
                this.plotUrls &&
                this.plotUrls[partKey] &&
                this.plotUrls[partKey].auc_roc_multiclass &&
                this.plotUrls[partKey].auc_roc_multiclass[this.activeModelKey]
            );
        },
        resolvePublicationSlot: function(partKey) {
            if (this.resolvedPlotMode === "regression") {
                var rKind = this.regressionView === "residuals_pred" ? "residuals_pred" : "obs_pred";
                if (this.overlayModels) {
                    return { kind: "comparison", key: rKind };
                }
                return { kind: rKind, key: this.activeModelKey };
            }
            if (this.resolvedPlotMode === "survival") {
                var sKind = this.survivalView === "hr_forest" ? "hr_forest" : "km_curve";
                return { kind: sKind, key: this.activeModelKey };
            }
            if (this.classificationView === "pr") {
                if (this.overlayModels) {
                    return { kind: "pr_comparison", key: "comparison" };
                }
                return { kind: "pr_curves", key: this.activeModelKey };
            }
            if (this.overlayModels) {
                return { kind: "comparison", key: "comparison" };
            }
            if (this.ovoToggle[partKey] === "ovo" && this.hasMulticlassOvo(partKey)) {
                return { kind: "auc_roc_multiclass", key: this.activeModelKey };
            }
            return { kind: "auc_roc", key: this.activeModelKey };
        },
        resolvePublicationUrl: function(partKey) {
            var slot = this.resolvePublicationSlot(partKey);
            var sec = this.plotUrls[partKey];
            if (!sec || !sec[slot.kind]) return "";
            return sec[slot.kind][slot.key] || "";
        },
        resolvePublicationSvg: function(partKey) {
            var slot = this.resolvePublicationSlot(partKey);
            var aKey = buildAssetKey(partKey, slot.kind, slot.key);
            return this._svgStore ? (this._svgStore[aKey] || "") : "";
        },
        buildPublicationSvgGetter: function(partKey) {
            var self = this;
            return function() {
                var raw = self.resolvePublicationSvg(partKey);
                return makePlotSvgResolver(raw)();
            };
        },
        downloadPublicationSvg: function(partKey) {
            var svgRaw = this.resolvePublicationSvg(partKey);
            if (!svgRaw) {
                this.$message.warning(this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.messages.svg_unavailable"));
                return;
            }
            var slot = this.resolvePublicationSlot(partKey);
            var self = this;
            downloadPlotSvgAsset(svgRaw, "pandora_" + partKey + "_" + slot.kind + "_" + slot.key + ".svg").then(function(ok) {
                if (!ok && !self._isDestroyed) {
                    self.$message.warning(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.messages.svg_unavailable"));
                }
            });
        },
        cancelPlotRequest: function() {
            this._reqSeq += 1;
            this._pubEpoch += 1;
            this._isFullFetchInFlight = false;
            this._pubFetchInFlight = false;
            if (this._cancelSource) {
                this._cancelSource.cancel("Evaluation plot request cancelled");
                this._cancelSource = null;
            }
            this.loadingPlot = false;
        },
        cancelDescribeRequest: function() {
            if (this._describeCancelSource) {
                this._describeCancelSource.cancel("Describe request cancelled");
                this._describeCancelSource = null;
            }
            this.describeLoading = false;
        },
        clearPlotAssets: function() {
            this._renderEpoch += 1;
            this._pubEpoch += 1;
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._pngStore = Object.create(null);
            this._svgResolvers = Object.create(null);
            this.plotUrls = EMPTY_PLOT_URLS;
            this.svgAvailability = Object.freeze({});
            this.publicationLoaded = false;
            this.trainingModelKeys = [];
            this.testingModelKeys = [];
            this.saveObjectHash = "";
            this.rawResponseData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        clearRocPlotError: function() {
            this.plotErrorMessage = "";
            this.plotErrorObj = null;
        },
        handlePlotRecoveryAction: function(action) {
            if (action && action.id === "retry") {
                this.redrawImage(true);
            }
        },
        scheduleDirtyOrRefresh: function() {
            this.plotErrorMessage = "";
            this.plotErrorObj = null;
            if (this.isTabDisabled || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                this.cancelPlotRequest();
                this.clearPlotAssets();
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this.cancelPlotRequest();
                return;
            }
            this._debouncedFetch();
        },
        parseSectionPlotsAsync: function(sectionName, sectionObj, registry, cancelToken) {
            var kindUrls = {
                auc_roc: {},
                auc_roc_multiclass: {},
                comparison: {},
                pr_curves: {},
                pr_comparison: {},
                obs_pred: {},
                residuals_pred: {},
                km_curve: {},
                hr_forest: {}
            };
            if (!sectionObj || typeof sectionObj !== "object") {
                return Promise.resolve({
                    urls: kindUrls,
                    modelKeys: [],
                    svgEntries: Object.create(null),
                    pngEntries: Object.create(null),
                    svgAvail: Object.create(null),
                    hasAnyPlot: false,
                    stale404: false
                });
            }
            var kindNames = [
                "auc_roc",
                "auc_roc_multiclass",
                "comparison",
                "pr_curves",
                "pr_comparison",
                "obs_pred",
                "residuals_pred",
                "km_curve",
                "hr_forest"
            ];
            var tasks = [];
            for (var k = 0; k < kindNames.length; k++) {
                var baseKind = kindNames[k];
                var svgGroup = sectionObj[baseKind];
                var pngGroup = sectionObj[baseKind + "_png"];
                var keySet = Object.create(null);
                var allKeys = [];
                if (pngGroup && typeof pngGroup === "object") {
                    var pkList = Object.keys(pngGroup);
                    for (var p = 0; p < pkList.length; p++) {
                        if (!keySet[pkList[p]]) {
                            keySet[pkList[p]] = true;
                            allKeys.push(pkList[p]);
                        }
                    }
                }
                if (svgGroup && typeof svgGroup === "object") {
                    var skList = Object.keys(svgGroup);
                    for (var s = 0; s < skList.length; s++) {
                        if (!keySet[skList[s]]) {
                            keySet[skList[s]] = true;
                            allKeys.push(skList[s]);
                        }
                    }
                }
                for (var idx = 0; idx < allKeys.length; idx++) {
                    (function(bKind, mKey, rawPng, rawSvg) {
                        tasks.push(
                            resolvePlotMediaSlot(rawPng, rawSvg, registry, { cancelToken: cancelToken }).then(function(slot) {
                                var svgVal = slot.isRef ? slot.svgHash : slot.hasSvg && typeof rawSvg === "string" ? rawSvg : "";
                                var pngLegacy = !slot.isRef && typeof rawPng === "string" && isValidPlotPayload(rawPng) ? rawPng : "";
                                return {
                                    baseKind: bKind,
                                    modelKey: mKey,
                                    url: slot.url || "",
                                    hasSvg: Boolean(slot.hasSvg),
                                    svgVal: svgVal,
                                    pngLegacy: pngLegacy,
                                    stale404: Boolean(slot.stale404)
                                };
                            })
                        );
                    })(
                        baseKind,
                        allKeys[idx],
                        pngGroup && typeof pngGroup === "object" ? pngGroup[allKeys[idx]] : undefined,
                        svgGroup && typeof svgGroup === "object" ? svgGroup[allKeys[idx]] : undefined
                    );
                }
            }

            return Promise.all(tasks).then(function(results) {
                var svgEntries = Object.create(null);
                var pngEntries = Object.create(null);
                var svgAvail = Object.create(null);
                var hasAnyPlot = false;
                var anyStale404 = false;

                for (var i = 0; i < results.length; i++) {
                    var item = results[i];
                    if (item.stale404) {
                        anyStale404 = true;
                    }
                    var aKey = buildAssetKey(sectionName, item.baseKind, item.modelKey);
                    if (item.url) {
                        kindUrls[item.baseKind][item.modelKey] = item.url;
                        hasAnyPlot = true;
                    }
                    if (item.hasSvg && item.svgVal) {
                        svgEntries[aKey] = item.svgVal;
                        svgAvail[aKey] = true;
                    }
                    if (item.pngLegacy) {
                        pngEntries[aKey] = item.pngLegacy;
                    }
                }

                var modelKeySet = Object.create(null);
                var modelKeys = [];
                var pushKeys = function(obj) {
                    if (!obj || typeof obj !== "object") return;
                    var ks = Object.keys(obj);
                    for (var j = 0; j < ks.length; j++) {
                        if (ks[j] !== "comparison" && !modelKeySet[ks[j]]) {
                            modelKeySet[ks[j]] = true;
                            modelKeys.push(ks[j]);
                        }
                    }
                };
                pushKeys(kindUrls.auc_roc);
                pushKeys(kindUrls.auc_roc_multiclass);
                pushKeys(kindUrls.pr_curves);
                pushKeys(kindUrls.obs_pred);
                pushKeys(kindUrls.residuals_pred);
                pushKeys(kindUrls.km_curve);
                pushKeys(kindUrls.hr_forest);

                return {
                    urls: kindUrls,
                    modelKeys: modelKeys,
                    svgEntries: svgEntries,
                    pngEntries: pngEntries,
                    svgAvail: svgAvail,
                    hasAnyPlot: hasAnyPlot,
                    stale404: anyStale404
                };
            });
        },
        buildSummaryQuery: function(panelName) {
            return {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: Object.assign({}, this.settingsForm, {
                    showCiRibbon: Boolean(this.settingsForm.showCiRibbon),
                    selectedOutcomeOptionsIDs: Array.isArray(this.settingsForm.selectedOutcomeOptionsIDs)
                        ? this.settingsForm.selectedOutcomeOptionsIDs.slice()
                        : [],
                    panel: panelName
                })
            };
        },
        handleFetchSummaryPlots: function(forceRefresh, opts) {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                return;
            }
            var options = opts && typeof opts === "object" ? opts : {};
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded evaluation plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;
            var epoch = ++this._renderEpoch;
            this._isFullFetchInFlight = true;
            this._pubFetchInFlight = false;

            this.loadingPlot = true;
            this.plotErrorMessage = "";
            this.plotErrorObj = null;

            var targetPanel = this.effectiveStageMode === "interactive" ? "interactive" : "publication";
            var shouldForce = forceRefresh === true;
            var query = this.buildSummaryQuery(targetPanel);
            var requestQuery = shouldForce
                ? Object.assign({}, query, {
                    forceRefresh: true,
                    settings: Object.assign({}, query.settings, { forceRefresh: true })
                })
                : query;
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;
            var cacheKey = buildPlotCacheKey(userId, "/plots/model-summary/render-plot/multi-class", query);
            var self = this;

            withPlotCache(
                "/plots/model-summary/render-plot/multi-class",
                query,
                function() {
                    return fetchGraphModelSummaryMultiClass(requestQuery, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then(function(result) {
                    if (reqSeq !== self._reqSeq || self._isDestroyed || epoch !== self._renderEpoch) return;
                    self._cancelSource = null;
                    self._isFullFetchInFlight = false;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var respData = response && response.data ? response.data.message : null;

                    if (!respData || typeof respData !== "object") {
                        self.clearPlotAssets();
                        var noDataMsg = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.messages.no_data_returned");
                        self.plotErrorObj = extractStructuredError(
                            { response: response, message: noDataMsg },
                            self.rocRecoveryContext
                        );
                        self.plotErrorMessage = self.plotErrorObj.message || noDataMsg;
                        self.loadingPlot = false;
                        return;
                    }

                    var prevModel = self.activeModelKey;
                    var prevClass = self.activeTargetClass;
                    var nextRegistry = createBlobRegistry();

                    return Promise.all([
                        self.parseSectionPlotsAsync("training", respData.training, nextRegistry, source.token),
                        self.parseSectionPlotsAsync("testing", respData.testing, nextRegistry, source.token)
                    ]).then(function(parsedPair) {
                        if (self._isDestroyed || epoch !== self._renderEpoch || reqSeq !== self._reqSeq) {
                            nextRegistry.revokeAll();
                            return;
                        }
                        var trParsed = parsedPair[0];
                        var teParsed = parsedPair[1];
                        if ((trParsed.stale404 || teParsed.stale404) && wasCached && cacheKey) {
                            nextRegistry.revokeAll();
                            deleteCachedPlotResponse(cacheKey).catch(function() {});
                            if (!options.retriedStale404) {
                                self.handleFetchSummaryPlots(true, { retriedStale404: true });
                                return;
                            }
                        }

                        if (self._blobRegistry) {
                            self._blobRegistry.revokeAll(450);
                        }
                        self._blobRegistry = nextRegistry;
                        var nextSvgStore = Object.assign(Object.create(null), trParsed.svgEntries, teParsed.svgEntries);
                        var nextPngStore = Object.assign(Object.create(null), trParsed.pngEntries, teParsed.pngEntries);
                        var svgAvailMap = Object.assign({}, trParsed.svgAvail, teParsed.svgAvail);
                        self._svgStore = nextSvgStore;
                        self._pngStore = nextPngStore;
                        self._svgResolvers = Object.create(null);

                        self.rawResponseData = respData;
                        self.plotUrls = Object.freeze({
                            training: Object.freeze(trParsed.urls),
                            testing: Object.freeze(teParsed.urls)
                        });
                        self.svgAvailability = Object.freeze(svgAvailMap);
                        self.trainingModelKeys = trParsed.modelKeys;
                        self.testingModelKeys = teParsed.modelKeys;
                        self.saveObjectHash = typeof respData.saveObjectHash === "string" ? respData.saveObjectHash : "";
                        var hasPubData = Boolean(
                            respData.publicationReady === true ||
                            trParsed.hasAnyPlot ||
                            teParsed.hasAnyPlot ||
                            (targetPanel === "publication" && respData.publicationReady !== false)
                        );
                        self.publicationLoaded = hasPubData;
                        self.isPlotCached = wasCached && (trParsed.modelKeys.length > 0 || teParsed.modelKeys.length > 0 || Boolean(respData.structured));
                        self.plotCachedAt = self.isPlotCached ? cachedAt : 0;

                        // Ensure best non-flat model is selected first (NEVER default to flat rpart stump!)
                        var validPills = self.rankedModelPills;
                        var validIds = validPills.map(function(p) {
                            return p.id;
                        });
                        if (prevModel && validIds.indexOf(prevModel) !== -1) {
                            self.activeModelKey = prevModel;
                        } else {
                            self.activeModelKey = self.bestNonFlatModelId || (validIds[0] || "");
                        }
                        if (validIds.length <= 1) {
                            self.overlayModels = false;
                        }

                        var clsNames = self.availableClassNames;
                        var primCls = respData.structured && respData.structured.primaryClass ? String(respData.structured.primaryClass) : "";
                        if (prevClass && clsNames.indexOf(prevClass) !== -1) {
                            self.activeTargetClass = prevClass;
                        } else if (primCls && clsNames.indexOf(primCls) !== -1) {
                            self.activeTargetClass = primCls;
                        } else {
                            self.activeTargetClass = clsNames[0] || "";
                        }

                        self.persistRocState();
                        if (validIds.length === 0 && !respData.structured) {
                            var noDiagMsg = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.messages.no_diagnostics_generated");
                            self.plotErrorObj = extractStructuredError(
                                { response: response, message: noDiagMsg },
                                self.rocRecoveryContext
                            );
                            self.plotErrorMessage = self.plotErrorObj.message || noDiagMsg;
                        } else {
                            self.plotErrorObj = null;
                        }
                        self.loadingPlot = false;
                        self.ensurePublicationLoaded();
                    });
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) {
                        if (reqSeq === self._reqSeq) {
                            self._cancelSource = null;
                            self._isFullFetchInFlight = false;
                            self.loadingPlot = false;
                        }
                        return;
                    }
                    if (reqSeq !== self._reqSeq || self._isDestroyed) return;
                    self._cancelSource = null;
                    self._isFullFetchInFlight = false;
                    var errObj = extractStructuredError(error, self.rocRecoveryContext);
                    self.plotErrorObj = errObj;
                    self.plotErrorMessage = errObj.message || self.$t("globals.errors.request_general");
                    self.loadingPlot = false;
                });
        },
        ensurePublicationLoaded: function() {
            if (
                this._isDestroyed ||
                this.isTabDisabled ||
                this._isFullFetchInFlight ||
                this._pubFetchInFlight ||
                this.publicationLoaded ||
                !this.rawResponseData ||
                this.effectiveStageMode === "interactive"
            ) {
                return;
            }
            this.fetchLazyPublication(false);
        },
        fetchLazyPublication: function(forceRefresh, opts) {
            if (
                this._isDestroyed ||
                !this.selectedFeatureSetId ||
                !Array.isArray(this.selectedModelsIDs) ||
                this.selectedModelsIDs.length === 0
            ) {
                return Promise.resolve(false);
            }
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};
            if (this._cancelSource && !this._isFullFetchInFlight) {
                this._cancelSource.cancel("Superseded publication plot request");
                this._cancelSource = null;
            }
            var baseEpoch = this._renderEpoch;
            var pubEpoch = ++this._pubEpoch;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this._pubFetchInFlight = true;
            this.loadingPlot = true;
            this.plotErrorMessage = "";
            this.plotErrorObj = null;

            var shouldForce = forceRefresh === true;
            var query = this.buildSummaryQuery("publication");
            var requestQuery = shouldForce
                ? Object.assign({}, query, {
                    forceRefresh: true,
                    settings: Object.assign({}, query.settings, { forceRefresh: true })
                })
                : query;
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;
            var cacheKey = buildPlotCacheKey(userId, "/plots/model-summary/render-plot/multi-class", query);

            return withPlotCache(
                "/plots/model-summary/render-plot/multi-class",
                query,
                function() {
                    return fetchGraphModelSummaryMultiClass(requestQuery, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then(function(result) {
                    if (self._isDestroyed || baseEpoch !== self._renderEpoch || pubEpoch !== self._pubEpoch) {
                        return false;
                    }
                    self._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var respData = response && response.data ? response.data.message : null;
                    if (!respData || typeof respData !== "object") {
                        self._pubFetchInFlight = false;
                        self.loadingPlot = false;
                        return false;
                    }
                    var nextRegistry = createBlobRegistry();
                    return Promise.all([
                        self.parseSectionPlotsAsync("training", respData.training, nextRegistry, source.token),
                        self.parseSectionPlotsAsync("testing", respData.testing, nextRegistry, source.token)
                    ]).then(function(parsedPair) {
                        if (self._isDestroyed || baseEpoch !== self._renderEpoch || pubEpoch !== self._pubEpoch) {
                            nextRegistry.revokeAll();
                            return false;
                        }
                        var trParsed = parsedPair[0];
                        var teParsed = parsedPair[1];
                        if ((trParsed.stale404 || teParsed.stale404) && wasCached && cacheKey) {
                            nextRegistry.revokeAll();
                            deleteCachedPlotResponse(cacheKey).catch(function() {});
                            if (!options.retriedStale404) {
                                self._pubFetchInFlight = false;
                                return self.fetchLazyPublication(true, { retriedStale404: true });
                            }
                            self._pubFetchInFlight = false;
                            self.loadingPlot = false;
                            return false;
                        }

                        if (self._blobRegistry) {
                            self._blobRegistry.revokeAll(450);
                        }
                        self._blobRegistry = nextRegistry;
                        self._svgStore = Object.assign(Object.create(null), trParsed.svgEntries, teParsed.svgEntries);
                        self._pngStore = Object.assign(Object.create(null), trParsed.pngEntries, teParsed.pngEntries);
                        self.plotUrls = Object.freeze({
                            training: Object.freeze(trParsed.urls),
                            testing: Object.freeze(teParsed.urls)
                        });
                        self.svgAvailability = Object.freeze(Object.assign({}, trParsed.svgAvail, teParsed.svgAvail));
                        if (trParsed.modelKeys.length > 0) {
                            self.trainingModelKeys = trParsed.modelKeys;
                        }
                        if (teParsed.modelKeys.length > 0) {
                            self.testingModelKeys = teParsed.modelKeys;
                        }
                        if (!self.saveObjectHash && typeof respData.saveObjectHash === "string" && respData.saveObjectHash) {
                            self.saveObjectHash = respData.saveObjectHash;
                        }
                        self.publicationLoaded = true;
                        self._pubFetchInFlight = false;
                        self.loadingPlot = false;
                        return true;
                    });
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) {
                        if (pubEpoch === self._pubEpoch && !self._isFullFetchInFlight) {
                            self._cancelSource = null;
                            self._pubFetchInFlight = false;
                            self.loadingPlot = false;
                        }
                        return false;
                    }
                    if (self._isDestroyed || baseEpoch !== self._renderEpoch || pubEpoch !== self._pubEpoch) {
                        return false;
                    }
                    self._cancelSource = null;
                    self._pubFetchInFlight = false;
                    var pubErrObj = extractStructuredError(error, self.rocRecoveryContext);
                    self.plotErrorObj = pubErrObj;
                    self.plotErrorMessage = pubErrObj.message || self.$t("globals.errors.request_general");
                    self.loadingPlot = false;
                    return false;
                });
        },
        applyCutoffPreset: function(presetKey) {
            var cfg = this.activeCutoffConfig;
            if (!cfg || !cfg.presets) return;
            var target = cfg.presets[presetKey];
            if (typeof target === "number" && !isNaN(target)) {
                this.cutoffThreshold = Number(target.toFixed(2));
            } else if (target && typeof target === "object" && typeof target.threshold === "number") {
                this.cutoffThreshold = Number(target.threshold.toFixed(2));
            } else if (presetKey === "default_050") {
                this.cutoffThreshold = 0.5;
            }
        },
        downloadRawData: function() {
            if (!this.saveObjectHash) return;
            downloadSavedObject(this.saveObjectHash).catch(function() {});
        },
        copyToClipboard: function(event) {
            var textToCopy = this.describeResult || "";
            var self = this;
            if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard
                    .writeText(textToCopy)
                    .then(function() {
                        self.$message({ message: self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.messages.description_copied"), type: "success" });
                    })
                    .catch(function() {
                        clipboard(textToCopy, event);
                    });
            } else {
                clipboard(textToCopy, event);
            }
        },
        collectActiveModelImagesAsync: function() {
            var self = this;
            var seen = Object.create(null);
            var parts = ["testing", "training"];
            var tasks = [];
            for (var i = 0; i < parts.length; i++) {
                (function(partKey) {
                    var slot = self.resolvePublicationSlot(partKey);
                    var k = buildAssetKey(partKey, slot.kind, slot.key);
                    if (seen[k]) {
                        return;
                    }
                    seen[k] = true;
                    var raw = self._pngStore ? self._pngStore[k] : "";
                    if (typeof raw === "string" && raw.length > 0) {
                        var clean = stripBase64Prefix(raw);
                        if (clean) {
                            tasks.push(Promise.resolve(clean));
                            return;
                        }
                    }
                    var url = self.resolvePublicationUrl(partKey);
                    if (url) {
                        tasks.push(readRegisteredBlobAsBase64(url).catch(function() { return ""; }));
                    }
                })(parts[i]);
            }
            return Promise.all(tasks).then(function(list) {
                return list.filter(function(b64) {
                    return typeof b64 === "string" && b64.length > 0;
                });
            });
        },
        openDescribeDialog: function() {
            if (!this.hasAnyRenderedPlot || this.loadingPlot) return;
            this.describeResult = null;
            this.describeError = "";
            this.showDescribeDialog = true;
            this.describeOpenAI();
        },
        describeOpenAI: function() {
            this.cancelDescribeRequest();
            var self = this;
            var ensurePub = !this.publicationLoaded ? this.fetchLazyPublication(false) : Promise.resolve(true);
            this.describeLoading = true;
            this.describeError = "";
            ensurePub
                .then(function() {
                    if (self._isDestroyed) return [];
                    return self.collectActiveModelImagesAsync();
                })
                .then(function(images) {
                    if (self._isDestroyed) return;
                    if (!images || images.length === 0) {
                        self.describeLoading = false;
                        self.describeError = self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.rocAnalysisTab.describe_dialog.no_png_error");
                        return;
                    }
                    var modelsList = self.jobDetailsData && Array.isArray(self.jobDetailsData.modelsList) ? self.jobDetailsData.modelsList : [];
                    var activeModelName = self.activeModelKey || "";
                    var selectedIds = self.selectedModelsIDs;
                    var selectedModels = modelsList.filter(function(item) {
                        return selectedIds.indexOf(item.modelID) !== -1;
                    });
                    var activeOnly = selectedModels.filter(function(item) {
                        return item && item.modelName === activeModelName;
                    });
                    var targetModels = activeOnly.length > 0 ? activeOnly : selectedModels;

                    var selectedModelsText = "Diagnostic Evaluation Context:\n- Active Model: " + (activeModelName || "Comparison") + "\n---\n";
                    var varImpList = Array.isArray(self.displayVariableImportance) ? self.displayVariableImportance : [];
                    targetModels.forEach(function(model) {
                        selectedModelsText += "Model: " + model.modelName + "\n";
                        if (model.performance) {
                            Object.keys(model.performance).forEach(function(mk) {
                                selectedModelsText += "- " + mk + ": " + model.performance[mk] + "\n";
                            });
                        }
                        var topVars = varImpList
                            .filter(function(v) {
                                return v.model_id === model.modelID;
                            })
                            .slice(0, 8);
                        if (topVars.length > 0) {
                            selectedModelsText += "Top Variables:\n";
                            topVars.forEach(function(v) {
                                selectedModelsText += "- " + v.original + " (" + v.score_perc + "%)\n";
                            });
                        }
                        selectedModelsText += "\n---\n";
                    });

                    var source = axios.CancelToken.source();
                    self._describeCancelSource = source;

                    return openaiApi({ type: "AUCROC", value: selectedModelsText, images: images }, { cancelToken: source.token })
                        .then(function(response) {
                            self._describeCancelSource = null;
                            self.describeLoading = false;
                            self.describeResult = response && response.data ? response.data.message : "";
                        })
                        .catch(function(error) {
                            if (axios.isCancel(error)) return;
                            self._describeCancelSource = null;
                            self.describeLoading = false;
                            self.describeError = self.$t("globals.errors.request_general");
                        });
                })
                .catch(function() {
                    if (!self._isDestroyed) {
                        self.describeLoading = false;
                        self.describeError = self.$t("globals.errors.request_general");
                    }
                });
        },
        redrawImage: function(forceRefresh) {
            if (!this.isTabDisabled) {
                this.handleFetchSummaryPlots(forceRefresh === true);
            }
        },
        formatCiBracket: function(lo, hi) {
            if (lo === null || typeof lo === "undefined" || hi === null || typeof hi === "undefined") {
                return "-";
            }
            if (isNaN(Number(lo)) || isNaN(Number(hi))) {
                return "-";
            }
            return "[" + Number(lo).toFixed(3) + ", " + Number(hi).toFixed(3) + "]";
        },
        formatEvalNum: function(val, decimals) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(decimals || 3);
        },
        formatEvalPct: function(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            return (n <= 1 ? n * 100 : n).toFixed(1) + "%";
        },
        formatEvalP: function(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            if (n < 0.0001) return n.toExponential(2);
            return n.toFixed(4);
        },
        formatHrCi: function(row) {
            if (!row || typeof row.hazardRatio !== "number" || isNaN(row.hazardRatio)) {
                return "-";
            }
            var base = row.hazardRatio.toFixed(2);
            if (typeof row.hrLower95 === "number" && typeof row.hrUpper95 === "number" && !isNaN(row.hrLower95) && !isNaN(row.hrUpper95)) {
                return base + " (" + row.hrLower95.toFixed(2) + " - " + row.hrUpper95.toFixed(2) + ")";
            }
            return base;
        }
    },
    watch: {
        sampleFilterMode: function() {
            this.holdoutPage = 1;
        },
        activeModelKey: function() {
            this.holdoutPage = 1;
            this.regHoldoutPage = 1;
        },
        activeTargetClass: function() {
            this.holdoutPage = 1;
            this.pairwiseDeLongPage = 1;
            this.delongSummaryPage = 1;
        },
        cutoffThreshold: function() {
            if (this.sampleFilterMode !== "all") {
                this.holdoutPage = 1;
            }
        },
        rawResponseData: function() {
            this.holdoutPage = 1;
            this.regHoldoutPage = 1;
            this.pairwiseDeLongPage = 1;
            this.delongSummaryPage = 1;
        },
        isActive: function(active) {
            this._isViewActive = Boolean(active);
            if (!active) {
                if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
                    this._debouncedFetch.clear();
                }
                if (this.loadingPlot || this._cancelSource) {
                    this._isDirty = true;
                }
                this.cancelPlotRequest();
                this.cancelDescribeRequest();
                return;
            }
            this.syncViewRouteQuery();
            if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
                this._isDirty = false;
                this.handleFetchSummaryPlots(false);
            }
        },
        evalViewMode: function() {
            this.pairwiseDeLongPage = 1;
            this.delongSummaryPage = 1;
            if (!this._isHydratingRoc) {
                this.persistRocState();
                this.syncViewRouteQuery();
            }
        },
        stageMode: function() {
            if (!this._isHydratingRoc) {
                this.persistRocState();
            }
            this.ensurePublicationLoaded();
        },
        effectiveStageMode: function(nextMode) {
            if (nextMode && nextMode !== "interactive") {
                this.ensurePublicationLoaded();
            }
        },
        settingsForm: {
            deep: true,
            handler: function() {
                if (!this._isHydratingRoc && this._debouncedPersist) {
                    this._debouncedPersist();
                }
            }
        },
        selectedModelsIDs: function(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastModelsSig) return;
            this._lastModelsSig = nextSig;
            this.scheduleDirtyOrRefresh();
        },
        selectedFeatureSetId: function(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) return;
            this._lastSplitId = nextSplit;
            this.hydrateRocState(false);
            this.syncViewRouteQuery();
            this.scheduleDirtyOrRefresh();
        },
        selectedOutcomeOptionsIDs: function(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastOutcomeSig) return;
            this._lastOutcomeSig = nextSig;
            this.settingsForm.selectedOutcomeOptionsIDs = Array.isArray(newVal) && newVal.length > 0 ? newVal.slice() : [0];
            this.persistRocState();
            this.scheduleDirtyOrRefresh();
        },
        isTabDisabled: function(newVal) {
            if (newVal === false) {
                this.syncViewRouteQuery();
                this.scheduleDirtyOrRefresh();
            }
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.roc-workbench {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.roc-toolbar-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.roc-toolbar-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
}

.roc-toolbar-bottom {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
}

.roc-model-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.roc-model-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #334155;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;

    .rmp-rank {
        font-size: 10.5px;
        font-weight: 700;
        color: #64748b;
    }

    .rmp-metric {
        padding: 1px 6px;
        border-radius: 999px;
        background: #e2e8f0;
        color: #1e293b;
        font-size: 10.5px;
        font-weight: 600;
    }

    &:hover {
        border-color: #94a3b8;
        background: #ffffff;
    }

    &.is-flat {
        border-style: dashed;
        opacity: 0.85;

        .rmp-metric {
            background: #fef3c7;
            color: #92400e;
        }
    }

    &.is-active {
        background: #1e40af;
        border-color: #1d4ed8;
        color: #ffffff;

        .rmp-rank {
            color: #bfdbfe;
        }

        .rmp-metric {
            background: rgba(255, 255, 255, 0.18);
            color: #ffffff;
        }
    }

    &.is-overlay-pill.is-active {
        background: #0f766e;
        border-color: #0d9488;
    }
}

.roc-top-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.roc-inline-field {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    .rif-lbl {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
    }
}

.roc-style-drawer {
    margin-top: 10px;
    padding: 10px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;

    .rsd-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 8px 12px;
    }

    .rsd-item {
        display: flex;
        flex-direction: column;
        gap: 4px;

        label {
            font-size: 11px;
            font-weight: 600;
            color: #475569;
        }

        &.rsd-switch {
            justify-content: center;
        }
    }

    .rsd-footer {
        margin-top: 10px;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
    }
}

.roc-diag-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
}

.roc-diag-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: #f8fafc;
    color: #475569;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
        background: #f1f5f9;
        color: #0f172a;
    }

    &.is-active {
        background: #2563eb;
        border-color: #1d4ed8;
        color: #ffffff;
    }
}

.roc-stage-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.roc-flat-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    background: #fffbeb;
    border: 1px solid #fcd34d;
    border-radius: 8px;
    color: #92400e;
    font-size: 12.5px;

    .rfb-copy {
        display: flex;
        align-items: center;
        gap: 8px;
    }
}

.roc-kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
}

.roc-kpi-card {
    padding: 10px 12px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #94a3b8;
    border-radius: 10px;
    min-width: 0;

    &.is-primary {
        border-left-color: #2563eb;
        background: linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
    }
    &.is-emerald {
        border-left-color: #10b981;
    }
    &.is-indigo {
        border-left-color: #6366f1;
    }
    &.is-amber {
        border-left-color: #f59e0b;
    }

    .rkpi-eyebrow {
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 4px;
    }

    .rkpi-main {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 6px;
    }

    .rkpi-val {
        font-size: 15.5px;
        font-weight: 700;
        color: #0f172a;
    }

    .rkpi-badge {
        padding: 1px 7px;
        border-radius: 999px;
        background: #eff6ff;
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 600;
    }

    .rkpi-sub {
        margin-top: 4px;
        font-size: 11.5px;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

.roc-interactive-stage {
    position: relative;
}

.roc-interactive-grid,
.roc-pub-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin-bottom: 12px;

    &.is-dual {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.roc-pub-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;

    .rph-title {
        font-size: 12px;
        font-weight: 700;
        color: #334155;
    }
}

.roc-cutoff-workbench-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 12px;
}

.rcw-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin-bottom: 10px;

    .rcw-title {
        display: block;
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
    }

    .rcw-sub {
        font-size: 11.5px;
        color: #64748b;
    }

    .rcw-presets {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
}

.rcw-slider-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 6px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    margin-bottom: 10px;

    .rcw-slider-lbl {
        font-size: 12px;
        color: #334155;
        min-width: 148px;
    }

    .rcw-slider-track {
        flex: 1 1 200px;
        padding: 0 8px;
    }
}

.rcw-metrics-layout {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    gap: 12px;
}

.rcw-cm-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(105px, 1fr));
    gap: 6px;
    flex: 0 0 240px;

    .cm-box {
        padding: 7px 10px;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        display: flex;
        flex-direction: column;
        align-items: center;

        .cm-tag {
            font-size: 10.5px;
            font-weight: 600;
            color: #475569;
        }

        strong {
            font-size: 16px;
            color: #0f172a;
        }
    }

    .cm-tp,
    .cm-tn {
        background: #f0fdf4;
        border-color: #bbf7d0;
    }

    .cm-fp,
    .cm-fn {
        background: #fef2f2;
        border-color: #fecaca;
    }
}

.rcw-op-stats {
    flex: 1 1 320px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
    gap: 6px;

    .op-chip {
        padding: 7px 10px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        display: flex;
        flex-direction: column;

        span {
            font-size: 10.5px;
            color: #64748b;
            font-weight: 600;
        }

        strong {
            margin-top: 2px;
            font-size: 14px;
            color: #0f172a;
        }
    }
}

.rcw-samples-section {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
}

.rcw-samples-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;

    .rcw-samples-title {
        font-size: 12.5px;
        font-weight: 700;
        color: #1e293b;
    }
}

.explain-sample-link {
    padding: 0;
    font-weight: 600;
    color: #2563eb;
}

.roc-tables-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
}

.mode-metrics-card {
    border-radius: 10px;
    border-color: #e2e8f0;

    /deep/ .el-card__header {
        padding: 10px 14px;
        background: #f8fafc;
    }

    /deep/ .el-card__body {
        padding: 10px 12px;
    }
}

.mode-metrics-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.pos-delta {
    color: #059669;
    font-weight: 700;
}

.roc-ctrl-with-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.roc-th-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    white-space: nowrap;
}

.help-dialog-content {
    font-size: 13px;
    line-height: 1.55;
    color: #334155;

    h4 {
        margin: 14px 0 6px;
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        border-bottom: 1px solid #e2e8f0;
        padding-bottom: 3px;

        &:first-child {
            margin-top: 0;
        }
    }

    p {
        margin: 0 0 8px;
    }
}

.description-content {
    max-width: 860px;
    margin: 0 auto;
    font-size: 14px;
    line-height: 1.65;
    color: #1e293b;

    .desc-heading {
        margin: 16px 0 6px;
        font-size: 16px;
        color: #0f172a;
    }

    .desc-para {
        margin: 0 0 10px;
    }
}

.roc-table-pagination {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
}

@media only screen and (max-width: 1199px) {
    .roc-kpi-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .roc-interactive-grid.is-dual,
    .roc-pub-grid.is-dual {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media only screen and (max-width: 639px) {
    .roc-kpi-strip {
        grid-template-columns: minmax(0, 1fr);
    }
    .rcw-cm-grid {
        flex: 1 1 100%;
    }
}
</style>
