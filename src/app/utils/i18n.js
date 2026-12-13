import i18n from "@/translations";

/**
 * Translate a flat i18n key from plain ES5 JavaScript modules (outside Vue
 * component instances). Falls back safely to `fallback` (or the key itself)
 * only when a key is genuinely absent.
 *
 * @param {string} key
 * @param {object} [params]
 * @param {string} [fallback]
 * @returns {string}
 */
export function tKey(key, params, fallback) {
    if (!key) {
        return fallback || "";
    }
    if (i18n && typeof i18n.te === "function" && (i18n.te(key) || i18n.te(key, "en"))) {
        return params ? String(i18n.t(key, params)) : String(i18n.t(key));
    }
    return typeof fallback === "string" ? fallback : String(key);
}

/**
 * Pluralize a flat i18n key from plain JavaScript modules.
 *
 * @param {string} key
 * @param {number} choice
 * @param {object} [params]
 * @returns {string}
 */
export function tcKey(key, choice, params) {
    if (!key) {
        return "";
    }
    return String(i18n.tc(key, choice, params || { count: choice }));
}

/**
 * This function translates sidebar components from router.meta.title key located in src/app/router/index.js.
 * These translations are also used in breadcrumb and tag boxes.
 *
 * @param {string} title
 * @returns {string}
 */
export function generateRouteTitle(title) {
    var key = "sidebar." + title;
    if (this && typeof this.$te === "function" && (this.$te(key) || this.$te(key, "en"))) {
        return this.$t(key);
    }
    var translatedTitle = this && typeof this.$t === "function" ? this.$t(key) : "";
    if (translatedTitle && translatedTitle !== key) {
        return translatedTitle;
    }
    return title ? String(title).charAt(0).toUpperCase() + String(title).slice(1) : "";
}

/**
 * Map a backend TelemetryService model errorCode to localized summary and remediation hint.
 * Preserves backend-provided strings as fallback for unknown future error codes.
 */
export function translateTelemetryError(errorCode, fallbackSummary, fallbackHint) {
    var code = errorCode ? String(errorCode).trim().toUpperCase() : "";
    var summary = fallbackSummary || "";
    var hint = fallbackHint || "";
    if (code) {
        var sKey = "globals.telemetry.errors." + code + ".summary";
        var hKey = "globals.telemetry.errors." + code + ".hint";
        summary = tKey(sKey, null, summary);
        hint = tKey(hKey, null, hint);
    }
    return {
        summary: summary,
        hint: hint,
    };
}

/**
 * Map a backend isolated ML cron worker stage token to a localized label.
 */
export function translateTelemetryStage(stage) {
    var token = stage ? String(stage).trim().toLowerCase() : "";
    if (!token) {
        return "";
    }
    return tKey("globals.telemetry.stages." + token, null, stage);
}

/**
 * Map a backend SystemReadinessService stage code to a localized status message.
 */
export function translateReadinessStage(stage, fallbackLabel) {
    var token = stage ? String(stage).trim().toLowerCase() : "";
    if (!token) {
        return fallbackLabel || tKey("globals.readiness.stages.connecting");
    }
    return tKey("globals.readiness.stages." + token, null, fallbackLabel || stage);
}

/**
 * Map a canonical batch adjustment method token to a localized label.
 */
export function translateBatchMethod(method) {
    var token = method ? String(method).trim() : "";
    if (!token) {
        return "";
    }
    return tKey("globals.batch.methods." + token, null, token);
}

/**
 * Map an external-cohort batch policy token (e.g. `unseen_passthrough`) to a localized label.
 */
export function translateBatchPolicy(policy) {
    var token = policy ? String(policy).trim() : "";
    if (!token) {
        return "";
    }
    return tKey("globals.batch.policies." + token, null, token);
}

/**
 * Map a Confounder Audit regression estimator code to a localized label.
 */
export function translateEstimator(code) {
    var token = code ? String(code).trim() : "";
    if (!token) {
        return "";
    }
    return tKey("globals.estimator." + token, null, token);
}

/**
 * Map a structured backend HTTP/API machine `errorCode` (e.g. `FILE_IN_ACTIVE_QUEUE`)
 * to a localized user-facing message, preserving the backend message as fallback for unknown codes.
 */
export function translateBackendErrorCode(errorCode, fallbackMessage) {
    var code = errorCode ? String(errorCode).trim().toUpperCase() : "";
    var fallback = typeof fallbackMessage === "string" ? fallbackMessage : "";
    if (!code) {
        return fallback;
    }
    return tKey("globals.errors.codes." + code, null, fallback);
}

/**
 * Map an Admin audit action code to a localized label and tooltip description.
 */
export function translateAdminAction(action) {
    var token = action ? String(action).trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "_") : "";
    if (!token) {
        return { label: "", description: "" };
    }
    return {
        label: tKey("globals.admin_actions." + token + ".label", null, action),
        description: tKey("globals.admin_actions." + token + ".description", null, ""),
    };
}
