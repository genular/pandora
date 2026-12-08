<template>
    <div class="pandora-start-button">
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
                                            {{ $t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors_resample.messages." + message.msg_info) }} {{ message.data }}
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
                selectedPreProcess: [],
                selectedPartitionSplit: 75,
                modelProcessingTimeLimit: 5,
                selectedFormula: [],
                timeSeriesDate: [],
                selectedClasses: [],
                selectedPackages: [],
                extraction: false,
                backwardSelection: false,
            },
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
            },
        },
    },
    methods: {
        isResampleRowSelectable(row) {
            return Boolean(row && row.isValid);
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
                            type: "error",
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
            if (this.$store.getters.pandoraSelectedPackages.length === 0) {
                message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.misssing_packages"));
            }

            if (this.selectedOutcome.length === 0) {
                message_warnings.push(this.$t("views.apps.supervised_learning.analysis.components.StartButton.other.misssing_outcome"));
            }

            if (message_warnings.length > 0) {
                this.messageWarnings = message_warnings;
                return;
            }

            if (this._validateCancelSource) {
                this._validateCancelSource.cancel("Superseded by new validation request");
            }
            var source = axios.CancelToken.source();
            this._validateCancelSource = source;
            var reqId = this._validateSeq + 1;
            this._validateSeq = reqId;

            // Try to get number of usable samples from server
            this.submitJobForm = {
                selectedFiles: this.selectedFiles
                    .map(function (item) {
                        return item.id;
                    })
                    .sort(sortAlphaNum),
                selectedFilesHash: this.selectedFilesHash,
                selectedFeatures: this.selectedFeatures.slice().sort(sortFeatureObjects),
                excludeFeatures: this.excludeFeatures.slice().sort(sortFeatureObjects),
                selectedOutcome: this.selectedOutcome.slice().sort(sortFeatureObjects),

                selectedPreProcess: this.selectedPreProcess.slice().sort(function (a, b) {
                    const sortingArr = [
                        "medianImpute",
                        "bagImpute",
                        "knnImpute",
                        "expoTrans",
                        "YeoJohnson",
                        "BoxCox",
                        "center",
                        "scale",
                        "range",
                        "ica",
                        "spatialSign",
                        "corr",
                        "zv",
                        "nzv",
                        "conditionalX",
                        "pca",
                    ];
                    return sortingArr.indexOf(a) - sortingArr.indexOf(b);
                }),

                selectedPartitionSplit: this.selectedPartitionSplit,
                modelProcessingTimeLimit: this.modelProcessingTimeLimit,
                selectedFormula: this.selectedFormula.slice().sort(sortFeatureObjects),
                timeSeriesDate: this.timeSeriesDate.slice().sort(sortFeatureObjects),
                selectedClasses: this.selectedClasses.slice().sort(sortFeatureObjects),
                selectedPackages: this.$store.getters.pandoraSelectedPackages
                    .map(function (item) {
                        return item.id;
                    })
                    .sort(sortAlphaNum),
                extraction: this.$store.getters.pandoraAnalysisFilterExtraction,
                backwardSelection: this.$store.getters.pandoraAnalysisBackwardSelection,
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
                            message: this.$t("views.apps.supervised_learning.analysis.components.StartButton.dialogs.errors_resample.messages." + message.msg_info),
                            type: "warning",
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
