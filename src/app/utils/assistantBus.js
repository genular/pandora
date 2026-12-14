/**
 * Lightweight zero-dependency event and ring-buffer bus for the PANDORA AI Assistant.
 *
 * Initial-bundle modules (`request.js`, `plotCache.js`, `store/modules/user.js`,
 * `Layout.vue`, `InteractiveScatter`, `FigurePackDrawer`) import this small bus directly
 * so the full DOM-scraping, vision-rasterizing, and prompt-serializing implementation in
 * `assistantScreenContext.js` is only downloaded when the async `TerminalComponent` chunk
 * (or on-demand figure rasterization) is actually needed.
 *
 * Strictly Babel-6 / ES5-compatible (no optional chaining, nullish coalescing,
 * object spread, async/await, or Promise.prototype.finally).
 */

var MAX_RING_ENTRIES = 3;
var MAX_PENDING_RAW_ENTRIES = 6;
var MAX_CUSTOM_SNAPSHOT_KEYS = 8;
var MAX_PRECOMPACT_DEPTH = 6;
var MAX_PRECOMPACT_ARRAY = 4000;
var MAX_PRECOMPACT_STR = 1500;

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

var DROP_KEY_RE = /(svg|png|jpg|jpeg|webp|image|img|base64|binary|rdata|pdf|blob|html|token|secret|password|api_?key|authorization|cookie|saveObjectHash|saveDatasetHash)$/i;
var BASE64_LIKE_RE = /^[A-Za-z0-9+\/_=-]{120,}$/;
var EMBEDDED_BASE64_RE = /[A-Za-z0-9+\/_=-]{120,}/;
var DATA_OR_SVG_START_RE = /^(?:data:image\/|<svg|<\?xml)/i;
var CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g;

var _state = {
    recentAnalytics: [],
    pendingAnalytics: [],
    customSnapshots: Object.create(null),
    customSnapshotOrder: [],
    pendingCustomSnapshots: Object.create(null),
    contextListeners: [],
    askListeners: [],
    pendingAsk: null,
    processors: null,
};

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

export function __extractUrlPath(url) {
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

export function __getCurrentHashRoute() {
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

export function __isBinaryLikeObject(val) {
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

/**
 * Strip binary blobs, image/SVG/base64 strings, and secret keys before buffering
 * raw analytics payloads while `assistantScreenContext.js` is not yet loaded.
 */
function stripHeavyBlobs(value, depth, seen) {
    if (value === null || typeof value === "undefined") {
        return undefined;
    }
    var t = typeof value;
    if (t === "boolean") {
        return value;
    }
    if (t === "number") {
        return isFinite(value) ? value : undefined;
    }
    if (t === "string") {
        var trimmed = value.trim();
        if (!trimmed || trimmed.length > MAX_PRECOMPACT_STR) {
            return undefined;
        }
        if (
            DATA_OR_SVG_START_RE.test(trimmed) ||
            trimmed.indexOf("data:image/") !== -1 ||
            /<svg[\s>]/i.test(trimmed) ||
            BASE64_LIKE_RE.test(trimmed) ||
            EMBEDDED_BASE64_RE.test(trimmed)
        ) {
            return undefined;
        }
        return value;
    }
    if (t !== "object" || __isBinaryLikeObject(value)) {
        return undefined;
    }
    if (value instanceof Date) {
        return isFinite(value.getTime()) ? value.toISOString() : undefined;
    }
    if (seen.indexOf(value) !== -1) {
        return undefined;
    }

    if (Array.isArray(value)) {
        if (value.length === 0) {
            return depth === 0 ? [] : undefined;
        }
        if (depth >= MAX_PRECOMPACT_DEPTH) {
            return { _count: value.length };
        }
        seen.push(value);
        var limit = Math.min(value.length, MAX_PRECOMPACT_ARRAY);
        var outArr = [];
        for (var i = 0; i < limit; i++) {
            var item = stripHeavyBlobs(value[i], depth + 1, seen);
            if (typeof item !== "undefined") {
                outArr.push(item);
            }
        }
        seen.pop();
        return outArr.length > 0 ? outArr : depth === 0 ? [] : undefined;
    }

    if (depth >= MAX_PRECOMPACT_DEPTH) {
        return undefined;
    }

    seen.push(value);
    var keys = Object.keys(value);
    var outObj = {};
    var kept = 0;
    for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        if (!key || DROP_KEY_RE.test(key)) {
            continue;
        }
        var child = stripHeavyBlobs(value[key], depth + 1, seen);
        if (typeof child === "undefined") {
            continue;
        }
        outObj[key] = child;
        kept += 1;
    }
    seen.pop();

    return kept > 0 ? outObj : depth === 0 ? {} : undefined;
}

function sanitizePendingParams(params) {
    if (!params) {
        return null;
    }
    var src = params;
    if (typeof src === "string") {
        var trimmed = src.trim();
        if (!trimmed || trimmed.charAt(0) !== "{") {
            return null;
        }
        try {
            src = JSON.parse(trimmed);
        } catch (e) {
            return null;
        }
    }
    if (!src || typeof src !== "object" || Array.isArray(src) || __isBinaryLikeObject(src)) {
        return null;
    }
    var cleaned = stripHeavyBlobs(src, 0, []);
    return cleaned && typeof cleaned === "object" && !Array.isArray(cleaned) && Object.keys(cleaned).length > 0
        ? cleaned
        : null;
}

export function __getAssistantBusState() {
    return _state;
}

export function __notifyAssistantContextListeners() {
    notifyList(_state.contextListeners, getRecentAnalyticsSummary());
}

export function __registerAssistantBusProcessors(processors) {
    _state.processors = processors || null;
    if (_state.processors && typeof _state.processors.flushPending === "function") {
        _state.processors.flushPending();
    }
}

/**
 * Passively tap and record analytics JSON responses in an in-memory ring buffer.
 * Delegates immediately to the full compactor once `assistantScreenContext.js` is loaded,
 * or safely strips heavy blobs and defers compaction until then.
 * @param {string} url
 * @param {*} params
 * @param {*} responseData
 */
export function recordAnalyticsResponse(url, params, responseData) {
    var path = __extractUrlPath(url);
    if (!shouldRecordPath(path)) {
        return;
    }
    if (!responseData || typeof responseData !== "object" || __isBinaryLikeObject(responseData)) {
        return;
    }
    if (responseData.success === false) {
        return;
    }
    var route = __getCurrentHashRoute();
    var nowMs = Date.now();

    if (_state.processors && typeof _state.processors.recordAnalytics === "function") {
        _state.processors.recordAnalytics(path, route, nowMs, params, responseData, false);
        return;
    }

    var safeData = stripHeavyBlobs(responseData, 0, []);
    if (!safeData || typeof safeData !== "object" || Object.keys(safeData).length === 0) {
        return;
    }
    var endpoint = path.slice(0, 140);
    var dedupeKey = endpoint + "|" + route;
    for (var i = _state.pendingAnalytics.length - 1; i >= 0; i--) {
        if (_state.pendingAnalytics[i].dedupeKey === dedupeKey) {
            _state.pendingAnalytics.splice(i, 1);
        }
    }
    _state.pendingAnalytics.unshift({
        dedupeKey: dedupeKey,
        path: path,
        endpoint: endpoint,
        route: route,
        capturedAt: nowMs,
        params: sanitizePendingParams(params),
        responseData: safeData,
    });
    if (_state.pendingAnalytics.length > MAX_PENDING_RAW_ENTRIES) {
        _state.pendingAnalytics.length = MAX_PENDING_RAW_ENTRIES;
    }
    __notifyAssistantContextListeners();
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
    if (_state.processors && typeof _state.processors.publishSnapshot === "function") {
        _state.processors.publishSnapshot(cleanKey, snapshot, false);
        return;
    }

    var safeSnap = stripHeavyBlobs(snapshot, 0, []);
    if (typeof safeSnap === "undefined") {
        return;
    }
    if (typeof safeSnap === "object" && safeSnap !== null && Object.keys(safeSnap).length === 0) {
        return;
    }
    delete _state.customSnapshots[cleanKey];
    _state.pendingCustomSnapshots[cleanKey] = safeSnap;
    var existingIdx = _state.customSnapshotOrder.indexOf(cleanKey);
    if (existingIdx !== -1) {
        _state.customSnapshotOrder.splice(existingIdx, 1);
    }
    _state.customSnapshotOrder.push(cleanKey);
    while (_state.customSnapshotOrder.length > MAX_CUSTOM_SNAPSHOT_KEYS) {
        var oldest = _state.customSnapshotOrder.shift();
        delete _state.customSnapshots[oldest];
        delete _state.pendingCustomSnapshots[oldest];
    }
    __notifyAssistantContextListeners();
}

/**
 * Clear a single published snapshot key, or reset all captured context on logout.
 * @param {string} [key]
 */
export function clearAssistantContext(key) {
    if (typeof key === "string" && key.trim() !== "") {
        var cleanKey = key.trim();
        var removed = false;
        if (Object.prototype.hasOwnProperty.call(_state.customSnapshots, cleanKey)) {
            delete _state.customSnapshots[cleanKey];
            removed = true;
        }
        if (Object.prototype.hasOwnProperty.call(_state.pendingCustomSnapshots, cleanKey)) {
            delete _state.pendingCustomSnapshots[cleanKey];
            removed = true;
        }
        var idx = _state.customSnapshotOrder.indexOf(cleanKey);
        if (idx !== -1) {
            _state.customSnapshotOrder.splice(idx, 1);
            removed = true;
        }
        if (removed) {
            __notifyAssistantContextListeners();
        }
        return;
    }
    _state.recentAnalytics = [];
    _state.pendingAnalytics = [];
    _state.customSnapshots = Object.create(null);
    _state.pendingCustomSnapshots = Object.create(null);
    _state.customSnapshotOrder = [];
    _state.pendingAsk = null;
    notifyList(_state.contextListeners, []);
}

/**
 * Return lightweight summary entries for UI Context popover badges/chips.
 * @returns {Array<{ key: string, label: string, endpoint: string, route: string, capturedAt: number }>}
 */
export function getRecentAnalyticsSummary() {
    if (_state.processors && typeof _state.processors.flushPending === "function") {
        _state.processors.flushPending();
    }
    var out = [];
    var i;
    for (i = 0; i < _state.recentAnalytics.length; i++) {
        var item = _state.recentAnalytics[i];
        out.push({
            key: item.key,
            label: item.label,
            endpoint: item.endpoint,
            route: item.route,
            capturedAt: item.capturedAt,
        });
    }
    if (out.length === 0 && _state.pendingAnalytics.length > 0) {
        var limit = Math.min(_state.pendingAnalytics.length, MAX_RING_ENTRIES);
        for (i = 0; i < limit; i++) {
            var pending = _state.pendingAnalytics[i];
            out.push({
                key: pending.dedupeKey,
                label: pending.endpoint,
                endpoint: pending.endpoint,
                route: pending.route,
                capturedAt: pending.capturedAt,
            });
        }
    }
    return out;
}

/**
 * Subscribe to context registry changes. Returns an idempotent unsubscribe function.
 * @param {Function} listener
 * @returns {Function}
 */
export function subscribeAssistantContext(listener) {
    return addListener(_state.contextListeners, listener);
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
    var contextKey =
        typeof p.contextKey === "string" ? p.contextKey.replace(CONTROL_CHARS_RE, "").trim().slice(0, 64) : "";
    var hasSnapshot = typeof p.contextSnapshot !== "undefined" && p.contextSnapshot !== null;
    if (contextKey && hasSnapshot) {
        publishAssistantContext(contextKey, p.contextSnapshot);
    }
    _state.pendingAsk = {
        prompt: prompt,
        images: images,
        autoSend: Boolean(p.autoSend),
        contextKey: contextKey,
        contextSnapshot: hasSnapshot ? p.contextSnapshot : null,
    };
    var emitted = cloneAskRecord(_state.pendingAsk);
    notifyList(_state.askListeners, emitted);
    return cloneAskRecord(emitted);
}

/**
 * Pop and return the pending queued "Ask AI" request, if any.
 * @returns {object|null}
 */
export function consumePendingAskAssistant() {
    if (!_state.pendingAsk) {
        return null;
    }
    var next = cloneAskRecord(_state.pendingAsk);
    _state.pendingAsk = null;
    return next;
}

/**
 * Subscribe to `requestAskAssistant` handoff notifications. Returns an idempotent unsubscribe function.
 * @param {Function} listener
 * @returns {Function}
 */
export function subscribeAskAssistant(listener) {
    return addListener(_state.askListeners, listener);
}
