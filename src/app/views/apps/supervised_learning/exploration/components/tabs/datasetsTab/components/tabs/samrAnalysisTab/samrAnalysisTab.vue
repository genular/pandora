<template>
    <div class="sam-workbench samrAnalysisTab-container">
        <div v-if="!isTabDisabled">
            <!-- Top SAM Differential Omics Workbench Toolbar Card -->
            <div class="sam-toolbar-card">
                <!-- Row 1: Contrast Pill + Response + Statistic + Run / PDP / Export / Advanced -->
                <div class="sam-toolbar-row1">
                    <div class="sam-toolbar-left">
                        <help-tooltip :content="contrastDirectionText" placement="top">
                            <div class="sam-contrast-pill">
                                <span class="contrast-dot" aria-hidden="true"></span>
                                <span class="contrast-text">{{ contrastDirectionText }}</span>
                                <span v-if="contrastMetaBadge" class="contrast-meta-tag">{{ contrastMetaBadge }}</span>
                            </div>
                        </help-tooltip>

                        <div class="sam-inline-control">
                            <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.response_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.response_type')"
                                placement="top"
                            ></help-tooltip>
                            <el-select
                                v-model="settingsForm.responseType_array"
                                size="mini"
                                class="sam-response-select"
                                :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.response_placeholder')"
                                @change="handleManualResponseChange"
                            >
                                <el-option
                                    v-for="(item, index) in effectiveResponseOptions"
                                    :key="item.value || index"
                                    :label="getResponseOptionTitle(item)"
                                    :value="item.value"
                                ></el-option>
                            </el-select>
                        </div>

                        <div class="sam-inline-control">
                            <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.statistic_label") }}</span>
                            <help-tooltip
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.test_statistic')"
                                placement="top"
                            ></help-tooltip>
                            <div class="sam-seg-pills" role="radiogroup" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.statistic_aria')">
                                <button
                                    v-for="st in effectiveStatisticOptions"
                                    :key="st.value"
                                    type="button"
                                    class="sam-seg-btn"
                                    :class="{ 'is-active': settingsForm.testStatistic === st.value }"
                                    @click="settingsForm.testStatistic = st.value"
                                >
                                    {{ getStatisticOptionTitle(st) }}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="sam-toolbar-right">
                        <el-button
                            type="primary"
                            size="mini"
                            round
                            icon="el-icon-cpu"
                            :loading="loadingResults"
                            @click="recalculateSAM"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.run_permutations") }}
                        </el-button>

                        <el-button
                            v-if="loadingResults"
                            type="danger"
                            size="mini"
                            plain
                            round
                            icon="el-icon-close"
                            @click="cancelSAMJob(false)"
                        >
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.cancel_elapsed", { elapsed: formattedElapsed }) }}
                        </el-button>

                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.explain_top_hits')"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-data-line"
                                :disabled="topSamrFeatureNames.length === 0"
                                @click="explainTopSamrInPdp"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.explain_top_hits") }} &rarr;
                            </el-button>
                        </help-tooltip>

                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.export_csv')"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                plain
                                round
                                icon="el-icon-document"
                                :disabled="!hasExportableRows"
                                @click="exportResultsCsv"
                            >
                                CSV
                            </el-button>
                        </help-tooltip>

                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.export_excel')"
                            :wrap-focusable="true"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                type="success"
                                plain
                                round
                                icon="el-icon-download"
                                :loading="exportingExcel"
                                :disabled="!hasExportableRows"
                                @click="exportResultsExcel"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.excel") }}
                            </el-button>
                        </help-tooltip>

                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.toggle_advanced')"
                            placement="top"
                        >
                            <el-button
                                size="mini"
                                :type="showAdvanced ? 'primary' : ''"
                                plain
                                round
                                icon="el-icon-setting"
                                @click="showAdvanced = !showAdvanced"
                            >
                                {{ $t("globals.help.advanced") }}
                                <i :class="showAdvanced ? 'el-icon-arrow-up' : 'el-icon-arrow-down'" style="margin-left: 3px;"></i>
                            </el-button>
                        </help-tooltip>
                    </div>
                </div>

                <!-- Collapsible Inline Parameter Drawer (Permutations, KNN Neighbors, Median Center, Random Seed) -->
                <div v-if="showAdvanced" class="sam-advanced-drawer">
                    <div class="adv-param-item">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.permutations_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.permutations')"
                            placement="top"
                        ></help-tooltip>
                        <el-input-number
                            v-model="settingsForm.nperms.value"
                            size="mini"
                            controls-position="right"
                            :min="settingOptions.nperms.min"
                            :max="2000"
                            :step="25"
                            class="adv-num-input"
                        ></el-input-number>
                    </div>

                    <div class="adv-param-item">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.knn_neighbors_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.knn_neighbors')"
                            placement="top"
                        ></help-tooltip>
                        <el-input-number
                            v-model="settingsForm.numberOfNeighbors.value"
                            size="mini"
                            controls-position="right"
                            :min="settingOptions.numberOfNeighbors.min"
                            :max="settingOptions.numberOfNeighbors.max"
                            :step="1"
                            class="adv-num-input"
                        ></el-input-number>
                    </div>

                    <div class="adv-param-item">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.median_center_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.median_center')"
                            placement="top"
                        ></help-tooltip>
                        <div class="sam-seg-pills" role="radiogroup" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.median_center_aria')">
                            <button
                                type="button"
                                class="sam-seg-btn"
                                :class="{ 'is-active': settingsForm.centerArrays === 'No' }"
                                @click="settingsForm.centerArrays = 'No'"
                            >
                                {{ $t("globals.common.no") }}
                            </button>
                            <button
                                type="button"
                                class="sam-seg-btn"
                                :class="{ 'is-active': settingsForm.centerArrays === 'Yes' }"
                                @click="settingsForm.centerArrays = 'Yes'"
                            >
                                {{ $t("globals.common.yes") }}
                            </button>
                        </div>
                    </div>

                    <div class="adv-param-item">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.random_seed_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.random_seed')"
                            placement="top"
                        ></help-tooltip>
                        <el-input-number
                            v-model="settingsForm.random_seed"
                            size="mini"
                            controls-position="right"
                            :min="1"
                            :max="10000"
                            class="adv-num-input"
                        ></el-input-number>
                    </div>

                    <div v-if="isTimecourseResponse" class="adv-param-item">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.time_summary_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.time_summary')"
                            placement="top"
                        ></help-tooltip>
                        <el-select v-model="settingsForm.timeSummaryType" size="mini" class="adv-select-input">
                            <el-option
                                v-for="(item, index) in effectiveTimeSummaryOptions"
                                :key="item.value || index"
                                :label="getTimeSummaryOptionTitle(item)"
                                :value="item.value"
                            ></el-option>
                        </el-select>
                    </div>
                </div>

                <!-- Row 2: 0 ms Interactive Threshold Bar (Live Delta Slider + FDR Quick Presets + View Switcher) -->
                <div v-if="hasSamResults" class="sam-threshold-bar">
                    <div class="delta-control-cluster">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.delta_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.delta_slider')"
                            placement="top"
                        ></help-tooltip>
                        <div class="delta-slider-box">
                            <el-slider
                                v-model="activeDelta"
                                :min="deltaBounds.min"
                                :max="deltaBounds.max"
                                :step="deltaBounds.step"
                                :format-tooltip="formatDeltaTooltip"
                                @input="handleLiveDeltaChange"
                            ></el-slider>
                        </div>
                        <el-input-number
                            v-model="activeDelta"
                            size="mini"
                            controls-position="right"
                            :min="deltaBounds.min"
                            :max="deltaBounds.max"
                            :step="deltaBounds.step"
                            :precision="3"
                            class="delta-num-input"
                            @change="handleLiveDeltaChange"
                        ></el-input-number>
                    </div>

                    <div class="fdr-presets-cluster">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.fdr_target_label") }}</span>
                        <help-tooltip
                            :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.fdr_target')"
                            placement="top"
                        ></help-tooltip>
                        <div class="sam-preset-pills">
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.fdr_5')" placement="top">
                                <button
                                    type="button"
                                    class="sam-preset-btn"
                                    :class="{ 'is-active': isPresetActive('fdr5') }"
                                    @click="applyFdrPreset(5)"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.fdr_5") }}
                                </button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.fdr_10')" placement="top">
                                <button
                                    type="button"
                                    class="sam-preset-btn"
                                    :class="{ 'is-active': isPresetActive('fdr10') }"
                                    @click="applyFdrPreset(10)"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.fdr_10") }}
                                </button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.fdr_20')" placement="top">
                                <button
                                    type="button"
                                    class="sam-preset-btn"
                                    :class="{ 'is-active': isPresetActive('fdr20') }"
                                    @click="applyFdrPreset(20)"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.fdr_20") }}
                                </button>
                            </help-tooltip>
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.max_signal')" placement="top">
                                <button
                                    type="button"
                                    class="sam-preset-btn"
                                    :class="{ 'is-active': isPresetActive('maxSignal') }"
                                    @click="applyMaxSignalPreset"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.max_signal") }}
                                </button>
                            </help-tooltip>
                        </div>
                    </div>

                    <div class="view-switcher-cluster">
                        <span class="bar-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.view_label") }}</span>
                        <div class="sam-seg-pills" role="tablist" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.view_aria')">
                            <button
                                v-for="vm in viewModes"
                                :key="vm.key"
                                type="button"
                                role="tab"
                                :aria-selected="activeView === vm.key ? 'true' : 'false'"
                                class="sam-seg-btn"
                                :class="{ 'is-active': activeView === vm.key }"
                                @click="activeView = vm.key"
                            >
                                {{ vm.label }}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Collapsible How-to-Read SAMR Box -->
            <el-collapse v-model="helpOpen" class="pandora-help-collapse">
                <el-collapse-item name="guide">
                    <template slot="title">
                        <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.help_box.title") }}</span>
                    </template>
                    <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.help_box.d_statistic") }}</p>
                    <p>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.help_box.delta_corridor") }}</p>
                </el-collapse-item>
            </el-collapse>

            <!-- Error Banner -->
            <pandora-recovery-card
                v-if="(errorObj || errorMessage) && !loadingResults"
                :error="errorObj || errorMessage"
                :context="samRecoveryContext"
                :compact="true"
                :dismissible="true"
                style="margin-bottom: 12px;"
                @dismiss="clearSamError"
                @action="handleSamRecoveryAction"
            />

            <!-- 4 Quantitative SAM KPI Cards (or KPI shimmer on initial compute) -->
            <pandora-skeleton
                v-if="loadingResults && !hasSamResults"
                variant="kpi"
                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.loading_title')"
            />
            <div v-else-if="hasSamResults" class="sam-kpi-grid" :class="{ 'pandora-stage-refreshing': loadingResults }">
                <!-- Card 1: Significant Biomarkers -->
                <div class="sam-kpi-card" :class="activeSlab.nCalled > 0 ? 'is-pos' : ''">
                    <div class="kpi-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.significant_eyebrow") }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.called_value", { count: activeSlab.nCalled }) }}</span>
                        <span class="kpi-badge">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.up_down_badge", { up: activeSlab.nUp, down: activeSlab.nDown }) }}</span>
                    </div>
                    <div class="kpi-sub">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.corridor_sub", { delta: formatFixed(activeDelta, 3), total: rawAllFeatures.length }) }}
                    </div>
                </div>

                <!-- Card 2: Estimated Median FDR -->
                <div class="sam-kpi-card" :class="fdrCardToneClass">
                    <div class="kpi-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.fdr_eyebrow") }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value">{{ formattedMedianFdr }}</span>
                        <span v-if="activeSlab.nCalled > 0" class="kpi-badge">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.fdr_p90_badge", { value: formattedP90Fdr }) }}</span>
                    </div>
                    <div class="kpi-sub">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.fdr_sub", { falsePos: formatFixed(activeFdrStats.medFalsePos, 2), perms: activePermCount }) }}
                    </div>
                </div>

                <!-- Card 3: Top Up-Regulated Biomarker -->
                <div class="sam-kpi-card" :class="topUpHit ? 'is-emerald' : ''">
                    <div class="kpi-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.top_up_eyebrow") }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value" :title="topUpHit ? topUpHit.gene_name : $t('globals.common.none')">
                            {{ topUpHit ? topUpHit.gene_name : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.none_at_delta") }}
                        </span>
                        <span v-if="topUpHit" class="kpi-badge">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.d_score_badge", { value: formatSigned(topUpHit.d_obs, 3) }) }}</span>
                    </div>
                    <div class="kpi-sub">
                        {{ topUpHit ? formatHitSubtitle(topUpHit) : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.lower_delta_up_sub") }}
                    </div>
                    <button
                        v-if="topUpHit"
                        type="button"
                        class="kpi-action-link"
                        @click="explainSingleFeature(topUpHit)"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.inspect_pdp") }} &rarr;
                    </button>
                </div>

                <!-- Card 4: Top Down-Regulated Biomarker -->
                <div class="sam-kpi-card" :class="topDownHit ? 'is-neg' : ''">
                    <div class="kpi-eyebrow">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.top_down_eyebrow") }}</div>
                    <div class="kpi-main-row">
                        <span class="kpi-value" :title="topDownHit ? topDownHit.gene_name : $t('globals.common.none')">
                            {{
                                topDownHit
                                    ? topDownHit.gene_name
                                    : isMulticlassActive
                                    ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.na_multiclass")
                                    : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.none_at_delta")
                            }}
                        </span>
                        <span v-if="topDownHit" class="kpi-badge">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.d_score_badge", { value: formatSigned(topDownHit.d_obs, 3) }) }}</span>
                    </div>
                    <div class="kpi-sub">
                        {{
                            topDownHit
                                ? formatHitSubtitle(topDownHit)
                                : isMulticlassActive
                                ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.multiclass_sub")
                                : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.lower_delta_down_sub")
                        }}
                    </div>
                    <button
                        v-if="topDownHit"
                        type="button"
                        class="kpi-action-link"
                        @click="explainSingleFeature(topDownHit)"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.kpi.inspect_pdp") }} &rarr;
                    </button>
                </div>
            </div>

            <!-- Interactive Chart Stage & Scoped Loading State -->
            <div class="sam-visual-stage">
                <div v-if="loadingResults" class="samr-scoped-loading" :class="{ 'is-refreshing': hasSamResults }" role="status" aria-live="polite">
                    <div class="loading-card">
                        <i class="el-icon-loading loading-spinner" aria-hidden="true"></i>
                        <div class="loading-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.loading_title") }}</div>
                        <div class="loading-elapsed">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.loading_elapsed", { elapsed: formattedElapsed }) }}</div>
                        <el-button size="mini" type="danger" plain round icon="el-icon-close" @click="cancelSAMJob(false)">
                            {{ $t("globals.buttons.cancel") }}
                        </el-button>
                    </div>
                </div>

                <pandora-skeleton
                    v-if="loadingResults && !hasSamResults"
                    variant="scatter"
                    class="sam-initial-skeleton"
                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.loading_title')"
                />

                <sam-interactive-chart
                    v-else-if="hasSamResults"
                    :class="{ 'pandora-stage-refreshing': loadingResults }"
                    :active-view="activeView"
                    :all-features="annotatedFeatures"
                    :delta-table="resultsData.delta_table"
                    :active-delta="activeDelta"
                    :cutup="activeSlab.cutup"
                    :cutlow="activeSlab.cutlow"
                    :contrast-info="resultsData.contrast_info"
                    :queue-id="effectiveQueueId"
                    :resample-id="selectedFeatureSetId"
                    @explain-feature="handleExplainFeatureName"
                    @select-delta="handleChartSelectDelta"
                ></sam-interactive-chart>

                <div v-else-if="!loadingResults" class="sam-empty-card">
                    <i class="el-icon-s-marketing sam-empty-icon" aria-hidden="true"></i>
                    <div class="sam-empty-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.empty_title") }}</div>
                    <div class="sam-empty-desc">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.stage.empty_desc") }}
                    </div>
                    <el-button type="primary" size="small" round icon="el-icon-cpu" @click="recalculateSAM">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.toolbar.run_permutations") }}
                    </el-button>
                </div>
            </div>

            <!-- Significant Biomarkers Table Card -->
            <div v-if="hasSamResults" class="sam-table-card" :class="{ 'pandora-stage-refreshing': loadingResults }">
                <div class="sam-table-header">
                    <div class="table-title-cluster">
                        <span class="table-heading">
                            {{
                                filteredSignificantRows.length !== activeSignificantRows.length
                                    ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.heading_filtered", { shown: filteredSignificantRows.length, total: activeSignificantRows.length })
                                    : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.heading", { shown: filteredSignificantRows.length })
                            }}
                        </span>
                        <span class="table-sub-pill">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.sub_pill", { delta: formatFixed(activeDelta, 3), fdr: formattedMedianFdr }) }}
                        </span>
                    </div>

                    <div class="table-filter-cluster">
                        <div class="sam-seg-pills" role="radiogroup" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.direction_filter_aria')">
                            <button
                                type="button"
                                class="sam-seg-btn"
                                :class="{ 'is-active': directionFilter === 'ALL' }"
                                @click="setDirectionFilter('ALL')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.filter_all", { count: activeSignificantRows.length }) }}
                            </button>
                            <button
                                type="button"
                                class="sam-seg-btn is-up-pill"
                                :class="{ 'is-active': directionFilter === 'UP' }"
                                @click="setDirectionFilter('UP')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.filter_up", { count: activeSlab.nUp }) }}
                            </button>
                            <button
                                type="button"
                                class="sam-seg-btn is-down-pill"
                                :class="{ 'is-active': directionFilter === 'DOWN' }"
                                @click="setDirectionFilter('DOWN')"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.filter_down", { count: activeSlab.nDown }) }}
                            </button>
                        </div>

                        <el-input
                            v-model="tableSearch"
                            size="mini"
                            clearable
                            prefix-icon="el-icon-search"
                            :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.search_placeholder')"
                            class="sam-table-search"
                            @input="tablePage = 1"
                        ></el-input>
                    </div>
                </div>

                <el-table
                    :data="pagedSignificantRows"
                    :size="isMobile ? 'mini' : 'small'"
                    border
                    stripe
                    :empty-text="significantTableEmptyText"
                    style="width: 100%;"
                    @sort-change="handleTableSortChange"
                >
                    <el-table-column
                        prop="gene_name"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_biomarker')"
                        min-width="165"
                        sortable="custom"
                        show-overflow-tooltip
                    >
                        <template slot-scope="scope">
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.inspect_feature_pdp', { name: scope.row.gene_name })" placement="top">
                                <button
                                    type="button"
                                    class="biomarker-link-btn"
                                    @click="explainSingleFeature(scope.row)"
                                >
                                    {{ scope.row.gene_name }}
                                </button>
                            </help-tooltip>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="d_obs"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_sam_score')"
                        min-width="122"
                        align="right"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <strong
                                class="sam-score-text"
                                :class="scope.row.status === 'UP' ? 'is-up' : 'is-down'"
                            >
                                {{ formatSigned(scope.row.d_obs, 4) }}
                            </strong>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="d_exp"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_expected')"
                        min-width="128"
                        align="right"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <span>{{ formatSigned(scope.row.d_exp, 4) }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column
                        v-if="hasFoldChangeColumn"
                        prop="fold_change"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_fold_change')"
                        min-width="114"
                        align="right"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <span>{{ formatNumeric(scope.row.fold_change, 4) }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column
                        v-if="hasFoldChangeColumn"
                        prop="log2_fc"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_log2_fc')"
                        min-width="104"
                        align="right"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <span>{{ formatSigned(scope.row.log2_fc, 3) }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column
                        v-if="hasPermPColumn"
                        prop="perm_p"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_perm_p')"
                        min-width="116"
                        align="right"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <span>{{ formatPVal(scope.row.perm_p) }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="q_value_pct"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_fdr_q')"
                        min-width="110"
                        align="center"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <span class="q-badge" :class="getQBadgeClass(scope.row.q_value_pct)">
                                {{ formatQValPct(scope.row.q_value_pct) }}
                            </span>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="status"
                        :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_direction')"
                        width="96"
                        align="center"
                        sortable="custom"
                    >
                        <template slot-scope="scope">
                            <el-tag
                                size="mini"
                                :disable-transitions="true"
                                :type="scope.row.status === 'UP' ? 'success' : 'danger'"
                            >
                                {{ scope.row.status === 'UP' ? $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.dir_up") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.dir_down") }}
                            </el-tag>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.col_pdp')" width="98" align="center">
                        <template slot-scope="scope">
                            <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.tooltips.inspect_row_pdp')" placement="top">
                                <el-button
                                    size="mini"
                                    type="primary"
                                    plain
                                    round
                                    class="pdp-row-btn"
                                    @click="explainSingleFeature(scope.row)"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.row_pdp_btn") }}
                                </el-button>
                            </help-tooltip>
                        </template>
                    </el-table-column>
                </el-table>

                <div v-if="filteredSignificantRows.length > tablePageSize" class="sam-pagination-bar">
                    <el-pagination
                        background
                        :small="isMobile"
                        :current-page.sync="tablePage"
                        :page-sizes="[25, 50, 100]"
                        :page-size="tablePageSize"
                        :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                        :total="filteredSignificantRows.length"
                        @size-change="handlePageSizeChange"
                    ></el-pagination>
                </div>
            </div>
        </div>

        <!-- Disabled Tab State -->
        <div v-else>
            <el-alert
                :title="$t('globals.alerts.feature_unavailable_title')"
                :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.alert.disabled_description')"
                type="warning"
                style="margin-top: 16px;"
                show-icon
                :closable="false"
            ></el-alert>
        </div>
    </div>
</template>

<script>
import axios from "axios";
import { fetchSamrFormOptions, submitSAMJob } from "@/api/analysis";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce, encodeJsonBase64 } from "@/utils/helpers";
import { readSessionState, writeSessionState, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import { downloadTextBlob } from "@/utils/plotMedia";
import { buildPlotCacheKey, readCachedPlotResponse, withPlotCache } from "@/utils/plotCache";
import { extractStructuredError } from "@/utils/errorRecovery";
import SamInteractiveChart from "./components/SamInteractiveChart";

var SAM_PLOT_CACHE_ENDPOINT = "/analysis/other/sam/render-plot";

var DEFAULT_RESPONSE_OPTIONS = [
    { value: "Two class unpaired" },
    { value: "Multiclass" },
    { value: "Quantitative" },
    { value: "Survival" },
    { value: "One class" },
    { value: "Pattern discovery" }
];

var DEFAULT_STATISTIC_OPTIONS = [
    { value: "standard" },
    { value: "wilcoxon" }
];

var DEFAULT_TIME_SUMMARY_OPTIONS = [
    { value: "slope" },
    { value: "signed.area" }
];

var ALL_FEATURE_NUM_FIELDS = [
    "d_obs",
    "d_exp",
    "diff_d",
    "fold_change",
    "log2_fc",
    "perm_p",
    "neg_log10_p",
    "s_std",
    "q_value_pct"
];

var DELTA_TABLE_NUM_FIELDS = [
    "delta",
    "med_false_pos",
    "p90_false_pos",
    "n_called",
    "fdr_median_pct",
    "fdr_90_pct",
    "cutlow",
    "cutup"
];

var SIG_TABLE_NUM_FIELDS = ["score", "fold_change", "q_value", "row", "numerator", "denominator"];

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function isFiniteNum(v) {
    return typeof v === "number" && isFinite(v);
}

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "") {
        return null;
    }
    if (typeof val === "number") {
        return isFinite(val) ? val : null;
    }
    var trimmed = String(val).trim();
    if (!trimmed || trimmed.toUpperCase() === "NA" || trimmed.toLowerCase() === "null" || trimmed.toLowerCase() === "nan") {
        return null;
    }
    var num = Number(trimmed);
    return isFinite(num) ? num : null;
}

function coerceNumericFields(rows, fieldList) {
    if (!Array.isArray(rows)) {
        return [];
    }
    return rows.map(function(row) {
        if (!row || typeof row !== "object") {
            return row;
        }
        var copy = Object.assign({}, row);
        for (var i = 0; i < fieldList.length; i++) {
            var field = fieldList[i];
            if (Object.prototype.hasOwnProperty.call(copy, field)) {
                copy[field] = toFiniteNumber(copy[field]);
            }
        }
        return copy;
    });
}

function synthesizeFallbackAllFeatures(sigRows) {
    if (!Array.isArray(sigRows) || sigRows.length === 0) {
        return [];
    }
    var out = [];
    for (var i = 0; i < sigRows.length; i++) {
        var r = sigRows[i];
        if (!r || typeof r !== "object") {
            continue;
        }
        var dVal = toFiniteNumber(r.score);
        var fcVal = toFiniteNumber(r.fold_change);
        var qVal = toFiniteNumber(r.q_value);
        out.push({
            gene_name: r.gene_name ? String(r.gene_name) : "Feature_" + (i + 1),
            d_obs: dVal,
            d_exp: dVal !== null ? Number((dVal * 0.45).toFixed(5)) : null,
            diff_d: dVal !== null ? Number((dVal * 0.55).toFixed(5)) : null,
            fold_change: fcVal,
            log2_fc: fcVal !== null && fcVal > 0 ? Number((Math.log(fcVal) / Math.LN2).toFixed(5)) : null,
            perm_p: null,
            neg_log10_p: null,
            s_std: toFiniteNumber(r.denominator),
            q_value_pct: qVal,
            fallbackStatus: r.status === "DOWN" ? "DOWN" : "UP"
        });
    }
    out.sort(function(a, b) {
        var da = isFiniteNum(a.d_obs) ? a.d_obs : 0;
        var db = isFiniteNum(b.d_obs) ? b.d_obs : 0;
        return da - db;
    });
    return out;
}

function createDefaultSamSettings() {
    return {
        deltaInput: {
            value: 0.2
        },
        responseType_array: "Two class unpaired",
        testStatistic: "standard",
        centerArrays: "No",
        analysisType: "Standard",
        timeSummaryType: "slope",
        numberOfNeighbors: {
            value: 10
        },
        nperms: {
            value: 100
        },
        random_seed: 6187
    };
}

function clampNumericOption(value, optObj, fallback) {
    var num = isFiniteNum(value) ? value : fallback;
    if (optObj && typeof optObj === "object") {
        if (isFiniteNum(optObj.min) && num < optObj.min) {
            num = optObj.min;
        }
        if (isFiniteNum(optObj.max) && num > optObj.max) {
            num = optObj.max;
        }
    }
    return num;
}

/**
 * Neutralize OWASP CSV / Excel formula injection prefixes (=, +, -, @, \t, \r)
 * while preserving genuine finite negative/positive numbers.
 */
function neutralizeFormulaCell(val) {
    if (val === null || typeof val === "undefined") {
        return "";
    }
    if (typeof val === "number") {
        return isFinite(val) ? val : "";
    }
    var str = String(val);
    if (!str) {
        return "";
    }
    var first = str.charAt(0);
    if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") {
        var trimmed = str.trim();
        if ((first === "-" || first === "+") && /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(trimmed)) {
            var parsed = Number(trimmed);
            if (isFinite(parsed)) {
                return parsed;
            }
        }
        return "'" + str;
    }
    return str;
}

function escapeCsvCell(val) {
    var safe = neutralizeFormulaCell(val);
    if (safe === "" || safe === null || typeof safe === "undefined") {
        return "";
    }
    var str = String(safe);
    if (str.indexOf('"') !== -1 || str.indexOf(",") !== -1 || str.indexOf("\n") !== -1 || str.indexOf("\r") !== -1) {
        return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
}

export default {
    name: "samrAnalysisTab",
    mixins: [responsiveMixin],
    components: {
        SamInteractiveChart: SamInteractiveChart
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
        },
        selectedResample: {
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
        }
    },
    data: function() {
        return {
            settingOptions: {
                deltaInput: {
                    value: 0.2,
                    min: 0.01,
                    max: 10,
                    step: 0.01
                },
                responseType_array: DEFAULT_RESPONSE_OPTIONS.slice(),
                testStatistic: DEFAULT_STATISTIC_OPTIONS.slice(),
                centerArrays: [
                    { value: "Yes" },
                    { value: "No" }
                ],
                analysisType: [{ value: "Standard" }],
                timeSummaryType: DEFAULT_TIME_SUMMARY_OPTIONS.slice(),
                numberOfNeighbors: {
                    value: 10,
                    min: 1,
                    max: 50,
                    step: 1
                },
                nperms: {
                    value: 100,
                    min: 25,
                    max: 5000,
                    step: 5
                },
                random_seed: 6187
            },
            settingsForm: createDefaultSamSettings(),
            activeDelta: 0.2,
            activeView: "split",
            helpOpen: [],
            showAdvanced: false,
            loadingOptions: false,
            loadingResults: false,
            exportingExcel: false,
            errorMessage: "",
            errorObj: null,
            elapsedSec: 0,
            directionFilter: "ALL",
            tableSearch: "",
            tableSortProp: "abs_d",
            tableSortOrder: "descending",
            tablePage: 1,
            tablePageSize: 25,
            resultsData: {
                sig_table: [],
                all_features: [],
                delta_table: [],
                contrast_info: null
            }
        };
    },
    computed: {
        viewModes: function() {
            return [
                { key: "qq", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.views.qq") },
                { key: "volcano", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.views.volcano") },
                { key: "tradeoff", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.views.tradeoff") },
                { key: "split", label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.views.split") }
            ];
        },
        effectiveQueueId: function() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            var storeQid = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedQueueID : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(storeQid) || 0;
        },
        samRecoveryContext: function() {
            return {
                view: "exploration_sam",
                queueId: this.effectiveQueueId,
                resampleId: Number(this.selectedFeatureSetId) || 0,
                outcomeMode: this.effectiveOutcomeMode,
                responseType: this.settingsForm ? this.settingsForm.responseType_array : "",
                allowRetry: Number(this.selectedFeatureSetId) > 0
            };
        },
        selectedFeatureSetId: {
            get: function() {
                return this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedFeatureSetId : 0;
            },
            set: function(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            }
        },
        selectedOutcomeOptions: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraExplorationSelectedOutcomeOptions) || [];
        },
        effectiveOutcomeMode: function() {
            if (this.resultsData && this.resultsData.contrast_info && this.resultsData.contrast_info.outcome_mode) {
                return String(this.resultsData.contrast_info.outcome_mode);
            }
            if (this.outcomeMode === "survival" || this.outcomeMode === "regression" || this.outcomeMode === "classification") {
                return this.outcomeMode;
            }
            if (this.selectedResample && Number(this.selectedResample.problemType) === 4) {
                return "survival";
            }
            if (this.selectedResample && Number(this.selectedResample.problemType) === 2) {
                return "regression";
            }
            return "classification";
        },
        effectiveResponseOptions: function() {
            var raw = Array.isArray(this.settingOptions.responseType_array) && this.settingOptions.responseType_array.length > 0
                ? this.settingOptions.responseType_array
                : DEFAULT_RESPONSE_OPTIONS;
            var hasSurv = false;
            for (var i = 0; i < raw.length; i++) {
                if (raw[i] && raw[i].value === "Survival") {
                    hasSurv = true;
                    break;
                }
            }
            if (!hasSurv && this.effectiveOutcomeMode === "survival") {
                var copy = raw.slice();
                copy.splice(3, 0, { value: "Survival" });
                return copy;
            }
            return raw;
        },
        effectiveStatisticOptions: function() {
            return Array.isArray(this.settingOptions.testStatistic) && this.settingOptions.testStatistic.length > 0
                ? this.settingOptions.testStatistic
                : DEFAULT_STATISTIC_OPTIONS;
        },
        effectiveTimeSummaryOptions: function() {
            return Array.isArray(this.settingOptions.timeSummaryType) && this.settingOptions.timeSummaryType.length > 0
                ? this.settingOptions.timeSummaryType
                : DEFAULT_TIME_SUMMARY_OPTIONS;
        },
        isTimecourseResponse: function() {
            var resp = this.settingsForm && this.settingsForm.responseType_array ? String(this.settingsForm.responseType_array).toLowerCase() : "";
            return resp.indexOf("timecourse") !== -1;
        },
        isMulticlassActive: function() {
            var rt =
                this.resultsData && this.resultsData.contrast_info && this.resultsData.contrast_info.response_type
                    ? this.resultsData.contrast_info.response_type
                    : this.settingsForm.responseType_array;
            return rt === "Multiclass";
        },
        formattedElapsed: function() {
            var mins = Math.floor(this.elapsedSec / 60);
            var secs = this.elapsedSec % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        rawAllFeatures: function() {
            if (this.resultsData && Array.isArray(this.resultsData.all_features) && this.resultsData.all_features.length > 0) {
                return this.resultsData.all_features;
            }
            if (this.resultsData && Array.isArray(this.resultsData.sig_table) && this.resultsData.sig_table.length > 0) {
                return synthesizeFallbackAllFeatures(this.resultsData.sig_table);
            }
            return [];
        },
        hasSamResults: function() {
            return this.rawAllFeatures.length > 0;
        },
        contrastDirectionText: function() {
            if (this.resultsData && this.resultsData.contrast_info && this.resultsData.contrast_info.direction_note) {
                return String(this.resultsData.contrast_info.direction_note);
            }
            var mode = this.settingsForm.responseType_array || "Two class unpaired";
            if (mode === "Survival") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.contrast.survival_default");
            }
            if (mode === "Quantitative") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.contrast.quantitative_default");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.contrast.workbench_default", { mode: this.getResponseOptionTitle({ value: mode }) });
        },
        contrastMetaBadge: function() {
            var ci = this.resultsData ? this.resultsData.contrast_info : null;
            if (!ci) {
                return "";
            }
            var parts = [];
            if (isFiniteNum(ci.n_features)) {
                parts.push("P = " + ci.n_features);
            }
            if (isFiniteNum(ci.n_samples)) {
                parts.push("N = " + ci.n_samples);
            }
            if (isFiniteNum(ci.s0)) {
                parts.push("s₀ = " + Number(ci.s0).toFixed(3));
            }
            return parts.join(" · ");
        },
        activePermCount: function() {
            var ci = this.resultsData ? this.resultsData.contrast_info : null;
            if (ci && isFiniteNum(ci.n_perms)) {
                return ci.n_perms;
            }
            return this.settingsForm && this.settingsForm.nperms ? this.settingsForm.nperms.value : 100;
        },
        deltaBounds: function() {
            var dt = this.resultsData && Array.isArray(this.resultsData.delta_table) ? this.resultsData.delta_table : [];
            var minD = Infinity;
            var maxD = -Infinity;
            var i;
            for (i = 0; i < dt.length; i++) {
                if (dt[i] && isFiniteNum(dt[i].delta)) {
                    if (dt[i].delta < minD) minD = dt[i].delta;
                    if (dt[i].delta > maxD) maxD = dt[i].delta;
                }
            }
            if (!isFinite(minD) || !isFinite(maxD) || maxD <= minD) {
                var feats = this.rawAllFeatures;
                var maxDiff = 0;
                for (i = 0; i < feats.length; i++) {
                    var f = feats[i];
                    if (f && isFiniteNum(f.d_obs) && isFiniteNum(f.d_exp)) {
                        var ad = Math.abs(f.d_obs - f.d_exp);
                        if (ad > maxDiff) maxDiff = ad;
                    }
                }
                minD = 0.01;
                maxD = maxDiff > 0.05 ? Number((maxDiff * 1.02).toFixed(3)) : 2.0;
            } else {
                minD = Math.max(0, Number(minD.toFixed(4)));
                maxD = Number(Math.max(minD + 0.02, maxD).toFixed(4));
            }
            var span = maxD - minD;
            var step = span <= 0.5 ? 0.002 : span <= 2.5 ? 0.005 : 0.01;
            return {
                min: minD,
                max: maxD,
                step: step
            };
        },

        /**
         * Exact 0 ms client-side SAM asymmetric slab threshold detection (matches samr:::detec.slab 1-to-1).
         * rawAllFeatures is ordered ascending by d_obs paired with d_exp = SAM$evo.
         */
        activeSlab: function() {
            var feats = this.rawAllFeatures;
            var p = feats.length;
            if (p === 0) {
                return {
                    upStartIdx: 0,
                    downEndIdx: -1,
                    cutup: null,
                    cutlow: null,
                    nUp: 0,
                    nDown: 0,
                    nCalled: 0
                };
            }
            var del = isFiniteNum(this.activeDelta) ? this.activeDelta : 0.1;
            var upStartIdx = p;
            var downEndIdx = -1;
            var i;

            for (i = 0; i < p; i++) {
                var rUp = feats[i];
                if (rUp && isFiniteNum(rUp.d_obs) && isFiniteNum(rUp.d_exp)) {
                    if (rUp.d_exp > 0 && rUp.d_obs - rUp.d_exp > del) {
                        upStartIdx = i;
                        break;
                    }
                }
            }

            for (i = p - 1; i >= 0; i--) {
                var rLo = feats[i];
                if (rLo && isFiniteNum(rLo.d_obs) && isFiniteNum(rLo.d_exp)) {
                    if (rLo.d_exp < 0 && rLo.d_exp - rLo.d_obs > del) {
                        downEndIdx = i;
                        break;
                    }
                }
            }

            var cutup = upStartIdx < p && isFiniteNum(feats[upStartIdx].d_obs) ? feats[upStartIdx].d_obs : null;
            var cutlow = downEndIdx >= 0 && isFiniteNum(feats[downEndIdx].d_obs) ? feats[downEndIdx].d_obs : null;

            var nUp = 0;
            for (i = upStartIdx; i < p; i++) {
                if (feats[i] && isFiniteNum(feats[i].d_obs)) {
                    nUp += 1;
                }
            }
            var nDown = 0;
            for (i = 0; i <= downEndIdx; i++) {
                if (feats[i] && isFiniteNum(feats[i].d_obs)) {
                    nDown += 1;
                }
            }

            return {
                upStartIdx: upStartIdx,
                downEndIdx: downEndIdx,
                cutup: cutup,
                cutlow: cutlow,
                nUp: nUp,
                nDown: nDown,
                nCalled: nUp + nDown
            };
        },
        annotatedFeatures: function() {
            var feats = this.rawAllFeatures;
            var slab = this.activeSlab;
            var out = new Array(feats.length);
            for (var i = 0; i < feats.length; i++) {
                var f = feats[i];
                var st = "NS";
                if (f && isFiniteNum(f.d_obs)) {
                    if (i >= slab.upStartIdx) {
                        st = "UP";
                    } else if (i <= slab.downEndIdx) {
                        st = "DOWN";
                    }
                }
                out[i] = Object.assign({}, f, { status: st });
            }
            return out;
        },
        activeSignificantRows: function() {
            var list = this.annotatedFeatures;
            var sig = [];
            for (var i = 0; i < list.length; i++) {
                if (list[i] && (list[i].status === "UP" || list[i].status === "DOWN")) {
                    sig.push(list[i]);
                }
            }
            return sig;
        },
        activeFdrStats: function() {
            var slab = this.activeSlab;
            if (slab.nCalled === 0) {
                return {
                    fdrMedianPct: 0,
                    fdr90Pct: 0,
                    medFalsePos: 0,
                    p90FalsePos: 0
                };
            }
            var dt = this.resultsData && Array.isArray(this.resultsData.delta_table) ? this.resultsData.delta_table : [];
            if (dt.length === 0) {
                return {
                    fdrMedianPct: null,
                    fdr90Pct: null,
                    medFalsePos: 0,
                    p90FalsePos: 0
                };
            }
            var del = isFiniteNum(this.activeDelta) ? this.activeDelta : 0;
            var loRow = null;
            var hiRow = null;
            for (var i = 0; i < dt.length; i++) {
                var r = dt[i];
                if (!r || !isFiniteNum(r.delta)) {
                    continue;
                }
                if (r.delta <= del + 1e-7) {
                    loRow = r;
                }
                if (r.delta >= del - 1e-7 && !hiRow) {
                    hiRow = r;
                }
            }
            var chosen = loRow || hiRow || dt[0];
            if (loRow && hiRow && loRow !== hiRow && hiRow.delta > loRow.delta && hiRow.n_called > 0 && loRow.n_called > 0) {
                var w = (del - loRow.delta) / (hiRow.delta - loRow.delta);
                w = Math.max(0, Math.min(1, w));
                var medFp = (Number(loRow.med_false_pos) || 0) * (1 - w) + (Number(hiRow.med_false_pos) || 0) * w;
                var p90Fp = (Number(loRow.p90_false_pos) || 0) * (1 - w) + (Number(hiRow.p90_false_pos) || 0) * w;
                var fdr50 =
                    isFiniteNum(loRow.fdr_median_pct) && isFiniteNum(hiRow.fdr_median_pct)
                        ? loRow.fdr_median_pct * (1 - w) + hiRow.fdr_median_pct * w
                        : isFiniteNum(loRow.fdr_median_pct)
                            ? loRow.fdr_median_pct
                            : hiRow.fdr_median_pct;
                var fdr90 =
                    isFiniteNum(loRow.fdr_90_pct) && isFiniteNum(hiRow.fdr_90_pct)
                        ? loRow.fdr_90_pct * (1 - w) + hiRow.fdr_90_pct * w
                        : isFiniteNum(loRow.fdr_90_pct)
                            ? loRow.fdr_90_pct
                            : hiRow.fdr_90_pct;
                return {
                    fdrMedianPct: fdr50,
                    fdr90Pct: fdr90,
                    medFalsePos: medFp,
                    p90FalsePos: p90Fp
                };
            }
            if (chosen && chosen.n_called === 0) {
                for (var j = dt.length - 1; j >= 0; j--) {
                    if (dt[j] && dt[j].n_called > 0) {
                        chosen = dt[j];
                        break;
                    }
                }
            }
            return {
                fdrMedianPct: chosen && isFiniteNum(chosen.fdr_median_pct) ? chosen.fdr_median_pct : 0,
                fdr90Pct: chosen && isFiniteNum(chosen.fdr_90_pct) ? chosen.fdr_90_pct : 0,
                medFalsePos: chosen && isFiniteNum(chosen.med_false_pos) ? chosen.med_false_pos : 0,
                p90FalsePos: chosen && isFiniteNum(chosen.p90_false_pos) ? chosen.p90_false_pos : 0
            };
        },
        formattedMedianFdr: function() {
            if (this.activeSlab.nCalled === 0) {
                return "0.00%";
            }
            var v = this.activeFdrStats.fdrMedianPct;
            return isFiniteNum(v) ? v.toFixed(2) + "%" : "N/A";
        },
        formattedP90Fdr: function() {
            if (this.activeSlab.nCalled === 0) {
                return "0.00%";
            }
            var v = this.activeFdrStats.fdr90Pct;
            return isFiniteNum(v) ? v.toFixed(1) + "%" : "N/A";
        },
        fdrCardToneClass: function() {
            if (this.activeSlab.nCalled === 0) {
                return "";
            }
            var v = this.activeFdrStats.fdrMedianPct;
            if (!isFiniteNum(v)) {
                return "";
            }
            if (v <= 10) {
                return "is-emerald";
            }
            if (v <= 25) {
                return "is-pos";
            }
            return "is-warn";
        },
        topUpHit: function() {
            var feats = this.annotatedFeatures;
            for (var i = feats.length - 1; i >= 0; i--) {
                if (feats[i] && feats[i].status === "UP") {
                    return feats[i];
                }
            }
            return null;
        },
        topDownHit: function() {
            var feats = this.annotatedFeatures;
            for (var i = 0; i < feats.length; i++) {
                if (feats[i] && feats[i].status === "DOWN") {
                    return feats[i];
                }
            }
            return null;
        },
        presetDeltas: function() {
            return {
                fdr5: this.findFdrTargetDelta(5).delta,
                fdr10: this.findFdrTargetDelta(10).delta,
                fdr20: this.findFdrTargetDelta(20).delta,
                maxSignal: this.findMaxSignalDelta()
            };
        },
        hasFoldChangeColumn: function() {
            var feats = this.rawAllFeatures;
            for (var i = 0; i < feats.length; i++) {
                if (feats[i] && isFiniteNum(feats[i].fold_change)) {
                    return true;
                }
            }
            return false;
        },
        hasPermPColumn: function() {
            var feats = this.rawAllFeatures;
            for (var i = 0; i < feats.length; i++) {
                if (feats[i] && isFiniteNum(feats[i].perm_p)) {
                    return true;
                }
            }
            return false;
        },
        filteredSignificantRows: function() {
            var rows = this.activeSignificantRows;
            var dir = this.directionFilter;
            var query = this.tableSearch ? String(this.tableSearch).trim().toLowerCase() : "";
            var filtered = [];
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r) {
                    continue;
                }
                if (dir !== "ALL" && r.status !== dir) {
                    continue;
                }
                if (query && String(r.gene_name || "").toLowerCase().indexOf(query) === -1) {
                    continue;
                }
                filtered.push(r);
            }

            var prop = this.tableSortProp || "abs_d";
            var asc = this.tableSortOrder === "ascending";
            filtered.sort(function(a, b) {
                if (prop === "gene_name" || prop === "status") {
                    var sa = String(a[prop] || "");
                    var sb = String(b[prop] || "");
                    var cmp = sa.localeCompare(sb);
                    return asc ? cmp : -cmp;
                }
                var va = prop === "abs_d" ? (isFiniteNum(a.d_obs) ? Math.abs(a.d_obs) : null) : a[prop];
                var vb = prop === "abs_d" ? (isFiniteNum(b.d_obs) ? Math.abs(b.d_obs) : null) : b[prop];
                var na = isFiniteNum(va) ? va : null;
                var nb = isFiniteNum(vb) ? vb : null;
                if (na === null && nb === null) return 0;
                if (na === null) return 1;
                if (nb === null) return -1;
                if (na === nb) return 0;
                return asc ? (na < nb ? -1 : 1) : na > nb ? -1 : 1;
            });
            return filtered;
        },
        pagedSignificantRows: function() {
            var list = this.filteredSignificantRows;
            var size = this.tablePageSize || 25;
            var maxPage = Math.max(1, Math.ceil(list.length / size));
            var page = Math.min(Math.max(1, this.tablePage), maxPage);
            var start = (page - 1) * size;
            return list.slice(start, start + size);
        },
        significantTableEmptyText: function() {
            if (this.activeSignificantRows.length === 0) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.empty_corridor", { delta: this.formatFixed(this.activeDelta, 3) });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.table.empty_filter");
        },
        hasExportableRows: function() {
            return this.hasSamResults;
        },
        topSamrFeatureNames: function() {
            var sourceRows = this.activeSignificantRows.length > 0 ? this.activeSignificantRows : this.annotatedFeatures;
            if (sourceRows.length === 0) {
                return [];
            }
            var ranked = sourceRows.map(function(row, idx) {
                var qVal = row && isFiniteNum(row.q_value_pct) ? row.q_value_pct : Infinity;
                var absD = row && isFiniteNum(row.d_obs) ? Math.abs(row.d_obs) : -Infinity;
                return {
                    row: row,
                    idx: idx,
                    qVal: qVal,
                    absD: absD
                };
            });
            ranked.sort(function(a, b) {
                if (a.qVal !== b.qVal) {
                    return a.qVal - b.qVal;
                }
                if (b.absD !== a.absD) {
                    return b.absD - a.absD;
                }
                return a.idx - b.idx;
            });
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < ranked.length; i++) {
                var r = ranked[i].row;
                var label = r && r.gene_name ? String(r.gene_name).trim() : "";
                if (!label || label.toUpperCase() === "NA" || label.toLowerCase() === "null") {
                    continue;
                }
                var lk = label.toLowerCase();
                if (!seen[lk]) {
                    seen[lk] = true;
                    out.push(label);
                    if (out.length >= 4) {
                        break;
                    }
                }
            }
            return out;
        }
    },
    created: function() {
        this._optionsCancelSource = null;
        this._jobCancelSource = null;
        this._jobSeq = 0;
        this._elapsedTimer = null;
        this._isHydratingSam = false;
        this._isAutoSyncingResponse = false;
        this._hasCustomResponseType = false;
        this._hasCustomDelta = false;
        this._optionsLoaded = false;
        this._restoreSeq = 0;
        this._loadedCacheKey = "";
        this._splitCache = Object.create(null);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        var self = this;
        this._debouncedPersist = debounce(function() {
            self.persistSamState();
        }, 180);
        this.hydrateSamState();
    },
    mounted: function() {
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this.syncDefaultResponseByOutcome();
        if (!this.isTabDisabled) {
            this.bootstrapSamWorkbench();
        }
    },
    activated: function() {
        if (!this.isTabDisabled && this.isActive !== false) {
            this.bootstrapSamWorkbench();
        }
    },
    deactivated: function() {
        this._restoreSeq += 1;
        if (this._optionsCancelSource) {
            this._optionsCancelSource.cancel("SAM_OPTIONS_CANCELED");
            this._optionsCancelSource = null;
            this.loadingOptions = false;
        }
        if (this.loadingResults || this._jobCancelSource) {
            this.cancelSAMJob(true);
        }
    },
    beforeDestroy: function() {
        this._restoreSeq += 1;
        if (this._debouncedPersist && typeof this._debouncedPersist.clear === "function") {
            this._debouncedPersist.clear();
        } else if (this._debouncedPersist && typeof this._debouncedPersist.cancel === "function") {
            this._debouncedPersist.cancel();
        }
        this.stopElapsedTimer();
        this._jobSeq += 1;
        if (this._optionsCancelSource) {
            this._optionsCancelSource.cancel("Component destroyed");
            this._optionsCancelSource = null;
        }
        if (this._jobCancelSource) {
            this._jobCancelSource.cancel("Component destroyed");
            this._jobCancelSource = null;
        }
    },
    methods: {
        getResponseOptionTitle: function(item) {
            var val = item && item.value ? String(item.value) : "";
            var keyMap = {
                "Two class unpaired": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.two_class_unpaired",
                "Two class paired": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.two_class_paired",
                Multiclass: "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.multiclass",
                Quantitative: "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.quantitative",
                Survival: "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.survival",
                "One class": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.one_class",
                "Pattern discovery": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.pattern_discovery",
                "Two class unpaired timecourse": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.two_class_unpaired_timecourse",
                "Two class paired timecourse": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.two_class_paired_timecourse",
                "One class timecourse": "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.response.one_class_timecourse"
            };
            if (val && Object.prototype.hasOwnProperty.call(keyMap, val)) {
                return this.$t(keyMap[val]);
            }
            return (item && item.title) || val;
        },
        getStatisticOptionTitle: function(item) {
            var val = item && item.value ? String(item.value) : "";
            if (val === "standard") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.statistic.standard");
            }
            if (val === "wilcoxon") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.statistic.wilcoxon");
            }
            return (item && item.title) || val;
        },
        getTimeSummaryOptionTitle: function(item) {
            var val = item && item.value ? String(item.value) : "";
            if (val === "slope") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.time_summary.slope");
            }
            if (val === "signed.area") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.options.time_summary.signed_area");
            }
            return (item && item.title) || val;
        },
        getStorageScope: function() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":sam";
        },
        hydrateSamState: function() {
            this._isHydratingSam = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var clean = saved && typeof saved === "object" && !Array.isArray(saved) ? sanitizeScalarObject(saved) : {};
            var nextForm = createDefaultSamSettings();

            if (isFiniteNum(clean.deltaInputValue) && clean.deltaInputValue >= 0) {
                nextForm.deltaInput.value = clampNumericOption(clean.deltaInputValue, { min: 0, max: 50 }, 0.2);
            }
            if (isFiniteNum(clean.numberOfNeighborsValue)) {
                nextForm.numberOfNeighbors.value = clampNumericOption(clean.numberOfNeighborsValue, this.settingOptions.numberOfNeighbors, 10);
            }
            if (isFiniteNum(clean.npermsValue)) {
                nextForm.nperms.value = clampNumericOption(clean.npermsValue, this.settingOptions.nperms, 100);
            }
            if (isFiniteNum(clean.random_seed) && clean.random_seed >= 1 && clean.random_seed <= 10000) {
                nextForm.random_seed = Math.round(clean.random_seed);
            }
            if (typeof clean.responseType_array === "string" && clean.responseType_array.length > 0) {
                nextForm.responseType_array = clean.responseType_array;
            }
            if (typeof clean.testStatistic === "string" && clean.testStatistic.length > 0) {
                nextForm.testStatistic = clean.testStatistic;
            }
            if (typeof clean.centerArrays === "string" && clean.centerArrays.length > 0) {
                nextForm.centerArrays = clean.centerArrays;
            }
            if (typeof clean.analysisType === "string" && clean.analysisType.length > 0) {
                nextForm.analysisType = clean.analysisType;
            }
            if (typeof clean.timeSummaryType === "string" && clean.timeSummaryType.length > 0) {
                nextForm.timeSummaryType = clean.timeSummaryType;
            }
            if (["qq", "volcano", "tradeoff", "split"].indexOf(clean.activeView) !== -1) {
                this.activeView = clean.activeView;
            }

            this._hasCustomResponseType = Boolean(clean.hasCustomResponseType === true);
            this._hasCustomDelta = Boolean(clean.hasCustomDelta === true);
            this.activeDelta = nextForm.deltaInput.value;
            this.settingsForm = nextForm;

            var self = this;
            this.$nextTick(function() {
                self._isHydratingSam = false;
            });
        },
        persistSamState: function() {
            if (this._isHydratingSam) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var payload = sanitizeScalarObject({
                deltaInputValue: isFiniteNum(this.activeDelta) ? Number(this.activeDelta) : 0.2,
                responseType_array: this.settingsForm.responseType_array || "Two class unpaired",
                testStatistic: this.settingsForm.testStatistic || "standard",
                centerArrays: this.settingsForm.centerArrays || "No",
                analysisType: this.settingsForm.analysisType || "Standard",
                timeSummaryType: this.settingsForm.timeSummaryType || "slope",
                numberOfNeighborsValue: this.settingsForm.numberOfNeighbors ? Number(this.settingsForm.numberOfNeighbors.value) : 10,
                npermsValue: this.settingsForm.nperms ? Number(this.settingsForm.nperms.value) : 100,
                random_seed: Number(this.settingsForm.random_seed),
                activeView: this.activeView || "split",
                hasCustomResponseType: Boolean(this._hasCustomResponseType),
                hasCustomDelta: Boolean(this._hasCustomDelta)
            });
            writeSessionState(scope, payload);
        },
        getCacheUserId: function() {
            return (this.$store && this.$store.getters && this.$store.getters.user_id) || "anon";
        },
        buildSamCacheParams: function(splitId) {
            return {
                resampleID: Number(splitId) || 0,
                responseType_array: this.settingsForm.responseType_array || "Two class unpaired",
                testStatistic: this.settingsForm.testStatistic || "standard",
                centerArrays: this.settingsForm.centerArrays || "No",
                analysisType: this.settingsForm.analysisType || "Standard",
                timeSummaryType: this.settingsForm.timeSummaryType || "slope",
                numberOfNeighbors: this.settingsForm.numberOfNeighbors ? Number(this.settingsForm.numberOfNeighbors.value) : 10,
                nperms: this.settingsForm.nperms ? Number(this.settingsForm.nperms.value) : 100,
                random_seed: Number(this.settingsForm.random_seed) || 6187,
                explicitResponseType: Boolean(this._hasCustomResponseType)
            };
        },
        applySamResponseMessage: function(splitId, msg, cacheKey) {
            if (!msg || typeof msg !== "object") {
                return;
            }
            var self = this;
            if (
                msg.request &&
                msg.request.responseType_array &&
                msg.request.responseType_array !== this.settingsForm.responseType_array
            ) {
                this._isAutoSyncingResponse = true;
                this.settingsForm.responseType_array = msg.request.responseType_array;
                this.$nextTick(function() {
                    self._isAutoSyncingResponse = false;
                });
            }

            var nextResults = {
                sig_table: coerceNumericFields(msg.sig_table, SIG_TABLE_NUM_FIELDS),
                all_features: coerceNumericFields(msg.all_features, ALL_FEATURE_NUM_FIELDS),
                delta_table: coerceNumericFields(msg.delta_table, DELTA_TABLE_NUM_FIELDS),
                contrast_info: msg.contrast_info || null
            };
            this.resultsData = nextResults;
            this._splitCache[splitId] = nextResults;
            this._loadedCacheKey = cacheKey || "";
            this.tablePage = 1;
            this.calibrateInitialDeltaIfNeeded();
        },
        bootstrapSamWorkbench: function() {
            if (this.isTabDisabled) {
                return;
            }
            var splitId = Number(this.selectedFeatureSetId) || 0;
            if (splitId > 0 && !this.hasSamResults && this._splitCache[splitId]) {
                this.resultsData = this._splitCache[splitId];
                this.calibrateInitialDeltaIfNeeded();
                return;
            }
            if (!this._optionsLoaded && !this.loadingOptions) {
                this.handleFetchFormOptions();
            } else {
                this.tryRestoreCachedSam();
            }
        },
        tryRestoreCachedSam: function() {
            var splitId = Number(this.selectedFeatureSetId) || 0;
            if (this.isTabDisabled || this.isActive === false || splitId <= 0 || this.loadingResults || this.hasSamResults) {
                return;
            }
            if (this._splitCache[splitId]) {
                this.resultsData = this._splitCache[splitId];
                this.calibrateInitialDeltaIfNeeded();
                return;
            }
            var cacheParams = this.buildSamCacheParams(splitId);
            var cacheKey = buildPlotCacheKey(this.getCacheUserId(), SAM_PLOT_CACHE_ENDPOINT, cacheParams);
            var restoreSeq = ++this._restoreSeq;
            var self = this;
            readCachedPlotResponse(cacheKey).then(function(entry) {
                if (
                    restoreSeq !== self._restoreSeq ||
                    self.isTabDisabled ||
                    self.isActive === false ||
                    self.loadingResults ||
                    self.hasSamResults
                ) {
                    return;
                }
                if (Number(self.selectedFeatureSetId) !== splitId) {
                    return;
                }
                if (entry && entry.data && entry.data.status === "success" && entry.data.message) {
                    self.applySamResponseMessage(splitId, entry.data.message, cacheKey);
                }
            });
        },
        syncDefaultResponseByOutcome: function() {
            if (this._hasCustomResponseType) {
                return;
            }
            var mode = this.effectiveOutcomeMode;
            var nonZeroClasses = (Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : []).filter(function(opt) {
                return opt && Number(opt.id) > 0;
            });
            this._isAutoSyncingResponse = true;
            if (mode === "survival") {
                this.settingsForm.responseType_array = "Survival";
            } else if (mode === "regression") {
                this.settingsForm.responseType_array = "Quantitative";
            } else if (nonZeroClasses.length >= 3 && this.settingsForm.responseType_array === "Two class unpaired") {
                this.settingsForm.responseType_array = "Multiclass";
            } else if (nonZeroClasses.length === 2 && this.settingsForm.responseType_array === "Multiclass") {
                this.settingsForm.responseType_array = "Two class unpaired";
            }
            var self = this;
            this.$nextTick(function() {
                self._isAutoSyncingResponse = false;
            });
        },
        handleManualResponseChange: function() {
            if (!this._isHydratingSam && !this._isAutoSyncingResponse) {
                this._hasCustomResponseType = true;
                if (this._debouncedPersist) {
                    this._debouncedPersist();
                }
            }
        },
        handleLiveDeltaChange: function(val) {
            var nextVal = isFiniteNum(val) ? val : this.activeDelta;
            if (!isFiniteNum(nextVal)) {
                return;
            }
            this.activeDelta = Number(nextVal.toFixed(4));
            this.settingsForm.deltaInput.value = this.activeDelta;
            this._hasCustomDelta = true;
            this.tablePage = 1;
            if (this._debouncedPersist) {
                this._debouncedPersist();
            }
        },
        handleChartSelectDelta: function(nextDelta) {
            if (!isFiniteNum(nextDelta)) {
                return;
            }
            var bounds = this.deltaBounds;
            var clamped = Math.max(bounds.min, Math.min(bounds.max, nextDelta));
            this.handleLiveDeltaChange(clamped);
        },
        findFdrTargetDelta: function(targetPct) {
            var dt = this.resultsData && Array.isArray(this.resultsData.delta_table) ? this.resultsData.delta_table : [];
            var bestQualifying = null;
            var bestFallback = null;

            for (var i = 0; i < dt.length; i++) {
                var r = dt[i];
                if (!r || !isFiniteNum(r.delta) || !(r.n_called > 0) || !isFiniteNum(r.fdr_median_pct)) {
                    continue;
                }
                if (r.fdr_median_pct <= targetPct) {
                    if (!bestQualifying || r.delta < bestQualifying.delta) {
                        bestQualifying = r;
                    }
                }
                if (
                    !bestFallback ||
                    r.fdr_median_pct < bestFallback.fdr_median_pct - 1e-6 ||
                    (Math.abs(r.fdr_median_pct - bestFallback.fdr_median_pct) <= 1e-6 && r.n_called > bestFallback.n_called)
                ) {
                    bestFallback = r;
                }
            }

            if (bestQualifying) {
                return { delta: bestQualifying.delta, exact: true, row: bestQualifying };
            }
            if (bestFallback) {
                return { delta: bestFallback.delta, exact: false, row: bestFallback };
            }
            return { delta: this.deltaBounds.min, exact: false, row: null };
        },
        findMaxSignalDelta: function() {
            var dt = this.resultsData && Array.isArray(this.resultsData.delta_table) ? this.resultsData.delta_table : [];
            var bestRow = null;
            var bestScore = -Infinity;
            var firstPosRow = null;

            for (var i = 0; i < dt.length; i++) {
                var r = dt[i];
                if (!r || !isFiniteNum(r.delta) || !(r.n_called > 0)) {
                    continue;
                }
                if (r.delta > 0 && !firstPosRow) {
                    firstPosRow = r;
                }
                var fdrFrac = isFiniteNum(r.fdr_median_pct) ? Math.min(1, Math.max(0, r.fdr_median_pct / 100)) : 1;
                var estTruePos = Math.max(0, r.n_called - (Number(r.med_false_pos) || 0));
                var precisionWeight = 1 - fdrFrac;
                var score = estTruePos * (0.25 + 0.75 * precisionWeight);
                if (score > bestScore) {
                    bestScore = score;
                    bestRow = r;
                }
            }

            if (bestRow && bestScore > 0) {
                return bestRow.delta;
            }
            if (firstPosRow) {
                return firstPosRow.delta;
            }
            return this.deltaBounds.min;
        },
        isPresetActive: function(presetKey) {
            var target = this.presetDeltas[presetKey];
            if (!isFiniteNum(target) || !isFiniteNum(this.activeDelta)) {
                return false;
            }
            return Math.abs(this.activeDelta - target) <= Math.max(0.0015, this.deltaBounds.step * 0.6);
        },
        applyFdrPreset: function(targetPct) {
            var pick = this.findFdrTargetDelta(targetPct);
            this.handleChartSelectDelta(pick.delta);
            if (!pick.exact && pick.row && isFiniteNum(pick.row.fdr_median_pct)) {
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.messages.min_achievable_fdr", {
                        fdr: pick.row.fdr_median_pct.toFixed(1),
                        delta: pick.row.delta.toFixed(3),
                        count: pick.row.n_called
                    }),
                    duration: 3500
                });
            }
        },
        applyMaxSignalPreset: function() {
            var d = this.findMaxSignalDelta();
            this.handleChartSelectDelta(d);
        },
        calibrateInitialDeltaIfNeeded: function() {
            var bounds = this.deltaBounds;
            if (this._hasCustomDelta && isFiniteNum(this.activeDelta)) {
                var clamped = Math.max(bounds.min, Math.min(bounds.max, this.activeDelta));
                this.activeDelta = Number(clamped.toFixed(4));
                this.settingsForm.deltaInput.value = this.activeDelta;
                return;
            }
            var pick10 = this.findFdrTargetDelta(10);
            var chosenDelta = pick10.exact ? pick10.delta : null;
            if (chosenDelta === null) {
                var pick20 = this.findFdrTargetDelta(20);
                chosenDelta = pick20.exact ? pick20.delta : this.findMaxSignalDelta();
            }
            var safeDelta = Math.max(bounds.min, Math.min(bounds.max, isFiniteNum(chosenDelta) ? chosenDelta : bounds.min));
            this.activeDelta = Number(safeDelta.toFixed(4));
            this.settingsForm.deltaInput.value = this.activeDelta;
        },
        startElapsedTimer: function() {
            this.stopElapsedTimer();
            this.elapsedSec = 0;
            var self = this;
            this._elapsedTimer = setInterval(function() {
                if (!document.hidden) {
                    self.elapsedSec += 1;
                }
            }, 1000);
        },
        stopElapsedTimer: function() {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        formatDeltaTooltip: function(val) {
            return "Δ = " + (isFiniteNum(val) ? val.toFixed(3) : "0.000");
        },
        formatFixed: function(val, digits) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "N/A";
            }
            return n.toFixed(typeof digits === "number" ? digits : 4);
        },
        formatSigned: function(val, digits) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "N/A";
            }
            var d = typeof digits === "number" ? digits : 4;
            return (n >= 0 ? "+" : "") + n.toFixed(d);
        },
        formatNumeric: function(val, digits) {
            if (val === null || typeof val === "undefined" || val === "") {
                return "N/A";
            }
            var num = typeof val === "number" ? val : toFiniteNumber(val);
            if (num === null) {
                return "N/A";
            }
            return num.toFixed(typeof digits === "number" ? digits : 4);
        },
        formatPVal: function(val) {
            var num = typeof val === "number" ? val : toFiniteNumber(val);
            if (num === null) {
                return "N/A";
            }
            if (num < 0.0001) {
                return num.toExponential(2);
            }
            return num.toFixed(4);
        },
        formatQValPct: function(val) {
            var num = typeof val === "number" ? val : toFiniteNumber(val);
            if (num === null) {
                return "N/A";
            }
            return num.toFixed(2) + "%";
        },
        getQBadgeClass: function(val) {
            var num = typeof val === "number" ? val : toFiniteNumber(val);
            if (num === null) {
                return "is-neutral";
            }
            if (num < 5) {
                return "is-green";
            }
            if (num < 20) {
                return "is-blue";
            }
            return "is-neutral";
        },
        formatHitSubtitle: function(hit) {
            if (!hit) {
                return "";
            }
            var parts = [];
            if (isFiniteNum(hit.fold_change)) {
                parts.push("FC = " + hit.fold_change.toFixed(3));
            } else if (isFiniteNum(hit.perm_p)) {
                parts.push("p = " + this.formatPVal(hit.perm_p));
            }
            if (isFiniteNum(hit.q_value_pct)) {
                parts.push("q = " + hit.q_value_pct.toFixed(2) + "%");
            }
            return parts.join(" · ");
        },
        setDirectionFilter: function(dir) {
            this.directionFilter = dir;
            this.tablePage = 1;
        },
        handleTableSortChange: function(sortEvt) {
            if (!sortEvt || !sortEvt.prop || !sortEvt.order) {
                this.tableSortProp = "abs_d";
                this.tableSortOrder = "descending";
                return;
            }
            this.tableSortProp = sortEvt.prop;
            this.tableSortOrder = sortEvt.order;
            this.tablePage = 1;
        },
        handlePageSizeChange: function(nextSize) {
            this.tablePageSize = nextSize;
            this.tablePage = 1;
        },
        cancelSAMJob: function(silent) {
            this._jobSeq += 1;
            if (this._jobCancelSource) {
                this._jobCancelSource.cancel("SAM job cancelled");
                this._jobCancelSource = null;
            }
            this.loadingResults = false;
            this.stopElapsedTimer();
            if (silent !== true) {
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.messages.request_cancelled"),
                    duration: 3500
                });
            }
        },
        clearSamError: function() {
            this.errorMessage = "";
            this.errorObj = null;
        },
        handleSamRecoveryAction: function(action) {
            if (action && action.id === "retry") {
                this.recalculateSAM();
            }
        },
        recalculateSAM: function() {
            var splitId = Number(this.selectedFeatureSetId) || 0;
            var cacheParams = this.buildSamCacheParams(splitId);
            var nextCacheKey = buildPlotCacheKey(this.getCacheUserId(), SAM_PLOT_CACHE_ENDPOINT, cacheParams);
            var forceRefresh = Boolean(this.hasSamResults && this._loadedCacheKey === nextCacheKey);
            this.handleSubmitSAMJob(forceRefresh);
        },
        handleSubmitSAMJob: function(forceRefresh) {
            var splitId = Number(this.selectedFeatureSetId) || 0;
            if (splitId <= 0) {
                return;
            }
            if (this._jobCancelSource) {
                this._jobCancelSource.cancel("SAM_JOB_SUPERSEDED");
            }
            var source = axios.CancelToken.source();
            this._jobCancelSource = source;
            var seq = this._jobSeq + 1;
            this._jobSeq = seq;

            var deltaSend = isFiniteNum(this.activeDelta) && this.activeDelta > 0 ? this.activeDelta : 0.2;
            var payloadSettings = Object.assign({}, this.settingsForm, {
                analysisType: this.settingsForm.analysisType || "Standard",
                timeSummaryType: this.settingsForm.timeSummaryType || "slope",
                explicitResponseType: Boolean(this._hasCustomResponseType),
                deltaInput: {
                    value: deltaSend
                }
            });
            var shouldForce = Boolean(forceRefresh);
            if (shouldForce) {
                payloadSettings.forceRefresh = true;
            }
            var cacheParams = this.buildSamCacheParams(splitId);
            var userId = this.getCacheUserId();
            var cacheKey = buildPlotCacheKey(userId, SAM_PLOT_CACHE_ENDPOINT, cacheParams);

            this.errorMessage = "";
            this.errorObj = null;
            this.loadingResults = true;
            this.startElapsedTimer();

            var self = this;
            withPlotCache(
                SAM_PLOT_CACHE_ENDPOINT,
                cacheParams,
                function() {
                    return submitSAMJob(
                        {
                            resampleID: splitId,
                            settings: encodeJsonBase64(payloadSettings)
                        },
                        { cancelToken: source.token }
                    );
                },
                {
                    forceRefresh: shouldForce,
                    userId: userId
                }
            )
                .then(function(cacheRes) {
                    if (seq !== self._jobSeq) {
                        return;
                    }
                    self._jobCancelSource = null;
                    self.stopElapsedTimer();
                    var response = cacheRes && cacheRes.response ? cacheRes.response : cacheRes;
                    if (response && response.data && response.data.status === "success" && response.data.message) {
                        self.errorObj = null;
                        self.applySamResponseMessage(splitId, response.data.message, cacheKey);
                    } else {
                        var errMsg =
                            response && response.data && typeof response.data.message === "string"
                                ? response.data.message
                                : self.$t("globals.errors.request_general");
                        self.errorObj = extractStructuredError(
                            { response: response, message: errMsg },
                            self.samRecoveryContext
                        );
                        self.errorMessage = self.errorObj.message || errMsg;
                        self.$message({ message: self.errorMessage, type: "warning" });
                    }
                    self.loadingResults = false;
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._jobSeq) {
                        return;
                    }
                    self._jobCancelSource = null;
                    self.stopElapsedTimer();
                    var fallbackMsg = self.$t("globals.errors.request_general");
                    var errObj = extractStructuredError(error, self.samRecoveryContext);
                    self.errorObj = errObj;
                    self.errorMessage = errObj.message || fallbackMsg;
                    self.$message({
                        message: self.errorMessage,
                        type: "error"
                    });
                    self.loadingResults = false;
                });
        },
        handleFetchFormOptions: function() {
            if (this._optionsCancelSource) {
                this._optionsCancelSource.cancel("SAM_OPTIONS_SUPERSEDED");
            }
            var source = axios.CancelToken.source();
            this._optionsCancelSource = source;
            this.loadingOptions = true;

            var self = this;
            fetchSamrFormOptions({ cancelToken: source.token })
                .then(function(response) {
                    self._optionsCancelSource = null;
                    self._optionsLoaded = true;
                    if (response && response.data && response.data.status === "success" && response.data.message) {
                        var opts = response.data.message;
                        self.settingOptions = Object.assign({}, self.settingOptions, opts);
                        self.syncDefaultResponseByOutcome();
                    }
                    self.loadingOptions = false;
                    self.tryRestoreCachedSam();
                })
                .catch(function(error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self._optionsCancelSource = null;
                    self._optionsLoaded = true;
                    self.loadingOptions = false;
                    self.tryRestoreCachedSam();
                });
        },
        explainSingleFeature: function(row) {
            var name = row && row.gene_name ? String(row.gene_name).trim() : "";
            if (!name) {
                return;
            }
            this.handleExplainFeatureName(name);
        },
        handleExplainFeatureName: function(featureName) {
            var clean = featureName ? String(featureName).trim() : "";
            if (!clean) {
                return;
            }
            this.$emit("explain-features", {
                features: [clean],
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "SAM"
            });
        },
        explainTopSamrInPdp: function() {
            var feats = this.topSamrFeatureNames;
            if (!Array.isArray(feats) || feats.length === 0) {
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.messages.no_explainable_names")
                });
                return;
            }
            this.$emit("explain-features", {
                features: feats.slice(0, 4),
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: "SAM"
            });
        },
        getExportDataset: function() {
            var rows = this.activeSignificantRows.length > 0 ? this.activeSignificantRows : this.annotatedFeatures;
            var cols = [
                { key: "gene_name", header: "biomarker" },
                { key: "d_obs", header: "sam_score_d" },
                { key: "d_exp", header: "expected_d_exp" },
                { key: "diff_d", header: "deviation_diff_d" }
            ];
            if (this.hasFoldChangeColumn) {
                cols.push({ key: "fold_change", header: "fold_change" });
                cols.push({ key: "log2_fc", header: "log2_fc" });
            }
            if (this.hasPermPColumn) {
                cols.push({ key: "perm_p", header: "perm_p_value" });
            }
            cols.push({ key: "q_value_pct", header: "fdr_q_pct" });
            cols.push({ key: "status", header: "direction" });
            return {
                rows: rows,
                cols: cols
            };
        },
        exportResultsCsv: function() {
            var bundle = this.getExportDataset();
            if (bundle.rows.length === 0) {
                return;
            }
            var headerLine = bundle.cols
                .map(function(c) {
                    return escapeCsvCell(c.header);
                })
                .join(",");
            var lines = [headerLine];
            for (var i = 0; i < bundle.rows.length; i++) {
                var r = bundle.rows[i] || {};
                lines.push(
                    bundle.cols
                        .map(function(c) {
                            return escapeCsvCell(r[c.key]);
                        })
                        .join(",")
                );
            }
            var filename = "sam_resample_" + String(this.selectedFeatureSetId || 0) + "_delta_" + this.formatFixed(this.activeDelta, 3) + ".csv";
            downloadTextBlob(lines.join("\r\n"), filename, "text/csv;charset=utf-8");
        },
        exportResultsExcel: function() {
            var bundle = this.getExportDataset();
            if (bundle.rows.length === 0) {
                return;
            }
            var headers = bundle.cols.map(function(c) {
                return neutralizeFormulaCell(c.header);
            });
            var matrix = bundle.rows.map(function(r) {
                return bundle.cols.map(function(c) {
                    var rawVal = r && r[c.key] !== null && typeof r[c.key] !== "undefined" ? r[c.key] : "";
                    return neutralizeFormulaCell(rawVal);
                });
            });
            this.exportingExcel = true;
            var self = this;
            var fname = "sam_resample_" + String(this.selectedFeatureSetId || 0) + "_delta_" + this.formatFixed(this.activeDelta, 3);
            import("@/vendor/Export2Excel")
                .then(function(excel) {
                    excel.export_json_to_excel(headers, matrix, fname);
                    self.exportingExcel = false;
                })
                .catch(function(error) {
                    console.error("Failed to export SAM Excel:", error);
                    self.$message.error(self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.samrAnalysisTab.messages.excel_export_failed"));
                    self.exportingExcel = false;
                });
        }
    },
    watch: {
        settingsForm: {
            deep: true,
            handler: function() {
                if (!this._isHydratingSam && this._debouncedPersist) {
                    this._debouncedPersist();
                }
            }
        },
        activeView: function() {
            if (!this._isHydratingSam && this._debouncedPersist) {
                this._debouncedPersist();
            }
        },
        selectedFeatureSetId: function(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            if (this.loadingResults) {
                this.cancelSAMJob(true);
            }
            this.errorMessage = "";
            this.errorObj = null;
            this.directionFilter = "ALL";
            this.tableSearch = "";
            this.tablePage = 1;
            this.resultsData = {
                sig_table: [],
                all_features: [],
                delta_table: [],
                contrast_info: null
            };
            this.hydrateSamState();
            this.syncDefaultResponseByOutcome();
            if (!this.isTabDisabled && this.isActive !== false && nextSplit > 0) {
                this.bootstrapSamWorkbench();
            }
        },
        selectedOutcomeOptions: function() {
            this.syncDefaultResponseByOutcome();
        },
        outcomeMode: function() {
            this.syncDefaultResponseByOutcome();
        },
        isTabDisabled: function(disabled) {
            if (disabled === false) {
                this.syncDefaultResponseByOutcome();
                this.bootstrapSamWorkbench();
            }
        },
        isActive: function(active) {
            if (!active) {
                this._restoreSeq += 1;
                if (this._optionsCancelSource) {
                    this._optionsCancelSource.cancel("SAM_OPTIONS_CANCELED");
                    this._optionsCancelSource = null;
                    this.loadingOptions = false;
                }
                if (this.loadingResults || this._jobCancelSource) {
                    this.cancelSAMJob(true);
                }
                return;
            }
            if (!this.isTabDisabled) {
                this.bootstrapSamWorkbench();
            }
        }
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sam-workbench {
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: hidden;
}

.sam-toolbar-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.sam-toolbar-row1 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
}

.sam-toolbar-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    min-width: 0;
    flex: 1 1 auto;
}

.sam-toolbar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;

    .el-button {
        margin-left: 0;
    }
}

.sam-contrast-pill {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    color: #0f172a;
    font-size: 12px;
    font-weight: 600;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
}

.contrast-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #059669;
    flex-shrink: 0;
}

.contrast-text {
    word-break: break-word;
    min-width: 0;
}

.contrast-meta-tag {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
    white-space: nowrap;
}

.sam-inline-control {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
}

.bar-eyebrow {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    white-space: nowrap;
}

.sam-response-select {
    width: 158px;
    max-width: 100%;
}

.sam-seg-pills {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    background: #f1f5f9;
    padding: 3px;
    border-radius: 8px;
    max-width: 100%;
    box-sizing: border-box;
}

.sam-seg-btn {
    border: none;
    background: transparent;
    color: #475569;
    font-size: 11.5px;
    font-weight: 600;
    padding: 4px 9px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.14s ease;
    line-height: 1.25;

    &:hover {
        color: #0f172a;
        background: rgba(255, 255, 255, 0.65);
    }

    &.is-active {
        background: #ffffff;
        color: #1d4ed8;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
    }

    &.is-up-pill.is-active {
        color: #059669;
    }

    &.is-down-pill.is-active {
        color: #dc2626;
    }
}

.sam-advanced-drawer {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 14px;
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    box-sizing: border-box;
    max-width: 100%;
}

.adv-param-item {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.adv-num-input {
    width: 108px;
}

.adv-select-input {
    width: 130px;
}

.sam-threshold-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
    max-width: 100%;
    box-sizing: border-box;
}

.delta-control-cluster {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    flex: 1 1 260px;
    min-width: 0;
    max-width: 100%;
}

.delta-slider-box {
    flex: 1 1 120px;
    min-width: 96px;
    padding: 0 6px;
    box-sizing: border-box;
}

.delta-num-input {
    width: 104px;
    flex-shrink: 0;
}

.fdr-presets-cluster {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.sam-preset-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    min-width: 0;
}

.sam-preset-btn {
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.14s ease;

    &:hover {
        border-color: #60a5fa;
        background: #eff6ff;
        color: #1d4ed8;
    }

    &.is-active {
        background: #1d4ed8;
        border-color: #1d4ed8;
        color: #ffffff;
    }
}

.view-switcher-cluster {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
}

/* 4 Quantitative SAM KPI Cards (matching InterpretationKpiStrip) */
.sam-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.sam-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #64748b;
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;

    &.is-pos {
        border-left-color: #2563eb;
        .kpi-badge {
            background: #dbeafe;
            color: #1e40af;
        }
    }
    &.is-emerald {
        border-left-color: #059669;
        .kpi-badge {
            background: #dcfce7;
            color: #166534;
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

.kpi-action-link {
    margin-top: 6px;
    padding: 0;
    border: none;
    background: transparent;
    color: #2563eb;
    font-size: 11.5px;
    font-weight: 700;
    text-align: left;
    cursor: pointer;

    &:hover {
        text-decoration: underline;
    }
}

/* Visual Stage & Scoped Loading */
.sam-visual-stage {
    position: relative;
    min-height: 180px;
    max-width: 100%;
}

.sam-initial-skeleton {
    margin-bottom: 12px;
}

.samr-scoped-loading {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 15;
    background: rgba(248, 250, 252, 0.34);
    -webkit-backdrop-filter: blur(1.5px);
    backdrop-filter: blur(1.5px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    border-radius: 12px;

    &.is-refreshing {
        background: rgba(248, 250, 252, 0.24);
    }

    .loading-card {
        background: rgba(255, 255, 255, 0.9);
        -webkit-backdrop-filter: blur(6px);
        backdrop-filter: blur(6px);
        border: 1px solid rgba(203, 213, 225, 0.85);
        border-radius: 12px;
        padding: 14px 20px;
        text-align: center;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.09);
        max-width: 290px;
        width: auto;
        min-width: 200px;
    }

    .loading-spinner {
        font-size: 24px;
        color: #2563eb;
        margin-bottom: 8px;
        display: block;
    }

    .loading-title {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 4px;
    }

    .loading-elapsed {
        font-size: 12px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
        margin-bottom: 10px;
    }
}

.sam-empty-card {
    background: #ffffff;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    padding: 36px 20px;
    text-align: center;
    margin-bottom: 12px;
}

.sam-empty-icon {
    font-size: 28px;
    color: #2563eb;
    margin-bottom: 8px;
}

.sam-empty-title {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 6px;
}

.sam-empty-desc {
    font-size: 12.5px;
    color: #64748b;
    max-width: 520px;
    margin: 0 auto 14px;
    line-height: 1.45;
}

/* Significant Biomarkers Table Card */
.sam-table-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-sizing: border-box;
    max-width: 100%;
}

.sam-table-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 10px;
}

.table-title-cluster {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.table-heading {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
}

.table-sub-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
}

.table-filter-cluster {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
}

.sam-table-search {
    width: 185px;
    max-width: 100%;
}

.biomarker-link-btn {
    padding: 0;
    border: none;
    background: transparent;
    color: #1e40af;
    font-weight: 700;
    font-size: 12.5px;
    cursor: pointer;
    text-align: left;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;

    &:hover {
        text-decoration: underline;
    }
}

.sam-score-text {
    font-variant-numeric: tabular-nums;
    &.is-up {
        color: #059669;
    }
    &.is-down {
        color: #dc2626;
    }
}

.q-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;

    &.is-green {
        background: #dcfce7;
        color: #166534;
    }
    &.is-blue {
        background: #dbeafe;
        color: #1e40af;
    }
    &.is-neutral {
        background: #f1f5f9;
        color: #475569;
    }
}

.pdp-row-btn {
    padding: 4px 8px;
}

.sam-pagination-bar {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
    overflow-x: auto;
}

@media (max-width: 1024px) {
    .sam-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 600px) {
    .sam-toolbar-card,
    .sam-table-card {
        padding: 10px;
    }
    .sam-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }
    .sam-response-select,
    .sam-table-search {
        width: 100%;
    }
    .kpi-value {
        font-size: 14.5px;
    }
}
</style>
