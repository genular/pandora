/**
 * Session-scoped Closed-Loop workflow store persisted to sessionStorage.
 * Tracks context across Discovery -> AutoML Training -> Exploration -> External Validation,
 * bridges cross-subtab feature explainability requests, manages Figure Pack drawer signals,
 * and renders publication-grade Manuscript Methods Markdown & JSON reproducibility receipts.
 *
 * Strictly Babel-6 / ES5-compatible. NEVER imports echarts, xlsx, axios, or Vuex.
 */

var SESSION_STORAGE_KEY = "pandora:closedLoopSession:v1";
var PENDING_EXPLAIN_KEY = "pandora:pendingExplainFeatures:v1";
var PENDING_EXPLAIN_TTL_MS = 5 * 60 * 1000;

var _state = null;
var _sessionListeners = [];
var _figurePackUIListeners = [];
var _explainListeners = [];

function createDefaultState() {
    return {
        discovery: {
            fileId: null,
            fileName: "",
            method: "",
            cohortALabel: "",
            cohortACount: 0,
            cohortBLabel: "",
            cohortBCount: 0,
            mode: "",
            updatedAt: 0,
        },
        training: {
            derivedFileId: null,
            derivedFileName: "",
            queueId: null,
            status: null,
            outcomeColumn: "",
            presetLabel: "",
            excludedColumns: [],
            modelIds: [],
            startedAt: 0,
            completedAt: 0,
            updatedAt: 0,
        },
        exploration: {
            queueId: null,
            resampleId: null,
            selectedModelIds: [],
            selectedModelNames: [],
            topFeatures: [],
            cvBestMetricName: "",
            cvBestMetricValue: null,
            updatedAt: 0,
        },
        validation: {
            targetFileId: null,
            targetFileName: "",
            totalRows: 0,
            matchedFeaturesCount: 0,
            requiredFeaturesCount: 0,
            matchPct: null,
            ensembleMethod: "",
            ensembleAuroc: null,
            delongCI: null,
            accuracy: null,
            balancedAccuracy: null,
            decisionThreshold: 0.5,
            brierScore: null,
            ece: null,
            oodCount: null,
            oodPct: null,
            driftLevel: "",
            hasGroundTruth: false,
            saveDatasetHash: "",
            updatedAt: 0,
        },
        collapsed: false,
        updatedAt: 0,
    };
}

function getStorageSafe() {
    try {
        if (typeof window !== "undefined" && window.sessionStorage) {
            return window.sessionStorage;
        }
    } catch (e) {
        // Ignore private browsing / SecurityError
    }
    return null;
}

function cloneValue(val) {
    if (val === null || typeof val !== "object") {
        return val;
    }
    if (Array.isArray(val)) {
        var outArr = [];
        for (var i = 0; i < val.length; i++) {
            outArr.push(cloneValue(val[i]));
        }
        return outArr;
    }
    var outObj = {};
    var keys = Object.keys(val);
    for (var k = 0; k < keys.length; k++) {
        outObj[keys[k]] = cloneValue(val[keys[k]]);
    }
    return outObj;
}

function normalizeStage(defaults, raw) {
    var out = cloneValue(defaults);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return out;
    }
    var keys = Object.keys(defaults);
    for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (Object.prototype.hasOwnProperty.call(raw, key) && typeof raw[key] !== "undefined") {
            if (Array.isArray(defaults[key])) {
                out[key] = Array.isArray(raw[key]) ? cloneValue(raw[key]) : [];
            } else {
                out[key] = cloneValue(raw[key]);
            }
        }
    }
    return out;
}

function normalizeState(raw) {
    var defs = createDefaultState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return defs;
    }
    return {
        discovery: normalizeStage(defs.discovery, raw.discovery),
        training: normalizeStage(defs.training, raw.training),
        exploration: normalizeStage(defs.exploration, raw.exploration),
        validation: normalizeStage(defs.validation, raw.validation),
        collapsed: Boolean(raw.collapsed),
        updatedAt: typeof raw.updatedAt === "number" && isFinite(raw.updatedAt) ? raw.updatedAt : 0,
    };
}

function ensureLoaded() {
    if (_state !== null) {
        return _state;
    }
    var storage = getStorageSafe();
    if (storage) {
        try {
            var raw = storage.getItem(SESSION_STORAGE_KEY);
            if (raw) {
                _state = normalizeState(JSON.parse(raw));
                return _state;
            }
        } catch (e) {
            // Ignore corrupted JSON backup
        }
    }
    _state = createDefaultState();
    return _state;
}

function persistState() {
    var storage = getStorageSafe();
    if (!storage || _state === null) {
        return;
    }
    try {
        storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(_state));
    } catch (e) {
        // Ignore quota / security errors
    }
}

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
    return function unsubscribe() {
        var idx = list.indexOf(fn);
        if (idx !== -1) {
            list.splice(idx, 1);
        }
    };
}

function applyStagePatch(stageKey, patch) {
    var current = ensureLoaded();
    var now = Date.now();
    var target = current[stageKey];
    if (patch && typeof patch === "object" && !Array.isArray(patch)) {
        var keys = Object.keys(patch);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (Object.prototype.hasOwnProperty.call(target, k) && typeof patch[k] !== "undefined") {
                target[k] = cloneValue(patch[k]);
            }
        }
    }
    target.updatedAt = now;
    current.updatedAt = now;
    persistState();
    var nextSnapshot = cloneValue(current);
    notifyList(_sessionListeners, nextSnapshot);
    return nextSnapshot;
}

/**
 * Return a deep-cloned snapshot of the current closed-loop session state.
 * @returns {object}
 */
export function getSessionState() {
    return cloneValue(ensureLoaded());
}

/**
 * Subscribe to closed-loop session state updates. Returns an unsubscribe function.
 * @param {Function} fn
 * @returns {Function}
 */
export function subscribeSession(fn) {
    return addListener(_sessionListeners, fn);
}

/**
 * Merge partial fields into the Discovery stage.
 * @param {object} patch
 * @returns {object}
 */
export function updateDiscoveryStage(patch) {
    return applyStagePatch("discovery", patch);
}

/**
 * Merge partial fields into the Training (AutoML) stage.
 * @param {object} patch
 * @returns {object}
 */
export function updateTrainingStage(patch) {
    return applyStagePatch("training", patch);
}

/**
 * Merge partial fields into the Exploration stage.
 * @param {object} patch
 * @returns {object}
 */
export function updateExplorationStage(patch) {
    return applyStagePatch("exploration", patch);
}

/**
 * Merge partial fields into the External Validation stage.
 * @param {object} patch
 * @returns {object}
 */
export function updateValidationStage(patch) {
    return applyStagePatch("validation", patch);
}

/**
 * Set collapsed state of the persistent ClosedLoopBar.
 * @param {boolean} collapsed
 * @returns {object}
 */
export function setBarCollapsed(collapsed) {
    var current = ensureLoaded();
    current.collapsed = Boolean(collapsed);
    current.updatedAt = Date.now();
    persistState();
    var nextSnapshot = cloneValue(current);
    notifyList(_sessionListeners, nextSnapshot);
    return nextSnapshot;
}

/**
 * Reset closed-loop session state and pending explain-feature hints (e.g. on logout).
 */
export function clearClosedLoopSession() {
    _state = createDefaultState();
    var storage = getStorageSafe();
    if (storage) {
        try {
            storage.removeItem(SESSION_STORAGE_KEY);
            storage.removeItem(PENDING_EXPLAIN_KEY);
        } catch (e) {
            // Ignore storage errors
        }
    }
    notifyList(_sessionListeners, cloneValue(_state));
}

/**
 * Signal Layout / FigurePackDrawer to open the Publication Figure Pack dialog.
 */
export function requestOpenFigurePack() {
    notifyList(_figurePackUIListeners, { action: "open" });
}

/**
 * Subscribe to Figure Pack UI events (`{ action: "open" }`).
 * @param {Function} fn
 * @returns {Function}
 */
export function subscribeFigurePackUI(fn) {
    return addListener(_figurePackUIListeners, fn);
}

/**
 * Store a cross-tab explain-features handoff (e.g. VarImp/SAMR/Predict -> IML PDP/ICE)
 * and notify any mounted explainability listeners.
 * @param {object} payload
 * @returns {object}
 */
export function requestExplainFeatures(payload) {
    var p = payload && typeof payload === "object" ? payload : {};
    var record = {
        queueId:
            p.queueId !== null && typeof p.queueId !== "undefined" && String(p.queueId).trim() !== ""
                ? String(p.queueId).trim()
                : null,
        resampleId:
            p.resampleId !== null && typeof p.resampleId !== "undefined" && String(p.resampleId).trim() !== ""
                ? String(p.resampleId).trim()
                : null,
        features: Array.isArray(p.features) ? p.features.slice() : [],
        plotKeys: Array.isArray(p.plotKeys) ? p.plotKeys.slice() : [],
        source: typeof p.source === "string" ? p.source : "",
        ts: Date.now(),
    };
    var storage = getStorageSafe();
    if (storage) {
        try {
            storage.setItem(PENDING_EXPLAIN_KEY, JSON.stringify(record));
        } catch (e) {
            // Ignore quota / security errors
        }
    }
    notifyList(_explainListeners, cloneValue(record));
    return record;
}

/**
 * Subscribe to live `requestExplainFeatures` notifications.
 * @param {Function} fn
 * @returns {Function}
 */
export function subscribeExplainFeatures(fn) {
    return addListener(_explainListeners, fn);
}

/**
 * Read and clear a pending explain-features handoff if unexpired (< 5 min old)
 * and matching the optional `queueId` filter.
 * @param {string|number} [queueId]
 * @returns {object|null}
 */
export function consumePendingExplainFeatures(queueId) {
    var storage = getStorageSafe();
    if (!storage) {
        return null;
    }
    var raw = null;
    try {
        raw = storage.getItem(PENDING_EXPLAIN_KEY);
    } catch (e) {
        return null;
    }
    if (!raw) {
        return null;
    }
    var parsed = null;
    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        try {
            storage.removeItem(PENDING_EXPLAIN_KEY);
        } catch (e2) {
            // Ignore
        }
        return null;
    }
    if (!parsed || typeof parsed !== "object") {
        try {
            storage.removeItem(PENDING_EXPLAIN_KEY);
        } catch (e3) {
            // Ignore
        }
        return null;
    }
    var ts = typeof parsed.ts === "number" && isFinite(parsed.ts) ? parsed.ts : 0;
    if (ts <= 0 || Date.now() - ts >= PENDING_EXPLAIN_TTL_MS) {
        try {
            storage.removeItem(PENDING_EXPLAIN_KEY);
        } catch (e4) {
            // Ignore
        }
        return null;
    }
    var filterQid =
        queueId !== null && typeof queueId !== "undefined" && String(queueId).trim() !== ""
            ? String(queueId).trim()
            : "";
    var storedQid =
        parsed.queueId !== null && typeof parsed.queueId !== "undefined" && String(parsed.queueId).trim() !== ""
            ? String(parsed.queueId).trim()
            : "";
    if (filterQid && storedQid && filterQid !== storedQid) {
        return null;
    }
    try {
        storage.removeItem(PENDING_EXPLAIN_KEY);
    } catch (e5) {
        // Ignore
    }
    return {
        queueId: storedQid || null,
        resampleId:
            parsed.resampleId !== null && typeof parsed.resampleId !== "undefined"
                ? String(parsed.resampleId)
                : null,
        features: Array.isArray(parsed.features) ? parsed.features.slice() : [],
        plotKeys: Array.isArray(parsed.plotKeys) ? parsed.plotKeys.slice() : [],
        source: typeof parsed.source === "string" ? parsed.source : "",
        ts: ts,
    };
}

function fmtNum(val, decimals) {
    var n = Number(val);
    if (val === null || typeof val === "undefined" || val === "" || !isFinite(n)) {
        return "";
    }
    return n.toFixed(typeof decimals === "number" ? decimals : 3);
}

function fmtPct(val, decimals) {
    var n = Number(val);
    if (val === null || typeof val === "undefined" || val === "" || !isFinite(n)) {
        return "";
    }
    return n.toFixed(typeof decimals === "number" ? decimals : 1) + "%";
}

function formatDelongCI(ci) {
    if (ci === null || typeof ci === "undefined" || ci === "") {
        return "";
    }
    if (typeof ci === "string") {
        return ci.trim();
    }
    if (Array.isArray(ci) && ci.length >= 2) {
        var lo = fmtNum(ci[0], 3);
        var hi = fmtNum(ci[1], 3);
        if (lo && hi) {
            return lo + "–" + hi;
        }
    }
    if (typeof ci === "object") {
        var lowVal =
            typeof ci.lower !== "undefined"
                ? ci.lower
                : typeof ci.low !== "undefined"
                ? ci.low
                : ci.ciLow;
        var highVal =
            typeof ci.upper !== "undefined"
                ? ci.upper
                : typeof ci.high !== "undefined"
                ? ci.high
                : ci.ciHigh;
        var loStr = fmtNum(lowVal, 3);
        var hiStr = fmtNum(highVal, 3);
        if (loStr && hiStr) {
            return loStr + "–" + hiStr;
        }
    }
    return "";
}

function escapeMdCell(val) {
    return String(val === null || typeof val === "undefined" ? "" : val)
        .replace(/\|/g, "\\|")
        .replace(/\r?\n/g, " ")
        .trim();
}

function formatPanelDisplay(label, index) {
    if (typeof label === "string" && label.trim()) {
        return label.trim().replace(/^Fig(\d+)([A-Z])$/, "Fig $1$2");
    }
    var figNum = Math.floor(index / 26) + 1;
    var letter = String.fromCharCode(65 + (index % 26));
    return "Fig " + figNum + letter;
}

function formatPanelFileToken(label, index) {
    if (typeof label === "string" && label.trim()) {
        return label.trim().replace(/[^a-zA-Z0-9_-]+/g, "_");
    }
    var figNum = Math.floor(index / 26) + 1;
    var letter = String.fromCharCode(65 + (index % 26));
    return "Fig" + figNum + letter;
}

function formatFeatureList(items, limit) {
    if (!Array.isArray(items) || items.length === 0) {
        return "";
    }
    var maxItems = typeof limit === "number" ? limit : 12;
    var cleaned = [];
    for (var i = 0; i < items.length; i++) {
        var entry = items[i];
        var label = "";
        if (typeof entry === "string") {
            label = entry.trim();
        } else if (entry && typeof entry === "object") {
            label = String(entry.original || entry.name || entry.feature || entry.remapped || "").trim();
        }
        if (label && cleaned.indexOf(label) === -1) {
            cleaned.push(label);
        }
    }
    if (cleaned.length === 0) {
        return "";
    }
    if (cleaned.length <= maxItems) {
        return cleaned.map(function (s) { return "`" + s + "`"; }).join(", ");
    }
    return (
        cleaned
            .slice(0, maxItems)
            .map(function (s) { return "`" + s + "`"; })
            .join(", ") +
        " (and " +
        (cleaned.length - maxItems) +
        " additional)"
    );
}

function formatQueueStatusText(status) {
    var code = Number(status);
    if (status === null || typeof status === "undefined" || !isFinite(code)) {
        return "";
    }
    var labels = {
        0: "Created",
        1: "Confirmed",
        2: "Canceled",
        3: "Queued",
        4: "Processing",
        5: "Completed",
        6: "Completed with errors",
        7: "Paused",
        8: "Resumed",
    };
    return labels[code] || ("Status " + code);
}

/**
 * Generate a publication-ready Manuscript Methods Markdown draft, parameter table,
 * and pinned figure manifest.
 * @param {object} [snapshot]
 * @param {Array<object>} [figures]
 * @returns {string}
 */
export function generateMethodsMarkdown(snapshot, figures) {
    var s = snapshot ? normalizeState(snapshot) : getSessionState();
    var figs = Array.isArray(figures) ? figures : [];
    var nowIso = new Date().toISOString();

    var d = s.discovery;
    var t = s.training;
    var e = s.exploration;
    var v = s.validation;

    var hasDiscovery = Boolean(d.fileId || d.fileName || d.method || d.cohortACount > 0);
    var hasTraining = Boolean(t.queueId || t.derivedFileId || t.derivedFileName || t.outcomeColumn || t.presetLabel);
    var hasExploration = Boolean(
        e.queueId ||
            e.resampleId ||
            (e.selectedModelIds && e.selectedModelIds.length > 0) ||
            (e.selectedModelNames && e.selectedModelNames.length > 0) ||
            (e.topFeatures && e.topFeatures.length > 0) ||
            e.cvBestMetricValue !== null
    );
    var hasValidation = Boolean(
        v.targetFileId ||
            v.targetFileName ||
            v.totalRows > 0 ||
            v.ensembleAuroc !== null ||
            v.oodPct !== null ||
            v.saveDatasetHash
    );

    var sentences = [];
    sentences.push(
        "All exploratory dimensionality reduction, supervised machine learning, model explainability, and external cohort validation analyses were performed within a single reproducible workflow using PANDORA (https://atomic-lab.org)."
    );

    if (hasDiscovery) {
        var discSrc = d.fileName ? "`" + d.fileName + "`" : d.fileId ? "dataset ID `" + d.fileId + "`" : "the input cohort";
        var methodStr = d.method ? String(d.method).toUpperCase() : "unsupervised dimensionality reduction";
        if (d.cohortACount > 0) {
            var labelA = d.cohortALabel || "Cohort A";
            var labelB = d.cohortBLabel || (d.mode === "dual" ? "Cohort B" : "Rest");
            if (d.mode === "dual" && d.cohortBCount > 0) {
                sentences.push(
                    "In the unsupervised discovery stage, " +
                        discSrc +
                        " was embedded using " +
                        methodStr +
                        ", and two non-overlapping subgroups were interactively delineated via dual-cohort lasso selection: `" +
                        labelA +
                        "` (n = " +
                        d.cohortACount +
                        ") versus `" +
                        labelB +
                        "` (n = " +
                        d.cohortBCount +
                        "; overlapping indices deterministically assigned exclusively to `" +
                        labelA +
                        "`)."
                );
            } else {
                var restStr = d.cohortBCount > 0 ? " (n = " + d.cohortBCount + ")" : "";
                sentences.push(
                    "In the unsupervised discovery stage, " +
                        discSrc +
                        " was embedded using " +
                        methodStr +
                        ", and a target subgroup `" +
                        labelA +
                        "` (n = " +
                        d.cohortACount +
                        ") was interactively annotated against `" +
                        labelB +
                        "`" +
                        restStr +
                        " via lasso selection."
                );
            }
        } else {
            sentences.push(
                "In the unsupervised discovery stage, " + discSrc + " was explored using " + methodStr + "."
            );
        }
    }

    if (hasTraining) {
        var trainDataStr = t.derivedFileName
            ? "`" + t.derivedFileName + "`"
            : t.derivedFileId
            ? "derived dataset ID `" + t.derivedFileId + "`"
            : "the prepared analysis dataset";
        var outcomeStr = t.outcomeColumn ? " to predict `" + t.outcomeColumn + "`" : "";
        var presetStr = t.presetLabel ? " using the **" + t.presetLabel + "** model ensemble preset" : "";
        var queueStr = t.queueId ? " (queue #" + t.queueId + ")" : "";
        var modelCountStr =
            Array.isArray(t.modelIds) && t.modelIds.length > 0
                ? " across " + t.modelIds.length + " candidate `caret` algorithms (" + formatFeatureList(t.modelIds, 10) + ")"
                : " via the R `caret` automated modeling framework";
        sentences.push(
            "Supervised classifiers were trained on " +
                trainDataStr +
                outcomeStr +
                presetStr +
                modelCountStr +
                queueStr +
                ". To prevent data leakage, all feature preprocessing steps (zero-variance and near-zero-variance filtering, median imputation, centering, and scaling) were estimated strictly inside each cross-validation training fold (`caret` in-fold preprocessing)."
        );
        if (Array.isArray(t.excludedColumns) && t.excludedColumns.length > 0) {
            sentences.push(
                "Prior to modeling, PANDORA's Leakage Shield explicitly excluded " +
                    t.excludedColumns.length +
                    " identifier, metadata, or prior-outcome column" +
                    (t.excludedColumns.length === 1 ? "" : "s") +
                    " from the predictor matrix: " +
                    formatFeatureList(t.excludedColumns, 14) +
                    "."
            );
        }
    }

    if (hasExploration) {
        var expParts = [];
        var expQueueStr = e.queueId ? "queue #" + e.queueId : t.queueId ? "queue #" + t.queueId : "the trained queue";
        var splitStr = e.resampleId ? ", resample split #" + e.resampleId : "";
        if (Array.isArray(e.selectedModelNames) && e.selectedModelNames.length > 0) {
            expParts.push(
                "Model selection and evaluation (" +
                    expQueueStr +
                    splitStr +
                    ") focused on " +
                    e.selectedModelNames.length +
                    " selected model" +
                    (e.selectedModelNames.length === 1 ? "" : "s") +
                    " (" +
                    formatFeatureList(e.selectedModelNames, 8) +
                    ")"
            );
        } else if (Array.isArray(e.selectedModelIds) && e.selectedModelIds.length > 0) {
            expParts.push(
                "Model evaluation (" +
                    expQueueStr +
                    splitStr +
                    ") retained " +
                    e.selectedModelIds.length +
                    " model" +
                    (e.selectedModelIds.length === 1 ? "" : "s")
            );
        } else {
            expParts.push("Cross-validated model performance was inspected for " + expQueueStr + splitStr);
        }
        var bestVal = fmtNum(e.cvBestMetricValue, 3);
        if (bestVal) {
            var metricLabel = e.cvBestMetricName || "performance score";
            expParts.push("achieving a top cross-validation " + metricLabel + " of " + bestVal);
        }
        sentences.push(expParts.join(", ") + ".");

        if (Array.isArray(e.topFeatures) && e.topFeatures.length > 0) {
            sentences.push(
                "Model-agnostic interpretability (consensus variable importance, Partial Dependence Plots [PDP], and Individual Conditional Expectation [ICE] curves) highlighted the top predictive features: " +
                    formatFeatureList(e.topFeatures, 10) +
                    "."
            );
        }
    }

    if (hasValidation) {
        var targetName = v.targetFileName
            ? "`" + v.targetFileName + "`"
            : v.targetFileId
            ? "dataset ID `" + v.targetFileId + "`"
            : "an independent external CSV cohort";
        var rowClause = v.totalRows > 0 ? " (n = " + v.totalRows + " samples)" : "";
        var alignClause = "";
        if (v.requiredFeaturesCount > 0) {
            var pctText =
                v.matchPct !== null && typeof v.matchPct !== "undefined"
                    ? fmtPct(v.matchPct, 1)
                    : fmtPct((Number(v.matchedFeaturesCount || 0) / Number(v.requiredFeaturesCount)) * 100, 1);
            alignClause =
                ", aligning " +
                v.matchedFeaturesCount +
                "/" +
                v.requiredFeaturesCount +
                " required model features (" +
                pctText +
                ")";
        }
        var ensRule = v.ensembleMethod ? v.ensembleMethod : "soft-voting probability averaging";
        var modeDesc = v.hasGroundTruth
            ? "labeled external validation"
            : v.ensembleAuroc !== null
            ? "external validation"
            : "blind external inference (no ground-truth outcome column supplied)";
        sentences.push(
            "Generalization was assessed via " +
                modeDesc +
                " on " +
                targetName +
                rowClause +
                alignClause +
                ", aggregating multi-model predictions by " +
                ensRule +
                "."
        );

        var metricClauses = [];
        var aurocStr = fmtNum(v.ensembleAuroc, 3);
        var ciStr = formatDelongCI(v.delongCI);
        if (aurocStr) {
            metricClauses.push(
                "an ensemble AUROC of " + aurocStr + (ciStr ? " (DeLong 95% CI: " + ciStr + ")" : "")
            );
        }
        var accStr = fmtNum(v.accuracy, 3);
        var bAccStr = fmtNum(v.balancedAccuracy, 3);
        var threshStr = fmtNum(v.decisionThreshold, 2);
        if (accStr || bAccStr) {
            var accParts = [];
            if (accStr) {
                accParts.push("accuracy = " + accStr);
            }
            if (bAccStr) {
                accParts.push("balanced accuracy = " + bAccStr);
            }
            metricClauses.push(
                accParts.join(" and ") +
                    (threshStr ? " at decision threshold " + threshStr : "")
            );
        } else if (v.hasGroundTruth && threshStr) {
            metricClauses.push("operating decision threshold = " + threshStr);
        }

        var brierStr = fmtNum(v.brierScore, 4);
        var eceStr = fmtNum(v.ece, 4);
        if (brierStr || eceStr) {
            var calParts = [];
            if (brierStr) {
                calParts.push("Brier score = " + brierStr);
            }
            if (eceStr) {
                calParts.push("Expected Calibration Error [ECE] = " + eceStr);
            }
            metricClauses.push("probability calibration (" + calParts.join(", ") + ")");
        }
        if (metricClauses.length > 0) {
            sentences.push("External evaluation yielded " + metricClauses.join("; ") + ".");
        }

        var oodPctStr = fmtPct(v.oodPct, 1);
        if (oodPctStr || (v.oodCount !== null && typeof v.oodCount !== "undefined") || v.driftLevel) {
            var oodDetail = "";
            if (v.oodCount !== null && typeof v.oodCount !== "undefined" && oodPctStr) {
                oodDetail = v.oodCount + " samples (" + oodPctStr + ")";
            } else if (oodPctStr) {
                oodDetail = oodPctStr + " of samples";
            } else if (v.oodCount !== null && typeof v.oodCount !== "undefined") {
                oodDetail = v.oodCount + " samples";
            } else {
                oodDetail = "evaluated samples";
            }
            var driftTag = v.driftLevel ? " (drift assessment: `" + v.driftLevel + "`)" : "";
            sentences.push(
                "Multivariate domain shift was assessed by projecting the external cohort onto the training-reference principal component space (median imputation, centering, and scaling learned strictly from training data without external leakage) against the 95% Mahalanobis chi-square envelope (df = 2), flagging " +
                    oodDetail +
                    " as out-of-distribution" +
                    driftTag +
                    "."
            );
        }
        if (v.saveDatasetHash) {
            sentences.push(
                "Predicted external cohort records were archived with integrity hash `" + v.saveDatasetHash + "`."
            );
        }
    }

    if (!hasDiscovery && !hasTraining && !hasExploration && !hasValidation) {
        sentences.push(
            "Complete one or more workflow stages (Discovery lasso, AutoML training, Exploration, or External CSV validation) in this session to automatically populate dataset, parameter, and metric details here."
        );
    }

    var lines = [];
    lines.push("# Methods & Reproducibility Report");
    lines.push("");
    lines.push("> **Platform:** PANDORA (https://atomic-lab.org)  ");
    lines.push("> **Generated:** " + nowIso + "  ");
    lines.push("> **Schema Version:** `1.0.0`");
    lines.push("");
    lines.push("## Draft Methods Paragraph");
    lines.push("");
    lines.push(sentences.join(" "));
    lines.push("");
    lines.push("## Structured Workflow Parameters");
    lines.push("");

    var rows = [];
    if (hasDiscovery) {
        if (d.fileName || d.fileId) {
            rows.push(["Discovery", "Source dataset", d.fileName || ("ID #" + d.fileId)]);
        }
        if (d.method) {
            rows.push(["Discovery", "Embedding method", String(d.method).toUpperCase()]);
        }
        if (d.mode) {
            rows.push(["Discovery", "Selection mode", d.mode === "dual" ? "Dual cohort (A vs B)" : "Annotated (A vs Rest)"]);
        }
        if (d.cohortACount > 0) {
            rows.push(["Discovery", "Cohort A", (d.cohortALabel || "Cohort A") + " (n = " + d.cohortACount + ")"]);
        }
        if (d.cohortBCount > 0 || d.cohortBLabel) {
            rows.push([
                "Discovery",
                d.mode === "dual" ? "Cohort B" : "Comparator group",
                (d.cohortBLabel || "Rest") + (d.cohortBCount > 0 ? " (n = " + d.cohortBCount + ")" : ""),
            ]);
        }
    }
    if (hasTraining) {
        if (t.derivedFileName || t.derivedFileId) {
            rows.push(["AutoML Training", "Training dataset", t.derivedFileName || ("ID #" + t.derivedFileId)]);
        }
        if (t.queueId) {
            rows.push(["AutoML Training", "Queue ID", "#" + t.queueId]);
        }
        var stText = formatQueueStatusText(t.status);
        if (stText) {
            rows.push(["AutoML Training", "Queue status", stText]);
        }
        if (t.outcomeColumn) {
            rows.push(["AutoML Training", "Outcome column", "`" + t.outcomeColumn + "`"]);
        }
        if (t.presetLabel) {
            rows.push(["AutoML Training", "Preset", t.presetLabel]);
        }
        if (Array.isArray(t.modelIds) && t.modelIds.length > 0) {
            rows.push(["AutoML Training", "Candidate models (" + t.modelIds.length + ")", t.modelIds.join(", ")]);
        }
        rows.push(["AutoML Training", "Preprocessing", "Leak-free in-fold caret (zv, nzv, medianImpute, center, scale)"]);
        if (Array.isArray(t.excludedColumns) && t.excludedColumns.length > 0) {
            rows.push([
                "AutoML Training",
                "Leakage Shield excluded (" + t.excludedColumns.length + ")",
                t.excludedColumns.join(", "),
            ]);
        }
    }
    if (hasExploration) {
        if (e.queueId) {
            rows.push(["Exploration", "Queue ID", "#" + e.queueId]);
        }
        if (e.resampleId) {
            rows.push(["Exploration", "Resample split ID", "#" + e.resampleId]);
        }
        if (Array.isArray(e.selectedModelNames) && e.selectedModelNames.length > 0) {
            rows.push(["Exploration", "Selected models", e.selectedModelNames.join(", ")]);
        } else if (Array.isArray(e.selectedModelIds) && e.selectedModelIds.length > 0) {
            rows.push(["Exploration", "Selected model IDs", e.selectedModelIds.join(", ")]);
        }
        var cvValStr = fmtNum(e.cvBestMetricValue, 4);
        if (cvValStr) {
            rows.push(["Exploration", "Best CV " + (e.cvBestMetricName || "metric"), cvValStr]);
        }
        if (Array.isArray(e.topFeatures) && e.topFeatures.length > 0) {
            rows.push(["Exploration", "Top features", formatFeatureList(e.topFeatures, 12)]);
        }
    }
    if (hasValidation) {
        if (v.targetFileName || v.targetFileId) {
            rows.push(["External Validation", "Target dataset", v.targetFileName || ("ID #" + v.targetFileId)]);
        }
        rows.push(["External Validation", "Evaluation mode", v.hasGroundTruth ? "Labeled ground truth" : "Blind inference"]);
        if (v.totalRows > 0) {
            rows.push(["External Validation", "External sample count", String(v.totalRows)]);
        }
        if (v.requiredFeaturesCount > 0) {
            var matchRatio =
                v.matchedFeaturesCount +
                " / " +
                v.requiredFeaturesCount +
                (v.matchPct !== null && typeof v.matchPct !== "undefined" ? " (" + fmtPct(v.matchPct, 1) + ")" : "");
            rows.push(["External Validation", "Feature alignment", matchRatio]);
        }
        if (v.ensembleMethod) {
            rows.push(["External Validation", "Ensemble aggregation", v.ensembleMethod]);
        }
        var valAuc = fmtNum(v.ensembleAuroc, 4);
        if (valAuc) {
            var valCi = formatDelongCI(v.delongCI);
            rows.push(["External Validation", "Ensemble AUROC (DeLong 95% CI)", valAuc + (valCi ? " (" + valCi + ")" : "")]);
        }
        if (fmtNum(v.decisionThreshold, 2) && (v.hasGroundTruth || v.accuracy !== null || v.balancedAccuracy !== null)) {
            rows.push(["External Validation", "Decision threshold", fmtNum(v.decisionThreshold, 2)]);
        }
        if (fmtNum(v.accuracy, 4)) {
            rows.push(["External Validation", "Accuracy", fmtNum(v.accuracy, 4)]);
        }
        if (fmtNum(v.balancedAccuracy, 4)) {
            rows.push(["External Validation", "Balanced accuracy", fmtNum(v.balancedAccuracy, 4)]);
        }
        if (fmtNum(v.brierScore, 4)) {
            rows.push(["External Validation", "Brier score", fmtNum(v.brierScore, 4)]);
        }
        if (fmtNum(v.ece, 4)) {
            rows.push(["External Validation", "ECE (calibration error)", fmtNum(v.ece, 4)]);
        }
        if (v.oodPct !== null && typeof v.oodPct !== "undefined") {
            var oodCell =
                (v.oodCount !== null && typeof v.oodCount !== "undefined" ? v.oodCount + " (" : "") +
                fmtPct(v.oodPct, 1) +
                (v.oodCount !== null && typeof v.oodCount !== "undefined" ? ")" : "") +
                (v.driftLevel ? " — " + v.driftLevel : "");
            rows.push(["External Validation", "Domain shift (outside 95% PCA ellipse)", oodCell]);
        }
        if (v.saveDatasetHash) {
            rows.push(["External Validation", "Saved artifact hash", "`" + v.saveDatasetHash + "`"]);
        }
    }

    if (rows.length > 0) {
        lines.push("| Stage | Parameter | Value |");
        lines.push("| --- | --- | --- |");
        for (var r = 0; r < rows.length; r++) {
            lines.push(
                "| " +
                    escapeMdCell(rows[r][0]) +
                    " | " +
                    escapeMdCell(rows[r][1]) +
                    " | " +
                    escapeMdCell(rows[r][2]) +
                    " |"
            );
        }
    } else {
        lines.push("_No workflow stage parameters have been recorded in this session yet._");
    }

    lines.push("");
    lines.push("## Pinned Figure Manifest");
    lines.push("");
    if (figs.length > 0) {
        lines.push("| Panel | Stage | Title | Files | Caption / Notes |");
        lines.push("| --- | --- | --- | --- | --- |");
        for (var f = 0; f < figs.length; f++) {
            var fig = figs[f] || {};
            var panelDisp = formatPanelDisplay(fig.panelLabel, f);
            var fileToken = formatPanelFileToken(fig.panelLabel, f);
            var slug = fig.slug ? String(fig.slug) : "figure_" + (f + 1);
            var fileRefs = [];
            if (fig.svgText || fig.svgBase64) {
                fileRefs.push("`figures/" + fileToken + "_" + slug + ".svg`");
            }
            if (fig.pngBase64) {
                fileRefs.push("`figures/" + fileToken + "_" + slug + ".png`");
            }
            var stageText = fig.stage ? String(fig.stage) : "general";
            lines.push(
                "| " +
                    escapeMdCell(panelDisp) +
                    " | " +
                    escapeMdCell(stageText) +
                    " | " +
                    escapeMdCell(fig.title || slug) +
                    " | " +
                    escapeMdCell(fileRefs.join(", ") || "—") +
                    " | " +
                    escapeMdCell(fig.caption || fig.subtitle || "—") +
                    " |"
            );
        }
    } else {
        lines.push("_No figures pinned yet. Click **+ Pin** on any Discovery, Exploration, or External Validation plot._");
    }

    lines.push("");
    lines.push("## Reproducibility Checklist");
    lines.push("");
    lines.push("- **Machine-readable receipt:** Inspect `reproducibility_receipt.json` included alongside this report for full structured session metadata.");
    lines.push("- **Vector graphics:** All pinned vector plots are stored as uncompressed UTF-8 `.svg` files under `figures/` for lossless editing in Adobe Illustrator, Inkscape, or LaTeX pipelines.");
    lines.push("- **Leakage controls:** Preprocessing parameters are fit solely within cross-validation training folds; external cohort PCA projections reuse training-only imputation and scaling.");
    lines.push("");

    return lines.join("\n");
}

/**
 * Generate a clean, JSON-serializable reproducibility receipt (omitting raw base64/SVG blobs).
 * @param {object} [snapshot]
 * @param {Array<object>} [figures]
 * @returns {object}
 */
export function generateReproducibilityReceipt(snapshot, figures) {
    var s = snapshot ? normalizeState(snapshot) : getSessionState();
    var figs = Array.isArray(figures) ? figures : [];
    var cleanFigures = [];
    for (var i = 0; i < figs.length; i++) {
        var fig = figs[i] || {};
        var fileToken = formatPanelFileToken(fig.panelLabel, i);
        var slug = fig.slug ? String(fig.slug) : "figure_" + (i + 1);
        var hasSvg = Boolean(fig.svgText || fig.svgBase64);
        var hasPng = Boolean(fig.pngBase64);
        cleanFigures.push({
            id: fig.id || null,
            order: typeof fig.order === "number" ? fig.order : i,
            panelLabel: fileToken,
            stage: fig.stage || "general",
            title: fig.title || "",
            subtitle: fig.subtitle || "",
            slug: slug,
            caption: fig.caption || "",
            files: {
                svg: hasSvg ? "figures/" + fileToken + "_" + slug + ".svg" : null,
                png: hasPng ? "figures/" + fileToken + "_" + slug + ".png" : null,
            },
            hasSvg: hasSvg,
            hasPng: hasPng,
            svgBytes: fig.svgText ? fig.svgText.length : fig.svgBase64 ? fig.svgBase64.length : 0,
            pngBytes: fig.pngBase64 ? Math.floor((fig.pngBase64.length * 3) / 4) : 0,
            pinnedAt: fig.pinnedAt || 0,
            updatedAt: fig.updatedAt || 0,
            meta: fig.meta && typeof fig.meta === "object" ? cloneValue(fig.meta) : {},
        });
    }
    return {
        schemaVersion: "1.0.0",
        platform: "PANDORA",
        generatedAt: new Date().toISOString(),
        stages: s,
        figures: cleanFigures,
    };
}

var closedLoopSession = {
    getSessionState: getSessionState,
    subscribeSession: subscribeSession,
    updateDiscoveryStage: updateDiscoveryStage,
    updateTrainingStage: updateTrainingStage,
    updateExplorationStage: updateExplorationStage,
    updateValidationStage: updateValidationStage,
    setBarCollapsed: setBarCollapsed,
    clearClosedLoopSession: clearClosedLoopSession,
    requestOpenFigurePack: requestOpenFigurePack,
    subscribeFigurePackUI: subscribeFigurePackUI,
    requestExplainFeatures: requestExplainFeatures,
    subscribeExplainFeatures: subscribeExplainFeatures,
    consumePendingExplainFeatures: consumePendingExplainFeatures,
    generateMethodsMarkdown: generateMethodsMarkdown,
    generateReproducibilityReceipt: generateReproducibilityReceipt,
};

export default closedLoopSession;
