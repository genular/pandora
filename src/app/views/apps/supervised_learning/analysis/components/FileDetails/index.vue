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
            <el-row type="flex" align="middle" :gutter="12" class="is-responsive-wrap analysis-options-row">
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
                                <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_selectedFeatures'" :label="item.original" :value="item">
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
                        <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_excludeFeatures'" :label="item.original" :value="item">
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

            <el-row type="flex" align="middle" :gutter="12" class="is-responsive-wrap analysis-options-row">
                <el-col v-if="!isNarrowDesktop" :lg="1" class="spacer-col"></el-col>
                <el-col :xs="24" :sm="12" :md="8" :lg="7" class="analysis-option">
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
                        <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_selectedOutcome'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="4" class="analysis-option">
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.regression.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.regression.title") }}</span>
                    </el-tooltip>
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
                        <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_selectedFormula'" :label="item.original" :value="item">
                            <span style="float: left; padding-left: 5px">{{ item.original }}</span>
                            <span style="float: right; color: #8492a6; font-size: 13px; padding-right: 15px">
                                {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.other.column") }}: {{ item.position }}
                            </span>
                        </el-option>
                    </el-select>
                </el-col>

                <el-col :xs="24" :sm="12" :md="8" :lg="3" class="analysis-option">
                    <el-tooltip placement="bottom">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.description") }}
                        </div>
                        <span class="field-title">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.time_series.title") }}</span>
                    </el-tooltip>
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
                        <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_timeSeriesDate'" :label="item.original" :value="item">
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
                        <el-option v-for="item in avaliableFeaturesDisplay" :key="item.position + '_selectedClasses'" :label="item.original" :value="item">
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
                    >
                        <el-option v-for="item in selectedPreProcessOptions" :key="item.value" :value="item.value" :disabled="item.disabled">
                            <span style="float: left; margin-right: 10px; color: #8492a6; font-size: 13px">{{ item.value }}</span>
                            <span style="float: right">{{ $t("views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + item.value) }}</span>
                        </el-option>
                    </el-select>
                </el-col>
            </el-row>
        </el-card>
        <el-dialog :title="$t('views.apps.supervised_learning.analysis.components.FileDetails.dialog.title')" :visible.sync="notEnoughSamplesDialog" width="35%" center>
            <div class="tip">
                <p>
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.dialog.head") }}
                    <br />
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.dialog.content_1") }}:
                    <strong>{{ selectedFeaturesDisplay }}</strong>

                    <br />
                    <br />
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.dialog.content_2") }}
                    <br />
                    <br />
                    {{ $t("views.apps.supervised_learning.analysis.components.FileDetails.dialog.content_3") }}
                </p>
            </div>
            <span slot="footer" class="dialog-footer">
                <el-button type="danger" @click="notEnoughSamplesDialog = false">Confirm</el-button>
            </span>
        </el-dialog>
    </div>
</template>
<script>
import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { findObjectIndexByKey, removeDuplicateObjectsByKey, debounce } from "@/utils/helpers";
import { getSimonHeaderSuggest as ApiGetSimonHeaderSuggest } from "@/api/backend";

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
            /** Insufficient samples (rows) modal dialog */
            notEnoughSamplesDialog: false,
            /** Current features for display based on user filter criteria, copy of avaliableFeatures */
            avaliableFeaturesDisplay: [],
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
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "scale",
                    incompatible: [],
                    disabled: false,
                },
                {
                    value: "range",
                    incompatible: ["scale"],
                    disabled: true,
                },
                {
                    value: "knnImpute",
                    incompatible: ["scale", "center"],
                    disabled: false,
                },
                {
                    value: "bagImpute",
                    incompatible: ["medianImpute"],
                    disabled: false,
                },
                {
                    value: "medianImpute",
                    incompatible: ["bagImpute"],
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
        selectedFeaturesDisplay() {
            return (this.selectedFeatures || [])
                .map((f) => (typeof f === "object" && f !== null ? f.original || f.remapped || "" : f))
                .join(", ");
        },
    },
    mounted() {
        if (this.avaliableFeaturesDisplay.length === 0) {
            let allSelectedFeatures = [
                ...this.selectedFeatures,
                ...this.excludeFeatures,
                ...this.selectedOutcome,
                ...this.selectedFormula,
                ...this.timeSeriesDate,
                ...this.selectedClasses,
            ];
            let allSelectedFeaturesUnique = [];

            if (allSelectedFeatures.length === 0) {
                allSelectedFeatures = this.avaliableFeatures;
            }

            if (allSelectedFeatures.length > 0) {
                allSelectedFeaturesUnique = removeDuplicateObjectsByKey(allSelectedFeatures, "position");
            }
            console.log("Found total of:  " + allSelectedFeaturesUnique.length + " unique features");

            this.avaliableFeaturesDisplay = allSelectedFeaturesUnique;
        }
        this.checkFormula();
    },
    methods: {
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
        /** On user Input search available Features and suggest some results */
        filterAvaliableFeaturesDisplay: debounce(function (userInput, inputType) {
            this.loading[inputType] = true;
            ApiGetSimonHeaderSuggest(this.selectedFiles, userInput)
                .then((response) => {
                    if (response.data.success === true) {
                        this.avaliableFeaturesDisplay = response.data.message;
                    }
                    this.loading[inputType] = false;
                })
                .catch((error) => {
                    this.loading[inputType] = false;
                    console.log(error);
                });
        }, 500),
        /** On user focus display first rand 50 Features in drop-down */
        selectAvaliableFeaturesDisplay(inputType) {
            if (this.avaliableFeaturesDisplay.length <= 1) {
                this.filterAvaliableFeaturesDisplay("", inputType);
            }
        },
        resampleSelectionChange(selected, variable) {
            const selectors = ["selectedFeatures", "excludeFeatures", "selectedOutcome", "selectedFormula", "timeSeriesDate", "selectedClasses"];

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
            const allExcludeFeatures = [...this.excludeFeatures, ...this.selectedOutcome, ...this.selectedFormula, ...this.timeSeriesDate, ...this.selectedClasses];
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

            // Construct classification formula if any regression fields are selected
            if (this.selectedFeatures.length > 0 && this.selectedOutcome.length > 0) {
                this.classificationFormula = [];
                let i = 0;
                this.selectedOutcome.forEach((outcome) => {
                    this.classificationFormula[i] = outcome.original + " ~ " + this.selectedFeatures.map((i) => i.original).join(" + ");

                    if (this.filterFeatures === true && allExcludeFeaturesUnique.length > 0) {
                        this.classificationFormula[i] += " - (-" + allExcludeFeaturesUnique.map((i) => i.original).join(", -") + ")";
                    }
                    i++;
                });
            } else {
                this.classificationFormula = [];
            }
        },
        /** On Clear button click clear all selections */
        clearSelection(event) {
            this.selectedFeatures = [];
            this.excludeFeatures = [];
            this.selectedPartitionSplit = 85;
            this.modelProcessingTimeLimit = 5;
            this.selectedOutcome = [];
            this.selectedClasses = [];
            this.selectedFormula = [];
            this.timeSeriesDate = [];
            this.selectedPreProcess = ["center", "scale", "medianImpute"];
            this.regressionFormula = "";
            this.classificationFormula = [];
            this.avaliableFeaturesDisplay = [];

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
        filterFeatures: function (newVal, oldVal) {
            const selectedIndex = findObjectIndexByKey(this.selectedFeatures, "remapped", "ALL");
            const avaliableIndex = findObjectIndexByKey(this.avaliableFeaturesDisplay, "remapped", "ALL");

            if (newVal === true) {
                const allSwitch = {
                    original: this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                    position: -1,
                    remapped: "ALL",
                };
                if (avaliableIndex === -1) {
                    this.avaliableFeaturesDisplay.push(allSwitch);
                }
                this.selectedFeatures = [allSwitch];
            } else {
                this.excludeFeatures = [];
                if (selectedIndex > -1) {
                    this.selectedFeatures.splice(selectedIndex, 1);
                }
                if (avaliableIndex > -1) {
                    this.avaliableFeaturesDisplay.splice(avaliableIndex, 1);
                }
            }
            this.checkFormula();
        },
        avaliableFeatures: function (newVal, oldVal) {
            console.log("Resetting display features");
            this.avaliableFeaturesDisplay = [];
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

    .field-title {
        min-height: 25px;
        line-height: 25px;
        font-size: 14px;
        display: inline-block;
        max-width: 100%;
        word-break: break-word;
    }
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
