#!/usr/bin/env node
/**
 * AST-backed localization audit for pandora-frontend.
 *
 * Checks:
 *   1. Modular source/*.json compilation (valid JSON, 0 duplicates, 0 empty leaves/stubs, sync).
 *   2. Missing i18n key references across $t, $tc, $te, i18n.t, i18n.tc, i18n.te, tOr, translateOr,
 *      tKey, and Vue Router meta.title entries.
 *   3. Placeholder syntax integrity ({name}) and static call-site parameter matching.
 *   4. Hardcoded user-facing strings inside Vue templates (vue-template-compiler AST) and
 *      <script> / user-facing .js modules.
 *   5. Optional check that Crowdin-managed translated/*.json files are unmodified in git.
 *   6. Optional preservation check against a baseline legacy key snapshot JSON.
 *
 * Usage:
 *   node scripts/i18n-audit.js [--strict] [--skip-sync] [--check-crowdin-clean]
 *                              [--legacy-keys=/path/to/keys.json] [--limit=200] [pathFilter ...]
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const glob = require("glob");
const compiler = require("vue-template-compiler");
const { buildTranslations } = require("./i18n-build");

const ROOT_DIR = path.resolve(__dirname, "..");

const UI_ATTRS = new Set([
    "label",
    "title",
    "placeholder",
    "content",
    "alt",
    "aria-label",
    "aria-description",
    "empty-text",
    "no-data-text",
    "no-match-text",
    "confirm-button-text",
    "cancel-button-text",
    "active-text",
    "inactive-text",
    "description",
    "start-placeholder",
    "end-placeholder",
    "element-loading-text",
    "loading-text",
    "sub-title",
    "tip",
    "tooltip",
    "header",
]);

// Non-UI JS directories or internal LLM context serialization excluded from hardcoded string check
const EXCLUDED_JS_GLOBS = [
    "**/src/app/translations/**",
    "**/src/app/vendor/**",
    "**/src/app/utils/3rdparty/**",
    "**/src/app/assets/**",
    "**/src/app/directive/**",
    "**/src/app/icons/**",
    "**/src/app/utils/assistantScreenContext.js",
    "**/src/app/utils/closedLoopSession.js",
    "**/src/app/utils/zipBuilder.js",
    "**/src/app/utils/figurePack.js",
    "**/src/app/utils/plotMedia.js",
    "**/src/app/utils/visibilityPoll.js",
    "**/src/app/utils/sanitize.js",
    "**/src/app/utils/tableSorting.js",
    "**/src/app/utils/touchTabs.js",
    "**/src/app/utils/runtimeConfig.js",
    "**/src/app/utils/bootstrapRuntimeConfig.js",
    "**/src/app/utils/storage/**",
    "**/src/app/filters/**",
    "**/src/app/router/**",
];

// Tight allowlist for strictly non-translatable technical/scientific/brand tokens
const EXACT_ALLOW = new Set([
    "PANDORA",
    "SIMON",
    "SIMON AI",
    "aTomic Lab",
    "GitHub",
    "Crowdin",
    "Dr. Adriana Tomic",
    "Genular",
    "OpenAPI",
    "OpenAPI 3.0.3",
    "Swagger",
    "Markdown",
    "Docker",
    "Linux",
    "RStudio",
    "CRAN",
    "Bioconductor",
    "ComBat",
    "EB ComBat",
    "OLS",
    "ComBat + OLS",
    "AUC",
    "AUROC",
    "ROC",
    "PR-AUC",
    "ROC-AUC",
    "RMSE",
    "MAE",
    "MSE",
    "MAPE",
    "R2",
    "R²",
    "Adj. R²",
    "FDR",
    "BH",
    "IQR",
    "SD",
    "SE",
    "CI",
    "VIF",
    "Adj. VIF",
    "GVIF",
    "EPV",
    "OOD",
    "NIR",
    "ECE",
    "Brier",
    "DCA",
    "KM",
    "HR",
    "OR",
    "df",
    "Df",
    "LOESS",
    "SHAP",
    "LIME",
    "PDP",
    "ICE",
    "c-ICE",
    "PDP + ICE",
    "ALE",
    "1D ALE",
    "2D ALE",
    "PCA",
    "MCA",
    "FAMD",
    "UMAP",
    "t-SNE",
    "TSNE",
    "KNN",
    "kNN",
    "SAM",
    "SAMR",
    "PLS",
    "PLS-DA",
    "PLS-R",
    "VIP",
    "PVCA",
    "PVCA-lite",
    "PERMANOVA",
    "RFE",
    "BTM",
    "CV",
    "MC",
    "Cox",
    "CoxPH",
    "DeLong",
    "DeLong Z",
    "Youden's J",
    "Wilcoxon",
    "Spearman",
    "Pearson",
    "Kendall",
    "ANOVA",
    "BayesGLM",
    "Firth",
    "Shapley",
    "SMOTE",
    "ROSE",
    "CyTOF",
    "RNA-seq",
    "scRNA-seq",
    "Olink",
    "SomaScan",
    "Luminex",
    "ELISA",
    "FACS",
    "HPA",
    "IndexedDB",
    "Bearer",
    "X-API-Key",
    "X-TOKEN",
    "X-Token",
    "Authorization",
    "Content-Type",
    "Accept",
    "Cache-Control",
    "Retry-After",
    "Base64",
    "submitData",
    "UTF-8",
    "ASCII",
    "ISO-8859-1",
    "Windows-1252",
    "CRLF",
    "LF",
    "JSON",
    "YAML",
    "CSV",
    "TSV",
    "TXT",
    "XLS",
    "XLSX",
    "SVG",
    "PNG",
    "JPG",
    "JPEG",
    "PDF",
    "EPS",
    "TIFF",
    "ZIP",
    "GZIP",
    "RDS",
    "RData",
    "LOG",
    "DPI",
    "RGB",
    "HEX",
    "CSS",
    "HTML",
    "DOM",
    "URL",
    "URI",
    "UUID",
    "SHA-256",
    "MD5",
    "RAM",
    "CPU",
    "GPU",
    "RSS",
    "PSS",
    "PID",
    "ETA",
    "TTL",
    "ID",
    "IDs",
    "UID",
    "HTTP",
    "HTTPS",
    "REST",
    "GET",
    "POST",
    "PUT",
    "DELETE",
    "PATCH",
    "HEAD",
    "OPTIONS",
    "OK",
    "N/A",
    "NA",
    "NaN",
    "NULL",
    "null",
    "true",
    "false",
    "True",
    "False",
    "Ctrl",
    "Cmd",
    "Esc",
    "Shift",
    "Alt",
    "Enter",
    "Tab",
    "Ctrl K",
    "⌘K",
    "Ctrl+K",
    "T0",
    "Tk",
    "PC1",
    "PC2",
    "PC3",
    "Dim 1",
    "Dim 2",
    "UMAP 1",
    "UMAP 2",
    "t-SNE 1",
    "t-SNE 2",
    "OvA",
    "OvO",
    "F1",
    "F1-score",
    "glmnet",
    "rf",
    "ranger",
    "rpart",
    "gbm",
    "xgbTree",
    "svmRadial",
    "knn",
    "nnet",
    "lda",
    "qda",
    "nb",
    "pls",
    "spls",
    "sda",
    "earth",
    "cforest",
    "bayesglm",
    "coxph",
    "coxnet",
    "coxnet_lasso",
    "coxnet_ridge",
    "coxnet_elastic",
    "mxnet",
    "zv",
    "nzv",
    "center",
    "scale",
    "range",
    "corr",
    "medianImpute",
    "knnImpute",
    "bagImpute",
    "BoxCox",
    "YeoJohnson",
    "expoTrans",
    "ica",
    "spatialSign",
    "asinh5",
    "asinh150",
    "log2p1",
    "pareto",
    "clr",
    "quantile",
    "cURL",
    "curl",
    "Python",
    "JavaScript",
    "Node.js",
    "reproducibility_receipt.json",
    "METHODS_AND_REPRODUCIBILITY.md",
    "agy-api",
    "GPT-4o",
    "OpenAI",
    "v2.1",
    "PM2",
    "MariaDB",
    "MySQL",
    "Nginx",
    "PHP",
    "Plumber",
    "ECharts",
    "Element UI",
    "Vue",
    "caret",
    "iml",
    "vegan",
    "vegan::adonis2",
    "caret::varImp",
    "iml::Shapley",
]);

function isMeaningfulText(raw) {
    if (typeof raw !== "string") return false;
    const t = raw
        .replace(/&nbsp;|&middot;|&mdash;|&ndash;|&times;|&rarr;|&larr;|&harr;|&bull;|&hellip;|&copy;|&deg;|&plusmn;|&ge;|&le;|&ne;|&lt;|&gt;|&amp;|&quot;|&#\d+;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!t || t.length < 2) return false;
    if (EXACT_ALLOW.has(t)) return false;
    if (!/[A-Za-z]{2,}/.test(t)) return false;
    // Pure file extensions such as ".md", ".html", ".bib", ".R" (check BEFORE stripping leading punctuation)
    if (/^\.[a-z0-9]{1,8}$/i.test(t) || /^\.?[a-z0-9]+(\s*,\s*\.[a-z0-9]+)+$/i.test(t)) return false;
    // Strip leading/trailing punctuation/brackets and recheck exact allowlist
    const core = t.replace(/^[\s([{:;.,•·—–\-+*/|<>!?'"`]+|[\s)\]}:;.,•·—–\-+*/|<>!?'"`]+$/g, "").trim();
    if (!core || core.length < 2 || EXACT_ALLOW.has(core)) return false;
    // Pure URLs, routes, file paths, MIME types, file extensions, email placeholders
    if (/^(https?:\/\/|mailto:|ws:\/\/|wss:\/\/|\/[A-Za-z0-9_./:{}-]*|#\/)/i.test(core)) return false;
    if (/^\.?[a-z0-9]+(\s*,\s*\.[a-z0-9]+)+$/i.test(core)) return false;
    if (/^\.[a-z0-9]{1,8}$/i.test(core)) return false;
    if (/^(application|text|image|multipart)\/[a-z0-9.+-]+$/i.test(core)) return false;
    // Pure units, dimensions, versions, CSS identifiers, regex/format masks
    if (/^[\d.,\s%+-]*(px|em|rem|vh|vw|dvh|ms|sec|min|hr|hrs|kb|mb|gb|tb|dpi|fps|pt|cm|mm|in)$/i.test(core)) return false;
    if (/^v?\d+(\.\d+){1,3}(-[a-z0-9.]+)?$/i.test(core)) return false;
    if (/^#[0-9a-f]{3,8}$/i.test(core)) return false;
    if (/^(rgba?|hsla?)\(/i.test(core)) return false;
    if (/^(YYYY|yyyy|MM|DD|dd|HH|hh|mm|ss)[-/:.\sTZa-z0-9]*$/.test(core) && /[YMDHms]{2}/.test(core) && !/[a-z]{4,}/.test(core)) return false;
    // Pure snake_case / kebab-case / dot.path identifiers (no whitespace)
    if (!/\s/.test(core) && (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(core) || /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(core) || /^(views|components|globals|sidebar|route|utils|el)\.[A-Za-z0-9_.-]+$/.test(core))) {
        return false;
    }
    // Font Awesome / Element UI icons
    if (/^(el-icon-|fa\s+fa-|fas\s+|far\s+|fab\s+)/.test(core)) return false;
    // Pure uppercase error/machine codes like TIMEOUT, WORKER_CRASH, ECONNABORTED
    if (/^[A-Z][A-Z0-9_]{2,}$/.test(core) && !/^(ALL|NEW|ADD|YES|NO|RUN|END|TOP|LOW|MAX|MIN|AVG|SUM|RAW|LOG|MAP|SET|KEY|TIP|TRY|OFF|BAD|OLD|NOW|DAY|YES)$/.test(core) && core.includes("_")) {
        return false;
    }
    // Single-letter or pure variable formula like "x = 0", "k = 5", "p < 0.05", "n = 10"
    if (/^[A-Za-zΔαβφρ²³₀₁₂]{1,3}\s*[=<>≤≥±×÷−-]\s*[\dA-Za-z.+-]+$/.test(core)) return false;
    // Pure comma/slash separated allowlisted tokens (e.g. "CSV, TSV" or "PNG / SVG" or "zv, nzv, center, scale")
    const parts = core.split(/\s*[,/|+→·•]\s*/).filter(Boolean);
    if (parts.length > 1 && parts.every(function (p) { return EXACT_ALLOW.has(p) || !/[A-Za-z]{2,}/.test(p); })) {
        return false;
    }
    // Keyboard shortcut combos (e.g. "Ctrl + Shift + P")
    if (/^(Ctrl|Cmd|Alt|Shift|Meta|Esc|Enter|Tab|Space|↑|↓|←|→)(\s*[+/]\s*(Ctrl|Cmd|Alt|Shift|Meta|Esc|Enter|Tab|Space|[A-Z0-9]|↑|↓|←|→))+$/i.test(core)) {
        return false;
    }
    return true;
}

function lineNumberAt(text, index) {
    let line = 1;
    for (let i = 0; i < index && i < text.length; i++) {
        if (text.charCodeAt(i) === 10) line++;
    }
    return line;
}

function extractPlaceholders(str) {
    const out = [];
    const invalid = [];
    if (/\{\{[^}]*\}\}/.test(str)) {
        invalid.push("double-curly placeholder {{...}}");
    }
    // Ignore CSS/HTML style attr braces if any; check {token}
    const re = /\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(str)) !== null) {
        const name = m[1];
        if (/^[A-Za-z0-9_]+$/.test(name)) {
            if (!out.includes(name)) out.push(name);
        } else {
            invalid.push(`malformed placeholder "{${name}}"`);
        }
    }
    // Detect unmatched stray braces
    const stripped = str.replace(/\{[^{}]*\}/g, "");
    if (stripped.includes("{") || stripped.includes("}")) {
        invalid.push("unmatched brace");
    }
    return { names: out.sort(), invalid };
}

function parseObjectLiteralKeys(expr) {
    const keys = [];
    // Only inspect flat single-level literal { a: ..., b: ..., 'c': ... }
    const inner = expr.trim().slice(1, -1);
    let depth = 0;
    let inStr = null;
    let token = "";
    const flush = function (seg) {
        const s = seg.trim();
        if (!s) return;
        const m = s.match(/^(?:['"]([A-Za-z0-9_]+)['"]|([A-Za-z0-9_]+))\s*(?::|$)/);
        if (m) keys.push(m[1] || m[2]);
    };
    for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (inStr) {
            token += ch;
            if (ch === "\\" && i + 1 < inner.length) {
                token += inner[++i];
            } else if (ch === inStr) {
                inStr = null;
            }
            continue;
        }
        if (ch === "'" || ch === '"' || ch === "`") {
            inStr = ch;
            token += ch;
        } else if (ch === "(" || ch === "[" || ch === "{") {
            depth++;
            token += ch;
        } else if (ch === ")" || ch === "]" || ch === "}") {
            depth--;
            token += ch;
        } else if (ch === "," && depth === 0) {
            flush(token);
            token = "";
        } else {
            token += ch;
        }
    }
    flush(token);
    return keys.sort();
}

function stripJsComments(code) {
    // Replace comment contents with spaces preserving newlines for accurate line numbers
    let out = "";
    let i = 0;
    let inStr = null;
    while (i < code.length) {
        const ch = code[i];
        const next = code[i + 1];
        if (inStr) {
            out += ch;
            if (ch === "\\" && i + 1 < code.length) {
                out += code[++i];
            } else if (ch === inStr) {
                inStr = null;
            }
            i++;
            continue;
        }
        if (ch === "'" || ch === '"' || ch === "`") {
            inStr = ch;
            out += ch;
            i++;
            continue;
        }
        if (ch === "/" && next === "/") {
            out += "  ";
            i += 2;
            while (i < code.length && code[i] !== "\n") {
                out += " ";
                i++;
            }
            continue;
        }
        if (ch === "/" && next === "*") {
            out += "  ";
            i += 2;
            while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) {
                out += code[i] === "\n" ? "\n" : " ";
                i++;
            }
            if (i < code.length) {
                out += "  ";
                i += 2;
            }
            continue;
        }
        out += ch;
        i++;
    }
    return out;
}

function stripI18nCalls(expr) {
    // Remove string literals inside $t(...), $tc(...), $te(...), i18n.t(...), tKey(...), tOr(...)
    let out = expr;
    const callRe = /(?:\$tc?|\$te|i18n\.tc?|i18n\.te|\btc?Key|\bgenerateRouteTitle)\s*\(/g;
    let m;
    const ranges = [];
    while ((m = callRe.exec(expr)) !== null) {
        let idx = m.index + m[0].length;
        let depth = 1;
        let inStr = null;
        while (idx < expr.length && depth > 0) {
            const c = expr[idx];
            if (inStr) {
                if (c === "\\") idx++;
                else if (c === inStr) inStr = null;
            } else if (c === "'" || c === '"' || c === "`") {
                inStr = c;
            } else if (c === "(") {
                depth++;
            } else if (c === ")") {
                depth--;
            }
            idx++;
        }
        ranges.push([m.index, idx]);
    }
    for (let r = ranges.length - 1; r >= 0; r--) {
        out = out.slice(0, ranges[r][0]) + " " + out.slice(ranges[r][1]);
    }
    return out;
}

function runAudit(argv) {
    const strict = argv.includes("--strict");
    const skipSync = argv.includes("--skip-sync");
    const checkCrowdinClean = argv.includes("--check-crowdin-clean");
    const jsonOut = argv.includes("--json");
    let limit = 200;
    let legacyKeysPath = null;
    const filters = [];

    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a.startsWith("--limit=")) limit = parseInt(a.slice(8), 10) || 200;
        else if (a.startsWith("--legacy-keys=")) legacyKeysPath = a.slice(14);
        else if (!a.startsWith("--")) filters.push(a.replace(/\\/g, "/").replace(/\/+$/, ""));
    }

    const buildRes = buildTranslations({ checkOnly: true, strict: false, write: false });
    const messages = buildRes.messages;
    const missingRefs = [];
    const placeholderErrors = [];
    const legacyMissing = [];
    const hardcodedHits = [];
    const crowdinDirty = [];

    // 1. Legacy key preservation
    if (legacyKeysPath && fs.existsSync(legacyKeysPath)) {
        const legacyList = JSON.parse(fs.readFileSync(legacyKeysPath, "utf8"));
        for (let i = 0; i < legacyList.length; i++) {
            const k = legacyList[i];
            if (!Object.prototype.hasOwnProperty.call(messages, k)) {
                legacyMissing.push(k);
            }
        }
    }

    // 2. Placeholder syntax across all source keys
    const allMsgKeys = Object.keys(messages);
    const msgPlaceholders = Object.create(null);
    for (let i = 0; i < allMsgKeys.length; i++) {
        const k = allMsgKeys[i];
        const p = extractPlaceholders(messages[k]);
        msgPlaceholders[k] = p.names;
        if (p.invalid.length > 0 && filters.length === 0) {
            placeholderErrors.push({
                file: `source/${buildRes.originMap[k]}`,
                line: 0,
                key: k,
                detail: p.invalid.join("; "),
            });
        }
    }

    // 3. Collect target files
    const matchesFilter = function (rel) {
        if (filters.length === 0) return true;
        return filters.some(function (f) {
            return rel === f || rel.startsWith(f + "/");
        });
    };

    const allVueFiles = glob.sync(path.join(ROOT_DIR, "src/app/**/*.vue")).sort();
    const allJsFiles = glob.sync(path.join(ROOT_DIR, "src/app/**/*.js"), { ignore: ["**/src/app/translations/**", "**/src/app/vendor/**", "**/src/app/utils/3rdparty/**"] }).sort();
    const excludedJsSet = new Set(
        glob.sync(path.join(ROOT_DIR, "src/app/**/*.js"), { ignore: [] }).filter(function (f) {
            return !glob.sync(path.join(ROOT_DIR, "src/app/**/*.js"), { ignore: EXCLUDED_JS_GLOBS }).includes(f);
        })
    );
    const scanJsForHardcoded = new Set(
        glob.sync(path.join(ROOT_DIR, "src/app/**/*.js"), { ignore: EXCLUDED_JS_GLOBS })
    );

    function scanRefsInCode(rel, raw, lineOffset, isRouter) {
        const clean = stripJsComments(raw);
        const callRe = /(?:\$tc?|\$te|i18n\.tc?|i18n\.te|\btc?Key|\btOr)\s*\(\s*(['"])((?:\\.|(?!\1).)+)\1(?:\s*,\s*(\{[^{}]*\}))?/g;
        let m;
        while ((m = callRe.exec(clean)) !== null) {
            const key = m[2];
            if (key.endsWith(".")) continue;
            // Skip Element UI internal keys
            if (key.startsWith("el.")) continue;
            const line = lineOffset + lineNumberAt(clean, m.index);
            if (!Object.prototype.hasOwnProperty.call(messages, key)) {
                missingRefs.push({ file: rel, line, key });
                continue;
            }
            if (m[3] && msgPlaceholders[key] && msgPlaceholders[key].length > 0) {
                const passed = parseObjectLiteralKeys(m[3]);
                const missingP = msgPlaceholders[key].filter(function (pn) {
                    return !passed.includes(pn);
                });
                if (missingP.length > 0) {
                    placeholderErrors.push({
                        file: rel,
                        line,
                        key,
                        detail: `missing placeholder param(s): ${missingP.join(", ")}`,
                    });
                }
            }
        }
        // translateOr(vm, 'key', ...)
        const trRe = /\btranslateOr\s*\([^,]+,\s*(['"])((?:\\.|(?!\1).)+)\1/g;
        while ((m = trRe.exec(clean)) !== null) {
            const key = m[2];
            if (key.endsWith(".")) continue;
            if (!Object.prototype.hasOwnProperty.call(messages, key)) {
                missingRefs.push({ file: rel, line: lineOffset + lineNumberAt(clean, m.index), key });
            }
        }
        // router meta.title
        if (isRouter) {
            const rtRe = /meta\s*:\s*\{[^{}]*?\btitle\s*:\s*(['"])([A-Za-z0-9_]+)\1/g;
            while ((m = rtRe.exec(clean)) !== null) {
                const key = "sidebar." + m[2];
                if (!Object.prototype.hasOwnProperty.call(messages, key) && !Object.prototype.hasOwnProperty.call(messages, "route." + m[2])) {
                    missingRefs.push({ file: rel, line: lineOffset + lineNumberAt(clean, m.index), key });
                }
            }
        }
    }

    function scanScriptHardcoded(rel, code, lineOffset) {
        const clean = stripJsComments(code);
        const lines = code.split("\n");
        const patterns = [
            { kind: "toast", re: /\$(?:message|notify)(?:\.(?:success|warning|error|info))?\s*\(\s*(['"])((?:\\.|(?!\1).){2,})\1/g, grp: 2 },
            { kind: "toast", re: /\b(?:Message|Notification)(?:\.(?:success|warning|error|info))?\s*\(\s*(['"])((?:\\.|(?!\1).){2,})\1/g, grp: 2 },
            { kind: "dialog", re: /\$(?:confirm|alert|prompt)\s*\(\s*(['"])((?:\\.|(?!\1).){2,})\1/g, grp: 2 },
            { kind: "dialog", re: /\bMessageBox(?:\.(?:confirm|alert|prompt))?\s*\(\s*(['"])((?:\\.|(?!\1).){2,})\1/g, grp: 2 },
            {
                kind: "prop",
                re: /\b(label|title|text|subtext|placeholder|description|summary|hint|subtitle|heading|tooltip|popover|caption|emptyText|buttonText|confirmButtonText|cancelButtonText|intro|badge|actionLabel|message|noDataText|loadingText|remediationHint|errorSummary)\s*:\s*(['"])((?:\\.|(?!\2).){2,})\2/g,
                grp: 3,
            },
            {
                kind: "tOr-fallback",
                re: /\b(?:tOr|translateOr)\s*\([^)]*,\s*(['"])((?:\\.|(?!\1).){2,})\1\s*\)/g,
                grp: 2,
            },
        ];
        const seen = new Set();
        for (let p = 0; p < patterns.length; p++) {
            const pat = patterns[p];
            let m;
            while ((m = pat.re.exec(clean)) !== null) {
                const line = lineOffset + lineNumberAt(clean, m.index);
                const lineSrc = lines[line - lineOffset - 1] || "";
                if (lineSrc.includes("i18n-ignore")) continue;
                const val = m[pat.grp];
                if (!isMeaningfulText(val)) continue;
                // Skip ternary branch like `opt ? opt.label : "fallback"` (not an object property definition)
                if (pat.kind === "prop" && m.index > 0 && clean[m.index - 1] === ".") continue;
                // Skip console.* debug lines and Error() technical logs
                if (/^\s*console\.(log|warn|error|info|debug)\b/.test(lineSrc)) continue;
                if (pat.kind === "prop" && m[1] === "text" && /\.(?:textContent|innerText)\b/.test(lineSrc)) continue;
                const dedupKey = `${line}:${val}`;
                if (seen.has(dedupKey)) continue;
                seen.add(dedupKey);
                hardcodedHits.push({ file: rel, line, kind: `js:${pat.kind}`, sample: val.slice(0, 80) });
            }
        }
    }

    // Scan Vue files
    for (let i = 0; i < allVueFiles.length; i++) {
        const f = allVueFiles[i];
        const rel = path.relative(ROOT_DIR, f).replace(/\\/g, "/");
        if (!matchesFilter(rel)) continue;
        const raw = fs.readFileSync(f, "utf8");
        const sfc = compiler.parseComponent(raw, { pad: "line" });

        if (sfc.template && sfc.template.content) {
            const tplRaw = raw.slice(sfc.template.start, sfc.template.end);
            const tplStartLine = lineNumberAt(raw, sfc.template.start) - 1;
            scanRefsInCode(rel, tplRaw, tplStartLine, false);

            const compiled = compiler.compile(tplRaw, { preserveWhitespace: false, outputSourceRange: true });
            if (compiled.errors && compiled.errors.length > 0) {
                for (let e = 0; e < compiled.errors.length; e++) {
                    const msg = typeof compiled.errors[e] === "string" ? compiled.errors[e] : compiled.errors[e].msg;
                    hardcodedHits.push({ file: rel, line: tplStartLine + 1, kind: "tpl:compile-error", sample: msg });
                }
                continue;
            }

            const walk = function (node) {
                if (!node) return;
                if (node.type === 1) {
                    if (node.tag === "style" || node.tag === "script" || node.tag === "code" || node.tag === "pre") {
                        return;
                    }
                    const nodeLine = typeof node.start === "number" ? tplStartLine + lineNumberAt(tplRaw, node.start) : tplStartLine + 1;
                    if (node.attrsMap && Object.prototype.hasOwnProperty.call(node.attrsMap, "data-i18n-ignore")) {
                        return;
                    }
                    if (node.tag === "i18n") {
                        hardcodedHits.push({ file: rel, line: nodeLine, kind: "tpl:flat-i18n-component", sample: "<i18n> does not resolve flat dot-keys in vue-i18n 8.x; use $t() instead" });
                    }
                    if (node.attrsMap) {
                        const aKeys = Object.keys(node.attrsMap);
                        for (let a = 0; a < aKeys.length; a++) {
                            const k = aKeys[a];
                            const v = node.attrsMap[k];
                            const lk = k.toLowerCase();
                            if (UI_ATTRS.has(lk) && isMeaningfulText(v)) {
                                // Skip <el-option label="glmnet" value="glmnet"> where label === value and technical
                                if (node.tag === "el-option" && node.attrsMap.value === v && !/\s/.test(v.trim())) {
                                    continue;
                                }
                                // Skip Element UI radio/checkbox bound v-model value attribute when slot display children exist
                                if ((node.tag === "el-radio-button" || node.tag === "el-radio" || node.tag === "el-checkbox") && lk === "label" && node.children && node.children.length > 0 && !/\s/.test(v.trim())) {
                                    continue;
                                }
                                hardcodedHits.push({ file: rel, line: nodeLine, kind: `tpl:attr:${k}`, sample: v.trim().slice(0, 80) });
                            } else if ((k.startsWith(":") || k.startsWith("v-bind:")) && UI_ATTRS.has(lk.replace(/^(:|v-bind:)/, ""))) {
                                if (typeof v === "string" && v.trim()) {
                                    const rem = stripI18nCalls(v);
                                    const litRe = /'((?:\\.|[^'])+)'|"((?:\\.|[^"])+)"/g;
                                    let lm;
                                    while ((lm = litRe.exec(rem)) !== null) {
                                        const lv = lm[1] !== undefined ? lm[1] : lm[2];
                                        if (isMeaningfulText(lv) && !/^[a-z][a-zA-Z0-9_.-]*$/.test(lv)) {
                                            hardcodedHits.push({ file: rel, line: nodeLine, kind: `tpl:bind:${k}`, sample: lv.slice(0, 80) });
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (node.children) node.children.forEach(walk);
                    if (node.scopedSlots) Object.keys(node.scopedSlots).forEach(function (sk) { walk(node.scopedSlots[sk]); });
                    if (node.ifConditions) node.ifConditions.slice(1).forEach(function (c) { walk(c.block); });
                } else if (node.type === 3) {
                    if (isMeaningfulText(node.text)) {
                        const nodeLine = typeof node.start === "number" ? tplStartLine + lineNumberAt(tplRaw, node.start) : tplStartLine + 1;
                        hardcodedHits.push({ file: rel, line: nodeLine, kind: "tpl:text", sample: node.text.replace(/\s+/g, " ").trim().slice(0, 80) });
                    }
                } else if (node.type === 2) {
                    const nodeLine = typeof node.start === "number" ? tplStartLine + lineNumberAt(tplRaw, node.start) : tplStartLine + 1;
                    const toks = node.tokens || [];
                    for (let t = 0; t < toks.length; t++) {
                        const tok = toks[t];
                        if (typeof tok === "string" && isMeaningfulText(tok)) {
                            hardcodedHits.push({ file: rel, line: nodeLine, kind: "tpl:text", sample: tok.replace(/\s+/g, " ").trim().slice(0, 80) });
                        } else if (tok && typeof tok["@binding"] === "string") {
                            const rem = stripI18nCalls(tok["@binding"]);
                            // Ignore comparison right-hand sides like status === 'running'
                            const noCmp = rem.replace(/[!=]==?\s*(?:'[^']*'|"[^"]*")/g, " ").replace(/\.indexOf\(\s*(?:'[^']*'|"[^"]*")\s*\)/g, " ").replace(/\.includes\(\s*(?:'[^']*'|"[^"]*")\s*\)/g, " ");
                            const litRe = /'((?:\\.|[^'])+)'|"((?:\\.|[^"])+)"/g;
                            let lm;
                            while ((lm = litRe.exec(noCmp)) !== null) {
                                const lv = lm[1] !== undefined ? lm[1] : lm[2];
                                if (isMeaningfulText(lv) && !/^[a-z][a-zA-Z0-9_.-]*$/.test(lv)) {
                                    hardcodedHits.push({ file: rel, line: nodeLine, kind: "tpl:expr", sample: lv.slice(0, 80) });
                                }
                            }
                        }
                    }
                }
            };
            walk(compiled.ast);
        }

        if (sfc.script && sfc.script.content) {
            const scRaw = raw.slice(sfc.script.start, sfc.script.end);
            const scStartLine = lineNumberAt(raw, sfc.script.start) - 1;
            scanRefsInCode(rel, scRaw, scStartLine, false);
            scanScriptHardcoded(rel, scRaw, scStartLine);
        }
    }

    // Scan JS files
    for (let i = 0; i < allJsFiles.length; i++) {
        const f = allJsFiles[i];
        const rel = path.relative(ROOT_DIR, f).replace(/\\/g, "/");
        if (!matchesFilter(rel)) continue;
        const raw = fs.readFileSync(f, "utf8");
        scanRefsInCode(rel, raw, 0, rel === "src/app/router/index.js");
        if (scanJsForHardcoded.has(f)) {
            scanScriptHardcoded(rel, raw, 0);
        }
    }

    // 4. Optional Crowdin translated/ clean check
    if (checkCrowdinClean) {
        try {
            const diffOut = execSync("git status --porcelain -- src/app/translations/files/translated/", { cwd: ROOT_DIR, encoding: "utf8" }).trim();
            if (diffOut) {
                diffOut.split("\n").forEach(function (l) {
                    if (l.trim()) crowdinDirty.push(l.trim());
                });
            }
        } catch (err) {
            // ignore outside git repo
        }
    }

    const syncOutOfDate = !skipSync && filters.length === 0 && (buildRes.translationsChanged || buildRes.langsChanged);
    const summary = {
        filters,
        sourceFiles: buildRes.sourceFileCount,
        totalKeys: buildRes.keyCount,
        buildErrors: buildRes.errors.length,
        emptyStrings: buildRes.emptyStrings.length,
        emptyObjects: buildRes.emptyObjects.length,
        syncOutOfDate,
        missingRefs: missingRefs.length,
        placeholderErrors: placeholderErrors.length,
        legacyMissing: legacyMissing.length,
        crowdinDirty: crowdinDirty.length,
        hardcodedHits: hardcodedHits.length,
    };

    if (jsonOut) {
        console.log(JSON.stringify({ summary, buildErrors: buildRes.errors, missingRefs, placeholderErrors, legacyMissing, crowdinDirty, hardcodedHits: hardcodedHits.slice(0, limit) }, null, 2));
    } else {
        console.log("[i18n:audit] Summary:", JSON.stringify(summary));
        if (buildRes.errors.length) {
            console.error("\nBuild errors:");
            buildRes.errors.forEach(function (e) { console.error("  -", e); });
        }
        if (buildRes.emptyStrings.length && filters.length === 0) {
            console.error("\nEmpty strings:");
            buildRes.emptyStrings.forEach(function (e) { console.error(`  - ${e.key} (source/${e.file})`); });
        }
        if (buildRes.emptyObjects.length && filters.length === 0) {
            console.error("\nEmpty placeholder objects:");
            buildRes.emptyObjects.forEach(function (e) { console.error(`  - ${e.key} (source/${e.file})`); });
        }
        if (syncOutOfDate) {
            console.error("\ntranslations.json or langs.json is out of sync with source/ — run `yarn run i18n:build`.");
        }
        if (legacyMissing.length) {
            console.error(`\nMissing legacy keys (${legacyMissing.length}):`);
            legacyMissing.slice(0, 30).forEach(function (k) { console.error("  -", k); });
        }
        if (crowdinDirty.length) {
            console.error("\nCrowdin-managed translated/ files were modified:");
            crowdinDirty.forEach(function (l) { console.error("  -", l); });
        }
        if (missingRefs.length) {
            console.error(`\nMissing translation keys (${missingRefs.length}):`);
            missingRefs.slice(0, limit).forEach(function (r) { console.error(`  ${r.file}:${r.line}  ${r.key}`); });
        }
        if (placeholderErrors.length) {
            console.error(`\nPlaceholder errors (${placeholderErrors.length}):`);
            placeholderErrors.slice(0, limit).forEach(function (r) { console.error(`  ${r.file}:${r.line}  ${r.key} -> ${r.detail}`); });
        }
        if (hardcodedHits.length) {
            console.log(`\nHardcoded UI string candidates (${hardcodedHits.length}, showing up to ${limit}):`);
            hardcodedHits.slice(0, limit).forEach(function (h) { console.log(`  ${h.file}:${h.line} [${h.kind}] ${JSON.stringify(h.sample)}`); });
        }
    }

    const fatal =
        buildRes.errors.length > 0 ||
        missingRefs.length > 0 ||
        placeholderErrors.length > 0 ||
        legacyMissing.length > 0 ||
        crowdinDirty.length > 0 ||
        syncOutOfDate ||
        (strict && (hardcodedHits.length > 0 || (filters.length === 0 && (buildRes.emptyStrings.length > 0 || buildRes.emptyObjects.length > 0))));

    process.exit(fatal ? 1 : 0);
}

runAudit(process.argv.slice(2));
