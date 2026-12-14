/*
 * Per-user durable workspace persistence engine.
 *
 * Stores each authenticated user's workspace envelope strictly under:
 *   localStorage["pandora_ws_v1_" + uid]
 * ONLY when `uid > 0` has been verified by `/backend/user/details`.
 *
 * Enforces:
 *   - 250 ms debounced writes + synchronous flush on `pagehide` and hidden `visibilitychange`
 *   - 40-scope LRU for durable `viewStates`
 *   - 10-file LRU for Predictive Setup drafts (`draftsByFileId`)
 *   - <= 500 items for feature arrays (never storing `avaliableFeatures` or `datasetProfile`)
 *   - Bounded quick-switcher palette cache (<= 40 datasets, <= 30 queues)
 *   - ~250 KB serialized envelope cap with graceful oldest-entry eviction
 *
 * Kept strictly Babel 6 / Webpack 4 ES5-safe (no optional chaining, nullish coalescing,
 * object spread, or Promise.prototype.finally).
 */

export var PERSISTENCE_KEY_PREFIX = "pandora_ws_v1_";

var ENVELOPE_VERSION = 1;
var DEBOUNCE_MS = 250;
var MAX_VIEW_STATE_SCOPES = 40;
var MAX_PREDICTIVE_DRAFTS = 10;
var MAX_FEATURE_ARRAY = 500;
var MAX_PALETTE_DATASETS = 40;
var MAX_PALETTE_QUEUES = 30;
var MAX_SELECTED_FILES = 20;
var MAX_ENVELOPE_BYTES = 250 * 1024;

var LEGACY_EXACT_KEYS = {
    "main-selectedFiles": true,
    "main-workspace-currentDirectory": true,
    "user-auth_token": true,
    "user-user_id": true,
    "user-username": true,
    "user-role": true,
};

var _activeUid = 0;
var _memoryCache = Object.create(null);
var _dirtyUids = Object.create(null);
var _flushTimer = null;
var _lifecycleBound = false;

function getLocalStorageSafe() {
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            return window.localStorage;
        }
    } catch (e) {
        // Ignore SecurityError / private browsing restrictions
    }
    return null;
}

function getSessionStorageSafe() {
    try {
        if (typeof window !== "undefined" && window.sessionStorage) {
            return window.sessionStorage;
        }
    } catch (e) {
        // Ignore SecurityError / private browsing restrictions
    }
    return null;
}

function parsePositiveUid(raw) {
    if (typeof raw === "number") {
        return isFinite(raw) && raw > 0 && Math.floor(raw) === raw ? raw : 0;
    }
    if (typeof raw === "string") {
        var trimmed = raw.trim();
        if (!/^\d+$/.test(trimmed)) {
            return 0;
        }
        var parsed = parseInt(trimmed, 10);
        return isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return 0;
}

function normalizeFileIdKey(fileId) {
    var num = parsePositiveUid(fileId);
    if (num > 0) {
        return String(num);
    }
    if (typeof fileId === "string" && fileId.trim() !== "") {
        return fileId.trim().slice(0, 64);
    }
    return "";
}

function getEnvelopeKey(uid) {
    return PERSISTENCE_KEY_PREFIX + String(uid);
}

function isPlainObject(val) {
    return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function cloneJsonSafe(val) {
    if (val === null || typeof val === "undefined") {
        return val;
    }
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
        return val;
    }
    try {
        return JSON.parse(JSON.stringify(val));
    } catch (e) {
        return null;
    }
}

function getUtf8ByteLength(str) {
    if (typeof str !== "string" || str.length === 0) {
        return 0;
    }
    var bytes = 0;
    for (var i = 0; i < str.length; i++) {
        var code = str.charCodeAt(i);
        if (code < 0x80) {
            bytes += 1;
        } else if (code < 0x800) {
            bytes += 2;
        } else if (code >= 0xd800 && code <= 0xdbff) {
            bytes += 4;
            i += 1;
        } else {
            bytes += 3;
        }
    }
    return bytes;
}

function sanitizeFeatureArray(list) {
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_FEATURE_ARRAY) {
        return [];
    }
    var out = [];
    for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (typeof item === "string" || (typeof item === "number" && isFinite(item))) {
            out.push(item);
        }
    }
    return out;
}

function sanitizeScalarList(list, maxLen) {
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 100;
    if (!Array.isArray(list) || list.length === 0) {
        return [];
    }
    var out = [];
    for (var i = 0; i < list.length && out.length < limit; i++) {
        var item = list[i];
        if (typeof item === "string" || typeof item === "boolean" || (typeof item === "number" && isFinite(item))) {
            out.push(item);
        }
    }
    return out;
}

function sanitizeSelectedFileRecord(item) {
    if (!isPlainObject(item)) {
        return null;
    }
    var id = parsePositiveUid(item.id);
    if (id <= 0) {
        return null;
    }
    var rec = {
        id: id,
        basename: typeof item.basename === "string" ? item.basename.slice(0, 260) : "",
        extension: typeof item.extension === "string" ? item.extension.slice(0, 32) : "",
        item_type: typeof item.item_type === "number" && isFinite(item.item_type) ? item.item_type : (parseInt(item.item_type, 10) || 1),
    };
    if (typeof item.filename === "string" && item.filename !== "") {
        rec.filename = item.filename.slice(0, 260);
    }
    if (typeof item.display_filename === "string" && item.display_filename !== "") {
        rec.display_filename = item.display_filename.slice(0, 260);
    }
    if (typeof item.size === "number" && isFinite(item.size) && item.size >= 0) {
        rec.size = item.size;
    }
    return rec;
}

function sanitizeSelectedFiles(list) {
    if (!Array.isArray(list) || list.length === 0) {
        return [];
    }
    var out = [];
    for (var i = 0; i < list.length && out.length < MAX_SELECTED_FILES; i++) {
        var rec = sanitizeSelectedFileRecord(list[i]);
        if (rec) {
            out.push(rec);
        }
    }
    return out;
}

function sanitizeWorkspaceDirectory(rawDir) {
    if (typeof rawDir !== "string") {
        return "uploads";
    }
    var cleaned = rawDir.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    if (!cleaned || cleaned.indexOf("..") !== -1 || /[\x00-\x1f\x7f]/.test(cleaned)) {
        return "uploads";
    }
    var segments = cleaned.split("/").filter(function (seg) {
        return seg && seg !== "." && seg !== "..";
    });
    if (segments.length === 0 || segments[0] !== "uploads") {
        return "uploads";
    }
    return segments.join("/");
}

function sanitizeTerminalState(raw) {
    if (!isPlainObject(raw)) {
        return null;
    }
    var out = {};
    if (typeof raw.isTerminalOpen === "boolean") {
        out.isTerminalOpen = raw.isTerminalOpen;
    }
    if (typeof raw.mainTab === "string" && raw.mainTab !== "") {
        out.mainTab = raw.mainTab.slice(0, 40);
    }
    if (raw.activeTab === null || typeof raw.activeTab === "string") {
        out.activeTab = typeof raw.activeTab === "string" ? raw.activeTab.slice(0, 64) : null;
    }
    if (typeof raw.llmActiveTab === "string" && raw.llmActiveTab !== "") {
        out.llmActiveTab = raw.llmActiveTab.slice(0, 40);
    }
    if (typeof raw.terminalHeight === "number" && isFinite(raw.terminalHeight) && raw.terminalHeight > 0) {
        out.terminalHeight = Math.round(raw.terminalHeight);
    }
    if (typeof raw.isMaximized === "boolean") {
        out.isMaximized = raw.isMaximized;
    }
    if (raw.dockPosition === "bottom" || raw.dockPosition === "right" || raw.dockPosition === "float") {
        out.dockPosition = raw.dockPosition;
    }
    if (typeof raw.dockCustomized === "boolean") {
        out.dockCustomized = raw.dockCustomized;
    }
    if (typeof raw.terminalWidth === "number" && isFinite(raw.terminalWidth) && raw.terminalWidth > 0) {
        out.terminalWidth = Math.round(raw.terminalWidth);
    }
    if (raw.floatRect === null) {
        out.floatRect = null;
    } else if (isPlainObject(raw.floatRect)) {
        var fr = raw.floatRect;
        if (
            typeof fr.x === "number" && isFinite(fr.x) &&
            typeof fr.y === "number" && isFinite(fr.y) &&
            typeof fr.width === "number" && isFinite(fr.width) &&
            typeof fr.height === "number" && isFinite(fr.height)
        ) {
            out.floatRect = {
                x: Math.round(fr.x),
                y: Math.round(fr.y),
                width: Math.round(fr.width),
                height: Math.round(fr.height),
            };
        }
    }
    return Object.keys(out).length > 0 ? out : null;
}

function sanitizeAnalysisSection(raw) {
    if (!isPlainObject(raw)) {
        return {};
    }
    var copy = cloneJsonSafe(raw);
    if (!isPlainObject(copy)) {
        return {};
    }
    delete copy.avaliableFeatures;
    delete copy.datasetProfile;

    var filterOn = Boolean(
        copy.filterFeatures === true ||
        (isPlainObject(copy.filter) && copy.filter.features === true)
    );
    if (Object.prototype.hasOwnProperty.call(copy, "selectedFeatures")) {
        copy.selectedFeatures = filterOn ? [] : sanitizeFeatureArray(copy.selectedFeatures);
    } else if (filterOn) {
        copy.selectedFeatures = [];
    }
    if (Object.prototype.hasOwnProperty.call(copy, "excludeFeatures")) {
        copy.excludeFeatures = sanitizeFeatureArray(copy.excludeFeatures);
    }
    return copy;
}

function sanitizeExplorationSection(raw) {
    if (!isPlainObject(raw)) {
        return {};
    }
    var copy = cloneJsonSafe(raw);
    if (!isPlainObject(copy)) {
        return {};
    }
    delete copy.displayVariableImportance;
    return copy;
}

function sanitizeEditingSection(raw) {
    if (!isPlainObject(raw)) {
        return {};
    }
    var copy = cloneJsonSafe(raw);
    if (!isPlainObject(copy)) {
        return {};
    }
    if (Object.prototype.hasOwnProperty.call(copy, "selectedColumns")) {
        copy.selectedColumns = sanitizeFeatureArray(copy.selectedColumns);
    }
    if (isPlainObject(copy.tabs) && isPlainObject(copy.tabs.tsne) && isPlainObject(copy.tabs.tsne.mlSettingsForm)) {
        copy.tabs.tsne.mlSettingsForm.dataset = null;
    }
    return copy;
}

function sanitizePredictiveDraft(draft) {
    if (!isPlainObject(draft)) {
        return null;
    }
    var copy = cloneJsonSafe(draft);
    if (!isPlainObject(copy)) {
        return null;
    }
    delete copy.avaliableFeatures;
    delete copy.datasetProfile;

    var filterOn = Boolean(
        copy.filterFeatures === true ||
        (isPlainObject(copy.filter) && copy.filter.features === true)
    );
    if (filterOn) {
        copy.selectedFeatures = [];
    } else if (Object.prototype.hasOwnProperty.call(copy, "selectedFeatures")) {
        copy.selectedFeatures = sanitizeFeatureArray(copy.selectedFeatures);
    }
    if (Object.prototype.hasOwnProperty.call(copy, "excludeFeatures")) {
        copy.excludeFeatures = sanitizeFeatureArray(copy.excludeFeatures);
    }
    if (typeof copy.updatedAt !== "number" || !isFinite(copy.updatedAt) || copy.updatedAt <= 0) {
        copy.updatedAt = Date.now();
    }
    return copy;
}

function sanitizePaletteDatasetItem(item) {
    if (!isPlainObject(item)) {
        return null;
    }
    var id = parsePositiveUid(item.id);
    if (id <= 0) {
        return null;
    }
    return {
        id: id,
        basename: typeof item.basename === "string" ? item.basename.slice(0, 260) : "",
        filename: typeof item.filename === "string" ? item.filename.slice(0, 260) : "",
        extension: typeof item.extension === "string" ? item.extension.slice(0, 32) : "csv",
        item_type: typeof item.item_type === "number" && isFinite(item.item_type) ? item.item_type : 1,
        size: typeof item.size === "number" && isFinite(item.size) && item.size >= 0 ? item.size : 0,
    };
}

function sanitizePaletteQueueItem(item) {
    if (!isPlainObject(item)) {
        return null;
    }
    var id = parsePositiveUid(item.id);
    if (id <= 0) {
        return null;
    }
    var out = {
        id: id,
        name: typeof item.name === "string" ? item.name.slice(0, 260) : "",
        status: typeof item.status === "number" && isFinite(item.status) ? item.status : (parseInt(item.status, 10) || 0),
    };
    var optionalStrKeys = ["created", "created_at", "updated", "updated_at", "outcome", "outcome_mode", "file_name"];
    for (var i = 0; i < optionalStrKeys.length; i++) {
        var sk = optionalStrKeys[i];
        if (typeof item[sk] === "string" && item[sk] !== "") {
            out[sk] = item[sk].slice(0, 160);
        }
    }
    var optionalNumKeys = ["file_id", "total_models", "completed_models", "progress"];
    for (var j = 0; j < optionalNumKeys.length; j++) {
        var nk = optionalNumKeys[j];
        if (typeof item[nk] === "number" && isFinite(item[nk])) {
            out[nk] = item[nk];
        }
    }
    return out;
}

function sanitizePaletteCache(raw) {
    var src = isPlainObject(raw) ? raw : {};
    var datasets = [];
    var queues = [];
    var i;
    if (Array.isArray(src.datasets)) {
        for (i = 0; i < src.datasets.length && datasets.length < MAX_PALETTE_DATASETS; i++) {
            var ds = sanitizePaletteDatasetItem(src.datasets[i]);
            if (ds) {
                datasets.push(ds);
            }
        }
    }
    if (Array.isArray(src.queues)) {
        for (i = 0; i < src.queues.length && queues.length < MAX_PALETTE_QUEUES; i++) {
            var q = sanitizePaletteQueueItem(src.queues[i]);
            if (q) {
                queues.push(q);
            }
        }
    }
    var fetchedAt = typeof src.fetchedAt === "number" && isFinite(src.fetchedAt) && src.fetchedAt > 0 ? src.fetchedAt : 0;
    return {
        datasets: datasets,
        queues: queues,
        fetchedAt: fetchedAt,
    };
}

function trimLruMap(mapObj, maxEntries, tsField) {
    if (!isPlainObject(mapObj)) {
        return;
    }
    var keys = Object.keys(mapObj);
    if (keys.length <= maxEntries) {
        return;
    }
    keys.sort(function (a, b) {
        var aEntry = mapObj[a];
        var bEntry = mapObj[b];
        var aTs = isPlainObject(aEntry) && typeof aEntry[tsField] === "number" && isFinite(aEntry[tsField]) ? aEntry[tsField] : 0;
        var bTs = isPlainObject(bEntry) && typeof bEntry[tsField] === "number" && isFinite(bEntry[tsField]) ? bEntry[tsField] : 0;
        return aTs - bTs;
    });
    var removeCount = keys.length - maxEntries;
    for (var i = 0; i < removeCount; i++) {
        delete mapObj[keys[i]];
    }
}

function findOldestKey(mapObj, tsField) {
    if (!isPlainObject(mapObj)) {
        return null;
    }
    var keys = Object.keys(mapObj);
    if (keys.length === 0) {
        return null;
    }
    var oldestKey = keys[0];
    var oldestTs =
        isPlainObject(mapObj[oldestKey]) && typeof mapObj[oldestKey][tsField] === "number" && isFinite(mapObj[oldestKey][tsField])
            ? mapObj[oldestKey][tsField]
            : 0;
    for (var i = 1; i < keys.length; i++) {
        var k = keys[i];
        var entry = mapObj[k];
        var ts = isPlainObject(entry) && typeof entry[tsField] === "number" && isFinite(entry[tsField]) ? entry[tsField] : 0;
        if (ts < oldestTs) {
            oldestTs = ts;
            oldestKey = k;
        }
    }
    return oldestKey;
}

function createDefaultEnvelope() {
    return {
        version: ENVELOPE_VERSION,
        updatedAt: 0,
        main: {
            selectedFiles: [],
            workspaceDirectory: "uploads",
            language: "",
            sidebarOpened: null,
            terminal: null,
        },
        apps: {
            selectedPackageIds: null,
            analysis: {},
            exploration: {},
            editing: {},
        },
        viewStates: {},
        predictiveSetup: {
            draftsByFileId: {},
            advancedCollapseNames: [],
        },
        paletteCache: {
            datasets: [],
            queues: [],
            fetchedAt: 0,
        },
    };
}

function normalizeEnvelope(raw) {
    var env = createDefaultEnvelope();
    if (!isPlainObject(raw)) {
        return env;
    }
    if (typeof raw.updatedAt === "number" && isFinite(raw.updatedAt) && raw.updatedAt > 0) {
        env.updatedAt = raw.updatedAt;
    }
    if (isPlainObject(raw.main)) {
        env.main.selectedFiles = sanitizeSelectedFiles(raw.main.selectedFiles);
        env.main.workspaceDirectory = sanitizeWorkspaceDirectory(raw.main.workspaceDirectory);
        if (typeof raw.main.language === "string" && raw.main.language.trim() !== "") {
            env.main.language = raw.main.language.trim().slice(0, 16);
        }
        if (typeof raw.main.sidebarOpened === "boolean") {
            env.main.sidebarOpened = raw.main.sidebarOpened;
        }
        env.main.terminal = sanitizeTerminalState(raw.main.terminal);
    }
    if (isPlainObject(raw.apps)) {
        if (Array.isArray(raw.apps.selectedPackageIds)) {
            env.apps.selectedPackageIds = sanitizeScalarList(raw.apps.selectedPackageIds, MAX_FEATURE_ARRAY);
        } else {
            env.apps.selectedPackageIds = null;
        }
        env.apps.analysis = sanitizeAnalysisSection(raw.apps.analysis);
        env.apps.exploration = sanitizeExplorationSection(raw.apps.exploration);
        env.apps.editing = sanitizeEditingSection(raw.apps.editing);
    }
    if (isPlainObject(raw.viewStates)) {
        var vsKeys = Object.keys(raw.viewStates);
        for (var i = 0; i < vsKeys.length; i++) {
            var scope = vsKeys[i];
            var entry = raw.viewStates[scope];
            if (!scope || !isPlainObject(entry) || typeof entry.data === "undefined") {
                continue;
            }
            var clonedData = cloneJsonSafe(entry.data);
            if (typeof clonedData === "undefined" || clonedData === null) {
                continue;
            }
            env.viewStates[scope] = {
                data: clonedData,
                ts: typeof entry.ts === "number" && isFinite(entry.ts) && entry.ts > 0 ? entry.ts : 0,
            };
        }
        trimLruMap(env.viewStates, MAX_VIEW_STATE_SCOPES, "ts");
    }
    if (isPlainObject(raw.predictiveSetup)) {
        if (isPlainObject(raw.predictiveSetup.draftsByFileId)) {
            var dKeys = Object.keys(raw.predictiveSetup.draftsByFileId);
            for (var j = 0; j < dKeys.length; j++) {
                var fidKey = normalizeFileIdKey(dKeys[j]);
                if (!fidKey) {
                    continue;
                }
                var cleanDraft = sanitizePredictiveDraft(raw.predictiveSetup.draftsByFileId[dKeys[j]]);
                if (cleanDraft) {
                    env.predictiveSetup.draftsByFileId[fidKey] = cleanDraft;
                }
            }
            trimLruMap(env.predictiveSetup.draftsByFileId, MAX_PREDICTIVE_DRAFTS, "updatedAt");
        }
        if (Array.isArray(raw.predictiveSetup.advancedCollapseNames)) {
            env.predictiveSetup.advancedCollapseNames = sanitizeScalarList(raw.predictiveSetup.advancedCollapseNames, 30);
        }
    }
    env.paletteCache = sanitizePaletteCache(raw.paletteCache);
    return env;
}

function getOrLoadInternalEnvelope(uid) {
    var key = String(uid);
    if (_memoryCache[key]) {
        return _memoryCache[key];
    }
    var storage = getLocalStorageSafe();
    var env = createDefaultEnvelope();
    if (storage) {
        try {
            var raw = storage.getItem(getEnvelopeKey(uid));
            if (typeof raw === "string" && raw !== "") {
                env = normalizeEnvelope(JSON.parse(raw));
            }
        } catch (e) {
            env = createDefaultEnvelope();
        }
    }
    _memoryCache[key] = env;
    return env;
}

function serializeBoundedEnvelope(env) {
    trimLruMap(env.viewStates, MAX_VIEW_STATE_SCOPES, "ts");
    trimLruMap(env.predictiveSetup.draftsByFileId, MAX_PREDICTIVE_DRAFTS, "updatedAt");

    var serialized = JSON.stringify(env);
    var guard = 0;
    while (getUtf8ByteLength(serialized) > MAX_ENVELOPE_BYTES && guard < 120) {
        guard += 1;
        var oldestVs = findOldestKey(env.viewStates, "ts");
        if (oldestVs !== null) {
            delete env.viewStates[oldestVs];
            serialized = JSON.stringify(env);
            continue;
        }
        var oldestDraft = findOldestKey(env.predictiveSetup.draftsByFileId, "updatedAt");
        if (oldestDraft !== null) {
            delete env.predictiveSetup.draftsByFileId[oldestDraft];
            serialized = JSON.stringify(env);
            continue;
        }
        if (env.paletteCache.datasets.length > 0 || env.paletteCache.queues.length > 0) {
            env.paletteCache = { datasets: [], queues: [], fetchedAt: 0 };
            serialized = JSON.stringify(env);
            continue;
        }
        if (
            (Array.isArray(env.apps.analysis.selectedFeatures) && env.apps.analysis.selectedFeatures.length > 0) ||
            (Array.isArray(env.apps.analysis.excludeFeatures) && env.apps.analysis.excludeFeatures.length > 0) ||
            (Array.isArray(env.apps.editing.selectedColumns) && env.apps.editing.selectedColumns.length > 0)
        ) {
            env.apps.analysis.selectedFeatures = [];
            env.apps.analysis.excludeFeatures = [];
            env.apps.editing.selectedColumns = [];
            serialized = JSON.stringify(env);
            continue;
        }
        break;
    }
    return serialized;
}

function writeEnvelopeToDisk(uid, env) {
    var storage = getLocalStorageSafe();
    if (!storage) {
        return false;
    }
    var storageKey = getEnvelopeKey(uid);
    try {
        var payload = serializeBoundedEnvelope(env);
        storage.setItem(storageKey, payload);
        return true;
    } catch (e) {
        // QuotaExceededError fallback: shed non-essential caches and retry once
        try {
            env.viewStates = {};
            env.paletteCache = { datasets: [], queues: [], fetchedAt: 0 };
            var trimmedPayload = serializeBoundedEnvelope(env);
            storage.setItem(storageKey, trimmedPayload);
            return true;
        } catch (retryErr) {
            return false;
        }
    }
}

function handleVisibilityChange() {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        flushUserWorkspace();
    }
}

function ensureLifecycleListeners() {
    if (_lifecycleBound || typeof window === "undefined") {
        return;
    }
    _lifecycleBound = true;
    try {
        if (typeof window.addEventListener === "function") {
            window.addEventListener("pagehide", flushUserWorkspace);
        }
        if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
            document.addEventListener("visibilitychange", handleVisibilityChange);
        }
    } catch (e) {
        // Ignore restricted environments
    }
}

function markDirtyAndScheduleFlush(uid) {
    ensureLifecycleListeners();
    _dirtyUids[String(uid)] = true;
    if (_flushTimer !== null) {
        clearTimeout(_flushTimer);
    }
    _flushTimer = setTimeout(function () {
        _flushTimer = null;
        flushUserWorkspace();
    }, DEBOUNCE_MS);
}

function applySectionPatch(env, section, patch) {
    if (!isPlainObject(patch)) {
        return;
    }
    if (section === "main") {
        if (Object.prototype.hasOwnProperty.call(patch, "selectedFiles")) {
            env.main.selectedFiles = sanitizeSelectedFiles(patch.selectedFiles);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "workspaceDirectory")) {
            env.main.workspaceDirectory = sanitizeWorkspaceDirectory(patch.workspaceDirectory);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "language") && typeof patch.language === "string") {
            env.main.language = patch.language.trim().slice(0, 16);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "sidebarOpened") && typeof patch.sidebarOpened === "boolean") {
            env.main.sidebarOpened = patch.sidebarOpened;
        }
        if (Object.prototype.hasOwnProperty.call(patch, "terminal")) {
            if (patch.terminal === null) {
                env.main.terminal = null;
            } else if (isPlainObject(patch.terminal)) {
                var mergedTerm = Object.assign({}, isPlainObject(env.main.terminal) ? env.main.terminal : {}, patch.terminal);
                env.main.terminal = sanitizeTerminalState(mergedTerm);
            }
        }
        return;
    }

    if (section === "apps") {
        if (Object.prototype.hasOwnProperty.call(patch, "selectedPackageIds")) {
            env.apps.selectedPackageIds = Array.isArray(patch.selectedPackageIds)
                ? sanitizeScalarList(patch.selectedPackageIds, MAX_FEATURE_ARRAY)
                : null;
        }
        if (isPlainObject(patch.analysis)) {
            var nextAnalysis = Object.assign({}, env.apps.analysis, patch.analysis);
            if (isPlainObject(env.apps.analysis.filter) || isPlainObject(patch.analysis.filter)) {
                nextAnalysis.filter = Object.assign(
                    {},
                    isPlainObject(env.apps.analysis.filter) ? env.apps.analysis.filter : {},
                    isPlainObject(patch.analysis.filter) ? patch.analysis.filter : {}
                );
            }
            env.apps.analysis = sanitizeAnalysisSection(nextAnalysis);
        }
        if (isPlainObject(patch.exploration)) {
            env.apps.exploration = sanitizeExplorationSection(Object.assign({}, env.apps.exploration, patch.exploration));
        }
        if (isPlainObject(patch.editing)) {
            var nextEditing = Object.assign({}, env.apps.editing, patch.editing);
            if (isPlainObject(env.apps.editing.tabs) || isPlainObject(patch.editing.tabs)) {
                var prevTabs = isPlainObject(env.apps.editing.tabs) ? env.apps.editing.tabs : {};
                var patchTabs = isPlainObject(patch.editing.tabs) ? patch.editing.tabs : {};
                var nextTabs = Object.assign({}, prevTabs, patchTabs);
                if (isPlainObject(prevTabs.tsne) || isPlainObject(patchTabs.tsne)) {
                    nextTabs.tsne = Object.assign(
                        {},
                        isPlainObject(prevTabs.tsne) ? prevTabs.tsne : {},
                        isPlainObject(patchTabs.tsne) ? patchTabs.tsne : {}
                    );
                }
                nextEditing.tabs = nextTabs;
            }
            env.apps.editing = sanitizeEditingSection(nextEditing);
        }
        return;
    }

    if (section === "viewStates") {
        var vsKeys = Object.keys(patch);
        for (var i = 0; i < vsKeys.length; i++) {
            var sk = vsKeys[i];
            var entry = patch[sk];
            if (entry === null || typeof entry === "undefined") {
                delete env.viewStates[sk];
            } else if (isPlainObject(entry) && Object.prototype.hasOwnProperty.call(entry, "data")) {
                env.viewStates[sk] = {
                    data: cloneJsonSafe(entry.data),
                    ts: typeof entry.ts === "number" && isFinite(entry.ts) ? entry.ts : Date.now(),
                };
            } else {
                env.viewStates[sk] = {
                    data: cloneJsonSafe(entry),
                    ts: Date.now(),
                };
            }
        }
        trimLruMap(env.viewStates, MAX_VIEW_STATE_SCOPES, "ts");
        return;
    }

    if (section === "predictiveSetup") {
        if (isPlainObject(patch.draftsByFileId)) {
            var dKeys = Object.keys(patch.draftsByFileId);
            for (var j = 0; j < dKeys.length; j++) {
                var fidKey = normalizeFileIdKey(dKeys[j]);
                if (!fidKey) {
                    continue;
                }
                var draftVal = patch.draftsByFileId[dKeys[j]];
                if (draftVal === null || typeof draftVal === "undefined") {
                    delete env.predictiveSetup.draftsByFileId[fidKey];
                } else {
                    var cleanDraft = sanitizePredictiveDraft(draftVal);
                    if (cleanDraft) {
                        env.predictiveSetup.draftsByFileId[fidKey] = cleanDraft;
                    }
                }
            }
            trimLruMap(env.predictiveSetup.draftsByFileId, MAX_PREDICTIVE_DRAFTS, "updatedAt");
        }
        if (Array.isArray(patch.advancedCollapseNames)) {
            env.predictiveSetup.advancedCollapseNames = sanitizeScalarList(patch.advancedCollapseNames, 30);
        }
        return;
    }

    if (section === "paletteCache") {
        var mergedPalette = Object.assign({}, env.paletteCache, patch);
        env.paletteCache = sanitizePaletteCache(mergedPalette);
    }
}

export function setActivePersistenceUser(uid) {
    var nextUid = parsePositiveUid(uid);
    if (_activeUid > 0 && _activeUid !== nextUid) {
        flushUserWorkspace();
    }
    _activeUid = nextUid;
    if (nextUid <= 0) {
        _memoryCache = Object.create(null);
        _dirtyUids = Object.create(null);
    } else {
        ensureLifecycleListeners();
    }
    return _activeUid;
}

export function getActivePersistenceUser() {
    return _activeUid;
}

export function loadUserWorkspace(uid) {
    var targetUid = parsePositiveUid(uid);
    if (targetUid <= 0) {
        return createDefaultEnvelope();
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    return normalizeEnvelope(cloneJsonSafe(env));
}

export function saveUserWorkspacePatch(uid, section, patch) {
    var targetUid = parsePositiveUid(uid);
    if (targetUid <= 0) {
        return false;
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    if (!section && isPlainObject(patch)) {
        var sections = ["main", "apps", "viewStates", "predictiveSetup", "paletteCache"];
        for (var i = 0; i < sections.length; i++) {
            var sec = sections[i];
            if (isPlainObject(patch[sec])) {
                applySectionPatch(env, sec, patch[sec]);
            }
        }
    } else if (typeof section === "string" && isPlainObject(patch)) {
        applySectionPatch(env, section, patch);
    } else {
        return false;
    }
    env.updatedAt = Date.now();
    markDirtyAndScheduleFlush(targetUid);
    return true;
}

export function flushUserWorkspace() {
    if (_flushTimer !== null) {
        clearTimeout(_flushTimer);
        _flushTimer = null;
    }
    var dirtyKeys = Object.keys(_dirtyUids);
    if (dirtyKeys.length === 0) {
        return false;
    }
    var wroteAny = false;
    for (var i = 0; i < dirtyKeys.length; i++) {
        var uidStr = dirtyKeys[i];
        delete _dirtyUids[uidStr];
        var uid = parsePositiveUid(uidStr);
        var env = _memoryCache[uidStr];
        if (uid > 0 && env) {
            if (writeEnvelopeToDisk(uid, env)) {
                wroteAny = true;
            }
        }
    }
    return wroteAny;
}

export function readDurableViewState(scope) {
    if (_activeUid <= 0 || !scope || typeof scope !== "string") {
        return null;
    }
    var env = getOrLoadInternalEnvelope(_activeUid);
    if (!isPlainObject(env.viewStates) || !Object.prototype.hasOwnProperty.call(env.viewStates, scope)) {
        return null;
    }
    var entry = env.viewStates[scope];
    if (!isPlainObject(entry) || typeof entry.data === "undefined" || entry.data === null) {
        return null;
    }
    entry.ts = Date.now();
    return cloneJsonSafe(entry.data);
}

export function writeDurableViewState(scope, value) {
    if (_activeUid <= 0 || !scope || typeof scope !== "string") {
        return false;
    }
    if (value === null || typeof value === "undefined") {
        return removeDurableViewState(scope);
    }
    var cloned = cloneJsonSafe(value);
    if (typeof cloned === "undefined" || cloned === null) {
        return false;
    }
    var env = getOrLoadInternalEnvelope(_activeUid);
    env.viewStates[scope] = {
        data: cloned,
        ts: Date.now(),
    };
    trimLruMap(env.viewStates, MAX_VIEW_STATE_SCOPES, "ts");
    env.updatedAt = Date.now();
    markDirtyAndScheduleFlush(_activeUid);
    return true;
}

export function removeDurableViewState(scope) {
    if (_activeUid <= 0 || !scope || typeof scope !== "string") {
        return false;
    }
    var env = getOrLoadInternalEnvelope(_activeUid);
    if (isPlainObject(env.viewStates) && Object.prototype.hasOwnProperty.call(env.viewStates, scope)) {
        delete env.viewStates[scope];
        env.updatedAt = Date.now();
        markDirtyAndScheduleFlush(_activeUid);
        return true;
    }
    return false;
}

export function savePredictiveDraft(uid, fileId, draft) {
    var targetUid = parsePositiveUid(uid);
    var fidKey = normalizeFileIdKey(fileId);
    if (targetUid <= 0 || !fidKey || !isPlainObject(draft)) {
        return false;
    }
    var cleanDraft = sanitizePredictiveDraft(draft);
    if (!cleanDraft) {
        return false;
    }
    cleanDraft.updatedAt = Date.now();
    var env = getOrLoadInternalEnvelope(targetUid);
    env.predictiveSetup.draftsByFileId[fidKey] = cleanDraft;
    trimLruMap(env.predictiveSetup.draftsByFileId, MAX_PREDICTIVE_DRAFTS, "updatedAt");
    env.updatedAt = Date.now();
    markDirtyAndScheduleFlush(targetUid);
    return true;
}

export function loadPredictiveDraft(uid, fileId) {
    var targetUid = parsePositiveUid(uid);
    var fidKey = normalizeFileIdKey(fileId);
    if (targetUid <= 0 || !fidKey) {
        return null;
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    var map = env.predictiveSetup && env.predictiveSetup.draftsByFileId ? env.predictiveSetup.draftsByFileId : null;
    if (!map || !Object.prototype.hasOwnProperty.call(map, fidKey)) {
        return null;
    }
    return cloneJsonSafe(map[fidKey]);
}

export function clearPredictiveDraft(uid, fileId) {
    var targetUid = parsePositiveUid(uid);
    var fidKey = normalizeFileIdKey(fileId);
    if (targetUid <= 0 || !fidKey) {
        return false;
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    var map = env.predictiveSetup && env.predictiveSetup.draftsByFileId ? env.predictiveSetup.draftsByFileId : null;
    if (map && Object.prototype.hasOwnProperty.call(map, fidKey)) {
        delete map[fidKey];
        env.updatedAt = Date.now();
        markDirtyAndScheduleFlush(targetUid);
        return true;
    }
    return false;
}

export function savePaletteCache(uid, datasets, queues) {
    var targetUid = parsePositiveUid(uid);
    if (targetUid <= 0) {
        return false;
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    env.paletteCache = sanitizePaletteCache({
        datasets: Array.isArray(datasets) ? datasets : [],
        queues: Array.isArray(queues) ? queues : [],
        fetchedAt: Date.now(),
    });
    env.updatedAt = Date.now();
    markDirtyAndScheduleFlush(targetUid);
    return true;
}

export function loadPaletteCache(uid) {
    var targetUid = parsePositiveUid(uid);
    if (targetUid <= 0) {
        return { datasets: [], queues: [], fetchedAt: 0 };
    }
    var env = getOrLoadInternalEnvelope(targetUid);
    return sanitizePaletteCache(cloneJsonSafe(env.paletteCache));
}

function purgeLegacyKeysFromStorage(storage) {
    if (!storage) {
        return;
    }
    try {
        var toRemove = [];
        for (var i = 0; i < storage.length; i++) {
            var key = storage.key(i);
            if (!key || key.indexOf(PERSISTENCE_KEY_PREFIX) === 0) {
                continue;
            }
            if (key.indexOf("apps-pandora-") === 0 || LEGACY_EXACT_KEYS[key] === true) {
                toRemove.push(key);
            }
        }
        for (var j = 0; j < toRemove.length; j++) {
            storage.removeItem(toRemove[j]);
        }
    } catch (e) {
        // Ignore storage errors
    }
}

export function clearGlobalLegacyWorkspaceKeys() {
    purgeLegacyKeysFromStorage(getLocalStorageSafe());
    purgeLegacyKeysFromStorage(getSessionStorageSafe());
}
