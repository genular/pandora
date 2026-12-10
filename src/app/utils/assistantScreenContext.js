/**
 * Universal live workspace context registry, passive analytics payload compactor,
 * on-demand visible plot vision capture, and decoupled "Ask AI" handoff bus.
 *
 * Strictly Babel-6 / ES5-compatible (no optional chaining, nullish coalescing,
 * object spread, async/await, or Promise.prototype.finally).
 * NEVER imports `echarts`, `xlsx`, `axios`, or Vuex to keep vendor bundles slim.
 */
import { getSessionState } from "@/utils/closedLoopSession";

var MAX_RING_ENTRIES = 3;
var MAX_ENTRY_CHARS = 4500;
var MAX_PARAMS_CHARS = 600;
var MAX_PARAMS_KEYS = 16;
var MAX_CUSTOM_SNAPSHOT_CHARS = 2500;
var MAX_CUSTOM_SNAPSHOT_KEYS = 8;
var MAX_CONTEXT_CHARS = 11500;
var MAX_COMPACT_DEPTH = 5;
var MAX_OBJECT_KEYS = 30;
var MAX_EIG_ROWS = 15;
var MAX_VISIBLE_PLOTS = 12;
var MAX_PNG_DATA_URL_CHARS = 950000;
var MAX_PASTED_IMAGE_BYTES = 12 * 1024 * 1024;
var DEFAULT_MAX_DIM = 1280;
var THUMB_MAX_DIM = 180;
var OVERLAP_TOLERANCE_PX = 12;
var MIN_PLOT_WIDTH = 160;
var MIN_PLOT_HEIGHT = 120;

var INCLUDE_PATH_PATTERNS = [
    "/plots/",
    "/queue/exploration/",
    "/backend/models/",
    "/backend/queue/",
];

var IGNORE_PATH_PATTERNS = [
    "/plots/status/",
    "/render-options",
    "/getavaliablecolumns",
    "/getavailablecolumns",
    "/model-interpretation/samples",
    "/backend/queue/list",
    "/download",
    "/get-temp-file-path",
    "/export-csv",
    "/assistant/",
    "/authenticate",
    "/user/",
    "/api-keys",
    "/logs",
];

var LABEL_RULES = [
    { match: "longitudinal/preview", label: "Longitudinal delta & trajectories" },
    { match: "batch/variance-audit", label: "Batch & variance audit (PVCA)" },
    { match: "confounder-audit", label: "Confounder independence audit" },
    { match: "learning-curve", label: "Learning-curve sample-size forecast" },
    { match: "regime-advice", label: "Regime algorithm advisor" },
    { match: "/telemetry", label: "Live queue telemetry" },
    { match: "pcaanalysis", label: "PCA eigenvalues & loadings" },
    { match: "tsne", label: "t-SNE embedding" },
    { match: "umap", label: "UMAP embedding" },
    { match: "overview", label: "Dataset overview" },
    { match: "correlation", label: "Correlation matrix" },
    { match: "clustering", label: "Clustering" },
    { match: "heatmap", label: "Heatmap" },
    { match: "model-summary", label: "ROC / Model summary" },
    { match: "model-interpretation", label: "Model interpretation (IML)" },
    { match: "variable-importance/consensus", label: "Consensus importance" },
    { match: "variableimportance", label: "Variable importance" },
    { match: "variable-importance", label: "Variable importance" },
    { match: "permutation-chance", label: "Permutation chance test" },
    { match: "predict-cohort", label: "External cohort prediction" },
    { match: "cohort/inspect", label: "Lasso cohort inspection" },
    { match: "stats/", label: "Model stats comparison" },
    { match: "distribution", label: "Feature distribution" },
    { match: "manuscript", label: "Manuscript summary" },
];

var GENERIC_SEGMENTS = {
    plots: true,
    editing: true,
    exploration: true,
    backend: true,
    queue: true,
    api: true,
    index: true,
    "render-plot": true,
    render: true,
    list: true,
    details: true,
    get: true,
    run: true,
};

var DROP_KEY_RE = /(svg|png|jpg|jpeg|webp|image|img|base64|binary|rdata|pdf|blob|html|token|secret|password|api_?key|authorization|cookie|saveObjectHash|saveDatasetHash)$/i;
var BASE64_LIKE_RE = /^[A-Za-z0-9+\/_=-]{120,}$/;
var EMBEDDED_BASE64_RE = /[A-Za-z0-9+\/_=-]{120,}/;
var DATA_OR_SVG_START_RE = /^(?:data:image\/|<svg|<\?xml)/i;
var SCATTER_KEY_RE = /^(?:x|y|z|points|coords|coordinates|samples|sample_ids|row_ids|ind|individuals|labels|ids|residuals|predictions|predicted|probabilities|donors|volcanoPoints|curveGrid|cells|values|rowIndices|sampleLabels|pcaBefore|pcaAfter|histogram)$/i;
var EIG_KEY_RE = /^(?:eig|eigenvalues)$/i;
var SENSITIVE_ROUTE_RE = /\/(?:authenticate|login|register|reset|settings|admin|api-keys)/i;
var VISUAL_PLOT_PROMPT_RE = /\b(?:(?:this|the|attached|visible|current)\s+)?(?:plot|plots|chart|charts|graph|graphs|figure|figures|scree|biplot|heatmap|dendrogram|scatter|roc curve|pr curve|pdp|ice curve|boxplot|violin|histogram|barplot|diagram)\b|looks like|on (?:my |the )?screen|what am i looking at/i;
var CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g;
var CONTEXT_TAG_RE = /<\/?(?:workspace_context|tool_result)\b[^>]*>/gi;
var ICON_CLASS_RE = /(?:^|\s)(?:svg-icon|el-icon(?:-[^\s]+)?|fa|fas|far|fab|fal|fad|v-icon)(?:\s|$)/;
var TRIVIAL_LABEL_RE = /^(?:plot|chart|graph|figure|image|img|canvas|svg|preview|untitled)$/i;
var SKIP_TEXT_TAGS = {
    INPUT: true,
    TEXTAREA: true,
    SELECT: true,
    OPTION: true,
    SCRIPT: true,
    STYLE: true,
    SVG: true,
    NOSCRIPT: true,
    TEMPLATE: true,
};
var ALLOWED_IMAGE_MIME = {
    "image/png": true,
    "image/jpeg": true,
    "image/webp": true,
};
var GROUP_FIELD_NAMES = ["group", "class", "cluster", "label", "outcome", "category"];

var PRIORITY_ANALYTICS_KEYS = [
    "details",
    "eig",
    "eigenvalues",
    "top_var_loadings",
    "kmo",
    "bartlett",
    "pca",
    "summary",
    "metrics",
    "auc",
    "auroc",
    "ci",
    "cutoffs",
    "confusion",
    "confusion_matrix",
    "consensus",
    "pareto",
    "permutation",
    "p_value",
    "fdr",
    "importance",
    "top_features",
    "groups",
    "clusters",
    "silhouette",
    "stats",
    "columns",
    "message",
];

var PRIORITY_RANK = Object.create(null);
(function initPriorityRank() {
    for (var i = 0; i < PRIORITY_ANALYTICS_KEYS.length; i++) {
        PRIORITY_RANK[PRIORITY_ANALYTICS_KEYS[i]] = i;
    }
})();

var _recentAnalytics = [];
var _customSnapshots = Object.create(null);
var _customSnapshotOrder = [];
var _contextListeners = [];
var _askListeners = [];
var _pendingAsk = null;
var _plotSeq = 0;

function notifyList(list, payload) {
    var snapshot = list.slice();
    for (var i = 0; i < snapshot.length; i++) {
        try {
            snapshot[i](payload);
        } catch (e) {
            // Isolate subscriber failures
        }
    }
}

function addListener(list, fn) {
    if (typeof fn !== "function") {
        return function () {};
    }
    if (list.indexOf(fn) === -1) {
        list.push(fn);
    }
    var active = true;
    return function unsubscribe() {
        if (!active) {
            return;
        }
        active = false;
        var idx = list.indexOf(fn);
        if (idx !== -1) {
            list.splice(idx, 1);
        }
    };
}

function roundNumber(n) {
    if (typeof n !== "number" || !isFinite(n)) {
        return null;
    }
    if (n === 0 || Math.floor(n) === n) {
        return n;
    }
    var abs = Math.abs(n);
    if (abs < 0.0001 || abs >= 1e9) {
        return Number(n.toPrecision(4));
    }
    return Math.round(n * 10000) / 10000;
}

function safeJsonLength(value) {
    try {
        var s = JSON.stringify(value);
        return typeof s === "string" ? s.length : 0;
    } catch (e) {
        return Infinity;
    }
}

function cloneJsonSafe(value) {
    try {
        return JSON.parse(JSON.stringify(value));
    } catch (e) {
        return null;
    }
}

function extractBasename(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var cleaned = raw.replace(CONTROL_CHARS_RE, "").trim();
    if (!cleaned) {
        return "";
    }
    var parts = cleaned.replace(/\\/g, "/").split("/");
    for (var i = parts.length - 1; i >= 0; i--) {
        if (parts[i] && parts[i] !== "." && parts[i] !== "..") {
            return parts[i].trim();
        }
    }
    return "";
}

function extractUrlPath(url) {
    if (typeof url !== "string") {
        return "";
    }
    var stripped = url.trim();
    if (!stripped) {
        return "";
    }
    stripped = stripped.replace(/^https?:\/\/[^/?#]+/i, "");
    var cutIdx = stripped.search(/[?#]/);
    if (cutIdx !== -1) {
        stripped = stripped.slice(0, cutIdx);
    }
    return stripped.replace(/\/{2,}/g, "/");
}

function shouldRecordPath(path) {
    if (!path || typeof path !== "string") {
        return false;
    }
    var lower = path.toLowerCase();
    var normalized = lower.replace(/\/+$/, "");
    if (normalized === "/plots/status") {
        return false;
    }
    var matched = false;
    var i;
    for (i = 0; i < INCLUDE_PATH_PATTERNS.length; i++) {
        if (lower.indexOf(INCLUDE_PATH_PATTERNS[i]) !== -1) {
            matched = true;
            break;
        }
    }
    if (!matched) {
        return false;
    }
    for (i = 0; i < IGNORE_PATH_PATTERNS.length; i++) {
        if (lower.indexOf(IGNORE_PATH_PATTERNS[i]) !== -1) {
            return false;
        }
    }
    return true;
}

function inferAnalyticsLabel(path) {
    var lower = String(path || "").toLowerCase();
    var i;
    for (i = 0; i < LABEL_RULES.length; i++) {
        if (lower.indexOf(LABEL_RULES[i].match) !== -1) {
            return LABEL_RULES[i].label;
        }
    }
    var segments = String(path || "").split("/");
    for (i = segments.length - 1; i >= 0; i--) {
        var seg = segments[i].trim();
        if (!seg || seg.length > 36 || /^\d+$/.test(seg) || BASE64_LIKE_RE.test(seg)) {
            continue;
        }
        if (GENERIC_SEGMENTS[seg.toLowerCase()]) {
            continue;
        }
        var human = seg.replace(/[-_]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
        if (human) {
            return (human.charAt(0).toUpperCase() + human.slice(1)).slice(0, 40);
        }
    }
    return "Analytics snapshot";
}

function getCurrentHashRoute() {
    try {
        if (typeof window === "undefined" || !window.location) {
            return "/";
        }
        var hash = typeof window.location.hash === "string" ? window.location.hash : "";
        if (hash.indexOf("#") === 0) {
            hash = hash.slice(1);
        }
        var qIdx = hash.indexOf("?");
        if (qIdx !== -1) {
            hash = hash.slice(0, qIdx);
        }
        hash = hash.trim();
        if (hash) {
            return hash.charAt(0) === "/" ? hash.slice(0, 200) : ("/" + hash).slice(0, 200);
        }
        var pathname = typeof window.location.pathname === "string" ? window.location.pathname.trim() : "";
        return pathname ? pathname.slice(0, 200) : "/";
    } catch (e) {
        return "/";
    }
}

function cleanStringValue(raw, maxKeep, maxProseTrim) {
    if (typeof raw !== "string") {
        return undefined;
    }
    var trimmed = raw.replace(CONTROL_CHARS_RE, " ").replace(CONTEXT_TAG_RE, "").trim();
    if (trimmed === "") {
        return undefined;
    }
    if (DATA_OR_SVG_START_RE.test(trimmed)) {
        return undefined;
    }
    if (trimmed.indexOf("data:image/") !== -1 || /<svg[\s>]/i.test(trimmed)) {
        return undefined;
    }
    if (BASE64_LIKE_RE.test(trimmed) || EMBEDDED_BASE64_RE.test(trimmed)) {
        return undefined;
    }
    if (trimmed.length <= maxKeep) {
        return trimmed;
    }
    // Trim short plain diagnostic text (whitespace-delimited, non-markup); drop long blobs
    if (trimmed.length <= 600 && /\s/.test(trimmed) && !/<[a-z][a-z0-9-]*[\s>]/i.test(trimmed)) {
        return trimmed.slice(0, maxProseTrim).trim();
    }
    return undefined;
}

function isBinaryLikeObject(val) {
    if (!val || typeof val !== "object") {
        return false;
    }
    var tag = Object.prototype.toString.call(val);
    return (
        tag === "[object Blob]" ||
        tag === "[object File]" ||
        tag === "[object ArrayBuffer]" ||
        tag === "[object DataView]" ||
        (typeof ArrayBuffer !== "undefined" && typeof ArrayBuffer.isView === "function" && ArrayBuffer.isView(val))
    );
}

function isNumericArray(arr) {
    var numCount = 0;
    var checked = 0;
    for (var i = 0; i < arr.length; i++) {
        var item = arr[i];
        if (item === null || typeof item === "undefined") {
            continue;
        }
        checked += 1;
        if (typeof item === "number" && isFinite(item)) {
            numCount += 1;
        } else {
            return false;
        }
    }
    return checked > 0 && numCount === checked;
}

function summarizeNumericArray(arr) {
    var min = Infinity;
    var max = -Infinity;
    var sum = 0;
    var count = 0;
    for (var i = 0; i < arr.length; i++) {
        var n = arr[i];
        if (typeof n === "number" && isFinite(n)) {
            if (n < min) {
                min = n;
            }
            if (n > max) {
                max = n;
            }
            sum += n;
            count += 1;
        }
    }
    if (count === 0) {
        return { _len: arr.length };
    }
    return {
        _len: arr.length,
        min: roundNumber(min),
        max: roundNumber(max),
        mean: roundNumber(sum / count),
    };
}

function extractPointGroupCounts(arr) {
    var chosenField = "";
    var probeLimit = Math.min(arr.length, 10);
    var i;
    var f;
    for (i = 0; i < probeLimit && !chosenField; i++) {
        var sample = arr[i];
        if (!sample || typeof sample !== "object" || Array.isArray(sample)) {
            continue;
        }
        for (f = 0; f < GROUP_FIELD_NAMES.length; f++) {
            var candidate = GROUP_FIELD_NAMES[f];
            var fv = sample[candidate];
            if (typeof fv === "string" || typeof fv === "number" || typeof fv === "boolean") {
                chosenField = candidate;
                break;
            }
        }
    }
    if (!chosenField) {
        return null;
    }
    var counts = Object.create(null);
    var distinct = 0;
    for (i = 0; i < arr.length; i++) {
        var row = arr[i];
        if (!row || typeof row !== "object") {
            continue;
        }
        var rawGroup = row[chosenField];
        if (rawGroup === null || typeof rawGroup === "undefined" || typeof rawGroup === "object") {
            continue;
        }
        var label = String(rawGroup).replace(CONTROL_CHARS_RE, " ").replace(CONTEXT_TAG_RE, "").trim();
        if (!label || label.length > 48 || BASE64_LIKE_RE.test(label)) {
            continue;
        }
        if (!Object.prototype.hasOwnProperty.call(counts, label)) {
            distinct += 1;
            if (distinct > 20) {
                return null;
            }
            counts[label] = 0;
        }
        counts[label] += 1;
    }
    if (distinct === 0 || (arr.length > 20 && distinct >= arr.length)) {
        return null;
    }
    var out = {};
    var keys = Object.keys(counts);
    for (i = 0; i < keys.length; i++) {
        out[keys[i]] = counts[keys[i]];
    }
    return out;
}

function summarizeScatterArray(arr) {
    var summary = { _count: arr.length };
    var firstNonNull = null;
    var i;
    for (i = 0; i < Math.min(arr.length, 8); i++) {
        if (arr[i] !== null && typeof arr[i] !== "undefined") {
            firstNonNull = arr[i];
            break;
        }
    }
    if (typeof firstNonNull === "number" && isFinite(firstNonNull)) {
        var min = Infinity;
        var max = -Infinity;
        var numCount = 0;
        for (i = 0; i < arr.length; i++) {
            var n = arr[i];
            if (typeof n === "number" && isFinite(n)) {
                if (n < min) {
                    min = n;
                }
                if (n > max) {
                    max = n;
                }
                numCount += 1;
            }
        }
        if (numCount > 0) {
            summary.min = roundNumber(min);
            summary.max = roundNumber(max);
        }
    } else if (firstNonNull && typeof firstNonNull === "object" && !Array.isArray(firstNonNull)) {
        var groupCounts = extractPointGroupCounts(arr);
        if (groupCounts) {
            summary.groups = groupCounts;
        }
    }
    return summary;
}

function sortKeysByAnalyticsPriority(keys) {
    var indexed = [];
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var lower = k.toLowerCase();
        var rank = Object.prototype.hasOwnProperty.call(PRIORITY_RANK, lower) ? PRIORITY_RANK[lower] : 9999;
        indexed.push({ key: k, rank: rank, idx: i });
    }
    indexed.sort(function (a, b) {
        if (a.rank !== b.rank) {
            return a.rank - b.rank;
        }
        return a.idx - b.idx;
    });
    var result = [];
    for (var j = 0; j < indexed.length; j++) {
        result.push(indexed[j].key);
    }
    return result;
}

function compactValueInternal(value, depth, keyName, maxDepth, maxKeys, maxStrKeep, maxStrTrim, seen) {
    if (value === null || typeof value === "undefined") {
        return undefined;
    }
    var t = typeof value;
    if (t === "boolean") {
        return value;
    }
    if (t === "number") {
        var rn = roundNumber(value);
        return rn === null ? undefined : rn;
    }
    if (t === "string") {
        return cleanStringValue(value, maxStrKeep, maxStrTrim);
    }
    if (t !== "object" || isBinaryLikeObject(value)) {
        return undefined;
    }
    if (value instanceof Date) {
        return isFinite(value.getTime()) ? value.toISOString() : undefined;
    }
    if (seen.indexOf(value) !== -1) {
        return undefined;
    }

    var isArr = Array.isArray(value);
    if (isArr) {
        if (value.length === 0) {
            return depth === 0 ? [] : undefined;
        }
        var isEig = typeof keyName === "string" && EIG_KEY_RE.test(keyName);
        if (!isEig && typeof keyName === "string" && SCATTER_KEY_RE.test(keyName) && value.length > 16) {
            return summarizeScatterArray(value);
        }
        if (!isEig && value.length > 24 && isNumericArray(value)) {
            return summarizeNumericArray(value);
        }
        if (depth >= maxDepth) {
            if (isNumericArray(value)) {
                return summarizeNumericArray(value);
            }
            return { _count: value.length };
        }
        seen.push(value);
        var limit = isEig ? Math.min(value.length, MAX_EIG_ROWS) : value.length > 25 ? 20 : value.length;
        var outArr = [];
        for (var i = 0; i < limit; i++) {
            var compactedItem = compactValueInternal(value[i], depth + 1, "", maxDepth, maxKeys, maxStrKeep, maxStrTrim, seen);
            if (typeof compactedItem !== "undefined") {
                outArr.push(compactedItem);
            }
        }
        seen.pop();
        if (outArr.length === 0) {
            return depth === 0 ? [] : undefined;
        }
        if ((isEig && value.length > MAX_EIG_ROWS) || (!isEig && value.length > 25)) {
            outArr.push({ _truncated_total: value.length });
        }
        return outArr;
    }

    if (depth >= maxDepth) {
        return undefined;
    }

    seen.push(value);
    var orderedKeys = sortKeysByAnalyticsPriority(Object.keys(value));
    var outObj = {};
    var kept = 0;
    for (var k = 0; k < orderedKeys.length && kept < maxKeys; k++) {
        var key = orderedKeys[k];
        if (!key || DROP_KEY_RE.test(key)) {
            continue;
        }
        if (depth === 0 && (key === "success" || key === "status") && value[key] === true) {
            continue;
        }
        var child = compactValueInternal(value[key], depth + 1, key, maxDepth, maxKeys, maxStrKeep, maxStrTrim, seen);
        if (typeof child === "undefined") {
            continue;
        }
        outObj[key] = child;
        kept += 1;
    }
    seen.pop();

    if (kept === 0) {
        return depth === 0 ? {} : undefined;
    }
    return outObj;
}

/**
 * Recursively compact an analytics API payload, dropping binary/image/secret fields
 * and summarizing bulk scatter/numeric arrays while keeping structured stats intact.
 * @param {*} value
 * @param {number} [depth]
 * @param {string} [keyName]
 * @returns {*}
 */
export function compactAnalyticsPayload(value, depth, keyName) {
    var startDepth = typeof depth === "number" && isFinite(depth) && depth >= 0 ? Math.floor(depth) : 0;
    var key = typeof keyName === "string" ? keyName : "";
    return compactValueInternal(value, startDepth, key, MAX_COMPACT_DEPTH, MAX_OBJECT_KEYS, 240, 200, []);
}

function compactParams(params) {
    if (!params) {
        return null;
    }
    var source = params;
    if (typeof source === "string") {
        var trimmed = source.trim();
        if (!trimmed || trimmed.charAt(0) !== "{") {
            return null;
        }
        try {
            source = JSON.parse(trimmed);
        } catch (e) {
            return null;
        }
    }
    if (!source || typeof source !== "object" || Array.isArray(source) || isBinaryLikeObject(source)) {
        return null;
    }
    var compacted = compactValueInternal(source, 0, "", 3, MAX_PARAMS_KEYS, 100, 100, []);
    if (!compacted || typeof compacted !== "object" || Array.isArray(compacted)) {
        return null;
    }
    var keys = Object.keys(compacted);
    while (keys.length > 0 && safeJsonLength(compacted) > MAX_PARAMS_CHARS) {
        var dropKey = keys.pop();
        delete compacted[dropKey];
    }
    return keys.length > 0 ? compacted : null;
}

function shrinkObjectToBudget(obj, maxChars) {
    if (!obj || typeof obj !== "object") {
        return obj;
    }
    if (safeJsonLength(obj) <= maxChars) {
        return obj;
    }
    if (Array.isArray(obj)) {
        var arr = obj.slice();
        while (arr.length > 1 && safeJsonLength(arr) > maxChars) {
            arr.pop();
        }
        return safeJsonLength(arr) <= maxChars ? arr : null;
    }
    var keys = sortKeysByAnalyticsPriority(Object.keys(obj));
    // Drop lowest-priority tail keys first
    while (keys.length > 1 && safeJsonLength(obj) > maxChars) {
        var lastKey = keys.pop();
        delete obj[lastKey];
    }
    if (safeJsonLength(obj) <= maxChars) {
        return obj;
    }
    // Still over budget with a single remaining priority key: shrink its child
    if (keys.length === 1) {
        var onlyKey = keys[0];
        var childBudget = Math.max(80, maxChars - onlyKey.length - 12);
        var shrunk = shrinkObjectToBudget(obj[onlyKey], childBudget);
        if (shrunk && (typeof shrunk !== "object" || Object.keys(shrunk).length > 0)) {
            obj[onlyKey] = shrunk;
            if (safeJsonLength(obj) <= maxChars) {
                return obj;
            }
        }
        delete obj[onlyKey];
    }
    return null;
}

function toWireAnalyticsEntry(entry) {
    var wire = {
        label: entry.label,
        tab: entry.tab,
        endpoint: entry.endpoint,
        route: entry.route,
        captured_at: entry.captured_at,
        stats: cloneJsonSafe(entry.stats),
    };
    if (entry.params && Object.keys(entry.params).length > 0) {
        wire.params = cloneJsonSafe(entry.params);
    }
    return wire;
}

function fitAnalyticsEntry(entry, maxChars) {
    if (safeJsonLength(toWireAnalyticsEntry(entry)) <= maxChars) {
        return true;
    }
    if (entry.params) {
        delete entry.params;
        if (safeJsonLength(toWireAnalyticsEntry(entry)) <= maxChars) {
            return true;
        }
    }
    var overhead = safeJsonLength({
        label: entry.label,
        tab: entry.tab,
        endpoint: entry.endpoint,
        route: entry.route,
        captured_at: entry.captured_at,
        stats: {},
    });
    var statsBudget = maxChars - overhead - 8;
    if (statsBudget < 80) {
        return false;
    }
    var shrunk = shrinkObjectToBudget(entry.stats, statsBudget);
    if (!shrunk || (typeof shrunk === "object" && Object.keys(shrunk).length === 0)) {
        return false;
    }
    entry.stats = shrunk;
    return safeJsonLength(toWireAnalyticsEntry(entry)) <= maxChars;
}

/**
 * Passively tap and record compacted analytics JSON responses in an in-memory ring buffer.
 * @param {string} url
 * @param {*} params
 * @param {*} responseData
 */
export function recordAnalyticsResponse(url, params, responseData) {
    var path = extractUrlPath(url);
    if (!shouldRecordPath(path)) {
        return;
    }
    if (!responseData || typeof responseData !== "object" || isBinaryLikeObject(responseData)) {
        return;
    }
    if (responseData.success === false) {
        return;
    }
    var stats = compactAnalyticsPayload(responseData, 0, "");
    if (!stats || typeof stats !== "object" || Object.keys(stats).length === 0) {
        return;
    }
    var label = inferAnalyticsLabel(path);
    var route = getCurrentHashRoute();
    var dedupeKey = label + "|" + route;
    var nowMs = Date.now();
    var entry = {
        key: dedupeKey,
        label: label,
        tab: label,
        endpoint: path.slice(0, 140),
        route: route,
        captured_at: new Date(nowMs).toISOString(),
        capturedAt: nowMs,
        stats: stats,
    };
    var cleanedParams = compactParams(params);
    if (cleanedParams) {
        entry.params = cleanedParams;
    }
    if (!fitAnalyticsEntry(entry, MAX_ENTRY_CHARS)) {
        return;
    }

    for (var i = _recentAnalytics.length - 1; i >= 0; i--) {
        if (_recentAnalytics[i].key === dedupeKey) {
            _recentAnalytics.splice(i, 1);
        }
    }
    _recentAnalytics.unshift(entry);
    if (_recentAnalytics.length > MAX_RING_ENTRIES) {
        _recentAnalytics.length = MAX_RING_ENTRIES;
    }
    notifyList(_contextListeners, getRecentAnalyticsSummary());
}

/**
 * Store a custom compacted client-side context snapshot keyed by a non-empty string.
 * @param {string} key
 * @param {*} snapshot
 */
export function publishAssistantContext(key, snapshot) {
    if (typeof key !== "string" || key.trim() === "") {
        return;
    }
    var cleanKey = key.replace(CONTROL_CHARS_RE, "").trim().slice(0, 64);
    if (!cleanKey) {
        return;
    }
    if (snapshot === null || typeof snapshot === "undefined") {
        clearAssistantContext(cleanKey);
        return;
    }
    var compacted = compactAnalyticsPayload(snapshot, 0, cleanKey);
    if (typeof compacted === "undefined") {
        return;
    }
    if (typeof compacted === "object" && compacted !== null) {
        compacted = shrinkObjectToBudget(compacted, MAX_CUSTOM_SNAPSHOT_CHARS);
        if (!compacted || Object.keys(compacted).length === 0) {
            return;
        }
    } else if (safeJsonLength(compacted) > MAX_CUSTOM_SNAPSHOT_CHARS) {
        return;
    }
    var existingIdx = _customSnapshotOrder.indexOf(cleanKey);
    if (existingIdx !== -1) {
        _customSnapshotOrder.splice(existingIdx, 1);
    }
    _customSnapshots[cleanKey] = compacted;
    _customSnapshotOrder.push(cleanKey);
    while (_customSnapshotOrder.length > MAX_CUSTOM_SNAPSHOT_KEYS) {
        var oldest = _customSnapshotOrder.shift();
        delete _customSnapshots[oldest];
    }
    notifyList(_contextListeners, getRecentAnalyticsSummary());
}

/**
 * Clear a single published snapshot key, or reset all captured context on logout.
 * @param {string} [key]
 */
export function clearAssistantContext(key) {
    if (typeof key === "string" && key.trim() !== "") {
        var cleanKey = key.trim();
        if (Object.prototype.hasOwnProperty.call(_customSnapshots, cleanKey)) {
            delete _customSnapshots[cleanKey];
            var idx = _customSnapshotOrder.indexOf(cleanKey);
            if (idx !== -1) {
                _customSnapshotOrder.splice(idx, 1);
            }
            notifyList(_contextListeners, getRecentAnalyticsSummary());
        }
        return;
    }
    _recentAnalytics = [];
    _customSnapshots = Object.create(null);
    _customSnapshotOrder = [];
    _pendingAsk = null;
    notifyList(_contextListeners, []);
}

/**
 * Return lightweight summary entries for UI Context popover badges/chips.
 * @returns {Array<{ key: string, label: string, endpoint: string, route: string, capturedAt: number }>}
 */
export function getRecentAnalyticsSummary() {
    var out = [];
    for (var i = 0; i < _recentAnalytics.length; i++) {
        var item = _recentAnalytics[i];
        out.push({
            key: item.key,
            label: item.label,
            endpoint: item.endpoint,
            route: item.route,
            capturedAt: item.capturedAt,
        });
    }
    return out;
}

/**
 * Subscribe to context registry changes. Returns an idempotent unsubscribe function.
 * @param {Function} listener
 * @returns {Function}
 */
export function subscribeAssistantContext(listener) {
    return addListener(_contextListeners, listener);
}

function normalizeOutcomeText(raw) {
    if (!raw) {
        return "";
    }
    if (typeof raw === "string") {
        return raw.trim();
    }
    if (Array.isArray(raw)) {
        var names = [];
        for (var i = 0; i < raw.length && names.length < 5; i++) {
            var part = normalizeOutcomeText(raw[i]);
            if (part && names.indexOf(part) === -1) {
                names.push(part);
            }
        }
        return names.join(", ");
    }
    if (typeof raw === "object") {
        var candidate = raw.original || raw.label || raw.name || raw.remapped || "";
        return typeof candidate === "string" ? candidate.trim() : "";
    }
    return "";
}

function extractCompactClosedLoop() {
    var state = null;
    try {
        state = getSessionState();
    } catch (e) {
        return null;
    }
    if (!state || typeof state !== "object") {
        return null;
    }
    var out = {};
    var d = state.discovery;
    if (d && typeof d === "object") {
        if (d.fileId !== null && typeof d.fileId !== "undefined" && String(d.fileId).trim() !== "") {
            out.dataset_id = d.fileId;
        }
        var discName = extractBasename(d.fileName || "");
        if (discName) {
            out.dataset_name = discName.slice(0, 120);
        }
        if (typeof d.method === "string" && d.method.trim() !== "") {
            out.discovery_method = d.method.trim().slice(0, 40);
        }
        if (typeof d.cohortACount === "number" && d.cohortACount > 0) {
            out.subgroup_label = (typeof d.cohortALabel === "string" && d.cohortALabel.trim() ? d.cohortALabel.trim() : "Cohort A").slice(0, 64);
            out.subgroup_count = Math.round(d.cohortACount);
            if (typeof d.cohortBCount === "number" && d.cohortBCount > 0) {
                out.comparator_label = (typeof d.cohortBLabel === "string" && d.cohortBLabel.trim() ? d.cohortBLabel.trim() : "Rest").slice(0, 64);
                out.comparator_count = Math.round(d.cohortBCount);
            }
        }
    }
    var t = state.training;
    if (t && typeof t === "object") {
        if (t.queueId !== null && typeof t.queueId !== "undefined" && String(t.queueId).trim() !== "") {
            out.training_queue_id = t.queueId;
        }
        if (!out.dataset_name && t.derivedFileName) {
            out.dataset_name = extractBasename(t.derivedFileName).slice(0, 120);
        }
        if (!out.dataset_id && t.derivedFileId !== null && typeof t.derivedFileId !== "undefined" && String(t.derivedFileId).trim() !== "") {
            out.dataset_id = t.derivedFileId;
        }
        if (typeof t.outcomeColumn === "string" && t.outcomeColumn.trim() !== "") {
            out.training_outcome = t.outcomeColumn.trim().slice(0, 80);
        }
        if (Array.isArray(t.modelIds) && t.modelIds.length > 0) {
            out.training_model_count = t.modelIds.length;
        }
    }
    var ex = state.exploration;
    if (ex && typeof ex === "object") {
        if (ex.queueId !== null && typeof ex.queueId !== "undefined" && String(ex.queueId).trim() !== "") {
            out.exploration_queue_id = ex.queueId;
        }
        if (ex.resampleId !== null && typeof ex.resampleId !== "undefined" && String(ex.resampleId).trim() !== "") {
            out.exploration_resample_id = ex.resampleId;
        }
        if (Array.isArray(ex.selectedModelIds) && ex.selectedModelIds.length > 0) {
            out.selected_model_count = ex.selectedModelIds.length;
        }
        if (ex.cvBestMetricValue !== null && typeof ex.cvBestMetricValue === "number" && isFinite(ex.cvBestMetricValue)) {
            out.cv_best_metric = typeof ex.cvBestMetricName === "string" && ex.cvBestMetricName ? ex.cvBestMetricName.slice(0, 48) : "score";
            out.cv_best_value = roundNumber(ex.cvBestMetricValue);
        }
        if (Array.isArray(ex.topFeatures) && ex.topFeatures.length > 0) {
            var feats = [];
            for (var i = 0; i < ex.topFeatures.length && feats.length < 8; i++) {
                var item = ex.topFeatures[i];
                var fname = typeof item === "string" ? item : item && (item.original || item.name || item.feature);
                if (typeof fname === "string" && fname.trim() !== "") {
                    feats.push(fname.trim().slice(0, 64));
                }
            }
            if (feats.length > 0) {
                out.top_features = feats;
            }
        }
    }
    var v = state.validation;
    if (v && typeof v === "object") {
        var valOut = {};
        var targetBase = extractBasename(v.targetFileName || "");
        if (targetBase) {
            valOut.target_file = targetBase.slice(0, 120);
        }
        if (typeof v.totalRows === "number" && v.totalRows > 0) {
            valOut.total_rows = Math.round(v.totalRows);
        }
        if (typeof v.matchPct === "number" && isFinite(v.matchPct)) {
            valOut.match_pct = roundNumber(v.matchPct);
        }
        if (typeof v.ensembleAuroc === "number" && isFinite(v.ensembleAuroc)) {
            valOut.ensemble_auroc = roundNumber(v.ensembleAuroc);
        }
        if (typeof v.accuracy === "number" && isFinite(v.accuracy)) {
            valOut.accuracy = roundNumber(v.accuracy);
        }
        if (typeof v.balancedAccuracy === "number" && isFinite(v.balancedAccuracy)) {
            valOut.balanced_accuracy = roundNumber(v.balancedAccuracy);
        }
        if (typeof v.brierScore === "number" && isFinite(v.brierScore)) {
            valOut.brier_score = roundNumber(v.brierScore);
        }
        if (typeof v.ece === "number" && isFinite(v.ece)) {
            valOut.ece = roundNumber(v.ece);
        }
        if (typeof v.oodPct === "number" && isFinite(v.oodPct)) {
            valOut.ood_pct = roundNumber(v.oodPct);
        }
        if (typeof v.driftLevel === "string" && v.driftLevel.trim() !== "") {
            valOut.drift_level = v.driftLevel.trim().slice(0, 32);
        }
        if (Object.keys(valOut).length > 0) {
            out.external_validation = valOut;
        }
    }
    return Object.keys(out).length > 0 ? out : null;
}

function elementMatchesSelector(el, selector) {
    if (!el || el.nodeType !== 1) {
        return false;
    }
    var fn = el.matches || el.msMatchesSelector || el.webkitMatchesSelector;
    if (typeof fn !== "function") {
        return false;
    }
    try {
        return fn.call(el, selector);
    } catch (e) {
        return false;
    }
}

function closestElement(el, selector, stopAt) {
    var node = el;
    while (node && node.nodeType === 1) {
        if (elementMatchesSelector(node, selector)) {
            return node;
        }
        if (node === stopAt) {
            break;
        }
        node = node.parentElement;
    }
    return null;
}

function isSensitiveElement(el, stopAt) {
    return Boolean(closestElement(el, 'input[type="password"], .api-key-value, [data-sensitive]', stopAt));
}

function isDomElementVisible(el, stopAt) {
    if (!el || el.nodeType !== 1) {
        return false;
    }
    if (el.offsetParent === null) {
        return false;
    }
    if (isSensitiveElement(el, stopAt) || closestElement(el, '[aria-hidden="true"]', stopAt)) {
        return false;
    }
    try {
        var style = window.getComputedStyle(el);
        if (!style || style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
            return false;
        }
        var op = parseFloat(style.opacity);
        if (isFinite(op) && op === 0) {
            return false;
        }
        var rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    } catch (e) {
        return false;
    }
}

function collectSafeTextParts(node, parts, charBudget) {
    if (!node || charBudget.len >= charBudget.max) {
        return;
    }
    if (node.nodeType === 3) {
        var txt = String(node.nodeValue || "").replace(CONTROL_CHARS_RE, " ").replace(/\s+/g, " ");
        if (txt.trim() !== "") {
            parts.push(txt.trim());
            charBudget.len += txt.length;
        }
        return;
    }
    if (node.nodeType !== 1) {
        return;
    }
    var tag = node.tagName ? String(node.tagName).toUpperCase() : "";
    if (SKIP_TEXT_TAGS[tag]) {
        return;
    }
    if (elementMatchesSelector(node, '[type="password"], .api-key-value, [data-sensitive], [aria-hidden="true"]')) {
        return;
    }
    if (node.offsetParent === null) {
        return;
    }
    var children = node.childNodes;
    for (var i = 0; i < children.length && charBudget.len < charBudget.max; i++) {
        collectSafeTextParts(children[i], parts, charBudget);
    }
}

function safeElementText(el, maxLen) {
    if (!el || el.nodeType !== 1) {
        return "";
    }
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 48;
    var parts = [];
    collectSafeTextParts(el, parts, { len: 0, max: limit * 2 });
    var joined = parts.join(" ").replace(CONTEXT_TAG_RE, "").replace(/\s+/g, " ").trim();
    if (!joined || DATA_OR_SVG_START_RE.test(joined) || BASE64_LIKE_RE.test(joined) || EMBEDDED_BASE64_RE.test(joined)) {
        return "";
    }
    return joined.length > limit ? joined.slice(0, limit).trim() : joined;
}

function findNearbyHeading(el, stopAt, maxLen) {
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 64;
    var fig = closestElement(el, "figure", stopAt);
    if (fig) {
        var cap = fig.querySelector("figcaption");
        var capText = cap ? safeElementText(cap, limit) : "";
        if (capText) {
            return capText;
        }
    }
    var caption = el.querySelector ? el.querySelector("caption") : null;
    if (caption) {
        var tableCap = safeElementText(caption, limit);
        if (tableCap) {
            return tableCap;
        }
    }
    var cur = el;
    var depth = 0;
    while (cur && cur !== stopAt && depth < 7) {
        var prev = cur.previousElementSibling;
        var prevSteps = 0;
        while (prev && prevSteps < 3) {
            if (elementMatchesSelector(prev, "h2, h3, h4, h5, .card-title, .section-title, .chart-title, .plot-title")) {
                var hText = safeElementText(prev, limit);
                if (hText && !TRIVIAL_LABEL_RE.test(hText)) {
                    return hText;
                }
            }
            var innerHeader = prev.querySelector ? prev.querySelector("h2, h3, h4, h5, .card-title, .chart-title, .plot-title") : null;
            if (innerHeader) {
                var ihText = safeElementText(innerHeader, limit);
                if (ihText && !TRIVIAL_LABEL_RE.test(ihText)) {
                    return ihText;
                }
            }
            prev = prev.previousElementSibling;
            prevSteps += 1;
        }
        var card = elementMatchesSelector(cur, ".el-card") ? cur : null;
        if (card) {
            var cardHeader = card.querySelector(".el-card__header");
            if (cardHeader && !cardHeader.contains(el)) {
                var chText = safeElementText(cardHeader, limit);
                if (chText && !TRIVIAL_LABEL_RE.test(chText)) {
                    return chText;
                }
            }
        }
        cur = cur.parentElement;
        depth += 1;
    }
    return "";
}

function extractElTable(elTable, root) {
    var headerCells = elTable.querySelectorAll(".el-table__header-wrapper thead tr:last-child th");
    var bodyRows = elTable.querySelectorAll(".el-table__body-wrapper tbody tr.el-table__row");
    if (!bodyRows || bodyRows.length === 0) {
        bodyRows = elTable.querySelectorAll(".el-table__body-wrapper tbody tr");
    }
    return buildCompactTableData(elTable, root, headerCells, bodyRows);
}

function extractPlainTable(table, root) {
    var headerCells = table.querySelectorAll("thead tr:last-child th");
    var bodyRows = table.querySelectorAll("tbody tr");
    var skipFirst = false;
    if ((!headerCells || headerCells.length === 0) && bodyRows && bodyRows.length > 0) {
        var firstThs = bodyRows[0].querySelectorAll("th");
        if (firstThs && firstThs.length > 0) {
            headerCells = firstThs;
            skipFirst = true;
        }
    }
    var rowList = [];
    for (var i = skipFirst ? 1 : 0; i < bodyRows.length; i++) {
        rowList.push(bodyRows[i]);
    }
    return buildCompactTableData(table, root, headerCells, rowList);
}

function buildCompactTableData(container, root, headerCells, bodyRows) {
    var colIndices = [];
    var columns = [];
    var i;
    for (i = 0; i < headerCells.length && colIndices.length < 12; i++) {
        var th = headerCells[i];
        if (!th || elementMatchesSelector(th, ".el-table-column--selection, .gutter")) {
            continue;
        }
        var headerText = safeElementText(th, 48);
        if (!headerText && th.querySelector && th.querySelector(".el-checkbox")) {
            continue;
        }
        colIndices.push(i);
        columns.push(headerText || ("Col " + (colIndices.length)));
    }
    var rows = [];
    for (var r = 0; r < bodyRows.length && rows.length < 12; r++) {
        var tr = bodyRows[r];
        if (!isDomElementVisible(tr, root)) {
            continue;
        }
        var cells = tr.querySelectorAll("td");
        if (!cells || cells.length === 0) {
            continue;
        }
        var rowVals = [];
        var hasContent = false;
        if (colIndices.length > 0) {
            for (var c = 0; c < colIndices.length && rowVals.length < 12; c++) {
                var cell = cells[colIndices[c]];
                var cellText = cell ? safeElementText(cell, 48) : "";
                if (cellText) {
                    hasContent = true;
                }
                rowVals.push(cellText);
            }
        } else {
            for (var j = 0; j < cells.length && rowVals.length < 12; j++) {
                var txt = safeElementText(cells[j], 48);
                if (txt) {
                    hasContent = true;
                }
                rowVals.push(txt);
            }
        }
        if (hasContent) {
            rows.push(rowVals);
        }
    }
    if (columns.length < 2 && rows.length === 0) {
        return null;
    }
    if (rows.length === 0) {
        return null;
    }
    var title = findNearbyHeading(container, root, 64);
    if (!title && typeof container.getAttribute === "function") {
        title = String(container.getAttribute("aria-label") || "").trim().slice(0, 64);
    }
    return {
        title: title || "Table",
        columns: columns,
        rows: rows,
    };
}

function extractKpiPair(card) {
    var labelEl = card.querySelector('[class*="label"], [class*="title"], [class*="name"], dt, small, .k');
    var valueEl = card.querySelector('[class*="value"], [class*="val"], [class*="num"], [class*="metric"], [class*="count"], dd, strong, .v');
    var label = labelEl ? safeElementText(labelEl, 48) : "";
    var value = valueEl ? safeElementText(valueEl, 48) : "";
    if (label && value && label !== value) {
        return { label: label, value: value };
    }
    var segs = [];
    var children = card.children;
    for (var i = 0; i < children.length && segs.length < 2; i++) {
        var t = safeElementText(children[i], 48);
        if (t) {
            segs.push(t);
        }
    }
    if (segs.length === 2 && segs[0] !== segs[1]) {
        return { label: segs[0], value: segs[1] };
    }
    return null;
}

function extractVisibleViewDigest() {
    var digest = {};
    if (typeof document === "undefined" || typeof window === "undefined") {
        return digest;
    }
    var root = document.querySelector(".app-main");
    if (!root) {
        return digest;
    }

    // Active sub-tabs (up to 6)
    var tabNodes = root.querySelectorAll(".el-tabs__item.is-active");
    var subtabs = [];
    var i;
    for (i = 0; i < tabNodes.length && subtabs.length < 6; i++) {
        if (!isDomElementVisible(tabNodes[i], root)) {
            continue;
        }
        var tabLabel = safeElementText(tabNodes[i], 48);
        if (tabLabel && subtabs.indexOf(tabLabel) === -1) {
            subtabs.push(tabLabel);
        }
    }
    if (subtabs.length > 0) {
        digest.active_subtabs = subtabs;
    }

    // Visible KPI / metric cards (up to 16)
    var kpiSelector = '.kpi-card, .metric-card, .stat-card, .summary-kpi, [class*="stat-item"], [class*="kpi-item"]';
    var kpiNodes = root.querySelectorAll(kpiSelector);
    var kpis = [];
    var seenKpis = Object.create(null);
    for (i = 0; i < kpiNodes.length && kpis.length < 16; i++) {
        var card = kpiNodes[i];
        if (!isDomElementVisible(card, root)) {
            continue;
        }
        if (card.querySelector(kpiSelector)) {
            continue;
        }
        var pair = extractKpiPair(card);
        if (!pair) {
            continue;
        }
        var kpiKey = pair.label + "|" + pair.value;
        if (!seenKpis[kpiKey]) {
            seenKpis[kpiKey] = true;
            kpis.push(pair);
        }
    }
    if (kpis.length > 0) {
        digest.visible_kpis = kpis;
    }

    // Visible tables (up to 2), handling Element UI split header/body cleanly
    var tableNodes = root.querySelectorAll(".el-table, table");
    var tables = [];
    for (i = 0; i < tableNodes.length && tables.length < 2; i++) {
        var node = tableNodes[i];
        if (!isDomElementVisible(node, root)) {
            continue;
        }
        var isElTable = elementMatchesSelector(node, ".el-table");
        if (!isElTable && closestElement(node.parentElement, ".el-table", root)) {
            continue;
        }
        if (closestElement(node.parentElement, ".el-table__fixed, .el-table__fixed-right", root)) {
            continue;
        }
        var parsedTable = isElTable ? extractElTable(node, root) : extractPlainTable(node, root);
        if (parsedTable) {
            tables.push(parsedTable);
        }
    }
    if (tables.length > 0) {
        digest.visible_tables = tables;
    }

    return digest;
}

function selectRecentAnalyticsForRoute(routePath) {
    if (_recentAnalytics.length === 0) {
        return [];
    }
    var matching = [];
    var others = [];
    var i;
    for (i = 0; i < _recentAnalytics.length; i++) {
        var entry = _recentAnalytics[i];
        if (entry.route === routePath) {
            matching.push(entry);
        } else {
            others.push(entry);
        }
    }
    var ordered = matching.concat(others).slice(0, 2);
    var out = [];
    for (i = 0; i < ordered.length; i++) {
        out.push(toWireAnalyticsEntry(ordered[i]));
    }
    return out;
}

function enforceContextCharLimit(ctx, maxChars) {
    if (safeJsonLength(ctx) <= maxChars) {
        return ctx;
    }
    if (Array.isArray(ctx.visible_tables)) {
        for (var i = 0; i < ctx.visible_tables.length; i++) {
            if (Array.isArray(ctx.visible_tables[i].rows) && ctx.visible_tables[i].rows.length > 6) {
                ctx.visible_tables[i].rows = ctx.visible_tables[i].rows.slice(0, 6);
            }
        }
        if (safeJsonLength(ctx) > maxChars && ctx.visible_tables.length > 1) {
            ctx.visible_tables = ctx.visible_tables.slice(0, 1);
        }
        if (safeJsonLength(ctx) > maxChars) {
            delete ctx.visible_tables;
        }
    }
    if (safeJsonLength(ctx) > maxChars && Array.isArray(ctx.visible_kpis)) {
        if (ctx.visible_kpis.length > 8) {
            ctx.visible_kpis = ctx.visible_kpis.slice(0, 8);
        }
        if (safeJsonLength(ctx) > maxChars) {
            delete ctx.visible_kpis;
        }
    }
    if (safeJsonLength(ctx) > maxChars && Array.isArray(ctx.recent_analytics) && ctx.recent_analytics.length > 1) {
        ctx.recent_analytics = ctx.recent_analytics.slice(0, 1);
    }
    if (safeJsonLength(ctx) > maxChars && ctx.closed_loop) {
        delete ctx.closed_loop;
    }
    if (safeJsonLength(ctx) > maxChars && ctx.published) {
        delete ctx.published;
    }
    if (safeJsonLength(ctx) > maxChars && Array.isArray(ctx.recent_analytics) && ctx.recent_analytics.length === 1) {
        var first = ctx.recent_analytics[0];
        var baseOverhead = safeJsonLength(Object.assign({}, ctx, { recent_analytics: [] }));
        var remain = maxChars - baseOverhead - 8;
        if (remain > 160 && first && first.stats) {
            if (first.params) {
                delete first.params;
            }
            if (safeJsonLength(ctx) > maxChars) {
                var shrunk = shrinkObjectToBudget(first.stats, remain - 140);
                if (shrunk && Object.keys(shrunk).length > 0) {
                    first.stats = shrunk;
                } else {
                    delete ctx.recent_analytics;
                }
            }
        } else {
            delete ctx.recent_analytics;
        }
    }
    if (safeJsonLength(ctx) > maxChars) {
        delete ctx.recent_analytics;
    }
    if (safeJsonLength(ctx) > maxChars) {
        delete ctx.active_subtabs;
    }
    if (safeJsonLength(ctx) > maxChars) {
        delete ctx.dataset_summary;
    }
    return ctx;
}

/**
 * Assemble a bounded (<= 11,500 chars serialized JSON) snapshot of the user's current
 * PANDORA workspace route, Vuex selections, closed-loop state, safe visible DOM digest,
 * and recent passively-captured analytics metrics.
 * @param {object} [vm]
 * @param {object} [options]
 * @returns {object}
 */
export function buildRichWorkspaceContext(vm, options) {
    var opts = options && typeof options === "object" ? options : {};
    var route = vm && vm.$route ? vm.$route : null;
    var routePath = route && typeof route.path === "string" && route.path ? route.path.slice(0, 200) : getCurrentHashRoute();
    var viewTitle = "";
    if (route && route.meta && route.meta.title) {
        var rawTitle = String(route.meta.title);
        if (vm && typeof vm.$te === "function" && typeof vm.$t === "function") {
            try {
                viewTitle = vm.$te("route." + rawTitle) ? String(vm.$t("route." + rawTitle)) : rawTitle;
            } catch (e) {
                viewTitle = rawTitle;
            }
        } else {
            viewTitle = rawTitle;
        }
    } else if (route && route.name) {
        viewTitle = String(route.name);
    } else {
        viewTitle = routePath;
    }

    var getters = vm && vm.$store && vm.$store.getters ? vm.$store.getters : {};
    var lowerPath = routePath.toLowerCase();
    var activeTab = "";
    if (typeof opts.activeTab === "string" && opts.activeTab.trim() !== "") {
        activeTab = opts.activeTab.trim().slice(0, 80);
    } else if (route && route.query && route.query.tab) {
        activeTab = String(route.query.tab).trim().slice(0, 80);
    } else if (
        (lowerPath.indexOf("unsupervised") !== -1 ||
            lowerPath.indexOf("discovery") !== -1 ||
            lowerPath.indexOf("editing") !== -1) &&
        getters.pandoraEditingActiveTabName
    ) {
        activeTab = String(getters.pandoraEditingActiveTabName).trim().slice(0, 80);
    } else if (lowerPath.indexOf("exploration") !== -1 && getters.pandoraExplorationActiveTabName) {
        activeTab = String(getters.pandoraExplorationActiveTabName).trim().slice(0, 80);
    }

    var rawFiles = Array.isArray(getters.selectedFiles) ? getters.selectedFiles : [];
    var selectedFiles = [];
    var i;
    for (i = 0; i < rawFiles.length && selectedFiles.length < 5; i++) {
        var f = rawFiles[i];
        if (!f) {
            continue;
        }
        var baseName =
            typeof f === "string"
                ? extractBasename(f)
                : extractBasename(f.basename || f.display_filename || f.filename || f.name || "");
        if (!baseName) {
            continue;
        }
        var fileEntry = { name: baseName.slice(0, 120) };
        if (typeof f === "object" && f.id !== null && typeof f.id !== "undefined" && String(f.id).trim() !== "") {
            fileEntry.id = f.id;
        }
        selectedFiles.push(fileEntry);
    }

    var datasetSummary = {};
    if (selectedFiles.length > 0) {
        datasetSummary.name = selectedFiles[0].name;
    }
    var totalSamples = Number(getters.pandoraAnalysisTotalSamples);
    if (isFinite(totalSamples) && totalSamples > 0) {
        datasetSummary.rows = Math.round(totalSamples);
    }
    var detailsCols =
        getters.selectedFileDetails && Array.isArray(getters.selectedFileDetails.columns)
            ? getters.selectedFileDetails.columns.length
            : 0;
    var analysisCols = Array.isArray(getters.pandoraAnalysisAvaliableFeatures)
        ? getters.pandoraAnalysisAvaliableFeatures.length
        : 0;
    if (detailsCols > 0) {
        datasetSummary.cols = detailsCols;
    } else if (analysisCols > 0) {
        datasetSummary.cols = analysisCols;
    }
    var outcomeText = normalizeOutcomeText(getters.pandoraAnalysisSelectedOutcome);
    if (outcomeText) {
        datasetSummary.outcome = outcomeText.slice(0, 100);
    }
    var rawQueue = getters.pandoraExplorationSelectedQueueID;
    if ((rawQueue === null || typeof rawQueue === "undefined" || String(rawQueue).trim() === "") && route && route.query) {
        rawQueue = typeof route.query.queue_id !== "undefined" ? route.query.queue_id : route.query.queueId;
    }
    var queueId =
        rawQueue !== null && typeof rawQueue !== "undefined" && String(rawQueue).trim() !== ""
            ? String(rawQueue).trim().slice(0, 40)
            : "";

    var rawResample = getters.pandoraExplorationSelectedFeatureSetId;
    if ((rawResample === null || typeof rawResample === "undefined" || String(rawResample).trim() === "") && route && route.query) {
        rawResample = typeof route.query.resample_id !== "undefined" ? route.query.resample_id : route.query.resampleId;
    }
    var resampleId =
        rawResample !== null && typeof rawResample !== "undefined" && String(rawResample).trim() !== ""
            ? String(rawResample).trim().slice(0, 40)
            : "";

    var selectedModelIds = [];
    var rawModelIds = getters.pandoraExplorationSelectedModelId;
    if (Array.isArray(rawModelIds)) {
        for (i = 0; i < rawModelIds.length && selectedModelIds.length < 20; i++) {
            var mid = parseInt(rawModelIds[i], 10);
            if (isFinite(mid) && mid > 0 && selectedModelIds.indexOf(mid) === -1) {
                selectedModelIds.push(mid);
            }
        }
    }

    var ctx = {
        route: routePath,
        view_title: viewTitle.replace(CONTROL_CHARS_RE, " ").trim().slice(0, 120) || routePath,
    };
    if (activeTab) {
        ctx.active_tab = activeTab;
    }
    if (selectedFiles.length > 0) {
        ctx.selected_files = selectedFiles;
    }
    if (datasetSummary.rows || datasetSummary.cols || datasetSummary.outcome) {
        ctx.dataset_summary = datasetSummary;
    }
    if (queueId) {
        ctx.queue_id = queueId;
    }
    if (resampleId) {
        ctx.resample_id = resampleId;
    }
    if (selectedModelIds.length > 0) {
        ctx.selected_model_ids = selectedModelIds;
    }

    var closedLoop = extractCompactClosedLoop();
    if (closedLoop) {
        ctx.closed_loop = closedLoop;
    }

    var isSensitive = SENSITIVE_ROUTE_RE.test(routePath);
    if (!isSensitive) {
        if (opts.includeDom !== false) {
            var digest = extractVisibleViewDigest();
            if (digest.active_subtabs) {
                ctx.active_subtabs = digest.active_subtabs;
            }
            if (digest.visible_kpis) {
                ctx.visible_kpis = digest.visible_kpis;
            }
            if (digest.visible_tables) {
                ctx.visible_tables = digest.visible_tables;
            }
        }
        if (opts.includeAnalytics !== false) {
            var recent = selectRecentAnalyticsForRoute(routePath);
            if (recent.length > 0) {
                ctx.recent_analytics = recent;
            }
        }
        var customKeys = Object.keys(_customSnapshots);
        if (customKeys.length > 0) {
            var published = cloneJsonSafe(_customSnapshots);
            if (published && Object.keys(published).length > 0) {
                ctx.published = published;
            }
        }
    }

    return enforceContextCharLimit(ctx, MAX_CONTEXT_CHARS);
}

function getElementClassString(el) {
    if (!el) {
        return "";
    }
    if (typeof el.className === "string") {
        return el.className;
    }
    if (el.className && typeof el.className.baseVal === "string") {
        return el.className.baseVal;
    }
    if (typeof el.getAttribute === "function") {
        return String(el.getAttribute("class") || "");
    }
    return "";
}

function isPlotElementVisible(el, root, kind) {
    if (!el || el.nodeType !== 1) {
        return null;
    }
    if (kind === "svg") {
        var cls = getElementClassString(el);
        if (ICON_CLASS_RE.test(cls)) {
            return null;
        }
        if (closestElement(el.parentElement, "button, .el-button, .el-icon, .svg-icon, .el-loading-spinner, .el-loading-mask", root)) {
            return null;
        }
    } else if (kind === "img") {
        if (!el.complete || !el.naturalWidth || el.naturalWidth < 120 || el.naturalHeight < 80) {
            return null;
        }
    }
    if (isSensitiveElement(el, root) || closestElement(el, '[aria-hidden="true"]', root)) {
        return null;
    }
    var rect;
    try {
        rect = el.getBoundingClientRect();
    } catch (e) {
        return null;
    }
    if (!rect || rect.width < MIN_PLOT_WIDTH || rect.height < MIN_PLOT_HEIGHT) {
        return null;
    }
    var node = el;
    while (node && node.nodeType === 1) {
        try {
            var style = window.getComputedStyle(node);
            if (!style || style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
                return null;
            }
            var op = parseFloat(style.opacity);
            if (isFinite(op) && op === 0) {
                return null;
            }
            if (node !== el && (style.overflow === "hidden" || style.overflowX === "hidden" || style.overflowY === "hidden")) {
                var aRect = node.getBoundingClientRect();
                if (aRect.width < 40 || aRect.height < 40) {
                    return null;
                }
            }
        } catch (e2) {
            return null;
        }
        if (node === root || node === document.body) {
            break;
        }
        node = node.parentElement;
    }
    return rect;
}

/**
 * Fast synchronous check indicating whether at least one visible chart/figure is present in `.app-main`.
 * @returns {boolean}
 */
export function hasVisiblePlots() {
    if (typeof document === "undefined" || typeof window === "undefined") {
        return false;
    }
    var root = document.querySelector(".app-main");
    if (!root) {
        return false;
    }
    var nodes = root.querySelectorAll("canvas, img, svg");
    for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var tag = el.tagName ? String(el.tagName).toLowerCase() : "";
        if (isPlotElementVisible(el, root, tag)) {
            return true;
        }
    }
    return false;
}

function sanitizePlotLabel(label, fallback) {
    var base = typeof label === "string" ? label.replace(CONTROL_CHARS_RE, " ").replace(CONTEXT_TAG_RE, "").replace(/\s+/g, " ").trim() : "";
    if (!base) {
        return fallback || "Figure";
    }
    return base.length > 64 ? base.slice(0, 64).trim() : base;
}

function parseRgbColor(colorStr) {
    if (typeof colorStr !== "string") {
        return null;
    }
    var m = colorStr.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)$/i);
    if (!m) {
        return null;
    }
    var r = Math.min(255, Math.max(0, Math.round(Number(m[1]))));
    var g = Math.min(255, Math.max(0, Math.round(Number(m[2]))));
    var b = Math.min(255, Math.max(0, Math.round(Number(m[3]))));
    var a = typeof m[4] !== "undefined" ? Number(m[4]) : 1;
    if (!isFinite(a)) {
        a = 1;
    }
    return { r: r, g: g, b: b, a: a };
}

function resolveElementBackground(el, stopAt) {
    var node = el;
    while (node && node.nodeType === 1) {
        try {
            var style = window.getComputedStyle(node);
            var parsed = parseRgbColor(style ? style.backgroundColor : "");
            if (parsed && parsed.a >= 0.85) {
                var luminance = 0.299 * parsed.r + 0.587 * parsed.g + 0.114 * parsed.b;
                return luminance < 140 ? "rgb(" + parsed.r + ", " + parsed.g + ", " + parsed.b + ")" : "#ffffff";
            }
        } catch (e) {
            break;
        }
        if (node === stopAt || node === document.body) {
            break;
        }
        node = node.parentElement;
    }
    return "#ffffff";
}

function encodeDrawablesToResult(drawables, srcWidth, srcHeight, maxDim, bgColor, sourceType, label) {
    if (!drawables || drawables.length === 0 || !isFinite(srcWidth) || !isFinite(srcHeight) || srcWidth <= 0 || srcHeight <= 0) {
        return null;
    }
    var limit = typeof maxDim === "number" && isFinite(maxDim) && maxDim >= 64 ? Math.min(Math.round(maxDim), 2560) : DEFAULT_MAX_DIM;
    var scale = Math.min(1, limit / Math.max(srcWidth, srcHeight));
    var width = Math.max(1, Math.round(srcWidth * scale));
    var height = Math.max(1, Math.round(srcHeight * scale));
    var bg = bgColor || "#ffffff";

    try {
        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        if (!ctx) {
            return null;
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        if (typeof ctx.imageSmoothingQuality !== "undefined") {
            ctx.imageSmoothingQuality = "high";
        }
        for (var i = 0; i < drawables.length; i++) {
            ctx.drawImage(drawables[i], 0, 0, width, height);
        }

        var dataUrl = canvas.toDataURL("image/png");
        if (dataUrl.length > MAX_PNG_DATA_URL_CHARS) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        }

        var thumbScale = Math.min(1, THUMB_MAX_DIM / Math.max(width, height));
        var thumbW = Math.max(1, Math.round(width * thumbScale));
        var thumbH = Math.max(1, Math.round(height * thumbScale));
        var thumbCanvas = document.createElement("canvas");
        thumbCanvas.width = thumbW;
        thumbCanvas.height = thumbH;
        var thumbCtx = thumbCanvas.getContext("2d");
        var thumbDataUrl = dataUrl;
        if (thumbCtx) {
            thumbCtx.fillStyle = bg;
            thumbCtx.fillRect(0, 0, thumbW, thumbH);
            thumbCtx.imageSmoothingEnabled = true;
            thumbCtx.drawImage(canvas, 0, 0, thumbW, thumbH);
            thumbDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.78);
        }

        var commaIdx = dataUrl.indexOf(",");
        var b64Len = commaIdx !== -1 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
        var approxKb = Math.max(1, Math.round((b64Len * 3) / 4 / 1024));
        _plotSeq += 1;

        return {
            id: "plot_" + Date.now() + "_" + _plotSeq,
            label: sanitizePlotLabel(label, "Attached figure"),
            sourceType: sourceType || "image",
            width: width,
            height: height,
            thumbDataUrl: thumbDataUrl,
            dataUrl: dataUrl,
            approxKb: approxKb,
        };
    } catch (e) {
        return null;
    }
}

function parseSvgIntrinsicSize(svgMarkup, fallbackW, fallbackH) {
    var openMatch = svgMarkup.match(/<svg\b[^>]*>/i);
    var width = 0;
    var height = 0;
    if (openMatch) {
        var tag = openMatch[0];
        var wMatch = tag.match(/\bwidth\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
        var hMatch = tag.match(/\bheight\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
        if (wMatch) {
            width = parseFloat(wMatch[1]);
        }
        if (hMatch) {
            height = parseFloat(hMatch[1]);
        }
        if ((!isFinite(width) || width <= 0 || !isFinite(height) || height <= 0)) {
            var vbMatch = tag.match(/\bviewBox\s*=\s*["']\s*[+-]?[0-9.]+\s+[+-]?[0-9.]+\s+([0-9.]+)\s+([0-9.]+)\s*["']/i);
            if (vbMatch) {
                width = parseFloat(vbMatch[1]);
                height = parseFloat(vbMatch[2]);
            }
        }
    }
    if (!isFinite(width) || width <= 0) {
        width = fallbackW > 0 ? fallbackW : 800;
    }
    if (!isFinite(height) || height <= 0) {
        height = fallbackH > 0 ? fallbackH : 600;
    }
    return { width: width, height: height };
}

function normalizeSvgMarkup(svgMarkup, fallbackW, fallbackH) {
    var openMatch = svgMarkup.match(/<svg\b[^>]*>/i);
    if (!openMatch) {
        return null;
    }
    var origTag = openMatch[0];
    var nextTag = origTag;
    if (!/\bxmlns\s*=/i.test(nextTag)) {
        nextTag = nextTag.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (svgMarkup.indexOf("xlink:") !== -1 && !/\bxmlns:xlink\s*=/i.test(nextTag)) {
        nextTag = nextTag.replace(/^<svg\b/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
    }
    var size = parseSvgIntrinsicSize(svgMarkup, fallbackW, fallbackH);
    if (!/\bwidth\s*=\s*["']\s*[0-9.]+(?:px)?\s*["']/i.test(nextTag)) {
        if (/\bwidth\s*=\s*["'][^"']*["']/i.test(nextTag)) {
            nextTag = nextTag.replace(/\bwidth\s*=\s*["'][^"']*["']/i, 'width="' + Math.round(size.width) + '"');
        } else {
            nextTag = nextTag.replace(/^<svg\b/i, '<svg width="' + Math.round(size.width) + '"');
        }
    }
    if (!/\bheight\s*=\s*["']\s*[0-9.]+(?:px)?\s*["']/i.test(nextTag)) {
        if (/\bheight\s*=\s*["'][^"']*["']/i.test(nextTag)) {
            nextTag = nextTag.replace(/\bheight\s*=\s*["'][^"']*["']/i, 'height="' + Math.round(size.height) + '"');
        } else {
            nextTag = nextTag.replace(/^<svg\b/i, '<svg height="' + Math.round(size.height) + '"');
        }
    }
    return {
        markup: svgMarkup.replace(origTag, nextTag),
        width: size.width,
        height: size.height,
    };
}

function decodeSvgDataUrl(dataUrl) {
    var commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) {
        return null;
    }
    var meta = dataUrl.slice(0, commaIdx).toLowerCase();
    var body = dataUrl.slice(commaIdx + 1);
    try {
        if (meta.indexOf(";base64") !== -1) {
            var binary = window.atob(body.replace(/\s+/g, ""));
            var bytes = new Uint8Array(binary.length);
            for (var i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            if (typeof window.TextDecoder === "function") {
                return new window.TextDecoder("utf-8").decode(bytes);
            }
            return decodeURIComponent(escape(binary));
        }
        return decodeURIComponent(body);
    } catch (e) {
        return null;
    }
}

function rasterizeImageSource(src, isObjectUrl, fallbackW, fallbackH, maxDim, bgColor, sourceType, label) {
    return new Promise(function (resolve) {
        var settled = false;
        function finish(result) {
            if (settled) {
                return;
            }
            settled = true;
            if (isObjectUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
                try {
                    URL.revokeObjectURL(src);
                } catch (e) {
                    // Ignore revoke errors
                }
            }
            resolve(result);
        }
        try {
            var img = new Image();
            img.onload = function () {
                var w = img.naturalWidth || img.width || fallbackW;
                var h = img.naturalHeight || img.height || fallbackH;
                finish(encodeDrawablesToResult([img], w, h, maxDim, bgColor, sourceType, label));
            };
            img.onerror = function () {
                finish(null);
            };
            img.src = src;
        } catch (e) {
            finish(null);
        }
    });
}

function rasterizeSvgMarkup(svgMarkup, fallbackW, fallbackH, maxDim, bgColor, label) {
    if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
        return Promise.resolve(null);
    }
    var normalized = normalizeSvgMarkup(svgMarkup, fallbackW, fallbackH);
    if (!normalized) {
        return Promise.resolve(null);
    }
    var blobUrl = "";
    try {
        var blob = new Blob([normalized.markup], { type: "image/svg+xml;charset=utf-8" });
        blobUrl = URL.createObjectURL(blob);
    } catch (e) {
        return Promise.resolve(null);
    }
    return rasterizeImageSource(blobUrl, true, normalized.width, normalized.height, maxDim, bgColor, "svg", label);
}

/**
 * Rasterize a PNG/JPEG/WebP data URL, SVG data URL, or raw `<svg>` markup string
 * into a scaled PNG (falling back to JPEG 0.88 above 950,000 chars) plus thumbnail.
 * @param {string} input
 * @param {number} [maxDim=1280]
 * @param {string} [label]
 * @returns {Promise<{ id: string, label: string, sourceType: string, width: number, height: number, thumbDataUrl: string, dataUrl: string, approxKb: number } | null>}
 */
export function rasterizeFigureToPng(input, maxDim, label) {
    if (typeof input !== "string" || typeof document === "undefined" || typeof Image === "undefined") {
        return Promise.resolve(null);
    }
    var raw = input.trim();
    if (!raw) {
        return Promise.resolve(null);
    }
    var cleanLabel = sanitizePlotLabel(label, "Attached figure");
    if (/^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(raw)) {
        return rasterizeImageSource(raw, false, 0, 0, maxDim, "#ffffff", "image", cleanLabel);
    }
    if (/^data:image\/svg\+xml[;,]/i.test(raw)) {
        var decoded = decodeSvgDataUrl(raw);
        if (decoded) {
            return rasterizeSvgMarkup(decoded, 0, 0, maxDim, "#ffffff", cleanLabel);
        }
        return rasterizeImageSource(raw, false, 800, 600, maxDim, "#ffffff", "svg", cleanLabel);
    }
    if (/^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg\b/i.test(raw)) {
        return rasterizeSvgMarkup(raw, 0, 0, maxDim, "#ffffff", cleanLabel);
    }
    return Promise.resolve(null);
}

function deriveActiveTabPaneLabel(el, root) {
    var pane = closestElement(el, ".el-tab-pane", root);
    while (pane && pane !== root) {
        var paneId = typeof pane.getAttribute === "function" ? pane.getAttribute("id") : "";
        var tabsContainer = closestElement(pane.parentElement, ".el-tabs", root);
        if (tabsContainer && paneId) {
            var activeItems = tabsContainer.querySelectorAll(".el-tabs__item.is-active");
            for (var i = 0; i < activeItems.length; i++) {
                if (activeItems[i].getAttribute("aria-controls") === paneId) {
                    var txt = safeElementText(activeItems[i], 64);
                    if (txt && !TRIVIAL_LABEL_RE.test(txt)) {
                        return txt;
                    }
                }
            }
        }
        pane = closestElement(pane.parentElement, ".el-tab-pane", root);
    }
    return "";
}

function derivePlotLabel(el, root, index) {
    var heading = findNearbyHeading(el, root, 64);
    if (heading) {
        return heading;
    }
    var tabLabel = deriveActiveTabPaneLabel(el, root);
    if (tabLabel) {
        return tabLabel;
    }
    var attrs = [
        typeof el.getAttribute === "function" ? el.getAttribute("aria-label") : "",
        el.alt || "",
        typeof el.getAttribute === "function" ? el.getAttribute("title") : "",
    ];
    for (var i = 0; i < attrs.length; i++) {
        var candidate = sanitizePlotLabel(attrs[i], "");
        if (candidate && !TRIVIAL_LABEL_RE.test(candidate)) {
            return candidate;
        }
    }
    return "Plot " + (index + 1);
}

function rectsOverlapClosely(a, b) {
    return (
        Math.abs(a.left - b.left) <= OVERLAP_TOLERANCE_PX &&
        Math.abs(a.top - b.top) <= OVERLAP_TOLERANCE_PX &&
        Math.abs(a.width - b.width) <= OVERLAP_TOLERANCE_PX &&
        Math.abs(a.height - b.height) <= OVERLAP_TOLERANCE_PX
    );
}

function disambiguateLabels(items) {
    var totals = Object.create(null);
    var i;
    for (i = 0; i < items.length; i++) {
        totals[items[i].label] = (totals[items[i].label] || 0) + 1;
    }
    var seen = Object.create(null);
    for (i = 0; i < items.length; i++) {
        var lbl = items[i].label;
        if (totals[lbl] > 1) {
            seen[lbl] = (seen[lbl] || 0) + 1;
            var suffix = " (" + seen[lbl] + ")";
            items[i].label = (lbl.length + suffix.length > 64 ? lbl.slice(0, 64 - suffix.length).trim() : lbl) + suffix;
        }
    }
    return items;
}

/**
 * Capture up to 12 visible charts (`<canvas>`, `<img>`, inline `<svg>`) inside `.app-main`,
 * deduplicating overlapping chart elements and returning scaled PNG/JPEG payloads + thumbnails.
 * @param {number} [maxDim=1280]
 * @returns {Promise<Array<{ id: string, label: string, sourceType: string, width: number, height: number, thumbDataUrl: string, dataUrl: string, approxKb: number }>>}
 */
export function captureVisiblePlots(maxDim) {
    if (typeof document === "undefined" || typeof window === "undefined") {
        return Promise.resolve([]);
    }
    var root = document.querySelector(".app-main");
    if (!root) {
        return Promise.resolve([]);
    }
    var rawNodes = root.querySelectorAll("canvas, img, svg");
    var candidates = [];
    var priorityMap = { canvas: 3, img: 2, svg: 1 };
    var i;
    for (i = 0; i < rawNodes.length; i++) {
        var el = rawNodes[i];
        var kind = el.tagName ? String(el.tagName).toLowerCase() : "";
        var rect = isPlotElementVisible(el, root, kind);
        if (!rect) {
            continue;
        }
        candidates.push({
            el: el,
            layers: kind === "canvas" ? [el] : null,
            kind: kind,
            priority: priorityMap[kind] || 0,
            rect: rect,
            domIndex: i,
        });
    }
    if (candidates.length === 0) {
        return Promise.resolve([]);
    }

    // Prefer canvas > img > svg when bounding boxes overlap within tolerance
    candidates.sort(function (a, b) {
        if (b.priority !== a.priority) {
            return b.priority - a.priority;
        }
        return a.domIndex - b.domIndex;
    });

    var kept = [];
    for (i = 0; i < candidates.length; i++) {
        var cand = candidates[i];
        var merged = false;
        for (var j = 0; j < kept.length; j++) {
            if (rectsOverlapClosely(cand.rect, kept[j].rect)) {
                if (cand.kind === "canvas" && kept[j].kind === "canvas" && kept[j].el.parentElement === cand.el.parentElement) {
                    kept[j].layers.push(cand.el);
                }
                merged = true;
                break;
            }
        }
        if (!merged) {
            kept.push(cand);
        }
    }

    // Order left-to-right, top-to-bottom in reading order
    kept.sort(function (a, b) {
        var rowDiff = Math.round(a.rect.top / 40) - Math.round(b.rect.top / 40);
        if (rowDiff !== 0) {
            return rowDiff;
        }
        if (a.rect.left !== b.rect.left) {
            return a.rect.left - b.rect.left;
        }
        return a.domIndex - b.domIndex;
    });
    if (kept.length > MAX_VISIBLE_PLOTS) {
        kept.length = MAX_VISIBLE_PLOTS;
    }

    var tasks = [];
    for (i = 0; i < kept.length; i++) {
        (function (item, idx) {
            var label = derivePlotLabel(item.el, root, idx);
            var bg = resolveElementBackground(item.el, root);
            if (item.kind === "canvas") {
                var cw = item.el.width || Math.round(item.rect.width);
                var ch = item.el.height || Math.round(item.rect.height);
                tasks.push(Promise.resolve(encodeDrawablesToResult(item.layers, cw, ch, maxDim, bg, "canvas", label)));
            } else if (item.kind === "img") {
                var iw = item.el.naturalWidth || Math.round(item.rect.width);
                var ih = item.el.naturalHeight || Math.round(item.rect.height);
                tasks.push(Promise.resolve(encodeDrawablesToResult([item.el], iw, ih, maxDim, bg, "image", label)));
            } else if (item.kind === "svg") {
                if (typeof XMLSerializer === "undefined") {
                    tasks.push(Promise.resolve(null));
                    return;
                }
                try {
                    var markup = new XMLSerializer().serializeToString(item.el);
                    tasks.push(
                        rasterizeSvgMarkup(markup, item.rect.width, item.rect.height, maxDim, bg, label).catch(function () {
                            return null;
                        })
                    );
                } catch (e) {
                    tasks.push(Promise.resolve(null));
                }
            }
        })(kept[i], i);
    }

    return Promise.all(tasks).then(function (results) {
        var valid = [];
        for (var k = 0; k < results.length; k++) {
            if (results[k]) {
                valid.push(results[k]);
            }
        }
        return disambiguateLabels(valid);
    });
}

/**
 * Validate and rasterize a pasted/dropped image File or Blob (PNG, JPEG, or WebP, <= 12 MB).
 * @param {File|Blob} file
 * @param {number} [maxDim=1280]
 * @returns {Promise<{ id: string, label: string, sourceType: string, width: number, height: number, thumbDataUrl: string, dataUrl: string, approxKb: number } | null>}
 */
export function normalizePastedImageFile(file, maxDim) {
    if (!file || typeof file !== "object" || typeof FileReader === "undefined") {
        return Promise.resolve(null);
    }
    var mime = typeof file.type === "string" ? file.type.toLowerCase().trim() : "";
    if (!ALLOWED_IMAGE_MIME[mime]) {
        return Promise.resolve(null);
    }
    if (typeof file.size !== "number" || !isFinite(file.size) || file.size <= 0 || file.size > MAX_PASTED_IMAGE_BYTES) {
        return Promise.resolve(null);
    }
    var label = file.name ? extractBasename(String(file.name)) : "Pasted image";
    return new Promise(function (resolve) {
        try {
            var reader = new FileReader();
            reader.onload = function () {
                if (typeof reader.result !== "string") {
                    resolve(null);
                    return;
                }
                rasterizeFigureToPng(reader.result, maxDim, label || "Pasted image").then(resolve, function () {
                    resolve(null);
                });
            };
            reader.onerror = function () {
                resolve(null);
            };
            reader.onabort = function () {
                resolve(null);
            };
            reader.readAsDataURL(file);
        } catch (e) {
            resolve(null);
        }
    });
}

/**
 * Detect whether a user prompt refers visually to a chart, plot, or figure on screen.
 * @param {string} text
 * @returns {boolean}
 */
export function promptMentionsVisualPlot(text) {
    if (typeof text !== "string" || text.trim() === "") {
        return false;
    }
    return VISUAL_PLOT_PROMPT_RE.test(text);
}

function cloneAskImageEntry(img) {
    if (typeof img === "string" && img.trim() !== "") {
        return img.trim();
    }
    if (img && typeof img === "object" && typeof img.dataUrl === "string" && img.dataUrl.trim() !== "") {
        return Object.assign({}, img);
    }
    return null;
}

function cloneAskRecord(record) {
    if (!record) {
        return null;
    }
    var imagesCopy = [];
    for (var i = 0; i < record.images.length; i++) {
        var cloned = cloneAskImageEntry(record.images[i]);
        if (cloned) {
            imagesCopy.push(cloned);
        }
    }
    return {
        prompt: record.prompt,
        images: imagesCopy,
        autoSend: record.autoSend,
        contextKey: record.contextKey,
        contextSnapshot: record.contextSnapshot,
    };
}

/**
 * Queue an "Ask AI" handoff payload (publishing any paired context snapshot) and notify subscribers.
 * @param {object} payload
 * @returns {object}
 */
export function requestAskAssistant(payload) {
    var p = payload && typeof payload === "object" ? payload : {};
    var prompt = typeof p.prompt === "string" ? p.prompt.trim().slice(0, 8000) : "";
    var rawImages = Array.isArray(p.images) ? p.images : [];
    var images = [];
    for (var i = 0; i < rawImages.length && images.length < 4; i++) {
        var normalizedImg = cloneAskImageEntry(rawImages[i]);
        if (normalizedImg) {
            images.push(normalizedImg);
        }
    }
    var contextKey = typeof p.contextKey === "string" ? p.contextKey.replace(CONTROL_CHARS_RE, "").trim().slice(0, 64) : "";
    var hasSnapshot = typeof p.contextSnapshot !== "undefined" && p.contextSnapshot !== null;
    if (contextKey && hasSnapshot) {
        publishAssistantContext(contextKey, p.contextSnapshot);
    }
    _pendingAsk = {
        prompt: prompt,
        images: images,
        autoSend: Boolean(p.autoSend),
        contextKey: contextKey,
        contextSnapshot: hasSnapshot ? p.contextSnapshot : null,
    };
    var emitted = cloneAskRecord(_pendingAsk);
    notifyList(_askListeners, emitted);
    return cloneAskRecord(emitted);
}

/**
 * Pop and return the pending queued "Ask AI" request, if any.
 * @returns {object|null}
 */
export function consumePendingAskAssistant() {
    if (!_pendingAsk) {
        return null;
    }
    var next = cloneAskRecord(_pendingAsk);
    _pendingAsk = null;
    return next;
}

/**
 * Subscribe to `requestAskAssistant` handoff notifications. Returns an idempotent unsubscribe function.
 * @param {Function} listener
 * @returns {Function}
 */
export function subscribeAskAssistant(listener) {
    return addListener(_askListeners, listener);
}
