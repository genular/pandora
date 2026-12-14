/**
 * IndexedDB-backed LRU plot response cache with graceful in-memory fallback.
 * Strictly Babel-6 / ES5-compatible (no optional chaining, nullish coalescing, or object spread).
 */

import { recordAnalyticsResponse } from "@/utils/assistantBus";
import { clearPlotAssetMemoryCache } from "@/utils/plotMedia";

var DB_NAME = "pandora_plot_cache_v1";
var DB_VERSION = 1;
var STORE_NAME = "responses";

export var MAX_ENTRIES = 35;
export var MAX_BYTES = 45 * 1024 * 1024;
export var DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

var MAX_SINGLE_ENTRY_BYTES = 18 * 1024 * 1024;

var _dbPromise = null;
var _idbUnavailable = false;
var _memoryStore = Object.create(null);
var inFlightMap = Object.create(null);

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

function openCacheDB() {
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
                        var store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
                        store.createIndex("lastAccessed", "lastAccessed", { unique: false });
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

function canonicalSerialize(value, seen) {
    if (value === null || typeof value === "undefined") {
        return "null";
    }
    var t = typeof value;
    if (t === "boolean") {
        return value ? "true" : "false";
    }
    if (t === "number") {
        return isFinite(value) ? String(value) : "null";
    }
    if (t === "string") {
        return JSON.stringify(value);
    }
    if (value instanceof Date) {
        return isFinite(value.getTime()) ? JSON.stringify(value.toISOString()) : "null";
    }
    if (t !== "object") {
        return "null";
    }
    if (seen.indexOf(value) !== -1) {
        return '"[Circular]"';
    }
    seen.push(value);
    var result;
    if (Array.isArray(value)) {
        var arrParts = [];
        for (var i = 0; i < value.length; i++) {
            arrParts.push(canonicalSerialize(value[i], seen));
        }
        result = "[" + arrParts.join(",") + "]";
    } else {
        var keys = Object.keys(value).sort();
        var objParts = [];
        for (var k = 0; k < keys.length; k++) {
            var key = keys[k];
            if (key === "forceRefresh") {
                continue;
            }
            var propVal = value[key];
            if (typeof propVal === "undefined" || typeof propVal === "function" || typeof propVal === "symbol") {
                continue;
            }
            objParts.push(JSON.stringify(key) + ":" + canonicalSerialize(propVal, seen));
        }
        result = "{" + objParts.join(",") + "}";
    }
    seen.pop();
    return result;
}

/**
 * Recursively serialize a value with sorted object keys while stripping `forceRefresh`.
 * @param {*} value
 * @returns {string}
 */
export function canonicalStringify(value) {
    return canonicalSerialize(value, []);
}

function fnv1aMul32(hash) {
    return (hash + (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0;
}

function toHex8(num) {
    var hex = (num >>> 0).toString(16);
    while (hex.length < 8) {
        hex = "0" + hex;
    }
    return hex;
}

/**
 * 64-bit dual FNV-1a hex digest (16 lowercase hex chars).
 * @param {string} input
 * @returns {string}
 */
export function fnv1aHex(input) {
    var str = typeof input === "string" ? input : String(input || "");
    var h1 = 0x811c9dc5;
    var h2 = 0x050c5d1f;
    for (var i = 0; i < str.length; i++) {
        var code = str.charCodeAt(i);
        h1 ^= code & 0xff;
        h1 = fnv1aMul32(h1);
        if (code > 0xff) {
            h1 ^= (code >>> 8) & 0xff;
            h1 = fnv1aMul32(h1);
        }

        h2 ^= (code + i) & 0xff;
        h2 = fnv1aMul32(h2);
        if (code > 0xff) {
            h2 ^= ((code >>> 8) ^ i) & 0xff;
            h2 = fnv1aMul32(h2);
        }
    }
    return toHex8(h1) + toHex8(h2);
}

/**
 * Build a stable, user-scoped cache key for a plot request.
 * @param {string|number} userId
 * @param {string} endpoint
 * @param {*} params
 * @returns {string}
 */
export function buildPlotCacheKey(userId, endpoint, params) {
    var uid =
        userId !== null && typeof userId !== "undefined" && String(userId).trim() !== ""
            ? String(userId).trim()
            : "anon";
    var ep = typeof endpoint === "string" ? endpoint.trim() : String(endpoint || "");
    var canonical = canonicalStringify(typeof params === "undefined" ? null : params);
    return "v1:" + uid + ":" + ep + ":" + fnv1aHex(canonical);
}

function estimateByteSize(data) {
    try {
        var serialized = JSON.stringify(data);
        if (typeof serialized !== "string") {
            return 0;
        }
        return serialized.length * 2;
    } catch (e) {
        return Infinity;
    }
}

function evictMemoryStore(protectedKey) {
    var keys = Object.keys(_memoryStore);
    var totalBytes = 0;
    var records = [];
    for (var i = 0; i < keys.length; i++) {
        var rec = _memoryStore[keys[i]];
        if (!rec) {
            continue;
        }
        var sz = typeof rec.size === "number" && isFinite(rec.size) ? rec.size : 0;
        totalBytes += sz;
        records.push({
            key: keys[i],
            size: sz,
            lastAccessed: rec.lastAccessed || 0,
        });
    }
    if (records.length <= MAX_ENTRIES && totalBytes <= MAX_BYTES) {
        return;
    }
    records.sort(function (a, b) {
        return a.lastAccessed - b.lastAccessed;
    });
    var count = records.length;
    for (var j = 0; j < records.length && (count > MAX_ENTRIES || totalBytes > MAX_BYTES); j++) {
        if (records[j].key === protectedKey && count > 1) {
            continue;
        }
        delete _memoryStore[records[j].key];
        count -= 1;
        totalBytes -= records[j].size;
    }
}

function touchIndexedDBEntry(db, entry, now) {
    try {
        var tx = db.transaction(STORE_NAME, "readwrite");
        var store = tx.objectStore(STORE_NAME);
        store.put({
            key: entry.key,
            data: entry.data,
            size: entry.size,
            cachedAt: entry.cachedAt,
            lastAccessed: now,
        });
    } catch (e) {
        // Ignore background touch failures
    }
}

function deleteFromIndexedDB(db, key) {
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
            tx.objectStore(STORE_NAME).delete(key);
        } catch (e) {
            resolve();
        }
    });
}

function evictIndexedDB(db, protectedKey) {
    return new Promise(function (resolve) {
        try {
            var tx = db.transaction(STORE_NAME, "readwrite");
            var store = tx.objectStore(STORE_NAME);
            var metas = [];
            var totalBytes = 0;

            tx.oncomplete = function () {
                resolve();
            };
            tx.onerror = function () {
                resolve();
            };
            tx.onabort = function () {
                resolve();
            };

            var cursorReq = store.openCursor();
            cursorReq.onsuccess = function (event) {
                var cursor = event && event.target ? event.target.result : cursorReq.result;
                if (cursor) {
                    var val = cursor.value;
                    var sz = val && typeof val.size === "number" && isFinite(val.size) ? val.size : 0;
                    totalBytes += sz;
                    metas.push({
                        key: cursor.key,
                        size: sz,
                        lastAccessed: val && typeof val.lastAccessed === "number" ? val.lastAccessed : 0,
                    });
                    cursor.continue();
                    return;
                }
                if (metas.length <= MAX_ENTRIES && totalBytes <= MAX_BYTES) {
                    return;
                }
                metas.sort(function (a, b) {
                    return a.lastAccessed - b.lastAccessed;
                });
                var count = metas.length;
                for (var i = 0; i < metas.length && (count > MAX_ENTRIES || totalBytes > MAX_BYTES); i++) {
                    if (metas[i].key === protectedKey && count > 1) {
                        continue;
                    }
                    store.delete(metas[i].key);
                    count -= 1;
                    totalBytes -= metas[i].size;
                }
            };
            cursorReq.onerror = function () {
                resolve();
            };
        } catch (e) {
            resolve();
        }
    });
}

function extractEndpointFromCacheKey(key) {
    if (typeof key !== "string" || key === "") {
        return "";
    }
    var first = key.indexOf(":");
    if (first === -1) {
        return "";
    }
    var second = key.indexOf(":", first + 1);
    var last = key.lastIndexOf(":");
    if (second === -1 || last <= second) {
        return "";
    }
    return key.slice(second + 1, last);
}

function tapCachedPlotResponse(endpointHint, paramsHint, payload) {
    try {
        if (endpointHint && payload && typeof payload === "object") {
            recordAnalyticsResponse(endpointHint, paramsHint || null, payload);
        }
    } catch (e) {
        // Passive analytics capture must never interfere with plot cache reads
    }
}

function readCachedPlotResponse(key, ttlMs) {
    if (!key || typeof key !== "string") {
        return Promise.resolve(null);
    }
    var ttl = typeof ttlMs === "number" && isFinite(ttlMs) && ttlMs > 0 ? ttlMs : DEFAULT_TTL_MS;
    var now = Date.now();

    return openCacheDB().then(function (db) {
        if (!db) {
            var mem = _memoryStore[key];
            if (!mem) {
                return null;
            }
            if (now - mem.cachedAt > ttl) {
                delete _memoryStore[key];
                return null;
            }
            mem.lastAccessed = now;
            return { data: mem.data, cachedAt: mem.cachedAt };
        }

        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readonly");
                var req = tx.objectStore(STORE_NAME).get(key);
                req.onsuccess = function () {
                    var entry = req.result;
                    if (!entry || typeof entry.cachedAt !== "number") {
                        resolve(null);
                        return;
                    }
                    if (now - entry.cachedAt > ttl) {
                        deleteFromIndexedDB(db, key);
                        resolve(null);
                        return;
                    }
                    touchIndexedDBEntry(db, entry, now);
                    resolve({ data: entry.data, cachedAt: entry.cachedAt });
                };
                req.onerror = function () {
                    resolve(null);
                };
            } catch (e) {
                resolve(null);
            }
        });
    });
}

/**
 * Retrieve a cached plot response by key, deleting expired records automatically.
 * @param {string} key
 * @param {number} [ttlMs]
 * @returns {Promise<{ data: *, cachedAt: number } | null>}
 */
export function getCachedPlotResponse(key, ttlMs) {
    return readCachedPlotResponse(key, ttlMs).then(function (entry) {
        if (entry && entry.data) {
            tapCachedPlotResponse(extractEndpointFromCacheKey(key), null, entry.data);
        }
        return entry;
    });
}

/**
 * Store a plot response payload with 18 MB single-entry guard and LRU eviction.
 * @param {string} key
 * @param {*} data
 * @returns {Promise<void>}
 */
export function setCachedPlotResponse(key, data) {
    if (!key || typeof key !== "string" || typeof data === "undefined" || data === null) {
        return Promise.resolve();
    }
    var size = estimateByteSize(data);
    if (!isFinite(size) || size <= 0 || size > MAX_SINGLE_ENTRY_BYTES) {
        return Promise.resolve();
    }
    var now = Date.now();
    var record = {
        key: key,
        data: data,
        size: size,
        cachedAt: now,
        lastAccessed: now,
    };

    return openCacheDB().then(function (db) {
        if (!db) {
            _memoryStore[key] = record;
            evictMemoryStore(key);
            return undefined;
        }

        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, "readwrite");
                var didFail = false;
                tx.oncomplete = function () {
                    if (didFail) {
                        resolve();
                        return;
                    }
                    evictIndexedDB(db, key).then(resolve, resolve);
                };
                tx.onerror = function () {
                    didFail = true;
                    resolve();
                };
                tx.onabort = function () {
                    didFail = true;
                    resolve();
                };
                tx.objectStore(STORE_NAME).put(record);
            } catch (e) {
                resolve();
            }
        });
    });
}

/**
 * Delete a single cached plot response by key.
 * @param {string} key
 * @returns {Promise<void>}
 */
export function deleteCachedPlotResponse(key) {
    if (!key || typeof key !== "string") {
        return Promise.resolve();
    }
    if (Object.prototype.hasOwnProperty.call(_memoryStore, key)) {
        delete _memoryStore[key];
    }
    return openCacheDB().then(function (db) {
        if (!db) {
            return undefined;
        }
        return deleteFromIndexedDB(db, key);
    });
}

/**
 * Remove all cached plot responses (called on logout or manual cache clear).
 * @returns {Promise<void>}
 */
export function clearAllCachedPlots() {
    _memoryStore = Object.create(null);
    inFlightMap = Object.create(null);
    clearPlotAssetMemoryCache();
    return openCacheDB().then(function (db) {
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

/**
 * Cache-aside wrapper around a plot API fetcher with in-flight Promise coalescing.
 * Never swallows errors or axios cancellations thrown/rejected by `fetcher`.
 * @param {string} endpoint
 * @param {*} params
 * @param {Function} fetcher
 * @param {object} [options] { forceRefresh, userId, ttlMs, coalesce, disableCoalesce }
 * @returns {Promise<{ response: object, cached: boolean, cachedAt: number }>}
 */
export function withPlotCache(endpoint, params, fetcher, options) {
    var opts = options && typeof options === "object" ? options : {};
    var forceRefresh = Boolean(opts.forceRefresh);
    var shouldCoalesce = !forceRefresh && opts.coalesce !== false && opts.disableCoalesce !== true;
    var userId = opts.userId;
    var ttlMs = opts.ttlMs;
    var key = buildPlotCacheKey(userId, endpoint, params);

    if (shouldCoalesce && Object.prototype.hasOwnProperty.call(inFlightMap, key)) {
        return inFlightMap[key];
    }

    var runFetch = function () {
        return Promise.resolve()
            .then(function () {
                return fetcher();
            })
            .then(function (response) {
                var now = Date.now();
                if (
                    response &&
                    response.data &&
                    (response.data.success === true || response.data.status === true || response.data.status === "success")
                ) {
                    setCachedPlotResponse(key, response.data).catch(function () {});
                }
                return {
                    response: response,
                    cached: false,
                    cachedAt: now,
                };
            });
    };

    if (forceRefresh) {
        return runFetch();
    }

    var lookupAndFetch = readCachedPlotResponse(key, ttlMs).then(function (entry) {
        if (entry && entry.data) {
            tapCachedPlotResponse(endpoint || extractEndpointFromCacheKey(key), params, entry.data);
            return {
                response: { data: entry.data },
                cached: true,
                cachedAt: entry.cachedAt,
            };
        }
        return runFetch();
    });

    if (shouldCoalesce) {
        var tracked = lookupAndFetch.then(
            function (result) {
                if (inFlightMap[key] === tracked) {
                    delete inFlightMap[key];
                }
                return result;
            },
            function (err) {
                if (inFlightMap[key] === tracked) {
                    delete inFlightMap[key];
                }
                return Promise.reject(err);
            }
        );
        inFlightMap[key] = tracked;
        return tracked;
    }

    return lookupAndFetch;
}
