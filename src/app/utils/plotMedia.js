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
var MAX_RASTER_EDGE = 4096;
var _registeredBlobs = Object.create(null);

function computeFastBase64Hash(cleanStr) {
    if (typeof cleanStr !== "string" || !cleanStr) {
        return "";
    }
    var len = cleanStr.length;
    var sample = len <= 220 ? cleanStr : len + ":" + cleanStr.substring(0, 140) + ":" + cleanStr.substring(len - 64);
    var h = 0x811c9dc5;
    for (var i = 0; i < sample.length; i++) {
        h ^= sample.charCodeAt(i) & 0xff;
        h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return (h >>> 0).toString(16);
}

function ensureExtensionForMime(name, mimeType) {
    var out = String(name || "pandora_plot");
    var mime = String(mimeType || "").toLowerCase();
    if (mime.indexOf("svg") !== -1) {
        if (!/\.svg$/i.test(out)) {
            out += ".svg";
        }
    } else if (mime.indexOf("png") !== -1) {
        if (!/\.png$/i.test(out)) {
            out += ".png";
        }
    } else if (mime.indexOf("jpeg") !== -1 || mime.indexOf("jpg") !== -1) {
        if (!/\.jpe?g$/i.test(out)) {
            out += ".jpg";
        }
    } else if (mime.indexOf("webp") !== -1) {
        if (!/\.webp$/i.test(out)) {
            out += ".webp";
        }
    }
    return out;
}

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

export function getRegisteredBlobEntry(url) {
    if (typeof url !== "string" || !url) {
        return null;
    }
    return _registeredBlobs[url] || null;
}

export function getRegisteredBlobHash(url) {
    if (typeof url !== "string" || !url) {
        return "";
    }
    return _registeredBlobs[url] ? _registeredBlobs[url].hash : "";
}

export function readBlobToBase64(blob) {
    if (!blob || typeof FileReader === "undefined") {
        return Promise.resolve("");
    }
    return new Promise(function (resolve) {
        var settled = false;
        var finish = function (val) {
            if (!settled) {
                settled = true;
                resolve(val);
            }
        };
        try {
            var reader = new FileReader();
            reader.onloadend = function () {
                var res = typeof reader.result === "string" ? reader.result : "";
                finish(res ? stripBase64Prefix(res) : "");
            };
            reader.onerror = function () {
                finish("");
            };
            reader.onabort = function () {
                finish("");
            };
            reader.readAsDataURL(blob);
        } catch (e) {
            finish("");
        }
    });
}

export function readRegisteredBlobAsBase64(url) {
    var entry = getRegisteredBlobEntry(url);
    return entry && entry.blob ? readBlobToBase64(entry.blob) : Promise.resolve("");
}

export function rasterizeImgElementToBase64(imgEl, mimeType) {
    if (!imgEl || !imgEl.complete || !(imgEl.naturalWidth > 0) || !(imgEl.naturalHeight > 0)) {
        return "";
    }
    try {
        var w = imgEl.naturalWidth;
        var h = imgEl.naturalHeight;
        if (w > MAX_RASTER_EDGE || h > MAX_RASTER_EDGE) {
            var scale = Math.min(MAX_RASTER_EDGE / w, MAX_RASTER_EDGE / h);
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        if (!ctx) {
            return "";
        }
        var targetMime = mimeType || "image/png";
        if (targetMime === "image/jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(imgEl, 0, 0, w, h);
        var dataUrl = canvas.toDataURL(targetMime);
        canvas.width = 0;
        canvas.height = 0;
        return dataUrl ? stripBase64Prefix(dataUrl) : "";
    } catch (e) {
        return "";
    }
}

export function createBlobRegistry() {
    var urls = [];
    return {
        fromBase64: function (rawB64, mimeType) {
            if (!rawB64 || typeof rawB64 !== "string") {
                return "";
            }
            var resolvedMime = mimeType || "image/png";
            var clean = stripBase64Prefix(rawB64);
            if (!clean) {
                return "";
            }
            try {
                var bytes = base64ToUint8Array(clean);
                if (!bytes.length) {
                    return "";
                }
                var blob = new Blob([bytes], { type: resolvedMime });
                var url = URL.createObjectURL(blob);
                urls.push(url);
                _registeredBlobs[url] = {
                    blob: blob,
                    mimeType: resolvedMime,
                    hash: computeFastBase64Hash(clean),
                };
                return url;
            } catch (e) {
                // Fallback to direct data URI if Blob construction fails
                return clean ? "data:" + resolvedMime + ";base64," + clean : "";
            }
        },
        revoke: function (url) {
            if (!url || typeof url !== "string" || url.indexOf("blob:") !== 0) {
                return;
            }
            delete _registeredBlobs[url];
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
                delete _registeredBlobs[urls[i]];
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
        var outName = String(filename || "pandora_plot");
        if (!/\.svg$/i.test(outName)) {
            outName += ".svg";
        }
        var trimmed = rawB64.trim();
        if (!trimmed) {
            return false;
        }
        var lowerHead = trimmed.substring(0, 64).toLowerCase();
        if (lowerHead.indexOf("<svg") === 0 || lowerHead.indexOf("<?xml") === 0) {
            var rawXmlParts = trimmed.indexOf(PANDORA_SVG_COMMENT) === -1 ? [rawB64, "\n" + PANDORA_SVG_COMMENT] : [rawB64];
            var rawXmlBlob = new Blob(rawXmlParts, { type: "image/svg+xml;charset=utf-8" });
            return triggerBlobDownload(rawXmlBlob, outName);
        }
        if (lowerHead.indexOf("data:image/svg+xml") === 0 && lowerHead.indexOf(";base64,") === -1) {
            var commaIdx = trimmed.indexOf(",");
            if (commaIdx !== -1) {
                var body = trimmed.substring(commaIdx + 1);
                try {
                    body = decodeURIComponent(body);
                } catch (decodeErr) {
                    // Keep literal body if not valid URI-encoded
                }
                if (!body.trim()) {
                    return false;
                }
                var uriXmlParts = body.indexOf(PANDORA_SVG_COMMENT) === -1 ? [body, "\n" + PANDORA_SVG_COMMENT] : [body];
                var uriXmlBlob = new Blob(uriXmlParts, { type: "image/svg+xml;charset=utf-8" });
                return triggerBlobDownload(uriXmlBlob, outName);
            }
        }
        var bytes = base64ToUint8Array(trimmed);
        if (!bytes.length) {
            return false;
        }
        var commentBytes = new Uint8Array(PANDORA_SVG_COMMENT.length + 1);
        commentBytes[0] = 10; // newline
        for (var i = 0; i < PANDORA_SVG_COMMENT.length; i++) {
            commentBytes[i + 1] = PANDORA_SVG_COMMENT.charCodeAt(i);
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
    var regEntry = getRegisteredBlobEntry(url);
    if (regEntry && regEntry.blob) {
        var entryMime = regEntry.mimeType || regEntry.blob.type || "";
        var entryName = ensureExtensionForMime(filename || "pandora_plot", entryMime).replace(/[\\/:*?"<>|]+/g, "_");
        return triggerBlobDownload(regEntry.blob, entryName);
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
