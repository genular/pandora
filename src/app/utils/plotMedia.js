/**
 * Safe binary base64 / Blob / Object URL utilities for PANDORA plots & exports.
 * - Eliminates encodeURIComponent() on multi-MB base64 strings
 * - Decodes SVG/PNG bytes directly to Uint8Array (prevents UTF-8 mojibake on cos², α, β, etc.)
 * - Tracks Blob Object URLs for automatic revocation on replace/destroy
 * - Uses 5000ms grace window before revoking download Object URLs
 * Babel 6 compatible (no optional chaining / nullish coalescing).
 */

var PANDORA_SVG_COMMENT = "<!-- created by PANDORA: https://atomic-lab.org -->";
var DEFAULT_REVOKE_MS = 5000;

export function stripBase64Prefix(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var trimmed = raw;
    if (trimmed.indexOf("data:") === 0) {
        var commaIdx = trimmed.indexOf(",");
        if (commaIdx !== -1) {
            trimmed = trimmed.substring(commaIdx + 1);
        }
    }
    // Gracefully handle legacy percent-encoded base64 strings if any remain
    if (trimmed.indexOf("%") !== -1) {
        try {
            trimmed = decodeURIComponent(trimmed);
        } catch (e) {
            // Keep original if not valid URI-encoded
        }
    }
    return trimmed.replace(/\s+/g, "");
}

export function base64ToUint8Array(rawB64) {
    var clean = stripBase64Prefix(rawB64);
    if (!clean) {
        return new Uint8Array(0);
    }
    var binary = window.atob(clean);
    var len = binary.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function decodeBase64Utf8(rawB64) {
    if (!rawB64 || typeof rawB64 !== "string") {
        return "";
    }
    try {
        var bytes = base64ToUint8Array(rawB64);
        if (typeof TextDecoder !== "undefined") {
            return new TextDecoder("utf-8").decode(bytes);
        }
        var chunks = [];
        var step = 0x8000;
        for (var i = 0; i < bytes.length; i += step) {
            chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + step)));
        }
        return decodeURIComponent(escape(chunks.join("")));
    } catch (e) {
        try {
            return window.atob(stripBase64Prefix(rawB64));
        } catch (e2) {
            return "";
        }
    }
}

export function isValidPlotPayload(item) {
    if (item === false || item === null || typeof item === "undefined" || item === "") {
        return false;
    }
    if (typeof item === "string") {
        return item.trim().length > 0;
    }
    if (Array.isArray(item)) {
        return item.length > 0;
    }
    if (typeof item === "object") {
        return Object.keys(item).length > 0;
    }
    return Boolean(item);
}

export function createBlobRegistry() {
    var urls = [];
    return {
        fromBase64: function (rawB64, mimeType) {
            if (!rawB64 || typeof rawB64 !== "string") {
                return "";
            }
            try {
                var bytes = base64ToUint8Array(rawB64);
                if (!bytes.length) {
                    return "";
                }
                var blob = new Blob([bytes], { type: mimeType || "image/png" });
                var url = URL.createObjectURL(blob);
                urls.push(url);
                return url;
            } catch (e) {
                // Fallback to direct data URI if Blob construction fails
                var clean = stripBase64Prefix(rawB64);
                return clean ? "data:" + (mimeType || "image/png") + ";base64," + clean : "";
            }
        },
        revoke: function (url) {
            if (!url || typeof url !== "string" || url.indexOf("blob:") !== 0) {
                return;
            }
            var idx = urls.indexOf(url);
            if (idx !== -1) {
                urls.splice(idx, 1);
            }
            try {
                URL.revokeObjectURL(url);
            } catch (e) {
                // Ignore revoke errors
            }
        },
        revokeAll: function () {
            for (var i = 0; i < urls.length; i++) {
                try {
                    URL.revokeObjectURL(urls[i]);
                } catch (e) {
                    // Ignore revoke errors
                }
            }
            urls = [];
        },
    };
}

export function triggerBlobDownload(blob, filename, revokeMs) {
    if (!blob) {
        return false;
    }
    var safeName = String(filename || "download").replace(/[\\/:*?"<>|]+/g, "_");
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
        try {
            URL.revokeObjectURL(url);
        } catch (e) {
            // Ignore
        }
    }, typeof revokeMs === "number" ? revokeMs : DEFAULT_REVOKE_MS);
    return true;
}

export function downloadBase64Svg(rawB64, filename) {
    if (!rawB64 || typeof rawB64 !== "string") {
        return false;
    }
    try {
        var bytes = base64ToUint8Array(rawB64);
        if (!bytes.length) {
            return false;
        }
        var commentBytes = new Uint8Array(PANDORA_SVG_COMMENT.length + 1);
        commentBytes[0] = 10; // newline
        for (var i = 0; i < PANDORA_SVG_COMMENT.length; i++) {
            commentBytes[i + 1] = PANDORA_SVG_COMMENT.charCodeAt(i);
        }
        var outName = String(filename || "pandora_plot");
        if (!/\.svg$/i.test(outName)) {
            outName += ".svg";
        }
        var blob = new Blob([bytes, commentBytes], { type: "image/svg+xml;charset=utf-8" });
        return triggerBlobDownload(blob, outName);
    } catch (e) {
        console.error("Failed to download SVG:", e);
        return false;
    }
}

export function downloadBase64Png(rawB64, filename) {
    if (!rawB64 || typeof rawB64 !== "string") {
        return false;
    }
    try {
        var bytes = base64ToUint8Array(rawB64);
        if (!bytes.length) {
            return false;
        }
        var outName = String(filename || "pandora_plot");
        if (!/\.png$/i.test(outName)) {
            outName += ".png";
        }
        var blob = new Blob([bytes], { type: "image/png" });
        return triggerBlobDownload(blob, outName);
    } catch (e) {
        console.error("Failed to download PNG:", e);
        return false;
    }
}

export function downloadUrlAsFile(url, filename) {
    if (!url || typeof url !== "string") {
        return false;
    }
    if (url.indexOf("data:image/png") === 0) {
        return downloadBase64Png(url, filename);
    }
    if (url.indexOf("data:image/svg+xml") === 0) {
        return downloadBase64Svg(url, filename);
    }
    var safeName = String(filename || "pandora_plot.png").replace(/[\\/:*?"<>|]+/g, "_");
    var link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
}

export function downloadTextBlob(content, filename, mimeType) {
    var blob = new Blob([String(content || "")], { type: mimeType || "text/plain;charset=utf-8" });
    return triggerBlobDownload(blob, filename || "export.txt");
}
