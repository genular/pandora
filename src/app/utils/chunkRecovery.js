/**
 * Post-deploy ChunkLoadError recovery shared by Vue Router and lazy Vue async components.
 * Uses a one-shot sessionStorage cooldown so stale browser tabs auto-reload cleanly
 * without ever entering an infinite reload loop.
 */

var CHUNK_RELOAD_KEY = "pandora:chunk_reload_ts";
var CHUNK_RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(err) {
    if (!err) {
        return false;
    }
    var name = typeof err.name === "string" ? err.name : "";
    var msg = typeof err.message === "string" ? err.message : String(err.message || err || "");
    return (
        name === "ChunkLoadError" ||
        msg.indexOf("ChunkLoadError") !== -1 ||
        msg.indexOf("Loading chunk") !== -1 ||
        msg.indexOf("Loading CSS chunk") !== -1 ||
        msg.indexOf("Failed to fetch dynamically imported module") !== -1
    );
}

export function attemptChunkReload(err) {
    if (!isChunkLoadError(err) || typeof window === "undefined") {
        return false;
    }
    try {
        var now = Date.now();
        var rawLast = window.sessionStorage ? window.sessionStorage.getItem(CHUNK_RELOAD_KEY) : null;
        var lastTs = rawLast ? parseInt(rawLast, 10) : 0;
        if (!lastTs || !isFinite(lastTs) || now - lastTs >= CHUNK_RELOAD_COOLDOWN_MS) {
            if (window.sessionStorage) {
                window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
            }
            window.location.reload();
            return true;
        }
    } catch (storageErr) {
        // Ignore storage restrictions to avoid reload loops
    }
    return false;
}

export function loadAsyncChunk(loader) {
    return Promise.resolve()
        .then(function () {
            return loader();
        })
        .catch(function (err) {
            attemptChunkReload(err);
            return Promise.reject(err);
        });
}
