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
                                <div class="formula-title">Regression</div>
                                <el-tag class="formula-tag" type="info" size="mini">{{ regressionFormula }}</el-tag>
                            </div>
                            <div v-if="classificationFormula.length > 0">
                                <div class="formula-title">Classification</div>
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
                :error-message="profileError"
                :selected-outcome-positions="selectedOutcomePositions"
                :excluded-positions="excludedFeaturePositions"
                :current-pre-process="selectedPreProcess"
                :default-expanded="profilerDefaultExpanded"
                @select-outcome="handleProfileSelectOutcome"
                @exclude-columns="handleProfileExcludeColumns"
                @apply-preprocess="handleProfileApplyPreprocess"
            ></dataset-profiler>

            <div class="setup-mode-strip">
                <div class="mode-selector-group">
                    <span class="strip-label">
                        {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.outcome_mode.title") : "Outcome Mode" }}:
                    </span>
                    <el-radio-group v-model="outcomeMode" size="mini">
                        <el-radio-button label="classification">Classification</el-radio-button>
                        <el-radio-button label="regression">Continuous Regression</el-radio-button>
                        <el-radio-button label="survival">Survival (Cox)</el-radio-button>
                    </el-radio-group>
                </div>
                <div class="assay-preset-group" role="group" aria-label="Assay preprocessing presets">
                    <span class="strip-label">
                        {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.assay_presets.title") : "Assay Presets" }}:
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
                        <el-switch class="predictor-switch" v-model="filterFeatures"></el-switch>
                        <div class="predictor-select-wrap">
                            <el-tooltip placement="top">
                                <div slot="content">
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.description") }}
                                </div>
                                <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.title") }}</span>
                            </el-tooltip>
                            <el-select
                                class="flud-selects"
                                popper-class="multipleDropdownSelect"
                                v-model="selectedFeatures"
                                multiple
                                filterable
                                remote
                                clearable
                                :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor.placeholder')"
                                value-key="position"
                                :remote-method="
                                    (userInput) => {
                                        filterAvaliableFeaturesDisplay(userInput, 'selectedFeatures');
                                    }
                                "
                                :loading="loading['selectedFeatures']"
                                @change="
                                    (selection) => {
                                        resampleSelectionChange(selection, 'selectedFeatures');
                                    }
                                "
                                @focus="selectAvaliableFeaturesDisplay('selectedFeatures')"
                            >
                                <el-option v-for="item in optionsByField.selectedFeatures" :key="item.position + '_selectedFeatures'" :label="item.original" :value="item">
                                    <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                                    <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                        {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                                    </span>
                                </el-option>
                            </el-select>
                        </div>
                    </div>
                </el-col>
                <el-col :xs="24" :sm="12" :md="6" :lg="5" class="analysis-option">
                    <span class="field-title"></span>
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.title") }}</span>
                    </el-tooltip>
                    <el-select
                        class="flud-selects"
                        popper-class="multipleDropdownSelect"
                        v-model="excludeFeatures"
                        multiple
                        filterable
                        remote
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.predictor_exclude.placeholder')"
                        value-key="position"
                        :disabled="!filterFeatures"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'excludeFeatures');
                            }
                        "
                        :loading="loading['excludeFeatures']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'excludeFeatures');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('excludeFeatures')"
                    >
                        <el-option v-for="item in optionsByField.excludeFeatures" :key="item.position + '_excludeFeatures'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="24" :md="6" :lg="4" class="analysis-option partition-option">
                    <span class="field-title" style="width: 100%; float: none">
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.partitions.description") }}
                            </div>
                            <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.partitions.title") }}</span>
                        </el-tooltip>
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
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.response.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.response.title") }}</span>
                    </el-tooltip>
                    <el-select
                        class="flud-selects"
                        v-model="selectedOutcome"
                        multiple
                        filterable
                        remote
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.response.placeholder')"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'selectedOutcome');
                            }
                        "
                        :loading="loading['selectedOutcome']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedOutcome');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedOutcome')"
                    >
                        <el-option v-for="item in optionsByField.selectedOutcome" :key="item.position + '_selectedOutcome'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="4" class="analysis-option">
                    <div class="field-title-row">
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.regression.description") }}
                            </div>
                            <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.regression.title") }}</span>
                        </el-tooltip>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true" class="coming-soon-tag">
                            {{ $te("globals.labels.coming_soon") ? $t("globals.labels.coming_soon") : "Coming soon" }}
                        </el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="selectedFormula"
                        :disabled="true"
                        multiple
                        filterable
                        remote
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.regression.placeholder')"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'selectedFormula');
                            }
                        "
                        :loading="loading['selectedFormula']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedFormula');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedFormula')"
                    >
                        <el-option v-for="item in optionsByField.selectedFormula" :key="item.position + '_selectedFormula'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="4" class="analysis-option">
                    <div class="field-title-row">
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.description") }}
                            </div>
                            <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.title") }}</span>
                        </el-tooltip>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true" class="coming-soon-tag">
                            {{ $te("globals.labels.coming_soon") ? $t("globals.labels.coming_soon") : "Coming soon" }}
                        </el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="timeSeriesDate"
                        :disabled="true"
                        multiple
                        filterable
                        remote
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.placeholder')"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'timeSeriesDate');
                            }
                        "
                        :loading="loading['timeSeriesDate']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'timeSeriesDate');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('timeSeriesDate')"
                    >
                        <el-option v-for="item in optionsByField.timeSeriesDate" :key="item.position + '_timeSeriesDate'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="12" :lg="5" class="analysis-option">
                    <span class="field-title"></span>
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.classes.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.classes.title") }}</span>
                    </el-tooltip>
                    <el-select
                        class="flud-selects"
                        v-model="selectedClasses"
                        multiple
                        filterable
                        remote
                        clearable
                        :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.classes.placeholder')"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'selectedClasses');
                            }
                        "
                        :loading="loading['selectedClasses']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'selectedClasses');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('selectedClasses')"
                    >
                        <el-option v-for="item in optionsByField.selectedClasses" :key="item.position + '_selectedClasses'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="12" :lg="4" class="analysis-option">
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.title") }}</span>
                    </el-tooltip>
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
                                    {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) : item.value }}
                                    <small v-if="item.conflictsWith.length > 0" class="preprocess-conflict-note">
                                        ({{ $te("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with") : "conflicts with" }} {{ item.conflictsWith.join(", ") }})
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
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.description") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.description") : "Positive numeric follow-up duration column paired with the binary (0/1) event status outcome." }}
                            </div>
                            <span class="field-title">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.title") : "Follow-up Time Column" }}
                            </span>
                        </el-tooltip>
                        <el-tag size="mini" type="danger" effect="plain" :disable-transitions="true">Required</el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="survivalTimeColumn"
                        multiple
                        :multiple-limit="1"
                        filterable
                        remote
                        clearable
                        :placeholder="$te('views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.placeholder') ? $t('views.apps.supervised_learning.analysis.components.FileDetails.body.survival_time.placeholder') : 'Select follow-up time column...'"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'survivalTimeColumn');
                            }
                        "
                        :loading="loading['survivalTimeColumn']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'survivalTimeColumn');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('survivalTimeColumn')"
                    >
                        <el-option v-for="item in optionsByField.survivalTimeColumn" :key="item.position + '_survivalTimeColumn'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="6" class="analysis-option">
                    <div class="field-title-row">
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.description") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.description") : "Optional Subject / Donor / Batch ID column. Keeps all replicates and timepoints of any donor strictly in one side of train/test splits and groupKFold CV, and excludes the ID column from predictors." }}
                            </div>
                            <span class="field-title">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.title") : "Donor / Batch Group ID" }}
                            </span>
                        </el-tooltip>
                        <el-tag size="mini" type="info" effect="plain" :disable-transitions="true">Optional</el-tag>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="groupColumn"
                        multiple
                        :multiple-limit="1"
                        filterable
                        remote
                        clearable
                        :placeholder="$te('views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.placeholder') ? $t('views.apps.supervised_learning.analysis.components.FileDetails.body.group_column.placeholder') : 'Select donor / batch ID column...'"
                        value-key="position"
                        :remote-method="
                            (userInput) => {
                                filterAvaliableFeaturesDisplay(userInput, 'groupColumn');
                            }
                        "
                        :loading="loading['groupColumn']"
                        @change="
                            (selection) => {
                                resampleSelectionChange(selection, 'groupColumn');
                            }
                        "
                        @focus="selectAvaliableFeaturesDisplay('groupColumn')"
                    >
                        <el-option v-for="item in optionsByField.groupColumn" :key="item.position + '_groupColumn'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="5" class="analysis-option">
                    <div class="field-title-row">
                        <el-tooltip placement="bottom">
                            <div slot="content">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.description") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.description") : "Leak-free resampling executed strictly inside each CV training fold (Classification only). Held-out assessment folds and test partitions are never modified." }}
                            </div>
                            <span class="field-title">
                                {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.imbalance_sampling.title") : "CV Imbalance Sampling" }}
                            </span>
                        </el-tooltip>
                    </div>
                    <el-select
                        class="flud-selects"
                        v-model="imbalanceSampling"
                        :disabled="outcomeMode !== 'classification'"
                        placeholder="Select sampling"
                    >
                        <el-option label="None (Default)" value="none"></el-option>
                        <el-option label="Down-sample majority" value="down"></el-option>
                        <el-option label="Up-sample minority" value="up"></el-option>
                        <el-option label="SMOTE (Pure-R KNN)" value="smote"></el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="6" :lg="outcomeMode === 'survival' ? 7 : 13" class="analysis-option permute-option">
                    <div class="permute-control-box" :class="{ 'is-disabled': permuteLabelsDisabled }">
                        <el-switch
                            v-model="permuteLabels"
                            :disabled="permuteLabelsDisabled"
                            active-color="#e6a23c"
                        ></el-switch>
                        <div class="permute-copy">
                            <div class="permute-title-row">
                                <span class="permute-title">
                                    {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.title") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.title") : "Parallel Permuted-Label Null Control" }}
                                </span>
                                <el-tooltip placement="top">
                                    <div slot="content">
                                        {{ $te("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.description") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.body.permute_labels.description") : "Generates a paired permuted-label twin resample (data_source = 3) inheriting the exact train/test split and donor blocks so SIMON trains parallel Real vs. Null controls." }}
                                    </div>
                                    <i class="el-icon-info permute-info-icon"></i>
                                </el-tooltip>
                            </div>
                            <div class="permute-hint">
                                <template v-if="outcomeMode !== 'classification'">
                                    Available only in Classification mode.
                                </template>
                                <template v-else-if="backwardSelection">
                                    Disabled while Recursive Feature Elimination (RFE) is enabled.
                                </template>
                                <template v-else>
                                    Trains paired random-label twin splits alongside real models (fcab084).
                                </template>
                            </div>
                        </div>
                    </div>
                </el-col>
            </el-row>

            <div v-if="modeValidationWarnings.length > 0" class="mode-validation-warnings">
                <el-alert
                    v-for="(warn, wIdx) in modeValidationWarnings"
                    :key="'mvw_' + wIdx"
                    :title="warn"
                    type="warning"
                    show-icon
                    :closable="false"
                    class="mode-warn-alert"
                ></el-alert>
            </div>
        </el-card>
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

var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";
var PENDING_OUTCOME_TTL_MS = 60000;

var FEATURE_FIELDS = [
    "selectedFeatures",
    "excludeFeatures",
    "selectedOutcome",
    "selectedFormula",
    "timeSeriesDate",
    "selectedClasses",
    "survivalTimeColumn",
    "groupColumn"
];

var ASSAY_PRESETS = [
    {
        key: "cytof",
        label: "CyTOF",
        methods: ["asinh5", "pareto", "zv", "nzv"],
        tooltip: "arcsinh(x/5) + Pareto scaling + zero/near-zero variance filter"
    },
    {
        key: "flow",
        label: "Flow",
        methods: ["asinh150", "pareto", "zv", "nzv"],
        tooltip: "arcsinh(x/150) + Pareto scaling + zero/near-zero variance filter"
    },
    {
        key: "cytokine",
        label: "Cytokine / Titer",
        methods: ["log2_lod", "center", "scale", "zv"],
        tooltip: "Train-learned LOD/2 log2 transform + Z-score centering/scaling"
    },
    {
        key: "compositional",
        label: "Compositional",
        methods: ["clr", "center", "scale", "zv"],
        tooltip: "Centered Log-Ratio (CLR) for cell-frequency simplex features + Z-score"
    },
    {
        key: "standard",
        label: "Standard",
        methods: ["center", "scale"],
        tooltip: "Standard Z-score centering and unit-variance scaling"
    }
];

function createEmptyOptionsByField() {
    return {
        selectedFeatures: [],
        excludeFeatures: [],
        selectedOutcome: [],
        selectedFormula: [],
        timeSeriesDate: [],
        selectedClasses: [],
        survivalTimeColumn: [],
        groupColumn: []
    };
}

export default {
    name: "FileDetails",
    components: {
        DatasetProfiler
    },
    mixins: [responsiveMixin],
    data() {
        return {
            profileColumns: [],
            profileSummary: null,
            profileLoading: false,
            profileError: "",
            assayPresets: ASSAY_PRESETS,
            loading: {
                selectedFeatures: false,
                excludeFeatures: false,
                selectedOutcome: false,
                selectedFormula: false,
                timeSeriesDate: false,
                selectedClasses: false,
                survivalTimeColumn: false,
                groupColumn: false,
                selectedPreProcess: false
            },
            /** Per-selector option arrays so searching one field never overwrites others */
            optionsByField: createEmptyOptionsByField(),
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
                var conflictHint = conflicts.length > 0 ? "Incompatible with: " + conflicts.join(", ") : "";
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
                        warnings.push("Selected outcome '" + outCol.original + "' is non-numeric. Continuous Regression requires a numeric outcome column.");
                    }
                    var uniq = outProf && typeof outProf.unique_count !== "undefined" ? Number(outProf.unique_count) : Number(outCol.unique_count);
                    if (isFinite(uniq) && uniq > 0 && uniq < 5) {
                        warnings.push("Selected outcome '" + outCol.original + "' has only " + uniq + " unique values (at least 5 unique values required for regression).");
                    }
                }
                if (this.profileSummary && typeof this.profileSummary.total_rows !== "undefined") {
                    var totalRows = Number(this.profileSummary.total_rows);
                    if (isFinite(totalRows) && totalRows > 0) {
                        var estTest = Math.round((totalRows * (100 - Number(this.selectedPartitionSplit || 75))) / 100);
                        if (estTest < 5) {
                            warnings.push("Estimated testing split has only " + estTest + " samples (at least 5 test samples required for regression evaluation).");
                        }
                    }
                }
            } else if (this.outcomeMode === "survival") {
                var evCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
                if (evCol) {
                    var evProf = findProfile(evCol);
                    var evUniq = evProf && typeof evProf.unique_count !== "undefined" ? Number(evProf.unique_count) : Number(evCol.unique_count);
                    if (isFinite(evUniq) && evUniq > 0 && evUniq !== 2) {
                        warnings.push("Survival event column '" + evCol.original + "' has " + evUniq + " unique values; binary 0/1 event encoding is required.");
                    } else if (evProf && Array.isArray(evProf.top_levels) && evProf.top_levels.length > 0) {
                        var badLevels = evProf.top_levels.some(function(lvl) {
                            var lbl = lvl && typeof lvl.label !== "undefined" ? String(lvl.label).trim() : "";
                            return lbl !== "0" && lbl !== "1";
                        });
                        if (badLevels) {
                            warnings.push("Survival event column '" + evCol.original + "' should use numeric 0 (censored) and 1 (event) levels.");
                        }
                    }
                }
                var tCol = Array.isArray(this.survivalTimeColumn) && this.survivalTimeColumn.length > 0 ? this.survivalTimeColumn[0] : null;
                if (tCol) {
                    var tProf = findProfile(tCol);
                    if (tProf) {
                        if (!isNumericProfile(tProf)) {
                            warnings.push("Follow-up time column '" + tCol.original + "' must be numeric.");
                        } else if (typeof tProf.min !== "undefined" && tProf.min !== null && Number(tProf.min) <= 0) {
                            warnings.push("Follow-up time column '" + tCol.original + "' contains non-positive values (min <= 0); Cox survival expects positive durations.");
                        }
                    }
                    if (evCol && evCol.position === tCol.position) {
                        warnings.push("Follow-up time column must be distinct from the event status column.");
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
        this._profileCancelSource = null;
        this._profileReqSeq = 0;
        this._suggestCancelSources = Object.create(null);
        this._suggestSeq = Object.create(null);
        this._debouncedSuggest = Object.create(null);
        var self = this;
        for (var i = 0; i < FEATURE_FIELDS.length; i++) {
            (function (field) {
                self._suggestSeq[field] = 0;
                self._debouncedSuggest[field] = debounce(function (userInput) {
                    self.fetchHeaderSuggestions(userInput, field);
                }, 300);
            })(FEATURE_FIELDS[i]);
        }
    },
    mounted() {
        this.seedAllFieldOptions();
        this.checkFormula();
        this.consumePendingOutcomeHint();
        if (this.primarySelectedFileId !== null) {
            this.loadDatasetProfile(this.primarySelectedFileId);
        }
    },
    beforeDestroy() {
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
        loadDatasetProfile(fileId) {
            if (!fileId) {
                this.profileColumns = [];
                this.profileSummary = null;
                this.profileError = "";
                this.profileLoading = false;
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
                this.profileLoading = false;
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
                        self.$store.dispatch("setSelectedFileDetails", {
                            id: fileId,
                            columns: frozenCols,
                            summary: rawSummary || [],
                            saveObjectHash: response.data.message.saveObjectHash,
                        });
                    } else {
                        self.profileError = "Dataset profile unavailable.";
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
                    self.profileError = "Could not load dataset profile.";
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
            if (parsed.outcome && typeof parsed.outcome === "object") {
                var targetOut = parsed.outcome;
                var outcomeInAvail = avail.some(function(f) {
                    if (!f || typeof f !== "object") {
                        return false;
                    }
                    if (targetOut.remapped && f.remapped && String(f.remapped) === String(targetOut.remapped)) {
                        return true;
                    }
                    if (targetOut.original && f.original && String(f.original) === String(targetOut.original)) {
                        return true;
                    }
                    return typeof targetOut.position !== "undefined" && typeof f.position !== "undefined" && Number(f.position) === Number(targetOut.position);
                });
                if (!outcomeInAvail) {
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
                            "Leakage Shield excluded " +
                                matchedExclude.length +
                                " metadata/ID " +
                                (matchedExclude.length === 1 ? "column." : "columns.")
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
            if (Array.isArray(parsed.groupColumn) && parsed.groupColumn.length > 0) {
                this.groupColumn = parsed.groupColumn.slice(0, 1);
                this.seedFieldOptions("groupColumn");
                this.resampleSelectionChange(this.groupColumn, "groupColumn");
            }
            if (Array.isArray(parsed.survivalTimeColumn) && parsed.survivalTimeColumn.length > 0) {
                this.survivalTimeColumn = parsed.survivalTimeColumn.slice(0, 1);
                this.seedFieldOptions("survivalTimeColumn");
                this.resampleSelectionChange(this.survivalTimeColumn, "survivalTimeColumn");
            }
            if (parsed.outcome) {
                var target = parsed.outcome;
                var obj = {
                    original: target.original,
                    remapped: target.remapped,
                    position: target.position
                };
                if (typeof target.unique_count === "number" && isFinite(target.unique_count)) {
                    obj.unique_count = target.unique_count;
                }
                if (!Array.isArray(this.selectedOutcome) || this.selectedOutcome.length === 0) {
                    this.selectedOutcome = [obj];
                    this.seedFieldOptions("selectedOutcome");
                    this.resampleSelectionChange([obj], "selectedOutcome");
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
            if (!preset || !Array.isArray(preset.methods)) {
                return [];
            }
            var methods = preset.methods.slice();
            var hasNa = this.profileSummary && Number(this.profileSummary.overall_na_pct) > 0;
            if (hasNa && methods.indexOf("medianImpute") === -1) {
                methods.push("medianImpute");
            }
            return methods;
        },
        isAssayPresetActive(preset) {
            var target = this.buildAssayPresetMethods(preset);
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : [];
            if (target.length === 0 || current.length !== target.length) {
                return false;
            }
            for (var i = 0; i < target.length; i++) {
                if (current.indexOf(target[i]) === -1) {
                    return false;
                }
            }
            return true;
        },
        applyAssayPreset(preset) {
            var methods = this.buildAssayPresetMethods(preset);
            if (methods.length === 0) {
                return;
            }
            this.selectedPreProcess = methods;
            this.handlePreProcessChange(methods);
            this.$message.success("Applied " + preset.label + " preset (" + this.selectedPreProcess.join(", ") + ").");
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
            this.$message.success('Response variable set to "' + obj.original + '".');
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
                this.$message.success("Excluded " + addedCount + " flagged " + (addedCount === 1 ? "column" : "columns") + ".");
            } else {
                this.$message.info("Flagged columns are already excluded.");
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
            this.$message.success("Applied preprocessing: " + this.selectedPreProcess.join(", ") + ".");
        },
        seedFieldOptions(field) {
            var currentSelected = Array.isArray(this[field]) ? this[field] : [];
            var existing = Array.isArray(this.optionsByField[field]) ? this.optionsByField[field] : [];
            var base = existing.length > 0 ? existing : (Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures.slice(0, 50) : []);
            var combined = currentSelected.concat(base);
            var unique = combined.length > 0 ? removeDuplicateObjectsByKey(combined, "position") : [];
            this.$set(this.optionsByField, field, unique);
        },
        seedAllFieldOptions() {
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
                        var currentSelected = Array.isArray(this[inputType]) ? this[inputType] : [];
                        var merged = response.data.message.concat(currentSelected);
                        this.$set(this.optionsByField, inputType, removeDuplicateObjectsByKey(merged, "position"));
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
        /** On user focus display first rand 50 Features in drop-down */
        selectAvaliableFeaturesDisplay(inputType) {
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
            const selectedKeys = (selected || []).map(getFeatureKey);

            for (let i = 0, l = selectors.length; i < l; i++) {
                if (selectors[i] !== variable) {
                    if (variable === "selectedOutcome" && selectors[i] === "selectedFormula") {
                        continue;
                    } else if (variable === "selectedFormula" && selectors[i] === "selectedOutcome") {
                        continue;
                    }
                    const currentList = this[selectors[i]] || [];
                    const remaining = currentList.filter((item) => selectedKeys.indexOf(getFeatureKey(item)) === -1);
                    if (remaining.length !== currentList.length) {
                        const allObjectsWithPos = remaining.every((item) => item !== null && typeof item === "object" && "position" in item);
                        this[selectors[i]] = allObjectsWithPos ? removeDuplicateObjectsByKey(remaining, "position") : remaining;
                    }
                }
            }

            this.checkFormula();
        },
        checkFormula() {
            const allExcludeFeatures = [].concat(
                this.excludeFeatures,
                this.selectedOutcome,
                this.selectedFormula,
                this.timeSeriesDate,
                this.selectedClasses,
                this.groupColumn,
                this.survivalTimeColumn
            );
            const allExcludeFeaturesUnique = removeDuplicateObjectsByKey(allExcludeFeatures, "position");
            // Construct regression formula if any regression fields are selected
            if (this.selectedFeatures.length > 0 && this.selectedFormula.length > 0) {
                this.regressionFormula = this.selectedFormula.map((i) => i.original).join(" + ") + " ~ " + this.selectedFeatures.map((i) => i.original).join(" + ");
            } else {
                this.regressionFormula = "";
            }

            if (this.filterFeatures === true && allExcludeFeaturesUnique.length > 0 && this.regressionFormula !== "") {
                this.regressionFormula += " - (-" + allExcludeFeaturesUnique.map((i) => i.original).join(", -") + ")";
            }

            // Construct classification formula if any classification fields are selected
            if (this.selectedFeatures.length > 0 && this.selectedOutcome.length > 0) {
                this.classificationFormula = [];
                let i = 0;
                this.selectedOutcome.forEach((outcome) => {
                    this.classificationFormula[i] = outcome.original + " ~ " + this.selectedFeatures.map((f) => f.original).join(" + ");

                    if (this.filterFeatures === true && allExcludeFeaturesUnique.length > 0) {
                        this.classificationFormula[i] += " - (-" + allExcludeFeaturesUnique.map((f) => f.original).join(", -") + ")";
                    }
                    i++;
                });
            } else {
                this.classificationFormula = [];
            }
        },
        /** On Clear button click clear all selections (aligned with store/modules/apps.js defaults) */
        clearSelection() {
            this.clearPendingOutcomeHint();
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
            this.imbalanceSampling = "none";
            this.permuteLabels = false;
            this.regressionFormula = "";
            this.classificationFormula = [];
            this.optionsByField = createEmptyOptionsByField();

            this.filterFeatures = false;

            this.$message({
                message: "Cleared",
                type: "success"
            });
        },
        /** Copy some string to clipboard */
        copyToClipboard(content, event) {
            clipboard(content, event);
        }
    },
    watch: {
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
        primarySelectedFileId: function (newId, oldId) {
            if (newId !== oldId) {
                this.profileColumns = [];
                this.profileSummary = null;
                this.profileError = "";
                if (newId !== null) {
                    this.loadDatasetProfile(newId);
                }
            }
        },
        avaliableFeatures: function () {
            this.optionsByField = createEmptyOptionsByField();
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

.mode-validation-warnings {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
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

    .predictor-switch {
        flex-shrink: 0;
        margin-bottom: 8px;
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

@media only screen and (max-width: 767px) {
    .multipleDropdownSelect {
        .el-select-dropdown__wrap {
            max-height: 55vh;
        }
    }
}
</style>
