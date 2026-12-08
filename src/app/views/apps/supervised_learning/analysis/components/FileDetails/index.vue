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
import { findObjectIndexByKey, removeDuplicateObjectsByKey, debounce } from "@/utils/helpers";
import { getSimonHeaderSuggest as ApiGetSimonHeaderSuggest } from "@/api/backend";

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
    mixins: [responsiveMixin],
    data() {
        return {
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
    },
    created() {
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
    },
    beforeDestroy() {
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
        avaliableFeatures: function () {
            this.optionsByField = createEmptyOptionsByField();
            this.seedAllFieldOptions();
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
