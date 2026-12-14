/**
 * IndexedDB-backed Session Publication Figure Pack store with graceful in-memory fallback.
 * Stores pinned vector SVGs & companion PNGs (up to 30 figures / 40 MB budget), auxiliary CSV
 * data artifacts, offscreen ECharts SVG rendering (caller supplies `echartsLib`), and pure-JS
 * PKZIP bundle export via `zipBuilder` + `file-saver`.
 *
 * Strictly Babel-6 / ES5-compatible. NEVER imports `echarts`, `xlsx`, `zipBuilder`, or `file-saver` eagerly!
 */
import { loadAsyncChunk } from "@/utils/chunkRecovery";
import {
    getSessionState,
    generateMethodsMarkdown,
    generateReproducibilityReceipt,
} from "@/utils/closedLoopSession";
import { decodeBase64Utf8, stripBase64Prefix, triggerBlobDownload } from "@/utils/plotMedia";

var DB_NAME = "pandora_figure_pack_v1";
var DB_VERSION = 1;
var STORE_NAME = "figures";

export var MAX_FIGURES = 30;
export var MAX_TOTAL_BYTES = 40 * 1024 * 1024;
var PANDORA_SVG_COMMENT = "<!-- created by PANDORA: https://atomic-lab.org -->";

var _dbPromise = null;
var _idbUnavailable = false;
var _initPromise = null;
var _initialized = false;
var _figures = [];
var _artifacts = Object.create(null);
var _listeners = [];
var _seqCounter = 0;
var _clearEpoch = 0;

function hasIndexedDB() {
    if (_idbUnavailable) {
        return false;
    }
    try {
        return typeof window !== "undefined" && Boolean(window.indexedDB);
    } catch (e) {
        _idbUnavailable = true;
        return false;
    }
}

function openPackDB() {
    if (!hasIndexedDB()) {
        return Promise.resolve(null);
    }
    if (_dbPromise) {
        return _dbPromise;
    }
    _dbPromise = new Promise(function (resolve) {
        try {
            var req = window.indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = function (event) {
                try {
                    var db = event && event.target ? event.target.result : req.result;
                    if (db && !db.objectStoreNames.contains(STORE_NAME)) {
                        db.createObjectStore(STORE_NAME, { keyPath: "id" });
                    }
                } catch (err) {
                    // Handled via onerror/fallback
                }
            };
            req.onsuccess = function () {
                var db = req.result;
                if (db) {
                    db.onversionchange = function () {
                        try {
                            db.close();
                        } catch (e) {
                            // Ignore close errors
                        }
                        _dbPromise = null;
                    };
                }
                resolve(db || null);
            };
            req.onerror = function () {
                _idbUnavailable = true;
                _dbPromise = null;
                resolve(null);
            };
            req.onblocked = function () {
                _dbPromise = null;
                resolve(null);
            };
        } catch (e) {
            _idbUnavailable = true;
            _dbPromise = null;
            resolve(null);
        }
    });
    return _dbPromise;
}

function formatAutoPanelLabel(index) {
    var safeIdx = Math.max(0, Math.floor(index));
    var figNum = Math.floor(safeIdx / 26) + 1;
    var letter = String.fromCharCode(65 + (safeIdx % 26));
    return "Fig" + figNum + letter;
}

function sanitizeSlug(raw, fallback) {
    var base = typeof raw === "string" && raw.trim() ? raw.trim() : fallback || "figure";
    base = base.replace(/\.(svg|png|pdf|jpg|jpeg)$/i, "");
    var clean = base
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    if (!clean) {
        clean = "figure";
    }
    if (clean.length > 60) {
        clean = clean.substring(0, 60).replace(/_+$/, "") || "figure";
    }
    return clean;
}

function sanitizeFileToken(raw, fallback) {
    var s = typeof raw === "string" && raw.trim() ? raw.trim() : fallback || "Fig1A";
    var clean = s.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
    return clean || fallback || "Fig1A";
}

function cloneShallowFigure(rec) {
    if (!rec || typeof rec !== "object") {
        return null;
    }
    var metaCopy = {};
    if (rec.meta && typeof rec.meta === "object") {
        var mKeys = Object.keys(rec.meta);
        for (var i = 0; i < mKeys.length; i++) {
            metaCopy[mKeys[i]] = rec.meta[mKeys[i]];
        }
    }
    return {
        id: rec.id,
        signature: rec.signature,
        order: rec.order,
        panelLabel: rec.panelLabel,
        customLabel: Boolean(rec.customLabel),
        stage: rec.stage || "general",
        title: rec.title || "",
        subtitle: rec.subtitle || "",
        slug: rec.slug || "figure",
        svgText: rec.svgText || "",
        svgBase64: rec.svgBase64 || "",
        pngBase64: rec.pngBase64 || "",
        caption: rec.caption || "",
        meta: metaCopy,
        byteSize: rec.byteSize || 0,
        pinnedAt: rec.pinnedAt || 0,
        updatedAt: rec.updatedAt || 0,
    };
}

function sortAndAssignLabels(list) {
    list.sort(function (a, b) {
        var oa = typeof a.order === "number" && isFinite(a.order) ? a.order : 0;
        var ob = typeof b.order === "number" && isFinite(b.order) ? b.order : 0;
        if (oa !== ob) {
            return oa - ob;
        }
        return (a.pinnedAt || 0) - (b.pinnedAt || 0);
    });
    for (var i = 0; i < list.length; i++) {
        list[i].order = i;
        if (!list[i].customLabel || !list[i].panelLabel || !String(list[i].panelLabel).trim()) {
            list[i].panelLabel = formatAutoPanelLabel(i);
            list[i].customLabel = false;
        }
    }
}

function estimateFigureBytes(rec) {
    var total = 512;
    if (rec.svgText) {
        total += rec.svgText.length * 2;
    } else if (rec.svgBase64) {
        total += rec.svgBase64.length;
    }
    if (rec.pngBase64) {
        total += rec.pngBase64.length;
    }
    return total;
}

function totalMemoryBytes(excludeId) {
    var sum = 0;
    for (var i = 0; i < _figures.length; i++) {
        if (excludeId && _figures[i].id === excludeId) {
            continue;
        }
        sum += _figures[i].byteSize || estimateFigureBytes(_figures[i]);
    }
    return sum;
}

function isRawSvgXml(str) {
    if (typeof str !== "string") {
        return false;
    }
    var lowerHead = str.trim().substring(0, 16).toLowerCase();
    return lowerHead.indexOf("<svg") === 0 || lowerHead.indexOf("<?xml") === 0;
}

function decodeSvgDataUri(raw) {
    if (typeof raw !== "string") {
        return "";
    }
    var trimmed = raw.trim();
    var lowerHead = trimmed.substring(0, 64).toLowerCase();
    if (lowerHead.indexOf("data:image/svg+xml") === 0 && lowerHead.indexOf(";base64,") === -1) {
        var commaIdx = trimmed.indexOf(",");
        if (commaIdx !== -1) {
            var body = trimmed.substring(commaIdx + 1);
            try {
                body = decodeURIComponent(body);
            } catch (e) {
                // Keep literal body if not URI-encoded
            }
            if (body.indexOf("<svg") !== -1) {
                return body.trim();
            }
        }
    }
    return "";
}

function resolveSvgXml(svgText, svgBase64) {
    if (typeof svgText === "string" && svgText.trim()) {
        var trimmedText = svgText.trim();
        if (isRawSvgXml(trimmedText)) {
            return { svgText: trimmedText, svgBase64: "" };
        }
        var decodedTextUri = decodeSvgDataUri(trimmedText);
        if (decodedTextUri) {
            return { svgText: decodedTextUri, svgBase64: "" };
        }
        return { svgText: trimmedText, svgBase64: "" };
    }
    if (typeof svgBase64 === "string" && svgBase64.trim()) {
        var raw = svgBase64.trim();
        if (isRawSvgXml(raw)) {
            return { svgText: raw, svgBase64: "" };
        }
        // Handle data:image/svg+xml,..., data:image/svg+xml;utf8,..., or data:image/svg+xml;charset=utf-8,...
        var decodedUri = decodeSvgDataUri(raw);
        if (decodedUri) {
            return { svgText: decodedUri, svgBase64: "" };
        }
        var decoded = decodeBase64Utf8(raw);
        if (decoded && decoded.indexOf("<svg") !== -1) {
            return { svgText: decoded.trim(), svgBase64: "" };
        }
        return { svgText: "", svgBase64: stripBase64Prefix(raw) };
    }
    return { svgText: "", svgBase64: "" };
}

function ensureStandaloneSvg(svgXml) {
    var text = String(svgXml || "").trim();
    if (!text) {
        return "";
    }
    // Ensure root <svg> carries the standard XML namespace
    text = text.replace(/<svg\b([^>]*)>/i, function (match, attrs) {
        if (/xmlns\s*=/.test(attrs)) {
            return match;
        }
        return '<svg xmlns="http://www.w3.org/2000/svg"' + attrs + ">";
    });
    if (text.indexOf("<?xml") !== 0) {
        text = '<?xml version="1.0" encoding="UTF-8"?>\n' + text;
    }
    if (text.indexOf(PANDORA_SVG_COMMENT) === -1) {
        text = text + "\n" + PANDORA_SVG_COMMENT + "\n";
    }
    return text;
}

function broadcast() {
    var snapshot = getFigures();
    var list = _listeners.slice();
    for (var i = 0; i < list.length; i++) {
        try {
            list[i](snapshot);
        } catch (e) {
            // Isolate subscriber failures
        }
    }
}

function putRecordsInIDB(records) {
    return openPackDB().then(function (db) {
        if (!db) {
            return undefined;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readwrite");
                var store = tx.objectStore(STORE_NAME);
                tx.oncomplete = function () {
                    resolve();
                };
                tx.onerror = function () {
                    resolve();
                };
                tx.onabort = function () {
                    resolve();
                };
                for (var i = 0; i < records.length; i++) {
                    store.put(records[i]);
                }
            } catch (e) {
                resolve();
            }
        });
    });
}

function deleteRecordInIDB(id) {
    return openPackDB().then(function (db) {
        if (!db) {
            return undefined;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readwrite");
                tx.oncomplete = function () {
                    resolve();
                };
                tx.onerror = function () {
                    resolve();
                };
                tx.onabort = function () {
                    resolve();
                };
                tx.objectStore(STORE_NAME).delete(id);
            } catch (e) {
                resolve();
            }
        });
    });
}

function clearStoreInIDB() {
    return openPackDB().then(function (db) {
        if (!db) {
            return undefined;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readwrite");
                tx.oncomplete = function () {
                    resolve();
                };
                tx.onerror = function () {
                    resolve();
                };
                tx.onabort = function () {
                    resolve();
                };
                tx.objectStore(STORE_NAME).clear();
            } catch (e) {
                resolve();
            }
        });
    });
}

function readAllFromIDB() {
    return openPackDB().then(function (db) {
        if (!db) {
            return [];
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readonly");
                var store = tx.objectStore(STORE_NAME);
                var items = [];
                if (typeof store.getAll === "function") {
                    var req = store.getAll();
                    req.onsuccess = function () {
                        resolve(Array.isArray(req.result) ? req.result : []);
                    };
                    req.onerror = function () {
                        resolve([]);
                    };
                    return;
                }
                var cursorReq = store.openCursor();
                cursorReq.onsuccess = function (event) {
                    var cursor = event && event.target ? event.target.result : cursorReq.result;
                    if (cursor) {
                        if (cursor.value) {
                            items.push(cursor.value);
                        }
                        cursor.continue();
                    } else {
                        resolve(items);
                    }
                };
                cursorReq.onerror = function () {
                    resolve([]);
                };
            } catch (e) {
                resolve([]);
            }
        });
    });
}

function generateId() {
    _seqCounter += 1;
    return "fig_" + Date.now() + "_" + _seqCounter + "_" + Math.floor(Math.random() * 10000);
}

/**
 * Idempotent initial load of pinned figures from IndexedDB; broadcasts to subscribers.
 * @returns {Promise<Array<object>>}
 */
export function initFigurePack() {
    if (_initialized) {
        return Promise.resolve(getFigures());
    }
    if (_initPromise) {
        return _initPromise;
    }
    var startEpoch = _clearEpoch;
    _initPromise = readAllFromIDB().then(function (loaded) {
        if (startEpoch !== _clearEpoch) {
            return getFigures();
        }
        if (Array.isArray(loaded) && loaded.length > 0) {
            var existingById = Object.create(null);
            for (var e = 0; e < _figures.length; e++) {
                existingById[_figures[e].id] = true;
            }
            for (var i = 0; i < loaded.length; i++) {
                var rec = loaded[i];
                if (rec && rec.id && !existingById[rec.id]) {
                    var normalized = cloneShallowFigure(rec);
                    normalized.byteSize = normalized.byteSize || estimateFigureBytes(normalized);
                    _figures.push(normalized);
                }
            }
            sortAndAssignLabels(_figures);
        }
        _initialized = true;
        _initPromise = null;
        broadcast();
        return getFigures();
    });
    return _initPromise;
}

/**
 * Return shallow-copied pinned figures sorted by `order` ascending with default panel labels.
 * @returns {Array<object>}
 */
export function getFigures() {
    sortAndAssignLabels(_figures);
    var out = [];
    for (var i = 0; i < _figures.length; i++) {
        out.push(cloneShallowFigure(_figures[i]));
    }
    return out;
}

/**
 * Return current number of pinned figures.
 * @returns {number}
 */
export function getFigureCount() {
    return _figures.length;
}

/**
 * Return true if a figure matching `signature` is currently pinned.
 * @param {string} signature
 * @returns {boolean}
 */
export function isFigurePinned(signature) {
    if (!signature || typeof signature !== "string") {
        return false;
    }
    for (var i = 0; i < _figures.length; i++) {
        if (_figures[i].signature === signature) {
            return true;
        }
    }
    return false;
}

/**
 * Subscribe to Figure Pack changes (pins, unpins, reorder, edits, artifacts, clear).
 * @param {Function} fn
 * @returns {Function} unsubscribe function
 */
export function subscribeFigurePack(fn) {
    if (typeof fn !== "function") {
        return function () {};
    }
    if (_listeners.indexOf(fn) === -1) {
        _listeners.push(fn);
    }
    return function unsubscribe() {
        var idx = _listeners.indexOf(fn);
        if (idx !== -1) {
            _listeners.splice(idx, 1);
        }
    };
}

/**
 * Pin a figure (or update an existing entry with the same `signature` in place).
 * Converts `svgBase64` -> `svgText` when valid UTF-8 `<svg>` XML.
 * @param {object} item
 * @returns {Promise<object>}
 */
export function pinFigure(item) {
    return initFigurePack().then(function () {
        if (!item || typeof item !== "object") {
            return Promise.reject(new Error("Invalid figure payload."));
        }
        var now = Date.now();
        var title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : "Untitled Figure";
        var slug = sanitizeSlug(item.slug || title, "figure");
        var sig =
            typeof item.signature === "string" && item.signature.trim()
                ? item.signature.trim()
                : slug + "|" + title + "|" + now;

        var resolvedSvg = resolveSvgXml(item.svgText, item.svgBase64);
        var cleanPng =
            typeof item.pngBase64 === "string" && item.pngBase64.trim()
                ? stripBase64Prefix(item.pngBase64)
                : "";

        if (!resolvedSvg.svgText && !resolvedSvg.svgBase64 && !cleanPng) {
            return Promise.reject(new Error("Figure has no SVG or PNG image payload to pin."));
        }

        var existingIdx = -1;
        for (var i = 0; i < _figures.length; i++) {
            if (_figures[i].signature === sig) {
                existingIdx = i;
                break;
            }
        }

        var existing = existingIdx !== -1 ? _figures[existingIdx] : null;
        if (!existing && _figures.length >= MAX_FIGURES) {
            return Promise.reject(
                new Error("Figure Pack limit reached (" + MAX_FIGURES + " figures max). Remove a figure first.")
            );
        }

        var nextRecord = {
            id: existing ? existing.id : item.id && typeof item.id === "string" ? item.id : generateId(),
            signature: sig,
            order: existing ? existing.order : _figures.length,
            panelLabel:
                typeof item.panelLabel === "string" && item.panelLabel.trim()
                    ? item.panelLabel.trim()
                    : existing
                    ? existing.panelLabel
                    : formatAutoPanelLabel(_figures.length),
            customLabel:
                typeof item.panelLabel === "string" && item.panelLabel.trim()
                    ? true
                    : existing
                    ? Boolean(existing.customLabel)
                    : false,
            stage: typeof item.stage === "string" && item.stage.trim() ? item.stage.trim() : "general",
            title: title,
            subtitle: typeof item.subtitle === "string" ? item.subtitle.trim() : "",
            slug: slug,
            svgText: resolvedSvg.svgText,
            svgBase64: resolvedSvg.svgBase64,
            pngBase64: cleanPng,
            caption: typeof item.caption === "string" ? item.caption.trim() : existing ? existing.caption : "",
            meta: item.meta && typeof item.meta === "object" ? cloneShallowFigure({ meta: item.meta }).meta : {},
            byteSize: 0,
            pinnedAt: existing ? existing.pinnedAt : now,
            updatedAt: now,
        };
        nextRecord.byteSize = estimateFigureBytes(nextRecord);

        var projectedBytes = totalMemoryBytes(existing ? existing.id : null) + nextRecord.byteSize;
        if (projectedBytes > MAX_TOTAL_BYTES) {
            return Promise.reject(
                new Error("Figure Pack 40 MB storage budget exceeded. Remove a pinned figure to make room.")
            );
        }

        if (existing) {
            _figures[existingIdx] = nextRecord;
        } else {
            _figures.push(nextRecord);
        }
        sortAndAssignLabels(_figures);

        return putRecordsInIDB([nextRecord]).then(function () {
            broadcast();
            return cloneShallowFigure(nextRecord);
        });
    });
}

/**
 * Unpin a figure by `id` or `signature`.
 * @param {string} idOrSignature
 * @returns {Promise<boolean>}
 */
export function unpinFigure(idOrSignature) {
    return initFigurePack().then(function () {
        if (!idOrSignature || typeof idOrSignature !== "string") {
            return false;
        }
        var idx = -1;
        for (var i = 0; i < _figures.length; i++) {
            if (_figures[i].id === idOrSignature || _figures[i].signature === idOrSignature) {
                idx = i;
                break;
            }
        }
        if (idx === -1) {
            return false;
        }
        var removed = _figures.splice(idx, 1)[0];
        sortAndAssignLabels(_figures);
        return deleteRecordInIDB(removed.id)
            .then(function () {
                return _figures.length > 0 ? putRecordsInIDB(_figures) : undefined;
            })
            .then(function () {
                broadcast();
                return true;
            });
    });
}

/**
 * Toggle pin state for a figure item based on its `signature`.
 * @param {object} item
 * @returns {Promise<{ pinned: boolean, item: object|null }>}
 */
export function togglePinFigure(item) {
    return initFigurePack().then(function () {
        var sig = item && typeof item.signature === "string" ? item.signature.trim() : "";
        if (sig && isFigurePinned(sig)) {
            return unpinFigure(sig).then(function () {
                return { pinned: false, item: null };
            });
        }
        return pinFigure(item).then(function (saved) {
            return { pinned: true, item: saved };
        });
    });
}

/**
 * Move a figure up (`delta = -1`) or down (`delta = +1`) and recompute untouched panel labels.
 * @param {string} id
 * @param {number} delta
 * @returns {Promise<Array<object>>}
 */
export function moveFigure(id, delta) {
    return initFigurePack().then(function () {
        var idx = -1;
        for (var i = 0; i < _figures.length; i++) {
            if (_figures[i].id === id) {
                idx = i;
                break;
            }
        }
        if (idx === -1) {
            return getFigures();
        }
        var step = Number(delta) || 0;
        var nextIdx = Math.max(0, Math.min(_figures.length - 1, idx + step));
        if (nextIdx === idx) {
            return getFigures();
        }
        var moved = _figures.splice(idx, 1)[0];
        _figures.splice(nextIdx, 0, moved);
        for (var j = 0; j < _figures.length; j++) {
            _figures[j].order = j;
        }
        sortAndAssignLabels(_figures);
        return putRecordsInIDB(_figures).then(function () {
            broadcast();
            return getFigures();
        });
    });
}

/**
 * Update editable metadata (`panelLabel`, `title`, `caption`) for a pinned figure.
 * @param {string} id
 * @param {object} patch
 * @returns {Promise<object|null>}
 */
export function updateFigureMeta(id, patch) {
    return initFigurePack().then(function () {
        var target = null;
        var idx = -1;
        for (var i = 0; i < _figures.length; i++) {
            if (_figures[i].id === id) {
                target = _figures[i];
                idx = i;
                break;
            }
        }
        if (!target || !patch || typeof patch !== "object") {
            return target ? cloneShallowFigure(target) : null;
        }
        if (Object.prototype.hasOwnProperty.call(patch, "panelLabel")) {
            var lbl = typeof patch.panelLabel === "string" ? patch.panelLabel.trim() : "";
            if (lbl) {
                target.panelLabel = lbl;
                target.customLabel = true;
            } else {
                target.customLabel = false;
                target.panelLabel = formatAutoPanelLabel(idx);
            }
        }
        if (Object.prototype.hasOwnProperty.call(patch, "title")) {
            var nextTitle = typeof patch.title === "string" ? patch.title.trim() : "";
            if (nextTitle) {
                target.title = nextTitle;
            }
        }
        if (Object.prototype.hasOwnProperty.call(patch, "caption")) {
            target.caption = typeof patch.caption === "string" ? patch.caption.trim() : "";
        }
        target.updatedAt = Date.now();
        return putRecordsInIDB([target]).then(function () {
            broadcast();
            return cloneShallowFigure(target);
        });
    });
}

/**
 * Clear all pinned figures (IndexedDB + memory) and auxiliary session artifacts.
 * @returns {Promise<void>}
 */
export function clearFigurePack() {
    _clearEpoch += 1;
    _figures = [];
    _artifacts = Object.create(null);
    _initialized = true;
    _initPromise = null;
    return clearStoreInIDB().then(function () {
        broadcast();
    });
}

/**
 * Register or update an auxiliary session data artifact (e.g. CSV metric summary).
 * Passing null/empty `artifact` removes the key.
 * @param {string} key
 * @param {{ filename: string, content: string, mimeType?: string }|null} artifact
 */
export function setSessionArtifact(key, artifact) {
    if (!key || typeof key !== "string") {
        return;
    }
    if (!artifact || typeof artifact !== "object" || typeof artifact.content !== "string") {
        delete _artifacts[key];
        broadcast();
        return;
    }
    var fname =
        typeof artifact.filename === "string" && artifact.filename.trim()
            ? artifact.filename.trim().replace(/[\\/:*?"<>|]+/g, "_")
            : sanitizeSlug(key, "artifact") + ".csv";
    _artifacts[key] = {
        key: key,
        filename: fname,
        content: artifact.content,
        mimeType: artifact.mimeType || "text/csv;charset=utf-8",
        updatedAt: Date.now(),
    };
    broadcast();
}

/**
 * Return all registered auxiliary session data artifacts.
 * @returns {Array<{ key: string, filename: string, content: string, mimeType: string }>}
 */
export function getSessionArtifacts() {
    var keys = Object.keys(_artifacts);
    var out = [];
    for (var i = 0; i < keys.length; i++) {
        var a = _artifacts[keys[i]];
        if (a) {
            out.push({
                key: a.key,
                filename: a.filename,
                content: a.content,
                mimeType: a.mimeType,
            });
        }
    }
    return out;
}

function formatBundleTimestamp(date) {
    var d = date || new Date();
    var pad = function (n) {
        return n < 10 ? "0" + n : String(n);
    };
    return (
        d.getFullYear() +
        pad(d.getMonth() + 1) +
        pad(d.getDate()) +
        "_" +
        pad(d.getHours()) +
        pad(d.getMinutes()) +
        pad(d.getSeconds())
    );
}

/**
 * Build and download the complete Publication Figure Pack `.zip` archive containing:
 *   1. `figures/<panelLabel>_<slug>.svg` (vector SVG for every pinned figure with SVG)
 *   2. `figures/<panelLabel>_<slug>.png` (companion PNG when `pngBase64` is present)
 *   3. `data/<artifact.filename>` (all registered session CSV artifacts)
 *   4. `METHODS_AND_REPRODUCIBILITY.md`
 *   5. `reproducibility_receipt.json`
 * @param {object} [options]
 * @returns {Promise<{ filename: string, fileCount: number, totalBytes: number }>}
 */
export function exportFigurePackZip(options) {
    var opts = options && typeof options === "object" ? options : {};
    return initFigurePack().then(function () {
        var now = new Date();
        var figs = getFigures();
        var artifacts = getSessionArtifacts();
        var sessionSnapshot = opts.sessionSnapshot || getSessionState();
        var entries = [];

        for (var i = 0; i < figs.length; i++) {
            var fig = figs[i];
            var token = sanitizeFileToken(fig.panelLabel, formatAutoPanelLabel(i));
            var slug = sanitizeSlug(fig.slug || fig.title, "figure_" + (i + 1));
            var basePath = "figures/" + token + "_" + slug;

            if (fig.svgText) {
                entries.push({
                    name: basePath + ".svg",
                    data: ensureStandaloneSvg(fig.svgText),
                    mtime: now,
                });
            } else if (fig.svgBase64) {
                entries.push({
                    name: basePath + ".svg",
                    base64: fig.svgBase64,
                    mtime: now,
                });
            }
            if (fig.pngBase64) {
                entries.push({
                    name: basePath + ".png",
                    base64: fig.pngBase64,
                    mtime: now,
                });
            }
        }

        for (var a = 0; a < artifacts.length; a++) {
            var art = artifacts[a];
            if (art && art.filename && typeof art.content === "string") {
                entries.push({
                    name: "data/" + art.filename,
                    data: art.content,
                    mtime: now,
                });
            }
        }

        var methodsMd = generateMethodsMarkdown(sessionSnapshot, figs);
        entries.push({
            name: "METHODS_AND_REPRODUCIBILITY.md",
            data: methodsMd,
            mtime: now,
        });

        var receiptObj = generateReproducibilityReceipt(sessionSnapshot, figs);
        entries.push({
            name: "reproducibility_receipt.json",
            data: JSON.stringify(receiptObj, null, 2) + "\n",
            mtime: now,
        });

        var blobPromise = Promise.all([
            loadAsyncChunk(function () {
                return import(/* webpackChunkName: "zip-builder" */ "@/utils/zipBuilder");
            }),
            opts.skipDownload
                ? Promise.resolve(null)
                : import(/* webpackChunkName: "file-saver" */ "file-saver").catch(function () {
                      return null;
                  }),
        ]);

        return blobPromise.then(function (mods) {
            var zipMod = mods[0];
            var buildZipBlobFn =
                zipMod && typeof zipMod.buildZipBlob === "function"
                    ? zipMod.buildZipBlob
                    : zipMod && zipMod.default && typeof zipMod.default.buildZipBlob === "function"
                    ? zipMod.default.buildZipBlob
                    : null;
            if (!buildZipBlobFn) {
                return Promise.reject(new Error("ZIP builder module unavailable."));
            }

            var saverMod = mods[1];
            var saveAsFn =
                saverMod && typeof saverMod.saveAs === "function"
                    ? saverMod.saveAs
                    : saverMod && typeof saverMod.default === "function"
                    ? saverMod.default
                    : saverMod && saverMod.default && typeof saverMod.default.saveAs === "function"
                    ? saverMod.default.saveAs
                    : null;

            var blob = buildZipBlobFn(entries);
            var defaultName = "pandora_publication_bundle_" + formatBundleTimestamp(now) + ".zip";
            var filename =
                typeof opts.filename === "string" && opts.filename.trim()
                    ? opts.filename.trim()
                    : defaultName;
            if (!/\.zip$/i.test(filename)) {
                filename += ".zip";
            }

            if (!opts.skipDownload) {
                if (typeof saveAsFn === "function") {
                    try {
                        saveAsFn(blob, filename);
                    } catch (e) {
                        triggerBlobDownload(blob, filename);
                    }
                } else {
                    triggerBlobDownload(blob, filename);
                }
            }

            var result = {
                filename: filename,
                fileCount: entries.length,
                totalBytes: blob.size,
            };
            if (opts.returnBlob) {
                result.blob = blob;
            }
            return result;
        });
    });
}

function cloneOptionSafe(val, seen) {
    if (val === null || typeof val !== "object") {
        return val;
    }
    if (val instanceof Date) {
        return new Date(val.getTime());
    }
    if (val instanceof RegExp) {
        return new RegExp(val.source, val.flags);
    }
    if (typeof Element !== "undefined" && val instanceof Element) {
        return undefined;
    }
    if (val instanceof Float32Array || val instanceof Float64Array || val instanceof Int32Array || val instanceof Uint8Array) {
        return val.slice();
    }
    if (seen.indexOf(val) !== -1) {
        return undefined;
    }
    seen.push(val);
    var res;
    if (Array.isArray(val)) {
        res = [];
        for (var i = 0; i < val.length; i++) {
            res.push(cloneOptionSafe(val[i], seen));
        }
    } else {
        res = {};
        var keys = Object.keys(val);
        for (var k = 0; k < keys.length; k++) {
            var key = keys[k];
            var cloned = cloneOptionSafe(val[key], seen);
            if (typeof cloned !== "undefined") {
                res[key] = cloned;
            }
        }
    }
    seen.pop();
    return res;
}

/**
 * Render an ECharts option object to a crisp standalone XML UTF-8 SVG string using a
 * detached temporary offscreen DOM container. Caller passes `echartsLib` so this module
 * never eagerly bundles `echarts`.
 * @param {object} echartsLib ECharts core module with SVGRenderer registered
 * @param {object} option ECharts option object
 * @param {number} [width=960]
 * @param {number} [height=600]
 * @returns {string} Standalone SVG XML string (or "" on failure)
 */
export function renderEchartsOptionToSvg(echartsLib, option, width, height) {
    if (!echartsLib || typeof echartsLib.init !== "function" || !option || typeof option !== "object") {
        return "";
    }
    if (typeof document === "undefined" || typeof document.createElement !== "function") {
        return "";
    }
    var w = typeof width === "number" && isFinite(width) && width > 0 ? Math.round(width) : 960;
    var h = typeof height === "number" && isFinite(height) && height > 0 ? Math.round(height) : 600;

    var container = document.createElement("div");
    container.style.width = w + "px";
    container.style.height = h + "px";

    var cleanOpt = cloneOptionSafe(option, []) || {};
    cleanOpt.animation = false;
    cleanOpt.animationDuration = 0;
    cleanOpt.animationDurationUpdate = 0;
    if (!cleanOpt.backgroundColor) {
        cleanOpt.backgroundColor = "#ffffff";
    }
    // Strip interactive toolbar / brush / hover overlay chrome from publication SVGs
    cleanOpt.toolbox = { show: false };
    delete cleanOpt.brush;
    cleanOpt.tooltip = { show: false };

    if (Array.isArray(cleanOpt.series)) {
        for (var i = 0; i < cleanOpt.series.length; i++) {
            if (cleanOpt.series[i] && typeof cleanOpt.series[i] === "object") {
                cleanOpt.series[i].animation = false;
                cleanOpt.series[i].animationDuration = 0;
                cleanOpt.series[i].animationDurationUpdate = 0;
                cleanOpt.series[i].progressive = 0;
            }
        }
    }

    var inst = null;
    try {
        inst = echartsLib.init(container, null, {
            renderer: "svg",
            width: w,
            height: h,
        });
        inst.setOption(cleanOpt, true);
        var rawSvg = "";
        if (typeof inst.renderToSVGString === "function") {
            rawSvg = inst.renderToSVGString() || "";
        }
        if (!rawSvg) {
            var svgNode = container.querySelector("svg");
            if (svgNode && svgNode.outerHTML) {
                rawSvg = svgNode.outerHTML;
            }
        }
        if (!rawSvg) {
            return "";
        }
        return ensureStandaloneSvg(rawSvg);
    } catch (e) {
        console.error("renderEchartsOptionToSvg failed:", e);
        return "";
    } finally {
        if (inst) {
            try {
                if (typeof inst.isDisposed !== "function" || !inst.isDisposed()) {
                    inst.dispose();
                }
            } catch (e2) {
                // Ignore dispose errors
            }
        }
    }
}

var figurePack = {
    MAX_FIGURES: MAX_FIGURES,
    MAX_TOTAL_BYTES: MAX_TOTAL_BYTES,
    initFigurePack: initFigurePack,
    getFigures: getFigures,
    getFigureCount: getFigureCount,
    isFigurePinned: isFigurePinned,
    subscribeFigurePack: subscribeFigurePack,
    pinFigure: pinFigure,
    unpinFigure: unpinFigure,
    togglePinFigure: togglePinFigure,
    moveFigure: moveFigure,
    updateFigureMeta: updateFigureMeta,
    clearFigurePack: clearFigurePack,
    setSessionArtifact: setSessionArtifact,
    getSessionArtifacts: getSessionArtifacts,
    exportFigurePackZip: exportFigurePackZip,
    renderEchartsOptionToSvg: renderEchartsOptionToSvg,
};

export default figurePack;
