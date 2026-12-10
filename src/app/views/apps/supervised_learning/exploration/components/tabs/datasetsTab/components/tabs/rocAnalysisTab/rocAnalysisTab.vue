<template>
    <div class="rocAnalysisTab-container">
        <div v-if="isTabDisabled === true">
            <el-alert
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.title')"
                description="Select one or more trained models in Step 2 above to open the Diagnostic & Clinical Evaluation Workbench."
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
                    <div class="roc-model-pills" role="tablist" aria-label="Evaluated models">
                        <button
                            v-if="canOverlayModels"
                            type="button"
                            class="roc-model-pill is-overlay-pill"
                            :class="{ 'is-active': overlayModels }"
                            @click="toggleOverlayModels(true)"
                        >
                            <i class="el-icon-data-analysis" aria-hidden="true"></i>
                            <span>Overlay All ({{ rankedModelPills.length }})</span>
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
                            <span class="rif-lbl">Target Class:</span>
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
                            Publication Style
                        </el-button>

                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="loadingPlot"
                            title="Recompute evaluation diagnostics"
                            @click="redrawImage(true)"
                        ></el-button>

                        <el-button
                            v-if="saveObjectHash"
                            size="mini"
                            plain
                            round
                            icon="el-icon-download"
                            title="Download cached R evaluation workspace (.RData)"
                            @click="downloadRawData"
                        >
                            RData
                        </el-button>

                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-document"
                            :disabled="!hasAnyRenderedPlot || loadingPlot"
                            @click="openDescribeDialog"
                        >
                            Describe
                        </el-button>

                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-question"
                            @click="showHelpDialog = true"
                        >
                            Help
                        </el-button>
                    </div>
                </div>

                <!-- Collapsible Publication R Plot Styling Drawer -->
                <div v-if="styleDrawerOpen" class="roc-style-drawer">
                    <div class="rsd-grid">
                        <div v-if="resolvedPlotMode === 'classification'" class="rsd-item">
                            <label>Outcome Filter</label>
                            <el-select v-model="settingsForm.selectedOutcomeOptionsIDs" collapse-tags multiple size="mini" placeholder="All classes">
                                <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="item.class_original" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>ggplot2 Theme</label>
                            <el-select v-model="settingsForm.theme" size="mini">
                                <el-option v-for="item in selectedOptions.theme" :key="item.id" :label="item.name" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>Color Palette</label>
                            <el-select v-model="settingsForm.colorPalette" size="mini">
                                <el-option v-for="item in selectedOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id"></el-option>
                            </el-select>
                        </div>
                        <div class="rsd-item">
                            <label>Font Size</label>
                            <el-input-number v-model="settingsForm.fontSize" size="mini" :min="8" :max="36" :step="1" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>Point Size</label>
                            <el-input-number v-model="settingsForm.pointSize" size="mini" :min="0.2" :max="8" :step="0.5" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>Aspect Ratio</label>
                            <el-input-number v-model="settingsForm.aspect_ratio" size="mini" :min="0.8" :max="2.5" :step="0.1" controls-position="right"></el-input-number>
                        </div>
                        <div class="rsd-item">
                            <label>Plot Size (in)</label>
                            <el-input-number v-model="settingsForm.plot_size" size="mini" :min="5" :max="24" :step="1" controls-position="right"></el-input-number>
                        </div>
                        <div v-if="resolvedPlotMode === 'classification'" class="rsd-item rsd-switch">
                            <label>95% Bootstrap CI Ribbon</label>
                            <el-switch v-model="settingsForm.showCiRibbon"></el-switch>
                        </div>
                    </div>
                    <div class="rsd-footer">
                        <el-button size="mini" plain @click="resetStyleSettings">Reset Defaults</el-button>
                        <el-button size="mini" type="primary" :loading="loadingPlot" @click="applyPublicationStyling">
                            Apply &amp; Re-render Publication SVG
                        </el-button>
                    </div>
                </div>

                <!-- Row 2: Diagnostic Mode Switcher + Partition Switcher + Interactive/Publication Stage Switcher -->
                <div class="roc-toolbar-row roc-toolbar-bottom">
                    <div class="roc-diag-pills" role="tablist" aria-label="Diagnostic mode">
                        <button
                            v-for="dOpt in diagnosticModeOptions"
                            :key="'dm-' + dOpt.key"
                            type="button"
                            class="roc-diag-pill"
                            :class="{ 'is-active': activeDiagnosticView === dOpt.key }"
                            @click="setDiagnosticView(dOpt.key)"
                        >
                            <i :class="dOpt.icon" aria-hidden="true"></i>
                            <span>{{ dOpt.label }}</span>
                        </button>
                    </div>

                    <div class="roc-stage-controls">
                        <el-radio-group v-if="activeDiagnosticView !== 'confounderAudit'" v-model="evalViewMode" size="mini">
                            <el-radio-button label="testing">Testing</el-radio-button>
                            <el-radio-button label="training">Training</el-radio-button>
                            <el-radio-button label="side-by-side">Side-by-Side</el-radio-button>
                        </el-radio-group>

                        <el-radio-group v-if="hasPublicationCounterpart" v-model="stageMode" size="mini">
                            <el-radio-button label="interactive">Interactive</el-radio-button>
                            <el-radio-button label="publication">Publication</el-radio-button>
                            <el-radio-button label="split">Split</el-radio-button>
                        </el-radio-group>
                    </div>
                </div>
            </div>

            <!-- Flat Stump Guardrail Banner -->
            <div v-if="!overlayModels && activeModelIsFlat" class="roc-flat-banner">
                <div class="rfb-copy">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>
                        <strong>{{ activeModelKey }}</strong> produced constant predictions (0-split stump / zero variance) on the holdout partition, yielding chance-level discrimination.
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
                    Switch to #1 {{ bestNonFlatModelId }} &rarr;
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
                    loading-text="Computing ROC, Calibration, Decision Curves & DeLong confidence intervals..."
                    :error-message="plotErrorMessage"
                    empty-title="No evaluation diagnostics generated yet"
                    empty-description="Select one or more trained models to compute interactive ROC, PR, Calibration, and Decision Curve diagnostics."
                    :show-empty-action="true"
                    empty-action-text="Compute Diagnostics"
                    @cancel="cancelPlotRequest"
                    @generate="redrawImage(false)"
                ></plot-viewer>
            </div>

            <!-- Main Visual Diagnostic Stage -->
            <div v-else key="roc-main-stage" v-loading="loadingPlot" element-loading-text="Updating evaluation diagnostics...">
                <!-- Interactive Stage (Single Partition or Side-by-Side Testing vs Training) -->
                <div v-if="effectiveStageMode !== 'publication'" key="roc-stage-interactive" class="roc-interactive-grid" :class="{ 'is-dual': evalViewMode === 'side-by-side' }">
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

                <!-- Publication R SVG/PNG Stage (Shown in 'publication' or 'split' modes) -->
                <div v-if="effectiveStageMode !== 'interactive' && hasPublicationCounterpart" key="roc-stage-pub" class="roc-pub-grid" :class="{ 'is-dual': evalViewMode === 'side-by-side' }">
                    <div v-for="partKey in visiblePartitions" :key="'pub-part-' + partKey" class="roc-stage-col">
                        <div class="roc-pub-header">
                            <span class="rph-title">Publication R Figure ({{ partKey === 'testing' ? 'Testing Holdout' : 'Training CV' }})</span>
                            <el-radio-group
                                v-if="resolvedPlotMode === 'classification' && activeDiagnosticView === 'roc' && !overlayModels && hasMulticlassOvo(partKey)"
                                v-model="ovoToggle[partKey]"
                                size="mini"
                            >
                                <el-radio-button label="ova">One-vs-All</el-radio-button>
                                <el-radio-button label="ovo">One-vs-One</el-radio-button>
                            </el-radio-group>
                        </div>
                        <plot-viewer
                            :src="resolvePublicationUrl(partKey)"
                            :title="(partKey === 'testing' ? 'Testing' : 'Training') + ' · ' + (overlayModels ? 'Model Comparison' : activeModelKey)"
                            :filename="'eval_' + resolvedPlotMode + '_' + partKey + '_' + (overlayModels ? 'comparison' : activeModelKey)"
                            :loading="loadingPlot"
                            :show-svg-download="Boolean(resolvePublicationSvg(partKey))"
                            :resolve-svg="buildPublicationSvgGetter(partKey)"
                            stage="exploration"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            compact
                            @cancel="cancelPlotRequest"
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
                            <span class="rcw-title">Decision Cutoff &amp; Holdout Sample Explorer</span>
                            <span class="rcw-sub">
                                Model: <strong>{{ activeModelKey }}</strong> &middot;
                                Positive Class: <strong>{{ activeTargetClass }}</strong> &middot;
                                Partition: <strong>{{ primaryEvalPartition === 'testing' ? 'Testing Holdout' : 'Training CV' }}</strong>
                                ({{ activeCutoffConfig.nPos }} pos / {{ activeCutoffConfig.nNeg }} neg)
                            </span>
                        </div>
                        <div class="rcw-presets">
                            <el-button size="mini" :type="Math.abs(cutoffThreshold - 0.5) < 0.005 ? 'primary' : 'default'" plain round @click="applyCutoffPreset('default_050')">0.50 Default</el-button>
                            <el-button size="mini" plain round @click="applyCutoffPreset('youden')">Max Youden's J</el-button>
                            <el-button size="mini" plain round @click="applyCutoffPreset('f1')">Max F1</el-button>
                            <el-button size="mini" plain round @click="applyCutoffPreset('sens90')">Sens &ge; 90%</el-button>
                            <el-button size="mini" plain round @click="applyCutoffPreset('spec90')">Spec &ge; 90%</el-button>
                        </div>
                    </div>

                    <div class="rcw-slider-row">
                        <span class="rcw-slider-lbl">Probability Cutoff: <strong>{{ cutoffThreshold.toFixed(2) }}</strong></span>
                        <div class="rcw-slider-track">
                            <el-slider v-model="cutoffThreshold" :min="0.01" :max="0.99" :step="0.01" :show-tooltip="true"></el-slider>
                        </div>
                        <el-input-number v-model="cutoffThreshold" :min="0.01" :max="0.99" :step="0.01" :precision="2" size="mini" controls-position="right"></el-input-number>
                    </div>

                    <div v-if="activeCutoffPoint" class="rcw-metrics-layout">
                        <div class="rcw-cm-grid">
                            <div class="cm-box cm-tp">
                                <span class="cm-tag">True Pos (TP)</span>
                                <strong>{{ activeCutoffPoint.tp }}</strong>
                            </div>
                            <div class="cm-box cm-fp">
                                <span class="cm-tag">False Pos (FP)</span>
                                <strong>{{ activeCutoffPoint.fp }}</strong>
                            </div>
                            <div class="cm-box cm-fn">
                                <span class="cm-tag">False Neg (FN)</span>
                                <strong>{{ activeCutoffPoint.fn }}</strong>
                            </div>
                            <div class="cm-box cm-tn">
                                <span class="cm-tag">True Neg (TN)</span>
                                <strong>{{ activeCutoffPoint.tn }}</strong>
                            </div>
                        </div>

                        <div class="rcw-op-stats">
                            <div class="op-chip"><span>Sensitivity</span><strong>{{ formatEvalPct(activeCutoffPoint.sensitivity) }}</strong></div>
                            <div class="op-chip"><span>Specificity</span><strong>{{ formatEvalPct(activeCutoffPoint.specificity) }}</strong></div>
                            <div class="op-chip"><span>Precision (PPV)</span><strong>{{ formatEvalPct(activeCutoffPoint.ppv) }}</strong></div>
                            <div class="op-chip"><span>NPV</span><strong>{{ formatEvalPct(activeCutoffPoint.npv) }}</strong></div>
                            <div class="op-chip"><span>F1 Score</span><strong>{{ formatEvalNum(activeCutoffPoint.f1, 3) }}</strong></div>
                            <div class="op-chip"><span>Balanced Acc</span><strong>{{ formatEvalPct(activeCutoffPoint.balancedAccuracy) }}</strong></div>
                            <div class="op-chip"><span>Youden's J</span><strong>{{ formatEvalNum(activeCutoffPoint.youdenJ, 3) }}</strong></div>
                        </div>
                    </div>

                    <!-- Per-Sample Holdout Table with 1-Click Shapley Handoff -->
                    <div v-if="holdoutSampleRows.length > 0" class="rcw-samples-section">
                        <div class="rcw-samples-bar">
                            <div class="rcw-samples-title">
                                Holdout Sample Predictions at Cutoff {{ cutoffThreshold.toFixed(2) }}
                                <el-tag size="mini" :type="misclassifiedHoldoutCount > 0 ? 'danger' : 'success'" effect="plain" style="margin-left: 6px;">
                                    {{ misclassifiedHoldoutCount }} misclassified / {{ holdoutSampleRows.length }} holdout samples
                                </el-tag>
                            </div>
                            <el-radio-group v-model="sampleFilterMode" size="mini">
                                <el-radio-button label="all">All ({{ holdoutSampleRows.length }})</el-radio-button>
                                <el-radio-button label="errors">Errors ({{ misclassifiedHoldoutCount }})</el-radio-button>
                                <el-radio-button label="borderline">Borderline ({{ borderlineHoldoutCount }})</el-radio-button>
                            </el-radio-group>
                        </div>

                        <el-table :data="filteredHoldoutSampleRows" size="mini" border stripe max-height="260" style="width: 100%;">
                            <el-table-column prop="sampleId" label="Sample ID" width="120" sortable></el-table-column>
                            <el-table-column prop="trueClass" label="Observed Class" min-width="115" sortable></el-table-column>
                            <el-table-column prop="predProb" label="P(Positive)" width="115" align="center" sortable>
                                <template slot-scope="scope">
                                    <strong>{{ formatEvalNum(scope.row.predProb, 3) }}</strong>
                                </template>
                            </el-table-column>
                            <el-table-column prop="predAtCutoff" label="Call @ Cutoff" min-width="115"></el-table-column>
                            <el-table-column label="Outcome" width="132" align="center">
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.isError ? 'danger' : 'success'" effect="plain">
                                        {{ scope.row.outcomeTag }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column label="Local Attribution" width="156" align="center">
                                <template slot-scope="scope">
                                    <el-button
                                        type="text"
                                        size="mini"
                                        icon="el-icon-aim"
                                        class="explain-sample-link"
                                        @click="handleExplainSampleInShapley({ sampleId: scope.row.sampleId, model: activeModelKey })"
                                    >
                                        Explain in Shapley &rarr;
                                    </el-button>
                                </template>
                            </el-table-column>
                        </el-table>
                    </div>
                </div>

                <!-- CLASSIFICATION: Pairwise DeLong Model Comparison + Deduplicated DeLong 95% CI Tables -->
                <div v-if="resolvedPlotMode === 'classification' && (pairwiseDeLongRows.length > 0 || deduplicatedDelongRows.length > 0)" class="roc-tables-grid">
                    <el-card v-if="pairwiseDeLongRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>Pairwise DeLong AUROC Significance Test ({{ primaryEvalPartition === 'testing' ? 'Testing Holdout' : 'Training CV' }})</span>
                            <el-tag size="mini" type="info" effect="plain">Positive: {{ activeTargetClass }}</el-tag>
                        </div>
                        <el-table :data="pairwiseDeLongRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column label="Model Comparison" min-width="165">
                                <template slot-scope="scope">
                                    <strong>{{ scope.row.modelA }}</strong> vs. <span>{{ scope.row.modelB }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column label="AUROC A / B" width="132" align="center">
                                <template slot-scope="scope">
                                    {{ formatEvalNum(scope.row.aucA, 3) }} / {{ formatEvalNum(scope.row.aucB, 3) }}
                                </template>
                            </el-table-column>
                            <el-table-column label="Delta AUROC" width="108" align="center">
                                <template slot-scope="scope">
                                    <span :class="scope.row.deltaAuc > 0 ? 'pos-delta' : ''">{{ scope.row.deltaAuc >= 0 ? '+' : '' }}{{ formatEvalNum(scope.row.deltaAuc, 3) }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column label="DeLong Z" width="90" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.zStat, 2) }}</template>
                            </el-table-column>
                            <el-table-column label="p-value" width="98" align="center">
                                <template slot-scope="scope">{{ formatEvalP(scope.row.pValue) }}</template>
                            </el-table-column>
                            <el-table-column label="BH FDR q" width="102" align="center">
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.bhAdjP !== null && Number(scope.row.bhAdjP) < 0.05 ? 'success' : 'info'" effect="plain">
                                        {{ formatEvalP(scope.row.bhAdjP) }}
                                    </el-tag>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-card>

                    <el-card v-if="deduplicatedDelongRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>AUROC, DeLong 95% CI, Calibration &amp; PR Summary</span>
                        </div>
                        <el-table :data="deduplicatedDelongRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column prop="split" label="Partition" width="92"></el-table-column>
                            <el-table-column prop="model" label="Model" min-width="110">
                                <template slot-scope="scope">
                                    <strong>{{ scope.row.model }}</strong>
                                </template>
                            </el-table-column>
                            <el-table-column prop="classLabel" label="Class" min-width="105" show-overflow-tooltip></el-table-column>
                            <el-table-column label="AUROC" width="84" align="center">
                                <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.auc, 3) }}</strong></template>
                            </el-table-column>
                            <el-table-column prop="ciRange" label="95% DeLong CI" width="142" align="center"></el-table-column>
                            <el-table-column label="PR-AUC" width="84" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.prAuc, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Brier / ECE" width="124" align="center">
                                <template slot-scope="scope">{{ scope.row.brierEceLabel }}</template>
                            </el-table-column>
                            <el-table-column prop="countsLabel" label="Pos / Neg" width="92" align="center"></el-table-column>
                        </el-table>
                    </el-card>
                </div>

                <!-- REGRESSION: Metrics Summary + Holdout Outlier Table with Shapley Handoff -->
                <div v-if="resolvedPlotMode === 'regression'" class="roc-tables-grid">
                    <el-card v-if="regressionMetricsRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">Regression Performance Summary</div>
                        <el-table :data="regressionMetricsRows" size="mini" border stripe style="width: 100%;">
                            <el-table-column prop="split" label="Partition" width="95"></el-table-column>
                            <el-table-column prop="model" label="Model" min-width="115"></el-table-column>
                            <el-table-column prop="n" label="N" width="66" align="center"></el-table-column>
                            <el-table-column label="RMSE" width="90" align="center">
                                <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.RMSE, 3) }}</strong></template>
                            </el-table-column>
                            <el-table-column label="MAE" width="90" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.MAE, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="R^2" width="86" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.Rsquared, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Pearson r" width="95" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.PearsonR, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Spearman rho" width="110" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.SpearmanRho, 3) }}</template>
                            </el-table-column>
                        </el-table>
                    </el-card>

                    <el-card v-if="regressionHoldoutSampleRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">
                            <span>Holdout Sample Residuals ({{ activeModelKey }})</span>
                            <el-tag size="mini" type="info" effect="plain">Sorted by |Std. Residual|</el-tag>
                        </div>
                        <el-table :data="regressionHoldoutSampleRows" size="mini" border stripe max-height="240" style="width: 100%;">
                            <el-table-column prop="sampleId" label="Sample ID" width="118"></el-table-column>
                            <el-table-column label="Observed" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.observed, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Predicted" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.predicted, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Residual" width="96" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.residual, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Std. Resid" width="96" align="center">
                                <template slot-scope="scope">
                                    <el-tag size="mini" :type="scope.row.isOutlier ? 'danger' : 'info'" effect="plain">
                                        {{ formatEvalNum(scope.row.stdResidual, 2) }} SD
                                    </el-tag>
                                </template>
                            </el-table-column>
                            <el-table-column label="Local Attribution" min-width="145" align="center">
                                <template slot-scope="scope">
                                    <el-button
                                        type="text"
                                        size="mini"
                                        icon="el-icon-aim"
                                        class="explain-sample-link"
                                        @click="handleExplainSampleInShapley({ sampleId: scope.row.sampleId, model: activeModelKey })"
                                    >
                                        Explain in Shapley &rarr;
                                    </el-button>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-card>
                </div>

                <!-- SURVIVAL: Concordance & Cox Summary Table -->
                <el-card v-if="resolvedPlotMode === 'survival' && survivalMetricsRows.length > 0" shadow="never" class="mode-metrics-card" style="margin-top: 12px;">
                    <div slot="header" class="mode-metrics-header">Survival Concordance &amp; Cox Risk Stratification Summary</div>
                    <el-table :data="survivalMetricsRows" size="mini" border stripe style="width: 100%;">
                        <el-table-column prop="model" label="Model" min-width="115"></el-table-column>
                        <el-table-column prop="engine" label="Engine" width="115"></el-table-column>
                        <el-table-column label="Test C-Index" width="115" align="center">
                            <template slot-scope="scope"><strong>{{ formatEvalNum(scope.row.testCIndex, 3) }}</strong></template>
                        </el-table-column>
                        <el-table-column label="Train C-Index" width="115" align="center">
                            <template slot-scope="scope">{{ formatEvalNum(scope.row.trainCIndex, 3) }}</template>
                        </el-table-column>
                        <el-table-column label="Log-Rank p" width="115" align="center">
                            <template slot-scope="scope">{{ formatEvalP(scope.row.logRankPValue) }}</template>
                        </el-table-column>
                        <el-table-column label="Hazard Ratio (95% CI)" min-width="175" align="center">
                            <template slot-scope="scope">{{ formatHrCi(scope.row) }}</template>
                        </el-table-column>
                        <el-table-column prop="nActiveFeatures" label="Active Features" width="125" align="center"></el-table-column>
                    </el-table>
                </el-card>
            </div>

            <!-- Help Dialog -->
            <el-dialog title="Diagnostic & Clinical Evaluation Guide" :visible.sync="showHelpDialog" width="640px">
                <div class="help-dialog-content">
                    <p>
                        <strong>ROC &amp; Pairwise DeLong Tests:</strong> Receiver Operating Characteristic (ROC) curves quantify rank discrimination across all probability thresholds, paired with exact DeLong 95% confidence intervals and pairwise DeLong hypothesis tests between competing models.
                    </p>
                    <p>
                        <strong>Precision-Recall (PR-AUC):</strong> Evaluates positive predictive value (PPV) vs. sensitivity relative to the cohort prevalence baseline, providing sharper insight under class imbalance.
                    </p>
                    <p>
                        <strong>Probability Calibration (Brier &amp; ECE):</strong> Assesses whether predicted probabilities match empirical event rates (e.g., whether a 70% predicted risk corresponds to a 70% observed incidence), summarized by the Brier Score, Expected Calibration Error (ECE), and logistic calibration slope.
                    </p>
                    <p>
                        <strong>Decision Curve Analysis (DCA):</strong> Quantifies clinical Net Benefit across threshold probabilities relative to default <em>Treat-All</em> and <em>Treat-None</em> strategies (Vickers &amp; Elkin, 2006).
                    </p>
                    <p>
                        <strong>Closed-Loop Sample Attribution:</strong> Click <em>Explain in Shapley &rarr;</em> on any misclassified or borderline holdout sample (or regression residual outlier) to jump directly to patient-level Shapley &amp; LIME attributions in Model Interpretation.
                    </p>
                </div>
                <span slot="footer" class="dialog-footer">
                    <el-button size="small" @click="showHelpDialog = false">Close</el-button>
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
                    <span>Detailed Evaluation Description (LLM Generated / Verify Quantitative Claims)</span>
                </template>
                <div
                    class="describe-dialog-body"
                    v-loading="describeLoading"
                    element-loading-text="Generating AI clinical & diagnostic summary for the active model..."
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
                        <p>Analyzing active model diagnostic curves...</p>
                    </div>
                </div>
                <span slot="footer" class="dialog-footer">
                    <el-button :disabled="!describeResult" @click="copyToClipboard($event)">Copy</el-button>
                    <el-button @click="showDescribeDialog = false">Close</el-button>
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
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload, stripBase64Prefix } from "@/utils/plotMedia";
import { withPlotCache } from "@/utils/plotCache";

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

            plotUrls: EMPTY_PLOT_URLS,
            svgAvailability: Object.freeze({}),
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
                return "Survival Concordance & Kaplan-Meier Diagnostics";
            }
            if (this.resolvedPlotMode === "regression") {
                return "Regression Residual & Fit Diagnostics";
            }
            return "ROC, Calibration & Decision Curve Workbench";
        },
        structuredData: function() {
            return this.rawResponseData && this.rawResponseData.structured ? this.rawResponseData.structured : null;
        },
        rankedModelPills: function() {
            var struct = this.structuredData;
            if (struct && Array.isArray(struct.rankedModels) && struct.rankedModels.length > 0) {
                return struct.rankedModels.map(function(rm) {
                    var badge = "";
                    if (rm.isFlat) {
                        badge = "flat stump";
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
                            label: "Model #" + String(mid)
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
                    { key: "obs_pred", label: "Observed vs. Predicted", icon: "el-icon-data-line" },
                    { key: "residuals_pred", label: "Residuals & Outliers", icon: "el-icon-aim" },
                    { key: "confounderAudit", label: "Confounder Audit", icon: "el-icon-s-check" }
                ];
            }
            if (this.resolvedPlotMode === "survival") {
                return [
                    { key: "km_curve", label: "Kaplan-Meier Curves", icon: "el-icon-data-line" },
                    { key: "hr_forest", label: "Cox HR Forest", icon: "el-icon-s-operation" },
                    { key: "confounderAudit", label: "Confounder Audit", icon: "el-icon-s-check" }
                ];
            }
            return [
                { key: "roc", label: "ROC & DeLong", icon: "el-icon-data-line" },
                { key: "pr", label: "Precision-Recall", icon: "el-icon-s-marketing" },
                { key: "calibration", label: "Calibration (Brier/ECE)", icon: "el-icon-odometer" },
                { key: "dca", label: "Decision Curve (DCA)", icon: "el-icon-first-aid-kit" },
                { key: "cutoff", label: "Cutoff & Samples", icon: "el-icon-aim" },
                { key: "confounderAudit", label: "Confounder Audit", icon: "el-icon-s-check" }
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
            var partLbl = part === "testing" ? "Holdout" : "Train CV";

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
                        eyebrow: partLbl + " Root Mean Sq. Error",
                        value: "RMSE " + this.formatEvalNum(regM.RMSE, 3),
                        badge: mk,
                        subtitle: regTr && part === "testing" ? "Train CV RMSE " + this.formatEvalNum(regTr.RMSE, 3) + " (n = " + (regM.n || "-") + ")" : "n = " + (regM.n || "-") + " observations",
                        tone: "primary"
                    },
                    {
                        eyebrow: partLbl + " Mean Absolute Error",
                        value: "MAE " + this.formatEvalNum(regM.MAE, 3),
                        badge: this.regressionOutlierCount > 0 ? this.regressionOutlierCount + " outliers" : "0 outliers",
                        subtitle: "|Std. Residual| >= 1.96 flagged in red",
                        tone: "emerald"
                    },
                    {
                        eyebrow: "Explained Variance (R^2)",
                        value: this.formatEvalNum(regM.Rsquared, 3),
                        badge: regTr && part === "testing" ? "Train " + this.formatEvalNum(regTr.Rsquared, 3) : "",
                        subtitle: "Squared linear correlation on " + partLbl.toLowerCase(),
                        tone: "indigo"
                    },
                    {
                        eyebrow: "Rank & Linear Concordance",
                        value: "r = " + this.formatEvalNum(regM.PearsonR, 3),
                        badge: "rho = " + this.formatEvalNum(regM.SpearmanRho, 3),
                        subtitle: "Pearson r and monotonic Spearman rho",
                        tone: "amber"
                    }
                ];
            }

            if (this.resolvedPlotMode === "survival") {
                var sm = this.rawResponseData.survivalMetrics ? this.rawResponseData.survivalMetrics[mk] : null;
                if (!sm) return [];
                return [
                    {
                        eyebrow: "Holdout Harrell's C-Index",
                        value: this.formatEvalNum(sm.testCIndex, 3),
                        badge: mk,
                        subtitle: "Train CV C-Index: " + this.formatEvalNum(sm.trainCIndex, 3),
                        tone: "primary"
                    },
                    {
                        eyebrow: "Risk Group Log-Rank Test",
                        value: "p = " + this.formatEvalP(sm.logRankPValue),
                        badge: sm.logRankPValue != null && Number(sm.logRankPValue) < 0.05 ? "Significant" : "Stratified",
                        subtitle: "Train-median risk cutoff: " + this.formatEvalNum(sm.riskMedianTrain, 3),
                        tone: sm.logRankPValue != null && Number(sm.logRankPValue) < 0.05 ? "emerald" : "neutral"
                    },
                    {
                        eyebrow: "High vs. Low Hazard Ratio",
                        value: "HR " + this.formatEvalNum(sm.hazardRatio, 2),
                        badge: sm.hrLower95 != null && sm.hrUpper95 != null ? "[" + Number(sm.hrLower95).toFixed(2) + ", " + Number(sm.hrUpper95).toFixed(2) + "]" : "",
                        subtitle: "95% Wald confidence interval",
                        tone: "indigo"
                    },
                    {
                        eyebrow: "Active Cox Predictors",
                        value: String(sm.nActiveFeatures != null ? sm.nActiveFeatures : "-") + " features",
                        badge: sm.engine || mk,
                        subtitle: "Non-zero hazard coefficients in model",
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

            var cards = [];
            cards.push({
                eyebrow: partLbl + " Discrimination (" + mk + ")",
                value: ciEntry && ciEntry.auc != null ? "AUROC " + this.formatEvalNum(ciEntry.auc, 3) : "AUROC -",
                badge: ciEntry ? this.formatCiBracket(ciEntry.lower95, ciEntry.upper95) : "",
                subtitle: (ciTrEntry && part === "testing" && ciTrEntry.auc != null ? "Train CV " + this.formatEvalNum(ciTrEntry.auc, 3) + " | " : "") +
                    "Target: " + (cls || "Primary"),
                tone: "primary"
            });

            var prRatio = prEntry && prEntry.prAucIntegral != null && prEntry.prevalenceBaseline > 0
                ? (Number(prEntry.prAucIntegral) / Number(prEntry.prevalenceBaseline)).toFixed(2) + "x prev"
                : "";
            cards.push({
                eyebrow: "Precision-Recall (PR-AUC)",
                value: prEntry && prEntry.prAucIntegral != null ? this.formatEvalNum(prEntry.prAucIntegral, 3) : "-",
                badge: prRatio,
                subtitle: prEntry && prEntry.prevalenceBaseline != null
                    ? "Prevalence baseline " + this.formatEvalNum(prEntry.prevalenceBaseline, 3) + " (" + prEntry.nPos + "+ / " + prEntry.nNeg + "-)"
                    : "Integral area under precision-recall curve",
                tone: "emerald"
            });

            var bssTxt = calEntry && typeof calEntry.brierSkillScore === "number" && isFinite(calEntry.brierSkillScore)
                ? "Skill " + (calEntry.brierSkillScore >= 0 ? "+" : "") + (calEntry.brierSkillScore * 100).toFixed(1) + "%"
                : "";
            cards.push({
                eyebrow: "Probability Calibration",
                value: calEntry && calEntry.brierScore != null ? "Brier " + this.formatEvalNum(calEntry.brierScore, 3) : "Pending",
                badge: calEntry && calEntry.ece != null ? "ECE " + this.formatEvalNum(calEntry.ece, 3) : "",
                subtitle: calEntry
                    ? (bssTxt ? bssTxt + " vs null | " : "") + "Slope " + this.formatEvalNum(calEntry.calibrationSlope, 2)
                    : "Reliability diagram & calibration error",
                tone: "indigo"
            });

            var youdenPreset = this.activeCutoffConfig && this.activeCutoffConfig.presets ? this.activeCutoffConfig.presets.youden : null;
            var dcaWindow = dcaEntry && typeof dcaEntry.usefulRangeMin === "number" && typeof dcaEntry.usefulRangeMax === "number"
                ? "DCA Net Benefit > defaults: " + dcaEntry.usefulRangeMin.toFixed(2) + " - " + dcaEntry.usefulRangeMax.toFixed(2)
                : "Adjust threshold slider to inspect TP/FP/FN/TN";
            cards.push({
                eyebrow: "Optimal Cutoff & Clinical DCA",
                value: youdenPreset && youdenPreset.threshold != null ? "Thr* = " + Number(youdenPreset.threshold).toFixed(2) : "Thr = " + this.cutoffThreshold.toFixed(2),
                badge: youdenPreset
                    ? "Sens " + this.formatEvalPct(youdenPreset.sensitivity) + " / Spec " + this.formatEvalPct(youdenPreset.specificity)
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
                            split: sp === "testing" ? "Testing" : "Training",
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
        holdoutSampleRows: function() {
            if (!this.structuredData || !this.structuredData.partitions || !this.structuredData.partitions.testing) {
                return [];
            }
            var mObj = this.structuredData.partitions.testing[this.activeModelKey];
            if (!mObj || !Array.isArray(mObj.holdoutSamples) || mObj.holdoutSamples.length === 0) {
                return [];
            }
            var thr = Number(this.cutoffThreshold || 0.5);
            var posCls = (this.structuredData && this.structuredData.primaryClass) || this.activeTargetClass || "Positive";
            var allCls = this.availableClassNames;
            var negCls = "Negative";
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
                var predLbl = isBin ? (callPos ? posCls : negCls) : (callPos ? posCls : ("Not " + posCls));
                var truePos = Boolean(s.isPositive);
                var isErr = callPos !== truePos;
                var tag = "Correct";
                if (callPos && truePos) tag = "True Positive";
                else if (!callPos && !truePos) tag = "True Negative";
                else if (callPos && !truePos) tag = "False Positive";
                else tag = "False Negative";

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
                            split: sp === "testing" ? "Testing" : "Training",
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
        this._cancelSource = null;
        this._describeCancelSource = null;
        this._reqSeq = 0;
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
    },
    beforeDestroy: function() {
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
            this.persistRocState();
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
                return self.resolvePublicationSvg(partKey);
            };
        },
        downloadPublicationSvg: function(partKey) {
            var svgB64 = this.resolvePublicationSvg(partKey);
            if (!svgB64) {
                this.$message.warning("SVG asset is not available for this figure.");
                return;
            }
            var slot = this.resolvePublicationSlot(partKey);
            downloadBase64Svg(svgB64, "pandora_" + partKey + "_" + slot.kind + "_" + slot.key + ".svg");
        },
        cancelPlotRequest: function() {
            this._reqSeq += 1;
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
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._pngStore = Object.create(null);
            this._svgResolvers = Object.create(null);
            this.plotUrls = EMPTY_PLOT_URLS;
            this.svgAvailability = Object.freeze({});
            this.trainingModelKeys = [];
            this.testingModelKeys = [];
            this.saveObjectHash = "";
            this.rawResponseData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        scheduleDirtyOrRefresh: function() {
            this.plotErrorMessage = "";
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
        parseSectionPlots: function(sectionName, sectionObj, svgAvailMap) {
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
                return { urls: kindUrls, modelKeys: [] };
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
            for (var k = 0; k < kindNames.length; k++) {
                var baseKind = kindNames[k];
                var svgGroup = sectionObj[baseKind];
                var pngGroup = sectionObj[baseKind + "_png"];

                if (svgGroup && typeof svgGroup === "object") {
                    var svgKeys = Object.keys(svgGroup);
                    for (var s = 0; s < svgKeys.length; s++) {
                        var sk = svgKeys[s];
                        var svgVal = svgGroup[sk];
                        if (typeof svgVal === "string" && isValidPlotPayload(svgVal)) {
                            var aKey = buildAssetKey(sectionName, baseKind, sk);
                            this._svgStore[aKey] = svgVal;
                            svgAvailMap[aKey] = true;
                        }
                    }
                }
                if (pngGroup && typeof pngGroup === "object") {
                    var pngKeys = Object.keys(pngGroup);
                    for (var p = 0; p < pngKeys.length; p++) {
                        var pk = pngKeys[p];
                        var pngVal = pngGroup[pk];
                        if (typeof pngVal === "string" && isValidPlotPayload(pngVal)) {
                            var pKey = buildAssetKey(sectionName, baseKind, pk);
                            this._pngStore[pKey] = pngVal;
                            kindUrls[baseKind][pk] = this._blobRegistry.fromBase64(pngVal, "image/png");
                        }
                    }
                }
                if (svgGroup && typeof svgGroup === "object") {
                    var fallbackKeys = Object.keys(svgGroup);
                    for (var f = 0; f < fallbackKeys.length; f++) {
                        var fk = fallbackKeys[f];
                        if (!kindUrls[baseKind][fk] && this._svgStore[buildAssetKey(sectionName, baseKind, fk)]) {
                            kindUrls[baseKind][fk] = this._blobRegistry.fromBase64(this._svgStore[buildAssetKey(sectionName, baseKind, fk)], "image/svg+xml");
                        }
                    }
                }
            }

            var modelKeySet = Object.create(null);
            var modelKeys = [];
            var pushKeys = function(obj) {
                if (!obj || typeof obj !== "object") return;
                var ks = Object.keys(obj);
                for (var i = 0; i < ks.length; i++) {
                    if (ks[i] !== "comparison" && !modelKeySet[ks[i]]) {
                        modelKeySet[ks[i]] = true;
                        modelKeys.push(ks[i]);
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

            return { urls: kindUrls, modelKeys: modelKeys };
        },
        handleFetchSummaryPlots: function(forceRefresh) {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded evaluation plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loadingPlot = true;
            this.plotErrorMessage = "";

            var shouldForce = forceRefresh === true;
            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: Object.assign({}, this.settingsForm, {
                    showCiRibbon: Boolean(this.settingsForm.showCiRibbon),
                    selectedOutcomeOptionsIDs: Array.isArray(this.settingsForm.selectedOutcomeOptionsIDs)
                        ? this.settingsForm.selectedOutcomeOptionsIDs.slice()
                        : []
                })
            };
            var requestQuery = shouldForce
                ? Object.assign({}, query, {
                    forceRefresh: true,
                    settings: Object.assign({}, query.settings, { forceRefresh: true })
                })
                : query;
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;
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
                    if (reqSeq !== self._reqSeq) return;
                    self._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var respData = response && response.data ? response.data.message : null;

                    var prevModel = self.activeModelKey;
                    var prevClass = self.activeTargetClass;
                    self.clearPlotAssets();

                    var svgAvailMap = {};
                    if (respData && typeof respData === "object") {
                        self.rawResponseData = respData;
                        var trParsed = self.parseSectionPlots("training", respData.training, svgAvailMap);
                        var teParsed = self.parseSectionPlots("testing", respData.testing, svgAvailMap);

                        self.plotUrls = Object.freeze({
                            training: Object.freeze(trParsed.urls),
                            testing: Object.freeze(teParsed.urls)
                        });
                        self.svgAvailability = Object.freeze(svgAvailMap);
                        self.trainingModelKeys = trParsed.modelKeys;
                        self.testingModelKeys = teParsed.modelKeys;
                        self.saveObjectHash = typeof respData.saveObjectHash === "string" ? respData.saveObjectHash : "";
                        self.isPlotCached = wasCached && (trParsed.modelKeys.length > 0 || teParsed.modelKeys.length > 0);
                        self.plotCachedAt = self.isPlotCached ? cachedAt : 0;

                        // Ensure best non-flat model is selected first (NEVER default to flat rpart stump!)
                        var validPills = self.rankedModelPills;
                        var validIds = validPills.map(function(p) {
                            return p.id;
                        });
                        if (prevModel && validIds.indexOf(prevModel) !== -1) {
                            // If previously selected model was a flat stump and a non-flat model exists, upgrade only if not explicitly chosen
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
                            self.plotErrorMessage = "No evaluation diagnostics could be generated for the selected models.";
                        }
                    } else {
                        self.plotErrorMessage = "No evaluation diagnostic data returned by the server.";
                    }
                    self.loadingPlot = false;
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) return;
                    if (reqSeq !== self._reqSeq) return;
                    self._cancelSource = null;
                    self.plotErrorMessage = self.$t("globals.errors.request_general");
                    self.loadingPlot = false;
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
                        self.$message({ message: "Description copied to clipboard!", type: "success" });
                    })
                    .catch(function() {
                        clipboard(textToCopy, event);
                    });
            } else {
                clipboard(textToCopy, event);
            }
        },
        collectActiveModelImages: function() {
            var images = [];
            var seen = Object.create(null);
            var self = this;
            var addPart = function(partKey) {
                var slot = self.resolvePublicationSlot(partKey);
                var k = buildAssetKey(partKey, slot.kind, slot.key);
                var raw = self._pngStore ? self._pngStore[k] : "";
                if (typeof raw === "string" && raw.length > 0 && !seen[k]) {
                    var clean = stripBase64Prefix(raw);
                    if (clean) {
                        seen[k] = true;
                        images.push(clean);
                    }
                }
            };
            addPart("testing");
            addPart("training");
            return images;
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
            var images = this.collectActiveModelImages();
            if (images.length === 0) {
                this.describeError = "No publication PNG image is available for AI description.";
                return;
            }
            var modelsList = this.jobDetailsData && Array.isArray(this.jobDetailsData.modelsList) ? this.jobDetailsData.modelsList : [];
            var activeModelName = this.activeModelKey || "";
            var selectedIds = this.selectedModelsIDs;
            var selectedModels = modelsList.filter(function(item) {
                return selectedIds.indexOf(item.modelID) !== -1;
            });
            var activeOnly = selectedModels.filter(function(item) {
                return item && item.modelName === activeModelName;
            });
            var targetModels = activeOnly.length > 0 ? activeOnly : selectedModels;

            var selectedModelsText = "Diagnostic Evaluation Context:\n- Active Model: " + (activeModelName || "Comparison") + "\n---\n";
            var varImpList = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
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
            this._describeCancelSource = source;
            this.describeLoading = true;
            this.describeError = "";
            var self = this;

            openaiApi({ type: "AUCROC", value: selectedModelsText, images: images }, { cancelToken: source.token })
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
        isActive: function(active) {
            this._isViewActive = Boolean(active);
            if (active) {
                this.syncViewRouteQuery();
            }
            if (active && this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
                this._isDirty = false;
                this.handleFetchSummaryPlots(false);
            }
        },
        evalViewMode: function() {
            if (!this._isHydratingRoc) {
                this.persistRocState();
                this.syncViewRouteQuery();
            }
        },
        stageMode: function() {
            if (!this._isHydratingRoc) {
                this.persistRocState();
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

.help-dialog-content {
    font-size: 13px;
    line-height: 1.55;
    color: #334155;

    p {
        margin: 0 0 10px;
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
