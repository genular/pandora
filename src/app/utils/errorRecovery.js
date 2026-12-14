/*
 * Structured error extraction & recovery descriptor engine for PANDORA.
 *
 * Normalizes Axios errors, R Plumber / PHP backend JSON payloads, and
 * TelemetryService error codes into localized, actionable recovery cards
 * with 1-click Auto-Fix patches and AI Assistant handoff.
 *
 * Strictly Babel 6 / Webpack 4 ES5-safe (no optional chaining, nullish coalescing,
 * object spread, or Promise.prototype.finally).
 */

import axios from "axios";
import { tKey } from "@/utils/i18n";
import { requestAskAssistant } from "@/utils/assistantBus";

var MAX_RAW_DETAIL_CHARS = 1200;
var DEFAULT_TOP_VARIANCE_CAP = 200;

var GENERIC_HTTP_MESSAGE_RE = /^(?:request failed with status code \d+|network error|\d{3}\s*[-:]\s*internal server error|internal server error|bad gateway|service unavailable|gateway timeout)$/i;
var INTERNAL_PATH_RE = /(?:\/(?:mnt|var|home|usr|opt|etc|tmp|srv|root)\/[^\s'"`,;()[\]{}]+)/g;

function isPlainObject(val) {
    return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function parsePositiveIntSafe(val) {
    if (typeof val === "number") {
        return isFinite(val) && val > 0 ? Math.floor(val) : 0;
    }
    if (typeof val === "string") {
        var trimmed = val.trim();
        if (/^\d+$/.test(trimmed)) {
            var num = parseInt(trimmed, 10);
            return isFinite(num) && num > 0 ? num : 0;
        }
    }
    return 0;
}

function joinMessageValue(val) {
    if (typeof val === "string") {
        return val.trim();
    }
    if (Array.isArray(val)) {
        var parts = [];
        for (var i = 0; i < val.length; i++) {
            var item = val[i];
            if (typeof item === "string" && item.trim() !== "") {
                parts.push(item.trim());
            } else if (isPlainObject(item) && typeof item.message === "string" && item.message.trim() !== "") {
                parts.push(item.message.trim());
            } else if (isPlainObject(item) && typeof item.text === "string" && item.text.trim() !== "") {
                parts.push(item.text.trim());
            }
        }
        return parts.join(" ").trim();
    }
    return "";
}

export function sanitizeDiagnosticText(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var cleaned = raw
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, " ")
        .replace(INTERNAL_PATH_RE, "[server-path]")
        .replace(/\r\n/g, "\n")
        .trim();
    if (cleaned.length > MAX_RAW_DETAIL_CHARS) {
        cleaned = cleaned.slice(0, MAX_RAW_DETAIL_CHARS - 3) + "...";
    }
    return cleaned;
}

function isGenericHttpMessage(msg) {
    if (!msg || typeof msg !== "string") {
        return true;
    }
    return GENERIC_HTTP_MESSAGE_RE.test(msg.trim());
}

function normalizeMachineCode(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var code = raw.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    if (!code) {
        return "";
    }
    if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
        return "TIMEOUT";
    }
    if (code === "ERR_CANCELED") {
        return "CLIENT_ABORTED";
    }
    if (code === "ERR_NETWORK") {
        return "NETWORK_UNREACHABLE";
    }
    if (code === "ERR_BAD_RESPONSE" || code === "ERR_BAD_REQUEST" || code === "ERROR" || code === "INTERNAL_ERROR") {
        return "";
    }
    if (code === "SINGLE_CLASS") {
        return "OUTCOME_SINGLE_CLASS";
    }
    if (code === "OOM" || code === "MEMORY") {
        return "WORKER_CRASH";
    }
    return code;
}

function inferCodeFromText(text) {
    if (!text || typeof text !== "string") {
        return "";
    }
    var lower = text.toLowerCase();

    if (
        lower.indexOf("perplexity") !== -1 &&
        (lower.indexOf("too large") !== -1 ||
            lower.indexOf("too big") !== -1 ||
            lower.indexOf("less than") !== -1 ||
            lower.indexOf("nrow") !== -1 ||
            lower.indexOf("sample") !== -1 ||
            lower.indexOf("must be") !== -1)
    ) {
        return "PERPLEXITY_TOO_LARGE";
    }
    if (
        (lower.indexOf("n_neighbors") !== -1 ||
            lower.indexOf("n_neighbours") !== -1 ||
            lower.indexOf("neighbors") !== -1 ||
            lower.indexOf("neighbours") !== -1 ||
            lower.indexOf("k nearest") !== -1 ||
            lower.indexOf("knn") !== -1) &&
        (lower.indexOf("too large") !== -1 ||
            lower.indexOf("larger than") !== -1 ||
            lower.indexOf("greater than") !== -1 ||
            lower.indexOf("exceed") !== -1 ||
            lower.indexOf("dataset size") !== -1 ||
            lower.indexOf("must be") !== -1 ||
            lower.indexOf("sample") !== -1)
    ) {
        return "NEIGHBORS_TOO_LARGE";
    }
    if (
        lower.indexOf("no space left on device") !== -1 ||
        lower.indexOf("disk full") !== -1 ||
        lower.indexOf("disk_full") !== -1 ||
        lower.indexOf("enospc") !== -1 ||
        lower.indexOf("insufficient storage") !== -1
    ) {
        return "DISK_FULL";
    }
    if (
        lower.indexOf("file_in_active_queue") !== -1 ||
        lower.indexOf("active analysis task") !== -1 ||
        lower.indexOf("in an active queue") !== -1 ||
        lower.indexOf("in active queue") !== -1
    ) {
        return "FILE_IN_ACTIVE_QUEUE";
    }
    if (
        lower.indexOf("wide_matrix_corr_cap") !== -1 ||
        (lower.indexOf("correlation") !== -1 && (lower.indexOf("too wide") !== -1 || lower.indexOf("exceeds") !== -1 || lower.indexOf("cap") !== -1))
    ) {
        return "WIDE_MATRIX_CORR_CAP";
    }
    if (
        lower.indexOf("too many features") !== -1 ||
        lower.indexOf("too many columns") !== -1 ||
        lower.indexOf("too many predictors") !== -1 ||
        lower.indexOf("too many variables") !== -1 ||
        (lower.indexOf("exceeds maximum") !== -1 && (lower.indexOf("feature") !== -1 || lower.indexOf("column") !== -1))
    ) {
        return "TOO_MANY_FEATURES";
    }
    if (
        lower.indexOf("zero variance") !== -1 ||
        lower.indexOf("zero-variance") !== -1 ||
        lower.indexOf("near-zero variance") !== -1 ||
        lower.indexOf("near zero variance") !== -1 ||
        lower.indexOf("cannot rescale a constant") !== -1 ||
        lower.indexOf("constant column") !== -1 ||
        lower.indexOf("constant feature") !== -1 ||
        lower.indexOf("constant predictor") !== -1 ||
        lower.indexOf("variance is zero") !== -1
    ) {
        return "ZERO_VARIANCE";
    }
    if (
        lower.indexOf("missing values") !== -1 ||
        lower.indexOf("missing value where true/false needed") !== -1 ||
        lower.indexOf("contains na") !== -1 ||
        lower.indexOf("na/nan/inf") !== -1 ||
        lower.indexOf("infinite values") !== -1 ||
        /\bna\b.*\bnot allowed\b/i.test(text) ||
        /\bnan\b/i.test(text)
    ) {
        return "FEATURE_NA";
    }
    if (
        lower.indexOf("outcome_single_class") !== -1 ||
        lower.indexOf("fewer than 2 distinct classes") !== -1 ||
        lower.indexOf("fewer than two outcome classes") !== -1 ||
        lower.indexOf("only one class") !== -1 ||
        lower.indexOf("single class") !== -1
    ) {
        return "OUTCOME_SINGLE_CLASS";
    }
    if (
        lower.indexOf("outcome_too_many_classes") !== -1 ||
        lower.indexOf("too many classes") !== -1 ||
        lower.indexOf("too many levels") !== -1
    ) {
        return "OUTCOME_TOO_MANY_CLASSES";
    }
    if (
        lower.indexOf("outcome_rare_class_unsplitable") !== -1 ||
        lower.indexOf("rare class") !== -1 ||
        lower.indexOf("unsplitable") !== -1 ||
        lower.indexOf("too few samples per class") !== -1
    ) {
        return "OUTCOME_RARE_CLASS_UNSPLITABLE";
    }
    if (
        lower.indexOf("group_outcome_confounded") !== -1 ||
        (lower.indexOf("confounded") !== -1 && (lower.indexOf("group") !== -1 || lower.indexOf("outcome") !== -1))
    ) {
        return "GROUP_OUTCOME_CONFOUNDED";
    }
    if (
        lower.indexOf("no_valid_predictors") !== -1 ||
        lower.indexOf("no valid predictors") !== -1 ||
        lower.indexOf("no usable predictor") !== -1 ||
        lower.indexOf("no numeric columns") !== -1
    ) {
        return "NO_VALID_PREDICTORS";
    }
    if (
        lower.indexOf("timed out") !== -1 ||
        lower.indexOf("timeout") !== -1 ||
        lower.indexOf("time limit") !== -1 ||
        lower.indexOf("exceeded time") !== -1
    ) {
        return "TIMEOUT";
    }
    if (
        lower.indexOf("out of memory") !== -1 ||
        lower.indexOf("cannot allocate vector") !== -1 ||
        lower.indexOf("worker crashed") !== -1 ||
        lower.indexOf("worker terminated") !== -1 ||
        lower.indexOf("segfault") !== -1 ||
        lower.indexOf("segmentation fault") !== -1 ||
        lower.indexOf("exit code 137") !== -1 ||
        lower.indexOf("exit code 139") !== -1 ||
        lower.indexOf("oom") !== -1
    ) {
        return "WORKER_CRASH";
    }
    return "";
}

function parseResponseData(rawData) {
    if (isPlainObject(rawData)) {
        return rawData;
    }
    if (typeof rawData === "string") {
        var trimmed = rawData.trim();
        if (trimmed.charAt(0) === "{" && trimmed.charAt(trimmed.length - 1) === "}") {
            try {
                var parsed = JSON.parse(trimmed);
                if (isPlainObject(parsed)) {
                    return parsed;
                }
            } catch (e) {
                return null;
            }
        }
    }
    return null;
}

export function extractStructuredError(err, context) {
    var ctx = isPlainObject(context) ? context : {};
    if (err === null || typeof err === "undefined") {
        return {
            status: 0,
            errorCode: "UNKNOWN",
            message: "",
            rawDetail: "",
            isCanceled: false,
            isGenericHttpMessage: true,
            data: null,
        };
    }

    var isCanceled = false;
    try {
        if (axios && typeof axios.isCancel === "function" && axios.isCancel(err)) {
            isCanceled = true;
        }
    } catch (e) {
        // Ignore axios.isCancel errors
    }

    if (typeof err === "string") {
        var strDetail = sanitizeDiagnosticText(err);
        var inferredStrCode = inferCodeFromText(strDetail) || "UNKNOWN";
        return {
            status: 0,
            errorCode: inferredStrCode,
            message: isGenericHttpMessage(strDetail) ? "" : strDetail,
            rawDetail: strDetail,
            isCanceled: false,
            isGenericHttpMessage: isGenericHttpMessage(strDetail),
            data: null,
        };
    }

    var response = err && isPlainObject(err.response) ? err.response : null;
    var status =
        response && typeof response.status === "number"
            ? response.status
            : typeof err.status === "number"
            ? err.status
            : typeof err.statusCode === "number"
            ? err.statusCode
            : 0;

    var data = response ? parseResponseData(response.data) : isPlainObject(err) ? err : null;
    if (
        status === 499 ||
        err.name === "CanceledError" ||
        err.code === "ERR_CANCELED" ||
        (data && typeof data.errorCode === "string" && data.errorCode.trim().toUpperCase() === "CLIENT_ABORTED")
    ) {
        isCanceled = true;
    }

    var rawCandidates = [];
    if (data) {
        var dMsg = joinMessageValue(data.message);
        if (dMsg) {
            rawCandidates.push(dMsg);
        }
        var dDesc = joinMessageValue(data.description);
        if (dDesc) {
            rawCandidates.push(dDesc);
        }
        var dErrMsg = joinMessageValue(data.errorMessage || data.error_message);
        if (dErrMsg) {
            rawCandidates.push(dErrMsg);
        }
        var dErr = joinMessageValue(data.error);
        if (dErr) {
            rawCandidates.push(dErr);
        }
        var dDetail = joinMessageValue(data.detail || data.details);
        if (dDetail) {
            rawCandidates.push(dDetail);
        }
    }
    if (response && typeof response.data === "string" && !data) {
        var plainBody = sanitizeDiagnosticText(response.data);
        if (plainBody && plainBody.charAt(0) !== "<") {
            rawCandidates.push(plainBody);
        }
    }
    if (typeof err.errorMessage === "string" && err.errorMessage.trim() !== "") {
        rawCandidates.push(err.errorMessage.trim());
    }
    if (typeof err.description === "string" && err.description.trim() !== "") {
        rawCandidates.push(err.description.trim());
    }
    if (typeof err.message === "string" && err.message.trim() !== "") {
        rawCandidates.push(err.message.trim());
    }

    // Pick the first informative (non-generic HTTP) message; never prefer "Request failed with status code 500"
    var bestMessage = "";
    var fallbackRaw = "";
    for (var i = 0; i < rawCandidates.length; i++) {
        var cand = sanitizeDiagnosticText(rawCandidates[i]);
        if (!cand) {
            continue;
        }
        if (!fallbackRaw) {
            fallbackRaw = cand;
        }
        if (!isGenericHttpMessage(cand)) {
            bestMessage = cand;
            break;
        }
    }

    var combinedForInference = rawCandidates.join(" | ");
    var rawDetail = "";
    if (data && typeof data.diagnostic === "string" && data.diagnostic.trim() !== "") {
        rawDetail = sanitizeDiagnosticText(data.diagnostic);
    } else if (data && typeof data.rawError === "string" && data.rawError.trim() !== "") {
        rawDetail = sanitizeDiagnosticText(data.rawError);
    } else if (bestMessage) {
        rawDetail = bestMessage;
    } else if (fallbackRaw) {
        rawDetail = fallbackRaw;
    }

    var explicitCode = "";
    if (data) {
        explicitCode =
            normalizeMachineCode(data.errorCode) ||
            normalizeMachineCode(data.error_code) ||
            normalizeMachineCode(data.code);
    }
    if (!explicitCode && err) {
        explicitCode =
            normalizeMachineCode(err.errorCode) ||
            normalizeMachineCode(err.error_code) ||
            normalizeMachineCode(err.code);
    }

    var resolvedCode = "";
    if (isCanceled) {
        resolvedCode = "CLIENT_ABORTED";
    } else if (explicitCode) {
        resolvedCode = explicitCode;
    } else if (status === 507) {
        resolvedCode = "DISK_FULL";
    } else if (status === 409) {
        resolvedCode = "FILE_IN_ACTIVE_QUEUE";
    } else if (status === 408 || status === 504) {
        resolvedCode = "TIMEOUT";
    } else if (status === 429) {
        resolvedCode = "RATE_LIMITED";
    } else {
        resolvedCode = inferCodeFromText(combinedForInference);
    }

    if (!resolvedCode) {
        if (!response && err && err.request) {
            resolvedCode = "NETWORK_UNREACHABLE";
        } else if (typeof ctx.fallbackCode === "string" && ctx.fallbackCode.trim() !== "") {
            resolvedCode = normalizeMachineCode(ctx.fallbackCode) || "UNKNOWN";
        } else {
            resolvedCode = "UNKNOWN";
        }
    }

    return {
        status: status,
        errorCode: resolvedCode,
        message: bestMessage,
        rawDetail: rawDetail,
        isCanceled: isCanceled,
        isGenericHttpMessage: !bestMessage,
        data: data,
    };
}

export function computeSafeEmbeddingParam(context, extracted) {
    var ctx = isPlainObject(context) ? context : {};
    var n =
        parsePositiveIntSafe(ctx.sampleCount) ||
        parsePositiveIntSafe(ctx.nSamples) ||
        parsePositiveIntSafe(ctx.rowCount) ||
        parsePositiveIntSafe(ctx.N);

    if (n <= 0 && extracted && isPlainObject(extracted.data)) {
        n =
            parsePositiveIntSafe(extracted.data.sampleCount) ||
            parsePositiveIntSafe(extracted.data.n_samples) ||
            parsePositiveIntSafe(extracted.data.nrow);
    }
    if (n <= 0 && extracted && typeof extracted.rawDetail === "string" && extracted.rawDetail !== "") {
        var match = extracted.rawDetail.match(/(?:nrow|n_samples|samples?|rows?)\s*(?:=|is|:)?\s*(\d+)/i);
        if (match && match[1]) {
            n = parsePositiveIntSafe(match[1]);
        }
    }
    if (n > 2) {
        return Math.max(2, Math.floor((n - 2) / 3));
    }
    return 5;
}

function makeAction(id, label, type, icon, primary, fixPatch) {
    return {
        id: id,
        label: label,
        type: type || "default",
        icon: icon || "",
        primary: Boolean(primary),
        fixPatch: fixPatch && typeof fixPatch === "object" ? fixPatch : null,
    };
}

export function buildRecoveryDescriptor(errOrInfo, context) {
    var ctx = isPlainObject(context) ? context : {};
    var extracted = extractStructuredError(errOrInfo, ctx);
    var code = extracted.errorCode || "UNKNOWN";
    var allowRetry = ctx.allowRetry !== false;
    var allowAskAssistant = ctx.allowAskAssistant !== false;
    var severity = "error";
    var title = "";
    var message = "";
    var hint = "";
    var actions = [];

    if (code === "DISK_FULL") {
        severity = "error";
        title = tKey("utils.error_recovery.codes.DISK_FULL.title");
        message = tKey("utils.error_recovery.codes.DISK_FULL.message");
        hint = tKey("utils.error_recovery.codes.DISK_FULL.hint");
        actions.push(
            makeAction("open_dashboard", tKey("utils.error_recovery.actions.open_dashboard"), "primary", "el-icon-odometer", true, null)
        );
        actions.push(
            makeAction("open_workspace", tKey("utils.error_recovery.actions.open_workspace"), "default", "el-icon-folder-opened", false, null)
        );
    } else if (code === "FILE_IN_ACTIVE_QUEUE") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.FILE_IN_ACTIVE_QUEUE.title");
        message = tKey("globals.errors.codes.FILE_IN_ACTIVE_QUEUE", null, extracted.message);
        hint = tKey("utils.error_recovery.codes.FILE_IN_ACTIVE_QUEUE.hint");
        actions.push(
            makeAction("open_dashboard", tKey("utils.error_recovery.actions.open_dashboard"), "primary", "el-icon-odometer", true, null)
        );
    } else if (code === "OUTCOME_SINGLE_CLASS") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.OUTCOME_SINGLE_CLASS.title");
        message = tKey("utils.error_recovery.codes.OUTCOME_SINGLE_CLASS.message");
        hint = tKey("utils.error_recovery.codes.OUTCOME_SINGLE_CLASS.hint");
        actions.push(
            makeAction("focus_outcome", tKey("utils.error_recovery.actions.focus_outcome"), "primary", "el-icon-edit", true, null)
        );
    } else if (code === "OUTCOME_TOO_MANY_CLASSES") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.OUTCOME_TOO_MANY_CLASSES.title");
        message = tKey("utils.error_recovery.codes.OUTCOME_TOO_MANY_CLASSES.message");
        hint = tKey("utils.error_recovery.codes.OUTCOME_TOO_MANY_CLASSES.hint");
        actions.push(
            makeAction(
                "apply_suggested_fix",
                tKey("utils.error_recovery.actions.switch_to_regression"),
                "primary",
                "el-icon-magic-stick",
                true,
                { outcomeMode: "regression" }
            )
        );
        actions.push(
            makeAction("focus_outcome", tKey("utils.error_recovery.actions.focus_outcome"), "default", "el-icon-edit", false, null)
        );
    } else if (code === "OUTCOME_RARE_CLASS_UNSPLITABLE") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.OUTCOME_RARE_CLASS_UNSPLITABLE.title");
        message = tKey("utils.error_recovery.codes.OUTCOME_RARE_CLASS_UNSPLITABLE.message");
        hint = tKey("utils.error_recovery.codes.OUTCOME_RARE_CLASS_UNSPLITABLE.hint");
        actions.push(
            makeAction(
                "apply_suggested_fix",
                tKey("utils.error_recovery.actions.reduce_cv_folds"),
                "primary",
                "el-icon-magic-stick",
                true,
                { cvConfig: { method: "cv", folds: 3, repeats: 1 } }
            )
        );
        actions.push(
            makeAction("focus_outcome", tKey("utils.error_recovery.actions.focus_outcome"), "default", "el-icon-edit", false, null)
        );
    } else if (code === "GROUP_OUTCOME_CONFOUNDED") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.GROUP_OUTCOME_CONFOUNDED.title");
        message = tKey("utils.error_recovery.codes.GROUP_OUTCOME_CONFOUNDED.message");
        hint = tKey("utils.error_recovery.codes.GROUP_OUTCOME_CONFOUNDED.hint");
        actions.push(
            makeAction(
                "apply_suggested_fix",
                tKey("utils.error_recovery.actions.clear_group_column"),
                "primary",
                "el-icon-magic-stick",
                true,
                { groupColumn: [] }
            )
        );
        actions.push(
            makeAction("focus_outcome", tKey("utils.error_recovery.actions.focus_outcome"), "default", "el-icon-edit", false, null)
        );
    } else if (code === "NO_VALID_PREDICTORS") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.NO_VALID_PREDICTORS.title");
        message = tKey("utils.error_recovery.codes.NO_VALID_PREDICTORS.message");
        hint = tKey("utils.error_recovery.codes.NO_VALID_PREDICTORS.hint");
        actions.push(
            makeAction(
                "apply_suggested_fix",
                tKey("utils.error_recovery.actions.reset_predictor_filters"),
                "primary",
                "el-icon-magic-stick",
                true,
                { clearExcludeFeatures: true, filterFeatures: true }
            )
        );
        actions.push(
            makeAction("focus_outcome", tKey("utils.error_recovery.actions.focus_outcome"), "default", "el-icon-edit", false, null)
        );
    } else if (code === "WIDE_MATRIX_CORR_CAP" || code === "TOO_MANY_FEATURES") {
        severity = "warning";
        var capCount = parsePositiveIntSafe(ctx.capTopFeatures) || DEFAULT_TOP_VARIANCE_CAP;
        if (code === "WIDE_MATRIX_CORR_CAP") {
            title = tKey("utils.error_recovery.codes.WIDE_MATRIX_CORR_CAP.title");
            message = tKey("utils.error_recovery.codes.WIDE_MATRIX_CORR_CAP.message");
            hint = tKey("utils.error_recovery.codes.WIDE_MATRIX_CORR_CAP.hint");
        } else {
            title = tKey("utils.error_recovery.codes.TOO_MANY_FEATURES.title");
            message = tKey("utils.error_recovery.codes.TOO_MANY_FEATURES.message");
            hint = tKey("utils.error_recovery.codes.TOO_MANY_FEATURES.hint");
        }
        actions.push(
            makeAction(
                "apply_top_variance_cap",
                tKey("utils.error_recovery.actions.apply_top_variance_cap", { count: capCount }),
                "primary",
                "el-icon-s-operation",
                true,
                { capTopFeatures: capCount }
            )
        );
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "default", "el-icon-refresh-right", false, null));
        }
    } else if (code === "PERPLEXITY_TOO_LARGE" || code === "NEIGHBORS_TOO_LARGE") {
        severity = "warning";
        var safeVal = computeSafeEmbeddingParam(ctx, extracted);
        var isPerplexity = code === "PERPLEXITY_TOO_LARGE";
        if (isPerplexity) {
            title = tKey("utils.error_recovery.codes.PERPLEXITY_TOO_LARGE.title");
            message = tKey("utils.error_recovery.codes.PERPLEXITY_TOO_LARGE.message");
            hint = tKey("utils.error_recovery.codes.PERPLEXITY_TOO_LARGE.hint", { value: safeVal });
        } else {
            title = tKey("utils.error_recovery.codes.NEIGHBORS_TOO_LARGE.title");
            message = tKey("utils.error_recovery.codes.NEIGHBORS_TOO_LARGE.message");
            hint = tKey("utils.error_recovery.codes.NEIGHBORS_TOO_LARGE.hint", { value: safeVal });
        }
        var embedFixLabel = isPerplexity
            ? tKey("utils.error_recovery.actions.fix_perplexity", { value: safeVal })
            : tKey("utils.error_recovery.actions.fix_neighbors", { value: safeVal });
        actions.push(
            makeAction(
                "fix_embedding_params",
                embedFixLabel,
                "primary",
                "el-icon-magic-stick",
                true,
                isPerplexity
                    ? { perplexity: safeVal, autoTune: false, safeValue: safeVal }
                    : { n_neighbors: safeVal, knn_clusters: safeVal, autoTune: false, safeValue: safeVal }
            )
        );
    } else if (code === "FEATURE_NA" || code === "UNSUPPORTED") {
        severity = "warning";
        if (code === "FEATURE_NA") {
            title = tKey("utils.error_recovery.codes.FEATURE_NA.title");
            message = tKey("utils.error_recovery.codes.FEATURE_NA.message");
            hint = tKey("utils.error_recovery.codes.FEATURE_NA.hint");
        } else {
            title = tKey("utils.error_recovery.codes.UNSUPPORTED.title");
            message = tKey("utils.error_recovery.codes.UNSUPPORTED.message");
            hint = tKey("utils.error_recovery.codes.UNSUPPORTED.hint");
        }
        actions.push(
            makeAction(
                "apply_median_impute",
                tKey("utils.error_recovery.actions.apply_median_impute"),
                "primary",
                "el-icon-magic-stick",
                true,
                { addPreProcess: ["medianImpute"] }
            )
        );
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "default", "el-icon-refresh-right", false, null));
        }
    } else if (code === "ZERO_VARIANCE") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.ZERO_VARIANCE.title");
        message = tKey("utils.error_recovery.codes.ZERO_VARIANCE.message");
        hint = tKey("utils.error_recovery.codes.ZERO_VARIANCE.hint");
        actions.push(
            makeAction(
                "apply_nzv",
                tKey("utils.error_recovery.actions.apply_nzv"),
                "primary",
                "el-icon-magic-stick",
                true,
                { addPreProcess: ["nzv"] }
            )
        );
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "default", "el-icon-refresh-right", false, null));
        }
    } else if (code === "TIMEOUT") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.TIMEOUT.title");
        message = tKey("utils.error_recovery.codes.TIMEOUT.message");
        hint = tKey("utils.error_recovery.codes.TIMEOUT.hint");
        actions.push(
            makeAction(
                "increase_time_limit",
                tKey("utils.error_recovery.actions.increase_time_limit"),
                "primary",
                "el-icon-time",
                true,
                { timeLimitMultiplier: 2 }
            )
        );
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "default", "el-icon-refresh-right", false, null));
        }
    } else if (code === "CLIENT_ABORTED") {
        severity = "info";
        title = tKey("utils.error_recovery.codes.CLIENT_ABORTED.title");
        message = tKey("utils.error_recovery.codes.CLIENT_ABORTED.message");
        hint = tKey("utils.error_recovery.codes.CLIENT_ABORTED.hint");
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "primary", "el-icon-refresh-right", true, null));
        }
    } else if (code === "RATE_LIMITED") {
        severity = "warning";
        title = tKey("utils.error_recovery.codes.RATE_LIMITED.title");
        message = tKey("globals.errors.codes.RATE_LIMITED", null, extracted.message);
        hint = tKey("utils.error_recovery.codes.RATE_LIMITED.hint");
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "primary", "el-icon-refresh-right", true, null));
        }
    } else if (code === "NETWORK_UNREACHABLE") {
        severity = "error";
        title = tKey("utils.error_recovery.codes.NETWORK_UNREACHABLE.title");
        message = tKey("utils.core.request.unreachable");
        hint = tKey("utils.error_recovery.codes.NETWORK_UNREACHABLE.hint");
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "primary", "el-icon-refresh-right", true, null));
        }
    } else if (code === "WORKER_CRASH") {
        severity = "error";
        title = tKey("utils.error_recovery.codes.WORKER_CRASH.title");
        message = tKey("utils.error_recovery.codes.WORKER_CRASH.message");
        hint = tKey("utils.error_recovery.codes.WORKER_CRASH.hint");
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "primary", "el-icon-refresh-right", true, null));
        }
        if (allowAskAssistant) {
            actions.push(
                makeAction("ask_assistant", tKey("utils.error_recovery.actions.ask_assistant"), "default", "el-icon-chat-dot-round", false, null)
            );
        }
    } else {
        severity = "error";
        title = tKey("utils.error_recovery.codes.UNKNOWN.title");
        message = !extracted.isGenericHttpMessage && extracted.message
            ? extracted.message
            : tKey("utils.error_recovery.codes.UNKNOWN.message");
        hint = tKey("utils.error_recovery.codes.UNKNOWN.hint");
        if (allowRetry) {
            actions.push(makeAction("retry", tKey("globals.common.retry"), "primary", "el-icon-refresh-right", true, null));
        }
        if (allowAskAssistant) {
            actions.push(
                makeAction("ask_assistant", tKey("utils.error_recovery.actions.ask_assistant"), "default", "el-icon-chat-dot-round", false, null)
            );
        }
    }

    var rawDetail = extracted.rawDetail && extracted.rawDetail !== message ? extracted.rawDetail : "";

    return {
        code: code,
        severity: severity,
        title: title,
        message: message,
        hint: hint,
        rawDetail: rawDetail,
        status: extracted.status,
        actions: actions,
    };
}

export function dispatchRecoveryAskAssistant(descriptor, context) {
    var desc = isPlainObject(descriptor) ? descriptor : {};
    var ctx = isPlainObject(context) ? context : {};
    var code = desc.code || "UNKNOWN";
    var msg = desc.message || desc.title || "";
    var detail = desc.rawDetail || "";
    var prompt = detail
        ? tKey("utils.error_recovery.assistant_prompt_with_detail", {
              code: code,
              message: msg,
              detail: detail.slice(0, 600),
          })
        : tKey("utils.error_recovery.assistant_prompt", {
              code: code,
              message: msg,
          });

    var snapshot = {
        errorCode: code,
        status: desc.status || 0,
        message: msg,
        hint: desc.hint || "",
    };
    if (detail) {
        snapshot.rawDetail = detail.slice(0, 800);
    }
    if (ctx.view || ctx.surface) {
        snapshot.surface = String(ctx.view || ctx.surface).slice(0, 80);
    }
    if (ctx.queueID || ctx.queueId) {
        snapshot.queueId = ctx.queueID || ctx.queueId;
    }
    if (ctx.fileId) {
        snapshot.fileId = ctx.fileId;
    }

    return requestAskAssistant({
        prompt: prompt,
        autoSend: false,
        contextKey: "recovery_error",
        contextSnapshot: snapshot,
    });
}
