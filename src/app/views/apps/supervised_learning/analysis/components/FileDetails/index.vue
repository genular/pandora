<template>
    <div>
        <el-card class="box-card">
            <div slot="header" class="clearfix">
                <el-row type="flex" align="middle">
                    <el-col :span="24">
                        <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.head.title") }}:</span>
                    </el-col>
                </el-row>

                <el-row type="flex" align="bottom" :gutter="12" class="stat-badges is-responsive-wrap">
                    <el-col :xs="24" :sm="18" :md="20">
                        <small>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.head.description") }}</small>
                        <div class="formula-placeholder" v-if="regressionFormula !== '' || classificationFormula.length > 0">
                            <div v-if="regressionFormula !== ''">
                                <div class="formula-title">{{ $t("globals.common.regression") }}</div>
                                <el-tag class="formula-tag" type="info" size="mini">{{ regressionFormula }}</el-tag>
                            </div>
                            <div v-if="classificationFormula.length > 0">
                                <div class="formula-title">{{ $t("globals.common.classification") }}</div>
                                <el-tag class="formula-tag" :key="index" v-for="(formulaItem, index) in classificationFormula" type="info" size="mini">
                                    {{ formulaItem }}
                                </el-tag>
                            </div>
                        </div>
                    </el-col>
                    <el-col :xs="24" :sm="6" :md="4" class="clear-btn-col">
                        <el-button class="clear-btn" size="mini" plain round icon="el-icon-refresh-left" type="primary" @click="clearSelection">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.head.clear") }}</el-button>
                    </el-col>
                </el-row>
            </div>
            <dataset-profiler
                v-if="primarySelectedFileId !== null"
                class="file-details-profiler"
                :compact="true"
                :show-analysis-actions="true"
                :columns="profileColumns"
                :summary="profileSummary"
                :file-name="primarySelectedFileName"
                :loading="profileLoading"
                :error-message="''"
                :selected-outcome-positions="selectedOutcomePositions"
                :excluded-positions="excludedFeaturePositions"
                :current-pre-process="selectedPreProcess"
                :default-expanded="profilerDefaultExpanded"
                @select-outcome="handleProfileSelectOutcome"
                @exclude-columns="handleProfileExcludeColumns"
                @apply-preprocess="handleProfileApplyPreprocess"
            ></dataset-profiler>
            <pandora-recovery-card
                v-if="profileError"
                class="file-details-recovery-card"
                :error="profileErrorObj || profileError"
                :context="profileRecoveryContext"
                :compact="true"
                @action="handleProfileRecoveryAction"
            />

            <div class="setup-mode-strip">
                <div class="mode-selector-group">
                    <span class="strip-label">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.title") }}:<help-tooltip
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.title')"
                            :max-width="340"
                        ></help-tooltip>
                    </span>
                    <el-radio-group v-model="outcomeMode" size="mini">
                        <el-radio-button :label="'classification'">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.classification") }}</el-radio-button>
                        <el-radio-button :label="'regression'">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.regression") }}</el-radio-button>
                        <el-radio-button :label="'survival'">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.survival") }}</el-radio-button>
                    </el-radio-group>
                </div>
                <div class="assay-preset-group" role="group" :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.aria_label')">
                    <span class="strip-label">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.title") }}:<help-tooltip
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.title')"
                            :max-width="340"
                        ></help-tooltip>
                    </span>
                    <el-tooltip
                        v-for="preset in assayPresets"
                        :key="'ap_' + preset.key"
                        :content="preset.tooltip"
                        placement="top"
                    >
                        <button
                            type="button"
                            class="assay-chip"
                            :class="{ 'is-active': isAssayPresetActive(preset) }"
                            @click="applyAssayPreset(preset)"
                        >
                            {{ preset.label }}
                        </button>
                    </el-tooltip>
                </div>
            </div>

            <el-row type="flex" align="bottom" :gutter="12" class="is-responsive-wrap analysis-options-row">
                <el-col :xs="24" :sm="12" :md="12" :lg="15" class="analysis-option predictor-option">
                    <div class="predictor-switch-wrap">
                        <div class="predictor-switch-col">
                            <span class="field-title predictor-switch-label">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.select_all_label") }}<help-tooltip
                                    :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.select_all_tooltip')"
                                    :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.select_all_aria')"
                                    :max-width="320"
                                ></help-tooltip>
                            </span>
                            <el-switch
                                class="predictor-switch"
                                v-model="filterFeatures"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.select_all_aria')"
                            ></el-switch>
                        </div>
                        <div class="predictor-select-wrap">
                            <span class="field-title">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.title") }}<help-tooltip
                                    :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.description')"
                                    :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.title')"
                                ></help-tooltip>
                            </span>
                            <el-select
                                class="flud-selects"
                                popper-class="multipleDropdownSelect"
                                v-model="selectedFeatures"
                                multiple
                                :collapse-tags="shouldCollapseTags(selectedFeatures)"
                                filterable
                                clearable
                                :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.placeholder')"
                                value-key="position"
                                :filter-method="fieldFilterHandlers.selectedFeatures"
                                :loading="loading['selectedFeatures']"
                                @change="
                                    (selection) => {
                                        resampleSelectionChange(selection, 'selectedFeatures');
                                    }
                                "
                                @focus="selectAvaliableFeaturesDisplay('selectedFeatures')"
                                @visible-change="fieldVisibleHandlers.selectedFeatures"
                            >
                                <el-option v-for="item in optionsByField.selectedFeatures" :key="item.position + '_selectedFeatures'" :label="item.original" :value="item">
                                    <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                                    <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                                    </span>
                                </el-option>
                                <el-option
                                    v-if="truncatedMetaByField.selectedFeatures.truncated > 0"
                                    :value="'__pandora_truncated_selectedFeatures'"
                                    :label="''"
                                    disabled
                                    class="feature-opt-hint"
                                >
                                    <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.selectedFeatures.shown, total: truncatedMetaByField.selectedFeatures.total }) }}</span>
                                </el-option>
                            </el-select>
                        </div>
                    </div>
                </el-col>
                <el-col :xs="24" :sm="12" :md="6" :lg="5" class="analysis-option">
                    <span class="field-title">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.title") }}<help-tooltip
                            placement="bottom"
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.title')"
                        ></help-tooltip>
                    </span>
                    <el-select
                        class="flud-selects"
                        popper-class="multipleDropdownSelect"
                        v-model="excludeFeatures"
                        multiple
                        :collapse-tags="shouldCollapseTags(excludeFeatures)"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.placeholder')"
                        value-key="position"
                        :disabled="!filterFeatures"
                        :filter-method="fieldFilterHandlers.excludeFeatures"
                        :loading="loading['excludeFeatures']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'excludeFeatures');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('excludeFeatures')"
                        @visible-change="fieldVisibleHandlers.excludeFeatures"
                    >
                        <el-option v-for="item in optionsByField.excludeFeatures" :key="item.position + '_excludeFeatures'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.excludeFeatures.truncated > 0"
                            :value="'__pandora_truncated_excludeFeatures'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.excludeFeatures.shown, total: truncatedMetaByField.excludeFeatures.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="24" :md="6" :lg="4" class="analysis-option partition-option">
                    <span class="field-title" style="width: 100%; float: none">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.partitions.title") }}<help-tooltip
                            placement="bottom"
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.partitions.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.partitions.title')"
                        ></help-tooltip>
                    </span>
                    <el-slider
                        v-model="selectedPartitionSplit"
                        :step="5"
                        :min="50"
                        :max="95"
                        show-input
                        :format-tooltip="formatPartitionSplitTooltip"
                        show-stops
                    ></el-slider>
                </el-col>
            </el-row>

            <el-row type="flex" align="bottom" :gutter="12" class="is-responsive-wrap analysis-options-row">
                <el-col v-if="!isNarrowDesktop" :lg="1" class="spacer-col"></el-col>
                <el-col :xs="24" :sm="12" :md="8" :lg="6" class="analysis-option">
                    <span class="field-title">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.response.title") }}<help-tooltip
                            placement="bottom"
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.response.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.response.title')"
                        ></help-tooltip>
                    </span>
                    <el-select
                        ref="outcomeSelect"
                        class="flud-selects"
                        v-model="selectedOutcome"
                        multiple
                        :collapse-tags="shouldCollapseTags(selectedOutcome)"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.response.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.selectedOutcome"
                        :loading="loading['selectedOutcome']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedOutcome');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedOutcome')"
                        @visible-change="fieldVisibleHandlers.selectedOutcome"
                    >
                        <el-option v-for="item in optionsByField.selectedOutcome" :key="item.position + '_selectedOutcome'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.selectedOutcome.truncated > 0"
                            :value="'__pandora_truncated_selectedOutcome'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.selectedOutcome.shown, total: truncatedMetaByField.selectedOutcome.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="4" class="analysis-option">
                    <div class="field-title-row">
                        <span class="field-title">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.regression.title") }}<help-tooltip
                                placement="bottom"
                                :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.regression.description')"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.regression.title')"
                            ></help-tooltip>
                        </span>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true" class="coming-soon-tag">
                            {{ $t("globals.labels.coming_soon") }}
                        </el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="selectedFormula"
                        :disabled="true"
                        multiple
                        :collapse-tags="shouldCollapseTags(selectedFormula)"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.regression.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.selectedFormula"
                        :loading="loading['selectedFormula']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedFormula');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedFormula')"
                        @visible-change="fieldVisibleHandlers.selectedFormula"
                    >
                        <el-option v-for="item in optionsByField.selectedFormula" :key="item.position + '_selectedFormula'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.selectedFormula.truncated > 0"
                            :value="'__pandora_truncated_selectedFormula'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.selectedFormula.shown, total: truncatedMetaByField.selectedFormula.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="4" class="analysis-option">
                    <div class="field-title-row">
                        <span class="field-title">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.title") }}<help-tooltip
                                placement="bottom"
                                :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.description')"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.title')"
                            ></help-tooltip>
                        </span>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true">{{ $t("globals.common.optional") }}</el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="timeSeriesDate"
                        multiple
                        :multiple-limit="1"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.timeSeriesDate"
                        :loading="loading['timeSeriesDate']"
                        @change="handleTimeSeriesChange"
                        @focus="selectAvaliableFeaturesDisplay('timeSeriesDate')"
                        @visible-change="fieldVisibleHandlers.timeSeriesDate"
                    >
                        <el-option v-for="item in optionsByField.timeSeriesDate" :key="item.position + '_timeSeriesDate'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.timeSeriesDate.truncated > 0"
                            :value="'__pandora_truncated_timeSeriesDate'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.timeSeriesDate.shown, total: truncatedMetaByField.timeSeriesDate.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="12" :lg="5" class="analysis-option">
                    <span class="field-title">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.classes.title") }}<help-tooltip
                            placement="bottom"
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.classes.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.classes.title')"
                        ></help-tooltip>
                    </span>
                    <el-select
                        class="flud-selects"
                        v-model="selectedClasses"
                        multiple
                        :collapse-tags="shouldCollapseTags(selectedClasses)"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.classes.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.selectedClasses"
                        :loading="loading['selectedClasses']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedClasses');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedClasses')"
                        @visible-change="fieldVisibleHandlers.selectedClasses"
                    >
                        <el-option v-for="item in optionsByField.selectedClasses" :key="item.position + '_selectedClasses'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.selectedClasses.truncated > 0"
                            :value="'__pandora_truncated_selectedClasses'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.selectedClasses.shown, total: truncatedMetaByField.selectedClasses.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="12" :lg="4" class="analysis-option">
                    <span class="field-title">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.title") }}<help-tooltip
                            placement="bottom"
                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.title')"
                        ></help-tooltip>
                    </span>
                    <el-select
                        class="flud-selects"
                        v-model="selectedPreProcess"
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.placeholder')"
                        :loading="loading['selectedPreProcess']"
                        multiple
                        @change="handlePreProcessChange"
                    >
                        <el-option
                            v-for="item in computedPreProcessOptions"
                            :key="item.value"
                            :value="item.value"
                            :label="item.value"
                            :disabled="item.effectiveDisabled"
                        >
                            <span class="preprocess-opt-row" :title="item.conflictHint">
                                <span class="preprocess-opt-key">{{ item.value }}</span>
                                <span class="preprocess-opt-desc">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) }}
                                    <small v-if="item.conflictsWith.length > 0" class="preprocess-conflict-note">
                                        ({{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with") }} {{ item.conflictsWith.join(", ") }})
                                    </small>
                                </span>
                            </span>
                        </el-option>
                    </el-select>
                </el-col>
            </el-row>

            <el-row type="flex" align="bottom" :gutter="12" class="is-responsive-wrap analysis-options-row immunology-advanced-row">
                <el-col v-if="outcomeMode === 'survival'" :xs="24" :sm="12" :md="6" :lg="6" class="analysis-option">
                    <div class="field-title-row">
                        <span class="field-title">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.title") }}<help-tooltip
                                placement="bottom"
                                :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.description')"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.title')"
                            ></help-tooltip>
                        </span>
                        <el-tag size="mini" type="danger" effect="plain" :disable-transitions="true">{{ $t("globals.common.required") }}</el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="survivalTimeColumn"
                        multiple
                        :multiple-limit="1"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.survivalTimeColumn"
                        :loading="loading['survivalTimeColumn']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'survivalTimeColumn');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('survivalTimeColumn')"
                        @visible-change="fieldVisibleHandlers.survivalTimeColumn"
                    >
                        <el-option v-for="item in optionsByField.survivalTimeColumn" :key="item.position + '_survivalTimeColumn'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.survivalTimeColumn.truncated > 0"
                            :value="'__pandora_truncated_survivalTimeColumn'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.survivalTimeColumn.shown, total: truncatedMetaByField.survivalTimeColumn.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="6" class="analysis-option">
                    <div class="field-title-row">
                        <span class="field-title">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.title") }}<help-tooltip
                                placement="bottom"
                                :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.description')"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.title')"
                            ></help-tooltip>
                        </span>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true">{{ $t("globals.common.optional") }}</el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="groupColumn"
                        multiple
                        :multiple-limit="1"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.placeholder')"
                        value-key="position"
                        :filter-method="fieldFilterHandlers.groupColumn"
                        :loading="loading['groupColumn']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'groupColumn');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('groupColumn')"
                        @visible-change="fieldVisibleHandlers.groupColumn"
                    >
                        <el-option v-for="item in optionsByField.groupColumn" :key="item.position + '_groupColumn'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                        <el-option
                            v-if="truncatedMetaByField.groupColumn.truncated > 0"
                            :value="'__pandora_truncated_groupColumn'"
                            :label="''"
                            disabled
                            class="feature-opt-hint"
                        >
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.groupColumn.shown, total: truncatedMetaByField.groupColumn.total }) }}</span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="5" class="analysis-option">
                    <div class="field-title-row">
                        <span class="field-title">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.title") }}<help-tooltip
                                placement="bottom"
                                :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.description')"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.title')"
                            ></help-tooltip>
                        </span>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="imbalanceSampling"
                        :disabled="outcomeMode !== 'classification'"
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.placeholder')"
                    >
                        <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.options.none')" value="none"></el-option>
                        <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.options.down')" value="down"></el-option>
                        <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.options.up')" value="up"></el-option>
                        <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.options.smote')" value="smote"></el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="outcomeMode === 'survival' ? 7 : 13" class="analysis-option permute-option">
                    <div class="permute-control-box" :class="{ 'is-disabled': permuteLabelsDisabled }">
                        <el-switch
                            v-model="permuteLabels"
                            :disabled="permuteLabelsDisabled"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.title')"
                            active-color="#e6a23c"
                        ></el-switch>
                        <div class="permute-copy">
                            <div class="permute-title-row">
                                <span class="permute-title">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.title") }}<help-tooltip
                                        icon="el-icon-info"
                                        :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.description')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.title')"
                                    ></help-tooltip>
                                </span>
                            </div>
                            <div class="permute-hint">
                                <template v-if="outcomeMode !== 'classification'">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.hint_classification_only") }}
                                </template>
                                <template v-else-if="backwardSelection">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.hint_rfe_disabled") }}
                                </template>
                                <template v-else>
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.hint_active") }}
                                </template>
                            </div>
                        </div>
                    </div>
                </el-col>
            </el-row>

            <div v-if="detectedDonorCandidate !== null" key="donor-leakage-banner" class="donor-leakage-banner" role="status">
                <div class="donor-leakage-copy">
                    <i class="el-icon-warning-outline donor-leakage-icon" aria-hidden="true"></i>
                    <span>
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.donor_leakage.message", { column: detectedDonorCandidate.original, unique: detectedDonorCandidate.uniqueCount, total: detectedDonorCandidate.totalRows }) }}
                    </span>
                </div>
                <el-button
                    size="mini"
                    type="warning"
                    plain
                    round
                    icon="el-icon-connection"
                    @click="assignDetectedDonorCandidate"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.donor_leakage.action") }}
                </el-button>
            </div>

            <div v-if="showLongitudinalHelper" key="longitudinal-helper-bar" class="longitudinal-helper-bar">
                <div class="longitudinal-pill-copy">
                    <span class="longitudinal-pill-badge">
                        <i class="el-icon-data-line" aria-hidden="true"></i>
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.longitudinal.badge") }}
                    </span>
                    <span v-if="groupColumn.length === 1" key="long-pair-text" class="longitudinal-pill-text">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.longitudinal.paired_text", { group: groupColumn[0].original, time: timeSeriesDate[0].original }) }}
                    </span>
                    <span v-else key="long-time-only-text" class="longitudinal-pill-text">
                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.longitudinal.time_only_text", { time: timeSeriesDate[0].original }) }}
                    </span>
                </div>
                <el-button
                    size="mini"
                    round
                    icon="el-icon-s-marketing"
                    class="longitudinal-launch-btn"
                    @click="openLongitudinalDialog"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.banners.longitudinal.action") }}
                </el-button>
            </div>

            <el-collapse v-model="advancedCollapseNames" class="stage2-advanced-collapse">
                <el-collapse-item name="batch">
                    <template slot="title">
                        <div class="collapse-header-inner">
                            <span class="collapse-header-title">
                                <i class="el-icon-set-up" aria-hidden="true"></i>
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.batch.title") }}
                            </span>
                            <span class="collapse-summary-chips">
                                <span class="collapse-chip" :class="{ 'is-active': batchIsActive }">
                                    {{ batchSummaryChipText }}
                                </span>
                                <span v-if="batchMatchesGroup" key="hdr-batch-group-warn" class="collapse-chip is-warn">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.batch.matches_donor_chip") }}
                                </span>
                            </span>
                        </div>
                    </template>
                    <div class="collapse-panel-body">
                        <el-row type="flex" align="bottom" :gutter="12" class="is-responsive-wrap analysis-options-row">
                            <el-col :xs="24" :sm="12" :md="showResidualizeCovariates ? 7 : 12" class="analysis-option">
                                <div class="field-title-row">
                                    <span class="field-title">
                                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.batch_column.title") }}<help-tooltip
                                            placement="bottom"
                                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_column.description')"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_column.title')"
                                        ></help-tooltip>
                                    </span>
                                    <el-tag size="mini" type="info" effect="plain" :disable-transitions="true">{{ $t("globals.common.optional") }}</el-tag>
                                </div>
                                <el-select
                                    class="flud-selects"
                                    v-model="batchColumn"
                                    multiple
                                    :multiple-limit="1"
                                    filterable
                                    clearable
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_column.placeholder')"
                                    value-key="position"
                                    :filter-method="fieldFilterHandlers.batchColumn"
                                    :loading="loading['batchColumn']"
                                    @change="handleBatchChange"
                                    @focus="selectAvaliableFeaturesDisplay('batchColumn')"
                                    @visible-change="fieldVisibleHandlers.batchColumn"
                                >
                                    <el-option v-for="item in optionsByField.batchColumn" :key="item.position + '_batchColumn'" :label="item.original" :value="item">
                                        <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                                        </span>
                                    </el-option>
                                    <el-option
                                        v-if="truncatedMetaByField.batchColumn.truncated > 0"
                                        :value="'__pandora_truncated_batchColumn'"
                                        :label="''"
                                        disabled
                                        class="feature-opt-hint"
                                    >
                                        <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.batchColumn.shown, total: truncatedMetaByField.batchColumn.total }) }}</span>
                                    </el-option>
                                </el-select>
                            </el-col>
                            <el-col :xs="24" :sm="12" :md="showResidualizeCovariates ? 7 : 12" class="analysis-option">
                                <div class="field-title-row">
                                    <span class="field-title">
                                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.title") }}<help-tooltip
                                            placement="bottom"
                                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.description')"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.title')"
                                            :max-width="360"
                                        ></help-tooltip>
                                    </span>
                                </div>
                                <el-select
                                    class="flud-selects"
                                    v-model="batchAdjustMethod"
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.placeholder')"
                                >
                                    <el-option :label="$t('globals.common.none')" value="none"></el-option>
                                    <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.options.eb_combat')" value="eb_combat"></el-option>
                                    <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.options.location_only')" value="location_only"></el-option>
                                    <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.options.ols_residualize')" value="ols_residualize"></el-option>
                                    <el-option :label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.options.combat_plus_ols')" value="combat_plus_ols"></el-option>
                                </el-select>
                            </el-col>
                            <el-col
                                v-if="showResidualizeCovariates"
                                key="batch-residualize-cov-col"
                                :xs="24"
                                :sm="24"
                                :md="10"
                                class="analysis-option"
                            >
                                <div class="field-title-row">
                                    <span class="field-title">
                                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.nuisance_covariates.title") }}<help-tooltip
                                            placement="bottom"
                                            :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.nuisance_covariates.description')"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.nuisance_covariates.title')"
                                        ></help-tooltip>
                                    </span>
                                    <el-tag size="mini" type="info" effect="plain" :disable-transitions="true">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.nuisance_covariates.max_badge") }}</el-tag>
                                </div>
                                <el-select
                                    class="flud-selects"
                                    v-model="residualizeCovariates"
                                    multiple
                                    :collapse-tags="shouldCollapseTags(residualizeCovariates)"
                                    :multiple-limit="8"
                                    filterable
                                    clearable
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.nuisance_covariates.placeholder')"
                                    value-key="position"
                                    :filter-method="fieldFilterHandlers.residualizeCovariates"
                                    :loading="loading['residualizeCovariates']"
                                    @change="handleCovariatesChange"
                                    @focus="selectAvaliableFeaturesDisplay('residualizeCovariates')"
                                    @visible-change="fieldVisibleHandlers.residualizeCovariates"
                                >
                                    <el-option v-for="item in optionsByField.residualizeCovariates" :key="item.position + '_residualizeCovariates'" :label="item.original" :value="item">
                                        <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                                        </span>
                                    </el-option>
                                    <el-option
                                        v-if="truncatedMetaByField.residualizeCovariates.truncated > 0"
                                        :value="'__pandora_truncated_residualizeCovariates'"
                                        :label="''"
                                        disabled
                                        class="feature-opt-hint"
                                    >
                                        <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.options_truncated_hint", { shown: truncatedMetaByField.residualizeCovariates.shown, total: truncatedMetaByField.residualizeCovariates.total }) }}</span>
                                    </el-option>
                                </el-select>
                            </el-col>
                        </el-row>
                        <div class="batch-info-caption">
                            <i class="el-icon-lock" aria-hidden="true"></i>
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.batch.caption") }}
                        </div>
                        <div v-if="batchMatchesGroup" key="batch-matches-group-warn" class="inline-amber-note" role="alert">
                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                            <span>{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.batch.matches_donor_warning") }}</span>
                        </div>
                    </div>
                </el-collapse-item>

                <el-collapse-item name="cv">
                    <template slot="title">
                        <div class="collapse-header-inner">
                            <span class="collapse-header-title">
                                <i class="el-icon-refresh" aria-hidden="true"></i>
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.title") }}
                            </span>
                            <span class="collapse-summary-chips">
                                <span class="collapse-chip is-neutral">
                                    {{ cvSummaryChipText }}
                                </span>
                                <span v-if="cvClampHint !== ''" key="hdr-cv-clamp-warn" class="collapse-chip is-warn">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.will_clamp") }}
                                </span>
                            </span>
                        </div>
                    </template>
                    <div class="collapse-panel-body">
                        <div class="cv-controls-row">
                            <div class="cv-control-item">
                                <span class="cv-control-label">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.method_label") }}<help-tooltip
                                        :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.method_tooltip')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.method_label')"
                                        :max-width="340"
                                    ></help-tooltip>
                                </span>
                                <el-radio-group :value="cvMethod" size="mini" @input="setCvMethod">
                                    <el-radio-button :label="'repeatedcv'">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.method_repeatedcv") }}</el-radio-button>
                                    <el-radio-button :label="'cv'">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.method_cv") }}</el-radio-button>
                                </el-radio-group>
                            </div>
                            <div class="cv-control-item">
                                <span class="cv-control-label">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.folds_label") }}<help-tooltip
                                        :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.folds_tooltip')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.folds_label')"
                                        :max-width="340"
                                    ></help-tooltip>
                                </span>
                                <el-input-number
                                    :value="cvFolds"
                                    size="mini"
                                    :min="3"
                                    :max="10"
                                    :step="1"
                                    :precision="0"
                                    @change="setCvFolds"
                                ></el-input-number>
                            </div>
                            <div class="cv-control-item">
                                <span class="cv-control-label">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.repeats_label") }}<help-tooltip
                                        :content="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.repeats_tooltip')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.cv.repeats_label')"
                                        :max-width="340"
                                    ></help-tooltip>
                                </span>
                                <el-input-number
                                    :value="cvRepeats"
                                    size="mini"
                                    :min="1"
                                    :max="5"
                                    :step="1"
                                    :precision="0"
                                    :disabled="cvMethod === 'cv'"
                                    @change="setCvRepeats"
                                ></el-input-number>
                            </div>
                        </div>
                        <div v-if="cvClampHint !== ''" key="cv-clamp-hint-warn" class="inline-amber-note" role="status">
                            <i class="el-icon-info" aria-hidden="true"></i>
                            <span>{{ cvClampHint }}</span>
                        </div>
                    </div>
                </el-collapse-item>
            </el-collapse>

            <pandora-recovery-card
                v-if="modeValidationRecoveryDescriptor"
                class="mode-validation-warnings"
                :descriptor="modeValidationRecoveryDescriptor"
                :context="profileRecoveryContext"
                :compact="true"
                @action="handleModeRecoveryAction"
            />
        </el-card>

        <el-dialog
            :title="$t('views.apps.supervised_learning.analysis.components.FileDetails.banners.longitudinal.dialog_title')"
            :visible.sync="showLongitudinalDialog"
            width="min(1120px, 95vw)"
            append-to-body
            destroy-on-close
            custom-class="longitudinal-delta-dialog"
        >
            <longitudinal-delta-workbench
                v-if="showLongitudinalDialog"
                :key="'ldw_' + String(primarySelectedFileId || 'none')"
                :file-id="primarySelectedFileId"
                :file-name="primarySelectedFileName"
                :columns="profileColumns"
                :initial-subject-column="initialLongitudinalSubject"
                :initial-time-column="initialLongitudinalTime"
                :initial-outcome-column="initialLongitudinalOutcome"
                :embedded-in-modal="true"
                @saved-and-open="handleLongitudinalSavedAndOpen"
                @close="showLongitudinalDialog = false"
            ></longitudinal-delta-workbench>
        </el-dialog>
    </div>
</template>
<script>
import axios from "axios";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import DatasetProfiler from "@/components/DatasetProfiler";
import { createHashFromArrayID, findObjectIndexByKey, removeDuplicateObjectsByKey, debounce } from "@/utils/helpers";
import { getSimonHeaderSuggest as ApiGetSimonHeaderSuggest } from "@/api/backend";
import { getOverViewAavailableColumns } from "@/api/plots";
import { withPlotCache } from "@/utils/plotCache";
import { readSessionState, writeSessionState } from "@/utils/viewState";
import {
    getActivePersistenceUser,
    loadUserWorkspace,
    saveUserWorkspacePatch,
    savePredictiveDraft,
    clearPredictiveDraft
} from "@/utils/workspacePersistence";
import {
    ASSAY_PRESETS,
    buildAssayPresetMethods as buildCanonicalAssayPresetMethods,
    isAssayPresetActive as checkAssayPresetActive
} from "@/utils/preprocessing";

var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";
var PENDING_OUTCOME_TTL_MS = 60000;
var ADVANCED_COLLAPSE_SCOPE = "analysis:advanced";
var VALID_ADVANCED_SECTIONS = { batch: true, cv: true };

function sanitizeAdvancedCollapseNames(raw) {
    if (!Array.isArray(raw)) {
        return [];
    }
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < raw.length; i++) {
        var name = typeof raw[i] === "string" ? raw[i].trim() : "";
        if (name && VALID_ADVANCED_SECTIONS[name] && !seen[name]) {
            seen[name] = true;
            out.push(name);
        }
    }
    return out;
}

function serializeDraftColumnNames(list, maxLen) {
    if (!Array.isArray(list) || list.length === 0) {
        return [];
    }
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 500;
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < list.length && out.length < limit; i++) {
        var item = list[i];
        var label = "";
        if (typeof item === "string") {
            label = item.trim();
        } else if (item && typeof item === "object") {
            if (typeof item.remapped === "string" && item.remapped.toUpperCase() === "ALL") {
                continue;
            }
            label =
                typeof item.original === "string" && item.original.trim() !== ""
                    ? item.original.trim()
                    : typeof item.remapped === "string"
                    ? item.remapped.trim()
                    : "";
        }
        if (label && !seen[label]) {
            seen[label] = true;
            out.push(label);
        }
    }
    return out;
}

var FEATURE_FIELDS = [
    "selectedFeatures",
    "excludeFeatures",
    "selectedOutcome",
    "selectedFormula",
    "timeSeriesDate",
    "selectedClasses",
    "survivalTimeColumn",
    "groupColumn",
    "batchColumn",
    "residualizeCovariates"
];

var DONOR_ID_CANDIDATE_RE = /^(donor|subject|patient|participant|individual|pt|subj|animal|mouse)[_ .-]?(id|code|num)?$/i;

var VALID_BATCH_METHODS = {
    none: true,
    eb_combat: true,
    location_only: true,
    ols_residualize: true,
    combat_plus_ols: true
};

function unwrapSummaryObj(raw) {
    if (!raw) {
        return null;
    }
    if (Array.isArray(raw)) {
        return raw.length === 1 && raw[0] && typeof raw[0] === "object" ? raw[0] : null;
    }
    return typeof raw === "object" && Object.keys(raw).length > 0 ? raw : null;
}

function getColumnUniqueCount(col) {
    if (!col || typeof col !== "object") {
        return null;
    }
    var raw = typeof col.non_na_unique !== "undefined" && col.non_na_unique !== null ? col.non_na_unique : col.unique_count;
    if (raw === null || typeof raw === "undefined" || raw === "") {
        return null;
    }
    var n = Number(raw);
    return isFinite(n) ? n : null;
}

function areSameColumn(a, b) {
    if (!a || !b || typeof a !== "object" || typeof b !== "object") {
        return false;
    }
    if (a.remapped && b.remapped && String(a.remapped) === String(b.remapped)) {
        return true;
    }
    if (a.original && b.original && String(a.original) === String(b.original)) {
        return true;
    }
    return typeof a.position !== "undefined" && a.position !== null &&
        typeof b.position !== "undefined" && b.position !== null &&
        Number(a.position) === Number(b.position);
}

var MAX_FEATURE_OPTIONS = 60;
var MAX_SELECTED_ANCHORS = 15;
var MAX_FORMULA_TERMS = 15;

function createEmptyOptionsByField() {
    return {
        selectedFeatures: [],
        excludeFeatures: [],
        selectedOutcome: [],
        selectedFormula: [],
        timeSeriesDate: [],
        selectedClasses: [],
        survivalTimeColumn: [],
        groupColumn: [],
        batchColumn: [],
        residualizeCovariates: []
    };
}

function createEmptyTruncatedMetaByField() {
    var out = {};
    for (var i = 0; i < FEATURE_FIELDS.length; i++) {
        out[FEATURE_FIELDS[i]] = { shown: 0, total: 0, truncated: 0 };
    }
    return out;
}

export default {
    name: "FileDetails",
    props: {
        hydrating: {
            type: Boolean,
            default: false
        }
    },
    components: {
        DatasetProfiler,
        LongitudinalDeltaWorkbench: function() {
            return import("@/components/LongitudinalDeltaWorkbench");
        }
    },
    mixins: [responsiveMixin],
    data() {
        return {
            profileColumns: [],
            profileSummary: null,
            profileLoading: false,
            profileError: "",
            profileErrorObj: null,
            showLongitudinalDialog: false,
            advancedCollapseNames: [],
            lastRepeatedCvRepeats: 2,
            loading: {
                selectedFeatures: false,
                excludeFeatures: false,
                selectedOutcome: false,
                selectedFormula: false,
                timeSeriesDate: false,
                selectedClasses: false,
                survivalTimeColumn: false,
                groupColumn: false,
                batchColumn: false,
                residualizeCovariates: false,
                selectedPreProcess: false
            },
            /** Per-selector option arrays so searching one field never overwrites others */
            optionsByField: createEmptyOptionsByField(),
            truncatedMetaByField: createEmptyTruncatedMetaByField(),
            regressionFormula: "",
            classificationFormula: [],
            selectedPreProcessOptions: [
                {
                    value: "asinh5",
                    incompatible: ["asinh150", "log2_lod", "clr"],
                    disabled: false
                },
                {
                    value: "asinh150",
                    incompatible: ["asinh5", "log2_lod", "clr"],
                    disabled: false
                },
                {
                    value: "log2_lod",
                    incompatible: ["asinh5", "asinh150", "clr"],
                    disabled: false
                },
                {
                    value: "clr",
                    incompatible: ["asinh5", "asinh150", "log2_lod"],
                    disabled: false
                },
                {
                    value: "pareto",
                    incompatible: ["center", "scale", "range"],
                    disabled: false
                },
                {
                    value: "BoxCox",
                    incompatible: ["YeoJohnson", "range"],
                    disabled: false
                },
                {
                    value: "YeoJohnson",
                    incompatible: ["BoxCox"],
                    disabled: false
                },
                {
                    value: "expoTrans",
                    incompatible: [],
                    disabled: true
                },
                {
                    value: "center",
                    incompatible: ["pca", "spatialSign", "pareto", "range"],
                    disabled: false
                },
                {
                    value: "scale",
                    incompatible: ["range", "pca", "spatialSign", "pareto"],
                    disabled: false
                },
                {
                    value: "range",
                    incompatible: ["center", "scale", "BoxCox", "knnImpute", "pareto"],
                    disabled: false
                },
                {
                    value: "knnImpute",
                    incompatible: ["range", "bagImpute", "medianImpute"],
                    disabled: false
                },
                {
                    value: "bagImpute",
                    incompatible: ["medianImpute", "knnImpute"],
                    disabled: false
                },
                {
                    value: "medianImpute",
                    incompatible: ["bagImpute", "knnImpute"],
                    disabled: false
                },
                {
                    value: "pca",
                    incompatible: ["ica", "scale", "center"],
                    disabled: true
                },
                // {  // Not supported since we need to pass custom n.comp number
                //     value: "ica",
                //     incompatible: ["pca", "scale", "center"],
                //     disabled: true
                // },
                {
                    value: "spatialSign",
                    incompatible: ["scale", "center"],
                    disabled: true
                },
                {
                    value: "corr",
                    incompatible: [],
                    disabled: false
                },
                {
                    value: "zv",
                    incompatible: [],
                    disabled: false
                },
                {
                    value: "nzv",
                    incompatible: [],
                    disabled: false
                },
                {
                    value: "conditionalX",
                    incompatible: [],
                    disabled: true
                }
            ]
        };
    },
    computed: {
        /** Canonical assay presets from @/utils/preprocessing with localized labels and tooltips */
        assayPresets: function () {
            var self = this;
            return ASSAY_PRESETS.map(function (preset) {
                var presetKey = preset.key || preset.id || "";
                var globalLabelKey = "globals.preprocessing.presets." + presetKey + "_label";
                var globalTooltipKey = "globals.preprocessing.presets." + presetKey + "_tooltip";
                var localLabelKey = "views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.items." + presetKey + ".label";
                var localTooltipKey = "views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.items." + presetKey + ".tooltip";
                var label = preset.label;
                var tooltip = preset.tooltip;
                if (presetKey && self.$te(globalLabelKey)) {
                    label = self.$t(globalLabelKey);
                } else if (presetKey && self.$te(localLabelKey)) {
                    label = self.$t(localLabelKey);
                }
                if (presetKey && self.$te(globalTooltipKey)) {
                    tooltip = self.$t(globalTooltipKey);
                } else if (presetKey && self.$te(localTooltipKey)) {
                    tooltip = self.$t(localTooltipKey);
                }
                return Object.assign({}, preset, {
                    key: presetKey,
                    label: label,
                    tooltip: tooltip
                });
            });
        },
        /** Symmetric map of incompatible preprocessing values */
        preProcessConflictMap() {
            var map = Object.create(null);
            for (var i = 0; i < this.selectedPreProcessOptions.length; i++) {
                var opt = this.selectedPreProcessOptions[i];
                if (!map[opt.value]) {
                    map[opt.value] = [];
                }
                var list = Array.isArray(opt.incompatible) ? opt.incompatible : [];
                for (var j = 0; j < list.length; j++) {
                    var other = list[j];
                    if (map[opt.value].indexOf(other) === -1) {
                        map[opt.value].push(other);
                    }
                    if (!map[other]) {
                        map[other] = [];
                    }
                    if (map[other].indexOf(opt.value) === -1) {
                        map[other].push(opt.value);
                    }
                }
            }
            return map;
        },
        /** Dynamically enforce incompatible preprocessing rules */
        computedPreProcessOptions() {
            var self = this;
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : [];
            var conflictMap = this.preProcessConflictMap;
            return this.selectedPreProcessOptions.map(function (opt) {
                var isSelected = current.indexOf(opt.value) !== -1;
                var conflicts = [];
                if (!opt.disabled && !isSelected) {
                    var peers = conflictMap[opt.value] || [];
                    for (var i = 0; i < peers.length; i++) {
                        if (current.indexOf(peers[i]) !== -1) {
                            conflicts.push(peers[i]);
                        }
                    }
                }
                var conflictHint = conflicts.length > 0
                    ? self.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_hint", { methods: conflicts.join(", ") })
                    : "";
                return {
                    value: opt.value,
                    incompatible: opt.incompatible,
                    disabled: opt.disabled,
                    conflictsWith: conflicts,
                    conflictHint: conflictHint,
                    effectiveDisabled: Boolean(opt.disabled || conflicts.length > 0)
                };
            });
        },
        outcomeMode: {
            get() {
                return this.$store.getters.pandoraAnalysisOutcomeMode || "classification";
            },
            set(value) {
                var next = value || "classification";
                this.$store.dispatch("setSimonAnalysisOutcomeMode", next);
                if (next !== "classification") {
                    this.$store.dispatch("setSimonAnalysisImbalanceSampling", "none");
                    this.$store.dispatch("setSimonAnalysisPermuteLabels", false);
                }
            }
        },
        survivalTimeColumn: {
            get() {
                return this.$store.getters.pandoraAnalysisSurvivalTimeColumn || [];
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSurvivalTimeColumn", Array.isArray(value) ? value : []);
            }
        },
        groupColumn: {
            get() {
                return this.$store.getters.pandoraAnalysisGroupColumn || [];
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisGroupColumn", Array.isArray(value) ? value : []);
            }
        },
        batchColumn: {
            get: function() {
                return this.$store.getters.pandoraAnalysisBatchColumn || [];
            },
            set: function(value) {
                this.$store.dispatch("setSimonBatchColumn", Array.isArray(value) ? value.slice(0, 1) : []);
            }
        },
        batchAdjustMethod: {
            get: function() {
                return this.$store.getters.pandoraAnalysisBatchAdjustMethod || "none";
            },
            set: function(value) {
                this.$store.dispatch("setSimonBatchAdjustMethod", value || "none");
            }
        },
        residualizeCovariates: {
            get: function() {
                return this.$store.getters.pandoraAnalysisResidualizeCovariates || [];
            },
            set: function(value) {
                this.$store.dispatch("setSimonResidualizeCovariates", Array.isArray(value) ? value.slice(0, 8) : []);
            }
        },
        cvConfig: {
            get: function() {
                var cfg = this.$store.getters.pandoraAnalysisCvConfig;
                if (cfg && typeof cfg === "object") {
                    return cfg;
                }
                return { method: "repeatedcv", folds: 10, repeats: 2 };
            },
            set: function(value) {
                this.$store.dispatch("setSimonCvConfig", value);
            }
        },
        cvMethod: function() {
            return this.cvConfig.method === "cv" ? "cv" : "repeatedcv";
        },
        cvFolds: function() {
            var k = Number(this.cvConfig.folds);
            return isFinite(k) && k >= 3 && k <= 10 ? Math.round(k) : 10;
        },
        cvRepeats: function() {
            if (this.cvMethod === "cv") {
                return 1;
            }
            var r = Number(this.cvConfig.repeats);
            return isFinite(r) && r >= 1 && r <= 5 ? Math.round(r) : 2;
        },
        showResidualizeCovariates: function() {
            return this.batchAdjustMethod === "ols_residualize" || this.batchAdjustMethod === "combat_plus_ols";
        },
        batchMatchesGroup: function() {
            var b = Array.isArray(this.batchColumn) && this.batchColumn.length > 0 ? this.batchColumn[0] : null;
            var g = Array.isArray(this.groupColumn) && this.groupColumn.length > 0 ? this.groupColumn[0] : null;
            return Boolean(b && g && areSameColumn(b, g));
        },
        batchIsActive: function() {
            var hasBatch = Array.isArray(this.batchColumn) && this.batchColumn.length > 0;
            var hasCov = Array.isArray(this.residualizeCovariates) && this.residualizeCovariates.length > 0;
            return this.batchAdjustMethod !== "none" && (hasBatch || hasCov);
        },
        batchSummaryChipText: function() {
            if (!this.batchIsActive) {
                return this.$t("globals.common.off");
            }
            var label = this.getBatchMethodShortLabel(this.batchAdjustMethod);
            var parts = [];
            if (Array.isArray(this.batchColumn) && this.batchColumn.length > 0 && this.batchColumn[0]) {
                parts.push(this.batchColumn[0].original || this.batchColumn[0].remapped || this.$t("views.apps.supervised_learning.analysis.components.FileDetails.batch.fallback_name"));
            }
            if (this.showResidualizeCovariates && Array.isArray(this.residualizeCovariates) && this.residualizeCovariates.length > 0) {
                parts.push(this.$tc("views.apps.supervised_learning.analysis.components.FileDetails.batch.summary_cov_count", this.residualizeCovariates.length, { count: this.residualizeCovariates.length }));
            }
            return parts.length > 0 ? label + " · " + parts.join(" + ") : label;
        },
        cvSummaryChipText: function() {
            if (this.cvMethod === "cv") {
                return this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.summary_cv", { folds: this.cvFolds });
            }
            return this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.summary_repeatedcv", { folds: this.cvFolds, repeats: this.cvRepeats });
        },
        cvClampHint: function() {
            var map = this.profileColumnsMap;
            var findProf = function(colObj) {
                if (!colObj || typeof colObj !== "object") {
                    return null;
                }
                return (
                    map["pos:" + String(colObj.position)] ||
                    (colObj.remapped ? map["rem:" + String(colObj.remapped)] : null) ||
                    (colObj.original ? map["orig:" + String(colObj.original)] : null) ||
                    null
                );
            };
            var folds = this.cvFolds;
            var hints = [];
            if (Array.isArray(this.groupColumn) && this.groupColumn.length > 0) {
                var grpProf = findProf(this.groupColumn[0]);
                var nDonors = grpProf ? getColumnUniqueCount(grpProf) : getColumnUniqueCount(this.groupColumn[0]);
                if (nDonors !== null && nDonors >= 2 && nDonors < folds) {
                    hints.push(
                        this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.clamp_donors", {
                            count: Math.round(nDonors),
                            folds: folds
                        })
                    );
                }
            }
            if (this.outcomeMode === "classification" && Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0) {
                var outProf = findProf(this.selectedOutcome[0]);
                if (outProf && Array.isArray(outProf.top_levels) && outProf.top_levels.length >= 2) {
                    var minCount = null;
                    for (var i = 0; i < outProf.top_levels.length; i++) {
                        var lvl = outProf.top_levels[i];
                        var c = lvl && typeof lvl.count !== "undefined" && lvl.count !== null ? Number(lvl.count) : NaN;
                        if (isFinite(c) && c > 0 && (minCount === null || c < minCount)) {
                            minCount = c;
                        }
                    }
                    if (minCount !== null && minCount < folds) {
                        hints.push(
                            this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.cv.clamp_class", {
                                count: Math.round(minCount),
                                folds: folds
                            })
                        );
                    }
                }
            }
            return hints.join(" ");
        },
        detectedDonorCandidate: function() {
            if (Array.isArray(this.groupColumn) && this.groupColumn.length > 0) {
                return null;
            }
            var summary = unwrapSummaryObj(this.profileSummary);
            var totalRows = summary && typeof summary.total_rows !== "undefined" ? Number(summary.total_rows) : NaN;
            if (!isFinite(totalRows) || totalRows < 6) {
                return null;
            }
            var cols = Array.isArray(this.profileColumns) ? this.profileColumns : [];
            if (cols.length === 0) {
                return null;
            }
            var excluded = [].concat(
                Array.isArray(this.selectedOutcome) ? this.selectedOutcome : [],
                Array.isArray(this.survivalTimeColumn) ? this.survivalTimeColumn : []
            );
            for (var i = 0; i < cols.length; i++) {
                var col = cols[i];
                if (!col || typeof col !== "object") {
                    continue;
                }
                var orig = typeof col.original !== "undefined" && col.original !== null ? String(col.original) : "";
                var rem = typeof col.remapped !== "undefined" && col.remapped !== null ? String(col.remapped) : orig;
                var origTrim = orig.trim();
                var remTrim = rem.trim();
                if (!DONOR_ID_CANDIDATE_RE.test(origTrim) && !DONOR_ID_CANDIDATE_RE.test(remTrim)) {
                    continue;
                }
                var isExcluded = false;
                for (var e = 0; e < excluded.length; e++) {
                    if (areSameColumn(col, excluded[e])) {
                        isExcluded = true;
                        break;
                    }
                }
                if (isExcluded) {
                    continue;
                }
                var uniq = getColumnUniqueCount(col);
                if (uniq === null || uniq < 2 || uniq >= totalRows) {
                    continue;
                }
                var ratio = uniq / totalRows;
                if (ratio < 0.08 || ratio > 0.85) {
                    continue;
                }
                return {
                    column: col,
                    original: orig || rem,
                    remapped: rem || orig,
                    position: col.position,
                    uniqueCount: Math.round(uniq),
                    totalRows: Math.round(totalRows)
                };
            }
            return null;
        },
        showLongitudinalHelper: function() {
            return (
                this.primarySelectedFileId !== null &&
                Array.isArray(this.timeSeriesDate) &&
                this.timeSeriesDate.length === 1 &&
                Boolean(this.timeSeriesDate[0])
            );
        },
        initialLongitudinalSubject: function() {
            var g = Array.isArray(this.groupColumn) && this.groupColumn.length > 0 ? this.groupColumn[0] : null;
            return g ? String(g.original || g.remapped || "") : "";
        },
        initialLongitudinalTime: function() {
            var t = Array.isArray(this.timeSeriesDate) && this.timeSeriesDate.length > 0 ? this.timeSeriesDate[0] : null;
            return t ? String(t.original || t.remapped || "") : "";
        },
        initialLongitudinalOutcome: function() {
            var o = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
            return o ? String(o.original || o.remapped || "") : "";
        },
        imbalanceSampling: {
            get() {
                return this.$store.getters.pandoraAnalysisImbalanceSampling || "none";
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisImbalanceSampling", value || "none");
            }
        },
        permuteLabels: {
            get() {
                return Boolean(this.$store.getters.pandoraAnalysisPermuteLabels);
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisPermuteLabels", Boolean(value));
            }
        },
        backwardSelection() {
            return Boolean(this.$store.getters.pandoraAnalysisBackwardSelection);
        },
        extraction: function () {
            return Boolean(this.$store.getters.pandoraAnalysisFilterExtraction);
        },
        isHydratingSetupState: function () {
            if (this.hydrating || this._isHydratingFileDetails) {
                return true;
            }
            if (
                this.$parent &&
                (this.$parent.isLoading ||
                    this.$parent._isLoadingFeatures ||
                    this.$parent.hydratingFile ||
                    this.$parent.isHydratingSetup)
            ) {
                return true;
            }
            return false;
        },
        profileRecoveryContext: function () {
            return {
                view: "predictive_setup",
                surface: "dataset_profile",
                fileId: this.primarySelectedFileId,
                allowRetry: true,
                allowAskAssistant: true
            };
        },
        modeValidationRecoveryDescriptor: function () {
            var warnings = this.modeValidationWarnings;
            if (!Array.isArray(warnings) || warnings.length === 0) {
                return null;
            }
            var actions = [];
            var hasRegressionModeIssue = false;
            var hasRegressionSmallTest = false;
            var hasSurvivalTimeConflict = false;
            var map = this.profileColumnsMap;
            var findProf = function (colObj) {
                if (!colObj || typeof colObj !== "object") {
                    return null;
                }
                return (
                    map["pos:" + String(colObj.position)] ||
                    (colObj.remapped ? map["rem:" + String(colObj.remapped)] : null) ||
                    (colObj.original ? map["orig:" + String(colObj.original)] : null) ||
                    null
                );
            };
            var isNumericProf = function (prof) {
                if (!prof) {
                    return true;
                }
                var t = typeof prof.data_type === "string" ? prof.data_type.toLowerCase().trim() : "";
                return t === "numeric" || t === "integer" || t === "double" || t === "float" || t === "binary" || Number(prof.valid_numeric) === 1;
            };

            if (this.outcomeMode === "regression") {
                var outCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
                if (outCol) {
                    var outProf = findProf(outCol);
                    var uniq = outProf && typeof outProf.unique_count !== "undefined" ? Number(outProf.unique_count) : Number(outCol.unique_count);
                    if ((outProf && !isNumericProf(outProf)) || (isFinite(uniq) && uniq > 0 && uniq < 5)) {
                        hasRegressionModeIssue = true;
                    }
                }
                if (this.profileSummary && typeof this.profileSummary.total_rows !== "undefined") {
                    var totalRows = Number(this.profileSummary.total_rows);
                    if (isFinite(totalRows) && totalRows > 0) {
                        var estTest = Math.round((totalRows * (100 - Number(this.selectedPartitionSplit || 75))) / 100);
                        if (estTest < 5 && Number(this.selectedPartitionSplit || 75) > 70) {
                            hasRegressionSmallTest = true;
                        }
                    }
                }
            } else if (this.outcomeMode === "survival") {
                var evCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
                var tCol = Array.isArray(this.survivalTimeColumn) && this.survivalTimeColumn.length > 0 ? this.survivalTimeColumn[0] : null;
                if (evCol && tCol && evCol.position === tCol.position) {
                    hasSurvivalTimeConflict = true;
                }
            }

            if (hasRegressionModeIssue) {
                actions.push({
                    id: "switch_to_classification",
                    label: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.recovery.switch_to_classification"),
                    type: "primary",
                    icon: "el-icon-magic-stick",
                    primary: true
                });
            }
            if (hasSurvivalTimeConflict) {
                actions.push({
                    id: "clear_survival_time",
                    label: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.recovery.clear_survival_time"),
                    type: "primary",
                    icon: "el-icon-magic-stick",
                    primary: true
                });
            }
            if (hasRegressionSmallTest) {
                actions.push({
                    id: "decrease_partition",
                    label: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.recovery.decrease_partition"),
                    type: actions.length === 0 ? "primary" : "default",
                    icon: "el-icon-s-operation",
                    primary: actions.length === 0
                });
            }
            actions.push({
                id: "focus_outcome",
                label: this.$t("utils.error_recovery.actions.focus_outcome"),
                type: actions.length === 0 ? "primary" : "default",
                icon: "el-icon-edit",
                primary: actions.length === 0
            });

            return {
                code: this.outcomeMode === "regression" ? "OUTCOME_MODE_MISMATCH" : "SURVIVAL_CONFIG_CHECK",
                severity: "warning",
                title: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.recovery.mode_mismatch_title"),
                message: warnings.join(" "),
                hint: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.recovery.mode_mismatch_hint"),
                rawDetail: "",
                status: 0,
                actions: actions
            };
        },
        draftPayload: function () {
            var filterOn = Boolean(this.filterFeatures);
            return {
                filterFeatures: filterOn,
                selectedFeatures: filterOn ? [] : serializeDraftColumnNames(this.selectedFeatures, 500),
                excludeFeatures: serializeDraftColumnNames(this.excludeFeatures, 500),
                selectedOutcome: serializeDraftColumnNames(this.selectedOutcome, 20),
                selectedClasses: serializeDraftColumnNames(this.selectedClasses, 50),
                selectedFormula: serializeDraftColumnNames(this.selectedFormula, 20),
                timeSeriesDate: serializeDraftColumnNames(this.timeSeriesDate, 1),
                survivalTimeColumn: serializeDraftColumnNames(this.survivalTimeColumn, 1),
                groupColumn: serializeDraftColumnNames(this.groupColumn, 1),
                batchColumn: serializeDraftColumnNames(this.batchColumn, 1),
                batchAdjustMethod: this.batchAdjustMethod || "none",
                residualizeCovariates: serializeDraftColumnNames(this.residualizeCovariates, 8),
                selectedPreProcess: Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [],
                selectedPartitionSplit: Number(this.selectedPartitionSplit) || 75,
                modelProcessingTimeLimit: Number(this.modelProcessingTimeLimit) || 5,
                outcomeMode: this.outcomeMode || "classification",
                imbalanceSampling: this.imbalanceSampling || "none",
                permuteLabels: Boolean(this.permuteLabels),
                cvConfig: {
                    method: this.cvMethod,
                    folds: this.cvFolds,
                    repeats: this.cvRepeats
                },
                extraction: Boolean(this.extraction),
                backwardSelection: Boolean(this.backwardSelection)
            };
        },
        draftSignature: function () {
            try {
                return JSON.stringify(this.draftPayload);
            } catch (e) {
                return "";
            }
        },
        permuteLabelsDisabled() {
            return this.outcomeMode !== "classification" || this.backwardSelection;
        },
        profileColumnsMap() {
            var map = Object.create(null);
            var cols = Array.isArray(this.profileColumns) ? this.profileColumns : [];
            for (var i = 0; i < cols.length; i++) {
                var c = cols[i];
                if (!c || typeof c !== "object") {
                    continue;
                }
                if (typeof c.position !== "undefined") {
                    map["pos:" + String(c.position)] = c;
                }
                if (c.remapped) {
                    map["rem:" + String(c.remapped)] = c;
                }
                if (c.original) {
                    map["orig:" + String(c.original)] = c;
                }
            }
            return map;
        },
        modeValidationWarnings() {
            var warnings = [];
            var map = this.profileColumnsMap;
            var findProfile = function(colObj) {
                if (!colObj || typeof colObj !== "object") {
                    return null;
                }
                return (
                    map["pos:" + String(colObj.position)] ||
                    (colObj.remapped ? map["rem:" + String(colObj.remapped)] : null) ||
                    (colObj.original ? map["orig:" + String(colObj.original)] : null) ||
                    null
                );
            };
            var isNumericProfile = function(prof) {
                if (!prof) {
                    return true;
                }
                var t = typeof prof.data_type === "string" ? prof.data_type.toLowerCase().trim() : "";
                return t === "numeric" || t === "integer" || t === "double" || t === "float" || t === "binary" || Number(prof.valid_numeric) === 1;
            };

            if (this.outcomeMode === "regression") {
                var outCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
                if (outCol) {
                    var outProf = findProfile(outCol);
                    if (outProf && !isNumericProfile(outProf)) {
                        warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.regression_non_numeric", { column: outCol.original }));
                    }
                    var uniq = outProf && typeof outProf.unique_count !== "undefined" ? Number(outProf.unique_count) : Number(outCol.unique_count);
                    if (isFinite(uniq) && uniq > 0 && uniq < 5) {
                        warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.regression_min_unique", { column: outCol.original, count: uniq }));
                    }
                }
                if (this.profileSummary && typeof this.profileSummary.total_rows !== "undefined") {
                    var totalRows = Number(this.profileSummary.total_rows);
                    if (isFinite(totalRows) && totalRows > 0) {
                        var estTest = Math.round((totalRows * (100 - Number(this.selectedPartitionSplit || 75))) / 100);
                        if (estTest < 5) {
                            warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.regression_small_test", { count: estTest }));
                        }
                    }
                }
            } else if (this.outcomeMode === "survival") {
                var evCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
                if (evCol) {
                    var evProf = findProfile(evCol);
                    var evUniq = evProf && typeof evProf.unique_count !== "undefined" ? Number(evProf.unique_count) : Number(evCol.unique_count);
                    if (isFinite(evUniq) && evUniq > 0 && evUniq !== 2) {
                        warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.survival_event_unique", { column: evCol.original, count: evUniq }));
                    } else if (evProf && Array.isArray(evProf.top_levels) && evProf.top_levels.length > 0) {
                        var badLevels = evProf.top_levels.some(function(lvl) {
                            var lbl = lvl && typeof lvl.label !== "undefined" ? String(lvl.label).trim() : "";
                            return lbl !== "0" && lbl !== "1";
                        });
                        if (badLevels) {
                            warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.survival_event_levels", { column: evCol.original }));
                        }
                    }
                }
                var tCol = Array.isArray(this.survivalTimeColumn) && this.survivalTimeColumn.length > 0 ? this.survivalTimeColumn[0] : null;
                if (tCol) {
                    var tProf = findProfile(tCol);
                    if (tProf) {
                        if (!isNumericProfile(tProf)) {
                            warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.survival_time_non_numeric", { column: tCol.original }));
                        } else if (typeof tProf.min !== "undefined" && tProf.min !== null && Number(tProf.min) <= 0) {
                            warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.survival_time_non_positive", { column: tCol.original }));
                        }
                    }
                    if (evCol && evCol.position === tCol.position) {
                        warnings.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.validation.survival_time_same_as_event"));
                    }
                }
            }
            return warnings;
        },
        /** All available Features */
        avaliableFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisAvaliableFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisAvaliableFeatures", value);
            }
        },
        /** Current Selected Features */
        selectedFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFeatures", value);
            }
        },
        /** Excluded Features */
        excludeFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisExcludeFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisExcludeFeatures", value);
            }
        },
        /** Current Selected Outcome */
        selectedOutcome: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedOutcome;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", value);
            }
        },
        /** Current Selected Classes */
        selectedClasses: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedClasses;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedClasses", value);
            }
        },
        /* Regression analysis dependents */
        selectedFormula: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFormula;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFormula", value);
            }
        },
        /* Regression analysis dependents */
        timeSeriesDate: {
            get() {
                return this.$store.getters.pandoraAnalysisTimeSeriesDate;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisTimeSeriesDate", value);
            }
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPreProcess", value);
            }
        },
        selectedPartitionSplit: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPartitionSplit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPartitionSplit", value);
            }
        },
        /** Time limit in seconds before we terminate model building */
        modelProcessingTimeLimit: {
            get() {
                return this.$store.getters.pandoraAnalysisModelProcessingTimeLimit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", value);
            }
        },
        /** Select all Features input switch */
        filterFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisFilterFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisFilterFeatures", value);
            }
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            }
        },
        primarySelectedFileId() {
            if (!Array.isArray(this.selectedFiles) || this.selectedFiles.length === 0 || !this.selectedFiles[0]) {
                return null;
            }
            var id = parseInt(this.selectedFiles[0].id, 10);
            return isFinite(id) && id > 0 ? id : null;
        },
        primarySelectedFileName() {
            if (!Array.isArray(this.selectedFiles) || this.selectedFiles.length === 0 || !this.selectedFiles[0]) {
                return "";
            }
            return this.selectedFiles[0].basename || this.selectedFiles[0].display_filename || "";
        },
        selectedOutcomePositions() {
            var list = Array.isArray(this.selectedOutcome) ? this.selectedOutcome : [];
            return list
                .filter(function (item) {
                    return item && typeof item.position !== "undefined";
                })
                .map(function (item) {
                    return item.position;
                });
        },
        excludedFeaturePositions() {
            var list = Array.isArray(this.excludeFeatures) ? this.excludeFeatures : [];
            return list
                .filter(function (item) {
                    return item && typeof item.position !== "undefined";
                })
                .map(function (item) {
                    return item.position;
                });
        },
        profilerDefaultExpanded() {
            return !Array.isArray(this.selectedOutcome) || this.selectedOutcome.length === 0;
        }
    },
    created() {
        this._isHydratingFileDetails = true;
        this._profileCancelSource = null;
        this._profileReqSeq = 0;
        this._suggestCancelSources = Object.create(null);
        this._suggestSeq = Object.create(null);
        this._debouncedSuggest = Object.create(null);
        this._fieldQueries = Object.create(null);
        this._availIdxRef = null;
        this._availIdxLen = 0;
        this._availIdx = null;
        this.fieldFilterHandlers = Object.create(null);
        this.fieldVisibleHandlers = Object.create(null);
        var self = this;
        this._debouncedSaveDraft = debounce(function () {
            self.persistCurrentFileDraft();
        }, 300);
        for (var i = 0; i < FEATURE_FIELDS.length; i++) {
            (function (field) {
                self._suggestSeq[field] = 0;
                self._fieldQueries[field] = "";
                self._debouncedSuggest[field] = debounce(function (userInput) {
                    self.fetchHeaderSuggestions(userInput, field);
                }, 300);
                self.fieldFilterHandlers[field] = function (userInput) {
                    self.filterFeatureField(userInput, field);
                };
                self.fieldVisibleHandlers[field] = function (visible) {
                    self.handleFeatureDropdownVisible(visible, field);
                };
            })(FEATURE_FIELDS[i]);
        }
        this.hydrateAdvancedCollapseNames();
    },
    mounted() {
        this.seedAllFieldOptions();
        this.checkFormula();
        this.consumePendingOutcomeHint();
        if (this.primarySelectedFileId !== null) {
            this.loadDatasetProfile(this.primarySelectedFileId);
        }
        var self = this;
        this.$nextTick(function () {
            self._isHydratingFileDetails = false;
        });
    },
    beforeDestroy() {
        if (this._debouncedSaveDraft && typeof this._debouncedSaveDraft.clear === "function") {
            this._debouncedSaveDraft.clear();
        }
        if (this._profileCancelSource) {
            this._profileCancelSource.cancel("Component destroyed");
            this._profileCancelSource = null;
        }
        for (var i = 0; i < FEATURE_FIELDS.length; i++) {
            var field = FEATURE_FIELDS[i];
            if (this._debouncedSuggest && this._debouncedSuggest[field] && typeof this._debouncedSuggest[field].clear === "function") {
                this._debouncedSuggest[field].clear();
            }
            if (this._suggestCancelSources && this._suggestCancelSources[field]) {
                this._suggestCancelSources[field].cancel("Component destroyed");
                this._suggestCancelSources[field] = null;
            }
        }
    },
    methods: {
        hydrateAdvancedCollapseNames: function () {
            var fromSession = readSessionState(ADVANCED_COLLAPSE_SCOPE, null);
            if (Array.isArray(fromSession)) {
                this.advancedCollapseNames = sanitizeAdvancedCollapseNames(fromSession);
                return;
            }
            var uid = getActivePersistenceUser();
            if (uid > 0) {
                var env = loadUserWorkspace(uid);
                var savedNames =
                    env &&
                    env.predictiveSetup &&
                    Array.isArray(env.predictiveSetup.advancedCollapseNames)
                        ? env.predictiveSetup.advancedCollapseNames
                        : [];
                this.advancedCollapseNames = sanitizeAdvancedCollapseNames(savedNames);
            }
        },
        expandAdvancedForStudyDesign: function (sectionNames) {
            var requested = sanitizeAdvancedCollapseNames(sectionNames);
            if (requested.length === 0) {
                var hasBatch =
                    (Array.isArray(this.batchColumn) && this.batchColumn.length > 0) ||
                    (this.batchAdjustMethod && this.batchAdjustMethod !== "none") ||
                    (Array.isArray(this.residualizeCovariates) && this.residualizeCovariates.length > 0);
                var hasCustomCv =
                    this.cvMethod !== "repeatedcv" ||
                    Number(this.cvFolds) !== 10 ||
                    Number(this.cvRepeats) !== 2;
                var hasOther =
                    (Array.isArray(this.groupColumn) && this.groupColumn.length > 0) ||
                    (Array.isArray(this.timeSeriesDate) && this.timeSeriesDate.length > 0) ||
                    Boolean(this.permuteLabels) ||
                    (this.imbalanceSampling && this.imbalanceSampling !== "none");
                if (hasBatch) {
                    requested.push("batch");
                }
                if (hasCustomCv) {
                    requested.push("cv");
                }
                if (hasOther && requested.length === 0) {
                    requested = ["batch", "cv"];
                }
            }
            if (requested.length === 0) {
                return;
            }
            var merged = sanitizeAdvancedCollapseNames((this.advancedCollapseNames || []).concat(requested));
            this.advancedCollapseNames = merged;
        },
        focusOutcomeSelect: function () {
            var sel = this.$refs && this.$refs.outcomeSelect ? this.$refs.outcomeSelect : null;
            if (!sel) {
                return;
            }
            var el = sel.$el || sel;
            if (el && typeof el.scrollIntoView === "function") {
                try {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                } catch (e) {
                    el.scrollIntoView(true);
                }
            }
            if (typeof sel.focus === "function") {
                sel.focus();
            }
        },
        persistCurrentFileDraft: function () {
            if (this.isHydratingSetupState) {
                return;
            }
            var fileId = this.primarySelectedFileId;
            var uid = getActivePersistenceUser();
            if (!fileId || uid <= 0) {
                return;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return;
            }
            var expectedHash = createHashFromArrayID(this.selectedFiles);
            var loadedHash = this.$store.getters.pandoraAnalysisSelectedFileHash;
            if (!expectedHash || loadedHash !== expectedHash) {
                return;
            }
            savePredictiveDraft(uid, fileId, this.draftPayload);
        },
        handleProfileRecoveryAction: function (action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "retry" && this.primarySelectedFileId !== null) {
                action.handled = true;
                this.loadDatasetProfile(this.primarySelectedFileId);
            }
        },
        handleModeRecoveryAction: function (action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "switch_to_classification") {
                action.handled = true;
                this.outcomeMode = "classification";
            } else if (action.id === "clear_survival_time") {
                action.handled = true;
                this.survivalTimeColumn = [];
            } else if (action.id === "decrease_partition") {
                action.handled = true;
                this.selectedPartitionSplit = 70;
            } else if (action.id === "focus_outcome") {
                action.handled = true;
                this.focusOutcomeSelect();
            }
        },
        getBatchMethodShortLabel: function(method) {
            if (method === "none") {
                return this.$t("globals.common.off");
            }
            if (method === "eb_combat") {
                return this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.short.eb_combat");
            }
            if (method === "location_only") {
                return this.$t("views.apps.supervised_learning.analysis.components.FileDetails.body.batch_method.short.location_only");
            }
            if (method === "ols_residualize") {
                return this.$t("globals.batch.methods.ols_residualize");
            }
            if (method === "combat_plus_ols") {
                return this.$t("globals.batch.methods.combat_plus_ols");
            }
            return method;
        },
        publishDatasetProfile: function(fileId, columns, summary) {
            if (!fileId || !Array.isArray(columns) || columns.length === 0) {
                this.$store.dispatch("setSimonDatasetProfile", null);
                return;
            }
            var summaryObj = unwrapSummaryObj(summary);
            this.$store.dispatch(
                "setSimonDatasetProfile",
                Object.freeze({
                    fileId: fileId,
                    columns: columns,
                    summary: summaryObj ? Object.freeze(summaryObj) : null
                })
            );
        },
        resolveColumnCandidate: function(rawCol, availList) {
            if (rawCol === null || typeof rawCol === "undefined") {
                return null;
            }
            var targetStr = typeof rawCol === "string" ? rawCol.trim() : "";
            var targetObj = typeof rawCol === "object" ? rawCol : null;
            if (!targetStr && !targetObj) {
                return null;
            }
            var pools = [
                Array.isArray(availList) ? availList : [],
                Array.isArray(this.profileColumns) ? this.profileColumns : []
            ];
            var wantOrig = targetObj && targetObj.original ? String(targetObj.original).trim() : targetStr;
            var wantRem = targetObj && targetObj.remapped ? String(targetObj.remapped).trim() : targetStr;
            var wantOrigLower = wantOrig.toLowerCase();
            var wantRemLower = wantRem.toLowerCase();
            var hasPos = targetObj && typeof targetObj.position !== "undefined" && targetObj.position !== null;
            var wantPos = hasPos ? Number(targetObj.position) : NaN;

            var fuzzyHit = null;
            for (var p = 0; p < pools.length; p++) {
                var list = pools[p];
                for (var i = 0; i < list.length; i++) {
                    var cand = list[i];
                    if (!cand || typeof cand !== "object") {
                        continue;
                    }
                    var cOrig = cand.original ? String(cand.original).trim() : "";
                    var cRem = cand.remapped ? String(cand.remapped).trim() : "";
                    if ((wantRem && cRem === wantRem) || (wantOrig && cOrig === wantOrig)) {
                        var exact = {
                            original: cand.original,
                            remapped: cand.remapped,
                            position: cand.position
                        };
                        if (typeof cand.unique_count === "number" && isFinite(cand.unique_count)) {
                            exact.unique_count = cand.unique_count;
                        }
                        return exact;
                    }
                    if (!fuzzyHit) {
                        var matchLower =
                            (wantRemLower && cRem.toLowerCase() === wantRemLower) ||
                            (wantOrigLower && cOrig.toLowerCase() === wantOrigLower) ||
                            (isFinite(wantPos) && typeof cand.position !== "undefined" && Number(cand.position) === wantPos);
                        if (matchLower) {
                            fuzzyHit = {
                                original: cand.original,
                                remapped: cand.remapped,
                                position: cand.position
                            };
                            if (typeof cand.unique_count === "number" && isFinite(cand.unique_count)) {
                                fuzzyHit.unique_count = cand.unique_count;
                            }
                        }
                    }
                }
            }
            if (fuzzyHit) {
                return fuzzyHit;
            }
            if (targetObj && hasPos && (wantOrig || wantRem)) {
                var fallback = {
                    original: targetObj.original || targetObj.remapped,
                    remapped: targetObj.remapped || targetObj.original,
                    position: targetObj.position
                };
                if (typeof targetObj.unique_count === "number" && isFinite(targetObj.unique_count)) {
                    fallback.unique_count = targetObj.unique_count;
                }
                return fallback;
            }
            return null;
        },
        handleTimeSeriesRemote: function(userInput) {
            this.filterAvaliableFeaturesDisplay(userInput, "timeSeriesDate");
        },
        handleTimeSeriesChange: function(selection) {
            this.resampleSelectionChange(selection, "timeSeriesDate");
        },
        handleBatchRemote: function(userInput) {
            this.filterAvaliableFeaturesDisplay(userInput, "batchColumn");
        },
        handleBatchChange: function(selection) {
            this.resampleSelectionChange(selection, "batchColumn");
            var hasBatch = Array.isArray(selection) && selection.length > 0;
            var hasCov = Array.isArray(this.residualizeCovariates) && this.residualizeCovariates.length > 0;
            if (hasBatch && this.batchAdjustMethod === "none") {
                this.batchAdjustMethod = "eb_combat";
            } else if (!hasBatch && !hasCov && this.batchAdjustMethod !== "none") {
                this.batchAdjustMethod = "none";
            }
        },
        handleCovariatesRemote: function(userInput) {
            this.filterAvaliableFeaturesDisplay(userInput, "residualizeCovariates");
        },
        handleCovariatesChange: function(selection) {
            this.resampleSelectionChange(selection, "residualizeCovariates");
            var hasBatch = Array.isArray(this.batchColumn) && this.batchColumn.length > 0;
            var hasCov = Array.isArray(selection) && selection.length > 0;
            if (!hasBatch && !hasCov && this.batchAdjustMethod !== "none") {
                this.batchAdjustMethod = "none";
            }
        },
        setCvMethod: function(nextMethod) {
            var method = nextMethod === "cv" ? "cv" : "repeatedcv";
            if (this.cvMethod === "repeatedcv" && method === "cv") {
                this.lastRepeatedCvRepeats = this.cvRepeats;
            }
            this.cvConfig = {
                method: method,
                folds: this.cvFolds,
                repeats: method === "cv" ? 1 : (this.lastRepeatedCvRepeats || 2)
            };
        },
        setCvFolds: function(nextFolds) {
            var k = Math.round(Number(nextFolds));
            if (!isFinite(k)) {
                return;
            }
            this.cvConfig = {
                method: this.cvMethod,
                folds: Math.max(3, Math.min(10, k)),
                repeats: this.cvMethod === "cv" ? 1 : this.cvRepeats
            };
        },
        setCvRepeats: function(nextRepeats) {
            if (this.cvMethod === "cv") {
                return;
            }
            var r = Math.round(Number(nextRepeats));
            if (!isFinite(r)) {
                return;
            }
            var clamped = Math.max(1, Math.min(5, r));
            this.lastRepeatedCvRepeats = clamped;
            this.cvConfig = {
                method: "repeatedcv",
                folds: this.cvFolds,
                repeats: clamped
            };
        },
        assignDetectedDonorCandidate: function() {
            var cand = this.detectedDonorCandidate;
            if (!cand) {
                return;
            }
            var resolved = this.resolveColumnCandidate(cand.column, this.avaliableFeatures);
            if (!resolved) {
                resolved = {
                    original: cand.original,
                    remapped: cand.remapped,
                    position: cand.position
                };
            }
            this.groupColumn = [resolved];
            this.seedFieldOptions("groupColumn");
            this.resampleSelectionChange([resolved], "groupColumn");
            this.$message.success(
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.donor_assigned", { column: resolved.original })
            );
        },
        openLongitudinalDialog: function() {
            if (this.primarySelectedFileId === null) {
                return;
            }
            this.showLongitudinalDialog = true;
        },
        handleLongitudinalSavedAndOpen: function(payload) {
            this.showLongitudinalDialog = false;
            var nextFileId = payload && (payload.fileId || payload.file_id || payload.id);
            if (nextFileId && this.$router) {
                var self = this;
                this.$nextTick(function() {
                    var currentQueryFile = self.$route && self.$route.query ? String(self.$route.query.file || "") : "";
                    if (currentQueryFile !== String(nextFileId) && self.$router) {
                        self.$router.push(
                            {
                                path: "/apps/supervised-learning/start-analysis",
                                query: { file: String(nextFileId) }
                            },
                            function() {},
                            function() {}
                        );
                    }
                });
            }
        },
        loadDatasetProfile(fileId) {
            if (!fileId) {
                this.profileColumns = [];
                this.profileSummary = null;
                this.profileError = "";
                this.profileErrorObj = null;
                this.profileLoading = false;
                this.publishDatasetProfile(null, [], null);
                return;
            }
            var cachedDetails = this.$store.getters.selectedFileDetails;
            var hasCachedSummary =
                cachedDetails &&
                cachedDetails.summary &&
                typeof cachedDetails.summary === "object" &&
                ((!Array.isArray(cachedDetails.summary) && Object.keys(cachedDetails.summary).length > 0) ||
                    (Array.isArray(cachedDetails.summary) && cachedDetails.summary.length > 0));
            if (
                cachedDetails &&
                cachedDetails.id !== null &&
                String(cachedDetails.id) === String(fileId) &&
                Array.isArray(cachedDetails.columns) &&
                cachedDetails.columns.length > 0 &&
                hasCachedSummary
            ) {
                this.profileColumns = cachedDetails.columns;
                this.profileSummary = cachedDetails.summary;
                this.profileError = "";
                this.profileErrorObj = null;
                this.profileLoading = false;
                this.publishDatasetProfile(fileId, cachedDetails.columns, cachedDetails.summary);
                return;
            }

            if (this._profileCancelSource) {
                this._profileCancelSource.cancel("Superseded profile request");
                this._profileCancelSource = null;
            }
            var source = axios.CancelToken.source();
            this._profileCancelSource = source;
            var reqSeq = (this._profileReqSeq || 0) + 1;
            this._profileReqSeq = reqSeq;

            this.profileLoading = true;
            this.profileError = "";
            this.profileErrorObj = null;
            var self = this;

            withPlotCache(
                "/plots/editing/overview/getAvaliableColumns",
                { selectedFileID: fileId },
                function () {
                    return getOverViewAavailableColumns(
                        { selectedFileID: fileId },
                        { cancelToken: source.token, silentError: true }
                    );
                },
                { userId: this.$store.getters.user_id }
            )
                .then(function (cacheResult) {
                    if (reqSeq !== self._profileReqSeq) {
                        return;
                    }
                    self._profileCancelSource = null;
                    var response = cacheResult && cacheResult.response ? cacheResult.response : cacheResult;
                    if (
                        response &&
                        response.data &&
                        response.data.success === true &&
                        response.data.message &&
                        Array.isArray(response.data.message.columns)
                    ) {
                        var frozenCols = Object.freeze(
                            response.data.message.columns.map(function (c) {
                                return c && typeof c === "object" ? Object.freeze(c) : c;
                            })
                        );
                        var rawSummary = response.data.message.summary || null;
                        self.profileColumns = frozenCols;
                        self.profileSummary = rawSummary && typeof rawSummary === "object" ? Object.freeze(rawSummary) : null;
                        self.profileErrorObj = null;
                        self.publishDatasetProfile(fileId, frozenCols, self.profileSummary);
                        self.$store.dispatch("setSelectedFileDetails", {
                            id: fileId,
                            columns: frozenCols,
                            summary: rawSummary || [],
                            saveObjectHash: response.data.message.saveObjectHash,
                        });
                    } else {
                        self.profileError = self.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.profile_unavailable");
                        self.profileErrorObj = { response: response, message: self.profileError };
                    }
                    self.profileLoading = false;
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== self._profileReqSeq) {
                        return;
                    }
                    self._profileCancelSource = null;
                    self.profileLoading = false;
                    self.profileError = self.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.profile_load_failed");
                    self.profileErrorObj = error;
                });
        },
        clearPendingOutcomeHint() {
            try {
                window.sessionStorage.removeItem(PENDING_OUTCOME_STORAGE_KEY);
            } catch (e) {
                // ignore
            }
        },
        consumePendingOutcomeHint(shouldDelete) {
            if (this.primarySelectedFileId === null) {
                return;
            }
            if (this.$parent && (this.$parent._isLoadingFeatures || this.$parent.hydratingFile)) {
                return;
            }
            var expectedHash = createHashFromArrayID(this.selectedFiles);
            var loadedHash = this.$store.getters.pandoraAnalysisSelectedFileHash;
            if (!expectedHash || loadedHash !== expectedHash) {
                return;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return;
            }
            var raw = null;
            try {
                raw = window.sessionStorage.getItem(PENDING_OUTCOME_STORAGE_KEY);
            } catch (e) {
                return;
            }
            if (!raw) {
                return;
            }
            var parsed = null;
            try {
                parsed = JSON.parse(raw);
            } catch (e) {
                this.clearPendingOutcomeHint();
                return;
            }
            if (!parsed || typeof parsed !== "object") {
                return;
            }
            if (parsed.ts && Date.now() - Number(parsed.ts) > PENDING_OUTCOME_TTL_MS) {
                this.clearPendingOutcomeHint();
                return;
            }
            if (String(parsed.fileId) !== String(this.primarySelectedFileId)) {
                return;
            }
            if (parsed.outcome && (typeof parsed.outcome === "object" || (typeof parsed.outcome === "string" && parsed.outcome.trim()))) {
                var checkedOutcome = this.resolveColumnCandidate(parsed.outcome, avail);
                if (!checkedOutcome) {
                    return;
                }
            }
            if (parsed.outcomeMode) {
                var nextMode = String(parsed.outcomeMode).toLowerCase();
                if (nextMode === "classification" || nextMode === "regression" || nextMode === "survival") {
                    this.outcomeMode = nextMode;
                }
            }
            if (Array.isArray(parsed.preProcess) && parsed.preProcess.length > 0) {
                this.handleProfileApplyPreprocess(parsed.preProcess);
            }
            if (parsed.enableAllPredictors === true && !this.filterFeatures) {
                this.filterFeatures = true;
            }
            if (Array.isArray(parsed.selectedFeatures) && parsed.selectedFeatures.length > 0) {
                this.filterFeatures = false;
                this.selectedFeatures = parsed.selectedFeatures.slice();
                this.seedFieldOptions("selectedFeatures");
                this.resampleSelectionChange(this.selectedFeatures, "selectedFeatures");
            }
            if (Array.isArray(parsed.excludeFeatures) && parsed.excludeFeatures.length > 0) {
                this.excludeFeatures = parsed.excludeFeatures.slice();
                this.seedFieldOptions("excludeFeatures");
                this.resampleSelectionChange(this.excludeFeatures, "excludeFeatures");
            }
            if (Array.isArray(parsed.excludeColNames) && parsed.excludeColNames.length > 0) {
                var excludeNameSet = Object.create(null);
                for (var ec = 0; ec < parsed.excludeColNames.length; ec++) {
                    var rawCol = parsed.excludeColNames[ec];
                    if (rawCol !== null && typeof rawCol !== "undefined" && String(rawCol).trim()) {
                        excludeNameSet[String(rawCol).trim().toLowerCase()] = true;
                    }
                }
                var outcomePosSkip = Object.create(null);
                var outcomeNameSkip = Object.create(null);
                var skipList = [];
                if (parsed.outcome && typeof parsed.outcome === "object") {
                    skipList.push(parsed.outcome);
                }
                if (Array.isArray(this.selectedOutcome)) {
                    skipList = skipList.concat(this.selectedOutcome);
                }
                for (var so = 0; so < skipList.length; so++) {
                    var sOut = skipList[so];
                    if (!sOut || typeof sOut !== "object") {
                        continue;
                    }
                    if (typeof sOut.position !== "undefined" && sOut.position !== null) {
                        outcomePosSkip[String(sOut.position)] = true;
                    }
                    if (sOut.remapped) {
                        outcomeNameSkip[String(sOut.remapped).trim().toLowerCase()] = true;
                    }
                    if (sOut.original) {
                        outcomeNameSkip[String(sOut.original).trim().toLowerCase()] = true;
                    }
                }
                var matchedExclude = [];
                for (var ai = 0; ai < avail.length; ai++) {
                    var cand = avail[ai];
                    if (!cand || typeof cand !== "object") {
                        continue;
                    }
                    var candOrig = cand.original ? String(cand.original).trim().toLowerCase() : "";
                    var candRem = cand.remapped ? String(cand.remapped).trim().toLowerCase() : "";
                    if (!excludeNameSet[candOrig] && !excludeNameSet[candRem]) {
                        continue;
                    }
                    if (
                        (typeof cand.position !== "undefined" && outcomePosSkip[String(cand.position)]) ||
                        (candOrig && outcomeNameSkip[candOrig]) ||
                        (candRem && outcomeNameSkip[candRem])
                    ) {
                        continue;
                    }
                    var exObj = {
                        original: cand.original,
                        remapped: cand.remapped,
                        position: cand.position,
                    };
                    if (typeof cand.unique_count === "number" && isFinite(cand.unique_count)) {
                        exObj.unique_count = cand.unique_count;
                    }
                    matchedExclude.push(exObj);
                }
                if (matchedExclude.length > 0) {
                    if ((!Array.isArray(parsed.selectedFeatures) || parsed.selectedFeatures.length === 0) && !this.filterFeatures) {
                        this.filterFeatures = true;
                    }
                    var baseExcluded = Array.isArray(this.excludeFeatures) ? this.excludeFeatures : [];
                    var mergedExcluded = removeDuplicateObjectsByKey(baseExcluded.concat(matchedExclude), "position");
                    this.excludeFeatures = mergedExcluded;
                    this.seedFieldOptions("excludeFeatures");
                    this.resampleSelectionChange(this.excludeFeatures, "excludeFeatures");
                    var shieldToastKey = String(parsed.fileId) + ":" + String(parsed.ts || "");
                    if (this._lastShieldToastKey !== shieldToastKey) {
                        this._lastShieldToastKey = shieldToastKey;
                        this.$message.info(
                            this.$tc("views.apps.supervised_learning.analysis.components.FileDetails.messages.leakage_shield_excluded", matchedExclude.length, {
                                count: matchedExclude.length
                            })
                        );
                    }
                }
            }
            if (parsed.imbalanceSampling) {
                var nextSampling = String(parsed.imbalanceSampling).toLowerCase().trim();
                if (nextSampling === "none" || nextSampling === "down" || nextSampling === "up" || nextSampling === "smote") {
                    this.imbalanceSampling = nextSampling;
                }
            }
            var hydratedNotes = [];
            if (typeof parsed.groupColumn !== "undefined" && parsed.groupColumn !== null) {
                var rawGroup = Array.isArray(parsed.groupColumn) ? parsed.groupColumn[0] : parsed.groupColumn;
                var resolvedGroup = this.resolveColumnCandidate(rawGroup, avail);
                if (resolvedGroup) {
                    this.groupColumn = [resolvedGroup];
                    this.seedFieldOptions("groupColumn");
                    this.resampleSelectionChange(this.groupColumn, "groupColumn");
                    hydratedNotes.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.handoff.donor_id", { column: resolvedGroup.original }));
                }
            }
            var hydratedBatch = null;
            if (typeof parsed.batchColumn !== "undefined" && parsed.batchColumn !== null) {
                var rawBatch = Array.isArray(parsed.batchColumn) ? parsed.batchColumn[0] : parsed.batchColumn;
                var resolvedBatch = this.resolveColumnCandidate(rawBatch, avail);
                if (resolvedBatch) {
                    hydratedBatch = resolvedBatch;
                    this.batchColumn = [resolvedBatch];
                    this.seedFieldOptions("batchColumn");
                    this.resampleSelectionChange(this.batchColumn, "batchColumn");
                }
            }
            var appliedBatchMethod = "";
            if (typeof parsed.batchAdjustMethod === "string" && parsed.batchAdjustMethod.trim()) {
                var nextBatchMethod = parsed.batchAdjustMethod.toLowerCase().trim();
                if (VALID_BATCH_METHODS[nextBatchMethod]) {
                    this.batchAdjustMethod = nextBatchMethod;
                    appliedBatchMethod = nextBatchMethod;
                }
            } else if (hydratedBatch && this.batchAdjustMethod === "none") {
                this.batchAdjustMethod = "eb_combat";
                appliedBatchMethod = "eb_combat";
            }
            if (hydratedBatch) {
                if (appliedBatchMethod && appliedBatchMethod !== "none") {
                    hydratedNotes.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.handoff.batch_with_method", {
                        column: hydratedBatch.original,
                        method: this.getBatchMethodShortLabel(appliedBatchMethod)
                    }));
                } else {
                    hydratedNotes.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.handoff.batch_only", {
                        column: hydratedBatch.original
                    }));
                }
            } else if (appliedBatchMethod && appliedBatchMethod !== "none") {
                hydratedNotes.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.handoff.batch_adjust_only", {
                    method: this.getBatchMethodShortLabel(appliedBatchMethod)
                }));
            }
            var hasExtendedHandoff = hydratedNotes.length > 0;
            if (Array.isArray(parsed.survivalTimeColumn) && parsed.survivalTimeColumn.length > 0) {
                this.survivalTimeColumn = parsed.survivalTimeColumn.slice(0, 1);
                this.seedFieldOptions("survivalTimeColumn");
                this.resampleSelectionChange(this.survivalTimeColumn, "survivalTimeColumn");
            }
            if (parsed.outcome && (typeof parsed.outcome === "object" || (typeof parsed.outcome === "string" && parsed.outcome.trim()))) {
                var resolvedOutcome = this.resolveColumnCandidate(parsed.outcome, avail);
                if (resolvedOutcome && (!Array.isArray(this.selectedOutcome) || this.selectedOutcome.length === 0)) {
                    this.selectedOutcome = [resolvedOutcome];
                    this.seedFieldOptions("selectedOutcome");
                    this.resampleSelectionChange([resolvedOutcome], "selectedOutcome");
                    hydratedNotes.push(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.handoff.outcome", { column: resolvedOutcome.original }));
                }
            }
            if (hasExtendedHandoff && hydratedNotes.length > 0) {
                var handoffToastKey = String(parsed.fileId) + ":" + String(parsed.ts || "") + ":" + hydratedNotes.join("|");
                if (this._lastHandoffFieldsToastKey !== handoffToastKey) {
                    this._lastHandoffFieldsToastKey = handoffToastKey;
                    this.$message.info(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.handoff_applied", { notes: hydratedNotes.join(", ") }));
                }
            }
            if (parsed.presetKey && typeof parsed.presetKey === "string") {
                this.$emit("apply-preset-hint", {
                    fileId: this.primarySelectedFileId,
                    presetKey: String(parsed.presetKey).trim(),
                    ts: parsed.ts || 0,
                });
            }
            if (shouldDelete) {
                this.clearPendingOutcomeHint();
            }
        },
        buildAssayPresetMethods(preset) {
            var hasNa = Boolean(this.profileSummary && Number(this.profileSummary.overall_na_pct) > 0);
            return buildCanonicalAssayPresetMethods(preset, hasNa);
        },
        isAssayPresetActive(preset) {
            var hasNa = Boolean(this.profileSummary && Number(this.profileSummary.overall_na_pct) > 0);
            return checkAssayPresetActive(preset, this.selectedPreProcess, hasNa);
        },
        applyAssayPreset(preset) {
            var methods = this.buildAssayPresetMethods(preset);
            if (methods.length === 0) {
                return;
            }
            this.selectedPreProcess = methods;
            this.handlePreProcessChange(methods);
            this.$message.success(
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.preset_applied", {
                    label: preset.label,
                    methods: this.selectedPreProcess.join(", ")
                })
            );
        },
        handleProfileSelectOutcome(col) {
            if (!col || typeof col !== "object") {
                return;
            }
            this.clearPendingOutcomeHint();
            var obj = {
                original: col.original,
                remapped: col.remapped,
                position: col.position,
            };
            if (typeof col.unique_count === "number" && isFinite(col.unique_count) && col.unique_count >= 2) {
                obj.unique_count = col.unique_count;
            }
            this.selectedOutcome = [obj];
            this.seedFieldOptions("selectedOutcome");
            this.resampleSelectionChange([obj], "selectedOutcome");
            this.$message.success(
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.response_set", { column: obj.original })
            );
        },
        handleProfileExcludeColumns(cols) {
            if (!Array.isArray(cols) || cols.length === 0) {
                return;
            }
            var outcomePosSet = Object.create(null);
            var curOutcomes = Array.isArray(this.selectedOutcome) ? this.selectedOutcome : [];
            for (var o = 0; o < curOutcomes.length; o++) {
                if (curOutcomes[o] && typeof curOutcomes[o].position !== "undefined") {
                    outcomePosSet[String(curOutcomes[o].position)] = true;
                }
            }
            var mapped = [];
            for (var i = 0; i < cols.length; i++) {
                var c = cols[i];
                if (!c || typeof c !== "object" || outcomePosSet[String(c.position)]) {
                    continue;
                }
                mapped.push({
                    original: c.original,
                    remapped: c.remapped,
                    position: c.position,
                });
            }
            if (mapped.length === 0) {
                return;
            }
            var existing = Array.isArray(this.excludeFeatures) ? this.excludeFeatures : [];
            var prevCount = existing.length;
            this.filterFeatures = true;
            var merged = removeDuplicateObjectsByKey(existing.concat(mapped), "position");
            var addedCount = merged.length - prevCount;
            this.excludeFeatures = merged;
            this.seedFieldOptions("excludeFeatures");
            this.resampleSelectionChange(merged, "excludeFeatures");
            if (addedCount > 0) {
                this.$message.success(
                    this.$tc("views.apps.supervised_learning.analysis.components.FileDetails.messages.excluded_flagged", addedCount, { count: addedCount })
                );
            } else {
                this.$message.info(this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.flagged_already_excluded"));
            }
        },
        handleProfileApplyPreprocess(methods) {
            if (!Array.isArray(methods) || methods.length === 0) {
                return;
            }
            var enabledSet = Object.create(null);
            for (var i = 0; i < this.selectedPreProcessOptions.length; i++) {
                var opt = this.selectedPreProcessOptions[i];
                if (opt && !opt.disabled) {
                    enabledSet[opt.value] = true;
                }
            }
            var valid = [];
            for (var j = 0; j < methods.length; j++) {
                var m = methods[j];
                if (enabledSet[m] && valid.indexOf(m) === -1) {
                    valid.push(m);
                }
            }
            if (valid.length === 0) {
                return;
            }
            this.selectedPreProcess = valid;
            this.handlePreProcessChange(valid);
            this.$message.success(
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.preprocessing_applied", {
                    methods: this.selectedPreProcess.join(", ")
                })
            );
        },
        shouldCollapseTags: function (list) {
            return Array.isArray(list) && list.length > 6;
        },
        getAvailableFeaturesIndex: function () {
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (this._availIdxRef === avail && this._availIdxLen === avail.length && this._availIdx) {
                return this._availIdx;
            }
            var len = avail.length;
            var lowerOrig = new Array(len);
            var lowerRem = new Array(len);
            var posStr = new Array(len);
            for (var i = 0; i < len; i++) {
                var item = avail[i];
                var orig = item && typeof item.original !== "undefined" && item.original !== null ? String(item.original).toLowerCase() : "";
                var rem = item && typeof item.remapped !== "undefined" && item.remapped !== null ? String(item.remapped).toLowerCase() : orig;
                lowerOrig[i] = orig;
                lowerRem[i] = rem;
                posStr[i] = item && typeof item.position !== "undefined" && item.position !== null ? String(item.position) : "";
            }
            this._availIdxRef = avail;
            this._availIdxLen = len;
            this._availIdx = {
                list: avail,
                lowerOrig: lowerOrig,
                lowerRem: lowerRem,
                posStr: posStr,
            };
            return this._availIdx;
        },
        buildFieldOptionWindow: function (field, query) {
            var idx = this.getAvailableFeaturesIndex();
            var avail = idx.list;
            var currentSelected = Array.isArray(this[field]) ? this[field] : [];
            var trimmed = String(query || "").trim();

            if (avail.length === 0) {
                var existing = Array.isArray(this.optionsByField[field]) ? this.optionsByField[field] : [];
                var fallbackSelected = currentSelected.slice(0, MAX_SELECTED_ANCHORS);
                var fallbackCombined = removeDuplicateObjectsByKey(fallbackSelected.concat(existing.slice(0, MAX_FEATURE_OPTIONS)), "position");
                this.$set(this.optionsByField, field, fallbackCombined);
                this.$set(this.truncatedMetaByField, field, { shown: fallbackCombined.length, total: fallbackCombined.length, truncated: 0 });
                return false;
            }

            var matched = [];
            var totalMatched = 0;
            if (!trimmed) {
                totalMatched = avail.length;
                matched = avail.slice(0, MAX_FEATURE_OPTIONS);
            } else {
                var lower = trimmed.toLowerCase();
                var lowerOrig = idx.lowerOrig;
                var lowerRem = idx.lowerRem;
                var posStr = idx.posStr;
                var exactHits = [];
                var prefixHits = [];
                var substrHits = [];
                for (var i = 0; i < avail.length; i++) {
                    var origL = lowerOrig[i];
                    var remL = lowerRem[i];
                    var posO = origL.indexOf(lower);
                    var posR = posO === -1 && remL !== origL ? remL.indexOf(lower) : -1;
                    var posMatch = posO === -1 && posR === -1 && posStr[i] === lower;
                    if (posO === -1 && posR === -1 && !posMatch) {
                        continue;
                    }
                    totalMatched += 1;
                    if (origL === lower || remL === lower || posMatch) {
                        if (exactHits.length < MAX_FEATURE_OPTIONS) {
                            exactHits.push(avail[i]);
                        }
                    } else if (posO === 0 || posR === 0) {
                        if (prefixHits.length < MAX_FEATURE_OPTIONS) {
                            prefixHits.push(avail[i]);
                        }
                    } else if (substrHits.length < MAX_FEATURE_OPTIONS) {
                        substrHits.push(avail[i]);
                    }
                }
                matched = exactHits.concat(prefixHits, substrHits);
                if (matched.length > MAX_FEATURE_OPTIONS) {
                    matched = matched.slice(0, MAX_FEATURE_OPTIONS);
                }
            }

            var anchoredSelected = currentSelected.length > MAX_SELECTED_ANCHORS
                ? currentSelected.slice(0, MAX_SELECTED_ANCHORS)
                : currentSelected;
            var combined = anchoredSelected.length > 0
                ? removeDuplicateObjectsByKey(anchoredSelected.concat(matched), "position")
                : matched;

            this.$set(this.optionsByField, field, combined);
            this.$set(this.truncatedMetaByField, field, {
                shown: matched.length,
                total: totalMatched,
                truncated: Math.max(0, totalMatched - matched.length),
            });
            return true;
        },
        filterFeatureField: function (userInput, field) {
            var q = typeof userInput === "string" ? userInput : "";
            if (this._fieldQueries) {
                this._fieldQueries[field] = q;
            }
            if (this.buildFieldOptionWindow(field, q)) {
                return;
            }
            this.filterAvaliableFeaturesDisplay(q, field);
        },
        handleFeatureDropdownVisible: function (visible, field) {
            if (!visible && this._fieldQueries && this._fieldQueries[field]) {
                this._fieldQueries[field] = "";
                this.buildFieldOptionWindow(field, "");
            }
        },
        seedFieldOptions: function (field) {
            var activeQuery = this._fieldQueries && this._fieldQueries[field] ? this._fieldQueries[field] : "";
            this.buildFieldOptionWindow(field, activeQuery);
        },
        seedAllFieldOptions: function () {
            for (var i = 0; i < FEATURE_FIELDS.length; i++) {
                this.seedFieldOptions(FEATURE_FIELDS[i]);
            }
        },
        handlePreProcessChange(nextValues) {
            if (!Array.isArray(nextValues) || nextValues.length < 2) {
                return;
            }
            // Keep the most recently selected option when an incompatible pair exists
            var conflictMap = this.preProcessConflictMap;
            var cleaned = [];
            for (var i = nextValues.length - 1; i >= 0; i--) {
                var val = nextValues[i];
                var peers = conflictMap[val] || [];
                var hasLaterConflict = false;
                for (var j = 0; j < cleaned.length; j++) {
                    if (peers.indexOf(cleaned[j]) !== -1) {
                        hasLaterConflict = true;
                        break;
                    }
                }
                if (!hasLaterConflict) {
                    cleaned.unshift(val);
                }
            }
            if (cleaned.length !== nextValues.length) {
                this.selectedPreProcess = cleaned;
            }
        },
        formatPartitionSplitTooltip(val) {
            const training = Math.round(val);
            const testing = Math.round(100 - training);
            const message =
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.training") +
                ": " +
                training +
                "% - " +
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.testing") +
                ": " +
                testing +
                "%";

            return message;
        },
        fetchHeaderSuggestions(userInput, inputType) {
            if (this._suggestCancelSources[inputType]) {
                this._suggestCancelSources[inputType].cancel("Superseded suggestion request");
            }
            var source = axios.CancelToken.source();
            this._suggestCancelSources[inputType] = source;
            var reqId = (this._suggestSeq[inputType] || 0) + 1;
            this._suggestSeq[inputType] = reqId;

            this.loading[inputType] = true;
            ApiGetSimonHeaderSuggest(this.selectedFiles, userInput, { cancelToken: source.token })
                .then((response) => {
                    if (reqId !== this._suggestSeq[inputType]) {
                        return;
                    }
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                        var currentSelected = Array.isArray(this[inputType]) ? this[inputType].slice(0, MAX_SELECTED_ANCHORS) : [];
                        var remoteList = response.data.message;
                        var remoteCapped = remoteList.slice(0, MAX_FEATURE_OPTIONS);
                        var merged = removeDuplicateObjectsByKey(currentSelected.concat(remoteCapped), "position");
                        this.$set(this.optionsByField, inputType, merged);
                        this.$set(this.truncatedMetaByField, inputType, {
                            shown: remoteCapped.length,
                            total: remoteList.length,
                            truncated: Math.max(0, remoteList.length - remoteCapped.length),
                        });
                    }
                    this.loading[inputType] = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqId === this._suggestSeq[inputType]) {
                        this.loading[inputType] = false;
                    }
                    console.log(error);
                });
        },
        /** On user Input search available Features and suggest some results */
        filterAvaliableFeaturesDisplay(userInput, inputType) {
            if (this._debouncedSuggest && this._debouncedSuggest[inputType]) {
                this._debouncedSuggest[inputType](userInput);
            } else {
                this.fetchHeaderSuggestions(userInput, inputType);
            }
        },
        /** On user focus display first capped features in drop-down */
        selectAvaliableFeaturesDisplay(inputType) {
            if (Array.isArray(this.avaliableFeatures) && this.avaliableFeatures.length > 0) {
                var curOpts = this.optionsByField[inputType] || [];
                if (curOpts.length === 0) {
                    this.buildFieldOptionWindow(inputType, "");
                }
                return;
            }
            var currentOpts = this.optionsByField[inputType] || [];
            if (currentOpts.length <= 1) {
                this.fetchHeaderSuggestions("", inputType);
            }
        },
        resampleSelectionChange(selected, variable) {
            const selectors = FEATURE_FIELDS;

            if (variable === "selectedFeatures") {
                const selectedFeaturesIndex = findObjectIndexByKey(this.selectedFeatures, "remapped", "ALL");
                if (this.filterFeatures === true && selectedFeaturesIndex === -1) {
                    this.filterFeatures = false;
                } else if (this.filterFeatures === true && selectedFeaturesIndex > -1) {
                    this.selectedFeatures = [
                        {
                            original: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                            position: -1,
                            remapped: "ALL",
                        },
                    ];
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.message_1"),
                        type: "warning",
                    });
                }
            }
            const getFeatureKey = (item) => {
                if (item !== null && typeof item === "object") {
                    if (item.remapped) {
                        return "r:" + item.remapped;
                    }
                    if (item.original) {
                        return "o:" + item.original;
                    }
                    return "p:" + item.position;
                }
                return item;
            };
            var selectedKeySet = Object.create(null);
            var selList = Array.isArray(selected) ? selected : [];
            for (var sk = 0; sk < selList.length; sk++) {
                selectedKeySet[String(getFeatureKey(selList[sk]))] = true;
            }

            for (var i = 0, l = selectors.length; i < l; i++) {
                if (selectors[i] !== variable) {
                    if (variable === "selectedOutcome" && selectors[i] === "selectedFormula") {
                        continue;
                    } else if (variable === "selectedFormula" && selectors[i] === "selectedOutcome") {
                        continue;
                    } else if (variable === "batchColumn" && selectors[i] === "groupColumn") {
                        continue;
                    } else if (variable === "groupColumn" && selectors[i] === "batchColumn") {
                        continue;
                    }
                    var currentList = this[selectors[i]] || [];
                    var remaining = [];
                    for (var r = 0; r < currentList.length; r++) {
                        if (!selectedKeySet[String(getFeatureKey(currentList[r]))]) {
                            remaining.push(currentList[r]);
                        }
                    }
                    if (remaining.length !== currentList.length) {
                        var allObjectsWithPos = remaining.every(function (item) {
                            return item !== null && typeof item === "object" && "position" in item;
                        });
                        this[selectors[i]] = allObjectsWithPos ? removeDuplicateObjectsByKey(remaining, "position") : remaining;
                    }
                }
            }

            this.checkFormula();
        },
        formatFormulaTerms: function (list, sep, maxTerms) {
            if (!Array.isArray(list) || list.length === 0) {
                return "";
            }
            var limit = typeof maxTerms === "number" && maxTerms > 0 ? maxTerms : MAX_FORMULA_TERMS;
            var count = Math.min(list.length, limit);
            var parts = [];
            for (var i = 0; i < count; i++) {
                var item = list[i];
                if (item && typeof item === "object") {
                    parts.push(item.original || item.remapped || "");
                } else if (item !== null && typeof item !== "undefined") {
                    parts.push(String(item));
                }
            }
            var joined = parts.join(sep);
            if (list.length > limit) {
                joined += " " + this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.formula_more_terms", {
                    count: (list.length - limit).toLocaleString(),
                });
            }
            return joined;
        },
        checkFormula() {
            var allExcludeFeatures = [].concat(
                this.excludeFeatures,
                this.selectedOutcome,
                this.selectedFormula,
                this.timeSeriesDate,
                this.selectedClasses,
                this.groupColumn,
                this.survivalTimeColumn,
                this.batchColumn,
                this.residualizeCovariates
            );
            var allExcludeFeaturesUnique = removeDuplicateObjectsByKey(allExcludeFeatures, "position");
            var rhsPredictors = this.formatFormulaTerms(this.selectedFeatures, " + ", MAX_FORMULA_TERMS);
            var excludeSuffix =
                this.filterFeatures === true && allExcludeFeaturesUnique.length > 0
                    ? " - (-" + this.formatFormulaTerms(allExcludeFeaturesUnique, ", -", MAX_FORMULA_TERMS) + ")"
                    : "";

            // Construct regression formula if any regression fields are selected
            if (this.selectedFeatures.length > 0 && this.selectedFormula.length > 0) {
                this.regressionFormula =
                    this.formatFormulaTerms(this.selectedFormula, " + ", MAX_FORMULA_TERMS) +
                    " ~ " +
                    rhsPredictors +
                    excludeSuffix;
            } else {
                this.regressionFormula = "";
            }

            // Construct classification formula if any classification fields are selected
            if (this.selectedFeatures.length > 0 && this.selectedOutcome.length > 0) {
                var clsFormulas = [];
                for (var oi = 0; oi < this.selectedOutcome.length; oi++) {
                    var outcome = this.selectedOutcome[oi];
                    var outcomeLabel = outcome && outcome.original ? outcome.original : "";
                    clsFormulas.push(outcomeLabel + " ~ " + rhsPredictors + excludeSuffix);
                }
                this.classificationFormula = clsFormulas;
            } else {
                this.classificationFormula = [];
            }
        },
        /** On Clear button click clear all selections (aligned with store/modules/apps.js defaults) */
        clearSelection() {
            this.clearPendingOutcomeHint();
            if (this._debouncedSaveDraft && typeof this._debouncedSaveDraft.clear === "function") {
                this._debouncedSaveDraft.clear();
            }
            var uid = getActivePersistenceUser();
            if (uid > 0 && this.primarySelectedFileId !== null) {
                clearPredictiveDraft(uid, this.primarySelectedFileId);
            }
            this._isHydratingFileDetails = true;
            this.selectedFeatures = [];
            this.excludeFeatures = [];
            this.selectedPartitionSplit = 75;
            this.modelProcessingTimeLimit = 5;
            this.selectedOutcome = [];
            this.selectedClasses = [];
            this.selectedFormula = [];
            this.timeSeriesDate = [];
            this.selectedPreProcess = ["center", "scale"];
            this.outcomeMode = "classification";
            this.survivalTimeColumn = [];
            this.groupColumn = [];
            this.batchColumn = [];
            this.batchAdjustMethod = "none";
            this.residualizeCovariates = [];
            this.cvConfig = { method: "repeatedcv", folds: 10, repeats: 2 };
            this.imbalanceSampling = "none";
            this.permuteLabels = false;
            this.regressionFormula = "";
            this.classificationFormula = [];
            this.optionsByField = createEmptyOptionsByField();
            this.truncatedMetaByField = createEmptyTruncatedMetaByField();
            this._fieldQueries = Object.create(null);

            this.filterFeatures = false;
            this.seedAllFieldOptions();

            var self = this;
            this.$nextTick(function () {
                self._isHydratingFileDetails = false;
            });

            this.$message({
                message: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.messages.cleared"),
                type: "success"
            });
        },
        /** Copy some string to clipboard */
        copyToClipboard(content, event) {
            clipboard(content, event);
        }
    },
    watch: {
        advancedCollapseNames: function (newVal) {
            if (this._isHydratingFileDetails) {
                return;
            }
            var clean = sanitizeAdvancedCollapseNames(newVal);
            writeSessionState(ADVANCED_COLLAPSE_SCOPE, clean);
            var uid = getActivePersistenceUser();
            if (uid > 0) {
                saveUserWorkspacePatch(uid, "predictiveSetup", { advancedCollapseNames: clean });
            }
        },
        draftSignature: function () {
            if (this.isHydratingSetupState) {
                return;
            }
            if (this._debouncedSaveDraft) {
                this._debouncedSaveDraft();
            }
        },
        backwardSelection: function(newVal) {
            if (newVal === true && this.permuteLabels) {
                this.permuteLabels = false;
            }
        },
        filterFeatures: function (newVal) {
            const currentOpts = Array.isArray(this.optionsByField.selectedFeatures) ? this.optionsByField.selectedFeatures : [];
            const avaliableIndex = findObjectIndexByKey(currentOpts, "remapped", "ALL");

            if (newVal === true) {
                const allSwitch = {
                    original: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                    position: -1,
                    remapped: "ALL"
                };
                if (avaliableIndex === -1) {
                    this.$set(this.optionsByField, "selectedFeatures", [allSwitch].concat(currentOpts));
                }
                this.selectedFeatures = [allSwitch];
            } else {
                this.excludeFeatures = [];
                this.selectedFeatures = (this.selectedFeatures || []).filter(function (item) {
                    return !item || item.remapped !== "ALL";
                });
                if (avaliableIndex > -1) {
                    this.$set(
                        this.optionsByField,
                        "selectedFeatures",
                        currentOpts.filter(function (item) {
                            return !item || item.remapped !== "ALL";
                        })
                    );
                }
            }
            this.checkFormula();
        },
        primarySelectedFileId: function(newId, oldId) {
            if (newId !== oldId) {
                if (this._debouncedSaveDraft && typeof this._debouncedSaveDraft.clear === "function") {
                    this._debouncedSaveDraft.clear();
                }
                this.profileColumns = [];
                this.profileSummary = null;
                this.profileError = "";
                this.profileErrorObj = null;
                this.showLongitudinalDialog = false;
                this.publishDatasetProfile(null, [], null);
                if (oldId !== null && newId !== null) {
                    this.batchColumn = [];
                    this.batchAdjustMethod = "none";
                    this.residualizeCovariates = [];
                    this.timeSeriesDate = [];
                }
                if (newId !== null) {
                    this.loadDatasetProfile(newId);
                }
            }
        },
        avaliableFeatures: function () {
            this._availIdxRef = null;
            this._availIdx = null;
            this._fieldQueries = Object.create(null);
            this.optionsByField = createEmptyOptionsByField();
            this.truncatedMetaByField = createEmptyTruncatedMetaByField();
            this.seedAllFieldOptions();
            var self = this;
            this.$nextTick(function () {
                self.consumePendingOutcomeHint(true);
            });
        },
        excludeFeatures: function () {
            this.seedFieldOptions("excludeFeatures");
            this.checkFormula();
        },
        selectedFeatures: function () {
            this.seedFieldOptions("selectedFeatures");
            this.checkFormula();
        },
        selectedOutcome: function () {
            this.seedFieldOptions("selectedOutcome");
            this.checkFormula();
        },
        selectedClasses: function () {
            this.seedFieldOptions("selectedClasses");
            this.checkFormula();
        },
        survivalTimeColumn: function() {
            this.seedFieldOptions("survivalTimeColumn");
            this.checkFormula();
        },
        groupColumn: function() {
            this.seedFieldOptions("groupColumn");
            this.checkFormula();
        },
        timeSeriesDate: function() {
            this.seedFieldOptions("timeSeriesDate");
            this.checkFormula();
        },
        batchColumn: function() {
            this.seedFieldOptions("batchColumn");
            this.checkFormula();
        },
        residualizeCovariates: function() {
            this.seedFieldOptions("residualizeCovariates");
            this.checkFormula();
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.setup-mode-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    padding: 10px 12px;
    margin-bottom: 12px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;

    .mode-selector-group,
    .assay-preset-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .strip-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
        margin-right: 2px;
    }

    .assay-chip {
        appearance: none;
        display: inline-flex;
        align-items: center;
        padding: 4px 10px;
        font-size: 12px;
        line-height: 1.3;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        background-color: #ffffff;
        color: #334155;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        &:hover {
            border-color: #2563eb;
            color: #1d4ed8;
            background-color: #eff6ff;
        }

        &.is-active {
            border-color: #2563eb;
            background-color: #2563eb;
            color: #ffffff;
        }
    }
}

.immunology-advanced-row {
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px dashed #e2e8f0;
}

.permute-control-box {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background-color: #fffbeb;
    min-height: 40px;
    box-sizing: border-box;

    &.is-disabled {
        background-color: #f8fafc;
        opacity: 0.72;
    }

    .permute-copy {
        min-width: 0;
        flex: 1 1 auto;
    }

    .permute-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    .permute-title {
        font-size: 13px;
        font-weight: 600;
        color: #1e293b;
    }

    .permute-info-icon {
        color: #64748b;
        cursor: help;
    }

    .permute-hint {
        margin-top: 2px;
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.35;
    }
}

.file-details-recovery-card {
    margin-bottom: 12px;
}

.mode-validation-warnings {
    margin-top: 10px;
}

.donor-leakage-banner {
    margin-top: 10px;
    padding: 9px 12px;
    border-radius: 8px;
    border: 1px solid #fcd34d;
    background-color: #fffbeb;
    color: #92400e;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    font-size: 12.5px;
    line-height: 1.4;

    .donor-leakage-copy {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1 1 280px;
        min-width: 0;
    }

    .donor-leakage-icon {
        font-size: 16px;
        color: #d97706;
        flex-shrink: 0;
    }
}

.longitudinal-helper-bar {
    margin-top: 10px;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #99f6e4;
    background: linear-gradient(90deg, #f0fdfa 0%, #eef2ff 100%);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    font-size: 12.5px;
    color: #134e4a;

    .longitudinal-pill-copy {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        flex: 1 1 260px;
        min-width: 0;
    }

    .longitudinal-pill-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background-color: #0d9488;
        color: #ffffff;
        font-size: 11px;
        font-weight: 600;
        flex-shrink: 0;
    }

    .longitudinal-pill-text {
        line-height: 1.35;
        color: #1e293b;
    }

    .longitudinal-launch-btn {
        border-color: #0d9488;
        color: #0f766e;
        background-color: #ffffff;
        font-weight: 500;

        &:hover,
        &:focus {
            border-color: #0f766e;
            background-color: #0d9488;
            color: #ffffff;
        }
    }
}

.stage2-advanced-collapse {
    margin-top: 12px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;

    /deep/ .el-collapse-item__header {
        background-color: #f8fafc;
        padding: 0 12px;
        min-height: 40px;
        height: auto;
        line-height: 1.4;
        border-bottom-color: #e2e8f0;
    }

    /deep/ .el-collapse-item__wrap {
        border-bottom-color: #e2e8f0;
        background-color: #ffffff;
    }

    /deep/ .el-collapse-item__content {
        padding: 12px;
    }

    .collapse-header-inner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        width: 100%;
        padding: 6px 8px 6px 0;
    }

    .collapse-header-title {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        font-weight: 600;
        color: #334155;
    }

    .collapse-summary-chips {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .collapse-chip {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 500;
        background-color: #e2e8f0;
        color: #475569;
        line-height: 1.35;

        &.is-active {
            background-color: #dbeafe;
            color: #1d4ed8;
            font-weight: 600;
        }

        &.is-neutral {
            background-color: #eef2ff;
            color: #3730a3;
        }

        &.is-warn {
            background-color: #fef3c7;
            color: #92400e;
            border: 1px solid #fcd34d;
        }
    }

    .batch-info-caption {
        margin-top: 8px;
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.4;
        display: flex;
        align-items: flex-start;
        gap: 6px;

        i {
            margin-top: 2px;
            color: #0d9488;
            flex-shrink: 0;
        }
    }

    .inline-amber-note {
        margin-top: 8px;
        padding: 7px 10px;
        border-radius: 6px;
        border: 1px solid #fcd34d;
        background-color: #fffbeb;
        color: #92400e;
        font-size: 12px;
        line-height: 1.4;
        display: flex;
        align-items: flex-start;
        gap: 6px;

        i {
            margin-top: 2px;
            color: #d97706;
            flex-shrink: 0;
        }
    }

    .cv-controls-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 20px;
    }

    .cv-control-item {
        display: inline-flex;
        align-items: center;
        gap: 8px;
    }

    .cv-control-label {
        font-size: 12.5px;
        font-weight: 600;
        color: #334155;
    }
}

.stat-badges {
    padding-top: 10px;
    display: flex;
    flex-wrap: wrap;
    row-gap: 10px;

    .el-badge {
        margin-right: 16px;
        margin-bottom: 6px;
    }

    .clear-btn-col {
        display: flex;
        justify-content: flex-end;
    }

    .formula-placeholder {
        width: 100%;
        padding-top: 10px;
        display: flex;
        flex-wrap: wrap;
        gap: 8px 15px;

        > div {
            max-width: 100%;
            min-width: 0;

            .formula-title {
                font-size: 14px;
            }
            .formula-tag {
                margin-top: 5px;
                white-space: normal;
                word-break: break-word;
                height: auto;
                line-height: 1.4;
                padding: 4px 8px;
                max-width: 100%;
                &:not(:last-child) {
                    margin-right: 5px;
                }
            }
        }
    }
}

.file-details-profiler {
    margin-bottom: 14px;
}

.analysis-options-row {
    row-gap: 8px;
    &:not(:last-child) {
        margin-bottom: 8px;
    }
}

.analysis-option {
    min-width: 0;

    .field-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        min-height: 25px;
    }

    .field-title {
        min-height: 25px;
        line-height: 25px;
        font-size: 14px;
        display: inline-block;
        max-width: 100%;
        word-break: break-word;
    }

    .coming-soon-tag {
        font-size: 10px;
        height: 18px;
        line-height: 16px;
        padding: 0 5px;
        color: #8492a6;
        border-color: #d9dde7;
    }
}

.preprocess-opt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
}

.preprocess-opt-key {
    color: #8492a6;
    font-size: 13px;
    flex-shrink: 0;
}

.preprocess-opt-desc {
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
}

.preprocess-conflict-note {
    color: #c0c4cc;
    font-size: 11px;
    margin-left: 4px;
}

.predictor-switch-wrap {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    width: 100%;
    min-width: 0;

    .predictor-switch-col {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        flex-shrink: 0;
    }

    .predictor-switch-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
        white-space: nowrap;
    }

    .predictor-switch {
        flex-shrink: 0;
        margin-bottom: 10px;
    }

    .predictor-select-wrap {
        flex: 1 1 auto;
        min-width: 0;
    }
}

.partition-option {
    /deep/ .el-slider {
        .el-slider__runway.show-input {
            margin-right: 0;
            width: 100%;
        }
        .el-slider__input {
            float: none;
            margin-top: 6px;
            width: 100%;
            max-width: 140px;
        }
    }
}

.box-card {
    /deep/ .el-alert {
        padding-left: 5px;
        padding-right: 5px;
    }
    .alert-na-title {
        width: 65%;
        float: left;
    }
    .alert-na-desc {
        width: 35%;
        float: right;
        text-align: center;
    }
    .alert-samples-title {
        width: 65%;
        float: left;
    }
    .alert-samples-desc {
        width: 35%;
        float: right;
        text-align: center;
    }
    .flud-selects {
        width: 100%;
        overflow: hidden;
    }
}

@media only screen and (max-width: 767px) {
    .stat-badges {
        .clear-btn-col {
            justify-content: flex-start;
        }
        .clear-btn {
            width: 100%;
        }
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
/* Dropdown el-select max height */
.multipleDropdownSelect {
    .el-select-dropdown__wrap {
        max-height: 471px;
    }
}

.el-select-dropdown__item.feature-opt-hint {
    font-size: 11px;
    color: #909399 !important;
    text-align: center;
    border-top: 1px solid #ebeef5;
    margin-top: 2px;
    cursor: default;
}

@media only screen and (max-width: 767px) {
    .multipleDropdownSelect {
        .el-select-dropdown__wrap {
            max-height: 55vh;
        }
    }
}
</style>
