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
import { tKey, translateBackendErrorCode } from "@/utils/i18n";

var DEFAULT_TIMEOUT_MS = 45000;
var LONG_TASK_TIMEOUT_MS = 300000;
var NOTIFY_COOLDOWN_MS = 5000;
var GET_RETRY_MAX = 2;
var GET_RETRY_MIN_JITTER_MS = 600;
var GET_RETRY_MAX_JITTER_MS = 3500;
var GET_RETRY_MAX_AFTER_MS = 5000;
var MAX_CONCURRENT_COMPUTE_REQS = 2;

var activeComputeCount = 0;
var computeWaitQueue = [];

function extractUrlPathname(rawUrl) {
    if (typeof rawUrl !== "string" || rawUrl === "") {
        return "";
    }
    var clean = rawUrl.trim();
    var qIdx = clean.indexOf("?");
    if (qIdx !== -1) {
        clean = clean.slice(0, qIdx);
    }
    if (/^https?:\/\//i.test(clean)) {
        try {
            return new URL(clean).pathname || "";
        } catch (e) {
            return "";
        }
    }
    return clean;
}

function isComputeEndpointUrl(rawUrl) {
    var path = extractUrlPathname(rawUrl);
    return path.indexOf("/plots/") === 0 || path === "/plots" || path.indexOf("/analysis/") === 0 || path === "/analysis";
}

function shouldThrottleComputeRequest(config) {
    if (!config || config.skipQueue === true) {
        return false;
    }
    var path = extractUrlPathname(config.url);
    if (path.indexOf("/plots/") !== 0 && path !== "/plots" && path.indexOf("/analysis/") !== 0 && path !== "/analysis") {
        return false;
    }
    if (path.indexOf("/download-saved-object") !== -1 || path.indexOf("/get-temp-file-path") !== -1) {
        return false;
    }
    return true;
}

function pumpComputeQueue() {
    while (activeComputeCount < MAX_CONCURRENT_COMPUTE_REQS && computeWaitQueue.length > 0) {
        var next = computeWaitQueue.shift();
        if (!next || next.settled) {
            continue;
        }
        next.cleanup();
        if (next.token && next.token.reason) {
            next.settled = true;
            next.reject(next.token.reason);
            continue;
        }
        if (next.signal && next.signal.aborted) {
            next.settled = true;
            next.reject(new axios.Cancel("REQUEST_ABORTED"));
            continue;
        }
        next.settled = true;
        activeComputeCount += 1;
        next.resolve();
    }
}

function acquireComputeSlot(config) {
    var token = config && config.cancelToken ? config.cancelToken : null;
    var signal = config && config.signal ? config.signal : null;
    if (token && token.reason) {
        return Promise.reject(token.reason);
    }
    if (signal && signal.aborted) {
        return Promise.reject(new axios.Cancel("REQUEST_ABORTED"));
    }
    if (activeComputeCount < MAX_CONCURRENT_COMPUTE_REQS) {
        activeComputeCount += 1;
        return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
        var entry = {
            token: token,
            signal: signal,
            settled: false,
            resolve: resolve,
            reject: reject,
            cleanup: function () {},
        };

        var onCancel = function (cancelReason) {
            if (entry.settled) {
                return;
            }
            entry.settled = true;
            entry.cleanup();
            var idx = computeWaitQueue.indexOf(entry);
            if (idx !== -1) {
                computeWaitQueue.splice(idx, 1);
            }
            reject(cancelReason || (token && token.reason) || new axios.Cancel("REQUEST_CANCELED"));
        };

        var onAbort = function () {
            onCancel(new axios.Cancel("REQUEST_ABORTED"));
        };

        entry.cleanup = function () {
            if (token && typeof token.unsubscribe === "function") {
                token.unsubscribe(onCancel);
            }
            if (signal && typeof signal.removeEventListener === "function") {
                signal.removeEventListener("abort", onAbort);
            }
        };

        computeWaitQueue.push(entry);

        if (token) {
            if (typeof token.subscribe === "function") {
                token.subscribe(onCancel);
            } else if (token.promise && typeof token.promise.then === "function") {
                token.promise.then(onCancel);
            }
        }
        if (signal && typeof signal.addEventListener === "function") {
            signal.addEventListener("abort", onAbort);
        }
    });
}

function createComputeLimitingAdapter(baseAdapter) {
    if (typeof baseAdapter !== "function") {
        return undefined;
    }
    return function computeLimitingAdapter(config) {
        if (!shouldThrottleComputeRequest(config)) {
            return baseAdapter(config);
        }
        return acquireComputeSlot(config).then(function () {
            var released = false;
            var releaseOnce = function () {
                if (!released) {
                    released = true;
                    activeComputeCount = Math.max(0, activeComputeCount - 1);
                    pumpComputeQueue();
                }
            };
            if (config.cancelToken && config.cancelToken.reason) {
                releaseOnce();
                return Promise.reject(config.cancelToken.reason);
            }
            if (config.signal && config.signal.aborted) {
                releaseOnce();
                return Promise.reject(new axios.Cancel("REQUEST_ABORTED"));
            }
            var reqPromise;
            try {
                reqPromise = baseAdapter(config);
            } catch (syncErr) {
                releaseOnce();
                return Promise.reject(syncErr);
            }
            return Promise.resolve(reqPromise).then(
                function (resp) {
                    releaseOnce();
                    return resp;
                },
                function (err) {
                    releaseOnce();
                    return Promise.reject(err);
                }
            );
        });
    };
}

export function isTransientConnectivityError(error) {
    if (!error || axios.isCancel(error)) {
        return false;
    }
    if (typeof error.response !== "undefined" && error.response !== null) {
        var code = error.response.status;
        return code === 429 || code === 502 || code === 503 || code === 504;
    }
    return Boolean(error.request || error.code === "ECONNABORTED");
}

export function isTransientAuthVerifyError(error) {
    return isTransientConnectivityError(error);
}

function shouldTriggerConnectionMonitor(error, reqUrl) {
    if (!error || axios.isCancel(error)) {
        return false;
    }
    var isCompute = isComputeEndpointUrl(reqUrl);
    if (typeof error.response !== "undefined" && error.response !== null) {
        var code = error.response.status;
        if (code === 429) {
            return false;
        }
        if (code === 504 && isCompute) {
            return false;
        }
        return code === 502 || code === 503 || (code === 504 && !isCompute);
    }
    if (error.code === "ECONNABORTED") {
        return false;
    }
    return Boolean(error.request);
}

function shouldRetryTransientGet(error, cfg) {
    if (!cfg || cfg.skipRetry === true) {
        return false;
    }
    if (String(cfg.method || "get").toLowerCase() !== "get") {
        return false;
    }
    if ((cfg.signal && cfg.signal.aborted) || (cfg.cancelToken && cfg.cancelToken.reason)) {
        return false;
    }
    if (String(cfg.responseType || "").toLowerCase() === "stream") {
        return false;
    }
    var status = error && error.response ? error.response.status : 0;
    if (status !== 429 && status !== 502 && status !== 503) {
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
            var spread = Math.floor(Math.random() * 450);
            return Math.min(GET_RETRY_MAX_AFTER_MS, Math.max(GET_RETRY_MIN_JITTER_MS, Math.round(secs * 1000) + spread));
        }
    }
    var minDelay = attempt <= 0 ? GET_RETRY_MIN_JITTER_MS : 1400;
    var maxDelay = attempt <= 0 ? 2000 : GET_RETRY_MAX_JITTER_MS;
    return minDelay + Math.floor(Math.random() * (maxDelay - minDelay + 1));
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
    adapter: createComputeLimitingAdapter(axios.defaults.adapter),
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
        if (
            response &&
            response.data &&
            typeof response.data === "object" &&
            response.data.success === false &&
            typeof response.data.errorCode === "string" &&
            response.data.errorCode.trim().toUpperCase() === "FILE_IN_ACTIVE_QUEUE" &&
            !(response.config && response.config.silentError === true)
        ) {
            var okFallback = typeof response.data.message === "string" ? response.data.message : "";
            showDedupedNotification("errcode:FILE_IN_ACTIVE_QUEUE", {
                title: tKey("globals.common.warning"),
                message: translateBackendErrorCode("FILE_IN_ACTIVE_QUEUE", okFallback),
                type: "warning",
                duration: 6000,
            });
        }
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
        if (!skipMonitor && shouldTriggerConnectionMonitor(error, reqUrl)) {
            notifyBackendUnavailable();
            var hashNow = typeof window !== "undefined" && window.location && typeof window.location.hash === "string" ? window.location.hash : "";
            if (isConnectionDegraded() && hashNow.indexOf("#/authenticate") !== 0) {
                suppressBecauseBanner = true;
            }
        }

        // Error message displayed to user
        var errorMessage = "";
        var statusKey = "net";

        // The request was made and the server responded with a status code
        if (error && typeof error.response !== "undefined") {
            statusKey = String(error.response.status);
            var respData = error.response && error.response.data && typeof error.response.data === "object" ? error.response.data : null;
            var respErrorCode = respData && typeof respData.errorCode === "string" ? respData.errorCode.trim().toUpperCase() : "";
            var respBackendMsg =
                respData && typeof respData.message === "string"
                    ? respData.message
                    : respData && typeof respData.error === "string"
                    ? respData.error
                    : "";

            if (error.response.status === 401) {
                if (isPublicAuthEndpoint(reqUrl)) {
                    return Promise.reject(error);
                }
                if (!isRedirecting401) {
                    isRedirecting401 = true;
                    // Clear full auth session and workspace client state while preserving server URLs and language
                    store.dispatch("clearClientSession", { preserveConfig: true });

                    showDedupedNotification("401:session_expired", {
                        title: tKey("utils.core.request.session_expired_title"),
                        message: tKey("utils.core.request.session_expired_message"),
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

            if (error.response.status === 429) {
                if (!silent) {
                    var rateMsg = respErrorCode
                        ? translateBackendErrorCode(respErrorCode, respBackendMsg || tKey("utils.core.request.rate_limited_message"))
                        : tKey("utils.core.request.rate_limited_message");
                    showDedupedNotification("429:" + (respErrorCode || "rate_limit"), {
                        title: tKey("utils.core.request.rate_limited_title"),
                        message: rateMsg,
                        type: "warning",
                        duration: 5000,
                    });
                }
                return Promise.reject(error);
            }

            if (respErrorCode === "FILE_IN_ACTIVE_QUEUE") {
                if (!silent) {
                    showDedupedNotification("errcode:" + respErrorCode, {
                        title: tKey("globals.common.warning"),
                        message: translateBackendErrorCode(respErrorCode, respBackendMsg),
                        type: "warning",
                        duration: 6000,
                    });
                }
                return Promise.reject(error);
            }
        } else if (error && error.code === "ECONNABORTED") {
            statusKey = "timeout";
            errorMessage = tKey("utils.core.request.timeout");
        } else if (error && error.request) {
            statusKey = "unreachable";
            errorMessage = tKey("utils.core.request.unreachable");
        } else {
            statusKey = "setup";
            errorMessage = tKey("utils.core.request.setup_failed");
        }

        if (!silent && !suppressBecauseBanner && errorMessage !== "") {
            showDedupedNotification(statusKey + ":" + errorMessage, {
                title: tKey("utils.core.request.remote_failed_title"),
                message: errorMessage,
                type: "error",
                duration: 5000,
            });
        }

        return Promise.reject(error);
    }
);

export default service;
