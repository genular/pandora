import {
    userLogin as ApiBackendUserLogin,
    userPasswordReset as ApiBackendUserPasswordReset,
    userDetials as ApiBackendUserDetails,
    systemConfigure as ApiBackendSystemConfigure,
    userLogout as ApiBackendUserLogout
} from "@/api/backend";

import estore from "@/utils/storage/settings";
import { isValidServerUrl, sanitizeServerUrl } from "@/utils/sanitize";
import { clearAllSessionViewStates } from "@/utils/viewState";
import { clearAllCachedPlots } from "@/utils/plotCache";
import { clearClosedLoopSession } from "@/utils/closedLoopSession";
import { clearFigurePack } from "@/utils/figurePack";
import { clearAssistantContext } from "@/utils/assistantBus";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { tKey } from "@/utils/i18n";
import {
    PERSISTENCE_KEY_PREFIX,
    setActivePersistenceUser,
    getActivePersistenceUser,
    flushUserWorkspace,
    clearGlobalLegacyWorkspaceKeys,
} from "@/utils/workspacePersistence";

var ALLOWED_SERVER_TYPES = {
    ANALYSIS: true,
    BACKEND: true,
    PLOTS: true,
    FRONTEND: true,
};

// Remove any legacy persisted role so privilege is always hydrated from /backend/user/details
estore.remove("user-role");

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
    var fallback = fallbackMessage || tKey("utils.core.auth.failed");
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
        message = tKey("utils.core.request.timeout");
    } else if (error && error.request && !response) {
        code = code || "network_error";
        message = tKey("utils.core.request.unreachable");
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
        role: null, // Hydrated strictly from server /backend/user/details (1 - Global Admin / 2 - User / 3 - Org Admin / 4 - Org User)
        has_recovery_key: false,
        has_llm_key: false,
        llm_api_key_hint: "",
        llm_provider: "api",
        llm_model: null,
        settings: {
            server: {
                address: {
                    analysis: sanitizeServerUrl(estore.get("user-settings-server-address-analysis")),
                    backend: sanitizeServerUrl(estore.get("user-settings-server-address-backend")),
                    plots: sanitizeServerUrl(estore.get("user-settings-server-address-plots")),
                    frontend: sanitizeServerUrl(estore.get("user-settings-server-address-frontend"))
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
            estore.remove("user-role");
            state.role = numericRole > 0 ? numericRole : null;
        },
        SET_HAS_RECOVERY_KEY: (state, hasRecoveryKey) => {
            state.has_recovery_key = Boolean(hasRecoveryKey);
        },
        SET_HAS_LLM_KEY: (state, hasLlmKey) => {
            state.has_llm_key = Boolean(hasLlmKey);
        },
        SET_LLM_API_KEY_HINT: (state, hint) => {
            state.llm_api_key_hint = typeof hint === "string" ? hint : "";
        },
        SET_LLM_PROVIDER: (state, provider) => {
            state.llm_provider = provider === "agy_api" ? "agy_api" : "api";
        },
        SET_LLM_MODEL: (state, model) => {
            var trimmed = typeof model === "string" ? model.trim() : "";
            state.llm_model = trimmed !== "" ? trimmed : null;
        },
        SET_SETTING_SERVER_ADDRESS_ANALYSIS: (state, analysisServer) => {
            var safe = analysisServer === "" ? "" : sanitizeServerUrl(analysisServer);
            if (analysisServer !== "" && !safe) {
                return;
            }
            estore.set("user-settings-server-address-analysis", safe);
            state.settings.server.address.analysis = safe;
        },
        SET_SETTING_SERVER_ADDRESS_BACKEND: (state, backendServer) => {
            var safe = backendServer === "" ? "" : sanitizeServerUrl(backendServer);
            if (backendServer !== "" && !safe) {
                return;
            }
            estore.set("user-settings-server-address-backend", safe);
            state.settings.server.address.backend = safe;
        },
        SET_SETTING_SERVER_ADDRESS_PLOTS: (state, plotsServer) => {
            var safe = plotsServer === "" ? "" : sanitizeServerUrl(plotsServer);
            if (plotsServer !== "" && !safe) {
                return;
            }
            estore.set("user-settings-server-address-plots", safe);
            state.settings.server.address.plots = safe;
        },
        SET_SETTING_SERVER_ADDRESS_FRONTEND: (state, frontendServer) => {
            var safe = frontendServer === "" ? "" : sanitizeServerUrl(frontendServer);
            if (frontendServer !== "" && !safe) {
                return;
            }
            estore.set("user-settings-server-address-frontend", safe);
            state.settings.server.address.frontend = safe;
        }
    },

    actions: {
        configureBackendServers({ commit }, backendServerUrl) {
            return new Promise((resolve, reject) => {
                var trimmedBackend = typeof backendServerUrl === "string" ? backendServerUrl.trim() : "";
                if (trimmedBackend !== "" && !isValidServerUrl(trimmedBackend)) {
                    reject(new Error(tKey("utils.core.auth.invalid_backend_url")));
                    return;
                }
                ApiBackendSystemConfigure(trimmedBackend)
                    .then(response => {
                        let status = false;
                        if (
                            response &&
                            response.data &&
                            typeof response.data.success !== "undefined" &&
                            response.data.success === true &&
                            Array.isArray(response.data.servers)
                        ) {
                            /** Populate validated servers in data-store */
                            response.data.servers.forEach(item => {
                                if (!item || typeof item.type !== "string" || typeof item.url !== "string") {
                                    return;
                                }
                                var upperType = item.type.trim().toUpperCase();
                                var trimmedUrl = item.url.trim();
                                if (!ALLOWED_SERVER_TYPES[upperType]) {
                                    return;
                                }
                                if (trimmedUrl !== "" && !isValidServerUrl(trimmedUrl)) {
                                    return;
                                }
                                commit("SET_SETTING_SERVER_ADDRESS_" + upperType, trimmedUrl);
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
                            reject(normalizeAuthError({ response: response }, tKey("utils.core.auth.invalid_credentials")));
                        }
                    })
                    .catch(function (error) {
                        reject(normalizeAuthError(error, tKey("utils.core.auth.invalid_credentials")));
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
                                    tKey("utils.core.auth.reset_failed")
                                )
                            );
                        }
                    })
                    .catch(function (error) {
                        reject(
                            normalizeAuthError(
                                error,
                                tKey("utils.core.auth.reset_failed")
                            )
                        );
                    });
            });
        },
        getUserDetails: function (context) {
            var commit = context.commit;
            var dispatch = context.dispatch;
            return new Promise(function (resolve, reject) {
                ApiBackendUserDetails()
                    .then(function (response) {
                        if (response && response.data && response.data.success === true && response.data.message) {
                            var msg = response.data.message;
                            var prevUid = getActivePersistenceUser();
                            var nextUid = parseInt(msg.id, 10) || 0;
                            commit("SET_ROLE", msg.account_type);
                            commit("SET_USERID", msg.id);
                            if (typeof msg.username === "string" && msg.username !== "") {
                                commit("SET_USERNAME", msg.username);
                            }
                            commit("SET_HAS_RECOVERY_KEY", Boolean(msg.has_recovery_key));
                            commit("SET_HAS_LLM_KEY", Boolean(msg.has_llm_key));
                            commit("SET_LLM_API_KEY_HINT", typeof msg.llm_api_key_hint === "string" ? msg.llm_api_key_hint : "");
                            commit("SET_LLM_PROVIDER", msg.llm_provider);
                            commit("SET_LLM_MODEL", msg.llm_model);
                            if (nextUid > 0) {
                                if (prevUid > 0 && prevUid !== nextUid) {
                                    flushUserWorkspace();
                                    clearAllSessionViewStates();
                                }
                                setActivePersistenceUser(nextUid);
                                if (prevUid !== nextUid) {
                                    Promise.resolve(dispatch("hydrateUserWorkspace", nextUid)).then(
                                        function () {
                                            resolve(msg);
                                        },
                                        function () {
                                            resolve(msg);
                                        }
                                    );
                                    return;
                                }
                            }
                            resolve(msg);
                        } else {
                            resolve(false);
                        }
                    })
                    .catch(function (error) {
                        console.log(error);
                        reject(error);
                    });
            });
        },
        clearClientSession: function (context, options) {
            var commit = context.commit;
            var state = context.state;
            var dispatch = context.dispatch;
            var rootGetters = context.rootGetters;
            var preserveConfig = Boolean(options && options.preserveConfig === true);
            var savedConfig = null;
            if (preserveConfig) {
                savedConfig = {
                    is_configured: rootGetters ? rootGetters.is_configured : estore.get("main-is_configured"),
                    language: (rootGetters && rootGetters.language) || estore.get("main-language") || "en",
                    analysis: sanitizeServerUrl(state.settings.server.address.analysis || estore.get("user-settings-server-address-analysis")),
                    backend: sanitizeServerUrl(state.settings.server.address.backend || estore.get("user-settings-server-address-backend")),
                    plots: sanitizeServerUrl(state.settings.server.address.plots || estore.get("user-settings-server-address-plots")),
                    frontend: sanitizeServerUrl(state.settings.server.address.frontend || estore.get("user-settings-server-address-frontend")),
                };
            }
            // Flush any debounced writes for the outgoing user and detach before clearing in-memory state
            // so reset mutations never overwrite pandora_ws_v1_<uid>.
            flushUserWorkspace();
            setActivePersistenceUser(0);

            commit("SET_AUTH_TOKEN", "");
            commit("SET_ROLE", null);
            commit("SET_USERID", 0);
            commit("SET_USERNAME", "");
            commit("SET_HAS_RECOVERY_KEY", false);
            commit("SET_HAS_LLM_KEY", false);
            commit("SET_LLM_API_KEY_HINT", "");
            commit("SET_LLM_PROVIDER", "api");
            commit("SET_LLM_MODEL", null);
            commit("DEL_ALL_VIEWS");
            commit("SET_ROUTERS", { role: 0, extra: [] });
            commit("HYDRATE_MAIN_WORKSPACE", null);
            dispatch("resetPandoraAppsState");
            clearAllSessionViewStates();
            clearAllCachedPlots();
            clearClosedLoopSession();
            clearFigurePack();
            clearAssistantContext();
            queueWatcherBus.clear();

            // Selectively wipe global/auth keys while strictly preserving all per-user pandora_ws_v1_* envelopes
            clearGlobalLegacyWorkspaceKeys();
            var preservedKeys = {
                "main-is_configured": true,
                "main-language": true,
                "user-settings-server-address-analysis": true,
                "user-settings-server-address-backend": true,
                "user-settings-server-address-plots": true,
                "user-settings-server-address-frontend": true,
            };
            var keysToRemove = [];
            try {
                estore.each(function (val, key) {
                    if (typeof key !== "string" || key === "") {
                        return;
                    }
                    if (key.indexOf(PERSISTENCE_KEY_PREFIX) === 0) {
                        return;
                    }
                    if (preserveConfig && preservedKeys[key] === true) {
                        return;
                    }
                    keysToRemove.push(key);
                });
                for (var i = 0; i < keysToRemove.length; i++) {
                    estore.remove(keysToRemove[i]);
                }
            } catch (e) {
                // Ignore storage iteration errors
            }
            estore.remove("user-role");
            estore.remove("user-auth_token");
            estore.remove("user-user_id");
            estore.remove("user-username");

            if (preserveConfig && savedConfig) {
                if (savedConfig.is_configured) {
                    commit("SET_IS_CONFIGURED", true);
                }
                if (savedConfig.language) {
                    commit("SET_LANGUAGE", savedConfig.language);
                }
                commit("SET_SETTING_SERVER_ADDRESS_ANALYSIS", savedConfig.analysis);
                commit("SET_SETTING_SERVER_ADDRESS_BACKEND", savedConfig.backend);
                commit("SET_SETTING_SERVER_ADDRESS_PLOTS", savedConfig.plots);
                commit("SET_SETTING_SERVER_ADDRESS_FRONTEND", savedConfig.frontend);
            }
        },
        userLogout({ state, dispatch }) {
            return new Promise((resolve) => {
                ApiBackendUserLogout(state.auth_token)
                    .then(() => {
                        dispatch("clearClientSession", { preserveConfig: false });
                        resolve(true);
                    })
                    .catch(error => {
                        console.log(error);
                        dispatch("clearClientSession", { preserveConfig: false });
                        resolve(true);
                    });
            });
        }
    }
};

export default user;
