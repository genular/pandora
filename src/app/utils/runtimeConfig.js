import estore from "@/utils/storage/settings";
import { sanitizeServerUrl } from "@/utils/sanitize";

var SERVER_KEYS = ["frontend", "backend", "homepage"];

/**
 * Merge validated window.__PANDORA_RUNTIME_CONFIG__ overrides onto the baked env_vars
 * object in place so Docker containers can switch ports/URLs at boot without rebuilding Webpack.
 */
export function applyRuntimeConfig(envVars) {
    if (typeof window === "undefined" || !envVars || typeof envVars !== "object") {
        return envVars;
    }
    var runtime = window.__PANDORA_RUNTIME_CONFIG__;
    if (!runtime || typeof runtime !== "object" || !runtime.server || typeof runtime.server !== "object") {
        return envVars;
    }
    if (!envVars.server || typeof envVars.server !== "object") {
        envVars.server = {};
    }
    var appliedBackend = "";
    for (var i = 0; i < SERVER_KEYS.length; i++) {
        var key = SERVER_KEYS[i];
        var raw = runtime.server[key];
        if (typeof raw !== "string" || raw.trim() === "") {
            continue;
        }
        var clean = sanitizeServerUrl(raw);
        if (!clean) {
            continue;
        }
        var normalized = clean === "/" ? "/" : clean.replace(/\/+$/, "");
        envVars.server[key] = normalized;
        if (key === "backend") {
            appliedBackend = normalized;
        }
    }

    // If the same frontend origin is relaunched targeting a different backend URL,
    // clear the cached configured flag so all four service endpoints are re-fetched cleanly.
    if (appliedBackend !== "") {
        var savedBackend = sanitizeServerUrl(estore.get("user-settings-server-address-backend"));
        var normalizedSaved = savedBackend === "/" ? "/" : savedBackend ? savedBackend.replace(/\/+$/, "") : "";
        if (normalizedSaved !== "" && normalizedSaved !== appliedBackend) {
            estore.set("user-settings-server-address-backend", appliedBackend);
            estore.set("main-is_configured", false);
        }
    }
    return envVars;
}
