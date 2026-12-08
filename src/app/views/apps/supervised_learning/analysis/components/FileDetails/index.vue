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
                                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) }}
                                    <small v-if="item.conflictsWith.length > 0" class="preprocess-conflict-note">
                                        ({{ $te("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with") ? $t("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with") : "conflicts with" }} {{ item.conflictsWith.join(", ") }})
                                    </small>
                                </span>
                            </span>
                        </el-option>
                    </el-select>
                </el-col>
            </el-row>
        </el-card>
    </div>
</template>
<script>
import axios from "axios";
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import DatasetProfiler from "@/components/DatasetProfiler";
import { findObjectIndexByKey, removeDuplicateObjectsByKey, debounce } from "@/utils/helpers";
import { getSimonHeaderSuggest as ApiGetSimonHeaderSuggest } from "@/api/backend";
import { getOverViewAavailableColumns } from "@/api/plots";
import { withPlotCache } from "@/utils/plotCache";

var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";
var PENDING_OUTCOME_TTL_MS = 60000;

var FEATURE_FIELDS = ["selectedFeatures", "excludeFeatures", "selectedOutcome", "selectedFormula", "timeSeriesDate", "selectedClasses"];

function createEmptyOptionsByField() {
    return {
        selectedFeatures: [],
        excludeFeatures: [],
        selectedOutcome: [],
        selectedFormula: [],
        timeSeriesDate: [],
        selectedClasses: [],
    };
}

export default {
    name: "FileDetails",
    components: {
        DatasetProfiler,
    },
    mixins: [responsiveMixin],
    data() {
        return {
            profileColumns: [],
            profileSummary: null,
            profileLoading: false,
            profileError: "",
            loading: {
                selectedFeatures: false,
                excludeFeatures: false,
                selectedOutcome: false,
                selectedFormula: false,
                timeSeriesDate: false,
                selectedClasses: false,
                selectedPreProcess: false,
            },
            /** Per-selector option arrays so searching one field never overwrites others */
            optionsByField: createEmptyOptionsByField(),
            regressionFormula: "",
            classificationFormula: [],
            selectedPreProcessOptions: [
                {
                    value: "BoxCox",
                    incompatible: [],
                    disabled: true,
                },
                {
                    value: "YeoJohnson",
                    incompatible: [],
                    disabled: true,
                },
                {
                    value: "expoTrans",
                    incompatible: [],
                    disabled: true,
                },
                {
                    value: "center",
                    incompatible: ["pca", "spatialSign"],
                    disabled: false,
                },
                {
                    value: "scale",
                    incompatible: ["range", "pca", "spatialSign"],
                    disabled: false,
                },
                {
                    value: "range",
                    incompatible: ["scale", "knnImpute"],
                    disabled: true,
                },
                {
                    value: "knnImpute",
                    incompatible: ["range", "bagImpute", "medianImpute"],
                    disabled: false,
                },
                {
                    value: "bagImpute",
                    incompatible: ["medianImpute", "knnImpute"],
                    disabled: false,
                },
                {
                    value: "medianImpute",
                    incompatible: ["bagImpute", "knnImpute"],
                    disabled: false,
                },
                {
                    value: "pca",
                    incompatible: ["ica", "scale", "center"],
                    disabled: true,
                },
                // {  // Not supported since we need to pass custom n.comp number
                //     value: "ica",
                //     incompatible: ["pca", "scale", "center"],
                //     disabled: true
                // },
                {
                    value: "spatialSign",
                    incompatible: ["scale", "center"],
                    disabled: true,
                },
                {
                    value: "corr",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "zv",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "nzv",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "conditionalX",
                    incompatible: [],
                    disabled: true,
                },
            ],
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
                    effectiveDisabled: Boolean(opt.disabled || conflicts.length > 0),
                };
            });
        },
        /** All available Features */
        avaliableFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisAvaliableFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisAvaliableFeatures", value);
            },
        },
        /** Current Selected Features */
        selectedFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFeatures", value);
            },
        },
        /** Excluded Features */
        excludeFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisExcludeFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisExcludeFeatures", value);
            },
        },
        /** Current Selected Outcome */
        selectedOutcome: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedOutcome;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", value);
            },
        },
        /** Current Selected Classes */
        selectedClasses: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedClasses;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedClasses", value);
            },
        },
        /* Regression analysis dependents */
        selectedFormula: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFormula;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFormula", value);
            },
        },
        /* Regression analysis dependents */
        timeSeriesDate: {
            get() {
                return this.$store.getters.pandoraAnalysisTimeSeriesDate;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisTimeSeriesDate", value);
            },
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPreProcess", value);
            },
        },
        selectedPartitionSplit: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedPartitionSplit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedPartitionSplit", value);
            },
        },
        /** Time limit in seconds before we terminate model building */
        modelProcessingTimeLimit: {
            get() {
                return this.$store.getters.pandoraAnalysisModelProcessingTimeLimit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", value);
            },
        },
        /** Select all Features input switch */
        filterFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisFilterFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisFilterFeatures", value);
            },
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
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
        },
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
            if (!parsed || typeof parsed !== "object" || !parsed.outcome) {
                return;
            }
            if (parsed.ts && Date.now() - Number(parsed.ts) > PENDING_OUTCOME_TTL_MS) {
                this.clearPendingOutcomeHint();
                return;
            }
            if (String(parsed.fileId) !== String(this.primarySelectedFileId)) {
                return;
            }
            var target = parsed.outcome;
            var obj = {
                original: target.original,
                remapped: target.remapped,
                position: target.position,
            };
            if (typeof target.unique_count === "number" && isFinite(target.unique_count)) {
                obj.unique_count = target.unique_count;
            }
            if (parsed.enableAllPredictors === true && !this.filterFeatures) {
                this.filterFeatures = true;
            }
            if (!Array.isArray(this.selectedOutcome) || this.selectedOutcome.length === 0) {
                this.selectedOutcome = [obj];
                this.seedFieldOptions("selectedOutcome");
                this.resampleSelectionChange([obj], "selectedOutcome");
            }
            if (shouldDelete) {
                this.clearPendingOutcomeHint();
            }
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
            const allExcludeFeatures = [].concat(this.excludeFeatures, this.selectedOutcome, this.selectedFormula, this.timeSeriesDate, this.selectedClasses);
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
            this.regressionFormula = "";
            this.classificationFormula = [];
            this.optionsByField = createEmptyOptionsByField();

            this.filterFeatures = false;

            this.$message({
                message: "Cleared",
                type: "success",
            });
        },
        /** Copy some string to clipboard */
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
    },
    watch: {
        filterFeatures: function (newVal) {
            const currentOpts = Array.isArray(this.optionsByField.selectedFeatures) ? this.optionsByField.selectedFeatures : [];
            const avaliableIndex = findObjectIndexByKey(currentOpts, "remapped", "ALL");

            if (newVal === true) {
                const allSwitch = {
                    original: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                    position: -1,
                    remapped: "ALL",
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
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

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
