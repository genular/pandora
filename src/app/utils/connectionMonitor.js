import Vue from "vue";
import { store } from "@/store";
import { fetchSystemReadiness } from "@/utils/readinessProbe";
import { tKey, translateReadinessStage } from "@/utils/i18n";

var POLL_BASE_MS = 2500;
var POLL_MAX_MS = 20000;
var RESTORED_HIDE_MS = 2400;

export var connectionState = Vue.observable({
    status: "online", // "online" | "offline" | "reconnecting" | "restored"
    stage: "ready",
    label: "",
    labelKey: "",
    workers: null,
    checking: false,
    manualChecking: false,
});

var initialized = false;
var pollTimer = null;
var restoredTimer = null;
var cancelInFlight = null;
var probeSeq = 0;
var consecutivePending = 0;
var onOfflineHandler = null;
var onOnlineHandler = null;
var onVisibilityHandler = null;

function isOnAuthenticateHash() {
    if (typeof window === "undefined" || !window.location || typeof window.location.hash !== "string") {
        return false;
    }
    return window.location.hash.indexOf("#/authenticate") === 0;
}

function resolveBackendBaseUrl() {
    if (store && store.getters) {
        var fromStore = store.getters.user_settings_server_address_backend;
        if (typeof fromStore === "string" && fromStore.trim() !== "") {
            return fromStore.trim();
        }
    }
    var cfg = Vue.prototype.$config;
    if (cfg && cfg.server && typeof cfg.server.backend === "string" && cfg.server.backend.trim() !== "") {
        return cfg.server.backend.trim();
    }
    return "";
}

function clearTimers() {
    if (pollTimer !== null) {
        clearTimeout(pollTimer);
        pollTimer = null;
    }
    if (restoredTimer !== null) {
        clearTimeout(restoredTimer);
        restoredTimer = null;
    }
}

function abortInFlight() {
    if (typeof cancelInFlight === "function") {
        try {
            cancelInFlight();
        } catch (e) {
            // Ignore cancellation cleanup errors
        }
        cancelInFlight = null;
    }
}

function markRestored() {
    clearTimers();
    abortInFlight();
    consecutivePending = 0;
    connectionState.checking = false;
    connectionState.manualChecking = false;
    connectionState.stage = "ready";
    connectionState.workers = null;
    if (connectionState.status === "offline" || connectionState.status === "reconnecting") {
        connectionState.status = "restored";
        connectionState.labelKey = "utils.core.connection.restored";
        connectionState.label = tKey("utils.core.connection.restored");
        restoredTimer = setTimeout(function () {
            restoredTimer = null;
            if (connectionState.status === "restored") {
                connectionState.status = "online";
                connectionState.label = "";
                connectionState.labelKey = "";
            }
        }, RESTORED_HIDE_MS);
    } else {
        connectionState.status = "online";
        connectionState.label = "";
        connectionState.labelKey = "";
    }
}

function isDocumentHidden() {
    return typeof document !== "undefined" && Boolean(document.hidden);
}

function computeExponentialPollDelay() {
    var step = Math.min(3, Math.max(0, consecutivePending - 1));
    var base = Math.min(POLL_MAX_MS, POLL_BASE_MS * Math.pow(2, step));
    return Math.round(base * (0.88 + Math.random() * 0.24));
}

function scheduleNextPoll() {
    if (!initialized || isOnAuthenticateHash()) {
        return;
    }
    if (connectionState.status !== "reconnecting") {
        return;
    }
    if (pollTimer !== null) {
        clearTimeout(pollTimer);
        pollTimer = null;
    }
    // Pause polling completely while tab is hidden; visibilitychange resumes with jitter
    if (isDocumentHidden()) {
        return;
    }
    var delay = computeExponentialPollDelay();
    pollTimer = setTimeout(function () {
        pollTimer = null;
        if (!isDocumentHidden()) {
            runProbe(false);
        }
    }, delay);
}

function runProbe(isManual) {
    if (!initialized) {
        return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        clearTimers();
        abortInFlight();
        connectionState.status = "offline";
        connectionState.stage = "offline";
        connectionState.labelKey = "utils.core.connection.offline";
        connectionState.label = tKey("utils.core.connection.offline");
        connectionState.workers = null;
        connectionState.checking = false;
        connectionState.manualChecking = false;
        return;
    }
    var seq = ++probeSeq;
    connectionState.checking = true;
    if (isManual) {
        connectionState.manualChecking = true;
    }
    fetchSystemReadiness(resolveBackendBaseUrl(), {
        timeoutMs: 5000,
        onCancel: function (cancelFn) {
            cancelInFlight = cancelFn;
        },
    }).then(function (result) {
        if (!initialized || seq !== probeSeq) {
            return;
        }
        cancelInFlight = null;
        connectionState.checking = false;
        connectionState.manualChecking = false;
        if (result && result.aborted) {
            return;
        }
        if (result && result.ready === true) {
            markRestored();
            return;
        }
        consecutivePending += 1;
        var nextStage = (result && result.stage) || "connecting";
        connectionState.status = "reconnecting";
        connectionState.stage = nextStage;
        connectionState.labelKey = "";
        connectionState.label = translateReadinessStage(
            nextStage,
            (result && result.label) || tKey("utils.core.connection.reconnecting")
        );
        connectionState.workers = (result && result.workers) || null;
        scheduleNextPoll();
    });
}

export function isConnectionDegraded() {
    return connectionState.status === "offline" || connectionState.status === "reconnecting";
}

export function notifyBackendUnavailable() {
    if (!initialized || isOnAuthenticateHash()) {
        return;
    }
    if (restoredTimer !== null) {
        clearTimeout(restoredTimer);
        restoredTimer = null;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        connectionState.status = "offline";
        connectionState.stage = "offline";
        connectionState.labelKey = "utils.core.connection.offline";
        connectionState.label = tKey("utils.core.connection.offline");
        connectionState.workers = null;
        return;
    }
    if (connectionState.status !== "reconnecting") {
        connectionState.status = "reconnecting";
        connectionState.stage = "connecting";
        connectionState.labelKey = "utils.core.connection.reconnecting";
        connectionState.label = tKey("utils.core.connection.reconnecting");
        connectionState.workers = null;
        consecutivePending = 0;
    }
    if (!connectionState.checking && pollTimer === null && !isDocumentHidden()) {
        runProbe(false);
    }
}

export function notifyBackendReachable() {
    if (!initialized) {
        return;
    }
    if (connectionState.status === "offline") {
        markRestored();
    } else if (connectionState.status === "reconnecting" && !connectionState.checking) {
        if (pollTimer !== null) {
            clearTimeout(pollTimer);
            pollTimer = null;
        }
        runProbe(false);
    }
}

export function triggerManualReconnect() {
    if (!initialized) {
        return;
    }
    if (pollTimer !== null) {
        clearTimeout(pollTimer);
        pollTimer = null;
    }
    abortInFlight();
    if (connectionState.status === "online" || connectionState.status === "restored") {
        connectionState.status = "reconnecting";
    }
    runProbe(true);
}

export function clearConnectionBannerForAuth() {
    clearTimers();
    abortInFlight();
    consecutivePending = 0;
    connectionState.checking = false;
    connectionState.manualChecking = false;
    connectionState.status = "online";
    connectionState.stage = "ready";
    connectionState.label = "";
    connectionState.labelKey = "";
    connectionState.workers = null;
}

export function initConnectionMonitor() {
    if (initialized || typeof window === "undefined") {
        return;
    }
    initialized = true;
    onOfflineHandler = function () {
        if (isOnAuthenticateHash()) {
            return;
        }
        clearTimers();
        abortInFlight();
        connectionState.status = "offline";
        connectionState.stage = "offline";
        connectionState.labelKey = "utils.core.connection.offline";
        connectionState.label = tKey("utils.core.connection.offline");
        connectionState.workers = null;
    };
    onOnlineHandler = function () {
        if (isOnAuthenticateHash()) {
            return;
        }
        if (connectionState.status === "offline" || connectionState.status === "reconnecting") {
            connectionState.status = "reconnecting";
            connectionState.stage = "connecting";
            connectionState.labelKey = "utils.core.connection.network_back_online";
            connectionState.label = tKey("utils.core.connection.network_back_online");
            if (pollTimer !== null) {
                clearTimeout(pollTimer);
                pollTimer = null;
            }
            runProbe(false);
        }
    };
    onVisibilityHandler = function () {
        if (isDocumentHidden()) {
            if (pollTimer !== null) {
                clearTimeout(pollTimer);
                pollTimer = null;
            }
            return;
        }
        if (
            connectionState.status === "reconnecting" &&
            !connectionState.checking &&
            !isOnAuthenticateHash()
        ) {
            if (pollTimer !== null) {
                clearTimeout(pollTimer);
                pollTimer = null;
            }
            var wakeJitter = 150 + Math.floor(Math.random() * 1350);
            pollTimer = setTimeout(function () {
                pollTimer = null;
                if (
                    initialized &&
                    !isDocumentHidden() &&
                    connectionState.status === "reconnecting" &&
                    !connectionState.checking &&
                    !isOnAuthenticateHash()
                ) {
                    runProbe(false);
                }
            }, wakeJitter);
        }
    };
    window.addEventListener("offline", onOfflineHandler);
    window.addEventListener("online", onOnlineHandler);
    if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibilityHandler);
    }
}

export function teardownConnectionMonitor() {
    if (!initialized || typeof window === "undefined") {
        return;
    }
    initialized = false;
    clearTimers();
    abortInFlight();
    if (onOfflineHandler) {
        window.removeEventListener("offline", onOfflineHandler);
        onOfflineHandler = null;
    }
    if (onOnlineHandler) {
        window.removeEventListener("online", onOnlineHandler);
        onOnlineHandler = null;
    }
    if (onVisibilityHandler && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityHandler);
        onVisibilityHandler = null;
    }
}
