<template>
    <div class="pandora-start-button">
        <div v-if="regimeAdvisoryText !== ''" key="start-regime-advisory" class="regime-advisory-strip" role="status">
            <i class="el-icon-warning-outline regime-advisory-icon" aria-hidden="true"></i>
            <span class="regime-advisory-text">{{ regimeAdvisoryText }}</span>
        </div>
        <pandora-recovery-card
            v-if="validationRecoveryDescriptor !== null"
            class="start-recovery-card"
            :descriptor="validationRecoveryDescriptor"
            :context="validationRecoveryContext"
            :dismissible="true"
            :busy-action-id="recoveryBusyActionId"
            @action="handleRecoveryAction($event, false)"
            @dismiss="clearValidationRecovery"
        />
        <el-row type="flex" align="middle" class="is-responsive-wrap">
            <el-col :xs="{ span: 24, offset: 0 }" :sm="{ span: 24, offset: 0 }" :md="{ span: 14, offset: 10 }">
                <div class="validate-bar">
                    <div v-if="isValidating" class="validate-status-strip" role="status" aria-live="polite">
                        <i class="el-icon-loading status-spinner"></i>
                        <span class="status-text">
                            {{ $t("views.apps.supervised_learning.analysis.components.StartButton.other.validating") }}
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
                            {{ $t("globals.buttons.cancel") }}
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
                        {{ $t("views.apps.supervised_learning.analysis.components.StartButton.other.validate_data") }}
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
                    <div class="sparsity-info">
                        {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.title") }}
                        <span style="font-weight: bold" v-if="datasetQueueSparsity !== false && !isNaN(datasetQueueSparsity)">{{ Math.round(datasetQueueSparsity * 100) }}%</span>
                        <span style="font-weight: bold" v-else>{{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.not_calculated") }}</span><help-tooltip
                            :content="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.description')"
                            :aria-label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.sparsity.title')"
                        ></help-tooltip>
                    </div>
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
                                        :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.download_resample')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.download_resample')"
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
                                        <el-button
                                            slot="reference"
                                            type="danger"
                                            size="small"
                                            icon="el-icon-warning"
                                            :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.view_resample_errors')"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.confirm.table.view_resample_errors')"
                                            circle
                                        ></el-button>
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
                <pandora-recovery-card
                    v-if="submitRecoveryDescriptor !== null"
                    class="submit-recovery-card"
                    :descriptor="submitRecoveryDescriptor"
                    :context="submitRecoveryContext"
                    :compact="true"
                    :dismissible="true"
                    :busy-action-id="recoveryBusyActionId"
                    @action="handleRecoveryAction($event, true)"
                    @dismiss="clearSubmitRecovery"
                />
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
            :title="$t('views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.title')"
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
                        {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.columns_heading") }}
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
                        {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.recovery_hint") }}
                    </p>
                </div>
            </div>
            <span slot="footer" class="dialog-footer validation-issue-footer">
                <el-button size="small" @click="validationIssueDialogVisible = false">{{ $t("globals.buttons.close") }}</el-button>
                <el-button
                    v-if="invalidColumnsList.length > 0"
                    size="small"
                    type="warning"
                    plain
                    icon="el-icon-remove-outline"
                    :loading="isApplyingRecovery"
                    @click="excludeInvalidColumnsAndRevalidate"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.exclude_and_revalidate") }}
                </el-button>
                <el-button
                    v-if="invalidColumnsList.length > 0"
                    size="small"
                    type="primary"
                    icon="el-icon-magic-stick"
                    :loading="isApplyingRecovery"
                    @click="addMedianImputeAndRevalidate"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.impute_and_revalidate") }}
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
    submitDatasetQueueTask as ApiSubmitDatasetQueueTask,
    cancelDatasetQueueTask as ApiCancelDatasetQueueTask,
    genarateFileDownloadLink as ApiGenarateFileDownloadLink,
    getSimonHeaderSuggest as ApiGetSimonHeaderSuggest,
} from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { downloadItemsTemplate } from "@/utils/templates";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { buildRecoveryDescriptor } from "@/utils/errorRecovery";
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

            validationRecoveryError: null,
            validationRecoveryDescriptor: null,
            validationRecoveryContext: null,
            submitRecoveryError: null,
            submitRecoveryDescriptor: null,
            submitRecoveryContext: null,
            recoveryBusyActionId: "",

            datasetResamples: [],
            datasetQueueID: 0,
            datasetQueueSparsity: false,

            submitJobForm: {
                selectedFiles: [],
                filterFeatures: false,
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
                        reasons.push(
                            warn.code === "SMALL_N_COLLAPSE"
                                ? this.$t("views.apps.supervised_learning.analysis.components.StartButton.regime_advisory.small_n_collapse")
                                : this.$t("views.apps.supervised_learning.analysis.components.StartButton.regime_advisory.overparameterized")
                        );
                    }
                }
                if (reasons.length > 0) {
                    flagged.push(pkg.internal_id + ": " + reasons.join(", "));
                }
            }
            if (flagged.length === 0) {
                return "";
            }
            var preview = flagged.slice(0, 3).join("; ") + (
                flagged.length > 3
                    ? this.$t("views.apps.supervised_learning.analysis.components.StartButton.regime_advisory.more_suffix", { count: flagged.length - 3 })
                    : ""
            );
            return this.$tc("views.apps.supervised_learning.analysis.components.StartButton.regime_advisory.summary", flagged.length, {
                count: flagged.length,
                preview: preview
            });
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
            if (message && message.message) {
                return String(message.message);
            }
            return code ? code.replace(/_/g, " ") : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors_resample.messages.generic_failed");
        },
        getOutcomeModeLabel: function (mode) {
            if (mode === "regression") {
                return this.$t("globals.common.regression");
            }
            if (mode === "survival") {
                return this.$t("globals.common.survival");
            }
            return this.$t("globals.common.classification");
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
                message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.validation_canceled"),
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
                        this.$alert(downloadItemsTemplate(response.data.message), this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.download_links.title"), {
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
        buildRecoveryContext: function (surface) {
            var firstFile =
                Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            return {
                view: "predictive_setup",
                surface: surface || "pre_analysis",
                fileId: firstFile && firstFile.id ? firstFile.id : null,
                queueId: this.datasetQueueID > 0 ? this.datasetQueueID : null,
                allowRetry: true,
                allowAskAssistant: true,
            };
        },
        clearValidationRecovery: function () {
            this.validationRecoveryError = null;
            this.validationRecoveryDescriptor = null;
            this.validationRecoveryContext = null;
        },
        clearSubmitRecovery: function () {
            this.submitRecoveryError = null;
            this.submitRecoveryDescriptor = null;
            this.submitRecoveryContext = null;
        },
        applyMedianImputePreProcess: function () {
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            var next = current.filter(function (item) {
                return item !== "bagImpute" && item !== "knnImpute";
            });
            if (next.indexOf("medianImpute") === -1) {
                next.push("medianImpute");
            }
            this.selectedPreProcess = next;
        },
        applyNzvPreProcess: function () {
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            if (current.indexOf("nzv") === -1) {
                current.push("nzv");
            }
            this.selectedPreProcess = current;
        },
        applyTopFeatureCapFix: function (capCount, errorCode) {
            var cap = Number(capCount);
            if (!isFinite(cap) || cap <= 0) {
                cap = 200;
            }
            if (errorCode === "WIDE_MATRIX_CORR_CAP") {
                var pp = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess : [];
                var cleanedPp = pp.filter(function (m) {
                    return m !== "corr" && m !== "ica";
                });
                if (cleanedPp.length !== pp.length) {
                    this.selectedPreProcess = cleanedPp;
                    this.$message({
                        type: "info",
                        message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.removed_wide_corr_revalidating"),
                    });
                    return true;
                }
            }

            if (!this.filterFeatures && Array.isArray(this.selectedFeatures) && this.selectedFeatures.length > cap) {
                this.selectedFeatures = this.selectedFeatures.slice(0, cap);
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.applied_feature_cap_revalidating", {
                        count: cap,
                    }),
                });
                return true;
            }

            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length > 0) {
                var excludedKeys = Object.create(null);
                var roleLists = [
                    this.selectedOutcome,
                    this.selectedClasses,
                    this.selectedFormula,
                    this.timeSeriesDate,
                    this.survivalTimeColumn,
                    this.groupColumn,
                    this.batchColumn,
                    this.residualizeCovariates,
                    this.excludeFeatures,
                ];
                for (var r = 0; r < roleLists.length; r++) {
                    var rl = Array.isArray(roleLists[r]) ? roleLists[r] : [];
                    for (var j = 0; j < rl.length; j++) {
                        if (rl[j] && typeof rl[j].position !== "undefined") {
                            excludedKeys[String(rl[j].position)] = true;
                        }
                    }
                }
                var capped = [];
                for (var i = 0; i < avail.length && capped.length < cap; i++) {
                    var f = avail[i];
                    if (f && typeof f.position !== "undefined" && !excludedKeys[String(f.position)]) {
                        capped.push(f);
                    }
                }
                if (capped.length > 0) {
                    this.filterFeatures = false;
                    var self = this;
                    this.$nextTick(function () {
                        self.selectedFeatures = capped;
                        self.$message({
                            type: "info",
                            message: self.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.applied_feature_cap_revalidating", {
                                count: capped.length,
                            }),
                        });
                        self.$nextTick(function () {
                            self.validateJob();
                        });
                    });
                    return false;
                }
            }
            return false;
        },
        handleRecoveryAction: function (action, fromSubmitDialog) {
            if (!action || !action.id) {
                return;
            }
            var actionId = String(action.id);
            var patch = action.fixPatch && typeof action.fixPatch === "object" ? action.fixPatch : null;
            var errCode = action.code ? String(action.code) : "";
            var self = this;

            if (actionId === "retry") {
                action.handled = true;
                if (fromSubmitDialog) {
                    this.clearSubmitRecovery();
                    this.onClickProcessTask();
                } else {
                    this.clearValidationRecovery();
                    this.validateJob();
                }
                return;
            }

            if (actionId === "open_dashboard" || actionId === "open_workspace") {
                action.handled = true;
                if (this.submissionVisible) {
                    this.submissionVisible = false;
                }
                var targetPath = actionId === "open_dashboard" ? "/dashboard" : "/workspace/index";
                if (this.$router && typeof this.$router.push === "function") {
                    var nav = this.$router.push({ path: targetPath });
                    if (nav && typeof nav.catch === "function") {
                        nav.catch(function () {});
                    }
                }
                return;
            }

            if (actionId === "focus_outcome") {
                action.handled = true;
                this.$emit("focus-outcome");
                return;
            }

            // 1. Switch to Regression
            if (actionId === "switch_to_regression" || (patch && patch.outcomeMode === "regression")) {
                action.handled = true;
                this.clearValidationRecovery();
                this.$store.dispatch("setSimonAnalysisOutcomeMode", "regression");
                this.$store.dispatch("setSimonAnalysisImbalanceSampling", "none");
                this.$store.dispatch("setSimonAnalysisPermuteLabels", false);
                this.$nextTick(function () {
                    var pkgs = self.$store.getters.pandoraSelectedPackages || [];
                    var hasAny = pkgs.length > 0;
                    var hasDisabled = pkgs.some(function (p) {
                        return p && p.disabled === true;
                    });
                    if (hasAny && !hasDisabled) {
                        self.$message({
                            type: "info",
                            message: self.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.switched_regression_revalidating"),
                        });
                        self.validateJob();
                    } else {
                        self.$message({
                            type: "info",
                            message: self.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.switched_regression_pick_models"),
                        });
                    }
                });
                return;
            }

            // 2. Reduce CV folds
            if (actionId === "reduce_cv_folds" || (patch && patch.cvConfig && typeof patch.cvConfig === "object")) {
                action.handled = true;
                this.clearValidationRecovery();
                var nextCv = patch && patch.cvConfig ? patch.cvConfig : { method: "cv", folds: 3, repeats: 1 };
                this.$store.dispatch("setSimonCvConfig", nextCv);
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.reduced_cv_folds_revalidating", {
                        folds: nextCv.folds || 3,
                    }),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 3. Clear Subject / Donor Group Column
            if (actionId === "clear_group_column" || (patch && Array.isArray(patch.groupColumn))) {
                action.handled = true;
                this.clearValidationRecovery();
                this.$store.dispatch("setSimonAnalysisGroupColumn", []);
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.cleared_group_column_revalidating"),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 4. Reset Predictor Filters (clear exclude + enable ALL)
            if (actionId === "reset_predictor_filters" || (patch && (patch.clearExcludeFeatures === true || patch.filterFeatures === true))) {
                action.handled = true;
                this.clearValidationRecovery();
                this.excludeFeatures = [];
                this.filterFeatures = true;
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.reset_predictors_revalidating"),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 5. Apply Median Impute
            if (
                actionId === "apply_median_impute" ||
                (patch && Array.isArray(patch.addPreProcess) && patch.addPreProcess.indexOf("medianImpute") !== -1)
            ) {
                action.handled = true;
                this.clearValidationRecovery();
                this.applyMedianImputePreProcess();
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.added_median_impute_revalidating"),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 6. Apply NZV filter
            if (
                actionId === "apply_nzv" ||
                (patch && Array.isArray(patch.addPreProcess) && patch.addPreProcess.indexOf("nzv") !== -1)
            ) {
                action.handled = true;
                this.clearValidationRecovery();
                this.applyNzvPreProcess();
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.added_nzv_revalidating"),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 7. Increase model processing time limit
            if (actionId === "increase_time_limit" || (patch && typeof patch.timeLimitMultiplier === "number")) {
                action.handled = true;
                this.clearValidationRecovery();
                var mult = patch && typeof patch.timeLimitMultiplier === "number" && patch.timeLimitMultiplier > 0 ? patch.timeLimitMultiplier : 2;
                var curLimit = Number(this.modelProcessingTimeLimit) || 5;
                var nextLimit = Math.max(1, Math.min(120, Math.round(curLimit * mult)));
                this.modelProcessingTimeLimit = nextLimit;
                this.$message({
                    type: "info",
                    message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.increased_time_limit_revalidating", {
                        minutes: nextLimit,
                    }),
                });
                this.$nextTick(function () {
                    self.validateJob();
                });
                return;
            }

            // 8. Cap top features / remove wide corr/ica
            if (actionId === "apply_top_variance_cap" || (patch && typeof patch.capTopFeatures === "number")) {
                action.handled = true;
                this.clearValidationRecovery();
                var shouldImmediateRevalidate = this.applyTopFeatureCapFix(patch ? patch.capTopFeatures : 200, errCode);
                if (shouldImmediateRevalidate) {
                    this.$nextTick(function () {
                        self.validateJob();
                    });
                }
                return;
            }
        },
        onClickProcessTask() {
            this.processTask().catch(() => {
                // Recovery card inside confirmation dialog displays the structured error & actions
            });
        },
        processTask() {
            var self = this;
            this.clearSubmitRecovery();
            return new Promise(function (resolve, reject) {
                self.isSubmittingTask = true;

                ApiSubmitDatasetQueueTask(
                    {
                        queueID: self.datasetQueueID,
                        resamples: self.datasetResamples,
                        filterFeatures: Boolean(self.filterFeatures),
                    },
                    { silentError: true }
                )
                    .then(function (response) {
                        self.isSubmittingTask = false;
                        if (response && response.data && response.data.success === true) {
                            var submittedQueueId = self.datasetQueueID;
                            var firstFile =
                                Array.isArray(self.selectedFiles) && self.selectedFiles.length > 0 ? self.selectedFiles[0] : null;
                            var submittedLabel = firstFile ? firstFile.basename || firstFile.filename || "" : "";
                            queueWatcherBus.notifyTaskActive(submittedQueueId, submittedLabel);
                            // Reset current JobID
                            self.$store.dispatch("setSimonAnalysisJobId", "");
                            self.submissionVisible = false;
                            self.processTaskVisible = false;
                            self.isValidateDisabled = false;
                            self.$router.push({
                                path: "/",
                            });
                            resolve(true);
                        } else {
                            var respErr = new Error(
                                self.$t("views.apps.supervised_learning.analysis.components.StartButton.other.submit_failed")
                            );
                            respErr.response = response;
                            var ctx = self.buildRecoveryContext("dataset_queue");
                            var desc = buildRecoveryDescriptor(respErr, ctx);
                            self.submitRecoveryError = respErr;
                            self.submitRecoveryContext = ctx;
                            self.submitRecoveryDescriptor = desc;
                            if (!self.submissionVisible) {
                                self.validationRecoveryError = respErr;
                                self.validationRecoveryContext = ctx;
                                self.validationRecoveryDescriptor = desc;
                            }
                            reject(respErr);
                        }
                    })
                    .catch(function (error) {
                        console.log("Cannot submit Task to the server for analysis", error);
                        self.isSubmittingTask = false;
                        var ctx = self.buildRecoveryContext("dataset_queue");
                        var desc = buildRecoveryDescriptor(error, ctx);
                        self.submitRecoveryError = error;
                        self.submitRecoveryContext = ctx;
                        self.submitRecoveryDescriptor = desc;
                        if (!self.submissionVisible) {
                            self.validationRecoveryError = error;
                            self.validationRecoveryContext = ctx;
                            self.validationRecoveryDescriptor = desc;
                        }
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
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_columns.title"),
                            description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_columns.description"),
                            type: "warning",
                        });
                    }
                } else if (code === "no_resamples") {
                    if (!seenCodes.no_resamples) {
                        seenCodes.no_resamples = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.no_resamples.title"),
                            description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.no_resamples.description"),
                            type: "warning",
                        });
                    }
                } else if (code === "queue_exists") {
                    if (!seenCodes.queue_exists) {
                        seenCodes.queue_exists = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.queue_exists.title"),
                            description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.queue_exists.description"),
                            type: "info",
                        });
                    }
                } else if (code === "source_not_found") {
                    if (!seenCodes.source_not_found) {
                        seenCodes.source_not_found = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.source_not_found.title"),
                            description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.source_not_found.description"),
                            type: "error"
                        });
                    }
                } else if (code === "conflicting_preprocess") {
                    if (!seenCodes.conflicting_preprocess) {
                        seenCodes.conflicting_preprocess = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.conflicting_preprocess.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.conflicting_preprocess.description"),
                            type: "error"
                        });
                    }
                } else if (code === "missing_survival_time") {
                    if (!seenCodes.missing_survival_time) {
                        seenCodes.missing_survival_time = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.missing_survival_time.title"),
                            description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.missing_survival_time.description"),
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_time_column") {
                    if (!seenCodes.invalid_survival_time_column) {
                        seenCodes.invalid_survival_time_column = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_time_column.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_time_column.description"),
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_time") {
                    if (!seenCodes.invalid_survival_time) {
                        seenCodes.invalid_survival_time = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_time.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_time.description"),
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_event_levels") {
                    if (!seenCodes.invalid_survival_event_levels) {
                        seenCodes.invalid_survival_event_levels = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_event_levels.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_event_levels.description"),
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_survival_events") {
                    if (!seenCodes.insufficient_survival_events) {
                        seenCodes.insufficient_survival_events = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_survival_events.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_survival_events.description"),
                            type: "warning"
                        });
                    }
                } else if (code === "invalid_group_column") {
                    if (!seenCodes.invalid_group_column) {
                        seenCodes.invalid_group_column = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_group_column.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_group_column.description"),
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_group_levels") {
                    if (!seenCodes.insufficient_group_levels) {
                        seenCodes.insufficient_group_levels = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_group_levels.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_group_levels.description"),
                            type: "error"
                        });
                    }
                } else if (code === "invalid_survival_packages") {
                    if (!seenCodes.invalid_survival_packages) {
                        seenCodes.invalid_survival_packages = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_packages.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_survival_packages.description"),
                            type: "error"
                        });
                    }
                } else if (code === "invalid_regression_packages") {
                    if (!seenCodes.invalid_regression_packages) {
                        seenCodes.invalid_regression_packages = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_regression_packages.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.invalid_regression_packages.description"),
                            type: "error"
                        });
                    }
                } else if (code === "non_numeric_regression_outcome") {
                    if (!seenCodes.non_numeric_regression_outcome) {
                        seenCodes.non_numeric_regression_outcome = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.non_numeric_regression_outcome.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.non_numeric_regression_outcome.description"),
                            type: "error"
                        });
                    }
                } else if (code === "insufficient_regression_unique_values") {
                    if (!seenCodes.insufficient_regression_unique_values) {
                        seenCodes.insufficient_regression_unique_values = true;
                        issueCards.push({
                            title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_regression_unique_values.title"),
                            description: msg.data ? String(msg.data) : this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.codes.insufficient_regression_unique_values.description"),
                            type: "warning"
                        });
                    }
                } else if (code) {
                    var fallbackDesc = msg.data ? String(msg.data) : "";
                    issueCards.push({
                        title: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.unknown_title", { code: String(code) }),
                        description: fallbackDesc,
                        type: "error",
                    });
                }
            }

            if (issueCards.length === 0) {
                issueCards.push({
                    title: this.$t("globals.errors.request_general"),
                    description: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.validation_issues.no_details"),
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
                message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.added_median_impute_revalidating"),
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
                            message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.exclude_resolve_manual"),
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
                                message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.all_predictors_excluded"),
                            });
                            return;
                        }
                    }

                    this.validationIssueDialogVisible = false;
                    this.$message({
                        type: "info",
                        message: this.$tc("views.apps.supervised_learning.analysis.components.StartButton.messages.excluded_columns_revalidating", cols.length, { count: cols.length }),
                    });
                    this.$nextTick(() => {
                        this.validateJob();
                    });
                })
                .catch(() => {
                    this.isApplyingRecovery = false;
                    this.$message({
                        type: "error",
                        message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.messages.exclude_resolve_failed"),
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
                        this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.incompatible_models", {
                            mode: this.getOutcomeModeLabel(this.outcomeMode || "classification"),
                            models: badNames
                        })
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
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.survival_time_required"));
                } else if (
                    survRemapped === outcomeRemapped ||
                    (outcomeOriginal && survOriginal && survOriginal === outcomeOriginal)
                ) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.survival_time_same_as_outcome"));
                }
            }

            if (grpCol && grpRemapped) {
                if (
                    grpRemapped === outcomeRemapped ||
                    (outcomeOriginal && grpOriginal && grpOriginal === outcomeOriginal)
                ) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.group_same_as_outcome"));
                }
                if (
                    currentOutcomeMode === "survival" &&
                    survRemapped &&
                    (grpRemapped === survRemapped || (grpOriginal && survOriginal && grpOriginal === survOriginal))
                ) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.group_same_as_survival_time"));
                }
            }

            var batchCol = normalizeSubmitColumn(this.batchColumn.length > 0 ? this.batchColumn[0] : null);
            var residCovCols = normalizeSubmitColumnList(this.residualizeCovariates, 8);
            var timeCols = normalizeSubmitColumnList(Array.isArray(this.timeSeriesDate) ? this.timeSeriesDate : [], 1);
            var timeCol = timeCols.length > 0 ? timeCols[0] : null;

            if (batchCol) {
                if (firstOutcome && isSameColumnRef(batchCol, firstOutcome)) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.batch_same_as_outcome"));
                }
                if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(batchCol, survCol)) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.batch_same_as_survival_time"));
                }
            }

            if (residCovCols.length > 0) {
                for (var rc = 0; rc < residCovCols.length; rc++) {
                    var covItem = residCovCols[rc];
                    if (firstOutcome && isSameColumnRef(covItem, firstOutcome)) {
                        message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.covariate_same_as_outcome", { column: covItem.original }));
                    }
                    if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(covItem, survCol)) {
                        message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.covariate_same_as_survival_time", { column: covItem.original }));
                    }
                }
            }

            if (timeCol) {
                if (firstOutcome && isSameColumnRef(timeCol, firstOutcome)) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.timepoint_same_as_outcome"));
                }
                if (currentOutcomeMode === "survival" && survCol && isSameColumnRef(timeCol, survCol)) {
                    message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.timepoint_same_as_survival_time"));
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
                        message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.regression_min_unique"));
                    }
                    if (outcomeMeta.data_type === "character" || outcomeMeta.data_type === "factor" || outcomeMeta.numeric === false) {
                        message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.regression_numeric_required"));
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
                        message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.warnings.regression_small_holdout")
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
            this.clearValidationRecovery();
            this.clearSubmitRecovery();
            this.submitJobForm = {
                selectedFiles: this.selectedFiles
                    .map(function(item) {
                        return item.id;
                    })
                    .sort(sortAlphaNum),
                selectedFilesHash: this.selectedFilesHash,
                filterFeatures: Boolean(this.filterFeatures),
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

            ApiGetSimonPreAnalysisDetails(this.submitJobForm, { cancelToken: source.token, silentError: true })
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
                    } else if (respData && (respData.errorCode || respData.error_code)) {
                        this.isValidateDisabled = false;
                        var ctxResp = this.buildRecoveryContext("pre_analysis");
                        this.validationRecoveryError = { response: response };
                        this.validationRecoveryContext = ctxResp;
                        this.validationRecoveryDescriptor = buildRecoveryDescriptor({ response: response }, ctxResp);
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
                    var ctxErr = this.buildRecoveryContext("pre_analysis");
                    this.validationRecoveryError = error;
                    this.validationRecoveryContext = ctxErr;
                    this.validationRecoveryDescriptor = buildRecoveryDescriptor(error, ctxErr);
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

    .start-recovery-card {
        margin-bottom: 12px;
    }

    .submit-recovery-card {
        margin-top: 12px;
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
