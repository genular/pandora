/**
 * Safe binary base64 / Blob / Object URL utilities for PANDORA plots & exports.
 * - Eliminates encodeURIComponent() on multi-MB base64 strings
 * - Decodes SVG/PNG bytes directly to Uint8Array (prevents UTF-8 mojibake on cos², α, β, etc.)
 * - Tracks Blob Object URLs for automatic revocation on replace/destroy
 * - Uses 5000ms grace window before revoking download Object URLs
 * Babel 6 compatible (no optional chaining / nullish coalescing).
 */

import axios from "axios";
import request from "@/utils/request";

var PANDORA_SVG_COMMENT = "<!-- created by PANDORA: https://atomic-lab.org -->";
var DEFAULT_REVOKE_MS = 5000;
var MAX_RASTER_EDGE = 4096;
var ASSET_HASH_RE = /^[a-f0-9]{24,64}$/i;
var MAX_BLOB_ASSET_CACHE_ENTRIES = 60;
var MAX_SVG_TEXT_CACHE_ENTRIES = 30;
var _registeredBlobs = Object.create(null);
var _blobAssetCache = Object.create(null);
var _svgTextCache = Object.create(null);
var _blobInFlight = Object.create(null);
var _svgTextInFlight = Object.create(null);

function normalizeAssetHash(h) {
    if (typeof h !== "string") {
        return "";
    }
    var trimmed = h.trim();
    return ASSET_HASH_RE.test(trimmed) ? trimmed.toLowerCase() : "";
}

function evictLruMap(cacheMap, maxEntries) {
    var keys = Object.keys(cacheMap);
    if (keys.length <= maxEntries) {
        return;
    }
    keys.sort(function (a, b) {
        var ta = cacheMap[a] && typeof cacheMap[a].lastAccessed === "number" ? cacheMap[a].lastAccessed : 0;
        var tb = cacheMap[b] && typeof cacheMap[b].lastAccessed === "number" ? cacheMap[b].lastAccessed : 0;
        return ta - tb;
    });
    var excess = keys.length - maxEntries;
    for (var i = 0; i < excess; i++) {
        delete cacheMap[keys[i]];
    }
}

export function clearPlotAssetMemoryCache() {
    _blobAssetCache = Object.create(null);
    _svgTextCache = Object.create(null);
    _blobInFlight = Object.create(null);
    _svgTextInFlight = Object.create(null);
}

export function isValidAssetHash(h) {
    return typeof h === "string" && ASSET_HASH_RE.test(h.trim());
}

export function isPlotAssetRef(val) {
    return Boolean(
        val &&
            typeof val === "object" &&
            !Array.isArray(val) &&
            (isValidAssetHash(val.pngHash) || isValidAssetHash(val.svgHash))
    );
}

export function extractPlotAssetRef(primary, secondary) {
    var pngHash = "";
    var svgHash = "";
    var candidates = [primary, secondary];
    for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        if (!c || typeof c !== "object" || Array.isArray(c)) {
            continue;
        }
        if (!pngHash && isValidAssetHash(c.pngHash)) {
            pngHash = normalizeAssetHash(c.pngHash);
        }
        if (!svgHash && isValidAssetHash(c.svgHash)) {
            svgHash = normalizeAssetHash(c.svgHash);
        }
    }
    if (!pngHash && !svgHash) {
        return null;
    }
    return {
        pngHash: pngHash,
        svgHash: svgHash,
    };
}

function isStale404Error(err) {
    if (!err || !err.response) {
        return false;
    }
    if (err.response.status === 404) {
        return true;
    }
    var data = err.response.data;
    if (data && typeof data === "object" && typeof data.errorCode === "string") {
        return data.errorCode.trim().toUpperCase() === "ASSET_NOT_FOUND";
    }
    if (typeof data === "string" && data.indexOf("ASSET_NOT_FOUND") !== -1) {
        return true;
    }
    return false;
}

function isRawSvgMarkup(str) {
    if (typeof str !== "string") {
        return false;
    }
    var head = str.trim().substring(0, 64).toLowerCase();
    return head.indexOf("<svg") === 0 || head.indexOf("<?xml") === 0;
}

function isLikelySvgString(str) {
    if (typeof str !== "string") {
        return false;
    }
    var trimmed = str.trim();
    if (!trimmed) {
        return false;
    }
    var head = trimmed.substring(0, 64).toLowerCase();
    if (head.indexOf("data:image/svg+xml") === 0 || head.indexOf("<svg") === 0 || head.indexOf("<?xml") === 0) {
        return true;
    }
    var clean = stripBase64Prefix(trimmed);
    return clean.indexOf("PD94bWw") === 0 || clean.indexOf("PHN2Zy") === 0;
}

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
        if (
            Object.prototype.hasOwnProperty.call(item, "pngHash") ||
            Object.prototype.hasOwnProperty.call(item, "svgHash")
        ) {
            return isPlotAssetRef(item);
        }
        if (
            item.lazy === true &&
            !isValidPlotPayload(item.png) &&
            !isValidPlotPayload(item.svg) &&
            !isValidPlotPayload(item.train) &&
            !isValidPlotPayload(item.test) &&
            !isValidPlotPayload(item.resample)
        ) {
            return false;
        }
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
    var pendingBatches = [];

    function revokeUrlList(list) {
        if (!Array.isArray(list)) {
            return;
        }
        for (var i = 0; i < list.length; i++) {
            var u = list[i];
            if (!u) {
                continue;
            }
            delete _registeredBlobs[u];
            try {
                URL.revokeObjectURL(u);
            } catch (e) {
                // Ignore revoke errors
            }
        }
    }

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
        fromBlob: function (blob, mimeType, hash, meta) {
            if (!blob || typeof blob !== "object" || !(blob.size > 0)) {
                return "";
            }
            var resolvedMime = mimeType || blob.type || "image/png";
            try {
                var url = URL.createObjectURL(blob);
                urls.push(url);
                _registeredBlobs[url] = {
                    blob: blob,
                    mimeType: resolvedMime,
                    hash: hash ? String(hash) : "",
                    svgHash: meta && isValidAssetHash(meta.svgHash) ? normalizeAssetHash(meta.svgHash) : "",
                    pngHash: meta && isValidAssetHash(meta.pngHash) ? normalizeAssetHash(meta.pngHash) : "",
                };
                return url;
            } catch (e) {
                return "";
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
            for (var b = 0; b < pendingBatches.length; b++) {
                var pUrls = pendingBatches[b] && pendingBatches[b].urls;
                if (Array.isArray(pUrls)) {
                    var pIdx = pUrls.indexOf(url);
                    if (pIdx !== -1) {
                        pUrls.splice(pIdx, 1);
                    }
                }
            }
            try {
                URL.revokeObjectURL(url);
            } catch (e) {
                // Ignore revoke errors
            }
        },
        revokeAll: function (graceMs) {
            var delay = typeof graceMs === "number" && isFinite(graceMs) && graceMs > 0 ? graceMs : 0;
            var currentUrls = urls;
            urls = [];

            if (delay > 0) {
                if (currentUrls.length === 0) {
                    return;
                }
                var batch = { timerId: null, urls: currentUrls };
                batch.timerId = setTimeout(function () {
                    batch.timerId = null;
                    var bIdx = pendingBatches.indexOf(batch);
                    if (bIdx !== -1) {
                        pendingBatches.splice(bIdx, 1);
                    }
                    revokeUrlList(batch.urls);
                    batch.urls = [];
                }, delay);
                pendingBatches.push(batch);
                return;
            }

            // Immediate synchronous revoke: flush all pending deferred batches so unmount never leaks
            for (var p = 0; p < pendingBatches.length; p++) {
                var pending = pendingBatches[p];
                if (pending && pending.timerId !== null) {
                    clearTimeout(pending.timerId);
                    pending.timerId = null;
                }
                if (pending && pending.urls) {
                    revokeUrlList(pending.urls);
                    pending.urls = [];
                }
            }
            pendingBatches = [];
            revokeUrlList(currentUrls);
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

function registerBlobWithFallback(blobRegistry, blob, mimeType, hash, meta) {
    if (!blob || typeof blob !== "object" || !(blob.size > 0)) {
        return "";
    }
    if (blobRegistry && typeof blobRegistry.fromBlob === "function") {
        return blobRegistry.fromBlob(blob, mimeType, hash, meta);
    }
    try {
        var resolvedMime = mimeType || blob.type || "image/png";
        var url = URL.createObjectURL(blob);
        _registeredBlobs[url] = {
            blob: blob,
            mimeType: resolvedMime,
            hash: hash ? String(hash) : "",
            svgHash: meta && isValidAssetHash(meta.svgHash) ? normalizeAssetHash(meta.svgHash) : "",
            pngHash: meta && isValidAssetHash(meta.pngHash) ? normalizeAssetHash(meta.pngHash) : "",
        };
        return url;
    } catch (e) {
        return "";
    }
}

export function fetchPlotAssetBlobUrl(hash, ext, blobRegistry, opts) {
    var cleanHash = normalizeAssetHash(hash);
    var cleanExt = String(ext || "png").trim().toLowerCase();
    if (!cleanHash || (cleanExt !== "png" && cleanExt !== "svg")) {
        return Promise.resolve("");
    }
    var options = opts && typeof opts === "object" ? opts : {};
    var cancelToken = options.cancelToken || undefined;
    if (cancelToken && cancelToken.reason) {
        return Promise.resolve("");
    }

    var expectedMime = cleanExt === "svg" ? "image/svg+xml" : "image/png";
    var cacheKey = cleanHash + "." + cleanExt;
    var meta = {
        svgHash: options.meta && isValidAssetHash(options.meta.svgHash)
            ? normalizeAssetHash(options.meta.svgHash)
            : cleanExt === "svg"
            ? cleanHash
            : "",
        pngHash: options.meta && isValidAssetHash(options.meta.pngHash)
            ? normalizeAssetHash(options.meta.pngHash)
            : cleanExt === "png"
            ? cleanHash
            : "",
    };

    var cached = _blobAssetCache[cacheKey];
    if (cached && cached.blob && cached.blob.size > 0) {
        cached.lastAccessed = Date.now();
        return Promise.resolve(registerBlobWithFallback(blobRegistry, cached.blob, cached.mimeType || expectedMime, cleanHash, meta));
    }

    var runNetworkFetch = function () {
        var reqPromise = request({
            url: "/backend/system/plots/asset/" + cleanHash + "." + cleanExt,
            method: "get",
            responseType: "blob",
            skipQueue: true,
            silentError: true,
            suppressErrorToast: true,
            cancelToken: cancelToken,
        })
            .then(function (resp) {
                var blob = resp && resp.data ? resp.data : null;
                var blobType = blob && typeof blob.type === "string" ? blob.type.toLowerCase() : "";
                if (!blob || !(blob.size > 0) || blobType.indexOf("json") !== -1) {
                    return { blob: null, mimeType: expectedMime, stale404: false, cancelled: false };
                }
                var resolvedMime = blobType || expectedMime;
                _blobAssetCache[cacheKey] = {
                    blob: blob,
                    mimeType: resolvedMime,
                    lastAccessed: Date.now(),
                };
                evictLruMap(_blobAssetCache, MAX_BLOB_ASSET_CACHE_ENTRIES);
                return { blob: blob, mimeType: resolvedMime, stale404: false, cancelled: false };
            })
            .catch(function (err) {
                if (axios.isCancel(err)) {
                    return { blob: null, mimeType: expectedMime, stale404: false, cancelled: true };
                }
                var stale404 = isStale404Error(err);
                return { blob: null, mimeType: expectedMime, stale404: stale404, cancelled: false };
            });

        var tracked = reqPromise.then(function (result) {
            if (_blobInFlight[cacheKey] === tracked) {
                delete _blobInFlight[cacheKey];
            }
            return result;
        });
        _blobInFlight[cacheKey] = tracked;
        return tracked;
    };

    var activePromise = _blobInFlight[cacheKey] || runNetworkFetch();

    return activePromise
        .then(function (res) {
            if (res && res.cancelled && !(cancelToken && cancelToken.reason)) {
                return runNetworkFetch();
            }
            return res;
        })
        .then(function (res) {
            if (cancelToken && cancelToken.reason) {
                return "";
            }
            if (res && res.stale404) {
                if (typeof options.onStale404 === "function") {
                    try {
                        options.onStale404(cleanHash);
                    } catch (e) {
                        // Ignore callback errors
                    }
                }
                return "";
            }
            if (!res || !res.blob) {
                return "";
            }
            return registerBlobWithFallback(blobRegistry, res.blob, res.mimeType || expectedMime, cleanHash, meta);
        });
}

export function fetchPlotAssetSvgText(svgHash, opts) {
    var cleanHash = normalizeAssetHash(svgHash);
    if (!cleanHash) {
        return Promise.resolve("");
    }
    var options = opts && typeof opts === "object" ? opts : {};
    var cancelToken = options.cancelToken || undefined;
    if (cancelToken && cancelToken.reason) {
        return Promise.resolve("");
    }

    var cached = _svgTextCache[cleanHash];
    if (cached && typeof cached.text === "string" && cached.text.length > 0) {
        cached.lastAccessed = Date.now();
        return Promise.resolve(cached.text);
    }

    var runNetworkFetch = function () {
        var reqPromise = request({
            url: "/backend/system/plots/asset/" + cleanHash + ".svg",
            method: "get",
            responseType: "text",
            skipQueue: true,
            silentError: true,
            suppressErrorToast: true,
            cancelToken: cancelToken,
        })
            .then(function (resp) {
                var raw = resp && typeof resp.data === "string" ? resp.data : "";
                var trimmed = raw.trim();
                if (!trimmed || (trimmed.toLowerCase().indexOf("<svg") === -1 && trimmed.toLowerCase().indexOf("<?xml") !== 0)) {
                    return { text: "", stale404: false, cancelled: false };
                }
                _svgTextCache[cleanHash] = {
                    text: raw,
                    lastAccessed: Date.now(),
                };
                evictLruMap(_svgTextCache, MAX_SVG_TEXT_CACHE_ENTRIES);
                return { text: raw, stale404: false, cancelled: false };
            })
            .catch(function (err) {
                if (axios.isCancel(err)) {
                    return { text: "", stale404: false, cancelled: true };
                }
                return { text: "", stale404: isStale404Error(err), cancelled: false };
            });

        var tracked = reqPromise.then(function (result) {
            if (_svgTextInFlight[cleanHash] === tracked) {
                delete _svgTextInFlight[cleanHash];
            }
            return result;
        });
        _svgTextInFlight[cleanHash] = tracked;
        return tracked;
    };

    var activePromise = _svgTextInFlight[cleanHash] || runNetworkFetch();

    return activePromise
        .then(function (res) {
            if (res && res.cancelled && !(cancelToken && cancelToken.reason)) {
                return runNetworkFetch();
            }
            return res;
        })
        .then(function (res) {
            if (cancelToken && cancelToken.reason) {
                return "";
            }
            if (res && res.stale404) {
                if (typeof options.onStale404 === "function") {
                    try {
                        options.onStale404(cleanHash);
                    } catch (e) {
                        // Ignore callback errors
                    }
                }
                return "";
            }
            return res && typeof res.text === "string" ? res.text : "";
        });
}

export function downloadPlotSvgAsset(rawOrHash, filename, opts) {
    if (!rawOrHash) {
        return Promise.resolve(false);
    }
    var ref = extractPlotAssetRef(rawOrHash);
    var assetHash = ref && ref.svgHash ? ref.svgHash : isValidAssetHash(rawOrHash) ? normalizeAssetHash(rawOrHash) : "";
    if (assetHash) {
        return fetchPlotAssetSvgText(assetHash, opts).then(function (svgText) {
            if (!svgText) {
                return false;
            }
            return downloadBase64Svg(svgText, filename);
        });
    }
    if (typeof rawOrHash === "string" && rawOrHash.trim()) {
        return Promise.resolve(downloadBase64Svg(rawOrHash, filename));
    }
    return Promise.resolve(false);
}

export function makePlotSvgResolver(rawOrHash, opts) {
    return function () {
        if (!rawOrHash) {
            return Promise.resolve("");
        }
        var ref = extractPlotAssetRef(rawOrHash);
        var assetHash = ref && ref.svgHash ? ref.svgHash : isValidAssetHash(rawOrHash) ? normalizeAssetHash(rawOrHash) : "";
        if (assetHash) {
            return fetchPlotAssetSvgText(assetHash, opts);
        }
        if (typeof rawOrHash === "string" && rawOrHash.trim()) {
            return Promise.resolve(rawOrHash);
        }
        return Promise.resolve("");
    };
}

function legacyPayloadToBlobUrl(raw, defaultMime, blobRegistry) {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return "";
    }
    var trimmed = raw.trim();
    if (isRawSvgMarkup(trimmed)) {
        try {
            var svgBlob = new Blob([raw], { type: "image/svg+xml;charset=utf-8" });
            return registerBlobWithFallback(blobRegistry, svgBlob, "image/svg+xml", computeFastBase64Hash(trimmed), null);
        } catch (e) {
            return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(raw);
        }
    }
    var mime = defaultMime || (isLikelySvgString(trimmed) ? "image/svg+xml" : "image/png");
    if (blobRegistry && typeof blobRegistry.fromBase64 === "function") {
        return blobRegistry.fromBase64(trimmed, mime);
    }
    var clean = stripBase64Prefix(trimmed);
    return clean ? "data:" + mime + ";base64," + clean : "";
}

export function resolvePlotMediaSlot(rawPng, rawSvg, blobRegistry, opts) {
    var options = opts && typeof opts === "object" ? opts : {};
    var ref = extractPlotAssetRef(rawPng, rawSvg);
    if (ref) {
        var didStale404 = false;
        var handleStale404 = function (missingHash) {
            didStale404 = true;
            if (typeof options.onStale404 === "function") {
                options.onStale404(missingHash);
            }
        };
        var fetchOpts = {
            cancelToken: options.cancelToken,
            onStale404: handleStale404,
            meta: {
                pngHash: ref.pngHash,
                svgHash: ref.svgHash,
            },
        };
        var targetHash = ref.pngHash || ref.svgHash;
        var targetExt = ref.pngHash ? "png" : "svg";
        return fetchPlotAssetBlobUrl(targetHash, targetExt, blobRegistry, fetchOpts).then(function (url) {
            return {
                url: url || "",
                hasSvg: Boolean(ref.svgHash),
                svgHash: ref.svgHash || "",
                pngHash: ref.pngHash || "",
                isRef: true,
                stale404: didStale404,
            };
        });
    }

    var url = "";
    var hasValidPng = typeof rawPng === "string" && isValidPlotPayload(rawPng);
    var hasValidSvg = typeof rawSvg === "string" && isValidPlotPayload(rawSvg);
    if (hasValidPng) {
        var pngMime = isLikelySvgString(rawPng) ? "image/svg+xml" : "image/png";
        url = legacyPayloadToBlobUrl(rawPng, pngMime, blobRegistry);
        if (!hasValidSvg && pngMime === "image/svg+xml") {
            hasValidSvg = true;
        }
    } else if (hasValidSvg) {
        url = legacyPayloadToBlobUrl(rawSvg, "image/svg+xml", blobRegistry);
    }

    return Promise.resolve({
        url: url || "",
        hasSvg: Boolean(hasValidSvg),
        svgHash: "",
        pngHash: "",
        isRef: false,
        stale404: false,
    });
}
