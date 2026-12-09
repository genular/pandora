/**
 * Shared clipboard and PANDORA URL-safe Base64 JSON encoding helpers.
 * Written in ES5/Babel-6 compatible style for Webpack 4 / Node 14 builds.
 */

export function copyTextToClipboard(text) {
    var value = typeof text === "string" ? text : String(text || "");
    if (!value) {
        return Promise.reject(new Error("Nothing to copy."));
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(value).catch(function () {
            return fallbackCopyText(value);
        });
    }
    return fallbackCopyText(value);
}

function fallbackCopyText(value) {
    return new Promise(function (resolve, reject) {
        try {
            var textarea = document.createElement("textarea");
            textarea.value = value;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.top = "-9999px";
            textarea.style.left = "-9999px";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            var ok = document.execCommand("copy");
            document.body.removeChild(textarea);
            if (ok) {
                resolve();
            } else {
                reject(new Error("Copy command was blocked by the browser."));
            }
        } catch (err) {
            reject(err);
        }
    });
}

export function encodeBase64Utf8(str) {
    var bytes = unescape(encodeURIComponent(String(str)));
    return encodeURIComponent(window.btoa(bytes));
}

export function decodeBase64Utf8(encoded) {
    var trimmed = String(encoded || "").trim();
    if (!trimmed) {
        return "";
    }
    var unescaped = trimmed;
    try {
        unescaped = decodeURIComponent(trimmed);
    } catch (e) {
        unescaped = trimmed;
    }
    var binary = window.atob(unescaped);
    try {
        return decodeURIComponent(escape(binary));
    } catch (e2) {
        return binary;
    }
}

export function formatAuthHeaderLine(headerMode, tokenValue) {
    if (headerMode === "x-api-key") {
        return "X-API-Key: " + tokenValue;
    }
    if (headerMode === "x-token") {
        return "X-TOKEN: " + tokenValue;
    }
    return "Authorization: Bearer " + tokenValue;
}

export function applyAuthHeader(headers, headerMode, tokenValue) {
    if (!tokenValue) {
        return headers;
    }
    if (headerMode === "x-api-key") {
        headers["X-API-Key"] = tokenValue;
    } else if (headerMode === "x-token") {
        headers["X-TOKEN"] = tokenValue;
    } else {
        headers["Authorization"] = "Bearer " + tokenValue;
    }
    return headers;
}

export function formatTimestamp(value) {
    if (!value) {
        return "—";
    }
    return String(value).replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

export function isExpiringSoon(row) {
    if (!row || !row.expires_at || row.is_expired) {
        return false;
    }
    var iso = String(row.expires_at).replace(" ", "T");
    var expMs = Date.parse(iso);
    if (!isFinite(expMs)) {
        return false;
    }
    var diffDays = (expMs - Date.now()) / 86400000;
    return diffDays >= 0 && diffDays <= 14;
}

export function shellEscapeSingle(value) {
    return "'" + String(value || "").replace(/'/g, "'\"'\"'") + "'";
}
