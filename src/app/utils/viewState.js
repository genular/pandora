/*
 * Shared lightweight view-state restoration helpers:
 *   1. URL query parameter syncing (highest priority — reload, deep-link, multi-tab safe)
 *   2. Per-tab sessionStorage fallback (pandora:vs:* — survives F5 without cross-tab clobbering)
 *   3. Per-user durable workspace envelope mirroring (pandora_ws_v1_<uid>) for durable scopes
 *   4. Safe internal redirect validation (prevents open-redirect vulnerabilities)
 *
 * Kept strictly ES5/Babel-6 compatible (no optional chaining, nullish coalescing, or object spread).
 */

import {
    getActivePersistenceUser,
    readDurableViewState,
    writeDurableViewState,
    removeDurableViewState,
} from "@/utils/workspacePersistence";

var SESSION_PREFIX = "pandora:vs:";
var ALLOWED_AUTH_ACTIONS = ["login", "register", "reset"];

export function isDurableScope(scope) {
    if (!scope || typeof scope !== "string") {
        return false;
    }
    return (
        scope === "ws" ||
        scope === "dash" ||
        scope.indexOf("disc:") === 0 ||
        scope.indexOf("exp:") === 0 ||
        scope.indexOf("analysis:") === 0 ||
        scope.indexOf("queue:") === 0
    );
}

function getSessionStorageSafe() {
    try {
        if (typeof window !== "undefined" && window.sessionStorage) {
            return window.sessionStorage;
        }
    } catch (e) {
        // Ignore SecurityError / private-mode storage restrictions
    }
    return null;
}

export function readSessionState(scope, fallback) {
    var defaultVal = typeof fallback !== "undefined" ? fallback : null;
    if (!scope || typeof scope !== "string") {
        return defaultVal;
    }
    var storage = getSessionStorageSafe();
    if (storage) {
        try {
            var raw = storage.getItem(SESSION_PREFIX + scope);
            if (raw !== null && typeof raw !== "undefined" && raw !== "") {
                return JSON.parse(raw);
            }
        } catch (e) {
            // Fall through to durable store or default
        }
    }
    if (isDurableScope(scope) && getActivePersistenceUser() > 0) {
        var durableVal = readDurableViewState(scope);
        if (durableVal !== null && typeof durableVal !== "undefined") {
            if (storage) {
                try {
                    storage.setItem(SESSION_PREFIX + scope, JSON.stringify(durableVal));
                } catch (seedErr) {
                    // Ignore sessionStorage quota/security errors
                }
            }
            return durableVal;
        }
    }
    return defaultVal;
}

export function writeSessionState(scope, value) {
    if (!scope || typeof scope !== "string") {
        return false;
    }
    var wroteSession = false;
    var storage = getSessionStorageSafe();
    if (storage) {
        try {
            if (value === null || typeof value === "undefined") {
                storage.removeItem(SESSION_PREFIX + scope);
            } else {
                storage.setItem(SESSION_PREFIX + scope, JSON.stringify(value));
            }
            wroteSession = true;
        } catch (e) {
            wroteSession = false;
        }
    }
    var wroteDurable = false;
    if (isDurableScope(scope) && getActivePersistenceUser() > 0) {
        if (value === null || typeof value === "undefined") {
            wroteDurable = removeDurableViewState(scope);
        } else {
            wroteDurable = writeDurableViewState(scope, value);
        }
    }
    return wroteSession || wroteDurable;
}

export function removeSessionState(scope) {
    if (!scope || typeof scope !== "string") {
        return;
    }
    var storage = getSessionStorageSafe();
    if (storage) {
        try {
            storage.removeItem(SESSION_PREFIX + scope);
        } catch (e) {
            // Ignore storage errors
        }
    }
    if (isDurableScope(scope) && getActivePersistenceUser() > 0) {
        removeDurableViewState(scope);
    }
}

export function clearAllSessionViewStates() {
    var storage = getSessionStorageSafe();
    if (!storage) {
        return;
    }
    try {
        var toRemove = [];
        for (var i = 0; i < storage.length; i++) {
            var key = storage.key(i);
            if (key && key.indexOf(SESSION_PREFIX) === 0) {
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

export function isAuthRouteAllowed(to) {
    if (!to || (to.path !== "/authenticate" && to.path !== "/authenticate/")) {
        return false;
    }
    var rawAction = to.query && typeof to.query.action !== "undefined" ? String(to.query.action) : "login";
    return ALLOWED_AUTH_ACTIONS.indexOf(rawAction) !== -1;
}

export function getSafeRedirect(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var candidate = raw.trim();
    if (!candidate) {
        return "";
    }
    // Reject control characters and whitespace injection
    if (/[\x00-\x1f\x7f\r\n]/.test(candidate)) {
        return "";
    }
    if (candidate.indexOf("%2F") === 0 || candidate.indexOf("%2f") === 0) {
        try {
            candidate = decodeURIComponent(candidate).trim();
        } catch (e) {
            return "";
        }
    }
    // Strip leading hash if someone passed "#/..."
    if (candidate.indexOf("#/") === 0) {
        candidate = candidate.slice(1);
    }
    // Must be a single-slash internal path (no protocol-relative //, no scheme, no backslash)
    if (candidate.charAt(0) !== "/" || candidate.indexOf("//") === 0 || candidate.indexOf("\\") !== -1) {
        return "";
    }
    if (/^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
        return "";
    }
    var qIdx = candidate.indexOf("?");
    var hIdx = candidate.indexOf("#");
    var cutIdx = -1;
    if (qIdx !== -1 && hIdx !== -1) {
        cutIdx = Math.min(qIdx, hIdx);
    } else if (qIdx !== -1) {
        cutIdx = qIdx;
    } else if (hIdx !== -1) {
        cutIdx = hIdx;
    }
    var pathOnly = (cutIdx !== -1 ? candidate.slice(0, cutIdx) : candidate).replace(/\/+$/, "") || "/";
    if (pathOnly === "/authenticate" || pathOnly === "/404" || pathOnly === "/401") {
        return "";
    }
    return candidate;
}

export function buildLoginLocation(targetFullPath, action) {
    var safeAction = ALLOWED_AUTH_ACTIONS.indexOf(action) !== -1 ? action : "login";
    var query = { action: safeAction };
    var safeRedirect = getSafeRedirect(targetFullPath);
    if (safeRedirect && safeRedirect !== "/" && safeRedirect !== "/dashboard") {
        query.redirect = safeRedirect;
    }
    return {
        path: "/authenticate/",
        query: query,
    };
}

export function buildLoginHashUrl(targetFullPath, action) {
    var loc = buildLoginLocation(targetFullPath, action);
    var url = "#/authenticate/?action=" + encodeURIComponent(loc.query.action);
    if (loc.query.redirect) {
        url += "&redirect=" + encodeURIComponent(loc.query.redirect);
    }
    return url;
}

function normalizeQueryVal(val) {
    if (Array.isArray(val)) {
        return val.map(function (v) {
            return v === null || typeof v === "undefined" ? "" : String(v);
        }).join(",");
    }
    if (val === null || typeof val === "undefined") {
        return "";
    }
    return String(val);
}

function queriesEqual(a, b) {
    var aKeys = Object.keys(a || {}).filter(function (k) {
        return typeof a[k] !== "undefined" && a[k] !== null && a[k] !== "";
    });
    var bKeys = Object.keys(b || {}).filter(function (k) {
        return typeof b[k] !== "undefined" && b[k] !== null && b[k] !== "";
    });
    if (aKeys.length !== bKeys.length) {
        return false;
    }
    for (var i = 0; i < aKeys.length; i++) {
        var key = aKeys[i];
        if (!Object.prototype.hasOwnProperty.call(b, key)) {
            return false;
        }
        if (normalizeQueryVal(a[key]) !== normalizeQueryVal(b[key])) {
            return false;
        }
    }
    return true;
}

/**
 * Sync compact query parameters into the active route without creating duplicate history errors.
 * Values equal to null, undefined, "", or their entry in `defaults` are omitted to keep URLs clean.
 */
export function replaceRouteQuery(router, route, patch, defaults, options) {
    if (!router || !route || !patch || typeof patch !== "object") {
        return false;
    }
    var currentQuery = route.query && typeof route.query === "object" ? route.query : {};
    var nextQuery = {};
    var existingKeys = Object.keys(currentQuery);
    for (var i = 0; i < existingKeys.length; i++) {
        var ek = existingKeys[i];
        var ev = currentQuery[ek];
        if (typeof ev !== "undefined" && ev !== null && ev !== "") {
            nextQuery[ek] = ev;
        }
    }

    var defMap = defaults && typeof defaults === "object" ? defaults : {};
    var patchKeys = Object.keys(patch);
    for (var j = 0; j < patchKeys.length; j++) {
        var pk = patchKeys[j];
        var pv = patch[pk];
        if (typeof pv === "undefined" || pv === null || pv === "") {
            delete nextQuery[pk];
            continue;
        }
        var strVal = String(pv);
        if (Object.prototype.hasOwnProperty.call(defMap, pk) && defMap[pk] !== null && typeof defMap[pk] !== "undefined" && strVal === String(defMap[pk])) {
            delete nextQuery[pk];
        } else {
            nextQuery[pk] = strVal;
        }
    }

    if (queriesEqual(currentQuery, nextQuery)) {
        return false;
    }

    var target = { path: route.path, query: nextQuery };
    var usePush = Boolean(options && options.push === true);
    try {
        var navResult = usePush ? router.push(target) : router.replace(target);
        if (navResult && typeof navResult.catch === "function") {
            navResult.catch(function (err) {
                if (
                    err &&
                    (err.name === "NavigationDuplicated" ||
                        (err.message && err.message.indexOf("Redirected when going from") !== -1) ||
                        (err.message && err.message.indexOf("redundant navigation") !== -1))
                ) {
                    return;
                }
            });
        }
    } catch (e) {
        return false;
    }
    return true;
}

export function parsePositiveInt(val) {
    if (typeof val === "number") {
        return isFinite(val) && val > 0 && Math.floor(val) === val ? val : null;
    }
    if (typeof val === "string") {
        var trimmed = val.trim();
        if (!/^\d+$/.test(trimmed)) {
            return null;
        }
        var num = parseInt(trimmed, 10);
        return isFinite(num) && num > 0 ? num : null;
    }
    return null;
}

export function parseNonNegativeInt(val) {
    if (typeof val === "number") {
        return isFinite(val) && val >= 0 && Math.floor(val) === val ? val : null;
    }
    if (typeof val === "string") {
        var trimmed = val.trim();
        if (!/^\d+$/.test(trimmed)) {
            return null;
        }
        var num = parseInt(trimmed, 10);
        return isFinite(num) && num >= 0 ? num : null;
    }
    return null;
}

export function parseIntList(val, allowZero) {
    if (typeof val !== "string" && typeof val !== "number") {
        return null;
    }
    var raw = String(val).trim();
    if (!raw) {
        return null;
    }
    var parts = raw.split(",");
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < parts.length; i++) {
        var parsed = allowZero ? parseNonNegativeInt(parts[i]) : parsePositiveInt(parts[i]);
        if (parsed !== null && !seen[parsed]) {
            seen[parsed] = true;
            out.push(parsed);
        }
    }
    return out;
}

export function sanitizeScalarObject(obj, maxArrayLen) {
    var limit = typeof maxArrayLen === "number" && maxArrayLen > 0 ? maxArrayLen : 60;
    if (!obj || typeof obj !== "object") {
        return {};
    }
    var out = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = obj[k];
        if (typeof v === "string" || typeof v === "boolean") {
            out[k] = v;
        } else if (typeof v === "number" && isFinite(v)) {
            out[k] = v;
        } else if (Array.isArray(v)) {
            if (
                v.length <= limit &&
                v.every(function (item) {
                    return typeof item === "string" || typeof item === "boolean" || (typeof item === "number" && isFinite(item));
                })
            ) {
                out[k] = v.slice();
            }
        }
    }
    return out;
}

export function sanitizeWorkspaceDir(rawDir, fallback) {
    var defaultDir = fallback || "uploads";
    if (typeof rawDir !== "string") {
        return defaultDir;
    }
    var cleaned = rawDir.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    if (!cleaned || cleaned.indexOf("..") !== -1 || /[\x00-\x1f\x7f]/.test(cleaned)) {
        return defaultDir;
    }
    var segments = cleaned.split("/").filter(function (seg) {
        return seg && seg !== "." && seg !== "..";
    });
    if (segments.length === 0 || segments[0] !== "uploads") {
        return defaultDir;
    }
    return segments.join("/");
}
