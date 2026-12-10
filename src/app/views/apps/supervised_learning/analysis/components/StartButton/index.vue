<template>
    <div class="pandora-start-button">
        <div v-if="regimeAdvisoryText !== ''" key="start-regime-advisory" class="regime-advisory-strip" role="status">
            <i class="el-icon-warning-outline regime-advisory-icon" aria-hidden="true"></i>
            <span class="regime-advisory-text">{{ regimeAdvisoryText }}</span>
        </div>
        <el-row type="flex" align="middle" class="is-responsive-wrap">
            <el-col :xs="{ span: 24, offset: 0 }" :sm="{ span: 24, offset: 0 }" :md="{ span: 14, offset: 10 }">
                <div class="validate-bar">
                    <div v-if="isValidating" class="validate-status-strip" role="status" aria-live="polite">
                        <i class="el-icon-loading status-spinner"></i>
                        <span class="status-text">
                            {{ $te("views.apps.supervised_learning.analysis.components.StartButton.other.validating") ? $t("views.apps.supervised_learning.analysis.components.StartButton.other.validating") : "Validating dataset..." }}
                        </span>
                        <span class="status-elapsed">{{ formattedElapsed }}</span>
                        <el-button
                            size="mini"
                            type="danger"
                            plain
                            round
                            icon="el-icon-close"
                            @click="cancelValidation"
                        >
                            {{ $te("globals.buttons.cancel") ? $t("globals.buttons.cancel") : "Cancel" }}
                        </el-button>
                    </div>
                    <el-button
                        class="validate-analysis"
                        size="medium"
                        type="primary"
                        round
                        icon="el-icon-caret-right"
                        :loading="isValidating"
                        :disabled="isValidateDisabled === true || isValidating"
                        @click="validateJob"
                    >
                        Validate data
                    </el-button>
                </div>
            </el-col>
        </el-row>

        <!-- Confirm submission Alert Dialog -->
        <el-dialog
            :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.title')"
            :visible.sync="submissionVisible"
            width="720px"
            :before-close="handleSubmissionCancle"
        >
            <div class="tip">
                <div class="confirm-dialog-header">
                    <div>{{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.header") }}:</div>
                    <el-tooltip placement="top">
                        <div slot="content">
                            {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.description") }}
                        </div>
                        <div class="sparsity-info">
                            {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.title") }}
                            <span style="font-weight: bold" v-if="datasetQueueSparsity !== false && !isNaN(datasetQueueSparsity)">{{ Math.round(datasetQueueSparsity * 100) }}%</span>
                            <span style="font-weight: bold" v-else>Not calculated</span>
                        </div>
                    </el-tooltip>
                </div>
                <el-tabs v-if="datasetResamples.length > 0" type="border-card">
                    <el-tab-pane
                        v-for="(item, index) in datasetResamples"
                        :label="item.outcome.original + ' (' + datasetResamples[index]['data'].length + ')'"
                        :key="item.outcome.remapped || index"
                        :name="String(index)"
                    >
                        <el-table
                            :data="datasetResamples[index]['data']"
                            :ref="'datasetResamplesTable_' + item.outcome.remapped"
                            :max-height="isMobile ? 200 : 250"
                            :size="isMobile ? 'mini' : 'small'"
                            style="width: 100%"
                            row-key="id"
                            @select="selectResampleItem"
                            @selection-change="
                                (selection) => {
                                    resampleSelectionChange(selection, index, item.outcome.remapped);
                                }
                            "
                        >
                            <el-table-column type="selection" width="44" :selectable="isResampleRowSelectable"></el-table-column>
                            <el-table-column
                                property="totalFeatures"
                                :label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.features')"
                                min-width="115"
                                sortable
                                align="center"
                            ></el-table-column>
                            <el-table-column
                                property="totalSamples"
                                :label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.samples')"
                                min-width="115"
                                sortable
                                align="center"
                            ></el-table-column>
                            <el-table-column
                                property="totalDatapoints"
                                :label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.datapoints')"
                                min-width="128"
                                sortable
                                align="center"
                            ></el-table-column>
                            <el-table-column min-width="76" align="center">
                                <template slot-scope="scope">
                                    <el-button
                                        type="primary"
                                        size="small"
                                        :loading="downloadingResampleId === scope.row.id"
                                        @click.native.prevent="downloadResampleDataset(scope.$index, index)"
                                        icon="el-icon-download"
                                        circle
                                    ></el-button>
                                    <el-popover
                                        placement="top-start"
                                        v-if="!scope.row.isValid"
                                        :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors_resample.title')"
                                        width="220"
                                        style="margin-left: 5px"
                                        :trigger="isCompact ? 'click' : 'hover'"
                                    >
                                        <div v-for="(message, messageIndex) in scope.row.message" :key="messageIndex">
                                            {{ formatResampleErrorMessage(message) }} {{ message.data }}
                                        </div>
                                        <el-button slot="reference" type="danger" size="small" icon="el-icon-warning" circle></el-button>
                                    </el-popover>
                                </template>
                            </el-table-column>
                        </el-table>
                    </el-tab-pane>
                </el-tabs>
                <p class="confirm-dialog-footer-note">
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.footer_1") }}
                </p>
                <p class="confirm-dialog-footer-note confirm-dialog-footer-ask">
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.footer_2") }}
                </p>
            </div>
            <span slot="footer" class="dialog-footer">
                <el-button
                    type="info"
                    size="medium"
                    round
                    icon="el-icon-close"
                    :loading="isCancellingTask"
                    :disabled="isSubmittingTask"
                    @click="handleSubmissionCancle(false)"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.buttons.cancel") }}
                </el-button>
                <el-button
                    class="submit-analysis"
                    size="medium"
                    type="primary"
                    round
                    icon="el-icon-caret-right"
                    :loading="isSubmittingTask"
                    :disabled="!processTaskVisible || isCancellingTask"
                    @click="onClickProcessTask"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.buttons.process") }}
                </el-button>
            </span>
        </el-dialog>

        <!-- Safe Vue-rendered Validation Issues / Invalid Columns Recovery Dialog -->
        <el-dialog
            :title="$te('views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.title') ? $t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.title') : 'Dataset validation issue'"
            :visible.sync="validationIssueDialogVisible"
            width="560px"
            :close-on-click-modal="false"
        >
            <div class="validation-issues-body">
                <el-alert
                    v-for="(issue, idx) in validationIssueMessages"
                    :key="'issue_' + idx"
                    :title="issue.title"
                    :description="issue.description"
                    :type="issue.type || 'warning'"
                    :closable="false"
                    show-icon
                    class="issue-alert"
                ></el-alert>

                <div v-if="invalidColumnsList.length > 0" class="invalid-columns-section">
                    <div class="invalid-columns-heading">
                        {{ $te("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.columns_heading") ? $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.columns_heading") : "Affected columns" }}
                        ({{ invalidColumnsList.length }}):
                    </div>
                    <div class="invalid-columns-chips">
                        <el-tag
                            v-for="(col, colIdx) in invalidColumnsList"
                            :key="'col_' + colIdx + '_' + col"
                            size="small"
                            type="danger"
                            effect="plain"
                            :disable-transitions="true"
                        >{{ col }}</el-tag>
                    </div>
                    <p class="invalid-columns-hint">
                        {{ $te("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.recovery_hint") ? $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.recovery_hint") : "These columns contain missing or non-numeric values. You can impute missing numeric values with medianImpute or exclude these columns and re-validate immediately." }}
                    </p>
                </div>
            </div>
            <span slot="footer" class="dialog-footer validation-issue-footer">
                <el-button size="small" @click="validationIssueDialogVisible = false">Close</el-button>
                <el-button
                    v-if="invalidColumnsList.length > 0"
                    size="small"
                    type="warning"
                    plain
                    icon="el-icon-remove-outline"
                    :loading="isApplyingRecovery"
                    @click="excludeInvalidColumnsAndRevalidate"
                >
                    {{ $te("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.exclude_and_revalidate") ? $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.exclude_and_revalidate") : "Exclude these columns & Re-validate" }}
                </el-button>
                <el-button
                    v-if="invalidColumnsList.length > 0"
                    size="small"
                    type="primary"
                    icon="el-icon-magic-stick"
                    :loading="isApplyingRecovery"
                    @click="addMedianImputeAndRevalidate"
                >
                    {{ $te("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.impute_and_revalidate") ? $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.impute_and_revalidate") : "Add medianImpute & Re-validate" }}
                </el-button>
            </span>
        </el-dialog>

        <!-- ERROR Alert Dialog (missing required form inputs) -->
        <el-dialog
            :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors.title')"
            :visible="messageWarnings.length > 0"
            width="480px"
            :show-close="false"
            center
            @close="messageWarnings = []"
        >
            <el-alert v-for="(item, index) in messageWarnings" :title="item" :key="index" type="info" :closable="false" show-icon class="issue-alert"></el-alert>
            <span slot="footer" class="dialog-footer">
                <el-button type="primary" size="medium" @click="messageWarnings = []">{{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors.confirm") }}</el-button>
            </span>
        </el-dialog>
    </div>
</template>
<script>
import axios from "axios";
import { sortAlphaNum, findObjectIndexByKey, removeDuplicateObjectsByKey } from "@/utils/helpers";
import {
    getSimonPreAnalysisDetails as ApiGetSimonPreAnalysisDetails,
    cancelDatasetQueueTask as ApiCancelDatasetQueueTask,
    genarateFileDownloadLink as ApiGenarateFileDownloadLink,
    getSimonHeaderSuggest as ApiGetSimonHeaderSuggest,
} from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { downloadItemsTemplate } from "@/utils/templates";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { computeRegimeAdvice } from "../PackageSelection/regimeAdvisor";

function normalizeSubmitColumn(col) {
    if (!col || typeof col !== "object") {
        return null;
    }
    var hasRem = typeof col.remapped !== "undefined" && col.remapped !== null && String(col.remapped) !== "";
    var hasOrig = typeof col.original !== "undefined" && col.original !== null && String(col.original) !== "";
    if (!hasRem && !hasOrig) {
        return null;
    }
    return {
        original: hasOrig ? col.original : col.remapped,
        position: col.position,
        remapped: hasRem ? col.remapped : col.original
    };
}

function normalizeSubmitColumnList(list, maxLen) {
    if (!Array.isArray(list) || list.length === 0) {
        return [];
    }
    var out = [];
    for (var i = 0; i < list.length; i++) {
        var norm = normalizeSubmitColumn(list[i]);
        if (norm) {
            out.push(norm);
            if (typeof maxLen === "number" && maxLen > 0 && out.length >= maxLen) {
                break;
            }
        }
    }
    return out;
}

function isSameColumnRef(a, b) {
    if (!a || !b || typeof a !== "object" || typeof b !== "object") {
        return false;
    }
    var aRem = a.remapped ? String(a.remapped) : "";
    var bRem = b.remapped ? String(b.remapped) : "";
    if (aRem && bRem && aRem === bRem) {
        return true;
    }
    var aOrig = a.original ? String(a.original) : "";
    var bOrig = b.original ? String(b.original) : "";
    if (aOrig && bOrig && aOrig === bOrig) {
        return true;
    }
    return (
        typeof a.position !== "undefined" &&
        a.position !== null &&
        typeof b.position !== "undefined" &&
        b.position !== null &&
        Number(a.position) === Number(b.position)
    );
}

function unwrapSummaryForRegime(raw) {
    if (!raw) {
        return null;
    }
    if (Array.isArray(raw)) {
        return raw.length === 1 && raw[0] && typeof raw[0] === "object" ? raw[0] : null;
    }
    return typeof raw === "object" && Object.keys(raw).length > 0 ? raw : null;
}

function findProfileColForRegime(columns, colObj) {
    if (!Array.isArray(columns) || !colObj || typeof colObj !== "object") {
        return null;
    }
    for (var i = 0; i < columns.length; i++) {
        if (isSameColumnRef(columns[i], colObj)) {
            return columns[i];
        }
    }
    return null;
}

function countNumericColsForRegime(columns) {
    if (!Array.isArray(columns)) {
        return 0;
    }
    var count = 0;
    for (var i = 0; i < columns.length; i++) {
        var c = columns[i];
        if (!c || typeof c !== "object") {
            continue;
        }
        var t = typeof c.data_type === "string" ? c.data_type.toLowerCase().trim() : "";
        if (t === "numeric" || t === "integer" || t === "double" || t === "float" || Number(c.valid_numeric) === 1) {
            count += 1;
        }
    }
    return count;
}

function sortFeatureObjects(a, b) {
    var nameA = a && typeof a === "object" ? String(a.original || a.remapped || "") : String(a || "");
    var nameB = b && typeof b === "object" ? String(b.original || b.remapped || "") : String(b || "");
    return sortAlphaNum(nameA, nameB);
}

function extractColumnNames(rawData) {
    var out = [];
    if (rawData === null || typeof rawData === "undefined" || rawData === "") {
        return out;
    }
    if (Array.isArray(rawData)) {
        for (var i = 0; i < rawData.length; i++) {
            var entry = rawData[i];
            if (typeof entry === "string" && entry.trim()) {
                out.push(entry.trim());
            } else if (entry && typeof entry === "object") {
                var label = entry.original || entry.remapped || entry.name || entry.column || "";
                if (String(label).trim()) {
                    out.push(String(label).trim());
                }
            }
        }
        return out;
    }
    if (typeof rawData === "object") {
        var singleLabel = rawData.original || rawData.remapped || rawData.name || rawData.column || "";
        if (String(singleLabel).trim()) {
            out.push(String(singleLabel).trim());
        }
        return out;
    }
    var str = String(rawData).trim();
    if (!str) {
        return out;
    }
    if (str.indexOf(",") !== -1) {
        var parts = str.split(",");
        for (var p = 0; p < parts.length; p++) {
            if (parts[p].trim()) {
                out.push(parts[p].trim());
            }
        }
    } else {
        out.push(str);
    }
    return out;
}

export default {
    name: "StartButton",
    mixins: [responsiveMixin],
    data() {
        return {
            isValidating: false,
            isSubmittingTask: false,
            isCancellingTask: false,
            isApplyingRecovery: false,
            downloadingResampleId: null,
            elapsedSec: 0,

            submissionVisible: false,
            processTaskVisible: false,
            isValidateDisabled: false,
            messageWarnings: [],

            validationIssueDialogVisible: false,
            validationIssueMessages: [],
            invalidColumnsList: [],

            datasetResamples: [],
            datasetQueueID: 0,
            datasetQueueSparsity: false,

            submitJobForm: {
                selectedFiles: [],
                selectedFeatures: [],
                excludeFeatures: [],
                selectedOutcome: [],
                outcomeMode: "classification",
                survivalTimeColumn: null,
                groupColumn: null,
                batchColumn: null,
                batchAdjustMethod: "none",
                residualizeCovariates: [],
                cvConfig: {
                    method: "repeatedcv",
                    folds: 10,
                    repeats: 2
                },
                imbalanceSampling: "none",
                permuteLabels: false,
                selectedPreProcess: [],
                selectedPartitionSplit: 75,
                modelProcessingTimeLimit: 5,
                selectedFormula: [],
                timeSeriesDate: [],
                selectedClasses: [],
                selectedPackages: [],
                extraction: false,
                backwardSelection: false
            }
        };
    },
    created() {
        this._validateCancelSource = null;
        this._elapsedTimer = null;
        this._validateSeq = 0;
    },
    beforeDestroy() {
        this.stopElapsedTimer();
        if (this._validateCancelSource) {
            this._validateCancelSource.cancel("Component destroyed");
            this._validateCancelSource = null;
        }
    },
    computed: {
        formattedElapsed() {
            var mins = Math.floor(this.elapsedSec / 60);
            var secs = this.elapsedSec % 60;
            return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
        },
        avaliableFeatures() {
            return this.$store.getters.pandoraAnalysisAvaliableFeatures || [];
        },
        filterFeatures: {
            get() {
                return this.$store.getters.pandoraAnalysisFilterFeatures;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisFilterFeatures", value);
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
        selectedClasses: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedClasses;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedClasses", value);
            },
        },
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
        /** Time limit in minutes before we terminate model building */
        modelProcessingTimeLimit: {
            get() {
                return this.$store.getters.pandoraAnalysisModelProcessingTimeLimit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", value);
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
        selectedFilesHash: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFileHash;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFileHash", value);
            }
        },
        outcomeMode() {
            var mode = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisOutcomeMode : "classification";
            if (mode === "regression" || mode === "survival") {
                return mode;
            }
            return "classification";
        },
        survivalTimeColumn() {
            var val = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisSurvivalTimeColumn : [];
            if (Array.isArray(val)) {
                return val;
            }
            return val ? [val] : [];
        },
        groupColumn() {
            var val = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisGroupColumn : [];
            if (Array.isArray(val)) {
                return val;
            }
            return val ? [val] : [];
        },
        batchColumn: function() {
            var val = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisBatchColumn : [];
            if (Array.isArray(val)) {
                return val.slice(0, 1);
            }
            return val ? [val] : [];
        },
        batchAdjustMethod: function() {
            var val = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisBatchAdjustMethod : "none";
            return typeof val === "string" && val.trim() ? val.trim() : "none";
        },
        residualizeCovariates: function() {
            var val = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisResidualizeCovariates : [];
            return Array.isArray(val) ? val.slice(0, 8) : [];
        },
        cvConfig: function() {
            var raw = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisCvConfig : null;
            var method = raw && raw.method === "cv" ? "cv" : "repeatedcv";
            var folds = raw && isFinite(Number(raw.folds)) ? Math.max(3, Math.min(10, Math.round(Number(raw.folds)))) : 10;
            var repeats = method === "cv"
                ? 1
                : (raw && isFinite(Number(raw.repeats)) ? Math.max(1, Math.min(5, Math.round(Number(raw.repeats)))) : 2);
            return {
                method: method,
                folds: folds,
                repeats: repeats
            };
        },
        datasetProfile: function() {
            return this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisDatasetProfile : null;
        },
        regimeAdvisoryText: function() {
            var selectedPkgs = (this.$store && this.$store.getters && this.$store.getters.pandoraSelectedPackages) || [];
            if (selectedPkgs.length === 0) {
                return "";
            }
            var profile = this.datasetProfile;
            var summary = profile ? unwrapSummaryForRegime(profile.summary) : null;
            var columns = profile && Array.isArray(profile.columns) ? profile.columns : [];
            var nRows = summary && isFinite(Number(summary.total_rows)) ? Math.max(0, Math.round(Number(summary.total_rows))) : 0;
            if (nRows <= 0) {
                return "";
            }
            var selFeatures = Array.isArray(this.selectedFeatures) ? this.selectedFeatures : [];
            var exclFeatures = Array.isArray(this.excludeFeatures) ? this.excludeFeatures : [];
            var hasAll = false;
            var explicitCount = 0;
            for (var s = 0; s < selFeatures.length; s++) {
                if (selFeatures[s] && selFeatures[s].remapped === "ALL") {
                    hasAll = true;
                } else if (selFeatures[s]) {
                    explicitCount += 1;
                }
            }
            var nFeatures = (this.filterFeatures || hasAll)
                ? Math.max(
                    0,
                    (summary && typeof summary.numeric_cols !== "undefined" && summary.numeric_cols !== null && isFinite(Number(summary.numeric_cols))
                        ? Math.max(0, Math.round(Number(summary.numeric_cols)))
                        : countNumericColsForRegime(columns)) - exclFeatures.length
                )
                : explicitCount;
            if (nFeatures <= 0) {
                return "";
            }
            var mode = this.outcomeMode;
            var outCol = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
            var outProf = findProfileColForRegime(columns, outCol);
            var nClasses = 2;
            var minClassCount = null;
            var imbalanceRatio = null;
            var nEvents = null;
            if (outProf || outCol) {
                var rawUniq = outProf && typeof outProf.unique_count !== "undefined" ? Number(outProf.unique_count) : Number(outCol.unique_count);
                if (isFinite(rawUniq) && rawUniq >= 2) {
                    nClasses = Math.round(rawUniq);
                }
            }
            if (outProf && Array.isArray(outProf.top_levels) && outProf.top_levels.length > 0) {
                if (mode === "survival") {
                    for (var e = 0; e < outProf.top_levels.length; e++) {
                        if (outProf.top_levels[e] && String(outProf.top_levels[e].label).trim() === "1") {
                            var evCnt = Number(outProf.top_levels[e].count);
                            if (isFinite(evCnt) && evCnt >= 0) {
                                nEvents = Math.round(evCnt);
                            }
                            break;
                        }
                    }
                } else if (mode === "classification" && outProf.top_levels.length >= 2) {
                    var minC = null;
                    var maxC = null;
                    for (var k = 0; k < outProf.top_levels.length; k++) {
                        var cnt = outProf.top_levels[k] && outProf.top_levels[k].count !== null ? Number(outProf.top_levels[k].count) : NaN;
                        if (isFinite(cnt) && cnt > 0) {
                            if (minC === null || cnt < minC) {
                                minC = cnt;
                            }
                            if (maxC === null || cnt > maxC) {
                                maxC = cnt;
                            }
                        }
                    }
                    if (minC !== null && maxC !== null && minC > 0) {
                        minClassCount = Math.round(minC);
                        imbalanceRatio = maxC / minC;
                    }
                }
            }
            var grpCol = this.groupColumn.length > 0 ? this.groupColumn[0] : null;
            var grpProf = findProfileColForRegime(columns, grpCol);
            var nUniqueGroups = null;
            if (grpProf) {
                var rawGrp = typeof grpProf.non_na_unique !== "undefined" && grpProf.non_na_unique !== null ? grpProf.non_na_unique : grpProf.unique_count;
                if (rawGrp !== null && typeof rawGrp !== "undefined" && isFinite(Number(rawGrp))) {
                    nUniqueGroups = Math.round(Number(rawGrp));
                }
            }
            var advice = computeRegimeAdvice(
                {
                    outcomeMode: mode,
                    nRows: nRows,
                    nFeatures: nFeatures,
                    nClasses: nClasses,
                    minClassCount: minClassCount,
                    imbalanceRatio: imbalanceRatio,
                    missingPct: summary && isFinite(Number(summary.overall_na_pct)) ? Number(summary.overall_na_pct) : 0,
                    nUniqueGroups: nUniqueGroups,
                    nEvents: nEvents,
                    partitionSplit: this.selectedPartitionSplit,
                    timeLimitMinutes: this.modelProcessingTimeLimit,
                    selectedPreProcess: Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : []
                },
                selectedPkgs
            );
            var pkgWarns = advice && advice.packageWarnings ? advice.packageWarnings : {};
            var flagged = [];
            for (var p = 0; p < selectedPkgs.length; p++) {
                var pkg = selectedPkgs[p];
                if (!pkg || !pkg.internal_id) {
                    continue;
                }
                var list = pkgWarns[pkg.internal_id];
                if (!Array.isArray(list) || list.length === 0) {
                    continue;
                }
                var reasons = [];
                for (var w = 0; w < list.length; w++) {
                    var warn = list[w];
                    if (warn && (warn.code === "P_GE_N_UNREGULARIZED" || warn.code === "SMALL_N_COLLAPSE")) {
                        reasons.push(warn.code === "SMALL_N_COLLAPSE" ? "small-N collapse risk" : "overparameterized (P >= N)");
                    }
                }
                if (reasons.length > 0) {
                    flagged.push(pkg.internal_id + ": " + reasons.join(", "));
                }
            }
            if (flagged.length === 0) {
                return "";
            }
            var preview = flagged.slice(0, 3).join("; ") + (flagged.length > 3 ? "; +" + (flagged.length - 3) + " more" : "");
            return (
                flagged.length +
                " selected algorithm" +
                (flagged.length === 1 ? "" : "s") +
                " flagged for this cohort regime (e.g. " +
                preview +
                ") — review recommended, launch remains allowed."
            );
        },
        imbalanceSampling() {
            return (this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisImbalanceSampling : "none") || "none";
        },
        permuteLabels() {
            return Boolean(
                this.$store &&
                this.$store.getters &&
                this.$store.getters.pandoraAnalysisPermuteLabels &&
                !this.$store.getters.pandoraAnalysisBackwardSelection
            );
        }
    },
    methods: {
        isResampleRowSelectable(row) {
            return Boolean(row && row.isValid);
        },
        formatResampleErrorMessage(message) {
            var code = message && message.msg_info ? String(message.msg_info) : "";
            var key = "views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors_resample.messages." + code;
            if (code && this.$te(key)) {
                return this.$t(key);
            }
            var fallbackMap = {
                missing_outcome: "Selected outcome column has missing values in this resample.",
                insufficient_classes: "Too few samples per class in this resample partition.",
                zero_variance: "Selected features have zero variance in this resample.",
                insufficient_events: "Too few survival events in this resample partition.",
                insufficient_survival_events: "Too few survival events in this resample partition.",
                insufficient_samples: "Too few valid samples in this resample partition.",
                split_too_small: "Resample test holdout is too small for reliable evaluation.",
                non_numeric_outcome: "Selected outcome must be numeric in this mode.",
                insufficient_unique_values: "Too few distinct outcome values in this resample.",
                invalid_regression_unique_values: "Regression requires at least 5 distinct numeric outcome values.",
                insufficient_group_levels: "Group-blocked splitting requires at least 2 distinct subject/group IDs."
            };
            if (code && fallbackMap[code]) {
                return fallbackMap[code];
            }
            if (message && message.message) {
                return String(message.message);
            }
            return code ? code.replace(/_/g, " ") : "Resample partition failed validation.";
        },
        startElapsedTimer() {
            this.stopElapsedTimer();
            this.elapsedSec = 0;
            var self = this;
            this._elapsedTimer = setInterval(function () {
                if (!document.hidden) {
                    self.elapsedSec += 1;
                }
            }, 1000);
        },
        stopElapsedTimer() {
            if (this._elapsedTimer !== null) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        cancelValidation() {
            if (this._validateCancelSource) {
                this._validateCancelSource.cancel("Validation cancelled by user");
                this._validateCancelSource = null;
            }
            this._validateSeq += 1;
            this.isValidating = false;
            this.stopElapsedTimer();
            this.$message({
                type: "info",
                message: "Validation request cancelled.",
            });
        },
        downloadResampleDataset(rowIndex, resampleIndex) {
            const item = this.datasetResamples[resampleIndex]["data"][rowIndex];
            if (!item) {
                return;
            }
            this.downloadingResampleId = item.id;

            ApiGenarateFileDownloadLink({ downloadType: "resample", recordID: item.id })
                .then((response) => {
                    if (response && response.data && response.data.success === true && response.data.message.length > 0) {
                        this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                            dangerouslyUseHTMLString: true,
                            callback: () => {},
                        });
                    }
                    this.downloadingResampleId = null;
                })
                .catch(() => {
                    this.downloadingResampleId = null;
                });
        },
        /*
            quite - Should we display confirmation box or not.
            Also handles Element UI dialog :before-close `done` callback and DOM click MouseEvent.
         */
        handleSubmissionCancle(quite = false) {
            const isQuiet = quite === true;
            const done = typeof quite === "function" ? quite : null;
            if (!isQuiet) {
                // Prompt confirmation BEFORE activating spinner
                this.$confirm(this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.cancel.message"))
                    .then(() => {
                        this.cancelSubmission(done);
                    })
                    .catch(() => {
                        // User kept dialog open
                    });
            } else {
                this.cancelSubmission(done);
            }
        },
        cancelSubmission(done) {
            var queueIdToCancel = this.datasetQueueID;
            if (!queueIdToCancel) {
                if (typeof done === "function") {
                    done();
                }
                this.submissionVisible = false;
                this.processTaskVisible = false;
                this.isValidateDisabled = false;
                return Promise.resolve();
            }

            this.isCancellingTask = true;
            return ApiCancelDatasetQueueTask({ queueID: queueIdToCancel })
                .then(() => {
                    this.isCancellingTask = false;
                    this.datasetQueueID = 0;
                    if (typeof done === "function") {
                        done();
                    }
                    this.submissionVisible = false;
                    this.processTaskVisible = false;
                    this.isValidateDisabled = false;
                })
                .catch((error) => {
                    this.isCancellingTask = false;
                    if (typeof done === "function") {
                        done();
                    }
                    this.submissionVisible = false;
                    this.processTaskVisible = false;
                    this.isValidateDisabled = false;
                    console.log(error);
                });
        },
        onClickProcessTask() {
            this.processTask().catch(() => {
                this.$message({
                    type: "error",
                    message: this.$te("views.apps.supervised_learning.analysis.components.StartButton.other.submit_failed")
                        ? this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.submit_failed")
                        : "Unable to submit analysis task to the server. Please try again.",
                });
            });
        },
        processTask() {
            return new Promise((resolve, reject) => {
                this.isSubmittingTask = true;

                this.$store
                    .dispatch("addSimonJobAnalysis", { queueID: this.datasetQueueID, resamples: this.datasetResamples })
                    .then((status) => {
                        this.isSubmittingTask = false;
                        if (status === true) {
                            var submittedQueueId = this.datasetQueueID;
                            var firstFile =
                                Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
                            var submittedLabel = firstFile ? firstFile.basename || firstFile.filename || "" : "";
                            queueWatcherBus.notifyTaskActive(submittedQueueId, submittedLabel);
                            // Reset current JobID
                            this.$store.dispatch("setSimonAnalysisJobId", "");
                            this.submissionVisible = false;
                            this.processTaskVisible = false;
                            this.isValidateDisabled = false;
                            this.$router.push({
                                path: "/",
                            });
                            resolve(status);
                        } else {
                            console.log("Cannot submit Task to the server for analysis, status is false:", status);
                            reject(new Error("Submission returned false"));
                        }
                    })
                    .catch((error) => {
                        console.log("Cannot submit Task to the server for analysis", error);
                        this.isSubmittingTask = false;
                        reject(error);
                    });
            });
        },
        presentValidationIssues(respData) {
            var detailMessages = respData && respData.details && Array.isArray(respData.details.message) ? respData.details.message : [];
            var topMessages = respData && Array.isArray(respData.message) ? respData.message : [];
            var combined = detailMessages.concat(topMessages);

            var invalidCols = [];
            var invalidColsSeen = Object.create(null);
            var issueCards = [];
            var seenCodes = Object.create(null);

            for (var i = 0; i < combined.length; i++) {
                var msg = combined[i];
                if (!msg || typeof msg !== "object") {
                    if (typeof msg === "string" && msg.trim()) {
                        issueCards.push({
                            title: msg.trim(),
                            description: "",
                            type: "error",
                        });
                    }
                    continue;
                }
                var code = msg.msg_info;
                if (code === "invalid_columns" || code === "missing_values" || code === "na_columns") {
                    var extracted = extractColumnNames(msg.data);
                    for (var c = 0; c < extracted.length; c++) {
                        if (!invalidColsSeen[extracted[c]]) {
                            invalidColsSeen[extracted[c]] = true;
                            invalidCols.push(extracted[c]);
                        }
                    }
                    if (!seenCodes.invalid_columns) {
                        seenCodes.invalid_columns = true;
                        issueCards.push({
                            title: "Invalid or missing column values detected",
                            description: "One or more selected columns contain missing (NA) or non-numeric entries.",
                            type: "warning",
                        });
                    }
                } else if (code === "no_resamples") {
                    if (!seenCodes.no_resamples) {
                        seenCodes.no_resamples = true;
                        issueCards.push({
                            title: "No valid resamples could be generated",
                            description: "Adjust your selected predictors, enable imputation (e.g., medianImpute), or change the partition split.",
                            type: "warning",
                        });
                    }
                } else if (code === "queue_exists") {
                    if (!seenCodes.queue_exists) {
                        seenCodes.queue_exists = true;
                        issueCards.push({
                            title: "An identical analysis queue already exists",
                            description: "Check your Dashboard for an existing job with the same dataset, features, models, and preprocessing settings.",
                            type: "info",
                        });
                    }
                } else if (code === "source_not_found") {
                    if (!seenCodes.source_not_found) {
                        seenCodes.source_not_found = true;
                        issueCards.push({
                            title: "Source dataset file not found",
                            description: "The selected workspace file could not be accessed on the server. Return to Workspace and re-select or re-upload the file.",
                            type: "error"
                        });
                    }
                } else if (code === "conflicting_preprocess") {
                    if (!seenCodes.conflicting_preprocess) {
                        seenCodes.conflicting_preprocess = true;
                        issueCards.push({
                            title: "Conflicting preprocessing methods",
                            description: msg.data ? String(msg.data) : "One or more selected preprocessing transformations cannot be combined (for example, CLR with standardization/BoxCox/YeoJohnson, or multiple imputation/transformation methods).",
                            type: "error"
                        });
                    }
                } else if (code === "missing_survival_time") {
                    if (!seenCodes.missing_survival_time) {
                        seenCodes.missing_survival_time = true;
                        issueCards.push({
                            title: "Survival Time Column required",
                            description: "Select a numeric follow-up time column in Step 1 before starting a Survival Analysis job.",
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_time_column") {
                    if (!seenCodes.invalid_survival_time_column) {
                        seenCodes.invalid_survival_time_column = true;
                        issueCards.push({
                            title: "Invalid Survival Time Column selection",
                            description: msg.data ? String(msg.data) : "The selected survival time column is missing from the dataset or conflicts with the outcome/group column.",
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_time") {
                    if (!seenCodes.invalid_survival_time) {
                        seenCodes.invalid_survival_time = true;
                        issueCards.push({
                            title: "Invalid survival follow-up times",
                            description: msg.data ? String(msg.data) : "Survival follow-up time must contain strictly numeric, non-negative (> 0) values without excessive missing entries.",
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_event_levels") {
                    if (!seenCodes.invalid_survival_event_levels) {
                        seenCodes.invalid_survival_event_levels = true;
                        issueCards.push({
                            title: "Invalid survival event indicator",
                            description: msg.data ? String(msg.data) : "Survival event outcome must be binary (0 = censored, 1 = event).",
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_survival_events") {
                    if (!seenCodes.insufficient_survival_events) {
                        seenCodes.insufficient_survival_events = true;
                        issueCards.push({
                            title: "Too few survival events",
                            description: msg.data ? String(msg.data) : "At least several observed events (status = 1) are required in both training and test splits for survival modeling.",
                            type: "warning"
                        });
                    }
                } else if (code === "invalid_group_column") {
                    if (!seenCodes.invalid_group_column) {
                        seenCodes.invalid_group_column = true;
                        issueCards.push({
                            title: "Invalid Subject / Group ID Column",
                            description: msg.data ? String(msg.data) : "The selected Subject / Group ID column was not found or overlaps with the outcome or survival time column.",
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_group_levels") {
                    if (!seenCodes.insufficient_group_levels) {
                        seenCodes.insufficient_group_levels = true;
                        issueCards.push({
                            title: "Too few unique Subject / Group IDs",
                            description: msg.data ? String(msg.data) : "Group-blocked splitting requires at least 2 distinct subject/group IDs to form train and test partitions without leakage.",
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_packages") {
                    if (!seenCodes.invalid_survival_packages) {
                        seenCodes.invalid_survival_packages = true;
                        issueCards.push({
                            title: "Selected models do not support Survival Analysis",
                            description: msg.data ? String(msg.data) : "Clear incompatible models in Step 2 and select models marked as Survival-compatible.",
                            type: "error"
                        });
                    }
                } else if (code === "invalid_regression_packages") {
                    if (!seenCodes.invalid_regression_packages) {
                        seenCodes.invalid_regression_packages = true;
                        issueCards.push({
                            title: "Selected models do not support Continuous Regression",
                            description: msg.data ? String(msg.data) : "Clear classification-only models in Step 2 and select Regression-compatible models.",
                            type: "error"
                        });
                    }
                } else if (code === "non_numeric_regression_outcome") {
                    if (!seenCodes.non_numeric_regression_outcome) {
                        seenCodes.non_numeric_regression_outcome = true;
                        issueCards.push({
                            title: "Outcome variable is not numeric",
                            description: msg.data ? String(msg.data) : "Continuous Regression mode requires a numeric response column.",
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_regression_unique_values") {
                    if (!seenCodes.insufficient_regression_unique_values) {
                        seenCodes.insufficient_regression_unique_values = true;
                        issueCards.push({
                            title: "Too few distinct outcome values for Regression",
                            description: msg.data ? String(msg.data) : "Continuous Regression requires at least 5 distinct numeric values (use Classification mode for categorical or binary targets).",
                            type: "warning"
                        });
                    }
                } else if (code) {
                    var fallbackDesc = msg.data ? String(msg.data) : "";
                    issueCards.push({
                        title: "Validation error: " + String(code),
                        description: fallbackDesc,
                        type: "error",
                    });
                }
            }

            if (issueCards.length === 0) {
                issueCards.push({
                    title: this.$t("globals.errors.request_general"),
                    description: "Pre-analysis validation failed without additional server details.",
                    type: "error",
                });
            }

            this.invalidColumnsList = invalidCols;
            this.validationIssueMessages = issueCards;
            this.validationIssueDialogVisible = true;
        },
        addMedianImputeAndRevalidate() {
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            // Remove incompatible bagImpute before adding medianImpute
            var next = current.filter(function (item) {
                return item !== "bagImpute";
            });
            if (next.indexOf("medianImpute") === -1) {
                next.push("medianImpute");
            }
            this.selectedPreProcess = next;
            this.validationIssueDialogVisible = false;
            this.$message({
                type: "info",
                message: "Added medianImpute preprocessing. Re-validating dataset...",
            });
            this.$nextTick(() => {
                this.validateJob();
            });
        },
        findLocalFeatureByName(colName) {
            var pools = [this.selectedFeatures || [], this.avaliableFeatures || [], this.excludeFeatures || []];
            var targetLower = String(colName).toLowerCase();
            var fuzzyMatch = null;
            for (var p = 0; p < pools.length; p++) {
                var list = pools[p];
                for (var i = 0; i < list.length; i++) {
                    var item = list[i];
                    if (!item || typeof item !== "object" || item.remapped === "ALL") {
                        continue;
                    }
                    if (item.original === colName || item.remapped === colName) {
                        return item;
                    }
                    if (
                        !fuzzyMatch &&
                        ((item.original && String(item.original).toLowerCase() === targetLower) ||
                            (item.remapped && String(item.remapped).toLowerCase() === targetLower))
                    ) {
                        fuzzyMatch = item;
                    }
                }
            }
            return fuzzyMatch;
        },
        resolveInvalidColumnObjects(columnNames) {
            var self = this;
            var promises = columnNames.map(function (colName) {
                var local = self.findLocalFeatureByName(colName);
                if (local && typeof local.position !== "undefined") {
                    return Promise.resolve(local);
                }
                return ApiGetSimonHeaderSuggest(self.selectedFiles, colName)
                    .then(function (resp) {
                        var items = resp && resp.data && resp.data.success === true && Array.isArray(resp.data.message) ? resp.data.message : [];
                        var targetLower = String(colName).toLowerCase();
                        for (var i = 0; i < items.length; i++) {
                            var cand = items[i];
                            if (cand && (cand.original === colName || cand.remapped === colName)) {
                                return cand;
                            }
                        }
                        for (var j = 0; j < items.length; j++) {
                            var cand2 = items[j];
                            if (
                                cand2 &&
                                ((cand2.original && String(cand2.original).toLowerCase() === targetLower) ||
                                    (cand2.remapped && String(cand2.remapped).toLowerCase() === targetLower))
                            ) {
                                return cand2;
                            }
                        }
                        return null;
                    })
                    .catch(function () {
                        return null;
                    });
            });
            return Promise.all(promises);
        },
        excludeInvalidColumnsAndRevalidate() {
            var cols = this.invalidColumnsList.slice();
            if (cols.length === 0) {
                return;
            }
            this.isApplyingRecovery = true;
            this.resolveInvalidColumnObjects(cols)
                .then((resolved) => {
                    this.isApplyingRecovery = false;
                    var validObjs = resolved.filter(function (item) {
                        return item !== null && typeof item === "object" && typeof item.position !== "undefined";
                    });

                    var nameSet = Object.create(null);
                    for (var c = 0; c < cols.length; c++) {
                        nameSet[String(cols[c]).toLowerCase()] = true;
                    }
                    var posSet = Object.create(null);
                    for (var v = 0; v < validObjs.length; v++) {
                        posSet[String(validObjs[v].position)] = true;
                    }

                    var isAllSwitch =
                        this.filterFeatures === true ||
                        findObjectIndexByKey(this.selectedFeatures || [], "remapped", "ALL") !== -1;

                    // Append resolved objects to excludeFeatures (deduplicated by position)
                    if (validObjs.length > 0) {
                        var nextExclude = removeDuplicateObjectsByKey((this.excludeFeatures || []).concat(validObjs), "position");
                        this.excludeFeatures = nextExclude;
                    } else if (isAllSwitch) {
                        this.$message({
                            type: "warning",
                            message: "Could not resolve column positions automatically. Please exclude them manually in the Exclude dropdown.",
                        });
                        return;
                    }

                    // Remove matching columns from explicitly picked selectedFeatures
                    if (!isAllSwitch) {
                        var nextSelected = (this.selectedFeatures || []).filter(function (item) {
                            if (!item || typeof item !== "object") {
                                return true;
                            }
                            if (typeof item.position !== "undefined" && posSet[String(item.position)]) {
                                return false;
                            }
                            var orig = item.original ? String(item.original).toLowerCase() : "";
                            var remap = item.remapped ? String(item.remapped).toLowerCase() : "";
                            return !nameSet[orig] && !nameSet[remap];
                        });
                        this.selectedFeatures = nextSelected;
                        if (nextSelected.length === 0) {
                            this.validationIssueDialogVisible = false;
                            this.$message({
                                type: "warning",
                                message: "All explicitly selected predictors were excluded. Please select at least one valid predictor column.",
                            });
                            return;
                        }
                    }

                    this.validationIssueDialogVisible = false;
                    this.$message({
                        type: "info",
                        message: "Excluded " + cols.length + " column" + (cols.length === 1 ? "" : "s") + ". Re-validating dataset...",
                    });
                    this.$nextTick(() => {
                        this.validateJob();
                    });
                })
                .catch(() => {
                    this.isApplyingRecovery = false;
                    this.$message({
                        type: "error",
                        message: "Failed to resolve invalid columns for exclusion.",
                    });
                });
        },
        validateJob() {
            if (this.$config.isDemoServer) {
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
                return;
            }
            const message_warnings = [];
            // Check if Features are selected
            if (this.selectedFeatures.length === 0) {
                message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.misssing_features"));
            }
            // Check if Packages are selected
            var selectedPkgs = this.$store.getters.pandoraSelectedPackages || [];
            if (selectedPkgs.length === 0) {
                message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.misssing_packages"));
            } else {
                var incompatiblePkgs = selectedPkgs.filter(function(pkg) {
                    return pkg && pkg.disabled === true;
                });
                if (incompatiblePkgs.length > 0) {
                    var badNames = incompatiblePkgs.slice(0, 5).map(function(pkg) {
                        return pkg.label || pkg.internal_id || String(pkg.id);
                    }).join(", ");
                    message_warnings.push(
                        "Selected model(s) are incompatible with " + (this.outcomeMode || "classification") + " mode or outcome classes (" + badNames + "). Remove or replace disabled models in Step 2."
                    );
                }
            }

            if (this.selectedOutcome.length === 0) {
                message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.misssing_outcome"));
            }

            var currentOutcomeMode = this.outcomeMode;
            var firstOutcome = this.selectedOutcome.length > 0 ? this.selectedOutcome[0] : null;
            var outcomeRemapped = firstOutcome && firstOutcome.remapped ? String(firstOutcome.remapped) : "";
            var outcomeOriginal = firstOutcome && firstOutcome.original ? String(firstOutcome.original) : "";

            var survCol = Array.isArray(this.survivalTimeColumn) && this.survivalTimeColumn.length > 0
                ? this.survivalTimeColumn[0]
                : (this.survivalTimeColumn && typeof this.survivalTimeColumn === "object" && this.survivalTimeColumn.remapped ? this.survivalTimeColumn : null);
            var survRemapped = survCol && survCol.remapped ? String(survCol.remapped) : "";
            var survOriginal = survCol && survCol.original ? String(survCol.original) : "";

            var grpCol = Array.isArray(this.groupColumn) && this.groupColumn.length > 0
                ? this.groupColumn[0]
                : (this.groupColumn && typeof this.groupColumn === "object" && this.groupColumn.remapped ? this.groupColumn : null);
            var grpRemapped = grpCol && grpCol.remapped ? String(grpCol.remapped) : "";
            var grpOriginal = grpCol && grpCol.original ? String(grpCol.original) : "";

            if (currentOutcomeMode === "survival") {
                if (!survCol || !survRemapped) {
                    message_warnings.push("Survival Analysis mode requires selecting a Survival Time Column in Step 1.");
                } else if (
                    survRemapped === outcomeRemapped ||
                    (outcomeOriginal && survOriginal && survOriginal === outcomeOriginal)
                ) {
                    message_warnings.push("Survival Time Column must be different from the Survival Event (Outcome) column.");
                }
            }

            if (grpCol && grpRemapped) {
                if (
                    grpRemapped === outcomeRemapped ||
                    (outcomeOriginal && grpOriginal && grpOriginal === outcomeOriginal)
                ) {
                    message_warnings.push("Subject / Group ID Column must be different from the Response / Outcome column.");
                }
                if (
                    currentOutcomeMode === "survival" &&
                    survRemapped &&
                    (grpRemapped === survRemapped || (grpOriginal && survOriginal && grpOriginal === survOriginal))
                ) {
                    message_warnings.push("Subject / Group ID Column must be different from the Survival Time Column.");
                }
            }

            var batchCol = normalizeSubmitColumn(this.batchColumn.length > 0 ? this.batchColumn[0] : null);
            var residCovCols = normalizeSubmitColumnList(this.residualizeCovariates, 8);
            var timeCols = normalizeSubmitColumnList(Array.isArray(this.timeSeriesDate) ? this.timeSeriesDate : [], 1);
            var timeCol = timeCols.length > 0 ? timeCols[0] : null;

            if (batchCol) {
                if (firstOutcome && isSameColumnRef(batchCol, firstOutcome)) {
                    message_warnings.push("Batch / Plate / Site Column must be different from the Response / Outcome column.");
                }
                if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(batchCol, survCol)) {
                    message_warnings.push("Batch / Plate / Site Column must be different from the Survival Time Column.");
                }
            }

            if (residCovCols.length > 0) {
                for (var rc = 0; rc < residCovCols.length; rc++) {
                    var covItem = residCovCols[rc];
                    if (firstOutcome && isSameColumnRef(covItem, firstOutcome)) {
                        message_warnings.push("Nuisance covariate '" + covItem.original + "' must be different from the Response / Outcome column.");
                    }
                    if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(covItem, survCol)) {
                        message_warnings.push("Nuisance covariate '" + covItem.original + "' must be different from the Survival Time Column.");
                    }
                }
            }

            if (timeCol) {
                if (firstOutcome && isSameColumnRef(timeCol, firstOutcome)) {
                    message_warnings.push("Timepoint / Visit Column must be different from the Response / Outcome column.");
                }
                if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(timeCol, survCol)) {
                    message_warnings.push("Timepoint / Visit Column must be different from the Survival Time Column.");
                }
            }

            if (currentOutcomeMode === "regression" && outcomeRemapped) {
                var outcomeMeta = null;
                for (var fi = 0; fi < this.avaliableFeatures.length; fi++) {
                    var feat = this.avaliableFeatures[fi];
                    if (feat && (feat.remapped === outcomeRemapped || feat.original === outcomeOriginal)) {
                        outcomeMeta = feat;
                        break;
                    }
                }
                if (outcomeMeta) {
                    if (
                        typeof outcomeMeta.unique_count !== "undefined" &&
                        outcomeMeta.unique_count !== null &&
                        Number(outcomeMeta.unique_count) < 5
                    ) {
                        message_warnings.push("Regression mode requires a numeric outcome with at least 5 distinct values.");
                    }
                    if (outcomeMeta.data_type === "character" || outcomeMeta.data_type === "factor" || outcomeMeta.numeric === false) {
                        message_warnings.push("Regression mode requires a numeric outcome variable.");
                    }
                }
            }

            if (message_warnings.length > 0) {
                this.messageWarnings = message_warnings;
                return;
            }

            if (currentOutcomeMode === "regression" && Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0) {
                var totalRows = Number(this.selectedFiles[0].total_rows || this.selectedFiles[0].nrow || 0);
                var testPct = 100 - Number(this.selectedPartitionSplit || 75);
                if (totalRows > 0 && Math.floor((totalRows * testPct) / 100) < 5) {
                    this.$message({
                        type: "warning",
                        message: "Test holdout appears smaller than 5 rows; consider decreasing the train split percentage for stable regression metrics."
                    });
                }
            }

            if (this._validateCancelSource) {
                this._validateCancelSource.cancel("Superseded by new validation request");
            }
            var source = axios.CancelToken.source();
            this._validateCancelSource = source;
            var reqId = this._validateSeq + 1;
            this._validateSeq = reqId;

            var cvPayload = this.cvConfig;
            var effectiveBatchMethod = (batchCol || residCovCols.length > 0) ? this.batchAdjustMethod : "none";

            // Try to get number of usable samples from server
            this.submitJobForm = {
                selectedFiles: this.selectedFiles
                    .map(function(item) {
                        return item.id;
                    })
                    .sort(sortAlphaNum),
                selectedFilesHash: this.selectedFilesHash,
                selectedFeatures: this.selectedFeatures.slice().sort(sortFeatureObjects),
                excludeFeatures: this.excludeFeatures.slice().sort(sortFeatureObjects),
                selectedOutcome: this.selectedOutcome.slice().sort(sortFeatureObjects),
                outcomeMode: currentOutcomeMode,
                survivalTimeColumn: currentOutcomeMode === "survival" && survCol ? survCol : null,
                groupColumn: grpCol || null,
                batchColumn: batchCol,
                batchAdjustMethod: effectiveBatchMethod,
                residualizeCovariates: residCovCols.slice().sort(sortFeatureObjects),
                cvConfig: {
                    method: cvPayload.method,
                    folds: cvPayload.folds,
                    repeats: cvPayload.method === "cv" ? 1 : cvPayload.repeats
                },
                imbalanceSampling: currentOutcomeMode === "classification" ? this.imbalanceSampling : "none",
                permuteLabels: currentOutcomeMode === "classification" ? this.permuteLabels : false,

                selectedPreProcess: this.selectedPreProcess.slice().sort(function(a, b) {
                    const sortingArr = [
                        "asinh5",
                        "asinh150",
                        "log2_lod",
                        "clr",
                        "zv",
                        "nzv",
                        "conditionalX",
                        "medianImpute",
                        "bagImpute",
                        "knnImpute",
                        "expoTrans",
                        "YeoJohnson",
                        "BoxCox",
                        "center",
                        "scale",
                        "range",
                        "pareto",
                        "pca",
                        "ica",
                        "spatialSign",
                        "corr"
                    ];
                    return sortingArr.indexOf(a) - sortingArr.indexOf(b);
                }),

                selectedPartitionSplit: this.selectedPartitionSplit,
                modelProcessingTimeLimit: this.modelProcessingTimeLimit,
                selectedFormula: this.selectedFormula.slice().sort(sortFeatureObjects),
                timeSeriesDate: timeCols.slice().sort(sortFeatureObjects),
                selectedClasses: this.selectedClasses.slice().sort(sortFeatureObjects),
                selectedPackages: this.$store.getters.pandoraSelectedPackages
                    .map(function(item) {
                        return item.id;
                    })
                    .sort(sortAlphaNum),
                extraction: this.$store.getters.pandoraAnalysisFilterExtraction,
                backwardSelection: this.$store.getters.pandoraAnalysisBackwardSelection
            };
            this.datasetResamples = [];
            this.datasetQueueID = 0;
            this.processTaskVisible = false;
            this.isValidating = true;
            this.startElapsedTimer();

            ApiGetSimonPreAnalysisDetails(this.submitJobForm, { cancelToken: source.token })
                .then((response) => {
                    if (reqId !== this._validateSeq) {
                        return;
                    }
                    this._validateCancelSource = null;
                    this.isValidating = false;
                    this.stopElapsedTimer();

                    var respData = response ? response.data : null;
                    if (respData && respData.success === true) {
                        var details = respData.details || {};
                        var queues = Array.isArray(details.dataset_queues) ? details.dataset_queues : [];
                        this.datasetResamples = queues;
                        this.datasetQueueID = details.queueID || 0;

                        if (this.datasetResamples.length > 0) {
                            this.datasetQueueSparsity = details.sparsity;
                            this.submissionVisible = true;
                            this.isValidateDisabled = true;
                            // Automatically preselect valid re-samples
                            this.$nextTick(() => {
                                this.preSelectDatasetResamples();
                            });
                        } else {
                            // Quietly clean up empty queue from database before showing recovery dialog
                            if (this.datasetQueueID > 0) {
                                this.cancelSubmission(null);
                            }
                            this.presentValidationIssues(respData);
                        }
                    } else {
                        this.isValidateDisabled = false;
                        this.presentValidationIssues(respData || {});
                    }
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqId !== this._validateSeq) {
                        return;
                    }
                    this._validateCancelSource = null;
                    this.isValidating = false;
                    this.stopElapsedTimer();
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "warning",
                    });
                    console.log(error);
                });
        },
        preSelectDatasetResamples() {
            // Loop all created tables and preselect all valid rows (:selectable blocks invalid ones)
            this.datasetResamples.forEach((queue) => {
                const tableReference = "datasetResamplesTable_" + queue.outcome.remapped;
                const tableRef = this.$refs[tableReference] && this.$refs[tableReference][0];
                if (tableRef) {
                    const rows = Array.isArray(queue.data) ? queue.data : [];
                    for (var i = 0; i < rows.length; i++) {
                        if (rows[i] && rows[i].isValid) {
                            tableRef.toggleRowSelection(rows[i], true);
                        }
                    }
                }
            });
            this.updateProcessTaskVisible();
        },
        updateProcessTaskVisible() {
            var hasAnySelected = false;
            for (var q = 0; q < this.datasetResamples.length; q++) {
                var rows = this.datasetResamples[q] && Array.isArray(this.datasetResamples[q].data) ? this.datasetResamples[q].data : [];
                for (var r = 0; r < rows.length; r++) {
                    if (rows[r] && rows[r].isValid && rows[r].isSelected === true) {
                        hasAnySelected = true;
                        break;
                    }
                }
                if (hasAnySelected) {
                    break;
                }
            }
            this.processTaskVisible = hasAnySelected;
        },
        /**
         * Check if we can select specific resample when user clicks check-box next to it!
         */
        selectResampleItem(selection, row) {
            // In-case select all check-box is pressed, row is undefined
            if (typeof row !== "undefined") {
                if (row.isValid === false) {
                    (row.message || []).forEach((message) => {
                        this.$message({
                            message: this.formatResampleErrorMessage(message),
                            type: "warning"
                        });
                    });
                    return true;
                }
                return false;
            }
        },
        /**
         * On each selection change update isSelected flags for the active queue and
         * compute processTaskVisible across ALL datasetResamples outcome tabs.
         */
        resampleSelectionChange(selection, queueIndex) {
            var queue = this.datasetResamples[queueIndex];
            if (!queue || !Array.isArray(queue.data)) {
                this.updateProcessTaskVisible();
                return;
            }
            var selectedIdMap = Object.create(null);
            for (var i = 0; i < selection.length; i++) {
                if (selection[i] && selection[i].isValid) {
                    selectedIdMap[String(selection[i].id)] = true;
                }
            }
            for (var r = 0; r < queue.data.length; r++) {
                var currentRow = queue.data[r];
                var nextSelected = Boolean(currentRow && currentRow.isValid && selectedIdMap[String(currentRow.id)]);
                if (currentRow.isSelected !== nextSelected) {
                    this.$set(currentRow, "isSelected", nextSelected);
                }
            }
            this.updateProcessTaskVisible();
        },
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.pandora-start-button {
    margin-top: 20px;

    .regime-advisory-strip {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-bottom: 10px;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid #fcd34d;
        background-color: #fffbeb;
        color: #92400e;
        font-size: 12.2px;
        line-height: 1.4;

        .regime-advisory-icon {
            margin-top: 2px;
            font-size: 15px;
            color: #d97706;
            flex-shrink: 0;
        }

        .regime-advisory-text {
            min-width: 0;
            word-break: break-word;
        }
    }

    .validate-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 10px 14px;
    }

    .validate-status-strip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 5px 10px 5px 12px;
        background-color: #f4f6fb;
        border: 1px solid #dbe2ef;
        border-radius: 18px;
        font-size: 12.5px;
        color: #2c2e3e;

        .status-spinner {
            color: #409eff;
            font-size: 14px;
        }

        .status-text {
            font-weight: 500;
        }

        .status-elapsed {
            font-variant-numeric: tabular-nums;
            color: #6b7280;
            font-size: 12px;
        }
    }

    .confirm-dialog-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        margin-bottom: 14px;

        .sparsity-info {
            cursor: default;
        }
    }

    .confirm-dialog-footer-note {
        margin: 12px 0 0;
        line-height: 1.45;
        font-size: 13px;
    }

    .confirm-dialog-footer-ask {
        margin-top: 6px;
        font-weight: 600;
    }

    .issue-alert {
        margin-bottom: 10px;
    }

    .invalid-columns-section {
        margin-top: 12px;

        .invalid-columns-heading {
            font-size: 13px;
            font-weight: 600;
            color: #2c2e3e;
            margin-bottom: 8px;
        }

        .invalid-columns-chips {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            max-height: 180px;
            overflow-y: auto;
            padding: 10px;
            background-color: #fafbfe;
            border: 1px solid #e6e8f0;
            border-radius: 6px;
        }

        .invalid-columns-hint {
            margin: 10px 0 0;
            font-size: 12.5px;
            color: #606266;
            line-height: 1.45;
        }
    }

    .validation-issue-footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;

        .el-button {
            margin-left: 0;
        }
    }
}

@media only screen and (max-width: 991px) {
    .pandora-start-button {
        .validate-bar {
            justify-content: stretch;
        }
        .validate-status-strip {
            width: 100%;
            justify-content: space-between;
        }
        .validate-analysis {
            width: 100%;
        }
    }
}
</style>
