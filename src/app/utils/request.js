import axios from "axios";
import { Notification } from "element-ui";

import { store } from "@/store";
import { buildLoginHashUrl } from "@/utils/viewState";

var DEFAULT_TIMEOUT_MS = 45000;
var LONG_TASK_TIMEOUT_MS = 300000;
var NOTIFY_COOLDOWN_MS = 5000;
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

// Create new axios instance
const service = axios.create({
    timeout: DEFAULT_TIMEOUT_MS,
});

// Request interceptor
service.interceptors.request.use(
    function (config) {
        if (store.getters.auth_token) {
            config.headers["X-Token"] = store.getters.auth_token;
        }

        if (store.getters.language) {
            config.headers["Accept-Language"] = store.getters.language;
        }

        var url = typeof config.url === "string" ? config.url : "";
        var hasCustomTimeout = typeof config.timeout === "number" && config.timeout !== DEFAULT_TIMEOUT_MS;

        if (url.indexOf("/analysis") === 0) {
            config.baseURL = store.getters.user_settings_server_address_analysis;
            if (!hasCustomTimeout) {
                config.timeout = LONG_TASK_TIMEOUT_MS;
            }
        } else if (url.indexOf("/plots") === 0) {
            config.baseURL = store.getters.user_settings_server_address_plots;
            if (!hasCustomTimeout) {
                config.timeout = LONG_TASK_TIMEOUT_MS;
            }
        } else if (url.indexOf("/backend") === 0) {
            if (store.getters.user_settings_server_address_backend !== "") {
                config.baseURL = store.getters.user_settings_server_address_backend;
            }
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
        return response;
    },
    function (error) {
        // Silently pass through intentional request cancellations (zero bogus toast)
        if (axios.isCancel(error)) {
            return Promise.reject(error);
        }

        var cfg = error && error.config ? error.config : null;
        var silent = Boolean(cfg && cfg.silentError === true);
        var reqUrl = cfg && typeof cfg.url === "string" ? cfg.url : "";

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
                    // Clear auth session while preserving configured server URLs and language
                    store.commit("SET_AUTH_TOKEN", "");
                    store.commit("SET_ROLE", 0);
                    store.commit("SET_USERID", 0);
                    store.commit("SET_USERNAME", "");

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

        if (!silent && errorMessage !== "") {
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
