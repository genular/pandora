import axios from "axios";
import { Notification } from "element-ui";

import { store } from "@/store";
import { IsJsonString } from "@/utils/helpers";
import { decodeBase64Utf8 } from "@/utils/plotMedia";
import { buildLoginHashUrl } from "@/utils/viewState";

import * as dataReceiver from "crypto-js";

var DEFAULT_TIMEOUT_MS = 45000;
var LONG_TASK_TIMEOUT_MS = 300000;
var NOTIFY_COOLDOWN_MS = 5000;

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

        /** Decrypt server return data */
        if (typeof response.data === "string" && IsJsonString(response.data) === true) {
            var parsedEnvelope = null;
            try {
                parsedEnvelope = JSON.parse(response.data);
            } catch (e) {
                parsedEnvelope = null;
            }
            if (parsedEnvelope && typeof parsedEnvelope === "object" && typeof parsedEnvelope.ct === "string") {
                const data = dataReceiver.AES.decrypt(response.data, "1337", {
                    format: {
                        stringify(cipherParams) {
                            const j = { ct: cipherParams.ciphertext.toString(dataReceiver.enc.Base64) };
                            if (cipherParams.iv) j.iv = cipherParams.iv.toString();
                            if (cipherParams.salt) j.s = cipherParams.salt.toString();
                            return JSON.stringify(j).replace(/\s/g, "");
                        },
                        parse(jsonStr) {
                            const j = JSON.parse(jsonStr);
                            const cipherParams = dataReceiver.lib.CipherParams.create({
                                ciphertext: dataReceiver.enc.Base64.parse(j.ct),
                            });
                            if (j.iv) cipherParams.iv = dataReceiver.enc.Hex.parse(j.iv);
                            if (j.s) cipherParams.salt = dataReceiver.enc.Hex.parse(j.s);
                            return cipherParams;
                        },
                    },
                }).toString(dataReceiver.enc.Utf8);
                if (data !== "") {
                    var decoded = decodeBase64Utf8(data);
                    if (decoded) {
                        response.data = JSON.parse(decoded);
                    }
                }
            }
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

        // Error message displayed to user
        let errorMessage = "";
        let statusKey = "net";

        // The request was made and the server responded with a status code
        if (error && typeof error.response !== "undefined") {
            statusKey = String(error.response.status);
            if (error.response.status === 401) {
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
