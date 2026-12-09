<template>
    <el-dialog
        :visible.sync="dialogVisible"
        :width="isCompact ? '95%' : '660px'"
        append-to-body
        custom-class="pandora-express-automl-dialog"
        :close-on-click-modal="!isRunning"
        :close-on-press-escape="!isRunning"
        :show-close="!isRunning"
        top="6vh"
    >
        <div slot="title" class="express-dialog-header">
            <div class="express-header-main">
                <span class="express-header-icon" aria-hidden="true">
                    <i class="el-icon-cpu"></i>
                </span>
                <div class="express-header-copy">
                    <div class="express-header-title">Express AutoML Screening</div>
                    <div class="express-header-sub">
                        {{ methodLabel || "Embedding" }} &middot; {{ fileName || "dataset" }}
                    </div>
                </div>
            </div>
            <span class="express-mode-badge" :class="isDualMode ? 'is-dual' : 'is-rest'">
                {{ isDualMode ? "Cohort A vs. Cohort B \u2014 Dual Lasso" : "Cohort A vs. Rest" }}
            </span>
        </div>

        <!-- Success State -->
        <div v-if="launchResult" class="express-success-panel" role="status" aria-live="polite">
            <div class="success-icon-ring" aria-hidden="true">
                <i class="el-icon-check"></i>
            </div>
            <h3 class="success-title">Analysis Queued Successfully</h3>
            <p class="success-subtitle">
                Training runs asynchronously in the background. You can track live progress from the top workflow bar without leaving Discovery.
            </p>
            <div class="success-meta-grid">
                <div class="success-meta-item">
                    <span class="meta-k">Queue ID</span>
                    <strong class="meta-v tabular-num">#{{ launchResult.queueId }}</strong>
                </div>
                <div class="success-meta-item">
                    <span class="meta-k">Ensemble</span>
                    <strong class="meta-v">{{ launchResult.modelIds.length }} models ({{ launchResult.presetLabel }})</strong>
                </div>
                <div class="success-meta-item is-wide">
                    <span class="meta-k">Derived Workspace CSV</span>
                    <strong class="meta-v is-mono">{{ launchResult.fileRecord.basename }}</strong>
                </div>
                <div class="success-meta-item">
                    <span class="meta-k">Target Column</span>
                    <strong class="meta-v is-mono">{{ launchResult.outcomeColumn }}</strong>
                </div>
                <div class="success-meta-item">
                    <span class="meta-k">Classes</span>
                    <strong class="meta-v">{{ launchResult.labelA }} vs. {{ launchResult.labelB }}</strong>
                </div>
                <div class="success-meta-item is-wide">
                    <span class="meta-k">Models</span>
                    <span class="meta-v is-tags">
                        <span v-for="mid in launchResult.modelIds" :key="'sm_' + mid" class="mini-code-pill">{{ mid }}</span>
                    </span>
                </div>
                <div v-if="launchResult.excludedColumns.length > 0" class="success-meta-item is-wide">
                    <span class="meta-k">Leakage Shield Excluded ({{ launchResult.excludedColumns.length }})</span>
                    <span class="meta-v is-muted">{{ launchResult.excludedColumns.join(", ") }}</span>
                </div>
            </div>
        </div>

        <!-- Configuration / Launch Body -->
        <div v-else class="express-dialog-body">
            <!-- Live Progress Stepper -->
            <div v-if="isRunning" class="express-stepper-card" role="status" aria-live="polite">
                <div class="stepper-card-head">
                    <span class="stepper-active-label">
                        <i class="el-icon-loading" aria-hidden="true"></i>
                        {{ currentStepLabel }}
                    </span>
                    <span class="stepper-elapsed tabular-num">{{ elapsedSeconds }}s</span>
                </div>
                <div class="stepper-track">
                    <div
                        v-for="step in launchSteps"
                        :key="'step_' + step.num"
                        class="stepper-node"
                        :class="{
                            'is-done': activeStep > step.num,
                            'is-active': activeStep === step.num,
                        }"
                    >
                        <span class="node-dot" aria-hidden="true">
                            <i v-if="activeStep > step.num" class="el-icon-check"></i>
                            <i v-else-if="activeStep === step.num" class="el-icon-loading"></i>
                            <span v-else>{{ step.num }}</span>
                        </span>
                        <span class="node-text">{{ step.shortLabel }}</span>
                    </div>
                </div>
            </div>

            <!-- Inline Error / Validation Recovery -->
            <div v-if="errorMessage" class="express-error-box" role="alert">
                <div class="error-box-head">
                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                    <span>{{ errorMessage }}</span>
                </div>
                <ul v-if="errorDetails.length > 0" class="error-detail-list">
                    <li v-for="(detail, dIdx) in errorDetails" :key="'err_' + dIdx">{{ detail }}</li>
                </ul>
                <div class="error-box-actions">
                    <el-button
                        v-if="errorInvalidCols.length > 0 && !isRunning"
                        size="mini"
                        type="warning"
                        plain
                        @click="handleExcludeInvalidAndRetry"
                    >
                        Exclude {{ errorInvalidCols.length }} flagged col{{ errorInvalidCols.length === 1 ? "" : "s" }} &amp; retry
                    </el-button>
                    <el-button
                        v-if="!isRunning"
                        size="mini"
                        type="primary"
                        plain
                        @click="handleAdvancedSetup"
                    >
                        Open in Full Setup &rarr;
                    </el-button>
                </div>
            </div>

            <!-- Section 1: Target Subgroup Definition -->
            <section class="express-section">
                <div class="section-heading">
                    <span class="section-num">1</span>
                    <span class="section-title">Target Subgroup Definition</span>
                </div>

                <div class="target-inputs-grid">
                    <div class="field-group">
                        <label class="field-label" :for="uid + '_label_a'">
                            <span class="dot is-indigo" aria-hidden="true"></span>
                            Cohort A Label
                        </label>
                        <el-input
                            :id="uid + '_label_a'"
                            v-model="labelA"
                            size="small"
                            maxlength="48"
                            :disabled="isRunning"
                            placeholder="Selected"
                        ></el-input>
                    </div>

                    <div class="field-group">
                        <label class="field-label" :for="uid + '_label_b'">
                            <span class="dot" :class="isDualMode ? 'is-emerald' : 'is-slate'" aria-hidden="true"></span>
                            {{ isDualMode ? "Cohort B Label" : "Rest Label" }}
                        </label>
                        <el-input
                            :id="uid + '_label_b'"
                            v-model="labelB"
                            size="small"
                            maxlength="48"
                            :disabled="isRunning"
                            :placeholder="isDualMode ? 'Cohort_B' : 'Other'"
                        ></el-input>
                    </div>

                    <div class="field-group">
                        <label class="field-label" :for="uid + '_target_col'">Target Column Name</label>
                        <el-input
                            :id="uid + '_target_col'"
                            v-model="targetColumn"
                            size="small"
                            maxlength="48"
                            :disabled="isRunning"
                            placeholder="lasso_cohort"
                        ></el-input>
                    </div>
                </div>

                <div v-if="sanitizedPreviewNote" class="field-hint-note">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    <span>{{ sanitizedPreviewNote }}</span>
                </div>

                <div v-if="labelValidationError" class="field-error-note">
                    <i class="el-icon-warning" aria-hidden="true"></i>
                    <span>{{ labelValidationError }}</span>
                </div>

                <!-- Live Class-Balance Bar -->
                <div class="balance-card">
                    <div class="balance-counts-row">
                        <span class="bal-side is-a">
                            <span class="dot is-indigo" aria-hidden="true"></span>
                            <strong>{{ cleanLabelA }}</strong>
                            <span class="tabular-num">{{ countA }} ({{ pctA }}%)</span>
                        </span>
                        <span class="bal-total tabular-num">
                            {{ totalModelingCount }} samples<template v-if="isDualMode && excludedRowCount > 0"> &middot; {{ excludedRowCount }} excluded</template>
                        </span>
                        <span class="bal-side is-b">
                            <span class="tabular-num">{{ countB }} ({{ pctB }}%)</span>
                            <strong>{{ cleanLabelB }}</strong>
                            <span class="dot" :class="isDualMode ? 'is-emerald' : 'is-slate'" aria-hidden="true"></span>
                        </span>
                    </div>
                    <div class="balance-bar-track" role="img" :aria-label="cleanLabelA + ' ' + pctA + '% vs ' + cleanLabelB + ' ' + pctB + '%'">
                        <div class="balance-bar-a" :style="{ width: pctA + '%' }"></div>
                        <div class="balance-bar-b" :class="{ 'is-dual': isDualMode }" :style="{ width: pctB + '%' }"></div>
                    </div>

                    <div v-if="isImbalanced" class="imbalance-row">
                        <span class="imbalance-pill">
                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                            Class imbalance ({{ minorityPctText }} minority)
                        </span>
                        <label class="upsample-toggle">
                            <el-switch
                                v-model="upsampleMinority"
                                :disabled="isRunning"
                                active-color="#4f46e5"
                                inactive-color="#cbd5e1"
                            ></el-switch>
                            <span>Up-sample minority class (in-fold)</span>
                        </label>
                    </div>
                </div>
            </section>

            <!-- Section 2: Automatic Leakage Shield -->
            <section class="express-section">
                <div class="section-heading">
                    <span class="section-num">2</span>
                    <span class="section-title">Automatic Leakage Shield</span>
                    <span v-if="effectiveInspectLoading" class="section-status-pill">
                        <i class="el-icon-loading" aria-hidden="true"></i> Scanning columns&hellip;
                    </span>
                    <span v-else-if="excludedCount > 0" class="section-status-pill is-shielded tabular-num">
                        {{ excludedCount }} / {{ leakageItems.length }} excluded
                    </span>
                    <div v-if="leakageItems.length > 1 && !isRunning" class="shield-bulk-links">
                        <button type="button" class="text-link-btn" @click="setAllShieldExcluded(true)">Exclude all</button>
                        <span class="sep">&middot;</span>
                        <button type="button" class="text-link-btn" @click="setAllShieldExcluded(false)">Keep all</button>
                    </div>
                </div>

                <div class="shield-banner">
                    <i class="el-icon-lock shield-icon" aria-hidden="true"></i>
                    <span>
                        Excluded automatically so models learn from real numeric features instead of cheating on sample IDs or known metadata/outcomes. Click any chip to toggle.
                    </span>
                </div>

                <div v-if="leakageItems.length > 0" class="shield-chips-wrap">
                    <button
                        v-for="item in leakageItems"
                        :key="'shield_' + item.key"
                        type="button"
                        class="shield-chip"
                        :class="{ 'is-excluded': isCandidateExcluded(item.key) }"
                        :disabled="isRunning"
                        :aria-pressed="isCandidateExcluded(item.key) ? 'true' : 'false'"
                        :title="(isCandidateExcluded(item.key) ? 'Excluded from predictors: ' : 'Included in predictors: ') + item.original + ' (' + formatReasonLabel(item.reason) + ')'"
                        @click="toggleShieldCandidate(item.key)"
                    >
                        <i :class="isCandidateExcluded(item.key) ? 'el-icon-circle-close' : 'el-icon-circle-check'" aria-hidden="true"></i>
                        <span class="chip-col-name">{{ item.original }}</span>
                        <span class="chip-reason">{{ formatReasonLabel(item.reason) }}</span>
                    </button>
                </div>
                <div v-else-if="!effectiveInspectLoading" class="shield-empty-note">
                    <i class="el-icon-circle-check" aria-hidden="true"></i>
                    <span>No obvious sample-ID, constant, or categorical metadata columns detected.</span>
                </div>
            </section>

            <!-- Section 3: Model Ensemble Preset -->
            <section class="express-section">
                <div class="section-heading">
                    <span class="section-num">3</span>
                    <span class="section-title">Model Ensemble Preset</span>
                </div>

                <div class="preset-cards-grid" role="radiogroup" aria-label="Model ensemble preset">
                    <button
                        v-for="preset in presets"
                        :key="preset.key"
                        type="button"
                        role="radio"
                        class="preset-card"
                        :class="{ 'is-selected': selectedPresetKey === preset.key }"
                        :aria-checked="selectedPresetKey === preset.key ? 'true' : 'false'"
                        :disabled="isRunning"
                        @click="selectedPresetKey = preset.key"
                    >
                        <div class="preset-card-top">
                            <span class="preset-radio-dot" aria-hidden="true"></span>
                            <strong class="preset-card-title">{{ preset.label }}</strong>
                        </div>
                        <p class="preset-card-desc">{{ preset.description }}</p>
                        <div class="preset-model-list">
                            <span v-for="mId in preset.ids" :key="preset.key + '_' + mId" class="mini-code-pill">{{ mId }}</span>
                        </div>
                    </button>
                </div>

                <div class="preprocess-summary-line">
                    <i class="el-icon-s-operation" aria-hidden="true"></i>
                    <span>
                        In-fold leak-free: <code>zv, nzv, medianImpute, center, scale</code> &middot; 75/25 stratified split<template v-if="effectiveImbalanceSampling === 'up'"> &middot; <code>up</code>-sampled minority</template>
                    </span>
                </div>
            </section>
        </div>

        <!-- Footer Actions -->
        <div slot="footer" class="express-dialog-footer">
            <template v-if="launchResult">
                <el-button size="small" @click="dialogVisible = false">
                    Stay in Discovery (track in top bar)
                </el-button>
                <el-button size="small" type="primary" icon="el-icon-s-data" class="btn-express-primary" @click="openQueueDashboard">
                    Open Queue Dashboard
                </el-button>
            </template>
            <template v-else>
                <el-button
                    size="small"
                    type="text"
                    class="btn-advanced-setup"
                    :loading="advancedLoading"
                    :disabled="isRunning || Boolean(labelValidationError) || !hasEnoughSamples"
                    @click="handleAdvancedSetup"
                >
                    Customize in Full Setup &rarr;
                </el-button>
                <div class="footer-right-actions">
                    <el-button size="small" :disabled="isRunning || advancedLoading" @click="dialogVisible = false">
                        Cancel
                    </el-button>
                    <el-button
                        size="small"
                        type="primary"
                        icon="el-icon-cpu"
                        class="btn-express-primary"
                        :loading="expressLoading"
                        :disabled="isRunning || advancedLoading || Boolean(labelValidationError) || !hasEnoughSamples"
                        @click="handleLaunchExpress"
                    >
                        Launch Express AutoML
                    </el-button>
                </div>
            </template>
        </div>
    </el-dialog>
</template>

<script>
import axios from "axios";
import responsiveMixin from "@/utils/responsiveMixin";
import { createHashFromArrayID, sortAlphaNum, removeDuplicateObjectsByKey } from "@/utils/helpers";
import { exportCohortCsv, getDatasetTempPath, inspectCohortSelection } from "@/api/plots";
import {
    uploadTempToWorkspace,
    fetchSimonAvailablePackages,
    pandoraHeaderVerify,
    getSimonPreAnalysisDetails,
    cancelDatasetQueueTask,
} from "@/api/backend";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { updateTrainingStage } from "@/utils/closedLoopSession";

var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";
var EXPRESS_PREPROCESS = ["zv", "nzv", "medianImpute", "center", "scale"];

var EXPRESS_PRESETS = [
    {
        key: "fast_baseline",
        label: "Fast 5-Model Screening",
        description: "Fastest closed-loop screening across linear, Bayesian, and tree baselines.",
        ids: ["rpart", "lda", "glmnet", "nb", "rf"],
    },
    {
        key: "interpretable",
        label: "Interpretable Clinical",
        description: "Transparent coefficients, regularized linear weights, and readable rules.",
        ids: ["glm", "glmnet", "bayesglm", "lda", "rpart", "C5.0"],
    },
    {
        key: "tree_boosting",
        label: "Tree & Boosting Power",
        description: "High-capacity non-linear ensembles for complex omics interactions.",
        ids: ["rf", "ranger", "xgbTree", "gbm", "C5.0", "rpart"],
    },
];

var LAUNCH_STEPS = [
    { num: 1, label: "1/4 Exporting cohort CSV", shortLabel: "1/4 Export CSV" },
    { num: 2, label: "2/4 Uploading to Workspace", shortLabel: "2/4 Upload" },
    { num: 3, label: "3/4 Validating split & packages", shortLabel: "3/4 Validate" },
    { num: 4, label: "4/4 Queueing models", shortLabel: "4/4 Queue" },
];

var uidCounter = 0;

function sanitizeToken(raw, fallback) {
    var text = String(raw === null || typeof raw === "undefined" ? "" : raw).trim();
    text = text.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
    if (!text) {
        return fallback;
    }
    return text.slice(0, 48);
}

function sanitizeFilenameBase(name, fallback) {
    var raw = String(name || fallback || "dataset").replace(/\.csv$/i, "");
    var cleaned = raw.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^_+|_+$/g, "");
    return cleaned || fallback || "dataset";
}

function formatTimestampTag() {
    var d = new Date();
    var pad = function (n) {
        return n < 10 ? "0" + n : String(n);
    };
    return (
        d.getFullYear() +
        pad(d.getMonth() + 1) +
        pad(d.getDate()) +
        "_" +
        pad(d.getHours()) +
        pad(d.getMinutes()) +
        pad(d.getSeconds())
    );
}

function checkBoolFlag(val) {
    return val === true || val === 1 || val === "1";
}

function sortFeatureObjects(a, b) {
    var nameA = a && typeof a === "object" ? String(a.original || a.remapped || "") : String(a || "");
    var nameB = b && typeof b === "object" ? String(b.original || b.remapped || "") : String(b || "");
    return sortAlphaNum(nameA, nameB);
}

function buildWorkspaceFileRecord(raw) {
    if (!raw || typeof raw !== "object") {
        return null;
    }
    var id = parseInt(raw.id, 10);
    if (!isFinite(id) || id <= 0) {
        return null;
    }
    var rawExt = String(raw.extension || "csv").replace(/^\./, "");
    var disp = String(raw.display_filename || ("cohort_" + id));
    var fullName = /\.csv$/i.test(disp) ? disp : disp + (rawExt ? "." + rawExt : ".csv");
    return {
        id: id,
        basename: fullName,
        extension: rawExt || "csv",
        item_type: parseInt(raw.item_type, 10) || 1,
    };
}

function extractHeaderEntries(newFile) {
    if (!newFile || !newFile.details || !newFile.details.header || !newFile.details.header.formatted) {
        return [];
    }
    var formatted = newFile.details.header.formatted;
    var rawList = Array.isArray(formatted)
        ? formatted
        : Object.keys(formatted).map(function (k) {
              return formatted[k];
          });
    var out = [];
    for (var i = 0; i < rawList.length; i++) {
        var entry = rawList[i];
        if (!entry || typeof entry !== "object") {
            continue;
        }
        out.push(entry);
    }
    return out;
}

function toFeatureObject(entry, fallbackName, fallbackPos, forcedUniqueCount) {
    var obj = {
        original: String(entry.original || entry.remapped || fallbackName || ""),
        remapped: String(entry.remapped || entry.original || fallbackName || ""),
        position: typeof entry.position !== "undefined" ? entry.position : fallbackPos,
    };
    if (typeof forcedUniqueCount === "number" && isFinite(forcedUniqueCount)) {
        obj.unique_count = forcedUniqueCount;
    } else if (typeof entry.unique_count !== "undefined" && entry.unique_count !== null && entry.unique_count !== false) {
        var uc = Number(entry.unique_count);
        if (isFinite(uc)) {
            obj.unique_count = uc;
        }
    }
    return obj;
}

function findHeaderEntry(entries, targetName) {
    if (!targetName || !Array.isArray(entries)) {
        return null;
    }
    var targetStr = String(targetName);
    var targetLower = targetStr.toLowerCase();
    var fuzzy = null;
    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (!entry || typeof entry !== "object") {
            continue;
        }
        if (entry.original === targetStr || entry.remapped === targetStr) {
            return { entry: entry, index: i };
        }
        if (
            !fuzzy &&
            ((entry.original && String(entry.original).toLowerCase() === targetLower) ||
                (entry.remapped && String(entry.remapped).toLowerCase() === targetLower))
        ) {
            fuzzy = { entry: entry, index: i };
        }
    }
    return fuzzy;
}

function extractMessageColumnNames(rawData) {
    var out = [];
    if (rawData === null || typeof rawData === "undefined" || rawData === "") {
        return out;
    }
    if (Array.isArray(rawData)) {
        for (var i = 0; i < rawData.length; i++) {
            var item = rawData[i];
            if (typeof item === "string" && item.trim()) {
                out.push(item.trim());
            } else if (item && typeof item === "object") {
                var lbl = item.original || item.remapped || item.name || item.column || "";
                if (String(lbl).trim()) {
                    out.push(String(lbl).trim());
                }
            }
        }
        return out;
    }
    if (typeof rawData === "object") {
        var one = rawData.original || rawData.remapped || rawData.name || rawData.column || "";
        if (String(one).trim()) {
            out.push(String(one).trim());
        }
        return out;
    }
    var parts = String(rawData).split(",");
    for (var p = 0; p < parts.length; p++) {
        if (parts[p].trim()) {
            out.push(parts[p].trim());
        }
    }
    return out;
}

function parsePreAnalysisFailure(respData) {
    var details = [];
    var invalidCols = [];
    var seenInvalid = Object.create(null);
    var detailMessages = respData && respData.details && Array.isArray(respData.details.message) ? respData.details.message : [];
    var topMessages = respData && Array.isArray(respData.message) ? respData.message : [];
    var combined = detailMessages.concat(topMessages);

    if (respData && typeof respData.message === "string" && respData.message.trim()) {
        details.push(respData.message.trim());
    }

    for (var i = 0; i < combined.length; i++) {
        var msg = combined[i];
        if (!msg) {
            continue;
        }
        if (typeof msg === "string" && msg.trim()) {
            details.push(msg.trim());
            continue;
        }
        if (typeof msg !== "object") {
            continue;
        }
        var code = msg.msg_info ? String(msg.msg_info) : "";
        if (code === "invalid_columns" || code === "missing_values" || code === "na_columns") {
            var cols = extractMessageColumnNames(msg.data);
            for (var c = 0; c < cols.length; c++) {
                if (!seenInvalid[cols[c]]) {
                    seenInvalid[cols[c]] = true;
                    invalidCols.push(cols[c]);
                }
            }
            if (cols.length > 0) {
                var preview = cols.slice(0, 6).join(", ") + (cols.length > 6 ? " (+" + (cols.length - 6) + " more)" : "");
                details.push("Non-numeric or invalid columns detected: " + preview + ".");
            } else {
                details.push("One or more predictor columns contain non-numeric or invalid values.");
            }
        } else if (code === "no_resamples") {
            details.push("No valid train/test resamples could be generated for this cohort size (try selecting slightly larger cohorts or adjusting settings in Full Setup).");
        } else if (code === "queue_exists") {
            details.push("An identical analysis queue already exists on your Dashboard.");
        } else if (code) {
            details.push(code.replace(/_/g, " ") + (msg.data ? ": " + String(msg.data) : ""));
        }
    }

    // Also inspect invalid resample row messages if any
    var queues = respData && respData.details && Array.isArray(respData.details.dataset_queues) ? respData.details.dataset_queues : [];
    for (var q = 0; q < queues.length; q++) {
        var rows = queues[q] && Array.isArray(queues[q].data) ? queues[q].data : [];
        for (var r = 0; r < rows.length; r++) {
            var row = rows[r];
            if (row && row.isValid === false && Array.isArray(row.message)) {
                for (var rm = 0; rm < row.message.length; rm++) {
                    var rMsg = row.message[rm];
                    if (typeof rMsg === "string" && rMsg.trim() && details.indexOf(rMsg.trim()) === -1) {
                        details.push(rMsg.trim());
                    } else if (rMsg && typeof rMsg === "object" && rMsg.msg_info) {
                        var formatted = String(rMsg.msg_info).replace(/_/g, " ") + (rMsg.data ? ": " + String(rMsg.data) : "");
                        if (details.indexOf(formatted) === -1) {
                            details.push(formatted);
                        }
                    }
                }
            }
        }
    }

    return {
        details: details,
        invalidCols: invalidCols,
    };
}

function matchPresetPackages(allPackages, presetIds) {
    var unique = removeDuplicateObjectsByKey(allPackages || [], "id");
    var clfPkgs = unique.filter(function (pkg) {
        return pkg && typeof pkg.id !== "undefined" && checkBoolFlag(pkg.classification);
    });
    if (clfPkgs.length === 0) {
        return [];
    }

    var matched = [];
    var usedIds = Object.create(null);
    for (var i = 0; i < presetIds.length; i++) {
        var target = String(presetIds[i]).toLowerCase();
        var found = null;
        for (var j = 0; j < clfPkgs.length; j++) {
            var pkg = clfPkgs[j];
            if (usedIds[String(pkg.id)]) {
                continue;
            }
            var iid = pkg.internal_id ? String(pkg.internal_id).toLowerCase() : "";
            var method = pkg.method ? String(pkg.method).toLowerCase() : "";
            if (iid === target || method === target) {
                found = pkg;
                break;
            }
        }
        if (!found) {
            for (var k = 0; k < clfPkgs.length; k++) {
                var pkg2 = clfPkgs[k];
                if (usedIds[String(pkg2.id)]) {
                    continue;
                }
                var lbl = pkg2.label ? String(pkg2.label).toLowerCase() : "";
                if (lbl === target) {
                    found = pkg2;
                    break;
                }
            }
        }
        if (found) {
            usedIds[String(found.id)] = true;
            matched.push(found);
        }
    }

    if (matched.length > 0) {
        return matched;
    }

    var preselected = clfPkgs.filter(function (p) {
        return checkBoolFlag(p.preselected);
    });
    var fallbackPool = preselected.length >= 2 ? preselected : clfPkgs;
    return fallbackPool.slice(0, 5);
}

export default {
    name: "ExpressAutoMLDialog",
    mixins: [responsiveMixin],
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
        fileId: {
            type: [Number, String],
            default: null,
        },
        fileName: {
            type: String,
            default: "dataset",
        },
        methodLabel: {
            type: String,
            default: "Embedding",
        },
        mode: {
            type: String,
            default: "vs_rest",
        },
        cohortARowIndices: {
            type: Array,
            default: function () {
                return [];
            },
        },
        cohortBRowIndices: {
            type: Array,
            default: function () {
                return [];
            },
        },
        allRowIndices: {
            type: Array,
            default: function () {
                return [];
            },
        },
        initialLabelA: {
            type: String,
            default: "Selected",
        },
        initialLabelB: {
            type: String,
            default: "Other",
        },
        inspectData: {
            type: Object,
            default: null,
        },
        inspectLoading: {
            type: Boolean,
            default: false,
        },
        activeGroupColumns: {
            type: Array,
            default: function () {
                return [];
            },
        },
    },
    data() {
        uidCounter += 1;
        return {
            uid: "pandora_express_" + uidCounter,
            labelA: "Selected",
            labelB: "Other",
            targetColumn: "lasso_cohort",
            selectedPresetKey: "fast_baseline",
            upsampleMinority: false,
            excludedMap: {},
            userToggledKeys: {},
            extraShieldItems: [],
            localInspectData: null,
            localInspectLoading: false,
            expressLoading: false,
            advancedLoading: false,
            activeStep: 0,
            elapsedSeconds: 0,
            errorMessage: "",
            errorDetails: [],
            errorInvalidCols: [],
            launchResult: null,
            uploadedCache: null,
        };
    },
    created() {
        this._cancelSource = null;
        this._inspectCancelSource = null;
        this._elapsedTimer = null;
    },
    beforeDestroy() {
        this.cancelInFlight();
        this.stopElapsedTimer();
    },
    computed: {
        dialogVisible: {
            get() {
                return this.visible;
            },
            set(val) {
                if (!val && (this.isRunning || this.advancedLoading)) {
                    return;
                }
                this.$emit("update:visible", Boolean(val));
            },
        },
        presets() {
            return EXPRESS_PRESETS;
        },
        launchSteps() {
            return LAUNCH_STEPS;
        },
        selectedPreset() {
            for (var i = 0; i < EXPRESS_PRESETS.length; i++) {
                if (EXPRESS_PRESETS[i].key === this.selectedPresetKey) {
                    return EXPRESS_PRESETS[i];
                }
            }
            return EXPRESS_PRESETS[0];
        },
        isDualMode() {
            return this.mode === "dual" && Array.isArray(this.cohortBRowIndices) && this.cohortBRowIndices.length > 0;
        },
        countA() {
            return Array.isArray(this.cohortARowIndices) ? this.cohortARowIndices.length : 0;
        },
        countB() {
            if (this.isDualMode) {
                return Array.isArray(this.cohortBRowIndices) ? this.cohortBRowIndices.length : 0;
            }
            var total = Array.isArray(this.allRowIndices) ? this.allRowIndices.length : 0;
            if (this.resolvedInspectData && this.resolvedInspectData.counts && isFinite(this.resolvedInspectData.counts.cohortB)) {
                return Math.max(0, Number(this.resolvedInspectData.counts.cohortB));
            }
            return Math.max(0, total - this.countA);
        },
        totalModelingCount() {
            return this.countA + this.countB;
        },
        excludedRowCount() {
            var total = Array.isArray(this.allRowIndices) ? this.allRowIndices.length : 0;
            return Math.max(0, total - this.totalModelingCount);
        },
        pctA() {
            if (this.totalModelingCount <= 0) {
                return 50;
            }
            return Math.round((this.countA / this.totalModelingCount) * 1000) / 10;
        },
        pctB() {
            if (this.totalModelingCount <= 0) {
                return 50;
            }
            return Math.max(0, Math.round((100 - this.pctA) * 10) / 10);
        },
        minorityRatio() {
            if (this.totalModelingCount <= 0) {
                return 0.5;
            }
            return Math.min(this.countA, this.countB) / this.totalModelingCount;
        },
        isImbalanced() {
            return this.totalModelingCount > 0 && this.minorityRatio < 0.25;
        },
        minorityPctText() {
            return (this.minorityRatio * 100).toFixed(1) + "%";
        },
        effectiveImbalanceSampling() {
            return this.isImbalanced && this.upsampleMinority ? "up" : "none";
        },
        hasEnoughSamples() {
            return this.countA >= 2 && this.countB >= 2;
        },
        cleanLabelA() {
            return sanitizeToken(this.labelA, "Selected");
        },
        cleanLabelB() {
            return sanitizeToken(this.labelB, this.isDualMode ? "Cohort_B" : "Other");
        },
        cleanTargetColumn() {
            return sanitizeToken(this.targetColumn, "lasso_cohort");
        },
        sanitizedPreviewNote() {
            var changes = [];
            var rawA = String(this.labelA || "").trim();
            var rawB = String(this.labelB || "").trim();
            var rawCol = String(this.targetColumn || "").trim();
            if (rawA && rawA !== this.cleanLabelA) {
                changes.push('Cohort A \u2192 "' + this.cleanLabelA + '"');
            }
            if (rawB && rawB !== this.cleanLabelB) {
                changes.push((this.isDualMode ? "Cohort B" : "Rest") + ' \u2192 "' + this.cleanLabelB + '"');
            }
            if (rawCol && rawCol !== this.cleanTargetColumn) {
                changes.push('Column \u2192 "' + this.cleanTargetColumn + '"');
            }
            if (changes.length === 0) {
                return "";
            }
            return "R-safe labels applied on export: " + changes.join(", ") + ".";
        },
        labelValidationError() {
            if (!this.hasEnoughSamples) {
                return "Both classes need at least 2 samples to run binary classification.";
            }
            if (!String(this.labelA || "").trim() || !String(this.labelB || "").trim()) {
                return "Provide non-empty labels for both cohorts.";
            }
            if (this.cleanLabelA.toLowerCase() === this.cleanLabelB.toLowerCase()) {
                return "Cohort labels must be distinct (case-insensitive).";
            }
            return "";
        },
        resolvedInspectData() {
            return this.inspectData || this.localInspectData;
        },
        effectiveInspectLoading() {
            return Boolean(this.inspectLoading || this.localInspectLoading);
        },
        leakageItems() {
            var list = [];
            var seenByKey = Object.create(null);
            var addCandidate = function (raw, defaultReason) {
                if (!raw) {
                    return;
                }
                var orig = typeof raw === "string" ? raw.trim() : String(raw.original || raw.remapped || "").trim();
                var remapped = typeof raw === "string" ? orig : String(raw.remapped || raw.original || "").trim();
                if (!orig && !remapped) {
                    return;
                }
                var key = (orig || remapped).toLowerCase();
                var altKey = (remapped || orig).toLowerCase();
                var existing = seenByKey[key] || seenByKey[altKey];
                if (existing) {
                    if (typeof raw === "object") {
                        if (!existing.remapped && remapped) {
                            existing.remapped = remapped;
                        }
                        if (typeof existing.position === "undefined" && typeof raw.position !== "undefined") {
                            existing.position = raw.position;
                        }
                        if ((!existing.reason || existing.reason === "active_group") && raw.reason) {
                            existing.reason = String(raw.reason);
                        }
                    }
                    return;
                }
                var entry = {
                    key: key,
                    original: orig || remapped,
                    remapped: remapped || orig,
                    position: typeof raw === "object" ? raw.position : undefined,
                    uniqueCount: typeof raw === "object" ? raw.uniqueCount : undefined,
                    reason: typeof raw === "object" && raw.reason ? String(raw.reason) : defaultReason,
                };
                seenByKey[key] = entry;
                seenByKey[altKey] = entry;
                list.push(entry);
            };

            var insp = this.resolvedInspectData;
            if (insp && Array.isArray(insp.leakageCandidates)) {
                for (var i = 0; i < insp.leakageCandidates.length; i++) {
                    addCandidate(insp.leakageCandidates[i], "categorical_metadata");
                }
            }
            if (Array.isArray(this.activeGroupColumns)) {
                for (var g = 0; g < this.activeGroupColumns.length; g++) {
                    var col = this.activeGroupColumns[g];
                    if (col && typeof col === "string") {
                        addCandidate(col, "active_group");
                    }
                }
            }
            for (var e = 0; e < this.extraShieldItems.length; e++) {
                addCandidate(this.extraShieldItems[e], "non_numeric");
            }
            return list;
        },
        excludedItems() {
            var self = this;
            return this.leakageItems.filter(function (item) {
                return self.isCandidateExcluded(item.key);
            });
        },
        excludedCount() {
            return this.excludedItems.length;
        },
        isRunning() {
            return Boolean(this.expressLoading);
        },
        currentStepLabel() {
            for (var i = 0; i < LAUNCH_STEPS.length; i++) {
                if (LAUNCH_STEPS[i].num === this.activeStep) {
                    return LAUNCH_STEPS[i].label + "\u2026";
                }
            }
            return "Preparing Express AutoML\u2026";
        },
        exportCacheKey() {
            return [
                String(this.fileId || ""),
                this.isDualMode ? "dual" : "annotated",
                this.cleanLabelA,
                this.cleanLabelB,
                this.cleanTargetColumn,
                String(this.countA),
                String(this.countB),
            ].join("|");
        },
    },
    watch: {
        visible(val) {
            if (val) {
                this.resetDialogState();
                this.syncShieldDefaults(false);
                if (!this.inspectData && !this.inspectLoading) {
                    this.fetchFallbackInspect();
                }
            } else {
                this.cancelInFlight();
                this.stopElapsedTimer();
            }
        },
        leakageItems() {
            this.syncShieldDefaults(true);
        },
    },
    methods: {
        resetDialogState() {
            this.cancelInFlight();
            this.stopElapsedTimer();
            var nextA = sanitizeToken(this.initialLabelA, "Selected");
            var fallbackB = this.isDualMode ? "Cohort_B" : "Other";
            var nextB = sanitizeToken(this.initialLabelB, fallbackB);
            if (nextA.toLowerCase() === nextB.toLowerCase()) {
                nextB = nextA + (this.isDualMode ? "_B" : "_Other");
            }
            this.labelA = nextA;
            this.labelB = nextB;
            this.targetColumn = "lasso_cohort";
            this.selectedPresetKey = "fast_baseline";
            this.upsampleMinority = this.isImbalanced && Math.min(this.countA, this.countB) >= 4;
            this.excludedMap = {};
            this.userToggledKeys = {};
            this.extraShieldItems = [];
            this.localInspectData = null;
            this.localInspectLoading = false;
            this.expressLoading = false;
            this.advancedLoading = false;
            this.activeStep = 0;
            this.elapsedSeconds = 0;
            this.errorMessage = "";
            this.errorDetails = [];
            this.errorInvalidCols = [];
            this.launchResult = null;
            this.uploadedCache = null;
        },
        syncShieldDefaults(preserveUserChoices) {
            var items = this.leakageItems;
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (preserveUserChoices && this.userToggledKeys[item.key]) {
                    continue;
                }
                if (typeof this.excludedMap[item.key] === "undefined" || !preserveUserChoices) {
                    var shouldExclude =
                        item.reason === "id_like" ||
                        item.reason === "categorical_metadata" ||
                        item.reason === "constant" ||
                        item.reason === "active_group" ||
                        item.reason === "non_numeric" ||
                        Boolean(item.reason);
                    this.$set(this.excludedMap, item.key, shouldExclude);
                }
            }
        },
        isCandidateExcluded(key) {
            return Boolean(this.excludedMap[key]);
        },
        toggleShieldCandidate(key) {
            if (this.isRunning) {
                return;
            }
            var next = !this.isCandidateExcluded(key);
            this.$set(this.excludedMap, key, next);
            this.$set(this.userToggledKeys, key, true);
        },
        setAllShieldExcluded(flag) {
            var items = this.leakageItems;
            for (var i = 0; i < items.length; i++) {
                this.$set(this.excludedMap, items[i].key, Boolean(flag));
                this.$set(this.userToggledKeys, items[i].key, true);
            }
        },
        formatReasonLabel(reason) {
            var r = String(reason || "").toLowerCase();
            if (r === "id_like") {
                return "ID-like";
            }
            if (r === "categorical_metadata") {
                return "Metadata";
            }
            if (r === "constant") {
                return "Constant";
            }
            if (r === "active_group") {
                return "Grouping";
            }
            if (r === "non_numeric" || r === "high_cardinality_text") {
                return "Non-numeric";
            }
            return r ? r.replace(/_/g, " ") : "Metadata";
        },
        fetchFallbackInspect() {
            if (this.fileId === null || typeof this.fileId === "undefined" || this.fileId === "" || !this.hasEnoughSamples) {
                return;
            }
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Superseded dialog cohort inspect");
            }
            var source = axios.CancelToken.source();
            this._inspectCancelSource = source;
            this.localInspectLoading = true;
            var payload = {
                selectedFileID: this.fileId,
                rowIndices: this.cohortARowIndices.slice(),
                allRowIndices: this.allRowIndices.slice(),
                maxFeatures: 8,
            };
            if (this.isDualMode) {
                payload.secondaryRowIndices = this.cohortBRowIndices.slice();
            }
            var self = this;
            inspectCohortSelection(payload, { cancelToken: source.token, silentError: true })
                .then(function (resp) {
                    self.localInspectLoading = false;
                    self._inspectCancelSource = null;
                    if (resp && resp.data && resp.data.success === true && resp.data.message) {
                        self.localInspectData = resp.data.message;
                        self.syncShieldDefaults(true);
                    }
                })
                .catch(function (err) {
                    self.localInspectLoading = false;
                    self._inspectCancelSource = null;
                    if (axios.isCancel(err)) {
                        return;
                    }
                });
        },
        cancelInFlight() {
            if (this._cancelSource) {
                this._cancelSource.cancel("Dialog closed or request superseded");
                this._cancelSource = null;
            }
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Dialog closed");
                this._inspectCancelSource = null;
            }
        },
        startElapsedTimer() {
            this.stopElapsedTimer();
            this.elapsedSeconds = 0;
            var self = this;
            this._elapsedTimer = setInterval(function () {
                self.elapsedSeconds += 1;
            }, 1000);
        },
        stopElapsedTimer() {
            if (this._elapsedTimer) {
                clearInterval(this._elapsedTimer);
                this._elapsedTimer = null;
            }
        },
        resolveTempFilePath(msg, cancelToken) {
            var direct = msg && (msg.filePath || msg.file_path || msg.localFilePath);
            if (direct) {
                return Promise.resolve(direct);
            }
            var hash = msg && (msg.objectHash || msg.saveObjectHash || msg.saveDatasetHash);
            if (!hash) {
                return Promise.reject(new Error("Missing exported file path and object hash."));
            }
            return getDatasetTempPath({ objectHash: hash }, { cancelToken: cancelToken }).then(function (resp) {
                if (resp && resp.data && resp.data.success === true && resp.data.message) {
                    return resp.data.message;
                }
                throw new Error("Could not resolve temporary CSV path.");
            });
        },
        ensureExportedWorkspaceFile(cancelToken, onStep) {
            var cacheKey = this.exportCacheKey;
            if (this.uploadedCache && this.uploadedCache.key === cacheKey) {
                return Promise.resolve(this.uploadedCache);
            }
            var self = this;
            var base = sanitizeFilenameBase(this.fileName, "dataset");
            var suffix = this.isDualMode
                ? "_" + sanitizeFilenameBase(this.cleanLabelA, "A") + "_vs_" + sanitizeFilenameBase(this.cleanLabelB, "B")
                : "_lasso_vs_rest";
            var annotatedFilename = base + suffix + "_" + formatTimestampTag() + ".csv";
            var actualAnnCol = this.cleanTargetColumn;
            var payload = {
                selectedFileID: this.fileId,
                rowIndices: this.cohortARowIndices.slice(),
                allRowIndices: this.allRowIndices.slice(),
                exportMode: this.isDualMode ? "dual" : "annotated",
                annotationColumn: actualAnnCol,
                selectedLabel: this.cleanLabelA,
                otherLabel: this.cleanLabelB,
            };
            if (this.isDualMode) {
                payload.secondaryRowIndices = this.cohortBRowIndices.slice();
            }

            if (typeof onStep === "function") {
                onStep(1);
            }
            return exportCohortCsv(payload, { cancelToken: cancelToken, silentError: true })
                .then(function (response) {
                    if (!response || !response.data || response.data.success !== true || !response.data.message) {
                        var serverMsg =
                            response && response.data && typeof response.data.message === "string"
                                ? response.data.message
                                : "Cohort CSV export failed.";
                        throw new Error(serverMsg);
                    }
                    if (response.data.message.annotationColumn) {
                        actualAnnCol = String(response.data.message.annotationColumn);
                    }
                    return self.resolveTempFilePath(response.data.message, cancelToken);
                })
                .then(function (filePath) {
                    if (typeof onStep === "function") {
                        onStep(2);
                    }
                    return uploadTempToWorkspace(filePath, annotatedFilename, { cancelToken: cancelToken, silentError: true });
                })
                .then(function (uploadResp) {
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error("Could not upload cohort CSV to Workspace.");
                    }
                    var newFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(newFile);
                    if (!fileRecord) {
                        throw new Error("Invalid file metadata returned from Workspace.");
                    }
                    var headerEntries = extractHeaderEntries(newFile);
                    self.$emit("saved-to-workspace", newFile);
                    if (headerEntries.length > 0) {
                        var bundle = {
                            key: cacheKey,
                            newFile: newFile,
                            fileRecord: fileRecord,
                            actualAnnCol: actualAnnCol,
                            headerEntries: headerEntries,
                        };
                        self.uploadedCache = bundle;
                        return bundle;
                    }
                    return pandoraHeaderVerify([fileRecord], { cancelToken: cancelToken, silentError: true }).then(function (hdrResp) {
                        var verifiedEntries =
                            hdrResp && hdrResp.data && hdrResp.data.success === true && Array.isArray(hdrResp.data.message)
                                ? hdrResp.data.message
                                : [];
                        var bundle2 = {
                            key: cacheKey,
                            newFile: newFile,
                            fileRecord: fileRecord,
                            actualAnnCol: actualAnnCol,
                            headerEntries: verifiedEntries,
                        };
                        self.uploadedCache = bundle2;
                        return bundle2;
                    });
                });
        },
        ensurePackagesLoaded(fileRecord, cancelToken) {
            var self = this;
            var readStorePool = function () {
                var avail = Array.isArray(self.$store.getters.pandoraAvaliablePackages)
                    ? self.$store.getters.pandoraAvaliablePackages
                    : [];
                var sel = Array.isArray(self.$store.getters.pandoraSelectedPackages)
                    ? self.$store.getters.pandoraSelectedPackages
                    : [];
                return avail.concat(sel);
            };
            var existing = readStorePool();
            if (existing.length > 0) {
                return Promise.resolve(existing);
            }
            return this.$store
                .dispatch("setSimonAvailablePackages", [fileRecord])
                .then(function () {
                    var loaded = readStorePool();
                    if (loaded.length > 0) {
                        return loaded;
                    }
                    return fetchSimonAvailablePackages([fileRecord], { cancelToken: cancelToken, silentError: true }).then(function (resp) {
                        return resp && resp.data && resp.data.success === true && Array.isArray(resp.data.message)
                            ? resp.data.message
                            : [];
                    });
                })
                .catch(function () {
                    return fetchSimonAvailablePackages([fileRecord], { cancelToken: cancelToken, silentError: true }).then(function (resp) {
                        return resp && resp.data && resp.data.success === true && Array.isArray(resp.data.message)
                            ? resp.data.message
                            : [];
                    });
                });
        },
        buildExcludedNameTokens(actualAnnCol) {
            var annLower = String(actualAnnCol || "").toLowerCase();
            var names = [];
            var seen = Object.create(null);
            var originals = [];
            var items = this.excludedItems;
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                var orig = String(it.original || "").trim();
                var remapped = String(it.remapped || "").trim();
                if (orig && orig.toLowerCase() === annLower) {
                    continue;
                }
                if (remapped && remapped.toLowerCase() === annLower) {
                    continue;
                }
                if (orig && !seen[orig.toLowerCase()]) {
                    seen[orig.toLowerCase()] = true;
                    names.push(orig);
                    originals.push(orig);
                }
                if (remapped && !seen[remapped.toLowerCase()]) {
                    seen[remapped.toLowerCase()] = true;
                    names.push(remapped);
                }
            }
            return {
                allTokens: names,
                originals: originals,
            };
        },
        mapExcludedHeaderObjects(headerEntries, actualAnnCol, outcomeObj) {
            var annLower = String(actualAnnCol || "").toLowerCase();
            var outPos = outcomeObj && typeof outcomeObj.position !== "undefined" ? String(outcomeObj.position) : "";
            var outRemapped = outcomeObj && outcomeObj.remapped ? String(outcomeObj.remapped).toLowerCase() : "";
            var result = [];
            var seenPos = Object.create(null);
            var seenRemapped = Object.create(null);
            var items = this.excludedItems;

            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                var hit = findHeaderEntry(headerEntries, it.original) || findHeaderEntry(headerEntries, it.remapped);
                if (!hit || !hit.entry) {
                    continue;
                }
                var obj = toFeatureObject(hit.entry, it.original, hit.index + 1);
                var objPos = String(obj.position);
                var objRem = String(obj.remapped).toLowerCase();
                var objOrig = String(obj.original).toLowerCase();
                if (objPos === outPos || objRem === outRemapped || objRem === annLower || objOrig === annLower) {
                    continue;
                }
                if (seenPos[objPos] || seenRemapped[objRem]) {
                    continue;
                }
                seenPos[objPos] = true;
                seenRemapped[objRem] = true;
                result.push(obj);
            }
            result.sort(sortFeatureObjects);
            return result;
        },
        handleExcludeInvalidAndRetry() {
            var cols = this.errorInvalidCols.slice();
            if (cols.length === 0) {
                return;
            }
            for (var i = 0; i < cols.length; i++) {
                var colName = String(cols[i]).trim();
                if (!colName) {
                    continue;
                }
                this.extraShieldItems.push({
                    original: colName,
                    remapped: colName,
                    reason: "non_numeric",
                });
                var key = colName.toLowerCase();
                this.$set(this.excludedMap, key, true);
                this.$set(this.userToggledKeys, key, true);
            }
            this.errorMessage = "";
            this.errorDetails = [];
            this.errorInvalidCols = [];
            this.handleLaunchExpress();
        },
        handleAdvancedSetup() {
            if (this.isRunning || this.advancedLoading || this.labelValidationError || !this.hasEnoughSamples) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded by full setup handoff");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this.advancedLoading = true;
            this.errorMessage = "";
            this.errorDetails = [];
            var self = this;
            var preset = this.selectedPreset;

            this.ensureExportedWorkspaceFile(source.token, null)
                .then(function (bundle) {
                    self.advancedLoading = false;
                    self._cancelSource = null;
                    var hit = findHeaderEntry(bundle.headerEntries, bundle.actualAnnCol);
                    var outcomeCol = hit ? toFeatureObject(hit.entry, bundle.actualAnnCol, hit.index + 1, 2) : null;
                    var excludeInfo = self.buildExcludedNameTokens(bundle.actualAnnCol);

                    self.$store.dispatch("setSelectedFiles", [bundle.fileRecord]);
                    if (outcomeCol) {
                        self.$store.dispatch("setSimonAnalysisSelectedOutcome", [outcomeCol]);
                    }
                    try {
                        window.sessionStorage.setItem(
                            PENDING_OUTCOME_STORAGE_KEY,
                            JSON.stringify({
                                fileId: bundle.fileRecord.id,
                                outcome: outcomeCol,
                                enableAllPredictors: true,
                                excludeColNames: excludeInfo.allTokens,
                                presetKey: self.selectedPresetKey,
                                imbalanceSampling: self.effectiveImbalanceSampling,
                                preProcess: EXPRESS_PREPROCESS.slice(),
                                ts: Date.now(),
                            })
                        );
                    } catch (e) {
                        // Ignore sessionStorage quota/privacy errors
                    }

                    updateTrainingStage({
                        derivedFileId: bundle.fileRecord.id,
                        derivedFileName: bundle.fileRecord.basename,
                        queueId: null,
                        status: null,
                        outcomeColumn: bundle.actualAnnCol,
                        presetLabel: preset.label,
                        excludedColumns: excludeInfo.originals,
                        modelIds: preset.ids.slice(),
                        startedAt: null,
                    });

                    self.$message.success('Created "' + bundle.fileRecord.basename + '" with target column ' + bundle.actualAnnCol + ".");
                    self.$emit("update:visible", false);
                    self.$router.push({
                        path: "/apps/supervised-learning/start-analysis",
                        query: { file: String(bundle.fileRecord.id) },
                    });
                })
                .catch(function (err) {
                    self.advancedLoading = false;
                    self._cancelSource = null;
                    if (axios.isCancel(err)) {
                        return;
                    }
                    self.errorMessage = err && err.message ? err.message : "Could not prepare dataset for Full Analysis Setup.";
                });
        },
        handleLaunchExpress() {
            if (this.isRunning || this.advancedLoading || this.labelValidationError || !this.hasEnoughSamples) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded by new Express AutoML launch");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this.expressLoading = true;
            this.activeStep = 1;
            this.errorMessage = "";
            this.errorDetails = [];
            this.errorInvalidCols = [];
            this.launchResult = null;
            this.startElapsedTimer();

            var self = this;
            var preset = this.selectedPreset;
            var state = {
                bundle: null,
                outcomeObj: null,
                excludeFeatures: [],
                excludedOriginals: [],
                matchedPkgs: [],
                matchedPkgInternalIds: [],
                queueID: 0,
                queues: [],
                validResampleCount: 0,
            };

            this.ensureExportedWorkspaceFile(source.token, function (stepNum) {
                self.activeStep = stepNum;
            })
                .then(function (bundle) {
                    state.bundle = bundle;
                    self.activeStep = 3;
                    var hit = findHeaderEntry(bundle.headerEntries, bundle.actualAnnCol);
                    if (!hit || !hit.entry) {
                        throw new Error('Could not locate generated target column "' + bundle.actualAnnCol + '" in uploaded CSV header.');
                    }
                    state.outcomeObj = toFeatureObject(hit.entry, bundle.actualAnnCol, hit.index + 1, 2);
                    state.excludeFeatures = self.mapExcludedHeaderObjects(bundle.headerEntries, bundle.actualAnnCol, state.outcomeObj);
                    state.excludedOriginals = state.excludeFeatures.map(function (f) {
                        return f.original;
                    });
                    if (bundle.headerEntries.length - 1 - state.excludeFeatures.length < 1) {
                        throw new Error("All candidate predictor columns are excluded by the Leakage Shield. Uncheck at least 1 column to train a model.");
                    }
                    return self.ensurePackagesLoaded(bundle.fileRecord, source.token);
                })
                .then(function (allPackages) {
                    var matched = matchPresetPackages(allPackages, preset.ids);
                    if (matched.length === 0) {
                        throw new Error("No binary classification algorithms are currently available on the backend.");
                    }
                    state.matchedPkgs = matched;
                    state.matchedPkgInternalIds = matched.map(function (pkg) {
                        return String(pkg.internal_id || pkg.method || pkg.label || pkg.id);
                    });
                    var matchedPkgIds = matched
                        .map(function (pkg) {
                            return pkg.id;
                        })
                        .sort(sortAlphaNum);

                    var submitJobForm = {
                        selectedFiles: [state.bundle.fileRecord.id].sort(sortAlphaNum),
                        selectedFilesHash: createHashFromArrayID([state.bundle.fileRecord]),
                        selectedFeatures: [{ remapped: "ALL", original: "ALL", position: -1 }],
                        excludeFeatures: state.excludeFeatures,
                        selectedOutcome: [state.outcomeObj],
                        outcomeMode: "classification",
                        survivalTimeColumn: null,
                        groupColumn: null,
                        imbalanceSampling: self.effectiveImbalanceSampling,
                        permuteLabels: false,
                        selectedPreProcess: EXPRESS_PREPROCESS.slice(),
                        selectedPartitionSplit: 75,
                        modelProcessingTimeLimit: 5,
                        selectedFormula: [],
                        timeSeriesDate: [],
                        selectedClasses: [],
                        selectedPackages: matchedPkgIds,
                        extraction: false,
                        backwardSelection: false,
                    };

                    return getSimonPreAnalysisDetails(submitJobForm, { cancelToken: source.token, silentError: true });
                })
                .then(function (response) {
                    var respData = response ? response.data : null;
                    var details = respData && respData.details ? respData.details : {};
                    var queueID = Number(details.queueID || 0);
                    var queues = Array.isArray(details.dataset_queues) ? details.dataset_queues : [];
                    var validCount = 0;

                    for (var q = 0; q < queues.length; q++) {
                        var rows = queues[q] && Array.isArray(queues[q].data) ? queues[q].data : [];
                        for (var r = 0; r < rows.length; r++) {
                            var row = rows[r];
                            if (row && row.isValid === true) {
                                row.isSelected = true;
                                validCount += 1;
                            } else if (row) {
                                row.isSelected = false;
                            }
                        }
                    }

                    if (!respData || respData.success !== true || !queueID || validCount === 0) {
                        if (queueID > 0) {
                            cancelDatasetQueueTask({ queueID: queueID }, { silentError: true }).catch(function () {});
                        }
                        var parsedErr = parsePreAnalysisFailure(respData || {});
                        var err = new Error(
                            validCount === 0 && respData && respData.success === true
                                ? "Pre-analysis validation produced no valid train/test resamples for Express AutoML."
                                : "Pre-analysis validation could not queue this cohort automatically."
                        );
                        err.details = parsedErr.details;
                        err.invalidCols = parsedErr.invalidCols;
                        throw err;
                    }

                    state.queueID = queueID;
                    state.queues = queues;
                    state.validResampleCount = validCount;
                    self.activeStep = 4;

                    return self.$store.dispatch("addSimonJobAnalysis", {
                        queueID: queueID,
                        resamples: queues,
                    });
                })
                .then(function (status) {
                    self.expressLoading = false;
                    self._cancelSource = null;
                    self.stopElapsedTimer();
                    if (status !== true) {
                        if (state.queueID > 0) {
                            cancelDatasetQueueTask({ queueID: state.queueID }, { silentError: true }).catch(function () {});
                        }
                        throw new Error("The backend declined to queue the validated analysis task. Try opening it in Full Setup.");
                    }

                    var fileRecord = state.bundle.fileRecord;
                    var outcomeColumn = state.bundle.actualAnnCol;
                    queueWatcherBus.notifyTaskActive(state.queueID, fileRecord.basename);
                    updateTrainingStage({
                        derivedFileId: fileRecord.id,
                        derivedFileName: fileRecord.basename,
                        queueId: state.queueID,
                        status: 0,
                        outcomeColumn: outcomeColumn,
                        presetLabel: preset.label,
                        excludedColumns: state.excludedOriginals,
                        modelIds: state.matchedPkgInternalIds,
                        startedAt: Date.now(),
                    });

                    self.launchResult = {
                        queueId: state.queueID,
                        fileRecord: fileRecord,
                        outcomeColumn: outcomeColumn,
                        labelA: self.cleanLabelA,
                        labelB: self.cleanLabelB,
                        modelIds: state.matchedPkgInternalIds,
                        excludedColumns: state.excludedOriginals,
                        presetLabel: preset.label,
                        resampleCount: state.validResampleCount,
                    };
                    self.$emit("launched", {
                        queueId: state.queueID,
                        fileRecord: fileRecord,
                    });
                    self.$message.success(
                        "Express AutoML Queue #" + state.queueID + " started (" + state.matchedPkgInternalIds.length + " models)."
                    );
                })
                .catch(function (err) {
                    self.expressLoading = false;
                    self._cancelSource = null;
                    self.stopElapsedTimer();
                    if (axios.isCancel(err)) {
                        return;
                    }
                    self.errorMessage = err && err.message ? err.message : "Could not launch Express AutoML.";
                    self.errorDetails = err && Array.isArray(err.details) ? err.details : [];
                    self.errorInvalidCols = err && Array.isArray(err.invalidCols) ? err.invalidCols : [];
                });
        },
        openQueueDashboard() {
            this.$emit("update:visible", false);
            this.$router.push({ path: "/" });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
.pandora-express-automl-dialog {
    border-radius: 14px;
    overflow: hidden;
    max-width: calc(100vw - 16px);

    .el-dialog__header {
        padding: 16px 20px 14px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
    }

    .el-dialog__body {
        padding: 16px 20px;
        max-height: 72vh;
        overflow-y: auto;
    }

    .el-dialog__footer {
        padding: 12px 20px 14px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
    }
}
</style>

<style rel="stylesheet/scss" lang="scss" scoped>
.tabular-num {
    font-variant-numeric: tabular-nums;
}

.express-dialog-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding-right: 26px;
}

.express-header-main {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.express-header-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: #4f46e5;
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    flex: 0 0 auto;
}

.express-header-copy {
    min-width: 0;
}

.express-header-title {
    font-size: 15.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
}

.express-header-sub {
    font-size: 12px;
    color: #64748b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 300px;
}

.express-mode-badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.01em;

    &.is-rest {
        background: #eef2ff;
        color: #3730a3;
        border: 1px solid #c7d2fe;
    }

    &.is-dual {
        background: #ecfdf5;
        color: #065f46;
        border: 1px solid #a7f3d0;
    }
}

.express-dialog-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.express-stepper-card {
    padding: 12px 14px;
    border-radius: 10px;
    background: #eef2ff;
    border: 1px solid #c7d2fe;
}

.stepper-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
    font-size: 12.5px;
    font-weight: 700;
    color: #312e81;
}

.stepper-active-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.stepper-elapsed {
    font-size: 11.5px;
    color: #4338ca;
    font-weight: 600;
}

.stepper-track {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
}

.stepper-node {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #64748b;
    min-width: 0;

    .node-dot {
        width: 20px;
        height: 20px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #64748b;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 10.5px;
        font-weight: 700;
        flex: 0 0 auto;
    }

    .node-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 600;
    }

    &.is-active {
        color: #312e81;
        .node-dot {
            background: #4f46e5;
            border-color: #4f46e5;
            color: #ffffff;
        }
    }

    &.is-done {
        color: #065f46;
        .node-dot {
            background: #059669;
            border-color: #059669;
            color: #ffffff;
        }
    }
}

.express-error-box {
    padding: 11px 13px;
    border-radius: 10px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    font-size: 12.5px;
}

.error-box-head {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    font-weight: 700;
    line-height: 1.4;

    i {
        font-size: 15px;
        margin-top: 1px;
        flex: 0 0 auto;
    }
}

.error-detail-list {
    margin: 6px 0 0;
    padding-left: 20px;
    font-size: 12px;
    color: #7f1d1d;
    line-height: 1.45;
}

.error-box-actions {
    margin-top: 9px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.express-section {
    display: flex;
    flex-direction: column;
    gap: 9px;
}

.section-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
}

.section-num {
    width: 20px;
    height: 20px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #1e293b;
    font-size: 11px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
}

.section-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
}

.section-status-pill {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 8px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #475569;

    &.is-shielded {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fde68a;
    }
}

.shield-bulk-links {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    color: #94a3b8;
}

.text-link-btn {
    border: 0;
    background: transparent;
    padding: 0;
    color: #4f46e5;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
        text-decoration: underline;
    }
}

.target-inputs-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
}

.field-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.field-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
}

.dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    flex: 0 0 auto;

    &.is-indigo {
        background: #4f46e5;
    }
    &.is-emerald {
        background: #059669;
    }
    &.is-slate {
        background: #64748b;
    }
}

.field-hint-note {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    color: #475569;
}

.field-error-note {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    font-weight: 600;
    color: #dc2626;
}

.balance-card {
    padding: 10px 12px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.balance-counts-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 12px;
    color: #334155;
}

.bal-side {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.bal-total {
    font-size: 11.5px;
    color: #64748b;
}

.balance-bar-track {
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: #e2e8f0;
    overflow: hidden;
    display: flex;
}

.balance-bar-a {
    height: 100%;
    background: #4f46e5;
    transition: width 0.2s ease;
}

.balance-bar-b {
    height: 100%;
    background: #94a3b8;
    transition: width 0.2s ease;

    &.is-dual {
        background: #059669;
    }
}

.imbalance-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 4px;
    border-top: 1px dashed #cbd5e1;
}

.imbalance-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 11px;
    font-weight: 600;
}

.upsample-toggle {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
    cursor: pointer;
}

.shield-banner {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 9px 11px;
    border-radius: 8px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #78350f;
    font-size: 11.5px;
    line-height: 1.45;

    .shield-icon {
        font-size: 14px;
        color: #d97706;
        margin-top: 1px;
        flex: 0 0 auto;
    }
}

.shield-chips-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.shield-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 11.5px;
    cursor: pointer;
    max-width: 100%;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

    &:hover:not(:disabled) {
        border-color: #94a3b8;
    }

    &.is-excluded {
        background: #fef2f2;
        border-color: #fca5a5;
        color: #991b1b;

        .chip-col-name {
            text-decoration: line-through;
        }

        .chip-reason {
            background: rgba(153, 27, 27, 0.1);
            color: #991b1b;
        }
    }

    &:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }
}

.chip-col-name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 170px;
}

.chip-reason {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #64748b;
}

.shield-empty-note {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #065f46;
}

.preset-cards-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
}

.preset-card {
    text-align: left;
    padding: 10px 11px;
    border-radius: 10px;
    border: 1.5px solid #e2e8f0;
    background: #ffffff;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;

    &:hover:not(:disabled) {
        border-color: #a5b4fc;
    }

    &.is-selected {
        border-color: #4f46e5;
        background: #f5f7ff;
        box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.12);

        .preset-radio-dot {
            border-color: #4f46e5;
            background: #4f46e5;
            box-shadow: inset 0 0 0 3px #ffffff;
        }
    }

    &:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }
}

.preset-card-top {
    display: flex;
    align-items: center;
    gap: 6px;
}

.preset-radio-dot {
    width: 14px;
    height: 14px;
    border-radius: 999px;
    border: 1.5px solid #94a3b8;
    background: #ffffff;
    flex: 0 0 auto;
}

.preset-card-title {
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
}

.preset-card-desc {
    margin: 0;
    font-size: 11px;
    line-height: 1.38;
    color: #64748b;
}

.preset-model-list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: auto;
}

.mini-code-pill {
    display: inline-block;
    padding: 1px 5px;
    border-radius: 4px;
    background: #e2e8f0;
    color: #1e293b;
    font-family: monospace;
    font-size: 10.5px;
    font-weight: 600;
}

.preprocess-summary-line {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: #475569;
    padding: 6px 10px;
    border-radius: 7px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;

    code {
        font-family: monospace;
        font-size: 11px;
        color: #1e293b;
        background: #e2e8f0;
        padding: 0 4px;
        border-radius: 3px;
    }
}

/* Success Panel */
.express-success-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
    padding: 8px 4px;
}

.success-icon-ring {
    width: 48px;
    height: 48px;
    border-radius: 999px;
    background: #d1fae5;
    border: 2px solid #059669;
    color: #065f46;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    font-weight: 700;
}

.success-title {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: #064e3b;
}

.success-subtitle {
    margin: 0;
    font-size: 12.5px;
    color: #475569;
    max-width: 460px;
    line-height: 1.45;
}

.success-meta-grid {
    width: 100%;
    margin-top: 4px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 12px;
    text-align: left;
    padding: 12px 14px;
    border-radius: 10px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
}

.success-meta-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;

    &.is-wide {
        grid-column: 1 / -1;
    }

    .meta-k {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #047857;
    }

    .meta-v {
        font-size: 12.5px;
        color: #0f172a;
        word-break: break-word;

        &.is-mono {
            font-family: monospace;
            font-size: 12px;
        }

        &.is-tags {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
            margin-top: 2px;
        }

        &.is-muted {
            font-size: 12px;
            color: #334155;
        }
    }
}

/* Footer */
.express-dialog-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
}

.btn-advanced-setup {
    font-weight: 600;
    color: #4f46e5;
    padding-left: 0;
}

.footer-right-actions {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-left: auto;

    /deep/ .el-button {
        margin-left: 0;
    }
}

.btn-express-primary {
    background-color: #4f46e5;
    border-color: #4f46e5;
    font-weight: 600;

    &:hover,
    &:focus {
        background-color: #4338ca;
        border-color: #4338ca;
    }
}

@media (max-width: 680px) {
    .target-inputs-grid,
    .preset-cards-grid {
        grid-template-columns: 1fr;
    }

    .stepper-track {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .success-meta-grid {
        grid-template-columns: 1fr;
    }

    .footer-right-actions {
        width: 100%;
        justify-content: flex-end;
    }
}
</style>
