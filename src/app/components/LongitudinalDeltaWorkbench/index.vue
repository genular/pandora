<template>
    <div class="ldw-root" :class="{ 'is-embedded': embeddedInModal }">
        <div class="ldw-card ldw-setup-card">
            <div class="ldw-header-row">
                <div class="ldw-title-block">
                    <h3 class="ldw-title">{{ $t("components.LongitudinalDeltaWorkbench.title") }}</h3>
                    <p class="ldw-subtitle">
                        {{ $t("components.LongitudinalDeltaWorkbench.subtitle") }}
                    </p>
                </div>
                <div v-if="levelsInfo" key="ldw-levels-chip" class="ldw-donor-chip">
                    <span class="ldw-chip-dot"></span>
                    <span>{{ $t("components.LongitudinalDeltaWorkbench.donor_chip.summary", { total: levelsInfo.totalDonors, paired: levelsInfo.pairedEstimate }) }}</span>
                    <span v-if="levelsInfo.duplicatePairs > 0" class="ldw-chip-muted">
                        {{ $t("components.LongitudinalDeltaWorkbench.donor_chip.duplicates", { count: levelsInfo.duplicatePairs }) }}
                    </span>
                </div>
                <div v-else-if="levelsLoading" key="ldw-levels-loading" class="ldw-donor-chip is-loading">
                    <i class="el-icon-loading"></i>
                    <span>{{ $t("components.LongitudinalDeltaWorkbench.donor_chip.inspecting") }}</span>
                </div>
            </div>

            <el-collapse v-model="helpOpen" class="pandora-help-collapse">
                <el-collapse-item name="guide">
                    <template slot="title">
                        <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.help.title") }}</span>
                    </template>
                    <p>{{ $t("components.LongitudinalDeltaWorkbench.help.intro") }}</p>
                    <ul>
                        <li>{{ $t("components.LongitudinalDeltaWorkbench.help.paired_features") }}</li>
                        <li>{{ $t("components.LongitudinalDeltaWorkbench.help.leakage_avoidance") }}</li>
                        <li>{{ $t("components.LongitudinalDeltaWorkbench.help.simon_handoff") }}</li>
                    </ul>
                </el-collapse-item>
            </el-collapse>

            <div class="ldw-form-grid">
                <div class="ldw-field">
                    <label class="ldw-label">{{ $t("components.LongitudinalDeltaWorkbench.fields.subject_label") }} <span class="ldw-req">*</span></label>
                    <el-select
                        v-model="subjectColumn"
                        size="small"
                        filterable
                        clearable
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.fields.subject_placeholder')"
                        class="ldw-full-control"
                        @change="handleKeyColumnChange"
                    >
                        <el-option
                            v-for="col in normalizedColumns"
                            :key="'ldw-subj-' + col.value"
                            :label="col.label"
                            :value="col.value"
                            :disabled="col.value === timeColumn"
                        >
                            <span class="ldw-opt-name">{{ col.label }}</span>
                            <span v-if="col.unique !== null" class="ldw-opt-meta">{{ $t("components.LongitudinalDeltaWorkbench.fields.unique_meta", { count: col.unique }) }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="ldw-field">
                    <label class="ldw-label">{{ $t("components.LongitudinalDeltaWorkbench.fields.time_label") }} <span class="ldw-req">*</span></label>
                    <el-select
                        v-model="timeColumn"
                        size="small"
                        filterable
                        clearable
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.fields.time_placeholder')"
                        class="ldw-full-control"
                        @change="handleKeyColumnChange"
                    >
                        <el-option
                            v-for="col in normalizedColumns"
                            :key="'ldw-time-' + col.value"
                            :label="col.label"
                            :value="col.value"
                            :disabled="col.value === subjectColumn"
                        >
                            <span class="ldw-opt-name">{{ col.label }}</span>
                            <span v-if="col.unique !== null" class="ldw-opt-meta">{{ $t("components.LongitudinalDeltaWorkbench.fields.unique_meta", { count: col.unique }) }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="ldw-field">
                    <label class="ldw-label ldw-label-with-help">
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.fields.baseline_label") }} <span class="ldw-req">*</span></span>
                        <help-tooltip
                            :title="$t('components.LongitudinalDeltaWorkbench.fields.baseline_label')"
                            :content="$t('components.LongitudinalDeltaWorkbench.fields.baseline_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-select
                        v-model="baselineLevel"
                        size="small"
                        filterable
                        :disabled="timeLevels.length === 0 || levelsLoading"
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.fields.baseline_placeholder')"
                        class="ldw-full-control"
                        @change="handleBaselineChange"
                    >
                        <el-option
                            v-for="lvl in timeLevels"
                            :key="'ldw-base-' + lvl"
                            :label="formatLevelLabel(lvl)"
                            :value="lvl"
                        />
                    </el-select>
                </div>

                <div class="ldw-field">
                    <label class="ldw-label ldw-label-with-help">
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.fields.targets_label") }} <span class="ldw-req">*</span></span>
                        <help-tooltip
                            :title="$t('components.LongitudinalDeltaWorkbench.fields.targets_label')"
                            :content="$t('components.LongitudinalDeltaWorkbench.fields.targets_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-select
                        v-model="targetLevels"
                        size="small"
                        multiple
                        collapse-tags
                        filterable
                        :disabled="targetLevelOptions.length === 0 || levelsLoading"
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.fields.targets_placeholder')"
                        class="ldw-full-control"
                    >
                        <el-option
                            v-for="lvl in targetLevelOptions"
                            :key="'ldw-targ-' + lvl"
                            :label="formatLevelLabel(lvl)"
                            :value="lvl"
                        />
                    </el-select>
                </div>

                <div class="ldw-field">
                    <label class="ldw-label">{{ $t("components.LongitudinalDeltaWorkbench.fields.outcome_label") }}</label>
                    <el-select
                        v-model="outcomeColumn"
                        size="small"
                        filterable
                        clearable
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.fields.outcome_placeholder')"
                        class="ldw-full-control"
                    >
                        <el-option
                            v-for="col in metadataCandidateColumns"
                            :key="'ldw-out-' + col.value"
                            :label="col.label"
                            :value="col.value"
                        >
                            <span class="ldw-opt-name">{{ col.label }}</span>
                            <span v-if="col.unique !== null" class="ldw-opt-meta">{{ $t("components.LongitudinalDeltaWorkbench.fields.unique_meta", { count: col.unique }) }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="ldw-field">
                    <label class="ldw-label ldw-label-with-help">
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.fields.layout_label") }}</span>
                        <help-tooltip
                            :title="$t('components.LongitudinalDeltaWorkbench.fields.layout_label')"
                            :content="$t('components.LongitudinalDeltaWorkbench.fields.layout_tooltip')"
                            placement="top"
                            :max-width="340"
                        />
                    </label>
                    <el-radio-group
                        v-model="outputLayout"
                        size="mini"
                        class="ldw-pill-group"
                        :disabled="transformMode === 'slope'"
                    >
                        <el-radio-button label="wide_per_donor">{{ $t("components.LongitudinalDeltaWorkbench.fields.layout_wide") }}</el-radio-button>
                        <el-radio-button label="long_delta">{{ $t("components.LongitudinalDeltaWorkbench.fields.layout_long") }}</el-radio-button>
                    </el-radio-group>
                </div>
            </div>

            <div class="ldw-options-row">
                <div class="ldw-transform-wrap">
                    <span class="ldw-inline-label ldw-label-with-help">
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.fields.transform_label") }}</span>
                        <help-tooltip
                            :title="$t('components.LongitudinalDeltaWorkbench.fields.transform_label')"
                            :content="$t('components.LongitudinalDeltaWorkbench.fields.transform_tooltip')"
                            placement="top"
                            :max-width="360"
                        />
                    </span>
                    <el-radio-group v-model="transformMode" size="mini" class="ldw-transform-group">
                        <el-radio-button :label="'diff'">{{ $t("components.LongitudinalDeltaWorkbench.transforms.diff") }}</el-radio-button>
                        <el-radio-button :label="'log2_fc'">{{ $t("components.LongitudinalDeltaWorkbench.transforms.log2_fc") }}</el-radio-button>
                        <el-radio-button :label="'pct_change'">{{ $t("components.LongitudinalDeltaWorkbench.transforms.pct_change") }}</el-radio-button>
                        <el-radio-button :label="'both_baseline_and_delta'">{{ $t("components.LongitudinalDeltaWorkbench.transforms.both_baseline_and_delta") }}</el-radio-button>
                        <el-radio-button :label="'slope'">{{ $t("components.LongitudinalDeltaWorkbench.transforms.slope") }}</el-radio-button>
                    </el-radio-group>
                </div>

                <div class="ldw-dup-wrap">
                    <span class="ldw-inline-label ldw-label-with-help">
                        <span>{{ $t("components.LongitudinalDeltaWorkbench.fields.duplicates_label") }}</span>
                        <help-tooltip
                            :title="$t('components.LongitudinalDeltaWorkbench.fields.duplicates_label')"
                            :content="$t('components.LongitudinalDeltaWorkbench.fields.duplicates_tooltip')"
                            placement="top"
                            :max-width="320"
                        />
                    </span>
                    <el-select v-model="aggregateDuplicates" size="mini" class="ldw-dup-select">
                        <el-option :label="$t('components.LongitudinalDeltaWorkbench.duplicates.mean')" value="mean" />
                        <el-option :label="$t('components.LongitudinalDeltaWorkbench.duplicates.median')" value="median" />
                        <el-option :label="$t('components.LongitudinalDeltaWorkbench.duplicates.first')" value="first" />
                    </el-select>
                </div>

                <el-popover
                    v-model="advancedOpen"
                    placement="bottom-end"
                    trigger="click"
                    popper-class="ldw-advanced-popover"
                >
                    <div class="ldw-adv-panel">
                        <div class="ldw-adv-title">{{ $t("components.LongitudinalDeltaWorkbench.advanced.title") }}</div>

                        <div class="ldw-adv-field">
                            <label class="ldw-label">{{ $t("components.LongitudinalDeltaWorkbench.advanced.feature_subset_label") }}</label>
                            <el-select
                                v-model="featureColumns"
                                size="mini"
                                multiple
                                collapse-tags
                                filterable
                                clearable
                                :placeholder="$t('components.LongitudinalDeltaWorkbench.advanced.feature_subset_placeholder')"
                                class="ldw-full-control"
                            >
                                <el-option
                                    v-for="col in numericCandidateColumns"
                                    :key="'ldw-feat-' + col.value"
                                    :label="col.label"
                                    :value="col.value"
                                />
                            </el-select>
                        </div>

                        <div class="ldw-adv-field">
                            <label class="ldw-label ldw-label-with-help">
                                <span>{{ $t("components.LongitudinalDeltaWorkbench.advanced.carry_metadata_label") }}</span>
                                <help-tooltip
                                    :title="$t('components.LongitudinalDeltaWorkbench.advanced.carry_metadata_label')"
                                    :content="$t('components.LongitudinalDeltaWorkbench.advanced.carry_metadata_tooltip')"
                                    placement="top"
                                />
                            </label>
                            <el-select
                                v-model="carryMetadataColumns"
                                size="mini"
                                multiple
                                collapse-tags
                                filterable
                                clearable
                                :placeholder="$t('components.LongitudinalDeltaWorkbench.advanced.carry_metadata_placeholder')"
                                class="ldw-full-control"
                            >
                                <el-option
                                    v-for="col in carryMetadataOptions"
                                    :key="'ldw-carry-' + col.value"
                                    :label="col.label"
                                    :value="col.value"
                                />
                            </el-select>
                        </div>

                        <div class="ldw-adv-row">
                            <div class="ldw-adv-field">
                                <label class="ldw-label ldw-label-with-help">
                                    <span>{{ $t("components.LongitudinalDeltaWorkbench.advanced.pseudocount_label") }}</span>
                                    <help-tooltip
                                        :title="$t('components.LongitudinalDeltaWorkbench.advanced.pseudocount_label')"
                                        :content="$t('components.LongitudinalDeltaWorkbench.advanced.pseudocount_tooltip')"
                                        placement="top"
                                        :max-width="320"
                                    />
                                </label>
                                <el-select v-model="pseudocountMode" size="mini" class="ldw-full-control">
                                    <el-option :label="$t('components.LongitudinalDeltaWorkbench.advanced.pseudocount_auto')" value="auto_half_min" />
                                    <el-option :label="$t('components.LongitudinalDeltaWorkbench.advanced.pseudocount_fixed')" value="fixed" />
                                </el-select>
                            </div>
                            <div v-if="pseudocountMode === 'fixed'" class="ldw-adv-field ldw-adv-narrow">
                                <label class="ldw-label">{{ $t("components.LongitudinalDeltaWorkbench.advanced.pseudocount_value_label") }}</label>
                                <el-input-number
                                    v-model="pseudocountValue"
                                    size="mini"
                                    :min="0.000001"
                                    :step="0.5"
                                    :precision="4"
                                    controls-position="right"
                                    class="ldw-full-control"
                                />
                            </div>
                        </div>

                        <div v-if="transformMode === 'slope'" class="ldw-adv-field">
                            <label class="ldw-label ldw-label-with-help">
                                <span>{{ $t("components.LongitudinalDeltaWorkbench.advanced.min_timepoints_label") }}</span>
                                <help-tooltip
                                    :title="$t('components.LongitudinalDeltaWorkbench.advanced.min_timepoints_label')"
                                    :content="$t('components.LongitudinalDeltaWorkbench.advanced.min_timepoints_tooltip')"
                                    placement="top"
                                />
                            </label>
                            <el-input-number
                                v-model="minTimepoints"
                                size="mini"
                                :min="2"
                                :max="10"
                                :step="1"
                                controls-position="right"
                            />
                        </div>

                        <div v-if="transformMode === 'slope' && selectedSlopeLevels.length > 0" class="ldw-adv-field">
                            <label class="ldw-label ldw-label-with-help">
                                <span>{{ $t("components.LongitudinalDeltaWorkbench.advanced.time_map_label") }}</span>
                                <help-tooltip
                                    :title="$t('components.LongitudinalDeltaWorkbench.advanced.time_map_label')"
                                    :content="$t('components.LongitudinalDeltaWorkbench.advanced.time_map_tooltip')"
                                    placement="top"
                                />
                            </label>
                            <div class="ldw-slope-map-grid">
                                <div
                                    v-for="lvl in selectedSlopeLevels"
                                    :key="'ldw-smap-' + lvl"
                                    class="ldw-slope-map-item"
                                >
                                    <span class="ldw-slope-lvl" :title="lvl">{{ lvl }}</span>
                                    <el-input
                                        v-model="slopeTimeDraft[lvl]"
                                        size="mini"
                                        :placeholder="$t('components.LongitudinalDeltaWorkbench.advanced.time_map_placeholder')"
                                    />
                                </div>
                            </div>
                        </div>

                        <div class="ldw-adv-footer">
                            <el-button size="mini" type="text" @click="resetAdvancedOptions">{{ $t("globals.common.reset") }}</el-button>
                            <el-button size="mini" type="primary" plain @click="advancedOpen = false">{{ $t("globals.common.done") }}</el-button>
                        </div>
                    </div>
                    <el-button
                        slot="reference"
                        size="mini"
                        plain
                        icon="el-icon-setting"
                        class="ldw-adv-btn"
                    >
                        {{ advancedActiveCount > 0 ? $t("components.LongitudinalDeltaWorkbench.advanced.button_with_count", { count: advancedActiveCount }) : $t("components.LongitudinalDeltaWorkbench.advanced.button") }}
                    </el-button>
                </el-popover>
            </div>

            <div v-if="transformMode === 'slope' && unmappedSlopeLevels.length > 0" class="ldw-inline-hint">
                <i class="el-icon-warning-outline"></i>
                <span>
                    {{ $t("components.LongitudinalDeltaWorkbench.hints.unmapped_slope_prefix", { levels: unmappedSlopeLevels.join(", ") }) }}
                    <strong>{{ $t("components.LongitudinalDeltaWorkbench.advanced.button") }}</strong>
                    {{ $t("components.LongitudinalDeltaWorkbench.hints.unmapped_slope_suffix") }}
                </span>
            </div>

            <div class="ldw-actions-row">
                <el-button
                    type="primary"
                    size="small"
                    icon="el-icon-data-line"
                    :loading="previewLoading"
                    :disabled="!canRunAnalysis || saveLoading"
                    @click="runPreview([])"
                >
                    {{ $t("components.LongitudinalDeltaWorkbench.actions.preview") }}
                </el-button>
                <el-button
                    size="small"
                    plain
                    icon="el-icon-folder-add"
                    :loading="saveLoading && saveTarget === 'workspace'"
                    :disabled="!canRunAnalysis || previewLoading || saveLoading"
                    @click="saveDeltaCsv(false)"
                >
                    {{ $t("components.LongitudinalDeltaWorkbench.actions.save_workspace") }}
                </el-button>
                <el-button
                    type="success"
                    size="small"
                    :loading="saveLoading && saveTarget === 'simon'"
                    :disabled="!canRunAnalysis || previewLoading || saveLoading"
                    @click="saveDeltaCsv(true)"
                >
                    {{ $t("components.LongitudinalDeltaWorkbench.actions.save_and_simon") }}
                </el-button>
            </div>

            <el-alert
                v-if="errorMessage"
                key="ldw-error-alert"
                :title="errorMessage"
                type="error"
                show-icon
                closable
                class="ldw-alert-gap"
                @close="errorMessage = ''"
            />

            <el-alert
                v-if="savedBanner"
                key="ldw-saved-alert"
                :title="savedBanner"
                type="success"
                show-icon
                closable
                class="ldw-alert-gap"
                @close="savedBanner = ''"
            />
        </div>

        <div v-if="!previewData && !previewLoading" key="ldw-empty-state" class="ldw-empty-card">
            <i class="el-icon-data-analysis ldw-empty-icon"></i>
            <div class="ldw-empty-title">{{ $t("components.LongitudinalDeltaWorkbench.empty.title") }}</div>
            <div class="ldw-empty-text">
                {{ $t("components.LongitudinalDeltaWorkbench.empty.text_prefix") }}
                <strong>{{ $t("components.LongitudinalDeltaWorkbench.actions.preview") }}</strong>{{ $t("components.LongitudinalDeltaWorkbench.empty.text_suffix") }}
            </div>
        </div>

        <template v-if="previewData">
            <div class="ldw-kpi-grid">
                <div class="ldw-kpi-card">
                    <div class="ldw-kpi-label">{{ $t("components.LongitudinalDeltaWorkbench.kpi.total_donors") }}</div>
                    <div class="ldw-kpi-value">{{ summaryObj.totalDonors }}</div>
                    <div class="ldw-kpi-sub">{{ $tc("components.LongitudinalDeltaWorkbench.kpi.input_rows", summaryObj.totalRows, { count: summaryObj.totalRows }) }}</div>
                </div>
                <div class="ldw-kpi-card is-accent">
                    <div class="ldw-kpi-label">{{ $t("components.LongitudinalDeltaWorkbench.kpi.paired_complete") }}</div>
                    <div class="ldw-kpi-value">{{ summaryObj.pairedDonors }}</div>
                    <div class="ldw-kpi-sub">{{ $t("components.LongitudinalDeltaWorkbench.kpi.of_total_donors", { pct: pairedPctLabel }) }}</div>
                </div>
                <div class="ldw-kpi-card">
                    <div class="ldw-kpi-label">{{ $t("components.LongitudinalDeltaWorkbench.kpi.features_transformed") }}</div>
                    <div class="ldw-kpi-value">{{ summaryObj.featuresTransformed }}</div>
                    <div class="ldw-kpi-sub">
                        {{ $t("components.LongitudinalDeltaWorkbench.kpi.of_numeric", { count: summaryObj.featuresInput }) }}<span v-if="summaryObj.featuresSkippedNegative > 0"> {{ $t("components.LongitudinalDeltaWorkbench.kpi.neg_skipped", { count: summaryObj.featuresSkippedNegative }) }}</span>
                    </div>
                </div>
                <div class="ldw-kpi-card" :class="{ 'is-warn': duplicatesOrDroppedTotal > 0 }">
                    <div class="ldw-kpi-label">{{ $t("components.LongitudinalDeltaWorkbench.kpi.duplicates_dropped") }}</div>
                    <div class="ldw-kpi-value">{{ summaryObj.duplicatePairsCollapsed }} / {{ droppedDonorsTotal }}</div>
                    <div class="ldw-kpi-sub">{{ droppedBreakdownLabel }}</div>
                </div>
            </div>

            <div v-if="previewWarnings.length > 0" class="ldw-warnings-stack">
                <el-alert
                    v-for="(warnText, wIdx) in previewWarnings"
                    :key="'ldw-warn-' + wIdx"
                    :title="warnText"
                    type="warning"
                    show-icon
                    :closable="false"
                />
            </div>

            <div class="ldw-card ldw-chart-card">
                <div class="ldw-chart-toolbar">
                    <div class="ldw-toolbar-left">
                        <el-radio-group v-model="viewMode" size="mini">
                            <el-radio-button :label="'interactive'">{{ $t("globals.common.interactive") }}</el-radio-button>
                            <el-radio-button :label="'publication'">{{ $t("globals.common.publication") }}</el-radio-button>
                        </el-radio-group>

                        <el-select
                            v-if="viewMode === 'interactive'"
                            v-model="activeFeature"
                            size="mini"
                            filterable
                            :placeholder="$t('components.LongitudinalDeltaWorkbench.chart.feature_placeholder')"
                            class="ldw-feature-select"
                            @change="handleActiveFeatureChange"
                        >
                            <el-option
                                v-for="tr in trajectoriesList"
                                :key="'ldw-tr-opt-' + tr.feature"
                                :label="tr.feature"
                                :value="tr.feature"
                            />
                        </el-select>

                        <label v-if="viewMode === 'interactive'" class="ldw-curve-toggle">
                            <el-switch v-model="showDonorCurves" @change="renderTrajectoryChart" />
                            <span>{{ $t("components.LongitudinalDeltaWorkbench.chart.show_donor_curves") }}</span>
                        </label>
                    </div>

                    <div class="ldw-toolbar-right">
                        <el-tooltip
                            :content="$t('components.LongitudinalDeltaWorkbench.actions.download_svg_tooltip')"
                            placement="top"
                            :open-delay="150"
                        >
                            <span>
                                <el-button
                                    size="mini"
                                    plain
                                    icon="el-icon-download"
                                    :disabled="!canExportCurrentChart"
                                    @click="downloadCurrentSvg"
                                >
                                    SVG
                                </el-button>
                            </span>
                        </el-tooltip>
                        <el-tooltip
                            :content="isCurrentPinned ? $t('components.LongitudinalDeltaWorkbench.actions.unpin_tooltip') : $t('components.LongitudinalDeltaWorkbench.actions.pin_tooltip')"
                            placement="top"
                            :open-delay="150"
                        >
                            <span>
                                <el-button
                                    size="mini"
                                    :type="isCurrentPinned ? 'primary' : 'default'"
                                    :plain="!isCurrentPinned"
                                    :icon="isCurrentPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                                    :disabled="!canExportCurrentChart"
                                    @click="togglePinCurrentChart"
                                >
                                    {{ isCurrentPinned ? $t("globals.common.pinned") : $t("components.LongitudinalDeltaWorkbench.actions.pin_add") }}
                                </el-button>
                            </span>
                        </el-tooltip>
                    </div>
                </div>

                <div v-if="viewMode === 'interactive' && currentTrajectory" key="ldw-chart-interactive" class="ldw-chart-stage">
                    <div class="ldw-chart-meta">
                        <span class="ldw-chart-feature-name">{{ currentTrajectory.feature }}</span>
                        <span class="ldw-chart-caption">
                            {{ $t("components.LongitudinalDeltaWorkbench.chart.caption_base") }}
                            <span v-if="showDonorCurves"> {{ $tc("components.LongitudinalDeltaWorkbench.chart.caption_donors", currentTrajectory.donors.length, { count: currentTrajectory.donors.length }) }}</span>
                        </span>
                    </div>
                    <div
                        ref="trajectoryChart"
                        v-loading="featureLoading"
                        class="ldw-echarts-box"
                    ></div>
                </div>

                <div v-else-if="viewMode === 'interactive' && !currentTrajectory" key="ldw-chart-no-traj" class="ldw-chart-placeholder">
                    {{ $t("components.LongitudinalDeltaWorkbench.chart.no_trajectories") }}
                </div>

                <div v-else-if="viewMode === 'publication' && publicationImgSrc" key="ldw-chart-publication" class="ldw-pub-stage">
                    <img
                        :src="publicationImgSrc"
                        :alt="$t('components.LongitudinalDeltaWorkbench.chart.publication_alt')"
                        class="ldw-pub-img"
                    >
                </div>

                <div v-else key="ldw-chart-pub-empty" class="ldw-chart-placeholder">
                    {{ $t("components.LongitudinalDeltaWorkbench.chart.publication_empty") }}
                </div>
            </div>

            <div class="ldw-card ldw-table-card">
                <div class="ldw-table-header">
                    <div class="ldw-table-title-wrap">
                        <h4 class="ldw-section-title">{{ $t("components.LongitudinalDeltaWorkbench.table.title") }}</h4>
                        <span class="ldw-section-sub">
                            {{ $tc("components.LongitudinalDeltaWorkbench.table.subtitle", featureStatsList.length, { shown: filteredStats.length, total: featureStatsList.length }) }}
                        </span>
                    </div>
                    <el-input
                        v-model="tableSearch"
                        size="mini"
                        clearable
                        prefix-icon="el-icon-search"
                        :placeholder="$t('components.LongitudinalDeltaWorkbench.table.search_placeholder')"
                        class="ldw-table-search"
                        @input="currentPage = 1"
                    />
                </div>

                <div class="ldw-table-scroll">
                    <el-table
                        :data="pagedStats"
                        size="mini"
                        border
                        stripe
                        style="width: 100%"
                        row-class-name="ldw-clickable-row"
                        :highlight-current-row="true"
                        @sort-change="handleSortChange"
                        @row-click="handleStatRowClick"
                    >
                        <el-table-column prop="feature" :label="$t('components.LongitudinalDeltaWorkbench.table.col_feature')" sortable="custom" min-width="155" show-overflow-tooltip>
                            <template slot-scope="scope">
                                <span class="ldw-feat-cell" :class="{ 'is-active': scope.row.feature === activeFeature }">
                                    {{ scope.row.feature }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="targetLevel" :label="$t('components.LongitudinalDeltaWorkbench.table.col_target')" sortable="custom" min-width="105" show-overflow-tooltip>
                            <template slot-scope="scope">
                                <span>{{ scope.row.targetLevel }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="nPairs" :label="$t('components.LongitudinalDeltaWorkbench.table.col_n_paired')" sortable="custom" width="88" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">{{ scope.row.nPairs }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="medianBaseline" :label="$t('components.LongitudinalDeltaWorkbench.table.col_median_pair')" sortable="custom" min-width="135" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">
                                    {{ formatNum(scope.row.medianBaseline, 3) }} / {{ formatNum(scope.row.medianTarget, 3) }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="meanDelta" :label="$t('components.LongitudinalDeltaWorkbench.table.col_mean_delta')" sortable="custom" width="98" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">{{ formatSigned(scope.row.meanDelta, 3) }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="medianDelta" :label="$t('components.LongitudinalDeltaWorkbench.table.col_median_delta')" sortable="custom" width="102" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num" :class="directionClass(scope.row.direction)">
                                    {{ formatSigned(scope.row.medianDelta, 3) }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="cohensDz" :label="$t('components.LongitudinalDeltaWorkbench.table.col_cohens_dz')" sortable="custom" width="104" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">{{ formatSigned(scope.row.cohensDz, 3) }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="pairedTP" :label="$t('components.LongitudinalDeltaWorkbench.table.col_paired_t_p')" sortable="custom" width="100" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">{{ formatP(scope.row.pairedTP) }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="pairedTQ" :label="$t('components.LongitudinalDeltaWorkbench.table.col_paired_t_q')" sortable="custom" width="100" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num" :class="{ 'is-sig': isSignificant(scope.row.pairedTQ) }">
                                    {{ formatP(scope.row.pairedTQ) }}
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="wilcoxP" :label="$t('components.LongitudinalDeltaWorkbench.table.col_wilcox_p')" sortable="custom" width="104" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num">{{ formatP(scope.row.wilcoxP) }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column prop="wilcoxQ" :label="$t('components.LongitudinalDeltaWorkbench.table.col_wilcox_q')" sortable="custom" width="104" align="right">
                            <template slot-scope="scope">
                                <span class="ldw-num" :class="{ 'is-sig': isSignificant(scope.row.wilcoxQ) }">
                                    {{ formatP(scope.row.wilcoxQ) }}
                                </span>
                            </template>
                        </el-table-column>
                    </el-table>
                </div>

                <div v-if="filteredStats.length > pageSize" class="ldw-pagination">
                    <el-pagination
                        small
                        layout="prev, pager, next"
                        :current-page.sync="currentPage"
                        :page-size="pageSize"
                        :total="filteredStats.length"
                    />
                </div>
            </div>
        </template>
    </div>
</template>

<script>
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import {
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    downloadTextBlob,
    fetchPlotAssetSvgText,
    isValidPlotPayload,
    readRegisteredBlobAsBase64,
    resolvePlotMediaSlot,
} from "@/utils/plotMedia";
import {
    previewLongitudinalDelta,
    generateLongitudinalDeltaCsv,
    getDatasetTempPath,
    resolveTempArtifactToken
} from "@/api/plots";
import { uploadTempToWorkspace } from "@/api/backend";

var PENDING_OUTCOME_KEY = "pandora:pendingAnalysisOutcome";
var SUBJECT_REGEX = /(donor|subject|patient|participant|individual|pt|subj)/i;
var TIME_REGEX = /(time|visit|day|week|month|tp)/i;
var NUMERIC_TOKEN_REGEX = /[-+]?[0-9]*\.?[0-9]+/;

var TRANSFORM_LABEL_KEYS = {
    diff: "components.LongitudinalDeltaWorkbench.transforms.export_diff",
    log2_fc: "components.LongitudinalDeltaWorkbench.transforms.export_log2_fc",
    pct_change: "components.LongitudinalDeltaWorkbench.transforms.export_pct_change",
    both_baseline_and_delta: "components.LongitudinalDeltaWorkbench.transforms.export_both_baseline_and_delta",
    slope: "components.LongitudinalDeltaWorkbench.transforms.export_slope"
};

function asArray(val) {
    if (Array.isArray(val)) {
        return val;
    }
    if (val === null || typeof val === "undefined") {
        return [];
    }
    if (typeof val === "object") {
        return [];
    }
    return [val];
}

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "" || typeof val === "boolean") {
        return null;
    }
    var n = Number(val);
    return isFinite(n) ? n : null;
}

function firstFinite() {
    for (var i = 0; i < arguments.length; i++) {
        var n = toFiniteNumber(arguments[i]);
        if (n !== null) {
            return n;
        }
    }
    return null;
}

function escapeHtml(raw) {
    return String(raw === null || typeof raw === "undefined" ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function hexToRgba(hex, alpha) {
    var clean = String(hex || "#2563eb").replace("#", "");
    if (clean.length === 3) {
        clean = clean.charAt(0) + clean.charAt(0) + clean.charAt(1) + clean.charAt(1) + clean.charAt(2) + clean.charAt(2);
    }
    var r = parseInt(clean.substring(0, 2), 16);
    var g = parseInt(clean.substring(2, 4), 16);
    var b = parseInt(clean.substring(4, 6), 16);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) {
        return "rgba(37, 99, 235, " + alpha + ")";
    }
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
}

function buildDataUri(raw, mimeType) {
    if (typeof raw !== "string") {
        return "";
    }
    var trimmed = raw.trim();
    if (!trimmed) {
        return "";
    }
    if (trimmed.indexOf("data:") === 0) {
        return trimmed;
    }
    return "data:" + mimeType + ";base64," + trimmed.replace(/\s+/g, "");
}

function sanitizeFileSlug(raw) {
    var clean = String(raw || "trajectory")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return clean ? clean.substring(0, 48) : "trajectory";
}

function extractApiError(err, fallback) {
    if (err && err.response && err.response.data) {
        var d = err.response.data;
        if (typeof d.message === "string" && d.message.trim()) {
            return d.message.trim();
        }
        if (typeof d.error === "string" && d.error.trim()) {
            return d.error.trim();
        }
    }
    if (err && typeof err.message === "string" && err.message.trim()) {
        return err.message.trim();
    }
    return fallback;
}

function formatNumberText(val, digits) {
    var n = toFiniteNumber(val);
    if (n === null) {
        return "—";
    }
    if (n === 0) {
        return "0";
    }
    var abs = Math.abs(n);
    if (abs >= 10000 || (abs > 0 && abs < 0.001)) {
        return n.toExponential(2);
    }
    return n.toFixed(typeof digits === "number" ? digits : 3);
}

function formatPValueText(val) {
    var n = toFiniteNumber(val);
    if (n === null) {
        return "—";
    }
    if (n < 0.0001) {
        return n.toExponential(2);
    }
    return n.toFixed(4);
}

export default {
    name: "LongitudinalDeltaWorkbench",
    props: {
        fileId: {
            type: Number,
            required: true
        },
        fileName: {
            type: String,
            default: ""
        },
        columns: {
            type: Array,
            default: function() {
                return [];
            }
        },
        initialSubjectColumn: {
            type: String,
            default: ""
        },
        initialTimeColumn: {
            type: String,
            default: ""
        },
        initialOutcomeColumn: {
            type: String,
            default: ""
        },
        embeddedInModal: {
            type: Boolean,
            default: false
        }
    },
    data: function() {
        return {
            helpOpen: [],
            subjectColumn: "",
            timeColumn: "",
            outcomeColumn: "",
            baselineLevel: "",
            targetLevels: [],
            transformMode: "diff",
            outputLayout: "wide_per_donor",
            aggregateDuplicates: "mean",
            featureColumns: [],
            carryMetadataColumns: [],
            pseudocountMode: "auto_half_min",
            pseudocountValue: 1,
            minTimepoints: 3,
            slopeTimeDraft: {},
            advancedOpen: false,

            levelsLoading: false,
            levelsInfo: null,
            timeLevels: [],
            timeLevelCounts: {},
            suggestedNumericColumns: [],

            previewLoading: false,
            featureLoading: false,
            previewData: null,
            publicationBlobUrl: "",
            publicationSvgHash: "",
            publicationHasSvg: false,
            activeFeature: "",
            viewMode: "interactive",
            showDonorCurves: true,
            hiddenGroups: {},

            tableSearch: "",
            sortProp: "wilcoxQ",
            sortOrder: "ascending",
            currentPage: 1,
            pageSize: 15,

            saveLoading: false,
            saveTarget: "",
            savedBanner: "",
            errorMessage: "",

            figurePackTick: 0,
            userTouchedKeys: false
        };
    },
    computed: {
        normalizedColumns: function() {
            var list = Array.isArray(this.columns) ? this.columns : [];
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var raw = list[i];
                if (!raw || typeof raw !== "object") {
                    continue;
                }
                var orig = typeof raw.original === "string" && raw.original.trim() ? raw.original.trim() : "";
                var rem = typeof raw.remapped === "string" && raw.remapped.trim() ? raw.remapped.trim() : "";
                var value = orig || rem;
                if (!value || seen[value]) {
                    continue;
                }
                seen[value] = true;
                var dtype = String(raw.data_type || "").toLowerCase();
                var unique = firstFinite(raw.non_na_unique, raw.unique_count);
                var validNum = toFiniteNumber(raw.valid_numeric);
                var nonNa = firstFinite(raw.non_na_count, raw.valid_count, raw.total_rows, raw.n_rows);
                var isNumeric = dtype === "numeric" ||
                    dtype === "integer" ||
                    dtype === "double" ||
                    dtype === "float" ||
                    (validNum !== null && validNum > 0 && dtype !== "categorical" && dtype !== "character" && dtype !== "string" && dtype !== "factor" && dtype !== "boolean");
                out.push({
                    value: value,
                    label: orig || rem,
                    remapped: rem,
                    dataType: dtype,
                    unique: unique,
                    validNumeric: validNum,
                    nonNa: nonNa,
                    isNumeric: isNumeric,
                    position: firstFinite(raw.position, i)
                });
            }
            return out;
        },
        metadataCandidateColumns: function() {
            var subj = this.subjectColumn;
            var time = this.timeColumn;
            return this.normalizedColumns.filter(function(c) {
                return c.value !== subj && c.value !== time;
            });
        },
        carryMetadataOptions: function() {
            var outCol = this.outcomeColumn;
            return this.metadataCandidateColumns.filter(function(c) {
                return c.value !== outCol;
            });
        },
        numericCandidateColumns: function() {
            var reserved = Object.create(null);
            if (this.subjectColumn) {
                reserved[this.subjectColumn] = true;
            }
            if (this.timeColumn) {
                reserved[this.timeColumn] = true;
            }
            if (this.outcomeColumn) {
                reserved[this.outcomeColumn] = true;
            }
            for (var i = 0; i < this.carryMetadataColumns.length; i++) {
                reserved[this.carryMetadataColumns[i]] = true;
            }
            if (this.suggestedNumericColumns.length > 0) {
                var out = [];
                for (var j = 0; j < this.suggestedNumericColumns.length; j++) {
                    var nm = this.suggestedNumericColumns[j];
                    if (!reserved[nm]) {
                        out.push({ value: nm, label: nm });
                    }
                }
                return out;
            }
            return this.normalizedColumns.filter(function(c) {
                return !reserved[c.value] && c.isNumeric;
            });
        },
        targetLevelOptions: function() {
            var base = this.baselineLevel;
            return this.timeLevels.filter(function(lvl) {
                return lvl !== base;
            });
        },
        selectedSlopeLevels: function() {
            var picked = Object.create(null);
            if (this.baselineLevel) {
                picked[this.baselineLevel] = true;
            }
            for (var i = 0; i < this.targetLevels.length; i++) {
                picked[this.targetLevels[i]] = true;
            }
            return this.timeLevels.filter(function(lvl) {
                return Boolean(picked[lvl]);
            });
        },
        unmappedSlopeLevels: function() {
            var out = [];
            for (var i = 0; i < this.selectedSlopeLevels.length; i++) {
                var lvl = this.selectedSlopeLevels[i];
                var custom = this.slopeTimeDraft[lvl];
                if (toFiniteNumber(custom) !== null) {
                    continue;
                }
                if (!NUMERIC_TOKEN_REGEX.test(String(lvl))) {
                    out.push(lvl);
                }
            }
            return out;
        },
        advancedActiveCount: function() {
            var count = 0;
            if (this.featureColumns.length > 0) {
                count += 1;
            }
            if (this.carryMetadataColumns.length > 0) {
                count += 1;
            }
            if (this.pseudocountMode === "fixed") {
                count += 1;
            }
            if (this.transformMode === "slope" && this.minTimepoints !== 3) {
                count += 1;
            }
            if (this.transformMode === "slope" && Object.keys(this.buildSlopeTimeMap() || {}).length > 0) {
                count += 1;
            }
            return count;
        },
        canRunAnalysis: function() {
            if (!this.fileId || !this.subjectColumn || !this.timeColumn || this.subjectColumn === this.timeColumn) {
                return false;
            }
            if (!this.baselineLevel) {
                return false;
            }
            if (this.transformMode === "slope") {
                return this.selectedSlopeLevels.length >= this.minTimepoints && this.unmappedSlopeLevels.length === 0;
            }
            return this.targetLevels.length >= 1;
        },
        summaryObj: function() {
            var s = this.previewData && this.previewData.summary ? this.previewData.summary : {};
            return {
                totalRows: s.totalRows || 0,
                totalDonors: s.totalDonors || 0,
                pairedDonors: s.pairedDonors || 0,
                droppedNoBaseline: s.droppedNoBaseline || 0,
                droppedNoTarget: s.droppedNoTarget || 0,
                duplicatePairsCollapsed: s.duplicatePairsCollapsed || 0,
                featuresInput: s.featuresInput || 0,
                featuresTransformed: s.featuresTransformed || 0,
                featuresSkippedNegative: s.featuresSkippedNegative || 0
            };
        },
        pairedPctLabel: function() {
            var tot = this.summaryObj.totalDonors;
            if (!tot) {
                return "0%";
            }
            return Math.round((this.summaryObj.pairedDonors / tot) * 1000) / 10 + "%";
        },
        droppedDonorsTotal: function() {
            return (this.summaryObj.droppedNoBaseline || 0) + (this.summaryObj.droppedNoTarget || 0);
        },
        duplicatesOrDroppedTotal: function() {
            return (this.summaryObj.duplicatePairsCollapsed || 0) + this.droppedDonorsTotal;
        },
        droppedBreakdownLabel: function() {
            var noBase = this.summaryObj.droppedNoBaseline || 0;
            var noTarg = this.summaryObj.droppedNoTarget || 0;
            if (noBase === 0 && noTarg === 0) {
                return this.$t("components.LongitudinalDeltaWorkbench.kpi.no_donors_excluded");
            }
            var parts = [];
            if (noBase > 0) {
                parts.push(this.$t("components.LongitudinalDeltaWorkbench.kpi.dropped_no_baseline", { count: noBase }));
            }
            if (noTarg > 0) {
                var targKey = this.previewData && this.previewData.transformMode === "slope"
                    ? "components.LongitudinalDeltaWorkbench.kpi.dropped_min_visits"
                    : "components.LongitudinalDeltaWorkbench.kpi.dropped_no_target";
                parts.push(this.$t(targKey, { count: noTarg }));
            }
            return parts.join(" · ");
        },
        previewWarnings: function() {
            if (!this.previewData) {
                return [];
            }
            return asArray(this.previewData.warnings).filter(function(w) {
                return typeof w === "string" && w.trim().length > 0;
            });
        },
        trajectoriesList: function() {
            if (!this.previewData || !Array.isArray(this.previewData.trajectories)) {
                return [];
            }
            return this.previewData.trajectories;
        },
        currentTrajectory: function() {
            var list = this.trajectoriesList;
            if (list.length === 0) {
                return null;
            }
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].feature === this.activeFeature) {
                    return list[i];
                }
            }
            return list[0];
        },
        publicationImgSrc: function() {
            if (this.publicationBlobUrl) {
                return this.publicationBlobUrl;
            }
            if (!this.previewData) {
                return "";
            }
            if (typeof this.previewData.plotSvg === "string" && isValidPlotPayload(this.previewData.plotSvg)) {
                return buildDataUri(this.previewData.plotSvg, "image/svg+xml");
            }
            if (typeof this.previewData.plotPng === "string" && isValidPlotPayload(this.previewData.plotPng)) {
                return buildDataUri(this.previewData.plotPng, "image/png");
            }
            return "";
        },
        canExportCurrentChart: function() {
            if (!this.previewData) {
                return false;
            }
            if (this.viewMode === "publication") {
                return Boolean(
                    this.publicationBlobUrl ||
                    this.publicationHasSvg ||
                    isValidPlotPayload(this.previewData.plotSvg) ||
                    isValidPlotPayload(this.previewData.plotPng)
                );
            }
            return Boolean(this.currentTrajectory);
        },
        currentFigureSignature: function() {
            if (!this.previewData) {
                return "";
            }
            var mode = this.viewMode;
            var feat = mode === "publication"
                ? "panel"
                : (this.currentTrajectory ? this.currentTrajectory.feature : "");
            return [
                "longitudinal",
                String(this.fileId),
                this.subjectColumn,
                this.timeColumn,
                this.previewData.transformMode || this.transformMode,
                mode,
                feat
            ].join("|");
        },
        isCurrentPinned: function() {
            var tick = this.figurePackTick;
            if (tick < 0 || !this.currentFigureSignature) {
                return false;
            }
            return isFigurePinned(this.currentFigureSignature);
        },
        featureStatsList: function() {
            if (!this.previewData || !Array.isArray(this.previewData.featureStats)) {
                return [];
            }
            return this.previewData.featureStats;
        },
        filteredStats: function() {
            var q = String(this.tableSearch || "").trim().toLowerCase();
            var rows = this.featureStatsList.slice();
            if (q) {
                rows = rows.filter(function(r) {
                    var feat = String(r.feature || "").toLowerCase();
                    var targ = String(r.targetLevel || "").toLowerCase();
                    var cont = String(r.contrast || "").toLowerCase();
                    return feat.indexOf(q) !== -1 || targ.indexOf(q) !== -1 || cont.indexOf(q) !== -1;
                });
            }
            var prop = this.sortProp;
            var dir = this.sortOrder === "descending" ? -1 : 1;
            if (prop) {
                rows.sort(function(a, b) {
                    var va = a ? a[prop] : null;
                    var vb = b ? b[prop] : null;
                    if (prop === "feature" || prop === "targetLevel") {
                        return String(va || "").localeCompare(String(vb || "")) * dir;
                    }
                    var na = toFiniteNumber(va);
                    var nb = toFiniteNumber(vb);
                    if (na === null && nb === null) {
                        return 0;
                    }
                    if (na === null) {
                        return 1;
                    }
                    if (nb === null) {
                        return -1;
                    }
                    if (na === nb) {
                        return 0;
                    }
                    return (na < nb ? -1 : 1) * dir;
                });
            }
            return rows;
        },
        pagedStats: function() {
            var start = (this.currentPage - 1) * this.pageSize;
            return this.filteredStats.slice(start, start + this.pageSize);
        }
    },
    watch: {
        fileId: function(newVal, oldVal) {
            if (newVal !== oldVal) {
                this.resetAllState();
                this.applyInitialOrSuggestedColumns(true);
            }
        },
        columns: function() {
            if (!this.userTouchedKeys) {
                this.applyInitialOrSuggestedColumns(false);
            }
        },
        initialSubjectColumn: function(val) {
            if (val && val !== this.subjectColumn && !this.userTouchedKeys) {
                this.subjectColumn = val;
                this.maybeInspectLevels();
            }
        },
        initialTimeColumn: function(val) {
            if (val && val !== this.timeColumn && !this.userTouchedKeys) {
                this.timeColumn = val;
                this.maybeInspectLevels();
            }
        },
        initialOutcomeColumn: function(val) {
            if (val && !this.outcomeColumn && val !== this.subjectColumn && val !== this.timeColumn) {
                this.outcomeColumn = val;
            }
        },
        viewMode: function(nextMode) {
            var self = this;
            if (nextMode === "interactive") {
                this.disposeChart();
                this.$nextTick(function() {
                    self.renderTrajectoryChart();
                });
            } else {
                this.disposeChart();
            }
        }
    },
    created: function() {
        this._blobRegistry = createBlobRegistry();
        this._renderEpoch = 0;
        this._chartInst = null;
        this._lastChartOption = null;
        this._resizeTimer = null;
        this._levelsReqSeq = 0;
        this._previewReqSeq = 0;
        this._isDestroyed = false;
        var self = this;
        this._unsubFigurePack = subscribeFigurePack(function() {
            self.figurePackTick += 1;
        });
        this.applyInitialOrSuggestedColumns(true);
    },
    mounted: function() {
        window.addEventListener("resize", this.handleWindowResize);
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        this._renderEpoch += 1;
        window.removeEventListener("resize", this.handleWindowResize);
        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (typeof this._unsubFigurePack === "function") {
            this._unsubFigurePack();
            this._unsubFigurePack = null;
        }
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        this.disposeChart();
    },
    methods: {
        clearPublicationBlob: function() {
            this._renderEpoch += 1;
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this.publicationBlobUrl = "";
            this.publicationSvgHash = "";
            this.publicationHasSvg = false;
        },
        resolvePreviewMedia: function(data) {
            var self = this;
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();
            if (!data || typeof data !== "object") {
                this.clearPublicationBlob();
                return;
            }
            resolvePlotMediaSlot(data.plotPng, data.plotSvg, nextRegistry)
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
        resetAllState: function() {
            this.userTouchedKeys = false;
            this.subjectColumn = "";
            this.timeColumn = "";
            this.outcomeColumn = "";
            this.baselineLevel = "";
            this.targetLevels = [];
            this.levelsInfo = null;
            this.timeLevels = [];
            this.timeLevelCounts = {};
            this.suggestedNumericColumns = [];
            this.previewData = null;
            this.clearPublicationBlob();
            this.activeFeature = "";
            this.hiddenGroups = {};
            this.savedBanner = "";
            this.errorMessage = "";
            this.tableSearch = "";
            this.currentPage = 1;
            this.resetAdvancedOptions();
            this.disposeChart();
        },
        resetAdvancedOptions: function() {
            this.featureColumns = [];
            this.carryMetadataColumns = [];
            this.pseudocountMode = "auto_half_min";
            this.pseudocountValue = 1;
            this.minTimepoints = 3;
            this.slopeTimeDraft = {};
        },
        findColumnValue: function(candidate) {
            if (!candidate || typeof candidate !== "string") {
                return "";
            }
            var target = candidate.trim();
            if (!target) {
                return "";
            }
            var cols = this.normalizedColumns;
            for (var i = 0; i < cols.length; i++) {
                if (cols[i].value === target || cols[i].remapped === target) {
                    return cols[i].value;
                }
            }
            return "";
        },
        applyInitialOrSuggestedColumns: function(forceInspect) {
            var cols = this.normalizedColumns;
            var prevSubj = this.subjectColumn;
            var prevTime = this.timeColumn;

            if (!this.subjectColumn && this.initialSubjectColumn) {
                this.subjectColumn = this.findColumnValue(this.initialSubjectColumn) || this.initialSubjectColumn;
            }
            if (!this.subjectColumn && cols.length > 0) {
                var repeatMatch = "";
                var fallbackMatch = "";
                for (var i = 0; i < cols.length; i++) {
                    var c = cols[i];
                    if (c.value === this.timeColumn) {
                        continue;
                    }
                    if (!SUBJECT_REGEX.test(c.label)) {
                        continue;
                    }
                    var hasEnough = c.unique === null || c.unique >= 2;
                    if (!hasEnough) {
                        continue;
                    }
                    if (c.nonNa !== null && c.unique !== null && c.nonNa > c.unique) {
                        repeatMatch = c.value;
                        break;
                    }
                    if (!fallbackMatch) {
                        fallbackMatch = c.value;
                    }
                }
                this.subjectColumn = repeatMatch || fallbackMatch;
            }

            if (!this.timeColumn && this.initialTimeColumn) {
                this.timeColumn = this.findColumnValue(this.initialTimeColumn) || this.initialTimeColumn;
            }
            if (!this.timeColumn && cols.length > 0) {
                for (var j = 0; j < cols.length; j++) {
                    var tc = cols[j];
                    if (tc.value === this.subjectColumn) {
                        continue;
                    }
                    if (!TIME_REGEX.test(tc.label)) {
                        continue;
                    }
                    if (tc.unique !== null && (tc.unique < 2 || tc.unique > 20)) {
                        continue;
                    }
                    this.timeColumn = tc.value;
                    break;
                }
            }

            if (!this.outcomeColumn && this.initialOutcomeColumn) {
                var resolvedOut = this.findColumnValue(this.initialOutcomeColumn) || this.initialOutcomeColumn;
                if (resolvedOut !== this.subjectColumn && resolvedOut !== this.timeColumn) {
                    this.outcomeColumn = resolvedOut;
                }
            }

            if (forceInspect || this.subjectColumn !== prevSubj || this.timeColumn !== prevTime) {
                this.maybeInspectLevels();
            }
        },
        handleKeyColumnChange: function() {
            this.userTouchedKeys = true;
            if (this.outcomeColumn && (this.outcomeColumn === this.subjectColumn || this.outcomeColumn === this.timeColumn)) {
                this.outcomeColumn = "";
            }
            this.baselineLevel = "";
            this.targetLevels = [];
            this.timeLevels = [];
            this.timeLevelCounts = {};
            this.levelsInfo = null;
            this.suggestedNumericColumns = [];
            this.slopeTimeDraft = {};
            this.errorMessage = "";
            this.savedBanner = "";
            this.maybeInspectLevels();
        },
        handleBaselineChange: function() {
            var base = this.baselineLevel;
            var filtered = this.targetLevels.filter(function(lvl) {
                return lvl !== base;
            });
            if (filtered.length === 0) {
                filtered = this.timeLevels.filter(function(lvl) {
                    return lvl !== base;
                });
            }
            this.targetLevels = filtered;
        },
        getTransformLabel: function(mode) {
            var key = TRANSFORM_LABEL_KEYS[mode];
            return key ? String(this.$t(key)) : String(mode || "");
        },
        formatLevelLabel: function(lvl) {
            var count = this.timeLevelCounts && Object.prototype.hasOwnProperty.call(this.timeLevelCounts, lvl)
                ? this.timeLevelCounts[lvl]
                : null;
            return count !== null
                ? this.$t("components.LongitudinalDeltaWorkbench.fields.level_with_count", { level: lvl, count: count })
                : lvl;
        },
        maybeInspectLevels: function() {
            if (!this.fileId || !this.subjectColumn || !this.timeColumn || this.subjectColumn === this.timeColumn) {
                return;
            }
            var self = this;
            this._levelsReqSeq += 1;
            var reqId = this._levelsReqSeq;
            this.levelsLoading = true;
            this.errorMessage = "";

            previewLongitudinalDelta(
                {
                    selectedFileID: this.fileId,
                    subjectColumn: this.subjectColumn,
                    timeColumn: this.timeColumn,
                    action: "levels"
                },
                { silentError: true }
            )
                .then(function(resp) {
                    if (self._isDestroyed || reqId !== self._levelsReqSeq) {
                        return;
                    }
                    self.levelsLoading = false;
                    var body = resp && resp.data ? resp.data : null;
                    if (!body || body.success !== true || !body.message) {
                        self.errorMessage = body && typeof body.message === "string"
                            ? body.message
                            : self.$t("components.LongitudinalDeltaWorkbench.messages.inspect_levels_error");
                        return;
                    }
                    var info = body.message;
                    var lvls = asArray(info.timeLevels).map(function(x) {
                        return String(x);
                    });
                    self.levelsInfo = info;
                    self.timeLevels = lvls;
                    self.timeLevelCounts = info.timeLevelCounts && typeof info.timeLevelCounts === "object"
                        ? info.timeLevelCounts
                        : {};
                    self.suggestedNumericColumns = asArray(info.suggestedNumericColumns).map(function(x) {
                        return String(x);
                    });
                    var base = info.suggestedBaseline && lvls.indexOf(String(info.suggestedBaseline)) !== -1
                        ? String(info.suggestedBaseline)
                        : (lvls.length > 0 ? lvls[0] : "");
                    self.baselineLevel = base;
                    var suggestedTargets = asArray(info.suggestedTargetLevels)
                        .map(function(x) {
                            return String(x);
                        })
                        .filter(function(x) {
                            return x !== base && lvls.indexOf(x) !== -1;
                        });
                    self.targetLevels = suggestedTargets.length > 0
                        ? suggestedTargets
                        : lvls.filter(function(x) {
                            return x !== base;
                        });
                    var draft = {};
                    for (var i = 0; i < lvls.length; i++) {
                        draft[lvls[i]] = "";
                    }
                    self.slopeTimeDraft = draft;
                })
                .catch(function(err) {
                    if (self._isDestroyed || reqId !== self._levelsReqSeq) {
                        return;
                    }
                    self.levelsLoading = false;
                    self.errorMessage = extractApiError(err, self.$t("components.LongitudinalDeltaWorkbench.messages.inspect_levels_failed"));
                });
        },
        buildSlopeTimeMap: function() {
            if (this.transformMode !== "slope") {
                return null;
            }
            var map = {};
            var count = 0;
            for (var i = 0; i < this.selectedSlopeLevels.length; i++) {
                var lvl = this.selectedSlopeLevels[i];
                var parsed = toFiniteNumber(this.slopeTimeDraft[lvl]);
                if (parsed !== null) {
                    map[lvl] = parsed;
                    count += 1;
                }
            }
            return count > 0 ? map : null;
        },
        buildRequestPayload: function(previewFeatures) {
            var payload = {
                selectedFileID: this.fileId,
                subjectColumn: this.subjectColumn,
                timeColumn: this.timeColumn,
                baselineLevel: this.baselineLevel,
                targetLevels: this.targetLevels.slice(),
                transformMode: this.transformMode,
                outputLayout: this.transformMode === "slope" ? "wide_per_donor" : this.outputLayout,
                aggregateDuplicates: this.aggregateDuplicates,
                outcomeColumn: this.outcomeColumn || null,
                featureColumns: this.featureColumns.slice(),
                carryMetadataColumns: this.carryMetadataColumns.slice(),
                pseudocountMode: this.pseudocountMode,
                pseudocountValue: toFiniteNumber(this.pseudocountValue) || 1,
                minTimepoints: this.minTimepoints
            };
            var slopeMap = this.buildSlopeTimeMap();
            if (slopeMap) {
                payload.slopeTimeMap = slopeMap;
            }
            if (Array.isArray(previewFeatures) && previewFeatures.length > 0) {
                payload.previewFeatures = previewFeatures.slice(0, 6);
            }
            return payload;
        },
        runPreview: function(previewFeatures, focusFeature) {
            if (!this.canRunAnalysis) {
                return;
            }
            var self = this;
            var isFeatureSwap = Boolean(focusFeature);
            this._previewReqSeq += 1;
            var reqId = this._previewReqSeq;
            if (isFeatureSwap) {
                this.featureLoading = true;
            } else {
                this.previewLoading = true;
                this.errorMessage = "";
            }
            var payload = this.buildRequestPayload(previewFeatures);
            payload.action = "preview";

            previewLongitudinalDelta(payload, { silentError: true })
                .then(function(resp) {
                    if (self._isDestroyed || reqId !== self._previewReqSeq) {
                        return;
                    }
                    self.previewLoading = false;
                    self.featureLoading = false;
                    var body = resp && resp.data ? resp.data : null;
                    if (!body || body.success !== true || !body.message) {
                        self.errorMessage = body && typeof body.message === "string"
                            ? body.message
                            : self.$t("components.LongitudinalDeltaWorkbench.messages.preview_error");
                        return;
                    }
                    var data = body.message;
                    self.previewData = data;
                    self.resolvePreviewMedia(data);
                    self.hiddenGroups = {};
                    var trajs = Array.isArray(data.trajectories) ? data.trajectories : [];
                    if (focusFeature) {
                        self.activeFeature = focusFeature;
                    } else if (trajs.length > 0) {
                        var keepActive = false;
                        for (var i = 0; i < trajs.length; i++) {
                            if (trajs[i] && trajs[i].feature === self.activeFeature) {
                                keepActive = true;
                                break;
                            }
                        }
                        if (!keepActive) {
                            self.activeFeature = trajs[0].feature;
                        }
                    } else {
                        self.activeFeature = "";
                    }
                    if (!isFeatureSwap) {
                        self.currentPage = 1;
                    }
                    if (self.viewMode === "interactive") {
                        self.$nextTick(function() {
                            self.renderTrajectoryChart();
                        });
                    }
                })
                .catch(function(err) {
                    if (self._isDestroyed || reqId !== self._previewReqSeq) {
                        return;
                    }
                    self.previewLoading = false;
                    self.featureLoading = false;
                    self.errorMessage = extractApiError(err, self.$t("components.LongitudinalDeltaWorkbench.messages.preview_failed"));
                });
        },
        handleActiveFeatureChange: function() {
            this.hiddenGroups = {};
            this.renderTrajectoryChart();
        },
        handleStatRowClick: function(row) {
            if (!row || !row.feature) {
                return;
            }
            var feat = row.feature;
            var loaded = this.trajectoriesList;
            var found = false;
            var keep = [feat];
            for (var i = 0; i < loaded.length; i++) {
                if (loaded[i] && loaded[i].feature === feat) {
                    found = true;
                } else if (loaded[i] && loaded[i].feature && keep.length < 6) {
                    keep.push(loaded[i].feature);
                }
            }
            if (found) {
                this.activeFeature = feat;
                this.hiddenGroups = {};
                if (this.viewMode !== "interactive") {
                    this.viewMode = "interactive";
                } else {
                    this.renderTrajectoryChart();
                }
                return;
            }
            this.viewMode = "interactive";
            this.runPreview(keep, feat);
        },
        handleSortChange: function(info) {
            if (!info || !info.prop || !info.order) {
                this.sortProp = "wilcoxQ";
                this.sortOrder = "ascending";
            } else {
                this.sortProp = info.prop;
                this.sortOrder = info.order;
            }
            this.currentPage = 1;
        },
        buildTrajectoryOption: function(traj, isForExport) {
            var self = this;
            var defaultGroupLabel = String(this.$t("globals.common.all"));
            var levels = asArray(traj.timeLevels).map(function(x) {
                return String(x);
            });
            var donors = Array.isArray(traj.donors) ? traj.donors : [];
            var summaries = Array.isArray(traj.groupSummary) ? traj.groupSummary : [];

            var groupOrder = [];
            var groupSeen = Object.create(null);
            var summaryMap = Object.create(null);
            for (var s = 0; s < summaries.length; s++) {
                var item = summaries[s];
                if (!item) {
                    continue;
                }
                var gName = String(item.group || defaultGroupLabel);
                if (!groupSeen[gName]) {
                    groupSeen[gName] = true;
                    groupOrder.push(gName);
                    summaryMap[gName] = Object.create(null);
                }
                summaryMap[gName][String(item.timeLevel)] = item;
            }
            if (groupOrder.length === 0) {
                for (var d0 = 0; d0 < donors.length; d0++) {
                    var dg0 = String((donors[d0] && donors[d0].group) || defaultGroupLabel);
                    if (!groupSeen[dg0]) {
                        groupSeen[dg0] = true;
                        groupOrder.push(dg0);
                        summaryMap[dg0] = Object.create(null);
                    }
                }
            }

            var colorByGroup = Object.create(null);
            for (var gi = 0; gi < groupOrder.length; gi++) {
                colorByGroup[groupOrder[gi]] = PANDORA_PALETTE[gi % PANDORA_PALETTE.length];
            }

            var hidden = this.hiddenGroups || {};
            var series = [];
            var seriesMeta = [];
            var minVal = Infinity;
            var maxVal = -Infinity;

            function trackVal(v) {
                if (v !== null && isFinite(v)) {
                    if (v < minVal) {
                        minVal = v;
                    }
                    if (v > maxVal) {
                        maxVal = v;
                    }
                }
            }

            for (var g = 0; g < groupOrder.length; g++) {
                var grp = groupOrder[g];
                var isVisible = hidden[grp] !== false;
                var grpColor = colorByGroup[grp];
                var q25Arr = [];
                var bandArr = [];

                for (var li = 0; li < levels.length; li++) {
                    var lvl = levels[li];
                    var rec = summaryMap[grp] ? summaryMap[grp][lvl] : null;
                    var q25 = rec ? toFiniteNumber(rec.q25) : null;
                    var q75 = rec ? toFiniteNumber(rec.q75) : null;
                    if (isVisible && q25 !== null && q75 !== null && q75 >= q25) {
                        q25Arr.push(q25);
                        bandArr.push(q75 - q25);
                        trackVal(q25);
                        trackVal(q75);
                    } else {
                        q25Arr.push(null);
                        bandArr.push(null);
                    }
                }

                var stackId = "iqr_band_" + g;
                series.push({
                    name: "__iqr_base_" + g,
                    type: "line",
                    stack: stackId,
                    stackStrategy: "all",
                    data: isVisible ? q25Arr : [],
                    lineStyle: { opacity: 0 },
                    itemStyle: { opacity: 0 },
                    showSymbol: false,
                    smooth: false,
                    silent: true,
                    legendHoverLink: false,
                    tooltip: { show: false },
                    z: 1
                });
                seriesMeta.push(null);

                series.push({
                    name: "__iqr_span_" + g,
                    type: "line",
                    stack: stackId,
                    stackStrategy: "all",
                    data: isVisible ? bandArr : [],
                    lineStyle: { opacity: 0 },
                    itemStyle: { opacity: 0 },
                    areaStyle: { color: hexToRgba(grpColor, 0.16) },
                    showSymbol: false,
                    smooth: false,
                    silent: true,
                    legendHoverLink: false,
                    tooltip: { show: false },
                    z: 1
                });
                seriesMeta.push(null);

                if (this.showDonorCurves && isVisible) {
                    var donorOpacity = donors.length > 120 ? 0.18 : (donors.length > 50 ? 0.28 : 0.38);
                    for (var di = 0; di < donors.length; di++) {
                        var dn = donors[di];
                        if (!dn || String(dn.group || defaultGroupLabel) !== grp) {
                            continue;
                        }
                        var rawVals = asArray(dn.values);
                        var cleanVals = [];
                        for (var vi = 0; vi < levels.length; vi++) {
                            var fv = toFiniteNumber(rawVals[vi]);
                            cleanVals.push(fv);
                            trackVal(fv);
                        }
                        series.push({
                            name: "__donor_" + g + "_" + di,
                            type: "line",
                            data: cleanVals,
                            smooth: false,
                            showSymbol: donors.length <= 45,
                            symbol: "circle",
                            symbolSize: 4,
                            connectNulls: false,
                            lineStyle: {
                                color: grpColor,
                                width: 1.15,
                                opacity: donorOpacity
                            },
                            itemStyle: {
                                color: grpColor,
                                opacity: Math.min(0.85, donorOpacity + 0.25)
                            },
                            emphasis: {
                                focus: "series",
                                lineStyle: {
                                    width: 2.6,
                                    opacity: 0.96
                                }
                            },
                            triggerLineEvent: true,
                            z: 2
                        });
                        seriesMeta.push({
                            kind: "donor",
                            donorId: String(dn.donorId || self.$t("components.LongitudinalDeltaWorkbench.chart.donor_fallback", { index: di + 1 })),
                            group: grp,
                            color: grpColor,
                            values: cleanVals
                        });
                    }
                }
            }

            for (var gm = 0; gm < groupOrder.length; gm++) {
                var mGrp = groupOrder[gm];
                var mColor = colorByGroup[mGrp];
                var mVisible = hidden[mGrp] !== false;
                var medArr = [];
                var metaRows = [];
                for (var ml = 0; ml < levels.length; ml++) {
                    var mLvl = levels[ml];
                    var mRec = summaryMap[mGrp] ? summaryMap[mGrp][mLvl] : null;
                    var mv = mRec ? toFiniteNumber(mRec.median) : null;
                    medArr.push(mv);
                    if (mVisible) {
                        trackVal(mv);
                    }
                    metaRows.push({
                        level: mLvl,
                        n: mRec && typeof mRec.n === "number" ? mRec.n : 0,
                        median: mv,
                        q25: mRec ? toFiniteNumber(mRec.q25) : null,
                        q75: mRec ? toFiniteNumber(mRec.q75) : null
                    });
                }
                series.push({
                    name: mGrp,
                    type: "line",
                    data: medArr,
                    smooth: false,
                    showSymbol: true,
                    symbol: "circle",
                    symbolSize: 7,
                    connectNulls: false,
                    lineStyle: {
                        color: mColor,
                        width: 3
                    },
                    itemStyle: {
                        color: mColor,
                        borderColor: "#ffffff",
                        borderWidth: 1.5
                    },
                    emphasis: {
                        focus: "series",
                        lineStyle: {
                            width: 3.8
                        }
                    },
                    z: 5
                });
                seriesMeta.push({
                    kind: "median",
                    group: mGrp,
                    color: mColor,
                    rows: metaRows
                });
            }

            var yMin;
            var yMax;
            if (isFinite(minVal) && isFinite(maxVal)) {
                var span = maxVal - minVal;
                var pad = span > 0 ? span * 0.08 : (Math.abs(minVal) > 0 ? Math.abs(minVal) * 0.1 : 1);
                yMin = Number((minVal - pad).toPrecision(5));
                yMax = Number((maxVal + pad).toPrecision(5));
            }

            var legendSelected = {};
            for (var lg = 0; lg < groupOrder.length; lg++) {
                legendSelected[groupOrder[lg]] = hidden[groupOrder[lg]] !== false;
            }

            var showLegend = groupOrder.length > 1 || (groupOrder.length === 1 && groupOrder[0] !== defaultGroupLabel);
            var yLabel = String(traj.feature || this.$t("components.LongitudinalDeltaWorkbench.chart.default_y_label"));
            if (yLabel.length > 32) {
                yLabel = yLabel.substring(0, 29) + "...";
            }

            var option = {
                backgroundColor: "#ffffff",
                animation: !isForExport && donors.length <= 120,
                animationDuration: 280,
                grid: {
                    top: isForExport ? 46 : 22,
                    right: 26,
                    bottom: showLegend ? 62 : 42,
                    left: 72
                },
                legend: {
                    show: showLegend,
                    bottom: 6,
                    type: "scroll",
                    data: groupOrder,
                    selected: legendSelected,
                    textStyle: {
                        color: "#334155",
                        fontSize: 12
                    }
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: {
                        color: "#f8fafc",
                        fontSize: 12
                    },
                    formatter: function(params) {
                        var meta = params && typeof params.seriesIndex === "number" ? seriesMeta[params.seriesIndex] : null;
                        if (!meta) {
                            return "";
                        }
                        var dot = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:' +
                            escapeHtml(meta.color) + ';"></span>';
                        var lines = [];
                        if (meta.kind === "donor") {
                            lines.push('<div style="font-weight:600;margin-bottom:3px;">' + dot + escapeHtml(self.$t("components.LongitudinalDeltaWorkbench.chart.tooltip_donor", { id: meta.donorId })) + "</div>");
                            lines.push('<div style="color:#cbd5e1;font-size:11px;margin-bottom:4px;">' + escapeHtml(self.$t("components.LongitudinalDeltaWorkbench.chart.tooltip_group", { group: meta.group })) + "</div>");
                            for (var i = 0; i < levels.length; i++) {
                                var isCur = params.dataIndex === i;
                                var rowStyle = isCur ? "font-weight:700;color:#ffffff;" : "color:#e2e8f0;";
                                lines.push(
                                    '<div style="display:flex;justify-content:space-between;gap:14px;' + rowStyle + '"><span>' +
                                    escapeHtml(levels[i]) + '</span><span style="font-variant-numeric:tabular-nums;">' +
                                    escapeHtml(formatNumberText(meta.values[i], 4)) + "</span></div>"
                                );
                            }
                            return lines.join("");
                        }
                        lines.push('<div style="font-weight:600;margin-bottom:4px;">' + dot + escapeHtml(self.$t("components.LongitudinalDeltaWorkbench.chart.tooltip_median_iqr", { group: meta.group })) + "</div>");
                        for (var r = 0; r < meta.rows.length; r++) {
                            var mr = meta.rows[r];
                            var activeRow = params.dataIndex === r;
                            var st = activeRow ? "font-weight:700;color:#ffffff;" : "color:#e2e8f0;";
                            var rowText = formatNumberText(mr.median, 3) +
                                " [" + formatNumberText(mr.q25, 3) + ", " + formatNumberText(mr.q75, 3) + "] " +
                                self.$t("components.LongitudinalDeltaWorkbench.chart.tooltip_n", { count: mr.n });
                            lines.push(
                                '<div style="display:flex;justify-content:space-between;gap:14px;' + st + '"><span>' +
                                escapeHtml(mr.level) + '</span><span style="font-variant-numeric:tabular-nums;">' +
                                escapeHtml(rowText) + "</span></div>"
                            );
                        }
                        return lines.join("");
                    }
                },
                xAxis: {
                    type: "category",
                    boundaryGap: levels.length <= 2,
                    data: levels,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisTick: { alignWithLabel: true },
                    axisLabel: {
                        color: "#334155",
                        fontSize: 12,
                        interval: 0,
                        rotate: levels.length > 6 ? 24 : 0
                    }
                },
                yAxis: {
                    type: "value",
                    scale: true,
                    min: yMin,
                    max: yMax,
                    name: yLabel,
                    nameLocation: "middle",
                    nameGap: 48,
                    nameTextStyle: {
                        color: "#334155",
                        fontWeight: 600,
                        fontSize: 12
                    },
                    axisLine: { show: false },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }},
                    axisLabel: {
                        color: "#475569",
                        fontSize: 11
                    }
                },
                series: series
            };

            if (isForExport) {
                var modeKey = this.previewData && this.previewData.transformMode ? this.previewData.transformMode : this.transformMode;
                var modeLbl = this.getTransformLabel(modeKey);
                option.title = {
                    text: String(traj.feature || this.$t("components.LongitudinalDeltaWorkbench.chart.export_title_fallback")),
                    subtext: this.$t("components.LongitudinalDeltaWorkbench.chart.export_subtext", {
                        mode: modeLbl,
                        baseline: this.previewData ? this.previewData.baselineLevel : this.baselineLevel
                    }),
                    left: "center",
                    top: 4,
                    textStyle: { fontSize: 14, fontWeight: 600, color: "#0f172a" },
                    subtextStyle: { fontSize: 11, color: "#64748b" }
                };
            }
            return option;
        },
        renderTrajectoryChart: function() {
            if (this._isDestroyed || this.viewMode !== "interactive" || !this.currentTrajectory) {
                return;
            }
            var el = this.$refs.trajectoryChart;
            if (!el) {
                return;
            }
            var self = this;
            if (!this._chartInst || (typeof this._chartInst.isDisposed === "function" && this._chartInst.isDisposed())) {
                this._chartInst = echarts.init(el);
                this._chartInst.on("legendselectchanged", function(evt) {
                    if (evt && evt.selected) {
                        self.hiddenGroups = Object.assign({}, evt.selected);
                        self.renderTrajectoryChart();
                    }
                });
            }
            var option = this.buildTrajectoryOption(this.currentTrajectory, false);
            this._lastChartOption = option;
            this._chartInst.setOption(option, true);
            this._chartInst.resize();
        },
        disposeChart: function() {
            if (this._chartInst) {
                try {
                    if (typeof this._chartInst.isDisposed !== "function" || !this._chartInst.isDisposed()) {
                        this._chartInst.dispose();
                    }
                } catch (e) {
                    // Ignore chart dispose errors
                }
                this._chartInst = null;
            }
            this._lastChartOption = null;
        },
        resizeCharts: function() {
            if (this._chartInst && (typeof this._chartInst.isDisposed !== "function" || !this._chartInst.isDisposed())) {
                this._chartInst.resize();
            }
        },
        handleWindowResize: function() {
            var self = this;
            if (this._resizeTimer) {
                clearTimeout(this._resizeTimer);
            }
            this._resizeTimer = setTimeout(function() {
                self.resizeCharts();
            }, 120);
        },
        buildExportSvgText: function() {
            if (!this.currentTrajectory) {
                return "";
            }
            var opt = this.buildTrajectoryOption(this.currentTrajectory, true);
            return renderEchartsOptionToSvg(echarts, opt, 980, 520);
        },
        downloadCurrentSvg: function() {
            if (!this.canExportCurrentChart) {
                return;
            }
            var self = this;
            var mode = this.previewData && this.previewData.transformMode ? this.previewData.transformMode : this.transformMode;
            if (this.viewMode === "publication" && this.previewData && (this.publicationSvgHash || this.previewData.plotSvg)) {
                var svgTarget = this.publicationSvgHash || this.previewData.plotSvg;
                downloadPlotSvgAsset(svgTarget, "longitudinal_" + sanitizeFileSlug(mode) + "_panel.svg").then(function(ok) {
                    if (!ok && !self._isDestroyed) {
                        self.$message.warning(self.$t("components.LongitudinalDeltaWorkbench.messages.svg_export_warning"));
                    }
                });
                return;
            }
            var featSlug = this.currentTrajectory ? sanitizeFileSlug(this.currentTrajectory.feature) : "trajectory";
            var svgText = this.buildExportSvgText();
            if (!svgText) {
                this.$message.warning(this.$t("components.LongitudinalDeltaWorkbench.messages.svg_export_warning"));
                return;
            }
            downloadTextBlob(svgText, "longitudinal_" + featSlug + "_" + sanitizeFileSlug(mode) + ".svg", "image/svg+xml;charset=utf-8");
        },
        togglePinCurrentChart: function() {
            if (!this.canExportCurrentChart) {
                return;
            }
            var self = this;
            var mode = this.previewData && this.previewData.transformMode ? this.previewData.transformMode : this.transformMode;
            var modeLbl = this.getTransformLabel(mode);
            var isPub = this.viewMode === "publication";
            var featName = this.currentTrajectory ? this.currentTrajectory.feature : this.$t("components.LongitudinalDeltaWorkbench.chart.panel_fallback");
            var pairedCount = this.summaryObj.pairedDonors;
            var pinSubtitle = this.fileName
                ? this.$tc("components.LongitudinalDeltaWorkbench.chart.pin_subtitle_with_file", pairedCount, { file: this.fileName, count: pairedCount })
                : this.$tc("components.LongitudinalDeltaWorkbench.chart.pin_subtitle", pairedCount, { count: pairedCount });
            var payload = {
                signature: this.currentFigureSignature,
                stage: "discovery",
                title: isPub
                    ? this.$t("components.LongitudinalDeltaWorkbench.chart.pin_title_pub", { mode: modeLbl })
                    : this.$t("components.LongitudinalDeltaWorkbench.chart.pin_title_feature", { feature: featName }),
                subtitle: pinSubtitle,
                slug: "longitudinal_" + sanitizeFileSlug(isPub ? mode : featName),
                caption: this.$t("components.LongitudinalDeltaWorkbench.chart.pin_caption", {
                    mode: modeLbl,
                    baseline: this.previewData.baselineLevel || this.baselineLevel
                })
            };
            var preparePromise;
            if (!this.isCurrentPinned) {
                if (isPub) {
                    var svgTask = this.publicationSvgHash
                        ? fetchPlotAssetSvgText(this.publicationSvgHash).then(function(txt) {
                              if (txt) {
                                  payload.svgText = txt;
                              }
                          })
                        : Promise.resolve().then(function() {
                              if (typeof self.previewData.plotSvg === "string" && self.previewData.plotSvg) {
                                  payload.svgBase64 = self.previewData.plotSvg;
                              }
                          });
                    var pngTask = this.publicationBlobUrl
                        ? readRegisteredBlobAsBase64(this.publicationBlobUrl).then(function(b64) {
                              if (b64) {
                                  payload.pngBase64 = b64;
                              }
                          })
                        : Promise.resolve().then(function() {
                              if (typeof self.previewData.plotPng === "string" && self.previewData.plotPng) {
                                  payload.pngBase64 = self.previewData.plotPng;
                              }
                          });
                    preparePromise = Promise.all([svgTask, pngTask]);
                } else {
                    payload.svgText = this.buildExportSvgText();
                    preparePromise = Promise.resolve();
                }
            } else {
                preparePromise = Promise.resolve();
            }
            preparePromise
                .then(function() {
                    return togglePinFigure(payload);
                })
                .then(function(res) {
                    self.figurePackTick += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("components.LongitudinalDeltaWorkbench.messages.pinned_success"));
                    } else {
                        self.$message.info(self.$t("components.LongitudinalDeltaWorkbench.messages.unpinned_info"));
                    }
                })
                .catch(function(err) {
                    self.$message.error(extractApiError(err, self.$t("components.LongitudinalDeltaWorkbench.messages.pin_update_error")));
                });
        },
        saveDeltaCsv: function(openInSimon) {
            if (!this.canRunAnalysis || this.saveLoading) {
                return;
            }
            var self = this;
            this.saveLoading = true;
            this.saveTarget = openInSimon ? "simon" : "workspace";
            this.errorMessage = "";
            this.savedBanner = "";
            var generatedMeta = null;

            generateLongitudinalDeltaCsv(this.buildRequestPayload([]), { silentError: true })
                .then(function(resp) {
                    var body = resp && resp.data ? resp.data : null;
                    if (!body || body.success !== true || !body.message || !body.message.objectHash) {
                        throw new Error(body && typeof body.message === "string" ? body.message : self.$t("components.LongitudinalDeltaWorkbench.messages.generate_csv_failed"));
                    }
                    generatedMeta = body.message;
                    return getDatasetTempPath({ objectHash: generatedMeta.objectHash }, { silentError: true });
                })
                .then(function(tmpResp) {
                    var tmpMsg = tmpResp && tmpResp.data ? tmpResp.data.message : null;
                    var token = resolveTempArtifactToken(tmpMsg, generatedMeta.objectHash);
                    if (!token) {
                        throw new Error(self.$t("components.LongitudinalDeltaWorkbench.messages.resolve_token_failed"));
                    }
                    var targetName = generatedMeta.suggestedFileName || ("dataset_" + self.fileId + "_longitudinal_" + self.transformMode + ".csv");
                    return uploadTempToWorkspace(token, targetName, { silentError: true });
                })
                .then(function(uploadResp) {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.saveLoading = false;
                    self.saveTarget = "";
                    var body = uploadResp && uploadResp.data ? uploadResp.data : null;
                    if (!body || body.success !== true || !body.message) {
                        throw new Error(body && typeof body.message === "string" ? body.message : self.$t("components.LongitudinalDeltaWorkbench.messages.save_csv_failed"));
                    }
                    var newFile = body.message;
                    var newId = parseInt(newFile.id, 10);
                    var savedName = newFile.display_filename || generatedMeta.suggestedFileName || "longitudinal_delta.csv";
                    if (!/\.csv$/i.test(savedName)) {
                        savedName += ".csv";
                    }
                    var summaryMsg = self.$t("components.LongitudinalDeltaWorkbench.messages.saved_summary", {
                        name: savedName,
                        rows: generatedMeta.rowCount,
                        cols: generatedMeta.colCount
                    });
                    self.savedBanner = summaryMsg;
                    self.$message.success(summaryMsg);
                    self.$emit("saved-to-workspace", {
                        file: newFile,
                        fileId: isFinite(newId) ? newId : null,
                        fileName: savedName,
                        generated: generatedMeta
                    });
                    if (openInSimon) {
                        if (!isFinite(newId) || newId <= 0) {
                            throw new Error(self.$t("components.LongitudinalDeltaWorkbench.messages.invalid_file_id"));
                        }
                        var pending = {
                            fileId: newId,
                            outcome: generatedMeta.suggestedOutcomeColumn || "",
                            groupColumn: generatedMeta.suggestedGroupColumn || "",
                            source: "longitudinal_delta",
                            ts: Date.now()
                        };
                        try {
                            window.sessionStorage.setItem(PENDING_OUTCOME_KEY, JSON.stringify(pending));
                        } catch (storageErr) {
                            // Ignore storage access errors in restricted browsers
                        }
                        self.$emit("saved-and-open", {
                            file: newFile,
                            fileId: newId,
                            fileName: savedName,
                            outcome: pending.outcome,
                            groupColumn: pending.groupColumn
                        });
                        if (self.$router && typeof self.$router.push === "function") {
                            self.$router.push({
                                path: "/apps/supervised-learning/start-analysis",
                                query: { file: String(newId) }
                            });
                        }
                    }
                })
                .catch(function(err) {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.saveLoading = false;
                    self.saveTarget = "";
                    self.errorMessage = extractApiError(err, self.$t("components.LongitudinalDeltaWorkbench.messages.save_csv_error"));
                });
        },
        formatNum: function(val, digits) {
            return formatNumberText(val, digits);
        },
        formatSigned: function(val, digits) {
            var n = toFiniteNumber(val);
            if (n === null) {
                return "—";
            }
            var txt = formatNumberText(n, digits);
            return n > 0 ? "+" + txt : txt;
        },
        formatP: function(val) {
            return formatPValueText(val);
        },
        isSignificant: function(val) {
            var n = toFiniteNumber(val);
            return n !== null && n < 0.05;
        },
        directionClass: function(dir) {
            if (dir === "up") {
                return "is-up";
            }
            if (dir === "down") {
                return "is-down";
            }
            return "";
        }
    }
};
</script>

<style scoped>
.ldw-root,
.ldw-root * {
    box-sizing: border-box;
}

.ldw-root {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: #0f172a;
}

.ldw-root.is-embedded {
    gap: 12px;
}

.ldw-card {
    width: 100%;
    min-width: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;
}

.ldw-root.is-embedded .ldw-card {
    padding: 13px;
}

.ldw-header-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 14px;
}

.ldw-title-block {
    min-width: 0;
    flex: 1 1 280px;
}

.ldw-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #0f172a;
    line-height: 1.3;
}

.ldw-subtitle {
    margin: 3px 0 0;
    font-size: 12.5px;
    color: #64748b;
    line-height: 1.4;
}

.ldw-donor-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1d4ed8;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    max-width: 100%;
}

.ldw-donor-chip.is-loading {
    background: #f8fafc;
    border-color: #cbd5e1;
    color: #475569;
}

.ldw-chip-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #2563eb;
    flex-shrink: 0;
}

.ldw-chip-muted {
    color: #475569;
    font-weight: 500;
}

.ldw-form-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
}

.ldw-field {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.ldw-label {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    line-height: 1.3;
}

.ldw-label-with-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.ldw-req {
    color: #dc2626;
}

.ldw-full-control {
    width: 100%;
    max-width: 100%;
}

.ldw-opt-name {
    float: left;
    max-width: 72%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ldw-opt-meta {
    float: right;
    color: #94a3b8;
    font-size: 11px;
}

.ldw-options-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 14px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #f1f5f9;
}

.ldw-transform-wrap,
.ldw-dup-wrap {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
}

.ldw-inline-label {
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}

.ldw-transform-group,
.ldw-pill-group {
    display: inline-flex;
    flex-wrap: wrap;
    max-width: 100%;
}

.ldw-dup-select {
    width: 102px;
}

.ldw-adv-btn {
    margin-left: auto;
}

.ldw-adv-panel {
    width: 310px;
    max-width: calc(100vw - 48px);
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.ldw-adv-title {
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 6px;
}

.ldw-adv-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 auto;
}

.ldw-adv-row {
    display: flex;
    gap: 8px;
    align-items: flex-end;
}

.ldw-adv-narrow {
    flex: 0 0 105px;
}

.ldw-slope-map-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    max-height: 150px;
    overflow-y: auto;
}

.ldw-slope-map-item {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.ldw-slope-lvl {
    flex: 0 0 64px;
    font-size: 11px;
    color: #334155;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ldw-adv-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid #f1f5f9;
    padding-top: 6px;
}

.ldw-inline-hint {
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 6px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 12px;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    line-height: 1.4;
}

.ldw-actions-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
}

.ldw-actions-row >>> .el-button + .el-button {
    margin-left: 0;
}

.ldw-alert-gap {
    margin-top: 10px;
}

.ldw-empty-card {
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    padding: 28px 16px;
    text-align: center;
}

.ldw-empty-icon {
    font-size: 28px;
    color: #64748b;
    margin-bottom: 8px;
}

.ldw-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
}

.ldw-empty-text {
    margin-top: 4px;
    font-size: 12.5px;
    color: #64748b;
    max-width: 540px;
    margin-left: auto;
    margin-right: auto;
}

.ldw-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    min-width: 0;
}

.ldw-kpi-card {
    min-width: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
}

.ldw-kpi-card.is-accent {
    border-color: #bfdbfe;
    background: #f8fbff;
}

.ldw-kpi-card.is-warn {
    border-color: #fde68a;
    background: #fffdf5;
}

.ldw-kpi-label {
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.ldw-kpi-value {
    margin-top: 4px;
    font-size: 21px;
    font-weight: 700;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
}

.ldw-kpi-sub {
    margin-top: 3px;
    font-size: 11.5px;
    color: #64748b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ldw-warnings-stack {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.ldw-chart-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 12px;
}

.ldw-toolbar-left,
.ldw-toolbar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
}

.ldw-toolbar-right >>> .el-button + .el-button {
    margin-left: 0;
}

.ldw-feature-select {
    width: 220px;
    max-width: 100%;
}

.ldw-curve-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #334155;
    cursor: pointer;
    user-select: none;
}

.ldw-chart-stage {
    width: 100%;
    min-width: 0;
}

.ldw-chart-meta {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin-bottom: 6px;
}

.ldw-chart-feature-name {
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
    word-break: break-word;
}

.ldw-chart-caption {
    font-size: 11.5px;
    color: #64748b;
}

.ldw-echarts-box {
    width: 100%;
    height: 360px;
    min-width: 0;
}

.ldw-pub-stage {
    width: 100%;
    text-align: center;
    background: #ffffff;
    border: 1px solid #f1f5f9;
    border-radius: 6px;
    padding: 8px;
}

.ldw-pub-img {
    display: block;
    max-width: 100%;
    height: auto;
    margin: 0 auto;
}

.ldw-chart-placeholder {
    padding: 36px 16px;
    text-align: center;
    font-size: 12.5px;
    color: #64748b;
    background: #f8fafc;
    border-radius: 8px;
}

.ldw-table-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 10px;
}

.ldw-table-title-wrap {
    min-width: 0;
    flex: 1 1 260px;
}

.ldw-section-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
}

.ldw-section-sub {
    display: block;
    margin-top: 2px;
    font-size: 12px;
    color: #64748b;
}

.ldw-table-search {
    width: 230px;
    max-width: 100%;
}

.ldw-table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

.ldw-table-scroll >>> .ldw-clickable-row {
    cursor: pointer;
}

.ldw-feat-cell {
    font-weight: 500;
    color: #1e293b;
}

.ldw-feat-cell.is-active {
    color: #1d4ed8;
    font-weight: 700;
}

.ldw-num {
    font-variant-numeric: tabular-nums;
}

.ldw-num.is-up {
    color: #047857;
    font-weight: 600;
}

.ldw-num.is-down {
    color: #b91c1c;
    font-weight: 600;
}

.ldw-num.is-sig {
    color: #1d4ed8;
    font-weight: 700;
}

.ldw-pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
}

@media only screen and (max-width: 960px) {
    .ldw-form-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .ldw-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media only screen and (max-width: 640px) {
    .ldw-card {
        padding: 12px;
    }

    .ldw-form-grid,
    .ldw-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .ldw-adv-btn {
        margin-left: 0;
        width: 100%;
    }

    .ldw-actions-row >>> .el-button {
        width: 100%;
    }

    .ldw-feature-select,
    .ldw-table-search {
        width: 100%;
    }

    .ldw-echarts-box {
        height: 300px;
    }

    .ldw-transform-group >>> .el-radio-button__inner,
    .ldw-pill-group >>> .el-radio-button__inner {
        padding: 6px 8px;
        font-size: 11px;
    }
}
</style>
