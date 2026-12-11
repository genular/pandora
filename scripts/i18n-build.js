#!/usr/bin/env node
/**
 * Deterministically compiles modular translation JSON files located under
 * `src/app/translations/files/source/**\/*.json` into the flat key-value source
 * bundle `src/app/translations/files/translations.json` tracked by Crowdin
 * (`crowdin.yml`), and refreshes `src/app/translations/files/langs.json`.
 *
 * Crowdin-managed files under `src/app/translations/files/translated/` are NEVER modified.
 *
 * Usage:
 *   node scripts/i18n-build.js           # Build (writes only when content changes)
 *   node scripts/i18n-build.js --check   # Verify translations.json & langs.json are up to date
 *   node scripts/i18n-build.js --strict  # Also fail on empty string leaves or empty {} stubs
 */
"use strict";

const fs = require("fs");
const path = require("path");
const glob = require("glob");
const flatten = require("flat");

const ROOT_DIR = path.resolve(__dirname, "..");
const TRANSLATIONS_DIR = path.join(ROOT_DIR, "src", "app", "translations", "files");
const SOURCE_DIR = path.join(TRANSLATIONS_DIR, "source");
const TRANSLATED_DIR = path.join(TRANSLATIONS_DIR, "translated");
const OUTPUT_TRANSLATIONS = path.join(TRANSLATIONS_DIR, "translations.json");
const OUTPUT_LANGS = path.join(TRANSLATIONS_DIR, "langs.json");

function compareCodePoint(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
}

function writeIfChanged(filePath, nextContent) {
    let prev = null;
    if (fs.existsSync(filePath)) {
        prev = fs.readFileSync(filePath, "utf8");
    }
    if (prev === nextContent) {
        return false;
    }
    fs.writeFileSync(filePath, nextContent, "utf8");
    return true;
}

function buildTranslations(options) {
    const opts = options || {};
    const write = opts.write !== false && !opts.checkOnly;
    const strict = Boolean(opts.strict);

    const sourceFiles = glob.sync(path.join(SOURCE_DIR, "**", "*.json")).sort(compareCodePoint);
    const collection = Object.create(null);
    const originMap = Object.create(null);
    const lowerOriginMap = Object.create(null);
    const errors = [];
    const emptyStrings = [];
    const emptyObjects = [];

    for (let i = 0; i < sourceFiles.length; i++) {
        const filename = sourceFiles[i];
        const relPath = path.relative(SOURCE_DIR, filename).replace(/\\/g, "/");
        let parsed;
        try {
            const raw = fs.readFileSync(filename, "utf8");
            parsed = JSON.parse(raw);
        } catch (err) {
            errors.push(`Invalid JSON in source/${relPath}: ${err.message}`);
            continue;
        }
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            errors.push(`Expected top-level JSON object in source/${relPath}`);
            continue;
        }
        const flat = flatten(parsed, { safe: false });
        const keys = Object.keys(flat).sort(compareCodePoint);
        for (let j = 0; j < keys.length; j++) {
            const key = keys[j];
            const val = flat[key];
            if (typeof val === "string") {
                if (Object.prototype.hasOwnProperty.call(collection, key)) {
                    errors.push(
                        `Duplicate translation key "${key}" in source/${relPath} (first defined in source/${originMap[key]})`
                    );
                    continue;
                }
                const normalizedKey = key.trim().toLowerCase();
                if (Object.prototype.hasOwnProperty.call(lowerOriginMap, normalizedKey)) {
                    const prev = lowerOriginMap[normalizedKey];
                    errors.push(
                        `Case/whitespace-colliding translation key "${key}" in source/${relPath} conflicts with "${prev.key}" in source/${prev.file}`
                    );
                    continue;
                }
                if (val.trim() === "") {
                    emptyStrings.push({ key, file: relPath });
                    if (strict) {
                        errors.push(`Empty translation string for key "${key}" in source/${relPath}`);
                    }
                }
                collection[key] = val;
                originMap[key] = relPath;
                lowerOriginMap[normalizedKey] = { key: key, file: relPath };
            } else if (val && typeof val === "object" && Object.keys(val).length === 0) {
                emptyObjects.push({ key, file: relPath });
                if (strict) {
                    errors.push(`Empty placeholder object "${key}" in source/${relPath}`);
                }
            } else {
                errors.push(`Non-string translation value (${typeof val}) for key "${key}" in source/${relPath}`);
            }
        }
    }

    const sortedKeys = Object.keys(collection).sort(compareCodePoint);
    const sortedMessages = {};
    for (let i = 0; i < sortedKeys.length; i++) {
        sortedMessages[sortedKeys[i]] = collection[sortedKeys[i]];
    }

    const translatedFiles = glob.sync(path.join(TRANSLATED_DIR, "*.json")).sort(compareCodePoint);
    const languages = translatedFiles
        .map(function (filename) {
            return path.basename(filename, ".json");
        })
        .sort(compareCodePoint);

    const nextTranslations = JSON.stringify(sortedMessages, null, 2) + "\n";
    const nextLangs = JSON.stringify(languages, null, 2) + "\n";

    let translationsChanged = false;
    let langsChanged = false;

    if (errors.length === 0) {
        if (write) {
            translationsChanged = writeIfChanged(OUTPUT_TRANSLATIONS, nextTranslations);
            langsChanged = writeIfChanged(OUTPUT_LANGS, nextLangs);
        } else {
            const curT = fs.existsSync(OUTPUT_TRANSLATIONS) ? fs.readFileSync(OUTPUT_TRANSLATIONS, "utf8") : "";
            const curL = fs.existsSync(OUTPUT_LANGS) ? fs.readFileSync(OUTPUT_LANGS, "utf8") : "";
            translationsChanged = curT !== nextTranslations;
            langsChanged = curL !== nextLangs;
        }
    }

    return {
        sourceDir: SOURCE_DIR,
        sourceFileCount: sourceFiles.length,
        keyCount: sortedKeys.length,
        languageCount: languages.length,
        messages: sortedMessages,
        originMap,
        errors,
        emptyStrings,
        emptyObjects,
        translationsChanged,
        langsChanged,
    };
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const checkOnly = args.includes("--check");
    const strict = args.includes("--strict");
    const res = buildTranslations({ checkOnly, strict, write: !checkOnly });

    if (res.errors.length > 0) {
        for (let i = 0; i < res.errors.length; i++) {
            console.error("[i18n:build] ERROR:", res.errors[i]);
        }
        process.exit(1);
    }

    if (checkOnly && (res.translationsChanged || res.langsChanged)) {
        if (res.translationsChanged) {
            console.error("[i18n:build] Out of sync: src/app/translations/files/translations.json — run `yarn run i18n:build`.");
        }
        if (res.langsChanged) {
            console.error("[i18n:build] Out of sync: src/app/translations/files/langs.json — run `yarn run i18n:build`.");
        }
        process.exit(1);
    }

    const statusBits = [];
    statusBits.push(`${res.keyCount} keys from ${res.sourceFileCount} source files`);
    statusBits.push(`${res.languageCount} locales`);
    if (res.emptyStrings.length > 0) statusBits.push(`${res.emptyStrings.length} empty strings`);
    if (res.emptyObjects.length > 0) statusBits.push(`${res.emptyObjects.length} empty objects`);
    if (!checkOnly) {
        statusBits.push(res.translationsChanged ? "updated translations.json" : "translations.json unchanged");
        if (res.langsChanged) statusBits.push("updated langs.json");
    }
    console.log(`[i18n:build] OK (${statusBits.join(", ")})`);
}

module.exports = {
    buildTranslations,
    SOURCE_DIR,
    TRANSLATED_DIR,
    OUTPUT_TRANSLATIONS,
    OUTPUT_LANGS,
};
