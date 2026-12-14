"use strict";

const fs = require("fs");
const path = require("path");

const SOURCE_JSON_PATH = path.resolve(__dirname, "../files/translations.json");

let cachedMtimeMs = -1;
let cachedEnglish = null;

function isPlainObject(val) {
    return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function loadEnglishSource() {
    const stat = fs.statSync(SOURCE_JSON_PATH);
    if (cachedEnglish !== null && stat.mtimeMs === cachedMtimeMs) {
        return cachedEnglish;
    }
    const raw = fs.readFileSync(SOURCE_JSON_PATH, "utf8");
    const parsed = JSON.parse(raw);
    cachedEnglish = parsed;
    cachedMtimeMs = stat.mtimeMs;
    return cachedEnglish;
}

/**
 * Recursively strip empty/null/undefined entries and values strictly identical
 * to the canonical English source (`translations.json`), pruning empty leaf
 * objects so async locale chunks only ship genuine translated deltas.
 */
function pruneLocaleNode(node, enNode) {
    const out = {};
    const keys = Object.keys(node);
    const hasEnObj = isPlainObject(enNode);

    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const val = node[key];

        if (val === "" || val === null || typeof val === "undefined") {
            continue;
        }

        const hasEnKey = hasEnObj && Object.prototype.hasOwnProperty.call(enNode, key);
        const enVal = hasEnKey ? enNode[key] : undefined;

        if (isPlainObject(val)) {
            const prunedChild = pruneLocaleNode(val, enVal);
            if (Object.keys(prunedChild).length > 0) {
                out[key] = prunedChild;
            }
        } else {
            if (hasEnKey && val === enVal) {
                continue;
            }
            out[key] = val;
        }
    }

    return out;
}

module.exports = function localeDeltaLoader(source) {
    if (typeof this.cacheable === "function") {
        this.cacheable();
    }

    const baseName = this.resourcePath ? path.basename(this.resourcePath).toLowerCase() : "";
    // Preserve Crowdin in-context pseudo-locale untouched
    if (baseName === "ach.json") {
        return source;
    }

    if (typeof this.addDependency === "function") {
        this.addDependency(SOURCE_JSON_PATH);
    }

    try {
        const rawSource = typeof source === "string" ? source : String(source);
        const parsed = JSON.parse(rawSource);
        if (!isPlainObject(parsed)) {
            return source;
        }

        const englishSource = loadEnglishSource();
        if (!isPlainObject(englishSource)) {
            return source;
        }

        const pruned = pruneLocaleNode(parsed, englishSource);
        return JSON.stringify(pruned);
    } catch (err) {
        return source;
    }
};
