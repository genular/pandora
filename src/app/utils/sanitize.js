/**
 * Shared HTML, URL, filename sanitization and safe Blob download helpers.
 * Strictly ES5 / Babel-6 / Webpack-4 compatible (no optional chaining,
 * nullish coalescing, or object spread syntax).
 */
import DOMPurify from "dompurify";

var purify =
    DOMPurify && typeof DOMPurify.sanitize === "function"
        ? DOMPurify
        : DOMPurify && DOMPurify.default && typeof DOMPurify.default.sanitize === "function"
            ? DOMPurify.default
            : null;

var hookRegistered = false;
var SAFE_URI_REGEXP = /^(?:(?:https?|mailto):|\/(?!\/|\\)|#)/i;
var BLOB_REVOKE_DELAY_MS = 5000;

var CONTENT_TYPE_EXTENSIONS = {
    "text/csv": ".csv",
    "application/csv": ".csv",
    "text/tab-separated-values": ".tsv",
    "text/markdown": ".md",
    "text/x-markdown": ".md",
    "text/html": ".html",
    "text/plain": ".txt",
    "application/json": ".json",
    "application/zip": ".zip",
    "application/x-zip-compressed": ".zip",
    "application/gzip": ".gz",
    "application/x-gzip": ".gz",
    "application/x-tar": ".tar",
    "application/pdf": ".pdf",
    "image/svg+xml": ".svg",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "application/x-bibtex": ".bib",
    "text/x-r": ".R",
    "text/x-r-source": ".R",
};

function ensurePurifyHook() {
    if (hookRegistered || !purify || typeof purify.addHook !== "function") {
        return;
    }
    purify.addHook("afterSanitizeAttributes", function (node) {
        if (node && node.tagName && String(node.tagName).toUpperCase() === "A") {
            if (node.hasAttribute("target")) {
                node.setAttribute("rel", "noopener noreferrer");
            }
        }
    });
    hookRegistered = true;
}

/**
 * Sanitize untrusted or semi-trusted HTML strings via DOMPurify before binding to v-html.
 * @param  {string} dirty
 * @param  {object} [extraConfig]
 * @return {string}
 */
export function sanitizeHtml(dirty, extraConfig) {
    if (dirty === null || typeof dirty === "undefined" || dirty === "") {
        return "";
    }
    ensurePurifyHook();
    var baseConfig = {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select"],
        ADD_ATTR: ["target", "rel"],
        ALLOWED_URI_REGEXP: SAFE_URI_REGEXP,
    };
    var cfg = extraConfig ? Object.assign({}, baseConfig, extraConfig) : baseConfig;
    if (!purify) {
        return String(dirty)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }
    return String(purify.sanitize(String(dirty), cfg));
}

/**
 * Validate a backend/analysis/plots/frontend base URL.
 * Accepts only absolute http(s) URLs or single-leading-slash relative paths (no protocol-relative //).
 * @param  {string} raw
 * @return {boolean}
 */
export function isValidServerUrl(raw) {
    if (typeof raw !== "string") {
        return false;
    }
    var trimmed = raw.trim();
    if (!trimmed) {
        return false;
    }
    if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) {
        return false;
    }
    if (trimmed.indexOf("//") === 0 || trimmed.indexOf("/\\") === 0) {
        return false;
    }
    if (trimmed.charAt(0) === "/") {
        return true;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
        return false;
    }
    try {
        var parsed = new URL(trimmed);
        return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
    } catch (e) {
        return false;
    }
}

/**
 * Return trimmed URL if valid for server/API configuration, otherwise "".
 * @param  {string} raw
 * @return {string}
 */
export function sanitizeServerUrl(raw) {
    if (!isValidServerUrl(raw)) {
        return "";
    }
    return String(raw).trim();
}

/**
 * Strip path separators, control characters, and unsafe filesystem characters from a download filename.
 * @param  {string} raw
 * @param  {string} [fallback]
 * @return {string}
 */
export function sanitizeFilename(raw, fallback) {
    var safeFallback = typeof fallback === "string" && fallback.trim() !== "" ? fallback.trim() : "download";
    if (typeof raw !== "string") {
        return safeFallback;
    }
    var cleaned = raw
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/[/\\]+/g, "_")
        .replace(/[<>:"|?*]/g, "_")
        .replace(/^\.+/, "")
        .trim();
    if (cleaned.length > 200) {
        var extMatch = cleaned.match(/(\.tar\.gz|\.[a-zA-Z0-9]{1,10})$/i);
        var ext = extMatch ? extMatch[1] : "";
        cleaned = cleaned.slice(0, 200 - ext.length) + ext;
    }
    return cleaned || safeFallback;
}

/**
 * Parse filename from an HTTP Content-Disposition header (supports filename* RFC 5987 and filename=).
 * @param  {string} headerValue
 * @return {string}
 */
export function extractFilenameFromDisposition(headerValue) {
    if (typeof headerValue !== "string" || headerValue.trim() === "") {
        return "";
    }
    var starMatch = headerValue.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i);
    if (starMatch && starMatch[1]) {
        var rawStar = starMatch[1].trim().replace(/^["']|["']$/g, "");
        try {
            return decodeURIComponent(rawStar);
        } catch (e) {
            return rawStar;
        }
    }
    var quotedMatch = headerValue.match(/filename\s*=\s*"([^"]+)"/i);
    if (quotedMatch && quotedMatch[1]) {
        return quotedMatch[1].trim();
    }
    var plainMatch = headerValue.match(/filename\s*=\s*([^;]+)/i);
    if (plainMatch && plainMatch[1]) {
        return plainMatch[1].trim().replace(/^["']|["']$/g, "");
    }
    return "";
}

/**
 * Look up a case-insensitive header entry on an Axios response headers map.
 * @param  {object} headers
 * @param  {string} name
 * @return {string}
 */
export function getHeaderValue(headers, name) {
    if (!headers || typeof headers !== "object" || typeof name !== "string") {
        return "";
    }
    var lower = name.toLowerCase();
    var keys = Object.keys(headers);
    for (var i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === lower && headers[keys[i]] !== null && typeof headers[keys[i]] !== "undefined") {
            return String(headers[keys[i]]);
        }
    }
    return "";
}

/**
 * Infer a default file extension from a MIME Content-Type string.
 * @param  {string} contentType
 * @return {string}
 */
export function extensionFromContentType(contentType) {
    if (typeof contentType !== "string" || contentType.trim() === "") {
        return "";
    }
    var mime = contentType.split(";")[0].trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(CONTENT_TYPE_EXTENSIONS, mime) ? CONTENT_TYPE_EXTENSIONS[mime] : "";
}

function extractExtension(filename) {
    if (typeof filename !== "string") {
        return "";
    }
    var match = filename.trim().match(/(\.tar\.gz|\.RData|\.rds|\.[a-zA-Z0-9]{1,10})$/i);
    return match ? match[1] : "";
}

/**
 * Choose and sanitize a download filename from caller input, Content-Disposition, and Content-Type.
 * Appends the inferred server extension when the requested filename omits one.
 * @param  {string} requestedFilename
 * @param  {object} headers
 * @param  {string} [fallback]
 * @return {string}
 */
export function resolveDownloadFilename(requestedFilename, headers, fallback) {
    var disposition = getHeaderValue(headers, "content-disposition");
    var contentType = getHeaderValue(headers, "content-type");
    var headerFilename = extractFilenameFromDisposition(disposition);
    var headerExt = extractExtension(headerFilename);
    var mimeExt = extensionFromContentType(contentType);
    var inferredExt = headerExt || mimeExt;

    if (typeof requestedFilename === "string" && requestedFilename.trim() !== "") {
        var cleanRequested = sanitizeFilename(requestedFilename, fallback || "download");
        if (!extractExtension(cleanRequested) && inferredExt) {
            return sanitizeFilename(cleanRequested + inferredExt, cleanRequested);
        }
        return cleanRequested;
    }
    if (headerFilename) {
        var cleanHeader = sanitizeFilename(headerFilename, fallback || "download");
        if (!extractExtension(cleanHeader) && mimeExt) {
            return sanitizeFilename(cleanHeader + mimeExt, cleanHeader);
        }
        return cleanHeader;
    }
    var cleanFallback = sanitizeFilename(fallback || "download", "download");
    if (!extractExtension(cleanFallback) && inferredExt) {
        return sanitizeFilename(cleanFallback + inferredExt, cleanFallback);
    }
    return cleanFallback;
}

/**
 * Trigger a browser download for a Blob using a temporary Object URL with delayed revocation.
 * @param  {Blob} blob
 * @param  {string} filename
 * @return {boolean}
 */
export function triggerBlobDownload(blob, filename) {
    if (typeof window === "undefined" || typeof document === "undefined" || !blob) {
        return false;
    }
    var urlApi = window.URL || window.webkitURL;
    if (!urlApi || typeof urlApi.createObjectURL !== "function") {
        return false;
    }
    var safeName = sanitizeFilename(filename, "download");
    var blobUrl = urlApi.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", safeName);
    link.setAttribute("rel", "noopener noreferrer");
    link.style.display = "none";
    document.body.appendChild(link);
    try {
        link.click();
    } finally {
        if (link.parentNode) {
            link.parentNode.removeChild(link);
        }
        setTimeout(function () {
            try {
                urlApi.revokeObjectURL(blobUrl);
            } catch (e) {
                // Ignore already-revoked object URLs
            }
        }, BLOB_REVOKE_DELAY_MS);
    }
    return true;
}

function defaultStatusMessage(status, fallbackMessage) {
    if (status === 401) {
        return "Your session has expired. Please sign in again.";
    }
    if (status === 403) {
        return "You do not have permission to download this file.";
    }
    if (status === 404) {
        return "The requested file was not found or has expired.";
    }
    return fallbackMessage || "Download failed. Please try again.";
}

function parseErrorText(rawText, fallback) {
    if (typeof rawText !== "string" || rawText.trim() === "") {
        return fallback;
    }
    var trimmed = rawText.trim();
    try {
        var parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object") {
            var candidate = parsed.message || parsed.error || parsed.detail;
            if (Array.isArray(candidate) && candidate.length > 0) {
                return String(candidate.join(" ")).trim() || fallback;
            }
            if (typeof candidate === "string" && candidate.trim() !== "") {
                return candidate.trim();
            }
        }
    } catch (e) {
        // Not JSON; fall through to safe plain-text check
    }
    if (trimmed.charAt(0) !== "<" && trimmed.length <= 240) {
        return trimmed;
    }
    return fallback;
}

/**
 * Extract a user-facing error message from an Axios failure where responseType was "blob".
 * @param  {Error} error
 * @param  {string} [fallbackMessage]
 * @return {Promise<string>}
 */
export function extractBlobErrorMessage(error, fallbackMessage) {
    var response = error && error.response ? error.response : null;
    var status = response && typeof response.status === "number" ? response.status : 0;
    var fallback = defaultStatusMessage(status, fallbackMessage);
    var data = response ? response.data : null;

    if (!data) {
        return Promise.resolve(fallback);
    }
    if (typeof Blob !== "undefined" && data instanceof Blob) {
        return new Promise(function (resolve) {
            if (typeof FileReader === "undefined") {
                resolve(fallback);
                return;
            }
            var reader = new FileReader();
            reader.onload = function () {
                resolve(parseErrorText(typeof reader.result === "string" ? reader.result : "", fallback));
            };
            reader.onerror = function () {
                resolve(fallback);
            };
            try {
                reader.readAsText(data);
            } catch (e) {
                resolve(fallback);
            }
        });
    }
    if (typeof data === "string") {
        return Promise.resolve(parseErrorText(data, fallback));
    }
    if (typeof data === "object") {
        var msg = data.message || data.error || data.detail;
        if (typeof msg === "string" && msg.trim() !== "") {
            return Promise.resolve(msg.trim());
        }
    }
    return Promise.resolve(fallback);
}
