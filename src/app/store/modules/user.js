import {
    userLogin as ApiBackendUserLogin,
    userPasswordReset as ApiBackendUserPasswordReset,
    userDetials as ApiBackendUserDetails,
    systemConfigure as ApiBackendSystemConfigure,
    userLogout as ApiBackendUserLogout
} from "@/api/backend";

import estore from "@/utils/storage/settings";
import { clearAllSessionViewStates } from "@/utils/viewState";
import { clearAllCachedPlots } from "@/utils/plotCache";
import { clearClosedLoopSession } from "@/utils/closedLoopSession";
import { clearFigurePack } from "@/utils/figurePack";
import queueWatcherBus from "@/utils/queueWatcherBus";

function parseRetryAfterHeader(data, headers) {
    if (data && typeof data.retry_after !== "undefined" && data.retry_after !== null) {
        var bodySecs = Number(data.retry_after);
        if (isFinite(bodySecs) && bodySecs > 0) {
            return Math.ceil(bodySecs);
        }
    }
    if (headers && typeof headers === "object") {
        var rawHeader =
            typeof headers["retry-after"] !== "undefined"
                ? headers["retry-after"]
                : headers["Retry-After"];
        if (typeof rawHeader !== "undefined" && rawHeader !== null && String(rawHeader).trim() !== "") {
            var trimmed = String(rawHeader).trim();
            var numeric = Number(trimmed);
            if (isFinite(numeric) && numeric > 0) {
                return Math.ceil(numeric);
            }
            var parsedDate = Date.parse(trimmed);
            if (isFinite(parsedDate)) {
                var diffSecs = Math.ceil((parsedDate - Date.now()) / 1000);
                if (diffSecs > 0) {
                    return diffSecs;
                }
            }
        }
    }
    return 0;
}

function normalizeAuthError(error, fallbackMessage) {
    var fallback = fallbackMessage || "Authentication failed. Please try again.";
    var response = error && error.response ? error.response : null;
    var data =
        response && response.data && typeof response.data === "object"
            ? response.data
            : error && typeof error === "object" && Object.prototype.hasOwnProperty.call(error, "success")
                ? error
                : null;
    var headers = response && response.headers ? response.headers : null;
    var status =
        response && typeof response.status === "number"
            ? response.status
            : error && typeof error.status === "number"
                ? error.status
                : 0;
    var code = data && typeof data.code === "string" ? data.code : "";
    var rawMessage = data && typeof data.message !== "undefined" ? data.message : "";
    var messages = [];
    var message = "";

    if (Array.isArray(rawMessage)) {
        for (var i = 0; i < rawMessage.length; i++) {
            var entry = rawMessage[i];
            if (entry !== null && typeof entry !== "undefined" && String(entry).trim() !== "") {
                messages.push(String(entry).trim());
            }
        }
        message = messages.join(" ") || fallback;
    } else if (typeof rawMessage === "string" && rawMessage.trim() !== "") {
        message = rawMessage.trim();
        messages = [message];
    } else if (error && error.code === "ECONNABORTED") {
        code = code || "timeout";
        message = "Request timed out while waiting for the server. Please try again.";
    } else if (error && error.request && !response) {
        code = code || "network_error";
        message = "Unable to reach the server. Please check your connection and try again.";
    } else {
        message = fallback;
    }

    var retryAfter = parseRetryAfterHeader(data, headers);
    var requiresCaptcha = Boolean(
        (data && data.requires_captcha === true) ||
            code === "captcha_required" ||
            code === "captcha_invalid"
    );
    var captcha = data && data.captcha && typeof data.captcha === "object" ? data.captcha : null;
    var attemptsUntilLockout =
        data && typeof data.attempts_until_lockout === "number" && isFinite(data.attempts_until_lockout)
            ? data.attempts_until_lockout
            : null;

    return {
        success: false,
        status: status,
        code: code,
        message: message,
        messages: messages,
        requires_captcha: requiresCaptcha,
        captcha: captcha,
        retry_after: retryAfter,
        attempts_until_lockout: attemptsUntilLockout,
    };
}

const user = {
    state: {
        username: estore.get("user-username") || "",
        user_id: estore.get("user-user_id") || 0,
        auth_token: estore.get("user-auth_token") || "",
        role: parseInt(estore.get("user-role"), 10) || 0, // 1 - Global Administrator / 2 - User / 3 - Organization Administrator / 4 - Organization User
        settings: {
            server: {
                address: {
                    analysis: estore.get("user-settings-server-address-analysis") || "",
                    backend: estore.get("user-settings-server-address-backend") || "",
                    plots: estore.get("user-settings-server-address-plots") || "",
                    frontend: estore.get("user-settings-server-address-frontend") || ""
                }
            }
        }
    },

    mutations: {
        SET_USERNAME: (state, username) => {
            estore.set("user-username", username);
            state.username = username;
        },
        SET_USERID: (state, user_id) => {
            estore.set("user-user_id", user_id);
            state.user_id = user_id;
        },
        SET_AUTH_TOKEN: (state, auth_token) => {
            estore.set("user-auth_token", auth_token);
            state.auth_token = auth_token;
        },
        SET_ROLE: (state, role) => {
            var numericRole = parseInt(role, 10) || 0;
            estore.set("user-role", numericRole);
            state.role = numericRole;
        },
        SET_SETTING_SERVER_ADDRESS_ANALYSIS: (state, analysisServer) => {
            estore.set("user-settings-server-address-analysis", analysisServer);
            state.settings.server.address.analysis = analysisServer;
        },
        SET_SETTING_SERVER_ADDRESS_BACKEND: (state, backendServer) => {
            estore.set("user-settings-server-address-backend", backendServer);
            state.settings.server.address.backend = backendServer;
        },
        SET_SETTING_SERVER_ADDRESS_PLOTS: (state, plotsServer) => {
            estore.set("user-settings-server-address-plots", plotsServer);
            state.settings.server.address.plots = plotsServer;
        },
        SET_SETTING_SERVER_ADDRESS_FRONTEND: (state, frontendServer) => {
            estore.set("user-settings-server-address-frontend", frontendServer);
            state.settings.server.address.frontend = frontendServer;
        }
    },

    actions: {
        configureBackendServers({ commit }, backendServerUrl) {
            return new Promise((resolve, reject) => {
                ApiBackendSystemConfigure(backendServerUrl)
                    .then(response => {
                        let status = false;
                        if (typeof response.data.success !== "undefined" && response.data.success === true) {
                            /** Populate servers in data-store */
                            response.data.servers.forEach(item => {
                                commit("SET_SETTING_SERVER_ADDRESS_" + item.type.toUpperCase(), item.url);
                            });
                            status = true;
                        } else {
                            status = false;
                        }
                        resolve(status);
                    })
                    .catch(error => {
                        console.log(error);
                        reject(true);
                    });
            });
        },
        userLogin({ commit }, user) {
            return new Promise((resolve, reject) => {
                var rawUsername = user && typeof user.username === "string" ? user.username.trim() : "";
                var password = user && typeof user.password === "string" ? user.password : "";
                var captcha = user && user.captcha ? user.captcha : null;
                ApiBackendUserLogin(rawUsername, password, captcha)
                    .then(response => {
                        var data = response && response.data ? response.data : null;
                        if (data && data.success === true) {
                            var canonicalUsername =
                                typeof data.username === "string" && data.username.trim() !== ""
                                    ? data.username.trim()
                                    : rawUsername;
                            commit("SET_USERNAME", canonicalUsername);
                            commit("SET_AUTH_TOKEN", data.auth_token);
                            resolve(true);
                        } else {
                            reject(normalizeAuthError({ response: response }, "Invalid username or password."));
                        }
                    })
                    .catch(error => {
                        reject(normalizeAuthError(error, "Invalid username or password."));
                    });
            });
        },
        userPasswordReset({ commit }, user) {
            return new Promise((resolve, reject) => {
                var email = user && typeof user.email === "string" ? user.email.trim() : "";
                var password = user && typeof user.password === "string" ? user.password : "";
                var registrationKey = user && typeof user.registration_key === "string" ? user.registration_key.trim() : "";
                var captcha = user && user.captcha ? user.captcha : null;
                ApiBackendUserPasswordReset(email, password, registrationKey, captcha)
                    .then(response => {
                        var data = response && response.data ? response.data : null;
                        if (data && data.success === true) {
                            resolve(data);
                        } else {
                            reject(
                                normalizeAuthError(
                                    { response: response },
                                    "Could not reset password. Please check your details and try again."
                                )
                            );
                        }
                    })
                    .catch(error => {
                        reject(
                            normalizeAuthError(
                                error,
                                "Could not reset password. Please check your details and try again."
                            )
                        );
                    });
            });
        },
        getUserDetails({ commit, state }) {
            return new Promise((resolve, reject) => {
                ApiBackendUserDetails()
                    .then(response => {
                        if (response.data.success === true) {
                            commit("SET_ROLE", response.data.message.account_type);
                            commit("SET_USERID", response.data.message.id);
                            resolve(response.data.message);
                        } else {
                            resolve(false);
                        }
                    })
                    .catch(error => {
                        console.log(error);
                        reject(error);
                    });
            });
        },
        userLogout({ commit, state, dispatch }) {
            var resetClientSession = function () {
                commit("SET_AUTH_TOKEN", "");
                commit("SET_ROLE", 0);
                commit("SET_USERID", 0);
                commit("SET_USERNAME", "");
                commit("DEL_ALL_VIEWS");
                clearAllSessionViewStates();
                clearAllCachedPlots();
                clearClosedLoopSession();
                clearFigurePack();
                queueWatcherBus.clear();
                estore.clearAll();
            };
            return new Promise((resolve) => {
                ApiBackendUserLogout(state.auth_token)
                    .then(() => {
                        // Clear all keys in store
                        resetClientSession();
                        resolve(true);
                    })
                    .catch(error => {
                        console.log(error);

                        resetClientSession();
                        resolve(true);
                    });
            });
        }
    }
};

export default user;
