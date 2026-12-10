import axios from "axios";
import { Notification } from "element-ui";

import { store } from "@/store";
import { isValidServerUrl, sanitizeServerUrl } from "@/utils/sanitize";
import { buildLoginHashUrl } from "@/utils/viewState";
import { recordAnalyticsResponse } from "@/utils/assistantScreenContext";
import {
    notifyBackendUnavailable,
    notifyBackendReachable,
    isConnectionDegraded,
} from "@/utils/connectionMonitor";

var DEFAULT_TIMEOUT_MS = 45000;
var LONG_TASK_TIMEOUT_MS = 300000;
var NOTIFY_COOLDOWN_MS = 5000;
var GET_RETRY_MAX = 2;
var GET_RETRY_BASE_MS = 500;
var GET_RETRY_MAX_AFTER_MS = 2500;

export function isTransientConnectivityError(error) {
    if (!error || axios.isCancel(error)) {
        return false;
    }
    if (typeof error.response !== "undefined" && error.response !== null) {
        var code = error.response.status;
        return code === 502 || code === 503;
    }
    return Boolean(error.request && error.code !== "ECONNABORTED");
}

function shouldRetryTransientGet(error, cfg) {
    if (!cfg || cfg.skipRetry === true) {
        return false;
    }
    if (String(cfg.method || "get").toLowerCase() !== "get") {
        return false;
    }
    if (cfg.signal && cfg.signal.aborted) {
        return false;
    }
    if (String(cfg.responseType || "").toLowerCase() === "stream") {
        return false;
    }
    if (!error || !error.response || (error.response.status !== 502 && error.response.status !== 503)) {
        return false;
    }
    var count = typeof cfg.__pandoraRetryCount === "number" ? cfg.__pandoraRetryCount : 0;
    return count < GET_RETRY_MAX;
}

function computeTransientRetryDelayMs(error, attempt) {
    var headers = error && error.response && error.response.headers ? error.response.headers : null;
    var rawAfter = headers ? headers["retry-after"] || headers["Retry-After"] : null;
    if (typeof rawAfter === "string" || typeof rawAfter === "number") {
        var secs = parseFloat(String(rawAfter).trim());
        if (isFinite(secs) && secs > 0) {
            return Math.min(GET_RETRY_MAX_AFTER_MS, Math.max(250, Math.round(secs * 1000)));
        }
    }
    var jitter = Math.floor(Math.random() * 200);
    return Math.min(GET_RETRY_MAX_AFTER_MS, GET_RETRY_BASE_MS * Math.pow(2, attempt) + jitter);
}
var PUBLIC_AUTH_ENDPOINTS = [
    "/backend/user/login",
    "/backend/user/register",
    "/backend/user/password-reset",
    "/backend/user/captcha",
];

function isPublicAuthEndpoint(url) {
    if (typeof url !== "string" || url === "") {
        return false;
    }
    var path = url;
    var qIdx = path.indexOf("?");
    if (qIdx !== -1) {
        path = path.slice(0, qIdx);
    }
    path = path.replace(/\/+$/, "");
    for (var i = 0; i < PUBLIC_AUTH_ENDPOINTS.length; i++) {
        var ep = PUBLIC_AUTH_ENDPOINTS[i];
        if (path === ep || (path.length > ep.length && path.slice(path.length - ep.length) === ep)) {
            return true;
        }
    }
    return false;
}

var recentNotifications = Object.create(null);
var isRedirecting401 = false;

function showDedupedNotification(key, options) {
    var now = Date.now();
    var last = recentNotifications[key] || 0;
    if (now - last < NOTIFY_COOLDOWN_MS) {
        return;
    }
    recentNotifications[key] = now;
    // Prune stale keys occasionally
    var keys = Object.keys(recentNotifications);
    if (keys.length > 40) {
        for (var i = 0; i < keys.length; i++) {
            if (now - recentNotifications[keys[i]] > NOTIFY_COOLDOWN_MS * 2) {
                delete recentNotifications[keys[i]];
            }
        }
    }
    Notification(options);
}

function encodeQueryParam(val) {
    return encodeURIComponent(val)
        .replace(/%3A/gi, ":")
        .replace(/%24/gi, "$")
        .replace(/%2C/gi, ",")
        .replace(/%20/gi, "+")
        .replace(/%5B/gi, "[")
        .replace(/%5D/gi, "]");
}

// Keep Axios 0.21 query serialization under Axios 0.28 so object query params
// (e.g. `settings={...}` for R Plumber endpoints) stay JSON-encoded rather than
// expanding into bracket notation (`settings[key]=value`).
function serializeQueryParams(params) {
    if (!params) {
        return "";
    }
    if (typeof URLSearchParams !== "undefined" && params instanceof URLSearchParams) {
        return params.toString();
    }
    var parts = [];
    var keys = Object.keys(params);
    for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var val = params[key];
        if (val === null || typeof val === "undefined") {
            continue;
        }
        var paramKey = key;
        var values;
        if (Array.isArray(val)) {
            paramKey = key + "[]";
            values = val;
        } else {
            values = [val];
        }
        for (var j = 0; j < values.length; j++) {
            var item = values[j];
            if (item === null || typeof item === "undefined") {
                continue;
            }
            if (Object.prototype.toString.call(item) === "[object Date]") {
                item = item.toISOString();
            } else if (typeof item === "object") {
                item = JSON.stringify(item);
            }
            parts.push(encodeQueryParam(paramKey) + "=" + encodeQueryParam(item));
        }
    }
    return parts.join("&");
}

// Create new axios instance
const service = axios.create({
    timeout: DEFAULT_TIMEOUT_MS,
    paramsSerializer: {
        serialize: serializeQueryParams,
    },
});

function getAllowedApiOrigins() {
    var origins = [];
    var pageOrigin = "";
    if (typeof window !== "undefined" && window.location && typeof window.location.origin === "string") {
        if (/^https?:\/\//i.test(window.location.origin)) {
            pageOrigin = window.location.origin;
            origins.push(pageOrigin);
        }
    }
    var candidates = [
        store && store.getters ? store.getters.user_settings_server_address_backend : "",
        store && store.getters ? store.getters.user_settings_server_address_analysis : "",
        store && store.getters ? store.getters.user_settings_server_address_plots : "",
    ];
    for (var i = 0; i < candidates.length; i++) {
        var valid = sanitizeServerUrl(candidates[i]);
        if (!valid) {
            continue;
        }
        try {
            var resolved = valid.charAt(0) === "/" ? (pageOrigin ? new URL(valid, pageOrigin) : null) : new URL(valid);
            if (resolved && (resolved.protocol === "http:" || resolved.protocol === "https:") && origins.indexOf(resolved.origin) === -1) {
                origins.push(resolved.origin);
            }
        } catch (e) {
            // Ignore unparseable configured server URL
        }
    }
    return origins;
}

export function isAllowedApiOrigin(config) {
    if (!config || typeof config !== "object") {
        return false;
    }
    var rawUrl = typeof config.url === "string" ? config.url.trim() : "";
    var rawBase = typeof config.baseURL === "string" ? config.baseURL.trim() : "";
    if (rawUrl === "" && rawBase === "") {
        return false;
    }
    if (rawUrl.indexOf("//") === 0 || rawUrl.indexOf("/\\") === 0 || rawBase.indexOf("//") === 0 || rawBase.indexOf("/\\") === 0) {
        return false;
    }
    var pageOrigin =
        typeof window !== "undefined" && window.location && typeof window.location.origin === "string" && /^https?:\/\//i.test(window.location.origin)
            ? window.location.origin
            : "";
    var target = null;
    try {
        if (/^https?:\/\//i.test(rawUrl)) {
            target = new URL(rawUrl);
        } else if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl)) {
            return false;
        } else if (rawBase !== "") {
            if (!isValidServerUrl(rawBase)) {
                return false;
            }
            var baseObj = rawBase.charAt(0) === "/" ? (pageOrigin ? new URL(rawBase, pageOrigin) : null) : new URL(rawBase);
            if (!baseObj) {
                return false;
            }
            target = rawUrl !== "" ? new URL(rawUrl, baseObj.href) : baseObj;
        } else if (pageOrigin !== "") {
            target = new URL(rawUrl, pageOrigin);
        }
    } catch (e) {
        return false;
    }
    if (!target || (target.protocol !== "http:" && target.protocol !== "https:")) {
        return false;
    }
    var allowed = getAllowedApiOrigins();
    return allowed.indexOf(target.origin) !== -1;
}

// Request interceptor
service.interceptors.request.use(
    function (config) {
        if (!config.headers) {
            config.headers = {};
        }

        var url = typeof config.url === "string" ? config.url : "";
        var hasCustomTimeout = typeof config.timeout === "number" && config.timeout !== DEFAULT_TIMEOUT_MS;
        var hasExplicitBase = typeof config.baseURL === "string" && config.baseURL.trim() !== "";

        if (url.indexOf("/analysis") === 0) {
            if (!hasExplicitBase) {
                config.baseURL = sanitizeServerUrl(store.getters.user_settings_server_address_analysis);
            }
            if (!hasCustomTimeout) {
                config.timeout = LONG_TASK_TIMEOUT_MS;
            }
        } else if (url.indexOf("/plots") === 0) {
            if (!hasExplicitBase) {
                config.baseURL = sanitizeServerUrl(store.getters.user_settings_server_address_plots);
            }
            if (!hasCustomTimeout) {
                config.timeout = LONG_TASK_TIMEOUT_MS;
            }
        } else if (url.indexOf("/backend") === 0) {
            var backendBase = sanitizeServerUrl(store.getters.user_settings_server_address_backend);
            if (!hasExplicitBase && backendBase !== "") {
                config.baseURL = backendBase;
            }
        }

        var allowedOrigin = isAllowedApiOrigin(config);
        if (allowedOrigin && typeof config.withCredentials === "undefined") {
            config.withCredentials = true;
        }
        if (store.getters.auth_token && allowedOrigin) {
            config.headers["X-Token"] = store.getters.auth_token;
        } else if (config.headers && Object.prototype.hasOwnProperty.call(config.headers, "X-Token")) {
            delete config.headers["X-Token"];
        }

        if (store.getters.language) {
            config.headers["Accept-Language"] = store.getters.language;
        }

        return config;
    },
    function (error) {
        return Promise.reject(error);
    }
);

// Request response interceptor
service.interceptors.response.use(
    function (response) {
        if (isRedirecting401 && store.getters.auth_token) {
            isRedirecting401 = false;
        }
        notifyBackendReachable();
        try {
            if (response && response.config && response.data) {
                recordAnalyticsResponse(
                    response.config.url || "",
                    response.config.params || response.config.data || null,
                    response.data
                );
            }
        } catch (e) {
            // Passive analytics capture must never interfere with responses
        }
        return response;
    },
    function (error) {
        // Silently pass through intentional request cancellations (zero bogus toast)
        if (axios.isCancel(error)) {
            return Promise.reject(error);
        }

        var cfg = error && error.config ? error.config : null;
        if (shouldRetryTransientGet(error, cfg)) {
            var attempt = typeof cfg.__pandoraRetryCount === "number" ? cfg.__pandoraRetryCount : 0;
            cfg.__pandoraRetryCount = attempt + 1;
            var delayMs = computeTransientRetryDelayMs(error, attempt);
            return new Promise(function (resolve) {
                setTimeout(resolve, delayMs);
            }).then(function () {
                return service(cfg);
            });
        }

        var silent = Boolean(cfg && cfg.silentError === true);
        var reqUrl = cfg && typeof cfg.url === "string" ? cfg.url : "";
        var skipMonitor = Boolean(cfg && cfg.skipConnectionMonitor === true) || reqUrl.indexOf("/backend/system/ready") !== -1;
        var suppressBecauseBanner = false;
        if (!skipMonitor && isTransientConnectivityError(error)) {
            notifyBackendUnavailable();
            var hashNow = typeof window !== "undefined" && window.location && typeof window.location.hash === "string" ? window.location.hash : "";
            if (isConnectionDegraded() && hashNow.indexOf("#/authenticate") !== 0) {
                suppressBecauseBanner = true;
            }
        }

        // Error message displayed to user
        let errorMessage = "";
        let statusKey = "net";

        // The request was made and the server responded with a status code
        if (error && typeof error.response !== "undefined") {
            statusKey = String(error.response.status);
            if (error.response.status === 401) {
                if (isPublicAuthEndpoint(reqUrl)) {
                    return Promise.reject(error);
                }
                if (!isRedirecting401) {
                    isRedirecting401 = true;
                    // Clear full auth session and workspace client state while preserving server URLs and language
                    store.dispatch("clearClientSession", { preserveConfig: true });

                    showDedupedNotification("401:session_expired", {
                        title: "Session expired",
                        message: "Your session has expired. Please sign in again.",
                        type: "warning",
                        duration: 5000,
                    });

                    var currentHash = window.location.hash || "";
                    if (currentHash.indexOf("#/authenticate") !== 0) {
                        var currentPath = currentHash.indexOf("#") === 0 ? currentHash.slice(1) : "";
                        window.location.hash = buildLoginHashUrl(currentPath, "login");
                    }
                    setTimeout(function () {
                        isRedirecting401 = false;
                    }, 3000);
                }
                return Promise.reject(error);
            }
        } else if (error && error.code === "ECONNABORTED") {
            statusKey = "timeout";
            errorMessage = "Request timed out while waiting for the server. Please try again.";
        } else if (error && error.request) {
            statusKey = "unreachable";
            errorMessage = "Unable to reach the server. Please check your connection and try again.";
        } else {
            statusKey = "setup";
            errorMessage = "Request failed and could not be prepared. Please try again later.";
        }

        if (!silent && !suppressBecauseBanner && errorMessage !== "") {
            showDedupedNotification(statusKey + ":" + errorMessage, {
                title: "Remote request failed",
                message: errorMessage,
                type: "error",
                duration: 5000,
            });
        }

        return Promise.reject(error);
    }
);

export default service;
