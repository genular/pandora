/**
 * Lightweight shared bus for tracking active supervised-learning queue tasks
 * and detecting terminal completion transitions across route changes & reloads.
 * Strictly Babel-6 / ES5-compatible.
 */
import estore from "@/utils/storage/settings";

export var ACTIVE_POLL_STATUSES = [0, 1, 3, 4, 8];
export var TERMINAL_SUCCESS = 5;
export var TERMINAL_ERROR = 6;

var STORAGE_ACTIVE_PREFIX = "pandora:active_queue_tasks:";
var STORAGE_NOTIFIED_PREFIX = "pandora:notified_queue_tasks:";
var MAX_NOTIFIED_HISTORY = 40;
var MAX_MISSING_FULL_POLLS = 2;
var FAST_POLL_WINDOW_MS = 180000;

var _activeMap = Object.create(null);
var _notifiedKeys = [];
var _notifiedSet = Object.create(null);
var _listeners = [];
var _lastSnapshotAt = 0;
var _hydratedUserKey = null;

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

function getCurrentUserKey() {
    try {
        var uid = estore.get("user-user_id");
        if (uid !== null && typeof uid !== "undefined" && String(uid).trim() !== "" && String(uid) !== "0") {
            return String(uid).trim();
        }
        var uname = estore.get("user-username");
        if (typeof uname === "string" && uname.trim() !== "") {
            return uname.trim();
        }
    } catch (e) {
        // Ignore storage read errors
    }
    return "anon";
}

function resetInMemoryState() {
    _activeMap = Object.create(null);
    _notifiedKeys = [];
    _notifiedSet = Object.create(null);
}

function ensureHydrated() {
    var userKey = getCurrentUserKey();
    if (_hydratedUserKey === userKey) {
        return userKey;
    }
    _hydratedUserKey = userKey;
    resetInMemoryState();

    var storage = getSessionStorageSafe();
    if (!storage) {
        return userKey;
    }
    try {
        var rawActive = storage.getItem(STORAGE_ACTIVE_PREFIX + userKey);
        if (rawActive) {
            var parsedActive = JSON.parse(rawActive);
            if (parsedActive && typeof parsedActive === "object" && !Array.isArray(parsedActive)) {
                var aKeys = Object.keys(parsedActive);
                for (var i = 0; i < aKeys.length; i++) {
                    var k = aKeys[i];
                    var entry = parsedActive[k];
                    if (entry && typeof entry === "object") {
                        var actAt =
                            typeof entry.activatedAt === "number" && isFinite(entry.activatedAt) && entry.activatedAt > 0
                                ? entry.activatedAt
                                : 0;
                        _activeMap[String(k)] = {
                            id: String(k),
                            name: typeof entry.name === "string" ? entry.name : "",
                            activatedAt: actAt,
                            missingPolls: 0,
                        };
                    }
                }
            }
        }
    } catch (e) {
        // Ignore malformed session backup
    }
    try {
        var rawNotified = storage.getItem(STORAGE_NOTIFIED_PREFIX + userKey);
        if (rawNotified) {
            var parsedNotified = JSON.parse(rawNotified);
            if (Array.isArray(parsedNotified)) {
                for (var j = 0; j < parsedNotified.length; j++) {
                    var nk = String(parsedNotified[j]);
                    if (nk && !_notifiedSet[nk]) {
                        _notifiedSet[nk] = true;
                        _notifiedKeys.push(nk);
                    }
                }
            }
        }
    } catch (e) {
        // Ignore malformed notified backup
    }
    return userKey;
}

function persistState(userKey) {
    var storage = getSessionStorageSafe();
    if (!storage) {
        return;
    }
    var activeKeys = Object.keys(_activeMap);
    try {
        if (activeKeys.length === 0) {
            storage.removeItem(STORAGE_ACTIVE_PREFIX + userKey);
        } else {
            var compact = {};
            for (var i = 0; i < activeKeys.length; i++) {
                var id = activeKeys[i];
                compact[id] = {
                    name: _activeMap[id] && _activeMap[id].name ? _activeMap[id].name : "",
                    activatedAt: _activeMap[id] && typeof _activeMap[id].activatedAt === "number" ? _activeMap[id].activatedAt : 0,
                };
            }
            storage.setItem(STORAGE_ACTIVE_PREFIX + userKey, JSON.stringify(compact));
        }
    } catch (e) {
        // Ignore quota / security errors
    }
    try {
        if (_notifiedKeys.length === 0) {
            storage.removeItem(STORAGE_NOTIFIED_PREFIX + userKey);
        } else {
            storage.setItem(STORAGE_NOTIFIED_PREFIX + userKey, JSON.stringify(_notifiedKeys));
        }
    } catch (e) {
        // Ignore quota / security errors
    }
}

function recordNotified(dedupeKey) {
    if (_notifiedSet[dedupeKey]) {
        return;
    }
    _notifiedSet[dedupeKey] = true;
    _notifiedKeys.push(dedupeKey);
    while (_notifiedKeys.length > MAX_NOTIFIED_HISTORY) {
        var removed = _notifiedKeys.shift();
        delete _notifiedSet[removed];
    }
}

function clearNotifiedForId(id) {
    var prefix = String(id) + ":";
    var next = [];
    for (var i = 0; i < _notifiedKeys.length; i++) {
        var k = _notifiedKeys[i];
        if (k.indexOf(prefix) === 0) {
            delete _notifiedSet[k];
        } else {
            next.push(k);
        }
    }
    _notifiedKeys = next;
}

function extractRowId(row) {
    if (!row || typeof row !== "object") {
        return "";
    }
    var raw = typeof row.queueID !== "undefined" && row.queueID !== null ? row.queueID : row.id;
    if (raw === null || typeof raw === "undefined") {
        return "";
    }
    var str = String(raw).trim();
    if (!str || str === "0") {
        return "";
    }
    return str;
}

function emitEvent(payload) {
    var snapshot = _listeners.slice();
    for (var i = 0; i < snapshot.length; i++) {
        try {
            snapshot[i](payload);
        } catch (e) {
            // Isolate subscriber failures
        }
    }
}

/**
 * Subscribe to queue bus updates. Returns an unsubscribe function.
 * @param {Function} listener
 * @returns {Function}
 */
export function subscribe(listener) {
    if (typeof listener !== "function") {
        return function () {};
    }
    if (_listeners.indexOf(listener) === -1) {
        _listeners.push(listener);
    }
    return function unsubscribe() {
        var idx = _listeners.indexOf(listener);
        if (idx !== -1) {
            _listeners.splice(idx, 1);
        }
    };
}

/**
 * Return currently tracked active queue IDs.
 * @returns {string[]}
 */
export function getActiveTaskIds() {
    ensureHydrated();
    return Object.keys(_activeMap);
}

/**
 * Timestamp (ms) of the last received queue snapshot (0 if none yet).
 * @returns {number}
 */
export function getLastSnapshotAt() {
    return _lastSnapshotAt;
}

/**
 * Return true when any tracked active task was registered less than 180,000 ms (3 min) ago.
 * @returns {boolean}
 */
export function getFastPollRecommended() {
    ensureHydrated();
    var now = Date.now();
    var keys = Object.keys(_activeMap);
    for (var i = 0; i < keys.length; i++) {
        var entry = _activeMap[keys[i]];
        if (entry && typeof entry.activatedAt === "number" && entry.activatedAt > 0 && now - entry.activatedAt < FAST_POLL_WINDOW_MS) {
            return true;
        }
    }
    return false;
}

/**
 * Return the earliest positive activation timestamp (ms) among tracked active tasks (or 0).
 * @returns {number}
 */
export function getEarliestActivatedAt() {
    ensureHydrated();
    var earliest = 0;
    var keys = Object.keys(_activeMap);
    for (var i = 0; i < keys.length; i++) {
        var entry = _activeMap[keys[i]];
        if (entry && typeof entry.activatedAt === "number" && entry.activatedAt > 0) {
            if (earliest === 0 || entry.activatedAt < earliest) {
                earliest = entry.activatedAt;
            }
        }
    }
    return earliest;
}

/**
 * Register a task as active immediately upon submission or resume.
 * @param {string|number} queueId
 * @param {string} [queueName]
 */
export function notifyTaskActive(queueId, queueName) {
    if (queueId === null || typeof queueId === "undefined") {
        return;
    }
    var id = String(queueId).trim();
    if (!id || id === "0") {
        return;
    }
    var userKey = ensureHydrated();
    var existing = _activeMap[id];
    var cleanName = typeof queueName === "string" ? queueName.trim() : "";
    var now = Date.now();
    _activeMap[id] = {
        id: id,
        name: cleanName || (existing && existing.name ? existing.name : ""),
        activatedAt: now,
        missingPolls: 0,
    };
    clearNotifiedForId(id);
    persistState(userKey);
    emitEvent({
        type: "active",
        taskId: id,
        taskName: _activeMap[id].name,
        activatedAt: now,
        activeIds: Object.keys(_activeMap),
        transitions: [],
    });
}

/**
 * Reconcile a fresh array of queue rows against tracked active tasks.
 * Emits deduplicated completion transitions for tasks moving to status 5 or 6.
 * @param {Array} rows
 * @param {object} [options] Optional { complete: boolean, total: number }
 * @returns {Array<{ id: string, name: string, status: number }>}
 */
export function updateSnapshot(rows, options) {
    var userKey = ensureHydrated();
    var opts = options && typeof options === "object" ? options : {};
    var safeRows = Array.isArray(rows) ? rows : [];
    var seenIds = Object.create(null);
    var transitions = [];

    _lastSnapshotAt = Date.now();

    for (var i = 0; i < safeRows.length; i++) {
        var row = safeRows[i];
        var id = extractRowId(row);
        if (!id) {
            continue;
        }
        seenIds[id] = true;
        var status = Number(row.status);
        var rawName = typeof row.queueName === "string" ? row.queueName : (typeof row.name === "string" ? row.name : "");
        var cleanName = rawName.trim();

        if (ACTIVE_POLL_STATUSES.indexOf(status) !== -1) {
            var prevActive = _activeMap[id];
            _activeMap[id] = {
                id: id,
                name: cleanName || (prevActive && prevActive.name ? prevActive.name : ""),
                activatedAt:
                    prevActive && typeof prevActive.activatedAt === "number" && prevActive.activatedAt > 0
                        ? prevActive.activatedAt
                        : _lastSnapshotAt,
                missingPolls: 0,
            };
        } else if (status === TERMINAL_SUCCESS || status === TERMINAL_ERROR) {
            var tracked = _activeMap[id];
            if (tracked) {
                var dedupeKey = id + ":" + String(status);
                if (!_notifiedSet[dedupeKey]) {
                    recordNotified(dedupeKey);
                    transitions.push({
                        id: id,
                        name: cleanName || tracked.name || ("Task #" + id),
                        status: status,
                    });
                }
                delete _activeMap[id];
            }
        } else if (_activeMap[id]) {
            // Task paused (7) or canceled (2): stop watching without completion toast
            delete _activeMap[id];
        }
    }

    // Avoid zombie polling if a queued task was deleted and disappears from unfiltered top-page polls
    if (opts.complete === true) {
        var isEmptyTotal = typeof opts.total === "number" && opts.total === 0;
        var trackedIds = Object.keys(_activeMap);
        for (var j = 0; j < trackedIds.length; j++) {
            var tid = trackedIds[j];
            if (!seenIds[tid]) {
                if (isEmptyTotal) {
                    delete _activeMap[tid];
                } else {
                    _activeMap[tid].missingPolls = (_activeMap[tid].missingPolls || 0) + 1;
                    if (_activeMap[tid].missingPolls >= MAX_MISSING_FULL_POLLS) {
                        delete _activeMap[tid];
                    }
                }
            }
        }
    }

    persistState(userKey);
    emitEvent({
        type: "snapshot",
        activeIds: Object.keys(_activeMap),
        transitions: transitions,
    });
    return transitions;
}

/**
 * Clear all tracked active tasks and session backups (e.g. on user logout).
 */
export function clear() {
    var userKey = _hydratedUserKey || getCurrentUserKey();
    resetInMemoryState();
    _lastSnapshotAt = 0;
    _hydratedUserKey = null;

    var storage = getSessionStorageSafe();
    if (storage) {
        try {
            storage.removeItem(STORAGE_ACTIVE_PREFIX + userKey);
            storage.removeItem(STORAGE_NOTIFIED_PREFIX + userKey);
        } catch (e) {
            // Ignore storage errors
        }
    }

    emitEvent({
        type: "clear",
        activeIds: [],
        transitions: [],
    });
}

var queueWatcherBus = {
    ACTIVE_POLL_STATUSES: ACTIVE_POLL_STATUSES,
    TERMINAL_SUCCESS: TERMINAL_SUCCESS,
    TERMINAL_ERROR: TERMINAL_ERROR,
    subscribe: subscribe,
    updateSnapshot: updateSnapshot,
    notifyTaskActive: notifyTaskActive,
    getActiveTaskIds: getActiveTaskIds,
    getLastSnapshotAt: getLastSnapshotAt,
    getFastPollRecommended: getFastPollRecommended,
    getEarliestActivatedAt: getEarliestActivatedAt,
    clear: clear,
};

export default queueWatcherBus;
