/**
 * Smart Data Intake & Format Doctor — client-side diagnostic, cleaning,
 * before/after diff preview, and PANDORA preprocessing advisor engine.
 *
 * Strictly ES5/ES2015 syntax compatible with Babel 6, UglifyJS, and Node 14
 * (no optional chaining, nullish coalescing, object spread, or async/await).
 * Excel (.xlsx/.xls) parsing is lazy-loaded via webpack dynamic import so
 * vendor.bundle.js grows by 0 KiB.
 */
import { PREPROCESS_ORDER, ASSAY_PRESETS } from "@/utils/preprocessing";
import { tKey, tcKey } from "@/utils/i18n";

export var MAX_CLIENT_FULL_BYTES = 25 * 1024 * 1024;
export var HEAD_SAMPLE_BYTES = 4 * 1024 * 1024;

var PREVIEW_MAX_ROWS = 50;
var PREVIEW_MAX_COLS = 40;
var SAMPLE_PARSE_MAX_ROWS = 5000;
var MAX_EXAMPLES_PER_ISSUE = 5;
var MAX_SKIP_ROWS = 50;
var VALID_DELIMITERS = [",", ";", "\t", "|"];
var VALID_CENSORED_POLICIES = ["keep", "na", "half_lod"];
var VALID_HIGH_NA_THRESHOLDS = [0, 50, 70, 90];

var BOOLEAN_OPTION_KEYS = [
    "standardize_na",
    "convert_inf",
    "fix_decimal_comma",
    "strip_thousands",
    "trim_whitespace",
    "fix_headers",
    "drop_empty_rows",
    "drop_empty_cols",
    "fix_ragged_rows",
    "strip_units",
    "coerce_mixed_numeric",
    "merge_label_variants",
    "standardize_booleans",
    "deduplicate_rows",
    "drop_constant_cols",
    "sanitize_header_chars",
    "transpose"
];

var AUTO_OPEN_OPTIONAL_IDS = {
    mixed_numeric: true,
    censored_values: true,
    label_variants: true,
    transposed_matrix: true,
    duplicate_rows: true,
    constant_cols: true,
    high_na_cols: true
};

function makeLookupSet(items) {
    var map = Object.create(null);
    for (var i = 0; i < items.length; i++) {
        map[items[i]] = true;
    }
    return map;
}

var EXCEL_ERROR_TOKENS = makeLookupSet([
    "#n/a",
    "#n/a n/a",
    "#na",
    "#value!",
    "#ref!",
    "#div/0!",
    "#name?",
    "#num!",
    "#null!",
    "#getting_data",
    "#spill!",
    "#calc!"
]);

var UNAMBIGUOUS_NA_TOKENS = makeLookupSet([
    "na",
    "n/a",
    "n.a.",
    "nan",
    "naan",
    "-nan",
    "+nan",
    "<na>",
    "null",
    "none",
    "missing",
    "miss",
    "#n/a",
    "#n/a n/a",
    "#na",
    "#value!",
    "#ref!",
    "#div/0!",
    "#name?",
    "#num!",
    "#null!",
    "#getting_data",
    "#spill!",
    "#calc!",
    "-1.#ind",
    "-1.#qnan",
    "1.#ind",
    "1.#qnan"
]);

var NUMERIC_ONLY_NA_TOKENS = makeLookupSet([
    ".",
    "-",
    "--",
    "---",
    "\u2013",
    "\u2014",
    "?",
    "*",
    "nd",
    "n.d.",
    "n/d",
    "unk",
    "unknown",
    "n.a"
]);

var INFINITY_TOKENS = makeLookupSet([
    "inf",
    "+inf",
    "-inf",
    "infinity",
    "+infinity",
    "-infinity",
    "1.#inf",
    "-1.#inf"
]);

var STRICT_CENSORED_TOKENS = {
    "<lod": "left",
    "<loq": "left",
    "<lloq": "left",
    "<=lod": "left",
    "<=loq": "left",
    "<=lloq": "left",
    "bdl": "left",
    "blq": "left",
    ">uloq": "right",
    ">=uloq": "right"
};

var CONTEXT_CENSORED_TOKENS = {
    "undetected": "left"
};

var SENTINEL_CANDIDATES = [
    { label: "-999", value: -999 },
    { label: "-9999", value: -9999 },
    { label: "-999.9", value: -999.9 },
    { label: "9999", value: 9999 },
    { label: "99999", value: 99999 },
    { label: "-99", value: -99 }
];

var BOOLEAN_TOKEN_MAP = {
    "yes": { family: "yesno", canonical: "TRUE" },
    "no": { family: "yesno", canonical: "FALSE" },
    "true": { family: "truefalse", canonical: "TRUE" },
    "false": { family: "truefalse", canonical: "FALSE" },
    "t": { family: "tf", canonical: "TRUE" },
    "f": { family: "tf", canonical: "FALSE" },
    "1": { family: "binary", canonical: "TRUE" },
    "0": { family: "binary", canonical: "FALSE" }
};

// Windows-1252 mappings for bytes 0x80..0x9F when TextDecoder("windows-1252") is unavailable
var CP1252_HIGH = [
    0x20AC, 0x0081, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021,
    0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x008D, 0x017D, 0x008F,
    0x0090, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
    0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x009D, 0x017E, 0x0178
];

var PLAIN_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
var EU_DOT_THOUSANDS_RE = /^[+-]?[1-9]\d{0,2}(?:\.\d{3})+,\d+$/;
var EU_PLAIN_COMMA_RE = /^[+-]?\d+,\d+(?:[eE][+-]?\d+)?$/;
var AMBIGUOUS_COMMA_THREE_RE = /^[+-]?[1-9]\d{0,2},\d{3}$/;
var EN_COMMA_THOUSANDS_RE = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;
var SPACE_THOUSANDS_RE = /^[+-]?[1-9]\d{0,2}(?:[ \u00A0\u202F]\d{3})+(?:[.,]\d+)?$/;
var UNIT_PREFIX_RE = /^([$€£])\s*([+-]?(?:\d[\d., \u00A0\u202F]*\d|\d|\.\d+)(?:[eE][+-]?\d+)?)$/;
var UNIT_SUFFIX_RE = /^([+-]?(?:\d[\d., \u00A0\u202F]*\d|\d|\.\d+)(?:[eE][+-]?\d+)?)\s*(cells\/uL|cells\/\u00B5L|cells\/\u03BCL|mmol\/L|IU\/mL|mg\/L|pg\/mL|ng\/mL|ug\/mL|\u00B5g\/mL|\u03BCg\/mL|g\/dL|U\/mL|min|uM|\u00B5M|\u03BCM|mM|kg|cm|ms|hr|dB|Hz|%|s|h)$/;
var CENSORED_BOUND_RE = /^(<=|<|>=|>)\s*([+-]?(?:\d[\d., \u00A0\u202F]*\d|\d|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*(?:cells\/[u\u00B5\u03BC]L|mmol\/L|IU\/mL|[mnpu\u00B5\u03BC]g\/m?L|[u\u00B5\u03BCm]M|g\/dL|U\/mL|kg|cm|ms|min|hr|dB|Hz|%|s|h))?$/;
var ZERO_WIDTH_RE = /[\u200B\u200C\u200D\uFEFF]/g;
var NBSP_RE = /\u00A0/g;
var HAS_INVISIBLE_RE = /[\u00A0\u200B\u200C\u200D\uFEFF]/;
var HEADER_CONTROL_RE = /[\r\n\t\x00-\x1F\x7F]/;
var HEADER_SPECIAL_CHAR_RE = /[^A-Za-z0-9._-]/;
var UNNAMED_HEADER_RE = /^(?:unnamed:\s*\d+|__empty(?:_\d+)?)$/i;
var SEP_DIRECTIVE_RE = /^\s*sep\s*=\s*(,|;|\||\t|\\t)\s*$/i;
var TRANSPOSE_COL0_RE = /^(gene|symbol|probe|ensembl|transcript|protein|peptide|metabolite|feature|biomarker|analyte|id|name)/i;
var SAMPLE_ID_HEADER_RE = /(?:^|[_\s.-])(id|sample|subject|patient|donor|specimen|barcode)(?:$|[_\s.-])/i;
var EXCEL_DATE_GENE_RE = /^(?:\d{1,2}-(Mar|Sep|Sept|Dec|Oct|Feb|Nov|Apr|May|Jun|Jul|Jan)|(Mar|Sep|Sept|Dec|Oct)-\d{1,2})$/i;
var CYTOF_MARKER_RE = /^(CD\d+[a-z]?|HLA[-_. ]?DR|FOXP3|IFN[-_. ]?[abg]|IL[-_. ]?\d+|TNF[-_. ]?[ab]?|CCR\d+|CXCR\d+|PD[-_. ]?1|PD[-_. ]?L1|CTLA[-_. ]?4|KI[-_. ]?67|GZMB|PRF1|TBET|GATA3|RORGT|SIGLEC|NKp\d+|TCR|BCR|Ig[ADGM]|STAT\d|pSTAT|pERK|pAKT|pS6)/i;

/**
 * Return a fresh default options object for Data Intake Doctor analysis/cleaning.
 */
export function getDefaultDoctorOptions() {
    return {
        delimiter: "auto",
        skip_rows: null,
        custom_na_tokens: [],
        standardize_na: true,
        convert_inf: true,
        fix_decimal_comma: true,
        strip_thousands: true,
        trim_whitespace: true,
        fix_headers: true,
        drop_empty_rows: true,
        drop_empty_cols: true,
        fix_ragged_rows: true,
        strip_units: false,
        censored_policy: "keep",
        coerce_mixed_numeric: false,
        sentinel_values: [],
        merge_label_variants: false,
        standardize_booleans: false,
        deduplicate_rows: false,
        drop_constant_cols: false,
        drop_high_na_threshold: 0,
        sanitize_header_chars: false,
        transpose: false
    };
}

function normalizeStringList(rawVal) {
    var source = [];
    if (Array.isArray(rawVal)) {
        source = rawVal;
    } else if (typeof rawVal === "string" && rawVal.trim() !== "") {
        source = rawVal.split(",");
    }
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < source.length; i++) {
        var item = source[i] === null || typeof source[i] === "undefined" ? "" : String(source[i]).trim();
        if (!item) {
            continue;
        }
        var key = item.toLowerCase();
        if (!seen[key]) {
            seen[key] = true;
            out.push(item);
        }
    }
    return out;
}

/**
 * Merge and validate partial raw doctor options over getDefaultDoctorOptions().
 */
export function normalizeDoctorOptions(raw) {
    var opts = getDefaultDoctorOptions();
    if (!raw || typeof raw !== "object") {
        return opts;
    }

    if (typeof raw.delimiter === "string") {
        var d = raw.delimiter;
        if (d === "\\t" || d.toLowerCase() === "tab") {
            d = "\t";
        }
        if (d === "auto" || VALID_DELIMITERS.indexOf(d) !== -1) {
            opts.delimiter = d;
        }
    }

    if (raw.skip_rows !== null && raw.skip_rows !== "" && typeof raw.skip_rows !== "undefined") {
        var parsedSkip = parseInt(raw.skip_rows, 10);
        if (isFinite(parsedSkip) && !isNaN(parsedSkip)) {
            if (parsedSkip < 0) {
                parsedSkip = 0;
            } else if (parsedSkip > MAX_SKIP_ROWS) {
                parsedSkip = MAX_SKIP_ROWS;
            }
            opts.skip_rows = parsedSkip;
        }
    }

    if (typeof raw.custom_na_tokens !== "undefined") {
        opts.custom_na_tokens = normalizeStringList(raw.custom_na_tokens);
    }
    if (typeof raw.sentinel_values !== "undefined") {
        opts.sentinel_values = normalizeStringList(raw.sentinel_values);
    }

    if (typeof raw.censored_policy === "string" && VALID_CENSORED_POLICIES.indexOf(raw.censored_policy) !== -1) {
        opts.censored_policy = raw.censored_policy;
    }

    if (typeof raw.drop_high_na_threshold !== "undefined" && raw.drop_high_na_threshold !== null && raw.drop_high_na_threshold !== "") {
        var threshold = Number(raw.drop_high_na_threshold);
        if (VALID_HIGH_NA_THRESHOLDS.indexOf(threshold) !== -1) {
            opts.drop_high_na_threshold = threshold;
        }
    }

    for (var i = 0; i < BOOLEAN_OPTION_KEYS.length; i++) {
        var key = BOOLEAN_OPTION_KEYS[i];
        if (typeof raw[key] !== "undefined") {
            opts[key] = Boolean(raw[key]);
        }
    }

    return opts;
}

/**
 * True for tabular spreadsheet/delimited filenames supported by Data Intake Doctor.
 */
export function isTabularCandidate(fileName) {
    if (typeof fileName !== "string") {
        return false;
    }
    var lower = fileName.trim().toLowerCase();
    return /\.(csv|tsv|txt|xlsx|xls)$/.test(lower);
}

/**
 * True for Excel workbook filenames (.xlsx or .xls).
 */
export function isExcelFileName(fileName) {
    if (typeof fileName !== "string") {
        return false;
    }
    var lower = fileName.trim().toLowerCase();
    return /\.(xlsx|xls)$/.test(lower);
}

/**
 * Human-readable label for a column delimiter character.
 */
export function formatDelimiterLabel(delim) {
    if (delim === ",") {
        return tKey("utils.datasetDoctor.delimiters.comma");
    }
    if (delim === ";") {
        return tKey("utils.datasetDoctor.delimiters.semicolon");
    }
    if (delim === "\t") {
        return tKey("utils.datasetDoctor.delimiters.tab");
    }
    if (delim === "|") {
        return tKey("utils.datasetDoctor.delimiters.pipe");
    }
    return String(delim || ",");
}

/**
 * Build a clean non-destructive .csv output filename without doubling "_cleaned".
 */
export function buildDefaultOutputName(fileName, hasFixesApplied) {
    var base = typeof fileName === "string" ? fileName.trim().replace(/^.*[\\/]/, "") : "";
    if (!base) {
        base = "dataset";
    }
    var stem = base.replace(/\.[A-Za-z0-9]{1,8}$/, "");
    if (!stem) {
        stem = "dataset";
    }
    var alreadyCleaned = /_cleaned$/i.test(stem);
    if (alreadyCleaned) {
        stem = stem.replace(/(?:_cleaned)+$/i, "") || "dataset";
        return stem + "_cleaned.csv";
    }
    if (hasFixesApplied) {
        return stem + "_cleaned.csv";
    }
    return stem + ".csv";
}

function toUint8Array(input) {
    if (input instanceof Uint8Array) {
        return input;
    }
    if (input && input.buffer instanceof ArrayBuffer) {
        return new Uint8Array(input.buffer, input.byteOffset || 0, input.byteLength);
    }
    if (input instanceof ArrayBuffer) {
        return new Uint8Array(input);
    }
    return new Uint8Array(0);
}

function decodeWindows1252Manual(bytes) {
    var chunks = [];
    var chunkSize = 8192;
    var len = bytes.length;
    for (var i = 0; i < len; i += chunkSize) {
        var end = Math.min(len, i + chunkSize);
        var codes = new Array(end - i);
        for (var j = i; j < end; j++) {
            var b = bytes[j];
            codes[j - i] = b >= 0x80 && b <= 0x9F ? CP1252_HIGH[b - 0x80] : b;
        }
        chunks.push(String.fromCharCode.apply(null, codes));
    }
    return chunks.join("");
}

function decodeUtf16Manual(bytes, littleEndian) {
    var pairs = Math.floor(bytes.length / 2);
    var chunks = [];
    var chunkSize = 8192;
    for (var i = 0; i < pairs; i += chunkSize) {
        var end = Math.min(pairs, i + chunkSize);
        var codes = new Array(end - i);
        for (var j = i; j < end; j++) {
            var offset = j * 2;
            codes[j - i] = littleEndian
                ? (bytes[offset] | (bytes[offset + 1] << 8))
                : ((bytes[offset] << 8) | bytes[offset + 1]);
        }
        chunks.push(String.fromCharCode.apply(null, codes));
    }
    return chunks.join("");
}

function tryTextDecode(bytes, label, fatal) {
    if (typeof TextDecoder === "undefined") {
        return null;
    }
    try {
        var decoder = fatal ? new TextDecoder(label, { fatal: true }) : new TextDecoder(label);
        return decoder.decode(bytes);
    } catch (err) {
        return null;
    }
}

function decodeUtf8ManualStrict(bytes) {
    var chunks = [];
    var codes = [];
    var i = 0;
    var len = bytes.length;
    while (i < len) {
        var b0 = bytes[i++];
        if (b0 < 0x80) {
            codes.push(b0);
        } else if ((b0 & 0xE0) === 0xC0) {
            if (i >= len) {
                return null;
            }
            var b1 = bytes[i++];
            if ((b1 & 0xC0) !== 0x80) {
                return null;
            }
            var cp2 = ((b0 & 0x1F) << 6) | (b1 & 0x3F);
            if (cp2 < 0x80) {
                return null;
            }
            codes.push(cp2);
        } else if ((b0 & 0xF0) === 0xE0) {
            if (i + 1 >= len) {
                return null;
            }
            var c1 = bytes[i++];
            var c2 = bytes[i++];
            if ((c1 & 0xC0) !== 0x80 || (c2 & 0xC0) !== 0x80) {
                return null;
            }
            var cp3 = ((b0 & 0x0F) << 12) | ((c1 & 0x3F) << 6) | (c2 & 0x3F);
            if (cp3 < 0x800 || (cp3 >= 0xD800 && cp3 <= 0xDFFF)) {
                return null;
            }
            codes.push(cp3);
        } else if ((b0 & 0xF8) === 0xF0) {
            if (i + 2 >= len) {
                return null;
            }
            var d1 = bytes[i++];
            var d2 = bytes[i++];
            var d3 = bytes[i++];
            if ((d1 & 0xC0) !== 0x80 || (d2 & 0xC0) !== 0x80 || (d3 & 0xC0) !== 0x80) {
                return null;
            }
            var cp4 = ((b0 & 0x07) << 18) | ((d1 & 0x3F) << 12) | ((d2 & 0x3F) << 6) | (d3 & 0x3F);
            if (cp4 < 0x10000 || cp4 > 0x10FFFF) {
                return null;
            }
            cp4 -= 0x10000;
            codes.push(0xD800 + (cp4 >> 10), 0xDC00 + (cp4 & 0x3FF));
        } else {
            return null;
        }
        if (codes.length >= 8192) {
            chunks.push(String.fromCharCode.apply(null, codes));
            codes = [];
        }
    }
    if (codes.length > 0) {
        chunks.push(String.fromCharCode.apply(null, codes));
    }
    return chunks.join("");
}

/**
 * Decode raw file bytes with BOM awareness, strict UTF-8 detection, Windows-1252 fallback,
 * NUL byte removal, U+FFFD counting, and line-ending normalization to LF.
 */
export function decodeBufferSmart(arrayBuffer) {
    var bytes = toUint8Array(arrayBuffer);
    var encoding = "UTF-8";
    var hasBom = false;
    var payload = bytes;
    var text = null;

    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        hasBom = true;
        encoding = "UTF-8-BOM";
        payload = bytes.subarray(3);
    } else if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        hasBom = true;
        encoding = "UTF-16LE";
        payload = bytes.subarray(2);
        text = tryTextDecode(payload, "utf-16le", false);
        if (text === null) {
            text = decodeUtf16Manual(payload, true);
        }
    } else if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        hasBom = true;
        encoding = "UTF-16BE";
        payload = bytes.subarray(2);
        text = tryTextDecode(payload, "utf-16be", false);
        if (text === null) {
            text = decodeUtf16Manual(payload, false);
        }
    }

    if (text === null) {
        var utf8Text = typeof TextDecoder !== "undefined"
            ? tryTextDecode(payload, "utf-8", true)
            : decodeUtf8ManualStrict(payload);
        if (utf8Text !== null) {
            text = utf8Text;
            encoding = hasBom ? "UTF-8-BOM" : "UTF-8";
        } else {
            var winText = tryTextDecode(payload, "windows-1252", false);
            text = winText !== null ? winText : decodeWindows1252Manual(payload);
            encoding = "Windows-1252";
        }
    }

    var nulCount = 0;
    var replacementCount = 0;
    var crlfCount = 0;
    var crCount = 0;
    var lfCount = 0;

    for (var i = 0; i < text.length; i++) {
        var code = text.charCodeAt(i);
        if (code === 0) {
            nulCount++;
        } else if (code === 0xFFFD) {
            replacementCount++;
        } else if (code === 13) {
            if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
                crlfCount++;
                i++;
            } else {
                crCount++;
            }
        } else if (code === 10) {
            lfCount++;
        }
    }

    if (nulCount > 0) {
        text = text.replace(/\u0000/g, "");
    }

    var lineTypes = (crlfCount > 0 ? 1 : 0) + (crCount > 0 ? 1 : 0) + (lfCount > 0 ? 1 : 0);
    var lineEndings = "LF";
    if (lineTypes > 1) {
        lineEndings = "mixed";
    } else if (crlfCount > 0) {
        lineEndings = "CRLF";
    } else if (crCount > 0) {
        lineEndings = "CR";
    }

    if (crlfCount > 0 || crCount > 0) {
        text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    }

    return {
        text: text,
        encoding: encoding,
        hasBom: hasBom,
        hasNulBytes: nulCount > 0,
        hasReplacementChars: replacementCount > 0,
        lineEndings: lineEndings,
        nulCount: nulCount,
        replacementCount: replacementCount
    };
}

function normalizeLineBreaks(text) {
    if (typeof text !== "string") {
        return "";
    }
    if (text.indexOf("\r") === -1) {
        return text;
    }
    return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function scanSampleRecordsForDelimiter(rawText, delimiter, startLine, maxNonEmpty) {
    var records = [];
    var len = rawText.length;
    var pos = 0;
    var lineIdx = 0;

    while (lineIdx < startLine && pos < len) {
        var nl = rawText.indexOf("\n", pos);
        if (nl === -1) {
            pos = len;
            lineIdx++;
            break;
        }
        pos = nl + 1;
        lineIdx++;
    }

    var inQuotes = false;
    var fieldJustStarted = true;
    var fieldCount = 1;
    var recordStartLine = lineIdx;
    var currentField = "";
    var firstField = null;
    var hasAnyNonSpace = false;
    var altDelimInsideDigit = 0;
    var nonEmptySeen = 0;

    function finalizeRecord() {
        if (firstField === null) {
            firstField = currentField;
        }
        if (delimiter === "," && /\d[;\t|]\d/.test(currentField)) {
            altDelimInsideDigit++;
        }
        if (hasAnyNonSpace) {
            var trimmedFirst = firstField.replace(ZERO_WIDTH_RE, "").trim();
            records.push({
                lineIndex: recordStartLine,
                fieldCount: fieldCount,
                isComment: trimmedFirst.charAt(0) === "#",
                altDelimHits: altDelimInsideDigit
            });
            nonEmptySeen++;
        }
        fieldCount = 1;
        currentField = "";
        firstField = null;
        hasAnyNonSpace = false;
        altDelimInsideDigit = 0;
        fieldJustStarted = true;
        recordStartLine = lineIdx;
    }

    while (pos < len && nonEmptySeen < maxNonEmpty && lineIdx < startLine + 200) {
        var ch = rawText.charAt(pos);
        if (inQuotes) {
            if (ch === '"') {
                if (pos + 1 < len && rawText.charAt(pos + 1) === '"') {
                    if (currentField.length < 64) {
                        currentField += '"';
                    }
                    hasAnyNonSpace = true;
                    pos += 2;
                    continue;
                }
                inQuotes = false;
            } else {
                if (ch === "\n") {
                    lineIdx++;
                } else if (ch !== " " && ch !== "\t") {
                    hasAnyNonSpace = true;
                }
                if (currentField.length < 64) {
                    currentField += ch;
                }
            }
            pos++;
            continue;
        }

        if (ch === '"' && fieldJustStarted) {
            inQuotes = true;
            fieldJustStarted = false;
            pos++;
            continue;
        }
        if (ch === delimiter) {
            if (firstField === null) {
                firstField = currentField;
            }
            if (delimiter === "," && /\d[;\t|]\d/.test(currentField)) {
                altDelimInsideDigit++;
            }
            fieldCount++;
            currentField = "";
            fieldJustStarted = true;
            pos++;
            continue;
        }
        if (ch === "\n") {
            lineIdx++;
            finalizeRecord();
            pos++;
            continue;
        }
        if (ch !== " " && ch !== "\t") {
            hasAnyNonSpace = true;
        }
        if (currentField.length < 64) {
            currentField += ch;
        }
        fieldJustStarted = false;
        pos++;
    }

    if (nonEmptySeen < maxNonEmpty && (hasAnyNonSpace || fieldCount > 1)) {
        finalizeRecord();
    }

    return records;
}

function summarizeDelimiterRecords(records, delimiter) {
    var countsGe3 = Object.create(null);
    var countsGe2 = Object.create(null);
    var rowsGe3 = 0;
    var rowsGe2 = 0;
    var altHitsTotal = 0;
    var dataRows = [];

    for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.isComment) {
            continue;
        }
        dataRows.push(rec);
        var w = rec.fieldCount;
        if (w >= 3) {
            rowsGe3++;
            countsGe3[w] = (countsGe3[w] || 0) + 1;
            altHitsTotal += rec.altDelimHits;
        }
        if (w >= 2) {
            rowsGe2++;
            countsGe2[w] = (countsGe2[w] || 0) + 1;
        }
    }

    var modalWidth = 0;
    var modalCount = 0;
    var keys3 = Object.keys(countsGe3);
    for (var j = 0; j < keys3.length; j++) {
        var width = parseInt(keys3[j], 10);
        var freq = countsGe3[keys3[j]];
        if (freq > modalCount || (freq === modalCount && width > modalWidth)) {
            modalWidth = width;
            modalCount = freq;
        }
    }

    var score = 0;
    if (modalWidth >= 3 && modalCount > 0) {
        var consistency = modalCount / Math.max(1, rowsGe3);
        score = modalCount * consistency * (1 + Math.min(modalWidth, 30) * 0.08);
        if (modalCount >= 2) {
            score += consistency * 2;
        }
        if (delimiter === "," && altHitsTotal >= Math.max(2, Math.floor(rowsGe3 * 0.5))) {
            score *= 0.55;
        }
    } else if (rowsGe2 > 0) {
        var keys2 = Object.keys(countsGe2);
        for (var k = 0; k < keys2.length; k++) {
            var w2 = parseInt(keys2[k], 10);
            var f2 = countsGe2[keys2[k]];
            if (f2 > modalCount || (f2 === modalCount && w2 > modalWidth)) {
                modalWidth = w2;
                modalCount = f2;
            }
        }
        score = (modalCount / Math.max(1, dataRows.length)) * 0.5;
    }

    return {
        score: Math.round(score * 1000) / 1000,
        modalWidth: modalWidth,
        modalCount: modalCount,
        rowsAtLeast3: rowsGe3,
        dataRows: dataRows
    };
}

function findSkipRowFromSummary(summary, fallbackLine) {
    var rows = summary.dataRows;
    if (!rows || rows.length === 0) {
        return fallbackLine;
    }
    var modalWidth = summary.modalWidth;
    if (modalWidth >= 3) {
        var narrowThreshold = Math.max(3, Math.ceil(modalWidth * 0.5));
        var fallbackCandidate = null;
        for (var i = 0; i < rows.length; i++) {
            var rec = rows[i];
            if (rec.fieldCount < narrowThreshold) {
                continue;
            }
            if (rec.fieldCount === modalWidth) {
                if (fallbackCandidate !== null && fallbackCandidate.index === i - 1 && fallbackCandidate.fieldCount === modalWidth - 1) {
                    return fallbackCandidate.lineIndex;
                }
                return rec.lineIndex;
            }
            if (fallbackCandidate === null) {
                fallbackCandidate = { index: i, lineIndex: rec.lineIndex, fieldCount: rec.fieldCount };
            }
        }
        if (fallbackCandidate !== null) {
            return fallbackCandidate.lineIndex;
        }
    }
    return rows[0].lineIndex;
}

/**
 * Quote-aware delimiter, Excel sep= directive, and preamble skip-row detection
 * across the first 45 non-empty records.
 */
export function detectDialectAndPreamble(text, overrides) {
    var normalized = normalizeLineBreaks(text);
    var opts = overrides && typeof overrides === "object" ? overrides : {};
    var firstNl = normalized.indexOf("\n");
    var firstLine = firstNl === -1 ? normalized : normalized.slice(0, firstNl);
    var sepMatch = SEP_DIRECTIVE_RE.exec(firstLine.replace(ZERO_WIDTH_RE, ""));
    var sepDirective = null;
    var startLine = 0;

    if (sepMatch) {
        sepDirective = sepMatch[1].toLowerCase() === "\\t" ? "\t" : sepMatch[1];
        startLine = 1;
    }

    var tieOrder = [",", "\t", ";", "|"];
    var scores = {};
    var summaries = {};
    var bestDelim = ",";
    var bestScore = -1;

    for (var i = 0; i < VALID_DELIMITERS.length; i++) {
        var cand = VALID_DELIMITERS[i];
        var records = scanSampleRecordsForDelimiter(normalized, cand, startLine, 45);
        var summary = summarizeDelimiterRecords(records, cand);
        scores[cand] = summary.score;
        summaries[cand] = summary;

        if (summary.score > bestScore || (summary.score === bestScore && tieOrder.indexOf(cand) < tieOrder.indexOf(bestDelim))) {
            bestScore = summary.score;
            bestDelim = cand;
        }
    }

    var detectedDelimiter = sepDirective || (bestScore > 0 ? bestDelim : ",");
    var effectiveDelimiter = detectedDelimiter;
    if (typeof opts.delimiter === "string" && opts.delimiter !== "auto") {
        var ovDelim = opts.delimiter === "\\t" ? "\t" : opts.delimiter;
        if (VALID_DELIMITERS.indexOf(ovDelim) !== -1) {
            effectiveDelimiter = ovDelim;
        }
    }

    var activeSummary = summaries[effectiveDelimiter];
    if (!activeSummary) {
        activeSummary = summarizeDelimiterRecords(
            scanSampleRecordsForDelimiter(normalized, effectiveDelimiter, startLine, 45),
            effectiveDelimiter
        );
    }

    var detectedSkipRows = Math.min(MAX_SKIP_ROWS, Math.max(startLine, findSkipRowFromSummary(activeSummary, startLine)));
    var effectiveSkipRows = detectedSkipRows;
    if (opts.skip_rows !== null && opts.skip_rows !== "" && typeof opts.skip_rows !== "undefined") {
        var parsedSkip = parseInt(opts.skip_rows, 10);
        if (isFinite(parsedSkip) && !isNaN(parsedSkip)) {
            effectiveSkipRows = Math.max(0, Math.min(MAX_SKIP_ROWS, parsedSkip));
        }
    }

    return {
        sepDirective: sepDirective,
        detectedDelimiter: detectedDelimiter,
        detectedSkipRows: detectedSkipRows,
        delimiter: effectiveDelimiter,
        skipRows: effectiveSkipRows,
        scores: scores
    };
}

function countRawLines(normalized) {
    if (!normalized) {
        return 0;
    }
    var count = 0;
    var idx = -1;
    while ((idx = normalized.indexOf("\n", idx + 1)) !== -1) {
        count++;
    }
    return normalized.charAt(normalized.length - 1) === "\n" ? count : count + 1;
}

/**
 * Full RFC 4180 quote-aware character-by-character delimited parser supporting
 * "" escapes, embedded quoted newlines, skipRows, optional maxRows cap, and
 * unclosed-quote detection (1-based line number).
 */
export function parseDelimited(text, delimiter, skipRows, maxRows) {
    var normalized = normalizeLineBreaks(text);
    var delim = typeof delimiter === "string" && delimiter.length > 0 ? delimiter.charAt(0) : ",";
    var skip = typeof skipRows === "number" && skipRows > 0 ? Math.floor(skipRows) : 0;
    var limit = typeof maxRows === "number" && maxRows > 0 ? Math.floor(maxRows) : 0;
    var totalRawLines = countRawLines(normalized);
    var len = normalized.length;

    if (len === 0) {
        return {
            headers: [],
            rows: [],
            unclosedQuoteLine: null,
            totalRawLines: 0,
            truncated: false
        };
    }

    var pos = 0;
    var currentLine = 1;
    while (currentLine <= skip && pos < len) {
        var nl = normalized.indexOf("\n", pos);
        if (nl === -1) {
            return {
                headers: [],
                rows: [],
                unclosedQuoteLine: null,
                totalRawLines: totalRawLines,
                truncated: false
            };
        }
        pos = nl + 1;
        currentLine++;
    }

    var headers = null;
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    var fieldJustStarted = true;
    var quoteStartLine = null;
    var truncated = false;

    while (pos < len) {
        var ch = normalized.charAt(pos);
        if (inQuotes) {
            if (ch === '"') {
                if (pos + 1 < len && normalized.charAt(pos + 1) === '"') {
                    field += '"';
                    pos += 2;
                    continue;
                }
                inQuotes = false;
                quoteStartLine = null;
                pos++;
                continue;
            }
            if (ch === "\n") {
                currentLine++;
            }
            field += ch;
            pos++;
            continue;
        }

        if (ch === '"' && fieldJustStarted) {
            inQuotes = true;
            fieldJustStarted = false;
            quoteStartLine = currentLine;
            pos++;
            continue;
        }
        if (ch === delim) {
            row.push(field);
            field = "";
            fieldJustStarted = true;
            pos++;
            continue;
        }
        if (ch === "\n") {
            row.push(field);
            if (headers === null) {
                headers = row;
            } else {
                rows.push(row);
            }
            row = [];
            field = "";
            fieldJustStarted = true;
            currentLine++;
            pos++;
            if (limit > 0 && headers !== null && rows.length >= limit && pos < len) {
                truncated = true;
                break;
            }
            continue;
        }
        field += ch;
        fieldJustStarted = false;
        pos++;
    }

    if (!truncated && (!fieldJustStarted || row.length > 0)) {
        row.push(field);
        if (headers === null) {
            headers = row;
        } else {
            rows.push(row);
        }
    }

    return {
        headers: headers || [],
        rows: rows,
        unclosedQuoteLine: inQuotes ? quoteStartLine : null,
        totalRawLines: totalRawLines,
        truncated: truncated
    };
}

function readBlobAsArrayBuffer(blob) {
    return new Promise(function(resolve, reject) {
        if (typeof FileReader !== "undefined") {
            var reader = new FileReader();
            reader.onload = function(evt) {
                resolve(evt.target.result);
            };
            reader.onerror = function() {
                reject(new Error(tKey("utils.datasetDoctor.errors.read_bytes")));
            };
            reader.readAsArrayBuffer(blob);
            return;
        }
        if (blob && typeof blob.arrayBuffer === "function") {
            blob.arrayBuffer().then(resolve, reject);
            return;
        }
        reject(new Error(tKey("utils.datasetDoctor.errors.no_filereader")));
    });
}

function loadXlsxModule() {
    return import(/* webpackChunkName: "xlsx" */ "xlsx").then(function(mod) {
        var XLSX = mod && mod.read ? mod : (mod && mod.default ? mod.default : null);
        if (!XLSX || typeof XLSX.read !== "function") {
            throw new Error(tKey("utils.datasetDoctor.errors.xlsx_load_failed"));
        }
        return XLSX;
    });
}

function detectGridPreamble(grid) {
    var records = [];
    var limit = Math.min(grid.length, 200);
    for (var r = 0; r < limit && records.length < 45; r++) {
        var row = grid[r];
        if (!Array.isArray(row)) {
            continue;
        }
        var lastNonEmpty = -1;
        var firstNonEmptyVal = "";
        for (var c = 0; c < row.length; c++) {
            var s = cleanWhitespaceString(row[c] === null || typeof row[c] === "undefined" ? "" : String(row[c]));
            if (s !== "") {
                if (firstNonEmptyVal === "") {
                    firstNonEmptyVal = s;
                }
                lastNonEmpty = c;
            }
        }
        if (lastNonEmpty !== -1) {
            records.push({
                lineIndex: r,
                fieldCount: lastNonEmpty + 1,
                isComment: firstNonEmptyVal.charAt(0) === "#",
                altDelimHits: 0
            });
        }
    }
    var summary = summarizeDelimiterRecords(records, ",");
    return Math.min(MAX_SKIP_ROWS, Math.max(0, findSkipRowFromSummary(summary, 0)));
}

function buildExcelSheetState(baseRawState, sheetName, XLSX, opts) {
    var ws = baseRawState._workbook.Sheets[sheetName];
    if (!ws) {
        throw new Error(tKey("utils.datasetDoctor.errors.sheet_not_found", { sheet: sheetName }));
    }

    var formulaErrors = [];
    var formulaErrorCount = 0;
    var keys = Object.keys(ws);
    for (var i = 0; i < keys.length; i++) {
        var addr = keys[i];
        if (addr.charAt(0) === "!") {
            continue;
        }
        var cell = ws[addr];
        if (cell && cell.t === "e") {
            formulaErrorCount++;
            if (formulaErrors.length < 20) {
                formulaErrors.push({
                    cell: addr,
                    value: cell.w ? String(cell.w) : (cell.v !== undefined ? String(cell.v) : "#ERROR!")
                });
            }
        }
    }

    var rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
    var grid = new Array(rawRows.length);
    for (var r = 0; r < rawRows.length; r++) {
        var src = Array.isArray(rawRows[r]) ? rawRows[r] : [];
        var dst = new Array(src.length);
        for (var c = 0; c < src.length; c++) {
            dst[c] = src[c] === null || typeof src[c] === "undefined" ? "" : String(src[c]);
        }
        grid[r] = dst;
    }

    var detectedSkipRows = detectGridPreamble(grid);
    var effectiveSkipRows = opts.skip_rows !== null ? opts.skip_rows : detectedSkipRows;
    var headers = grid.length > effectiveSkipRows ? grid[effectiveSkipRows].slice() : [];
    var rows = grid.length > effectiveSkipRows + 1 ? grid.slice(effectiveSkipRows + 1) : [];

    var nextRawState = Object.assign({}, baseRawState, {
        activeSheet: sheetName,
        rawGrid: grid,
        detectedSkipRows: detectedSkipRows,
        skipRows: effectiveSkipRows,
        headers: headers,
        rows: rows,
        totalRawLines: grid.length,
        unclosedQuoteLine: null,
        truncated: false,
        excelFormulaErrors: formulaErrors,
        excelFormulaErrorCount: formulaErrorCount
    });

    return reanalyzeRawState(nextRawState, opts);
}

/**
 * Inspect a local browser File/Blob (.csv, .tsv, .txt, .xlsx, .xls).
 * Files larger than MAX_CLIENT_FULL_BYTES slice HEAD_SAMPLE_BYTES for delimited input
 * and reject cleanly for Excel workbooks.
 */
export function inspectLocalFile(file, options) {
    if (!file) {
        return Promise.reject(new Error(tKey("utils.datasetDoctor.errors.no_file")));
    }
    var opts = normalizeDoctorOptions(options);
    var fileName = file.name || "dataset.csv";
    var fileSize = typeof file.size === "number" ? file.size : 0;

    if (isExcelFileName(fileName)) {
        if (fileSize > MAX_CLIENT_FULL_BYTES) {
            return Promise.reject(
                new Error(tKey("utils.datasetDoctor.errors.excel_too_large"))
            );
        }
        return Promise.all([readBlobAsArrayBuffer(file), loadXlsxModule()]).then(function(results) {
            var buf = results[0];
            var XLSX = results[1];
            var workbook = XLSX.read(new Uint8Array(buf), { type: "array", cellDates: false });
            var sheetNames = Array.isArray(workbook.SheetNames) ? workbook.SheetNames.slice() : [];
            if (sheetNames.length === 0) {
                throw new Error(tKey("utils.datasetDoctor.errors.excel_no_sheets"));
            }
            var sheetMeta = [];
            var defaultSheet = sheetNames[0];
            var pickedNonEmpty = false;
            for (var i = 0; i < sheetNames.length; i++) {
                var name = sheetNames[i];
                var ws = workbook.Sheets[name];
                var rowCount = 0;
                var colCount = 0;
                if (ws && ws["!ref"]) {
                    var range = XLSX.utils.decode_range(ws["!ref"]);
                    rowCount = Math.max(0, range.e.r - range.s.r + 1);
                    colCount = Math.max(0, range.e.c - range.s.c + 1);
                }
                sheetMeta.push({ name: name, rows: rowCount, cols: colCount });
                if (!pickedNonEmpty && rowCount > 0 && colCount > 0) {
                    defaultSheet = name;
                    pickedNonEmpty = true;
                }
            }
            var baseRawState = {
                sourceKind: "excel",
                fileName: fileName,
                fileSize: fileSize,
                isSampled: false,
                sampleBytes: fileSize,
                encoding: "XLSX",
                hasBom: false,
                hasNulBytes: false,
                hasReplacementChars: false,
                nulCount: 0,
                replacementCount: 0,
                lineEndings: "LF",
                sepDirective: null,
                detectedDelimiter: ",",
                delimiter: ",",
                sheetNames: sheetNames,
                sheetMeta: sheetMeta,
                activeSheet: defaultSheet,
                _workbook: workbook,
                _xlsx: XLSX
            };
            return buildExcelSheetState(baseRawState, defaultSheet, XLSX, opts);
        });
    }

    var isSampled = fileSize > MAX_CLIENT_FULL_BYTES;
    var sliceBlob = isSampled && typeof file.slice === "function" ? file.slice(0, HEAD_SAMPLE_BYTES) : file;

    return readBlobAsArrayBuffer(sliceBlob).then(function(buf) {
        var decoded = decodeBufferSmart(buf);
        var text = decoded.text;
        if (isSampled) {
            var lastNl = text.lastIndexOf("\n");
            if (lastNl > 0) {
                text = text.slice(0, lastNl + 1);
            }
        }
        var dialect = detectDialectAndPreamble(text, opts);
        var parsed = parseDelimited(text, dialect.delimiter, dialect.skipRows, isSampled ? SAMPLE_PARSE_MAX_ROWS : 0);
        var rawState = {
            sourceKind: "delimited",
            fileName: fileName,
            fileSize: fileSize,
            isSampled: isSampled,
            sampleBytes: isSampled ? Math.min(fileSize, HEAD_SAMPLE_BYTES) : fileSize,
            rawText: text,
            encoding: decoded.encoding,
            hasBom: decoded.hasBom,
            hasNulBytes: decoded.hasNulBytes,
            hasReplacementChars: decoded.hasReplacementChars,
            nulCount: decoded.nulCount,
            replacementCount: decoded.replacementCount,
            lineEndings: decoded.lineEndings,
            sepDirective: dialect.sepDirective,
            detectedDelimiter: dialect.detectedDelimiter,
            detectedSkipRows: dialect.detectedSkipRows,
            delimiter: dialect.delimiter,
            skipRows: dialect.skipRows,
            dialectScores: dialect.scores,
            headers: parsed.headers,
            rows: parsed.rows,
            unclosedQuoteLine: parsed.unclosedQuoteLine,
            totalRawLines: parsed.totalRawLines,
            truncated: parsed.truncated || isSampled,
            sheetNames: [],
            sheetMeta: [],
            activeSheet: null,
            excelFormulaErrors: [],
            excelFormulaErrorCount: 0
        };
        return reanalyzeRawState(rawState, opts);
    });
}

/**
 * Switch the active worksheet of an already-loaded Excel workbook without re-reading disk.
 */
export function loadExcelSheet(rawState, sheetName, options) {
    if (!rawState || rawState.sourceKind !== "excel" || !rawState._workbook) {
        return Promise.reject(new Error(tKey("utils.datasetDoctor.errors.no_workbook")));
    }
    var opts = normalizeDoctorOptions(options);
    if (rawState._xlsx) {
        try {
            return Promise.resolve(buildExcelSheetState(rawState, sheetName, rawState._xlsx, opts));
        } catch (err) {
            return Promise.reject(err);
        }
    }
    return loadXlsxModule().then(function(XLSX) {
        return buildExcelSheetState(rawState, sheetName, XLSX, opts);
    });
}

function pickFirstDefined(obj, keys, fallback) {
    if (!obj || typeof obj !== "object") {
        return fallback;
    }
    for (var i = 0; i < keys.length; i++) {
        var v = obj[keys[i]];
        if (typeof v !== "undefined" && v !== null) {
            return v;
        }
    }
    return fallback;
}

/**
 * Wrap a server `/backend/system/filesystem/inspect-file` sample response into a rawState,
 * run live browser analysis for sample diffing, and overlay authoritative server file stats.
 */
export function createRawStateFromSample(fileName, fileSize, headers, rows, serverDiagnostics, options) {
    var sd = serverDiagnostics && typeof serverDiagnostics === "object" ? serverDiagnostics : {};
    var opts = normalizeDoctorOptions(options);

    var safeHeaders = Array.isArray(headers)
        ? headers.map(function(h) {
            return h === null || typeof h === "undefined" ? "" : String(h);
        })
        : [];
    var safeRows = Array.isArray(rows)
        ? rows.map(function(r) {
            if (!Array.isArray(r)) {
                return [];
            }
            return r.map(function(cell) {
                return cell === null || typeof cell === "undefined" ? "" : String(cell);
            });
        })
        : [];

    var detectedDelimiter = String(pickFirstDefined(sd, ["detected_delimiter", "detectedDelimiter"], ","));
    var delimiter = String(pickFirstDefined(sd, ["delimiter"], detectedDelimiter));
    var detectedSkipRows = Number(pickFirstDefined(sd, ["detected_skip_rows", "detectedSkipRows"], 0)) || 0;
    var skipRows = Number(pickFirstDefined(sd, ["skip_rows", "skipRows"], detectedSkipRows));
    if (!isFinite(skipRows) || isNaN(skipRows)) {
        skipRows = detectedSkipRows;
    }

    var rawRowsTotal = pickFirstDefined(sd, ["rows_total", "rowsTotal", "rows_in"], null);
    var rawColsTotal = pickFirstDefined(sd, ["cols_total", "colsTotal", "cols_in", "cols_count"], null);
    var serverRowsTotal = rawRowsTotal !== null && isFinite(Number(rawRowsTotal)) ? Number(rawRowsTotal) : safeRows.length;
    var serverColsTotal = rawColsTotal !== null && isFinite(Number(rawColsTotal)) ? Number(rawColsTotal) : safeHeaders.length;
    var encoding = String(pickFirstDefined(sd, ["encoding"], "UTF-8"));
    var hasBom = Boolean(pickFirstDefined(sd, ["has_bom", "hasBom"], encoding === "UTF-8-BOM"));
    var lineEndings = String(pickFirstDefined(sd, ["line_endings", "lineEndings"], "LF"));
    var hasNulBytes = Boolean(pickFirstDefined(sd, ["has_nul_bytes", "hasNulBytes"], false));
    var nulCount = Number(pickFirstDefined(sd, ["nul_count", "nulCount"], hasNulBytes ? 1 : 0)) || 0;
    var hasReplacementChars = Boolean(pickFirstDefined(sd, ["has_replacement_chars", "hasReplacementChars"], false));
    var replacementCount = Number(pickFirstDefined(sd, ["replacement_count", "replacementCount"], hasReplacementChars ? 1 : 0)) || 0;
    var sepDirective = pickFirstDefined(sd, ["sep_directive", "sepDirective"], null);
    var unclosedQuoteLine = pickFirstDefined(sd, ["unclosed_quote_line", "unclosedQuoteLine"], null);

    var rawState = {
        sourceKind: "server",
        fileName: fileName || "dataset.csv",
        fileSize: typeof fileSize === "number" ? fileSize : 0,
        isSampled: true,
        sampleBytes: 0,
        encoding: encoding,
        hasBom: hasBom,
        hasNulBytes: hasNulBytes,
        hasReplacementChars: hasReplacementChars,
        nulCount: nulCount,
        replacementCount: replacementCount,
        lineEndings: lineEndings,
        sepDirective: sepDirective,
        detectedDelimiter: detectedDelimiter,
        detectedSkipRows: detectedSkipRows,
        delimiter: delimiter,
        skipRows: skipRows,
        headers: safeHeaders,
        rows: safeRows,
        rowsTotal: serverRowsTotal,
        colsTotal: serverColsTotal,
        unclosedQuoteLine: unclosedQuoteLine,
        totalRawLines: serverRowsTotal + skipRows + (safeHeaders.length > 0 ? 1 : 0),
        truncated: serverRowsTotal > safeRows.length || serverColsTotal > safeHeaders.length,
        sheetNames: [],
        sheetMeta: [],
        activeSheet: null,
        excelFormulaErrors: [],
        excelFormulaErrorCount: 0,
        serverDiagnostics: sd
    };

    var result = reanalyzeRawState(rawState, opts);
    result.diagnosis.stats.rowsTotal = serverRowsTotal;
    result.diagnosis.stats.colsTotal = serverColsTotal;
    result.diagnosis.stats.encoding = encoding;
    result.diagnosis.stats.hasBom = hasBom;
    result.diagnosis.stats.lineEndings = lineEndings;
    result.diagnosis.stats.hasNulBytes = hasNulBytes;
    result.diagnosis.stats.detectedDelimiter = detectedDelimiter;
    result.diagnosis.stats.detectedSkipRows = detectedSkipRows;
    return result;
}

function cleanWhitespaceString(str) {
    return str.replace(ZERO_WIDTH_RE, "").replace(NBSP_RE, " ").trim();
}

function hasWhitespaceOrInvisibleIssue(str) {
    if (!str) {
        return false;
    }
    if (HAS_INVISIBLE_RE.test(str)) {
        return true;
    }
    return str !== str.trim();
}

function normalizeUnitKey(unit) {
    return unit.replace(/\u03BC/g, "\u00B5").replace(/\u00B5/g, "u");
}

function isPlainFiniteNumber(str) {
    if (!str || !PLAIN_NUMBER_RE.test(str)) {
        return false;
    }
    return isFinite(Number(str));
}

function formatNumericValue(n) {
    if (!isFinite(n)) {
        return "NA";
    }
    if (n === 0) {
        return "0";
    }
    return String(Number(n.toPrecision(12)));
}

/**
 * Classify a whitespace-trimmed numeric-formatted string into plain, decimal_comma, or thousands.
 */
function classifyFormattedNumber(str, colIsEuropean) {
    if (!str) {
        return null;
    }
    if (isPlainFiniteNumber(str)) {
        return { kind: "plain", cleaned: str, value: Number(str) };
    }
    if (EU_DOT_THOUSANDS_RE.test(str)) {
        var euDot = str.replace(/\./g, "").replace(",", ".");
        if (isFinite(Number(euDot))) {
            return { kind: "decimal_comma", hadThousands: true, cleaned: euDot, value: Number(euDot) };
        }
    }
    if (AMBIGUOUS_COMMA_THREE_RE.test(str)) {
        if (colIsEuropean) {
            var asEu = str.replace(",", ".");
            return { kind: "decimal_comma", hadThousands: false, cleaned: asEu, value: Number(asEu) };
        }
        var asTh = str.replace(/,/g, "");
        return { kind: "thousands", cleaned: asTh, value: Number(asTh) };
    }
    if (EU_PLAIN_COMMA_RE.test(str)) {
        var euPlain = str.replace(",", ".");
        if (isFinite(Number(euPlain))) {
            return { kind: "decimal_comma", hadThousands: false, cleaned: euPlain, value: Number(euPlain) };
        }
    }
    if (EN_COMMA_THOUSANDS_RE.test(str)) {
        var enTh = str.replace(/,/g, "");
        if (isFinite(Number(enTh))) {
            return { kind: "thousands", cleaned: enTh, value: Number(enTh) };
        }
    }
    if (SPACE_THOUSANDS_RE.test(str)) {
        var compact = str.replace(/[ \u00A0\u202F]/g, "");
        var hasCommaDec = compact.indexOf(",") !== -1;
        var norm = hasCommaDec ? compact.replace(",", ".") : compact;
        if (isFinite(Number(norm))) {
            return {
                kind: hasCommaDec ? "decimal_comma" : "thousands",
                hadThousands: true,
                cleaned: norm,
                value: Number(norm)
            };
        }
    }
    return null;
}

function parseUnitToken(str, colIsEuropean) {
    if (!str) {
        return null;
    }
    var m = UNIT_PREFIX_RE.exec(str);
    var unit = null;
    var numPart = null;
    if (m) {
        unit = m[1];
        numPart = m[2].trim();
    } else {
        m = UNIT_SUFFIX_RE.exec(str);
        if (m) {
            numPart = m[1].trim();
            unit = m[2];
        }
    }
    if (!unit || !numPart) {
        return null;
    }
    var parsed = classifyFormattedNumber(numPart, colIsEuropean);
    if (!parsed) {
        return null;
    }
    return {
        unit: unit,
        unitKey: normalizeUnitKey(unit),
        cleaned: parsed.cleaned,
        value: parsed.value,
        numKind: parsed.kind
    };
}

function parseCensoredToken(str, colIsEuropean, allowContextTokens) {
    if (!str) {
        return null;
    }
    var collapsed = str.replace(/\s+/g, " ").trim();
    var lower = collapsed.toLowerCase();
    if (STRICT_CENSORED_TOKENS[lower]) {
        return {
            direction: STRICT_CENSORED_TOKENS[lower],
            symbolic: true,
            bound: null,
            halfLod: "NA"
        };
    }
    if (allowContextTokens && CONTEXT_CENSORED_TOKENS[lower]) {
        return {
            direction: CONTEXT_CENSORED_TOKENS[lower],
            symbolic: true,
            bound: null,
            halfLod: "NA"
        };
    }
    var m = CENSORED_BOUND_RE.exec(collapsed);
    if (!m) {
        return null;
    }
    var op = m[1];
    var parsed = classifyFormattedNumber(m[2].trim(), colIsEuropean);
    if (!parsed) {
        return null;
    }
    var isLeft = op === "<" || op === "<=";
    var halfVal = isLeft ? (parsed.value > 0 ? parsed.value / 2 : 0) : parsed.value;
    return {
        direction: isLeft ? "left" : "right",
        symbolic: false,
        bound: parsed.value,
        halfLod: formatNumericValue(halfVal)
    };
}

function hasDecimalDotNumber(str) {
    return /^[+-]?\d+\.\d+(?:[eE][+-]?\d+)?$/.test(str);
}

function isUnambiguousEuDecimal(str) {
    if (EU_DOT_THOUSANDS_RE.test(str)) {
        return true;
    }
    if (EU_PLAIN_COMMA_RE.test(str) && !AMBIGUOUS_COMMA_THREE_RE.test(str)) {
        return true;
    }
    if (SPACE_THOUSANDS_RE.test(str) && str.indexOf(",") !== -1) {
        return true;
    }
    return false;
}

function computeQuantile(sorted, q) {
    if (!sorted.length) {
        return null;
    }
    var pos = (sorted.length - 1) * q;
    var base = Math.floor(pos);
    var rest = pos - base;
    if (base + 1 < sorted.length) {
        return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
}

function computeNumericSummary(values) {
    var n = values.length;
    if (n === 0) {
        return { min: null, max: null, minPos: null, mean: null, sd: null, skewness: null };
    }
    var sum = 0;
    var min = values[0];
    var max = values[0];
    var minPos = null;
    for (var i = 0; i < n; i++) {
        var v = values[i];
        sum += v;
        if (v < min) {
            min = v;
        }
        if (v > max) {
            max = v;
        }
        if (v > 0 && (minPos === null || v < minPos)) {
            minPos = v;
        }
    }
    var mean = sum / n;
    if (n < 2) {
        return { min: min, max: max, minPos: minPos, mean: mean, sd: 0, skewness: 0 };
    }
    var m2 = 0;
    var m3 = 0;
    for (var j = 0; j < n; j++) {
        var diff = values[j] - mean;
        var diff2 = diff * diff;
        m2 += diff2;
        m3 += diff2 * diff;
    }
    var variance = m2 / (n - 1);
    var sd = variance > 0 ? Math.sqrt(variance) : 0;
    var skewness = 0;
    if (n >= 3 && sd > 0) {
        var popSd = Math.sqrt(m2 / n);
        skewness = popSd > 0 ? (m3 / n) / (popSd * popSd * popSd) : 0;
    }
    return {
        min: roundMetric(min),
        max: roundMetric(max),
        minPos: minPos,
        mean: mean,
        sd: roundMetric(sd),
        skewness: roundMetric(skewness)
    };
}

function roundMetric(n) {
    if (n === null || typeof n !== "number" || !isFinite(n)) {
        return null;
    }
    if (n === 0) {
        return 0;
    }
    var abs = Math.abs(n);
    if (abs >= 1000) {
        return Math.round(n * 100) / 100;
    }
    if (abs >= 1) {
        return Math.round(n * 1000) / 1000;
    }
    return Number(n.toPrecision(4));
}

function chooseModalVariant(variantCounts) {
    var keys = Object.keys(variantCounts);
    var best = keys[0];
    var bestCount = variantCounts[best];

    function casingRank(s) {
        var hasUpper = /[A-Z]/.test(s);
        var hasLower = /[a-z]/.test(s);
        if (hasUpper && hasLower) {
            return 2;
        }
        if (hasUpper) {
            return 1;
        }
        return 0;
    }

    for (var i = 1; i < keys.length; i++) {
        var k = keys[i];
        var cnt = variantCounts[k];
        if (cnt > bestCount) {
            best = k;
            bestCount = cnt;
        } else if (cnt === bestCount) {
            var rk = casingRank(k);
            var rb = casingRank(best);
            if (rk > rb || (rk === rb && k < best)) {
                best = k;
            }
        }
    }
    return best;
}

function pushUniqueBounded(arr, val, limit) {
    if (arr.indexOf(val) === -1 && arr.length < limit) {
        arr.push(val);
    }
}

function pushExample(arr, text) {
    if (arr.length < MAX_EXAMPLES_PER_ISSUE) {
        arr.push(text);
    }
}

function buildHeaderPlan(rawHeaders, opts) {
    var count = rawHeaders.length;
    var cleaned = new Array(count);
    var blankCols = [];
    var whitespaceCols = [];
    var specialCharCols = [];
    var duplicateCols = [];
    var blankExamples = [];
    var wsExamples = [];
    var specialExamples = [];
    var dupExamples = [];
    var headerRenamedCount = 0;

    var baseNames = new Array(count);
    var canonicalForDupDetect = new Array(count);

    for (var c = 0; c < count; c++) {
        var raw = rawHeaders[c] === null || typeof rawHeaders[c] === "undefined" ? "" : String(rawHeaders[c]);
        var hasWsIssue = HEADER_CONTROL_RE.test(raw) || HAS_INVISIBLE_RE.test(raw) || raw !== raw.trim() || / {2,}/.test(raw);
        var flattened = raw.replace(ZERO_WIDTH_RE, "").replace(NBSP_RE, " ").replace(/[\r\n\t\x00-\x1F\x7F]+/g, " ").replace(/ {2,}/g, " ").trim();
        var isBlank = flattened === "" || UNNAMED_HEADER_RE.test(flattened);
        var hasSpecial = !isBlank && HEADER_SPECIAL_CHAR_RE.test(flattened);

        if (isBlank) {
            var fallbackName = "Column_" + (c + 1);
            blankCols.push(fallbackName);
            pushExample(blankExamples, tKey("utils.datasetDoctor.examples.col_rename", { col: c + 1, before: JSON.stringify(raw), after: fallbackName }));
        } else if (hasWsIssue) {
            whitespaceCols.push(flattened);
            pushExample(wsExamples, tKey("utils.datasetDoctor.examples.col_rename", { col: c + 1, before: JSON.stringify(raw), after: JSON.stringify(flattened) }));
        }

        if (hasSpecial) {
            var sanitizedPreview = flattened.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || ("Column_" + (c + 1));
            specialCharCols.push(flattened);
            pushExample(specialExamples, JSON.stringify(flattened) + " -> " + sanitizedPreview);
        }

        canonicalForDupDetect[c] = isBlank ? "" : (opts.sanitize_header_chars ? (flattened.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || ("Column_" + (c + 1))) : flattened);

        var next = raw;
        if (opts.fix_headers) {
            next = isBlank ? ("Column_" + (c + 1)) : flattened;
        }
        if (opts.sanitize_header_chars) {
            var srcForSanitize = opts.fix_headers ? next : flattened;
            var sanitized = srcForSanitize.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
            next = sanitized || ("Column_" + (c + 1));
        }
        baseNames[c] = next;
    }

    // Detect duplicate non-blank headers
    var detectSeen = Object.create(null);
    for (var d = 0; d < count; d++) {
        var key = canonicalForDupDetect[d];
        if (!key) {
            continue;
        }
        detectSeen[key] = (detectSeen[key] || 0) + 1;
        if (detectSeen[key] >= 2) {
            pushUniqueBounded(duplicateCols, key, 25);
            pushExample(dupExamples, tKey("utils.datasetDoctor.examples.col_rename", { col: d + 1, before: JSON.stringify(key), after: JSON.stringify(key + "_" + detectSeen[key]) }));
        }
    }

    // Apply deduplication when fix_headers is enabled (also ensure uniqueness after sanitize_header_chars)
    var used = Object.create(null);
    for (var i = 0; i < count; i++) {
        var candidate = baseNames[i];
        if (opts.fix_headers || opts.sanitize_header_chars) {
            var finalName = candidate;
            if (used[finalName]) {
                var suffix = 2;
                while (used[candidate + "_" + suffix]) {
                    suffix++;
                }
                finalName = candidate + "_" + suffix;
            }
            used[finalName] = true;
            cleaned[i] = finalName;
        } else {
            cleaned[i] = candidate;
        }
        if (cleaned[i] !== String(rawHeaders[i] === null || typeof rawHeaders[i] === "undefined" ? "" : rawHeaders[i])) {
            headerRenamedCount++;
        }
    }

    return {
        cleaned: cleaned,
        headerRenamedCount: headerRenamedCount,
        blankCols: blankCols,
        blankExamples: blankExamples,
        whitespaceCols: whitespaceCols,
        wsExamples: wsExamples,
        specialCharCols: specialCharCols,
        specialExamples: specialExamples,
        duplicateCols: duplicateCols,
        dupExamples: dupExamples
    };
}

function findAssayPreset(key) {
    for (var i = 0; i < ASSAY_PRESETS.length; i++) {
        if (ASSAY_PRESETS[i].key === key) {
            return Object.assign({}, ASSAY_PRESETS[i], {
                methods: ASSAY_PRESETS[i].methods.slice()
            });
        }
    }
    return null;
}

function sortByPreprocessOrder(methods) {
    return methods.slice().sort(function(a, b) {
        var ia = PREPROCESS_ORDER.indexOf(a);
        var ib = PREPROCESS_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
}

function buildMlRecommendations(colMeta, colPostStats, colDiagList, keptColIndices, rowCompSums, nOut, pOut, hadAnyCensored) {
    var methods = [];
    var reasons = [];
    var notes = [];

    function addMethod(name, reason, severity) {
        if (methods.indexOf(name) === -1) {
            methods.push(name);
            reasons.push({ method: name, reason: reason, severity: severity || "info" });
        }
    }

    var zvCols = [];
    var nzvCols = [];
    var numericColCount = 0;
    var numericNaTotal = 0;
    var numericCellTotal = 0;
    var cytofMarkerHits = 0;
    var overallNumMax = null;
    var overallNumMin = null;
    var highDynamicCols = [];
    var absSkewList = [];
    var posSdList = [];
    var allNonNegativeNumeric = true;
    var compositionalEligibleCols = 0;
    var rareClassNotes = [];
    var imbalanceNotes = [];

    for (var i = 0; i < keptColIndices.length; i++) {
        var c = keptColIndices[i];
        var diag = colDiagList[c];
        var post = colPostStats[c];
        var colLabel = diag.cleanedName || ("Column_" + (c + 1));

        if (post.validCount === 0 || diag.uniqueCount <= 1) {
            zvCols.push(colLabel);
        } else if (post.validCount >= 10 && diag.uniqueCount / post.validCount <= 0.10 && post.topCount / post.validCount >= 0.95) {
            nzvCols.push(colLabel);
        }

        if (diag.cleanedType === "numeric") {
            numericColCount++;
            numericNaTotal += diag.naAfter;
            numericCellTotal += nOut;
            if (CYTOF_MARKER_RE.test(colLabel)) {
                cytofMarkerHits++;
            }
            if (post.summary.max !== null && (overallNumMax === null || post.summary.max > overallNumMax)) {
                overallNumMax = post.summary.max;
            }
            if (post.summary.min !== null && (overallNumMin === null || post.summary.min < overallNumMin)) {
                overallNumMin = post.summary.min;
            }
            if (post.summary.min !== null && post.summary.min < 0) {
                allNonNegativeNumeric = false;
            } else if (post.validCount > 0) {
                compositionalEligibleCols++;
            }
            if (post.summary.min !== null && post.summary.min >= 0 && post.summary.minPos !== null && post.summary.minPos > 0) {
                if (post.summary.max / post.summary.minPos > 1000) {
                    highDynamicCols.push(colLabel);
                }
            }
            if (post.validCount >= 5 && post.summary.sd !== null && post.summary.sd > 0) {
                absSkewList.push(Math.abs(post.summary.skewness || 0));
                posSdList.push(post.summary.sd);
            }
        } else if (diag.cleanedType === "categorical" || diag.cleanedType === "boolean") {
            if (diag.uniqueCount >= 2 && diag.uniqueCount <= 10 && diag.uniqueCount < post.validCount && !SAMPLE_ID_HEADER_RE.test(colLabel)) {
                var minClassCount = null;
                var minClassName = "";
                var maxClassCount = 0;
                var maxClassName = "";
                var valKeys = Object.keys(post.valueCounts);
                for (var vk = 0; vk < valKeys.length; vk++) {
                    var label = valKeys[vk];
                    var cnt = post.valueCounts[label];
                    if (minClassCount === null || cnt < minClassCount) {
                        minClassCount = cnt;
                        minClassName = label;
                    }
                    if (cnt > maxClassCount) {
                        maxClassCount = cnt;
                        maxClassName = label;
                    }
                }
                if (minClassCount !== null && minClassCount < 5 && rareClassNotes.length < 3) {
                    rareClassNotes.push({
                        type: "rare_class",
                        severity: "warning",
                        column: colLabel,
                        message: tcKey("utils.datasetDoctor.ml.note_rare_class", minClassCount, { column: colLabel, label: minClassName, count: minClassCount })
                    });
                }
                if (minClassCount !== null && minClassCount > 0) {
                    var ratio = maxClassCount / minClassCount;
                    var roundedRatio = Math.round(ratio * 10) / 10;
                    if (ratio > 10 && imbalanceNotes.length < 3) {
                        imbalanceNotes.push({
                            type: "severe_imbalance",
                            severity: "warning",
                            column: colLabel,
                            ratio: roundedRatio,
                            message: tKey("utils.datasetDoctor.ml.note_severe_imbalance", { column: colLabel, majority: maxClassName, minority: minClassName, ratio: roundedRatio })
                        });
                    } else if (ratio > 3 && imbalanceNotes.length < 3) {
                        imbalanceNotes.push({
                            type: "class_imbalance",
                            severity: "info",
                            column: colLabel,
                            ratio: roundedRatio,
                            message: tKey("utils.datasetDoctor.ml.note_class_imbalance", { column: colLabel, majority: maxClassName, minority: minClassName, ratio: roundedRatio })
                        });
                    }
                }
            }
        }
    }

    var suggestedPreset = null;
    var isCytof = cytofMarkerHits >= 3 && overallNumMax !== null && overallNumMax > 200 && overallNumMin !== null && overallNumMin < 0 && overallNumMin > -50;
    var isCompositional = false;
    if (!isCytof && compositionalEligibleCols >= 4 && allNonNegativeNumeric && rowCompSums.count >= 2) {
        var unitFrac = rowCompSums.nearOne / rowCompSums.count;
        var pctFrac = rowCompSums.nearHundred / rowCompSums.count;
        isCompositional = unitFrac >= 0.80 || pctFrac >= 0.80;
    }

    var medianAbsSkew = null;
    if (absSkewList.length > 0) {
        absSkewList.sort(function(a, b) { return a - b; });
        medianAbsSkew = roundMetric(computeQuantile(absSkewList, 0.5));
    }

    var sdRatio = null;
    if (posSdList.length >= 2) {
        posSdList.sort(function(a, b) { return a - b; });
        sdRatio = roundMetric(posSdList[posSdList.length - 1] / posSdList[0]);
    }

    var overallNaPct = numericCellTotal > 0 ? Math.round((numericNaTotal / numericCellTotal) * 1000) / 10 : 0;

    if (isCytof) {
        addMethod("asinh5", tKey("utils.datasetDoctor.ml.asinh5_reason", { count: cytofMarkerHits }), "info");
        suggestedPreset = findAssayPreset("cytof");
    } else if (isCompositional) {
        addMethod("clr", tKey("utils.datasetDoctor.ml.clr_reason", { count: compositionalEligibleCols }), "info");
        suggestedPreset = findAssayPreset("compositional");
    } else if (hadAnyCensored || highDynamicCols.length > 0) {
        var logReason = hadAnyCensored
            ? tKey("utils.datasetDoctor.ml.log2_lod_censored")
            : tcKey("utils.datasetDoctor.ml.log2_lod_range", highDynamicCols.length, { count: highDynamicCols.length, examples: highDynamicCols.slice(0, 3).join(", ") });
        addMethod("log2_lod", logReason, "info");
        suggestedPreset = findAssayPreset("cytokine");
    } else if (medianAbsSkew !== null && medianAbsSkew > 2) {
        addMethod("YeoJohnson", tKey("utils.datasetDoctor.ml.yeo_johnson_reason", { skew: medianAbsSkew }), "info");
    }

    if (zvCols.length > 0) {
        addMethod("zv", tcKey("utils.datasetDoctor.ml.zv_reason", zvCols.length, { count: zvCols.length, examples: zvCols.slice(0, 3).join(", ") }), "warning");
    }
    if (nzvCols.length > 0) {
        addMethod("nzv", tcKey("utils.datasetDoctor.ml.nzv_reason", nzvCols.length, { count: nzvCols.length }), "info");
    }

    if (numericNaTotal > 0) {
        if (overallNaPct <= 15 && numericColCount >= 5) {
            addMethod("knnImpute", tKey("utils.datasetDoctor.ml.knn_impute_reason", { pct: overallNaPct, cols: numericColCount }), "info");
        } else {
            addMethod("medianImpute", tKey("utils.datasetDoctor.ml.median_impute_reason", { pct: overallNaPct }), "info");
        }
    }

    if (sdRatio !== null && sdRatio > 10) {
        var scaleSev = sdRatio > 100 ? "warning" : "info";
        var scalePrefix = sdRatio > 100
            ? tKey("utils.datasetDoctor.ml.scale_large")
            : tKey("utils.datasetDoctor.ml.scale_moderate");
        addMethod("center", tKey("utils.datasetDoctor.ml.center_reason", { prefix: scalePrefix, ratio: sdRatio }), scaleSev);
        addMethod("scale", tKey("utils.datasetDoctor.ml.scale_reason", { prefix: scalePrefix, ratio: sdRatio }), scaleSev);
    }

    if (!suggestedPreset && methods.indexOf("center") !== -1) {
        suggestedPreset = findAssayPreset("standard");
    }

    if (nOut > 0 && nOut < 20) {
        notes.push({
            type: "small_sample_size",
            severity: "warning",
            message: tKey("utils.datasetDoctor.ml.note_small_sample_size", { n: nOut })
        });
    }
    if (nOut > 0 && pOut > 5 * nOut) {
        notes.push({
            type: "high_dimensional",
            severity: "info",
            message: tKey("utils.datasetDoctor.ml.note_high_dimensional", { p: pOut, threshold: 5 * nOut })
        });
    }
    for (var rn = 0; rn < rareClassNotes.length; rn++) {
        notes.push(rareClassNotes[rn]);
    }
    for (var im = 0; im < imbalanceNotes.length; im++) {
        notes.push(imbalanceNotes[im]);
    }

    var sortedMethods = sortByPreprocessOrder(methods);
    reasons.sort(function(a, b) {
        return sortedMethods.indexOf(a.method) - sortedMethods.indexOf(b.method);
    });

    return {
        methods: sortedMethods,
        reasons: reasons,
        notes: notes,
        suggestedPreset: suggestedPreset,
        availablePresets: ASSAY_PRESETS.map(function(p) {
            return { key: p.key, label: p.label, tooltip: p.tooltip, methods: p.methods.slice() };
        }),
        summaryStats: {
            n: nOut,
            p: pOut,
            numericCols: numericColCount,
            overallNaPct: overallNaPct,
            medianAbsSkew: medianAbsSkew,
            sdRatio: sdRatio
        }
    };
}

function transposeMatrix(headers, rows, opts) {
    var colCount = headers.length;
    var rowCount = rows.length + 1;
    if (colCount === 0 || rowCount === 0) {
        return { headers: [], rows: [] };
    }
    var newHeaders = new Array(rowCount);
    var used = Object.create(null);
    for (var r = 0; r < rowCount; r++) {
        var rawName = r === 0 ? headers[0] : (rows[r - 1].length > 0 ? rows[r - 1][0] : "");
        var name = cleanWhitespaceString(rawName === null || typeof rawName === "undefined" ? "" : String(rawName));
        if (!name) {
            name = r === 0 ? "Sample_ID" : ("Column_" + (r + 1));
        }
        if (opts.sanitize_header_chars) {
            name = name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || ("Column_" + (r + 1));
        }
        if (opts.fix_headers || opts.sanitize_header_chars) {
            var unique = name;
            if (used[unique]) {
                var suffix = 2;
                while (used[name + "_" + suffix]) {
                    suffix++;
                }
                unique = name + "_" + suffix;
            }
            used[unique] = true;
            name = unique;
        }
        newHeaders[r] = name;
    }

    var newRows = new Array(Math.max(0, colCount - 1));
    for (var c = 1; c < colCount; c++) {
        var tRow = new Array(rowCount);
        tRow[0] = headers[c] === null || typeof headers[c] === "undefined" ? "" : String(headers[c]);
        for (var rr = 0; rr < rows.length; rr++) {
            var srcRow = rows[rr];
            tRow[rr + 1] = c < srcRow.length && srcRow[c] !== null && typeof srcRow[c] !== "undefined" ? String(srcRow[c]) : "NA";
        }
        newRows[c - 1] = tRow;
    }

    return { headers: newHeaders, rows: newRows };
}

function buildTransposedPreview(headers, rows, opts, totalRowsBefore, totalColsBefore, totalRowsAfter, totalColsAfter) {
    var colLimit = Math.min(headers.length, PREVIEW_MAX_ROWS + 1);
    var rowLimit = Math.min(rows.length + 1, PREVIEW_MAX_COLS);
    var subHeaders = headers.slice(0, colLimit);
    var subRows = rows.slice(0, Math.max(0, rowLimit - 1));
    var transposed = transposeMatrix(subHeaders, subRows, opts);

    var previewCols = [];
    for (var c = 0; c < transposed.headers.length; c++) {
        previewCols.push({
            index: c,
            originalName: transposed.headers[c],
            cleanedName: transposed.headers[c],
            headerChanged: true,
            dropped: false,
            dropReason: "",
            rawType: "categorical",
            cleanedType: c === 0 ? "categorical" : "numeric",
            rescuedNumeric: false
        });
    }

    var previewRows = [];
    for (var r = 0; r < transposed.rows.length; r++) {
        var tRow = transposed.rows[r];
        var cells = new Array(tRow.length);
        for (var cc = 0; cc < tRow.length; cc++) {
            cells[cc] = {
                colIndex: cc,
                before: "",
                after: tRow[cc],
                kind: tRow[cc] === "NA" ? "na" : "changed",
                reason: "transposed"
            };
        }
        previewRows.push({
            rowIndex: r,
            sourceRowNumber: r + 1,
            fileLineNumber: r + 2,
            dropped: false,
            dropReason: "",
            hasChanges: true,
            cells: cells
        });
    }

    return {
        transposed: true,
        totalRowsBefore: totalRowsBefore,
        totalRowsAfter: totalRowsAfter,
        totalColsBefore: totalColsBefore,
        totalColsAfter: totalColsAfter,
        shownRows: previewRows.length,
        shownCols: previewCols.length,
        changedRowCount: totalRowsAfter,
        columns: previewCols,
        rows: previewRows
    };
}

function runDoctorPipeline(rawState, rawOptions, collectFullOutput) {
    var opts = normalizeDoctorOptions(rawOptions);
    var state = rawState;

    // Re-parse delimited text or re-slice Excel grid whenever delimiter / skip_rows override changes
    if (state.sourceKind === "delimited" && typeof state.rawText === "string") {
        var desiredDelim = opts.delimiter === "auto" ? (state.detectedDelimiter || ",") : opts.delimiter;
        var desiredSkip = opts.skip_rows !== null ? opts.skip_rows : (state.detectedSkipRows || 0);
        if (desiredDelim !== state.delimiter || desiredSkip !== state.skipRows) {
            var dialect = detectDialectAndPreamble(state.rawText, opts);
            var reparsed = parseDelimited(state.rawText, dialect.delimiter, dialect.skipRows, state.isSampled ? SAMPLE_PARSE_MAX_ROWS : 0);
            state = Object.assign({}, state, {
                sepDirective: dialect.sepDirective,
                detectedDelimiter: dialect.detectedDelimiter,
                detectedSkipRows: dialect.detectedSkipRows,
                delimiter: dialect.delimiter,
                skipRows: dialect.skipRows,
                dialectScores: dialect.scores,
                headers: reparsed.headers,
                rows: reparsed.rows,
                unclosedQuoteLine: reparsed.unclosedQuoteLine,
                totalRawLines: reparsed.totalRawLines,
                truncated: reparsed.truncated || state.isSampled
            });
        }
    } else if (state.sourceKind === "excel" && Array.isArray(state.rawGrid)) {
        var targetSkip = opts.skip_rows !== null ? opts.skip_rows : (state.detectedSkipRows || 0);
        if (targetSkip !== state.skipRows) {
            var nextHeaders = state.rawGrid.length > targetSkip ? state.rawGrid[targetSkip].slice() : [];
            var nextRows = state.rawGrid.length > targetSkip + 1 ? state.rawGrid.slice(targetSkip + 1) : [];
            state = Object.assign({}, state, {
                skipRows: targetSkip,
                headers: nextHeaders,
                rows: nextRows
            });
        }
    }

    var rawHeaders = Array.isArray(state.headers) ? state.headers : [];
    var rawRows = Array.isArray(state.rows) ? state.rows : [];
    var colCount = rawHeaders.length;
    var rowCount = rawRows.length;
    var skipOffset = state.skipRows || 0;

    var customNaSet = makeLookupSet(opts.custom_na_tokens.map(function(t) { return t.toLowerCase(); }));
    var activeSentinelValues = Object.create(null);
    var activeSentinelNums = [];
    for (var sv = 0; sv < opts.sentinel_values.length; sv++) {
        var sStr = opts.sentinel_values[sv].trim();
        if (sStr) {
            activeSentinelValues[sStr] = true;
            var sNum = Number(sStr);
            if (isFinite(sNum) && !isNaN(sNum)) {
                activeSentinelNums.push(sNum);
            }
        }
    }

    var headerPlan = buildHeaderPlan(rawHeaders, opts);

    // Track empty rows and ragged rows
    var isRowEmpty = new Array(rowCount);
    var emptyRowCount = 0;
    var emptyRowExamples = [];
    var nonEmptyRowCount = 0;
    var raggedShortCount = 0;
    var raggedLongEmptyCount = 0;
    var raggedFixExamples = [];
    var raggedOverflowCount = 0;
    var raggedOverflowExamples = [];

    for (var r = 0; r < rowCount; r++) {
        var row = Array.isArray(rawRows[r]) ? rawRows[r] : [];
        var allBlank = true;
        for (var c = 0; c < row.length; c++) {
            var cellRaw = row[c] === null || typeof row[c] === "undefined" ? "" : String(row[c]);
            if (cleanWhitespaceString(cellRaw) !== "") {
                allBlank = false;
                break;
            }
        }
        isRowEmpty[r] = allBlank;
        if (allBlank) {
            emptyRowCount++;
            pushExample(emptyRowExamples, tKey("utils.datasetDoctor.examples.row_blank", { row: r + 1, line: skipOffset + r + 2 }));
            continue;
        }
        nonEmptyRowCount++;
        if (colCount > 0 && row.length < colCount) {
            raggedShortCount++;
            pushExample(raggedFixExamples, tKey("utils.datasetDoctor.examples.row_short", { row: r + 1, line: skipOffset + r + 2, actual: row.length, expected: colCount }));
        } else if (colCount > 0 && row.length > colCount) {
            var hasOverflowContent = false;
            var overflowVals = [];
            for (var oc = colCount; oc < row.length; oc++) {
                var ov = cleanWhitespaceString(row[oc] === null || typeof row[oc] === "undefined" ? "" : String(row[oc]));
                if (ov !== "") {
                    hasOverflowContent = true;
                    if (overflowVals.length < 3) {
                        overflowVals.push(JSON.stringify(ov));
                    }
                }
            }
            if (hasOverflowContent) {
                raggedOverflowCount++;
                pushExample(raggedOverflowExamples, tKey("utils.datasetDoctor.examples.row_overflow", { row: r + 1, line: skipOffset + r + 2, actual: row.length, extra: overflowVals.join(", ") }));
            } else {
                var trailingCount = row.length - colCount;
                raggedLongEmptyCount++;
                pushExample(raggedFixExamples, tcKey("utils.datasetDoctor.examples.row_trailing_blank", trailingCount, { row: r + 1, line: skipOffset + r + 2, count: trailingCount }));
            }
        }
    }

    // Pass 1: per-column European decimal inference, numeric context, units, booleans, emptiness
    var colMeta = new Array(colCount);
    for (var ci = 0; ci < colCount; ci++) {
        colMeta[ci] = {
            index: ci,
            name: headerPlan.cleaned[ci] || ("Column_" + (ci + 1)),
            rawNonEmpty: 0,
            unambigEuCount: 0,
            dotDecimalCount: 0,
            isEuropean: false,
            rawAllPlainOrNA: true,
            rawPlainNumericCount: 0,
            rawBoolCount: 0,
            rawBoolFamilies: Object.create(null),
            numericLike: 0,
            remainingDenom: 0,
            unitCounts: Object.create(null),
            unitDisplay: Object.create(null),
            unitTotal: 0,
            strictCensoredCount: 0,
            boundCensoredCount: 0,
            isNumericContext: false,
            isCensoredContext: false,
            isMixedBoolean: false,
            extractedUnit: null,
            extractedUnitKey: null,
            isEmptyCol: false,
            sentinelOtherVals: [],
            sentinelHits: Object.create(null),
            sentinelExamples: Object.create(null),
            detectedSentinels: [],
            foldGroups: Object.create(null),
            foldGroupCount: 0,
            labelFoldToCanonical: Object.create(null),
            labelMergeMap: {},
            uniqueTrimmedSample: Object.create(null),
            uniqueTrimmedCount: 0
        };
    }

    // Sub-pass 1a: detect unambiguous EU decimal commas vs dot decimals per column
    for (var r1 = 0; r1 < rowCount; r1++) {
        if (isRowEmpty[r1]) {
            continue;
        }
        var row1 = Array.isArray(rawRows[r1]) ? rawRows[r1] : [];
        for (var c1 = 0; c1 < colCount; c1++) {
            if (c1 >= row1.length) {
                continue;
            }
            var raw1 = row1[c1] === null || typeof row1[c1] === "undefined" ? "" : String(row1[c1]);
            var t1 = cleanWhitespaceString(raw1);
            if (!t1) {
                continue;
            }
            var m1 = colMeta[c1];
            m1.rawNonEmpty++;
            if (isUnambiguousEuDecimal(t1)) {
                m1.unambigEuCount++;
            } else if (hasDecimalDotNumber(t1)) {
                m1.dotDecimalCount++;
            }
        }
    }

    for (var ce = 0; ce < colCount; ce++) {
        var me = colMeta[ce];
        me.isEuropean = me.unambigEuCount > 0 && me.dotDecimalCount === 0;
        me.isEmptyCol = nonEmptyRowCount > 0 && me.rawNonEmpty === 0;
    }

    // Sub-pass 1b: classify tokens per column to resolve numeric context, units, booleans
    for (var r2 = 0; r2 < rowCount; r2++) {
        if (isRowEmpty[r2]) {
            continue;
        }
        var row2 = Array.isArray(rawRows[r2]) ? rawRows[r2] : [];
        for (var c2 = 0; c2 < colCount; c2++) {
            if (c2 >= row2.length) {
                continue;
            }
            var raw2 = row2[c2] === null || typeof row2[c2] === "undefined" ? "" : String(row2[c2]);
            var t2 = cleanWhitespaceString(raw2);
            if (!t2) {
                continue;
            }
            var m2 = colMeta[c2];
            if (c2 === 0 && m2.uniqueTrimmedCount <= nonEmptyRowCount) {
                if (!m2.uniqueTrimmedSample[t2]) {
                    m2.uniqueTrimmedSample[t2] = true;
                    m2.uniqueTrimmedCount++;
                }
            }
            if (isPlainFiniteNumber(t2)) {
                m2.rawPlainNumericCount++;
            } else if (t2 !== "NA") {
                m2.rawAllPlainOrNA = false;
            }
            var lower2 = t2.toLowerCase();
            if (UNAMBIGUOUS_NA_TOKENS[lower2] || customNaSet[lower2]) {
                continue;
            }
            var bInfo = BOOLEAN_TOKEN_MAP[lower2];
            if (bInfo) {
                m2.rawBoolCount++;
                m2.rawBoolFamilies[bInfo.family] = true;
            }
            if (NUMERIC_ONLY_NA_TOKENS[lower2]) {
                continue;
            }
            m2.remainingDenom++;
            if (INFINITY_TOKENS[lower2]) {
                m2.numericLike++;
                continue;
            }
            var numParsed = classifyFormattedNumber(t2, m2.isEuropean);
            if (numParsed) {
                m2.numericLike++;
                continue;
            }
            var unitParsed = parseUnitToken(t2, m2.isEuropean);
            if (unitParsed) {
                m2.numericLike++;
                m2.unitTotal++;
                m2.unitCounts[unitParsed.unitKey] = (m2.unitCounts[unitParsed.unitKey] || 0) + 1;
                if (!m2.unitDisplay[unitParsed.unitKey]) {
                    m2.unitDisplay[unitParsed.unitKey] = unitParsed.unit;
                }
                continue;
            }
            var censParsed = parseCensoredToken(t2, m2.isEuropean, false);
            if (censParsed) {
                m2.numericLike++;
                if (censParsed.symbolic) {
                    m2.strictCensoredCount++;
                } else {
                    m2.boundCensoredCount++;
                }
                continue;
            }
        }
    }

    for (var cc = 0; cc < colCount; cc++) {
        var mc = colMeta[cc];
        var boolFamilyCount = Object.keys(mc.rawBoolFamilies).length;
        var postUnambigCount = mc.remainingDenom;
        if (mc.rawBoolCount >= 2 && boolFamilyCount >= 2 && mc.rawBoolCount === postUnambigCount) {
            mc.isMixedBoolean = true;
        }
        if (!mc.isMixedBoolean && mc.remainingDenom > 0 && mc.numericLike / mc.remainingDenom >= 0.60) {
            mc.isNumericContext = true;
        }
        if (mc.isNumericContext && mc.remainingDenom > 0 && mc.numericLike / mc.remainingDenom >= 0.70) {
            if (mc.unitTotal >= 2 || (mc.unitTotal === 1 && mc.remainingDenom === 1)) {
                var uKeys = Object.keys(mc.unitCounts);
                var domKey = uKeys[0];
                var domCnt = mc.unitCounts[domKey];
                for (var uk = 1; uk < uKeys.length; uk++) {
                    if (mc.unitCounts[uKeys[uk]] > domCnt) {
                        domKey = uKeys[uk];
                        domCnt = mc.unitCounts[uKeys[uk]];
                    }
                }
                if (domCnt / mc.unitTotal >= 0.70) {
                    mc.extractedUnitKey = domKey;
                    mc.extractedUnit = mc.unitDisplay[domKey];
                }
            }
        }
        var hasCensoredSeed = mc.boundCensoredCount > 0 || mc.strictCensoredCount > 0;
        mc.isCensoredContext = mc.isNumericContext || (hasCensoredSeed && mc.remainingDenom > 0 && mc.numericLike / mc.remainingDenom >= 0.40);
    }

    // Sub-pass 1c: collect sentinel candidates (numeric columns) and label variants (non-numeric columns)
    var sentinelNumMap = Object.create(null);
    for (var sc = 0; sc < SENTINEL_CANDIDATES.length; sc++) {
        sentinelNumMap[String(SENTINEL_CANDIDATES[sc].value)] = SENTINEL_CANDIDATES[sc].label;
    }

    for (var r3 = 0; r3 < rowCount; r3++) {
        if (isRowEmpty[r3]) {
            continue;
        }
        var row3 = Array.isArray(rawRows[r3]) ? rawRows[r3] : [];
        for (var c3 = 0; c3 < colCount; c3++) {
            if (c3 >= row3.length) {
                continue;
            }
            var mc3 = colMeta[c3];
            if (mc3.isEmptyCol) {
                continue;
            }
            var raw3 = row3[c3] === null || typeof row3[c3] === "undefined" ? "" : String(row3[c3]);
            var t3 = cleanWhitespaceString(raw3);
            if (!t3) {
                continue;
            }
            var lower3 = t3.toLowerCase();
            if (UNAMBIGUOUS_NA_TOKENS[lower3] || customNaSet[lower3]) {
                continue;
            }
            if (mc3.isNumericContext) {
                if (NUMERIC_ONLY_NA_TOKENS[lower3] || INFINITY_TOKENS[lower3]) {
                    continue;
                }
                var np3 = classifyFormattedNumber(t3, mc3.isEuropean);
                if (!np3) {
                    continue;
                }
                var candLabel = sentinelNumMap[String(np3.value)];
                if (candLabel) {
                    mc3.sentinelHits[candLabel] = (mc3.sentinelHits[candLabel] || 0) + 1;
                    if (!mc3.sentinelExamples[candLabel]) {
                        mc3.sentinelExamples[candLabel] = tKey("utils.datasetDoctor.examples.row_col_val", { row: r3 + 1, column: mc3.name, value: t3 });
                    }
                } else {
                    mc3.sentinelOtherVals.push(np3.value);
                }
            } else if (mc3.foldGroupCount <= 52) {
                var foldKey = t3.replace(/\s+/g, " ").toLowerCase();
                if (!mc3.foldGroups[foldKey]) {
                    mc3.foldGroups[foldKey] = Object.create(null);
                    mc3.foldGroupCount++;
                }
                mc3.foldGroups[foldKey][t3] = (mc3.foldGroups[foldKey][t3] || 0) + 1;
            }
        }
    }

    var globalSentinels = Object.create(null);
    var labelVariantDetailMap = [];
    var labelVariantCols = [];
    var labelVariantExamples = [];
    var labelVariantCellCount = 0;

    for (var cs = 0; cs < colCount; cs++) {
        var mcs = colMeta[cs];
        if (mcs.isNumericContext && mcs.sentinelOtherVals.length >= 6) {
            var hitLabels = Object.keys(mcs.sentinelHits);
            if (hitLabels.length > 0) {
                var sortedOthers = mcs.sentinelOtherVals.slice().sort(function(a, b) { return a - b; });
                var q1 = computeQuantile(sortedOthers, 0.25);
                var q3 = computeQuantile(sortedOthers, 0.75);
                var iqr = q3 - q1;
                var minOther = sortedOthers[0];
                var maxOther = sortedOthers[sortedOthers.length - 1];
                for (var hi = 0; hi < hitLabels.length; hi++) {
                    var hLabel = hitLabels[hi];
                    var hNum = Number(hLabel);
                    var oppositeSign = (hNum < 0 && minOther >= 0) || (hNum > 0 && maxOther <= 0);
                    var outsideIqr = iqr > 0
                        ? (hNum < q1 - 5 * iqr || hNum > q3 + 5 * iqr)
                        : (hNum !== q1 && Math.abs(hNum - q1) > Math.max(50, Math.abs(q1) * 5));
                    if (oppositeSign || outsideIqr) {
                        mcs.detectedSentinels.push(hLabel);
                        if (!globalSentinels[hLabel]) {
                            globalSentinels[hLabel] = {
                                value: hLabel,
                                count: 0,
                                columns: [],
                                selected: Boolean(activeSentinelValues[hLabel]),
                                examples: []
                            };
                        }
                        globalSentinels[hLabel].count += mcs.sentinelHits[hLabel];
                        pushUniqueBounded(globalSentinels[hLabel].columns, mcs.name, 15);
                        if (mcs.sentinelExamples[hLabel]) {
                            pushExample(globalSentinels[hLabel].examples, mcs.sentinelExamples[hLabel]);
                        }
                    }
                }
            }
        }
        // Release scratch sentinel values array
        mcs.sentinelOtherVals = null;

        if (!mcs.isNumericContext && mcs.foldGroupCount >= 2 && mcs.foldGroupCount <= 50) {
            var fKeys = Object.keys(mcs.foldGroups);
            for (var fi = 0; fi < fKeys.length; fi++) {
                var fk = fKeys[fi];
                var variants = mcs.foldGroups[fk];
                var vKeys = Object.keys(variants);
                if (vKeys.length >= 2) {
                    var canonical = chooseModalVariant(variants);
                    mcs.labelFoldToCanonical[fk] = canonical;
                    for (var vi = 0; vi < vKeys.length; vi++) {
                        var variant = vKeys[vi];
                        if (variant !== canonical) {
                            var vCnt = variants[variant];
                            mcs.labelMergeMap[variant] = canonical;
                            labelVariantCellCount += vCnt;
                            pushUniqueBounded(labelVariantCols, mcs.name, 20);
                            labelVariantDetailMap.push({
                                column: mcs.name,
                                from: variant,
                                to: canonical,
                                count: vCnt
                            });
                            pushExample(labelVariantExamples, tKey("utils.datasetDoctor.examples.label_variant", { column: mcs.name, variant: JSON.stringify(variant), canonical: JSON.stringify(canonical), count: vCnt }));
                        }
                    }
                }
            }
        }
        mcs.foldGroups = null;
    }

    // Check Excel date-mangled gene symbols in headers and column 0 (advisory only)
    var excelDateGenes = [];
    var excelDateGeneSeen = Object.create(null);
    var excelDateGeneCount = 0;
    for (var gh = 0; gh < colCount; gh++) {
        var ghVal = cleanWhitespaceString(rawHeaders[gh] === null || typeof rawHeaders[gh] === "undefined" ? "" : String(rawHeaders[gh]));
        if (ghVal && EXCEL_DATE_GENE_RE.test(ghVal)) {
            excelDateGeneCount++;
            if (!excelDateGeneSeen["H:" + ghVal]) {
                excelDateGeneSeen["H:" + ghVal] = true;
                pushExample(excelDateGenes, tKey("utils.datasetDoctor.examples.header_col", { col: gh + 1, value: JSON.stringify(ghVal) }));
            }
        }
    }
    if (colCount > 0) {
        for (var gr = 0; gr < rowCount; gr++) {
            if (isRowEmpty[gr]) {
                continue;
            }
            var gRow = rawRows[gr];
            var gVal = gRow && gRow.length > 0 && gRow[0] !== null && typeof gRow[0] !== "undefined" ? cleanWhitespaceString(String(gRow[0])) : "";
            if (gVal && EXCEL_DATE_GENE_RE.test(gVal)) {
                excelDateGeneCount++;
                if (!excelDateGeneSeen["R:" + gVal]) {
                    excelDateGeneSeen["R:" + gVal] = true;
                    pushExample(excelDateGenes, tKey("utils.datasetDoctor.examples.row_col_val", { row: gr + 1, column: colMeta[0].name, value: JSON.stringify(gVal) }));
                }
            }
        }
    }

    // Pass 2: transform every cell, collect issue diagnostics, counts, duplicate rows, and 50x40 preview
    var missingTokenMap = Object.create(null);
    function recordMissingToken(displayToken, category, colName, willConvert) {
        var key = category + "::" + displayToken.toLowerCase();
        if (!missingTokenMap[key]) {
            missingTokenMap[key] = {
                token: displayToken,
                count: 0,
                category: category,
                columns: [],
                willConvert: willConvert
            };
        }
        missingTokenMap[key].count++;
        pushUniqueBounded(missingTokenMap[key].columns, colName, 12);
    }

    var detectCounts = {
        disguisedNa: 0,
        customNa: 0,
        inf: 0,
        decimalComma: 0,
        thousands: 0,
        units: 0,
        censored: 0,
        mixedNumeric: 0,
        sentinels: 0,
        booleans: 0,
        whitespace: 0
    };
    var detectCols = {
        disguisedNa: [],
        inf: [],
        decimalComma: [],
        thousands: [],
        units: [],
        censored: [],
        mixedNumeric: [],
        booleans: [],
        whitespace: []
    };
    var detectExamples = {
        disguisedNa: [],
        inf: [],
        decimalComma: [],
        thousands: [],
        units: [],
        censored: [],
        mixedNumeric: [],
        booleans: [],
        whitespace: []
    };

    var summary = {
        na_tokens_replaced: 0,
        custom_na_replaced: 0,
        inf_replaced: 0,
        decimal_commas_fixed: 0,
        thousands_stripped: 0,
        units_stripped: 0,
        censored_transformed: 0,
        mixed_coerced: 0,
        sentinels_replaced: 0,
        labels_merged: 0,
        booleans_standardized: 0,
        whitespace_trimmed: 0,
        headers_renamed: headerPlan.headerRenamedCount,
        empty_rows_dropped: opts.drop_empty_rows ? emptyRowCount : 0,
        empty_cols_dropped: 0,
        ragged_rows_fixed: opts.fix_ragged_rows ? (raggedShortCount + raggedLongEmptyCount) : 0,
        duplicates_removed: 0,
        constant_cols_dropped: 0,
        high_na_cols_dropped: 0,
        transposed: false,
        total_cells_changed: 0,
        rows_in: rowCount,
        cols_in: colCount,
        rows_out: 0,
        cols_out: 0,
        extracted_units: {},
        label_merge_map: {}
    };

    var colTrack = new Array(colCount);
    for (var ct = 0; ct < colCount; ct++) {
        colTrack[ct] = {
            naBefore: 0,
            naAfter: 0,
            hasDisguisedNa: false,
            hasInf: false,
            hasDecimalComma: false,
            hasThousands: false,
            hasCensored: false,
            hasMixedNumeric: false,
            hasWhitespace: false,
            validCount: 0,
            allAfterNumeric: true,
            afterBoolFamilies: Object.create(null),
            afterBoolCount: 0,
            numVals: [],
            valueCounts: Object.create(null),
            uniqueCount: 0,
            topCount: 0,
            duplicateIds: []
        };
    }

    var seenRowHashes = Object.create(null);
    var duplicateRowCount = 0;
    var duplicateRowExamples = [];
    var isRowDuplicate = new Array(rowCount);
    var cleanedRowsBuffer = collectFullOutput || opts.transpose ? [] : null;
    var previewRowsRaw = [];
    var previewColLimit = Math.min(colCount, PREVIEW_MAX_COLS);
    var changedRowCount = 0;
    var evalRowCount = 0;
    var survivingNonEmptyRows = 0;

    function isSentinelSelected(numVal, rawTrimmed) {
        if (activeSentinelValues[rawTrimmed]) {
            return true;
        }
        for (var si = 0; si < activeSentinelNums.length; si++) {
            if (activeSentinelNums[si] === numVal) {
                return true;
            }
        }
        return false;
    }

    for (var ri = 0; ri < rowCount; ri++) {
        var srcRow = Array.isArray(rawRows[ri]) ? rawRows[ri] : [];
        if (isRowEmpty[ri]) {
            if (ri < PREVIEW_MAX_ROWS && !opts.transpose) {
                var emptyCells = new Array(previewColLimit);
                for (var ec = 0; ec < previewColLimit; ec++) {
                    var eRaw = ec < srcRow.length && srcRow[ec] !== null && typeof srcRow[ec] !== "undefined" ? String(srcRow[ec]) : "";
                    emptyCells[ec] = {
                        colIndex: ec,
                        before: eRaw,
                        after: opts.drop_empty_rows ? "" : eRaw,
                        kind: opts.drop_empty_rows ? "dropped" : "same",
                        reason: opts.drop_empty_rows ? "dropped_row" : ""
                    };
                }
                previewRowsRaw.push({
                    rowIndex: ri,
                    sourceRowNumber: ri + 1,
                    fileLineNumber: skipOffset + ri + 2,
                    dropped: Boolean(opts.drop_empty_rows),
                    dropReason: opts.drop_empty_rows ? "empty" : "",
                    hasChanges: Boolean(opts.drop_empty_rows),
                    cells: emptyCells
                });
            }
            if (opts.drop_empty_rows) {
                changedRowCount++;
                continue;
            }
            if (cleanedRowsBuffer !== null) {
                var blankOut = new Array(colCount);
                for (var bc = 0; bc < colCount; bc++) {
                    blankOut[bc] = "";
                }
                cleanedRowsBuffer.push(blankOut);
            }
            evalRowCount++;
            continue;
        }

        var rowLen = srcRow.length;
        var outWidth = colCount;
        var preserveOverflow = rowLen > colCount;
        if (preserveOverflow) {
            var lastOverflowNonEmpty = colCount - 1;
            for (var ovc = colCount; ovc < rowLen; ovc++) {
                var ovStr = cleanWhitespaceString(srcRow[ovc] === null || typeof srcRow[ovc] === "undefined" ? "" : String(srcRow[ovc]));
                if (ovStr !== "") {
                    lastOverflowNonEmpty = ovc;
                }
            }
            outWidth = opts.fix_ragged_rows ? Math.max(colCount, lastOverflowNonEmpty + 1) : rowLen;
        } else if (rowLen < colCount && !opts.fix_ragged_rows) {
            outWidth = rowLen;
        }

        var cleanedRow = new Array(outWidth);
        var previewCells = ri < PREVIEW_MAX_ROWS && !opts.transpose ? new Array(previewColLimit) : null;
        var rowChanged = (rowLen !== outWidth);
        var rowNumber = ri + 1;

        for (var cj = 0; cj < colCount; cj++) {
            var missingSlot = cj >= rowLen;
            var meta = colMeta[cj];
            var track = colTrack[cj];
            var beforeStr = missingSlot || srcRow[cj] === null || typeof srcRow[cj] === "undefined" ? "" : String(srcRow[cj]);

            if (missingSlot) {
                var paddedVal = opts.fix_ragged_rows ? "NA" : "";
                if (cj < outWidth) {
                    cleanedRow[cj] = paddedVal;
                }
                track.naBefore++;
                track.naAfter++;
                if (previewCells !== null && cj < previewColLimit) {
                    previewCells[cj] = {
                        colIndex: cj,
                        before: "",
                        after: paddedVal,
                        kind: opts.fix_ragged_rows ? "na" : "same",
                        reason: opts.fix_ragged_rows ? "padded" : ""
                    };
                }
                continue;
            }

            var trimmed = cleanWhitespaceString(beforeStr);
            var wsChanged = hasWhitespaceOrInvisibleIssue(beforeStr);
            var afterStr = opts.trim_whitespace ? trimmed : beforeStr;
            var cellKind = wsChanged && opts.trim_whitespace ? "changed" : "same";
            var cellReason = wsChanged && opts.trim_whitespace ? "whitespace" : "";

            if (wsChanged) {
                detectCounts.whitespace++;
                track.hasWhitespace = true;
                pushUniqueBounded(detectCols.whitespace, meta.name, 15);
                pushExample(detectExamples.whitespace, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(beforeStr), after: JSON.stringify(trimmed) }));
                if (opts.trim_whitespace) {
                    summary.whitespace_trimmed++;
                }
            }

            if (trimmed === "") {
                track.naBefore++;
                track.naAfter++;
            } else if (trimmed === "NA") {
                track.naBefore++;
                track.naAfter++;
            } else {
                var lower = trimmed.toLowerCase();
                if (customNaSet[lower]) {
                    detectCounts.customNa++;
                    track.hasDisguisedNa = true;
                    recordMissingToken(trimmed, "custom", meta.name, true);
                    pushUniqueBounded(detectCols.disguisedNa, meta.name, 20);
                    pushExample(detectExamples.disguisedNa, tKey("utils.datasetDoctor.examples.row_col_na", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed) }));
                    afterStr = "NA";
                    cellKind = "na";
                    cellReason = "custom_na";
                    summary.custom_na_replaced++;
                    summary.na_tokens_replaced++;
                    track.naAfter++;
                } else if (UNAMBIGUOUS_NA_TOKENS[lower]) {
                    var naCat = EXCEL_ERROR_TOKENS[lower] ? "excel_error" : "unambiguous";
                    detectCounts.disguisedNa++;
                    track.hasDisguisedNa = true;
                    recordMissingToken(trimmed, naCat, meta.name, opts.standardize_na);
                    pushUniqueBounded(detectCols.disguisedNa, meta.name, 20);
                    pushExample(detectExamples.disguisedNa, tKey("utils.datasetDoctor.examples.row_col_na", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed) }));
                    if (opts.standardize_na) {
                        afterStr = "NA";
                        cellKind = "na";
                        cellReason = "disguised_na";
                        summary.na_tokens_replaced++;
                        track.naAfter++;
                    }
                } else if (meta.isNumericContext && NUMERIC_ONLY_NA_TOKENS[lower]) {
                    detectCounts.disguisedNa++;
                    track.hasDisguisedNa = true;
                    recordMissingToken(trimmed, "numeric_only", meta.name, opts.standardize_na);
                    pushUniqueBounded(detectCols.disguisedNa, meta.name, 20);
                    pushExample(detectExamples.disguisedNa, tKey("utils.datasetDoctor.examples.row_col_na", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed) }));
                    if (opts.standardize_na) {
                        afterStr = "NA";
                        cellKind = "na";
                        cellReason = "disguised_na";
                        summary.na_tokens_replaced++;
                        track.naAfter++;
                    }
                } else if (INFINITY_TOKENS[lower]) {
                    detectCounts.inf++;
                    track.hasInf = true;
                    recordMissingToken(trimmed, "infinity", meta.name, opts.convert_inf);
                    pushUniqueBounded(detectCols.inf, meta.name, 15);
                    pushExample(detectExamples.inf, tKey("utils.datasetDoctor.examples.row_col_na", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed) }));
                    if (opts.convert_inf) {
                        afterStr = "NA";
                        cellKind = "na";
                        cellReason = "inf";
                        summary.inf_replaced++;
                        track.naAfter++;
                    }
                } else if (meta.isMixedBoolean && BOOLEAN_TOKEN_MAP[lower]) {
                    var bEntry = BOOLEAN_TOKEN_MAP[lower];
                    detectCounts.booleans++;
                    pushUniqueBounded(detectCols.booleans, meta.name, 15);
                    if (trimmed !== bEntry.canonical) {
                        pushExample(detectExamples.booleans, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed), after: bEntry.canonical }));
                    }
                    if (opts.standardize_booleans && trimmed !== bEntry.canonical) {
                        afterStr = bEntry.canonical;
                        cellKind = "changed";
                        cellReason = "boolean";
                        summary.booleans_standardized++;
                    }
                } else if (meta.isNumericContext || meta.isCensoredContext) {
                    var fmtNum = classifyFormattedNumber(trimmed, meta.isEuropean);
                    if (fmtNum) {
                        if (fmtNum.kind === "decimal_comma") {
                            detectCounts.decimalComma++;
                            track.hasDecimalComma = true;
                            pushUniqueBounded(detectCols.decimalComma, meta.name, 20);
                            pushExample(detectExamples.decimalComma, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed), after: fmtNum.cleaned }));
                            if (opts.fix_decimal_comma) {
                                afterStr = fmtNum.cleaned;
                                cellKind = "changed";
                                cellReason = "decimal_comma";
                                summary.decimal_commas_fixed++;
                            }
                        } else if (fmtNum.kind === "thousands") {
                            detectCounts.thousands++;
                            track.hasThousands = true;
                            pushUniqueBounded(detectCols.thousands, meta.name, 20);
                            pushExample(detectExamples.thousands, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed), after: fmtNum.cleaned }));
                            if (opts.strip_thousands) {
                                afterStr = fmtNum.cleaned;
                                cellKind = "changed";
                                cellReason = "thousands";
                                summary.thousands_stripped++;
                            }
                        }
                        if (meta.isNumericContext && isSentinelSelected(fmtNum.value, trimmed)) {
                            afterStr = "NA";
                            cellKind = "na";
                            cellReason = "sentinel";
                            summary.sentinels_replaced++;
                            track.naAfter++;
                        }
                    } else {
                        var uTok = meta.extractedUnitKey ? parseUnitToken(trimmed, meta.isEuropean) : null;
                        if (uTok && uTok.unitKey === meta.extractedUnitKey) {
                            detectCounts.units++;
                            pushUniqueBounded(detectCols.units, meta.name, 20);
                            pushExample(detectExamples.units, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed), after: uTok.cleaned }));
                            if (opts.strip_units) {
                                afterStr = uTok.cleaned;
                                cellKind = "changed";
                                cellReason = "unit";
                                summary.units_stripped++;
                            }
                        } else {
                            var cTok = parseCensoredToken(trimmed, meta.isEuropean, meta.isCensoredContext);
                            if (cTok) {
                                detectCounts.censored++;
                                track.hasCensored = true;
                                pushUniqueBounded(detectCols.censored, meta.name, 20);
                                var previewCensTarget = opts.censored_policy === "half_lod" ? cTok.halfLod : "NA";
                                pushExample(detectExamples.censored, tKey("utils.datasetDoctor.examples.row_col_change", { row: rowNumber, column: meta.name, before: JSON.stringify(trimmed), after: previewCensTarget }));
                                if (opts.censored_policy === "na") {
                                    afterStr = "NA";
                                    cellKind = "na";
                                    cellReason = "censored";
                                    summary.censored_transformed++;
                                    track.naAfter++;
                                } else if (opts.censored_policy === "half_lod") {
                                    afterStr = cTok.halfLod;
                                    cellKind = cTok.halfLod === "NA" ? "na" : "changed";
                                    cellReason = "censored";
                                    summary.censored_transformed++;
                                    if (cTok.halfLod === "NA") {
                                        track.naAfter++;
                                    }
                                }
                            } else if (meta.isNumericContext) {
                                detectCounts.mixedNumeric++;
                                track.hasMixedNumeric = true;
                                pushUniqueBounded(detectCols.mixedNumeric, meta.name, 20);
                                pushExample(detectExamples.mixedNumeric, tKey("utils.datasetDoctor.examples.row_col_val", { row: rowNumber, column: meta.name, value: JSON.stringify(trimmed) }));
                                if (opts.coerce_mixed_numeric) {
                                    afterStr = "NA";
                                    cellKind = "na";
                                    cellReason = "mixed_coerced";
                                    summary.mixed_coerced++;
                                    track.naAfter++;
                                } else {
                                    cellKind = "unresolved";
                                    cellReason = "mixed_unresolved";
                                }
                            }
                        }
                    }
                } else {
                    // Categorical column label variant merging
                    var fold = trimmed.replace(/\s+/g, " ").toLowerCase();
                    var canonicalLabel = meta.labelFoldToCanonical[fold];
                    if (canonicalLabel && trimmed !== canonicalLabel && opts.merge_label_variants) {
                        afterStr = canonicalLabel;
                        cellKind = "changed";
                        cellReason = "label_merged";
                        summary.labels_merged++;
                    }
                }
            }

            if (cj < outWidth) {
                cleanedRow[cj] = afterStr;
            }
            if (afterStr !== beforeStr) {
                summary.total_cells_changed++;
                rowChanged = true;
            }

            if (previewCells !== null && cj < previewColLimit) {
                previewCells[cj] = {
                    colIndex: cj,
                    before: beforeStr,
                    after: afterStr,
                    kind: cellKind,
                    reason: cellReason
                };
            }
        }

        // Preserve any non-empty trailing overflow cells (or all trailing cells if fix_ragged_rows is off)
        for (var ex = colCount; ex < outWidth; ex++) {
            cleanedRow[ex] = ex < rowLen && srcRow[ex] !== null && typeof srcRow[ex] !== "undefined" ? String(srcRow[ex]) : "";
        }

        // Exact duplicate row detection across cleaned non-empty rows
        var rowKey = JSON.stringify(cleanedRow);
        if (seenRowHashes[rowKey]) {
            isRowDuplicate[ri] = true;
            duplicateRowCount++;
            pushExample(duplicateRowExamples, tKey("utils.datasetDoctor.examples.row_duplicate", { row: rowNumber, original: seenRowHashes[rowKey] }));
            if (opts.deduplicate_rows) {
                summary.duplicates_removed++;
                rowChanged = true;
            }
        } else {
            seenRowHashes[rowKey] = rowNumber;
            isRowDuplicate[ri] = false;
        }

        if (rowChanged) {
            changedRowCount++;
        }

        if (previewCells !== null) {
            var droppedAsDup = Boolean(isRowDuplicate[ri] && opts.deduplicate_rows);
            if (droppedAsDup) {
                for (var pc = 0; pc < previewCells.length; pc++) {
                    previewCells[pc].kind = "dropped";
                    previewCells[pc].reason = "dropped_row";
                }
            }
            previewRowsRaw.push({
                rowIndex: ri,
                sourceRowNumber: rowNumber,
                fileLineNumber: skipOffset + ri + 2,
                dropped: droppedAsDup,
                dropReason: droppedAsDup ? "duplicate" : "",
                hasChanges: rowChanged || droppedAsDup,
                cells: previewCells
            });
        }

        if (!(isRowDuplicate[ri] && opts.deduplicate_rows)) {
            evalRowCount++;
            survivingNonEmptyRows++;
            for (var scj = 0; scj < colCount; scj++) {
                var sTrack = colTrack[scj];
                var sVal = scj < cleanedRow.length ? cleanedRow[scj] : "";
                var afterTrim = cleanWhitespaceString(sVal);
                if (afterTrim !== "" && afterTrim !== "NA") {
                    sTrack.validCount++;
                    if (isPlainFiniteNumber(afterTrim)) {
                        sTrack.numVals.push(Number(afterTrim));
                    } else {
                        sTrack.allAfterNumeric = false;
                    }
                    var ab = BOOLEAN_TOKEN_MAP[afterTrim.toLowerCase()];
                    if (ab) {
                        sTrack.afterBoolCount++;
                        sTrack.afterBoolFamilies[ab.family] = true;
                    }
                    if (sTrack.uniqueCount <= 2000 || sTrack.valueCounts[afterTrim]) {
                        var nextVC = (sTrack.valueCounts[afterTrim] || 0) + 1;
                        if (nextVC === 1) {
                            sTrack.uniqueCount++;
                        }
                        sTrack.valueCounts[afterTrim] = nextVC;
                        if (nextVC > sTrack.topCount) {
                            sTrack.topCount = nextVC;
                        }
                        if (scj === 0 && nextVC === 2 && sTrack.duplicateIds.length < MAX_EXAMPLES_PER_ISSUE) {
                            sTrack.duplicateIds.push(afterTrim);
                        }
                    }
                }
            }
            if (cleanedRowsBuffer !== null) {
                cleanedRowsBuffer.push(cleanedRow);
            }
        }
    }

    // Finalize column diagnostics & column drop decisions
    var emptyColNames = [];
    var constantColNames = [];
    var highNaColNames = [];
    var highNaOverThresholdCount = 0;
    var columnDiagnostics = new Array(colCount);
    var colPostStats = new Array(colCount);
    var keptColIndices = [];
    var rescuedNumericCols = 0;
    var denomRows = Math.max(1, nonEmptyRowCount);

    for (var cd = 0; cd < colCount; cd++) {
        var metaD = colMeta[cd];
        var trackD = colTrack[cd];
        var rawType = "categorical";
        if (metaD.isEmptyCol || (nonEmptyRowCount > 0 && metaD.rawNonEmpty > 0 && trackD.naBefore === nonEmptyRowCount)) {
            rawType = "empty";
        } else if (metaD.rawAllPlainOrNA && metaD.rawPlainNumericCount > 0) {
            rawType = "numeric";
        } else if (metaD.isMixedBoolean || (metaD.rawBoolCount > 0 && metaD.rawBoolCount === metaD.remainingDenom)) {
            rawType = "boolean";
        } else if (metaD.isNumericContext) {
            rawType = "mixed";
        }

        var cleanedType = "categorical";
        var afterBoolFamCount = Object.keys(trackD.afterBoolFamilies).length;
        if (trackD.validCount === 0) {
            cleanedType = "empty";
        } else if (trackD.allAfterNumeric) {
            cleanedType = "numeric";
        } else if (afterBoolFamCount === 1 && trackD.afterBoolCount === trackD.validCount) {
            cleanedType = "boolean";
        } else if (metaD.isMixedBoolean) {
            cleanedType = "boolean";
        } else if (metaD.isNumericContext) {
            cleanedType = "mixed";
        }

        var rescued = rawType !== "numeric" && cleanedType === "numeric";
        var denomAfter = Math.max(1, survivingNonEmptyRows);
        var computedNaAfter = Math.max(0, survivingNonEmptyRows - trackD.validCount);
        trackD.naAfter = computedNaAfter;
        var naBeforePct = nonEmptyRowCount > 0 ? Math.round((trackD.naBefore / denomRows) * 1000) / 10 : 0;
        var naAfterPct = survivingNonEmptyRows > 0 ? Math.round((computedNaAfter / denomAfter) * 1000) / 10 : 0;
        var isConstant = !metaD.isEmptyCol && survivingNonEmptyRows >= 2 && trackD.validCount > 0 && trackD.uniqueCount <= 1;
        var isHighNa = !metaD.isEmptyCol && survivingNonEmptyRows > 0 && naAfterPct > 50;

        var dropReason = "";
        if (metaD.isEmptyCol) {
            emptyColNames.push(metaD.name);
            if (opts.drop_empty_cols) {
                dropReason = "empty";
                summary.empty_cols_dropped++;
            }
        } else if (isConstant && opts.drop_constant_cols) {
            dropReason = "constant";
            summary.constant_cols_dropped++;
        } else if (opts.drop_high_na_threshold > 0 && naAfterPct > opts.drop_high_na_threshold) {
            dropReason = "high_na";
            summary.high_na_cols_dropped++;
        }

        if (isConstant) {
            constantColNames.push(metaD.name);
        }
        if (isHighNa) {
            highNaColNames.push(metaD.name + " (" + naAfterPct + "%)");
            if (opts.drop_high_na_threshold > 0 && naAfterPct > opts.drop_high_na_threshold) {
                highNaOverThresholdCount++;
            }
        }

        var dropped = dropReason !== "";
        if (!dropped) {
            keptColIndices.push(cd);
            if (rescued) {
                rescuedNumericCols++;
            }
        }

        var numSummary = cleanedType === "numeric" ? computeNumericSummary(trackD.numVals) : { min: null, max: null, minPos: null, mean: null, sd: null, skewness: null };
        trackD.numVals = null;

        var colIssues = [];
        if (metaD.isEmptyCol) { colIssues.push("empty_col"); }
        if (trackD.hasDisguisedNa) { colIssues.push("disguised_na"); }
        if (trackD.hasInf) { colIssues.push("infinity_values"); }
        if (trackD.hasDecimalComma) { colIssues.push("decimal_comma"); }
        if (trackD.hasThousands) { colIssues.push("thousands_separator"); }
        if (metaD.extractedUnit) {
            colIssues.push("unit:" + metaD.extractedUnit);
            if (opts.strip_units) {
                summary.extracted_units[metaD.name] = metaD.extractedUnit;
            }
        }
        if (trackD.hasCensored) { colIssues.push("censored_values"); }
        if (trackD.hasMixedNumeric) { colIssues.push("mixed_numeric"); }
        if (metaD.detectedSentinels.length > 0) { colIssues.push("sentinel_values"); }
        if (Object.keys(metaD.labelMergeMap).length > 0) {
            colIssues.push("label_variants");
            if (opts.merge_label_variants) {
                summary.label_merge_map[metaD.name] = metaD.labelMergeMap;
            }
        }
        if (metaD.isMixedBoolean) { colIssues.push("mixed_booleans"); }
        if (trackD.hasWhitespace) { colIssues.push("whitespace_padding"); }
        if (isConstant) { colIssues.push("constant_col"); }
        if (isHighNa) { colIssues.push("high_na"); }

        columnDiagnostics[cd] = {
            index: cd,
            originalName: rawHeaders[cd] === null || typeof rawHeaders[cd] === "undefined" ? "" : String(rawHeaders[cd]),
            cleanedName: headerPlan.cleaned[cd],
            rawType: rawType,
            cleanedType: cleanedType,
            rescuedNumeric: rescued,
            naBefore: trackD.naBefore,
            naAfter: trackD.naAfter,
            naBeforePct: naBeforePct,
            naAfterPct: naAfterPct,
            uniqueCount: trackD.uniqueCount,
            skewness: numSummary.skewness,
            min: numSummary.min,
            max: numSummary.max,
            sd: numSummary.sd,
            issues: colIssues,
            extractedUnit: metaD.extractedUnit,
            labelMergeMap: metaD.labelMergeMap,
            sentinels: metaD.detectedSentinels.slice(),
            dropped: dropped,
            dropReason: dropReason
        };

        colPostStats[cd] = {
            validCount: trackD.validCount,
            topCount: trackD.topCount,
            summary: numSummary,
            valueCounts: trackD.valueCounts
        };
    }

    // Compositional row sums check across surviving non-negative numeric columns (sample up to 500 rows)
    var rowCompSums = { count: 0, nearOne: 0, nearHundred: 0 };
    var compCols = [];
    for (var kc = 0; kc < keptColIndices.length; kc++) {
        var kIdx = keptColIndices[kc];
        if (columnDiagnostics[kIdx].cleanedType === "numeric" && colPostStats[kIdx].summary.min !== null && colPostStats[kIdx].summary.min >= 0) {
            compCols.push(kIdx);
        }
    }
    if (compCols.length >= 4) {
        var compRowsChecked = 0;
        for (var cr = 0; cr < rowCount && compRowsChecked < 500; cr++) {
            if (isRowEmpty[cr] || (isRowDuplicate[cr] && opts.deduplicate_rows)) {
                continue;
            }
            var sRow = rawRows[cr];
            var rowSum = 0;
            var hasVal = false;
            var validRow = true;
            for (var ccIdx = 0; ccIdx < compCols.length; ccIdx++) {
                var colI = compCols[ccIdx];
                if (colI >= sRow.length) {
                    continue;
                }
                var cellS = cleanWhitespaceString(String(sRow[colI] || ""));
                if (!cellS || cellS === "NA") {
                    continue;
                }
                var parsedC = classifyFormattedNumber(cellS, colMeta[colI].isEuropean);
                if (!parsedC && colMeta[colI].extractedUnitKey && opts.strip_units) {
                    parsedC = parseUnitToken(cellS, colMeta[colI].isEuropean);
                }
                if (parsedC) {
                    if (parsedC.value < 0) {
                        validRow = false;
                        break;
                    }
                    rowSum += parsedC.value;
                    hasVal = true;
                }
            }
            if (validRow && hasVal) {
                rowCompSums.count++;
                if (rowSum >= 0.95 && rowSum <= 1.05) {
                    rowCompSums.nearOne++;
                }
                if (rowSum >= 95 && rowSum <= 105) {
                    rowCompSums.nearHundred++;
                }
            }
            compRowsChecked++;
        }
    }

    // Build detected sentinel list & suspected transposed heuristic
    var sentinelKeys = Object.keys(globalSentinels);
    var detectedSentinels = [];
    var sentinelTotalCount = 0;
    var sentinelColsAll = [];
    var sentinelExamplesAll = [];
    var sentinelSelectedCount = 0;
    for (var sk = 0; sk < sentinelKeys.length; sk++) {
        var sEntry = globalSentinels[sentinelKeys[sk]];
        detectedSentinels.push(sEntry);
        sentinelTotalCount += sEntry.count;
        if (sEntry.selected) {
            sentinelSelectedCount++;
        }
        for (var sci = 0; sci < sEntry.columns.length; sci++) {
            pushUniqueBounded(sentinelColsAll, sEntry.columns[sci], 15);
        }
        for (var sei = 0; sei < sEntry.examples.length; sei++) {
            pushExample(sentinelExamplesAll, sEntry.examples[sei]);
        }
    }
    detectCounts.sentinels = sentinelTotalCount;

    var nonEmptyColIndices = [];
    for (var nec = 0; nec < colCount; nec++) {
        if (!colMeta[nec].isEmptyCol) {
            nonEmptyColIndices.push(nec);
        }
    }
    var isSuspectedTransposed = false;
    if (nonEmptyColIndices.length >= 6 && nonEmptyRowCount >= 2 && nonEmptyColIndices.length > nonEmptyRowCount * 1.5) {
        var firstIdx = nonEmptyColIndices[0];
        var firstMeta = colMeta[firstIdx];
        var col0LooksLikeFeatureNames = TRANSPOSE_COL0_RE.test(firstMeta.name) ||
            (!firstMeta.isNumericContext && firstMeta.rawNonEmpty > 0 && firstMeta.uniqueTrimmedCount / firstMeta.rawNonEmpty >= 0.80);
        if (col0LooksLikeFeatureNames) {
            var numRest = 0;
            for (var trc = 1; trc < nonEmptyColIndices.length; trc++) {
                if (colMeta[nonEmptyColIndices[trc]].isNumericContext) {
                    numRest++;
                }
            }
            if (numRest / (nonEmptyColIndices.length - 1) >= 0.75) {
                isSuspectedTransposed = true;
            }
        }
    }

    // Duplicate sample ID advisory (column 0)
    var duplicateSampleIds = [];
    if (colCount > 0 && nonEmptyRowCount >= 4 && SAMPLE_ID_HEADER_RE.test(colMeta[0].name)) {
        var idTrack = colTrack[0];
        if (idTrack.validCount >= 4 && idTrack.duplicateIds.length > 0) {
            var uniqRatio = idTrack.uniqueCount / idTrack.validCount;
            if (uniqRatio >= 0.70 && uniqRatio < 1) {
                duplicateSampleIds = idTrack.duplicateIds.slice();
            }
        }
    }

    // Compute authoritative totals & projected post-clean dimensions
    var authRowsTotal = state.sourceKind === "server" && typeof state.rowsTotal === "number" ? state.rowsTotal : rowCount;
    var authColsTotal = state.sourceKind === "server" && typeof state.colsTotal === "number" ? state.colsTotal : colCount;
    var preTransposeRowsOut = evalRowCount;
    var preTransposeColsOut = keptColIndices.length;
    var rowsOut = opts.transpose && preTransposeColsOut > 0 ? Math.max(0, preTransposeColsOut - 1) : preTransposeRowsOut;
    var colsOut = opts.transpose && preTransposeColsOut > 0 ? (preTransposeRowsOut + 1) : preTransposeColsOut;
    summary.transposed = Boolean(opts.transpose);
    summary.rows_out = rowsOut;
    summary.cols_out = colsOut;

    // Assemble categorized issue cards (all 29 detectors)
    var blocking = [];
    var safeFixes = [];
    var optionalFixes = [];
    var advisories = [];

    var scoreBefore = 100;
    var scoreAfter = 100;
    function deduct(points, resolvedAfter) {
        scoreBefore -= points;
        if (!resolvedAfter) {
            scoreAfter -= points;
        }
    }

    // (6) Unclosed quote
    if (state.unclosedQuoteLine !== null && typeof state.unclosedQuoteLine !== "undefined") {
        blocking.push({
            id: "unclosed_quote",
            optionKey: null,
            severity: "error",
            title: tKey("utils.datasetDoctor.issues.unclosed_quote.title", { line: state.unclosedQuoteLine }),
            plainWhy: tKey("utils.datasetDoctor.issues.unclosed_quote.why"),
            recommendation: tKey("utils.datasetDoctor.issues.unclosed_quote.recommendation", { line: state.unclosedQuoteLine }),
            count: 1,
            columns: [],
            examples: [tKey("utils.datasetDoctor.examples.unclosed_quote_line", { line: state.unclosedQuoteLine })]
        });
        deduct(45, false);
    }

    // (8) Minimum geometry (< 3 columns or < 2 data rows)
    var effectiveRowsBefore = state.sourceKind === "server" ? authRowsTotal : nonEmptyRowCount;
    var effectiveColsBefore = state.sourceKind === "server" ? authColsTotal : colCount;
    var geomBlockedBefore = effectiveColsBefore < 3 || effectiveRowsBefore < 2;
    var geomBlockedAfter = state.sourceKind === "server"
        ? (authColsTotal < 3 || authRowsTotal < 2)
        : (colsOut < 3 || rowsOut < 2);
    if (geomBlockedBefore) {
        blocking.push({
            id: "min_geometry",
            optionKey: null,
            severity: "error",
            title: tKey("utils.datasetDoctor.issues.min_geometry.title", {
                rows: tcKey("utils.datasetDoctor.issues.min_geometry.row_count", effectiveRowsBefore, { count: effectiveRowsBefore }),
                cols: tcKey("utils.datasetDoctor.issues.min_geometry.col_count", effectiveColsBefore, { count: effectiveColsBefore })
            }),
            plainWhy: tKey("utils.datasetDoctor.issues.min_geometry.why"),
            recommendation: tKey("utils.datasetDoctor.issues.min_geometry.recommendation"),
            count: 1,
            columns: [],
            examples: [tKey("utils.datasetDoctor.examples.geom_detected", { rows: effectiveRowsBefore, cols: effectiveColsBefore, delimiter: formatDelimiterLabel(state.delimiter) })]
        });
        deduct(50, !geomBlockedAfter);
    } else if (geomBlockedAfter) {
        blocking.push({
            id: "min_geometry",
            optionKey: null,
            severity: "error",
            title: tKey("utils.datasetDoctor.issues.min_geometry.after_title", { rows: rowsOut, cols: colsOut }),
            plainWhy: tKey("utils.datasetDoctor.issues.min_geometry.after_why"),
            recommendation: tKey("utils.datasetDoctor.issues.min_geometry.after_recommendation"),
            count: 1,
            columns: [],
            examples: [tKey("utils.datasetDoctor.examples.geom_output", { rows: rowsOut, cols: colsOut })]
        });
        scoreAfter -= 50;
    }

    // (7) Excel workbook conversion note
    if (state.sourceKind === "excel") {
        var sheetLabel = state.activeSheet || "Sheet1";
        var excelTitle = state.sheetNames && state.sheetNames.length > 1
            ? tKey("utils.datasetDoctor.issues.excel_workbook.title_multi", { count: state.sheetNames.length, sheet: sheetLabel })
            : tKey("utils.datasetDoctor.issues.excel_workbook.title_single", { sheet: sheetLabel });
        safeFixes.push({
            id: "excel_workbook",
            optionKey: null,
            alwaysApplied: true,
            severity: "info",
            title: excelTitle,
            plainWhy: tKey("utils.datasetDoctor.issues.excel_workbook.why"),
            recommendation: tKey("utils.datasetDoctor.issues.excel_workbook.recommendation"),
            count: state.sheetNames ? state.sheetNames.length : 1,
            columns: [],
            examples: state.sheetMeta ? state.sheetMeta.slice(0, 5).map(function(sm) {
                return sm.name + " (" + sm.rows + " \u00d7 " + sm.cols + ")";
            }) : []
        });
        deduct(10, true);
    }

    // (1) UTF-8 / UTF-16 BOM
    if (state.hasBom) {
        safeFixes.push({
            id: "bom_detected",
            optionKey: null,
            alwaysApplied: true,
            severity: "warning",
            title: tKey("utils.datasetDoctor.issues.bom_detected.title", { encoding: state.encoding }),
            plainWhy: tKey("utils.datasetDoctor.issues.bom_detected.why"),
            recommendation: tKey("utils.datasetDoctor.issues.bom_detected.recommendation"),
            count: 1,
            columns: colCount > 0 ? [colMeta[0].name] : [],
            examples: [tKey("utils.datasetDoctor.examples.bom_stripped", { encoding: state.encoding })]
        });
        deduct(5, true);
    }

    // (2) Legacy encoding / replacement character U+FFFD
    var isLegacyEnc = state.encoding && state.encoding !== "UTF-8" && state.encoding !== "UTF-8-BOM" && state.encoding !== "XLSX";
    if (isLegacyEnc || state.hasReplacementChars) {
        var encTitle = isLegacyEnc
            ? tKey("utils.datasetDoctor.issues.legacy_encoding.title_convert", { encoding: state.encoding })
            : tcKey("utils.datasetDoctor.issues.legacy_encoding.title_replacement", state.replacementCount, { count: state.replacementCount });
        safeFixes.push({
            id: "legacy_encoding",
            optionKey: null,
            alwaysApplied: true,
            severity: "warning",
            title: encTitle,
            plainWhy: tKey("utils.datasetDoctor.issues.legacy_encoding.why"),
            recommendation: state.hasReplacementChars
                ? tKey("utils.datasetDoctor.issues.legacy_encoding.recommendation_replacement")
                : tKey("utils.datasetDoctor.issues.legacy_encoding.recommendation_convert"),
            count: state.hasReplacementChars ? state.replacementCount : 1,
            columns: [],
            examples: [
                isLegacyEnc
                    ? tKey("utils.datasetDoctor.examples.legacy_decoded", { encoding: state.encoding })
                    : tcKey("utils.datasetDoctor.examples.replacement_found", state.replacementCount, { count: state.replacementCount })
            ]
        });
        deduct(12, !state.hasReplacementChars);
        if (state.hasReplacementChars) {
            scoreAfter += 6;
        }
    }

    // (3) Mixed / CRLF / CR-only line endings & embedded NUL bytes
    if (state.hasNulBytes || state.lineEndings === "mixed" || state.lineEndings === "CR" || state.lineEndings === "CRLF") {
        var leParts = [];
        var nulText = "";
        var endingsText = "";
        if (state.hasNulBytes) {
            var nulNum = state.nulCount || 1;
            nulText = tcKey("utils.datasetDoctor.issues.line_endings_or_nul.part_nul", nulNum, { count: nulNum });
            leParts.push(nulText);
        }
        if (state.lineEndings !== "LF") {
            endingsText = tKey("utils.datasetDoctor.issues.line_endings_or_nul.part_endings", { kind: state.lineEndings });
            leParts.push(endingsText);
        }
        var leTitle = nulText && endingsText
            ? tKey("utils.datasetDoctor.issues.line_endings_or_nul.title_both", { nul: nulText, endings: endingsText })
            : tKey("utils.datasetDoctor.issues.line_endings_or_nul.title", { details: nulText || endingsText });
        safeFixes.push({
            id: "line_endings_or_nul",
            optionKey: null,
            alwaysApplied: true,
            severity: state.hasNulBytes || state.lineEndings === "CR" ? "warning" : "info",
            title: leTitle,
            plainWhy: tKey("utils.datasetDoctor.issues.line_endings_or_nul.why"),
            recommendation: tKey("utils.datasetDoctor.issues.line_endings_or_nul.recommendation"),
            count: (state.nulCount || 0) + (state.lineEndings !== "LF" ? 1 : 0),
            columns: [],
            examples: leParts
        });
        deduct(state.hasNulBytes ? 15 : (state.lineEndings === "mixed" || state.lineEndings === "CR" ? 6 : 3), true);
    }

    // (4) sep= directive & metadata preamble rows
    if (state.sepDirective !== null || (state.skipRows || 0) > 0) {
        var preCount = state.skipRows || 1;
        var sepText = state.sepDirective === "\t" ? "\\t" : state.sepDirective;
        var preTitle = state.sepDirective !== null
            ? (preCount > 1
                ? tcKey("utils.datasetDoctor.issues.preamble_rows.title_sep_and_lines", preCount - 1, { sep: sepText, count: preCount - 1 })
                : tKey("utils.datasetDoctor.issues.preamble_rows.title_sep_only", { sep: sepText }))
            : tcKey("utils.datasetDoctor.issues.preamble_rows.title_lines", preCount, { count: preCount });
        safeFixes.push({
            id: "preamble_rows",
            optionKey: null,
            alwaysApplied: true,
            severity: "warning",
            title: preTitle,
            plainWhy: tKey("utils.datasetDoctor.issues.preamble_rows.why"),
            recommendation: tKey("utils.datasetDoctor.issues.preamble_rows.recommendation", { skipRows: state.skipRows || 0 }),
            count: preCount,
            columns: [],
            examples: [tKey("utils.datasetDoctor.examples.header_line", { line: (state.skipRows || 0) + 1 })]
        });
        deduct(15, true);
    }

    // (5) Non-comma delimiter
    if (state.sourceKind !== "excel" && state.delimiter && state.delimiter !== ",") {
        var delimLabel = formatDelimiterLabel(state.delimiter);
        safeFixes.push({
            id: "non_comma_delimiter",
            optionKey: null,
            alwaysApplied: true,
            severity: "warning",
            title: tKey("utils.datasetDoctor.issues.non_comma_delimiter.title", { delimiter: delimLabel }),
            plainWhy: tKey("utils.datasetDoctor.issues.non_comma_delimiter.why"),
            recommendation: tKey("utils.datasetDoctor.issues.non_comma_delimiter.recommendation"),
            count: colCount,
            columns: [],
            examples: [tKey("utils.datasetDoctor.examples.delimiter_map", { delimiter: delimLabel })]
        });
        deduct(20, true);
    }

    // (9) Disguised missing tokens (+ custom + Excel formula errors)
    var totalDisguisedNa = detectCounts.disguisedNa + detectCounts.customNa;
    if (totalDisguisedNa > 0) {
        var naTitle = state.excelFormulaErrorCount > 0
            ? tcKey("utils.datasetDoctor.issues.disguised_na.title_with_excel", totalDisguisedNa, { count: totalDisguisedNa, excelCount: state.excelFormulaErrorCount })
            : tcKey("utils.datasetDoctor.issues.disguised_na.title", totalDisguisedNa, { count: totalDisguisedNa });
        safeFixes.push({
            id: "disguised_na",
            optionKey: "standardize_na",
            severity: "warning",
            title: naTitle,
            plainWhy: tKey("utils.datasetDoctor.issues.disguised_na.why"),
            recommendation: tKey("utils.datasetDoctor.issues.disguised_na.recommendation"),
            count: totalDisguisedNa,
            columns: detectCols.disguisedNa,
            examples: detectExamples.disguisedNa
        });
        deduct(Math.min(18, 6 + detectCols.disguisedNa.length * 2), opts.standardize_na || detectCounts.disguisedNa === 0);
    }

    // (10) Infinity tokens
    if (detectCounts.inf > 0) {
        safeFixes.push({
            id: "infinity_values",
            optionKey: "convert_inf",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.infinity_values.title", detectCounts.inf, { count: detectCounts.inf }),
            plainWhy: tKey("utils.datasetDoctor.issues.infinity_values.why"),
            recommendation: tKey("utils.datasetDoctor.issues.infinity_values.recommendation"),
            count: detectCounts.inf,
            columns: detectCols.inf,
            examples: detectExamples.inf
        });
        deduct(8, opts.convert_inf);
    }

    // (11) European decimal commas
    if (detectCounts.decimalComma > 0) {
        safeFixes.push({
            id: "decimal_comma",
            optionKey: "fix_decimal_comma",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.decimal_comma.title", detectCounts.decimalComma, { count: detectCounts.decimalComma }),
            plainWhy: tKey("utils.datasetDoctor.issues.decimal_comma.why"),
            recommendation: tKey("utils.datasetDoctor.issues.decimal_comma.recommendation"),
            count: detectCounts.decimalComma,
            columns: detectCols.decimalComma,
            examples: detectExamples.decimalComma
        });
        deduct(14, opts.fix_decimal_comma);
    }

    // (12) Thousands grouping separators
    if (detectCounts.thousands > 0) {
        safeFixes.push({
            id: "thousands_separator",
            optionKey: "strip_thousands",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.thousands_separator.title", detectCounts.thousands, { count: detectCounts.thousands }),
            plainWhy: tKey("utils.datasetDoctor.issues.thousands_separator.why"),
            recommendation: tKey("utils.datasetDoctor.issues.thousands_separator.recommendation"),
            count: detectCounts.thousands,
            columns: detectCols.thousands,
            examples: detectExamples.thousands
        });
        deduct(10, opts.strip_thousands);
    }

    // (17) Leading/trailing whitespace & invisible Unicode
    if (detectCounts.whitespace > 0) {
        safeFixes.push({
            id: "whitespace_padding",
            optionKey: "trim_whitespace",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.whitespace_padding.title", detectCounts.whitespace, { count: detectCounts.whitespace }),
            plainWhy: tKey("utils.datasetDoctor.issues.whitespace_padding.why"),
            recommendation: tKey("utils.datasetDoctor.issues.whitespace_padding.recommendation"),
            count: detectCounts.whitespace,
            columns: detectCols.whitespace,
            examples: detectExamples.whitespace
        });
        deduct(5, opts.trim_whitespace);
    }

    // (18) Blank / unnamed headers
    if (headerPlan.blankCols.length > 0) {
        safeFixes.push({
            id: "blank_headers",
            optionKey: "fix_headers",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.blank_headers.title", headerPlan.blankCols.length, { count: headerPlan.blankCols.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.blank_headers.why"),
            recommendation: tKey("utils.datasetDoctor.issues.blank_headers.recommendation"),
            count: headerPlan.blankCols.length,
            columns: headerPlan.blankCols,
            examples: headerPlan.blankExamples
        });
        deduct(8, opts.fix_headers);
    }

    // (19) Duplicate headers
    if (headerPlan.duplicateCols.length > 0) {
        safeFixes.push({
            id: "duplicate_headers",
            optionKey: "fix_headers",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.duplicate_headers.title", headerPlan.duplicateCols.length, { count: headerPlan.duplicateCols.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.duplicate_headers.why"),
            recommendation: tKey("utils.datasetDoctor.issues.duplicate_headers.recommendation"),
            count: headerPlan.duplicateCols.length,
            columns: headerPlan.duplicateCols,
            examples: headerPlan.dupExamples
        });
        deduct(10, opts.fix_headers);
    }

    // (20) Header whitespace / newlines / control chars
    if (headerPlan.whitespaceCols.length > 0) {
        safeFixes.push({
            id: "header_whitespace",
            optionKey: "fix_headers",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.header_whitespace.title", headerPlan.whitespaceCols.length, { count: headerPlan.whitespaceCols.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.header_whitespace.why"),
            recommendation: tKey("utils.datasetDoctor.issues.header_whitespace.recommendation"),
            count: headerPlan.whitespaceCols.length,
            columns: headerPlan.whitespaceCols,
            examples: headerPlan.wsExamples
        });
        deduct(5, opts.fix_headers);
    }

    // (21) Empty rows & empty columns
    if (emptyRowCount > 0) {
        safeFixes.push({
            id: "empty_rows",
            optionKey: "drop_empty_rows",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.empty_rows.title", emptyRowCount, { count: emptyRowCount }),
            plainWhy: tKey("utils.datasetDoctor.issues.empty_rows.why"),
            recommendation: tKey("utils.datasetDoctor.issues.empty_rows.recommendation"),
            count: emptyRowCount,
            columns: [],
            examples: emptyRowExamples
        });
        deduct(4, opts.drop_empty_rows);
    }
    if (emptyColNames.length > 0) {
        safeFixes.push({
            id: "empty_cols",
            optionKey: "drop_empty_cols",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.empty_cols.title", emptyColNames.length, { count: emptyColNames.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.empty_cols.why"),
            recommendation: tKey("utils.datasetDoctor.issues.empty_cols.recommendation"),
            count: emptyColNames.length,
            columns: emptyColNames,
            examples: emptyColNames.slice(0, MAX_EXAMPLES_PER_ISSUE).map(function(n) {
                return tKey("utils.datasetDoctor.examples.empty_col", { column: n });
            })
        });
        deduct(5, opts.drop_empty_cols);
    }

    // (22) Ragged rows (safe pad/trim for short or empty trailing; advisory for non-empty overflow)
    var raggedSafeCount = raggedShortCount + raggedLongEmptyCount;
    if (raggedSafeCount > 0) {
        safeFixes.push({
            id: "ragged_rows",
            optionKey: "fix_ragged_rows",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.ragged_rows.title", raggedSafeCount, { count: raggedSafeCount }),
            plainWhy: tKey("utils.datasetDoctor.issues.ragged_rows.why"),
            recommendation: tKey("utils.datasetDoctor.issues.ragged_rows.recommendation"),
            count: raggedSafeCount,
            columns: [],
            examples: raggedFixExamples
        });
        deduct(10, opts.fix_ragged_rows);
    }
    if (raggedOverflowCount > 0) {
        advisories.push({
            id: "ragged_overflow_nonempty",
            optionKey: null,
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.ragged_overflow_nonempty.title", raggedOverflowCount, { count: raggedOverflowCount }),
            plainWhy: tKey("utils.datasetDoctor.issues.ragged_overflow_nonempty.why"),
            recommendation: tKey("utils.datasetDoctor.issues.ragged_overflow_nonempty.recommendation"),
            count: raggedOverflowCount,
            columns: [],
            examples: raggedOverflowExamples
        });
        deduct(8, false);
    }

    // Optional (unchecked by default) fixes
    // (13) Recurring stray units in numeric columns
    if (detectCounts.units > 0) {
        var unitSummaryExamples = [];
        for (var uc = 0; uc < colCount; uc++) {
            if (colMeta[uc].extractedUnit) {
                pushExample(unitSummaryExamples, tKey("utils.datasetDoctor.examples.col_unit", { column: colMeta[uc].name, unit: colMeta[uc].extractedUnit }));
            }
        }
        optionalFixes.push({
            id: "strip_units",
            optionKey: "strip_units",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.strip_units.title", detectCounts.units, { count: detectCounts.units }),
            plainWhy: tKey("utils.datasetDoctor.issues.strip_units.why"),
            recommendation: tKey("utils.datasetDoctor.issues.strip_units.recommendation"),
            count: detectCounts.units,
            columns: detectCols.units,
            examples: detectExamples.units.length > 0 ? detectExamples.units : unitSummaryExamples
        });
        deduct(6, opts.strip_units);
    }

    // (14) Left/right-censored assay measurements
    if (detectCounts.censored > 0) {
        optionalFixes.push({
            id: "censored_values",
            optionKey: "censored_policy",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.censored_values.title", detectCounts.censored, { count: detectCounts.censored }),
            plainWhy: tKey("utils.datasetDoctor.issues.censored_values.why"),
            recommendation: tKey("utils.datasetDoctor.issues.censored_values.recommendation"),
            count: detectCounts.censored,
            columns: detectCols.censored,
            examples: detectExamples.censored
        });
        deduct(6, opts.censored_policy !== "keep");
    }

    // (15) Mixed-type poisoned numeric columns
    if (detectCounts.mixedNumeric > 0) {
        optionalFixes.push({
            id: "mixed_numeric",
            optionKey: "coerce_mixed_numeric",
            severity: "warning",
            title: tKey("utils.datasetDoctor.issues.mixed_numeric.title", {
                cells: tcKey("utils.datasetDoctor.issues.mixed_numeric.cell_count", detectCounts.mixedNumeric, { count: detectCounts.mixedNumeric }),
                columns: tcKey("utils.datasetDoctor.issues.mixed_numeric.column_word", detectCols.mixedNumeric.length)
            }),
            plainWhy: tKey("utils.datasetDoctor.issues.mixed_numeric.why"),
            recommendation: tKey("utils.datasetDoctor.issues.mixed_numeric.recommendation"),
            count: detectCounts.mixedNumeric,
            columns: detectCols.mixedNumeric,
            examples: detectExamples.mixedNumeric
        });
        deduct(12, opts.coerce_mixed_numeric);
    }

    // (16) Suspected sentinel missing codes
    if (detectedSentinels.length > 0) {
        var sentLabels = detectedSentinels.map(function(s) { return s.value; });
        optionalFixes.push({
            id: "sentinel_values",
            optionKey: "sentinel_values",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.sentinel_values.title", sentLabels.length, { labels: sentLabels.join(", ") }),
            plainWhy: tKey("utils.datasetDoctor.issues.sentinel_values.why"),
            recommendation: tKey("utils.datasetDoctor.issues.sentinel_values.recommendation"),
            count: sentinelTotalCount,
            columns: sentinelColsAll,
            examples: sentinelExamplesAll,
            candidates: detectedSentinels
        });
        var allSentinelsSelected = sentinelSelectedCount === detectedSentinels.length;
        scoreBefore -= 5;
        if (!allSentinelsSelected) {
            var remainingRatio = (detectedSentinels.length - sentinelSelectedCount) / detectedSentinels.length;
            scoreAfter -= Math.round(5 * remainingRatio);
        }
    }

    // (26) Categorical case / internal-whitespace label variants
    if (labelVariantCellCount > 0) {
        optionalFixes.push({
            id: "label_variants",
            optionKey: "merge_label_variants",
            severity: "warning",
            title: tKey("utils.datasetDoctor.issues.label_variants.title", {
                variants: tcKey("utils.datasetDoctor.issues.label_variants.variant_count", labelVariantDetailMap.length, { count: labelVariantDetailMap.length }),
                cells: tcKey("utils.datasetDoctor.issues.label_variants.cell_count", labelVariantCellCount, { count: labelVariantCellCount })
            }),
            plainWhy: tKey("utils.datasetDoctor.issues.label_variants.why"),
            recommendation: tKey("utils.datasetDoctor.issues.label_variants.recommendation"),
            count: labelVariantCellCount,
            columns: labelVariantCols,
            examples: labelVariantExamples,
            detailMap: labelVariantDetailMap
        });
        deduct(7, opts.merge_label_variants);
    }

    // (27) Mixed boolean encodings
    if (detectCols.booleans.length > 0) {
        optionalFixes.push({
            id: "mixed_booleans",
            optionKey: "standardize_booleans",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.mixed_booleans.title", detectCols.booleans.length, { count: detectCols.booleans.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.mixed_booleans.why"),
            recommendation: tKey("utils.datasetDoctor.issues.mixed_booleans.recommendation"),
            count: detectCounts.booleans,
            columns: detectCols.booleans,
            examples: detectExamples.booleans
        });
        deduct(5, opts.standardize_booleans);
    }

    // (23) Exact duplicate rows
    if (duplicateRowCount > 0) {
        optionalFixes.push({
            id: "duplicate_rows",
            optionKey: "deduplicate_rows",
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.duplicate_rows.title", duplicateRowCount, { count: duplicateRowCount }),
            plainWhy: tKey("utils.datasetDoctor.issues.duplicate_rows.why"),
            recommendation: tKey("utils.datasetDoctor.issues.duplicate_rows.recommendation"),
            count: duplicateRowCount,
            columns: [],
            examples: duplicateRowExamples
        });
        deduct(5, opts.deduplicate_rows);
    }

    // (28a) Constant (zero-variance) columns
    if (constantColNames.length > 0) {
        optionalFixes.push({
            id: "constant_cols",
            optionKey: "drop_constant_cols",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.constant_cols.title", constantColNames.length, { count: constantColNames.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.constant_cols.why"),
            recommendation: tKey("utils.datasetDoctor.issues.constant_cols.recommendation"),
            count: constantColNames.length,
            columns: constantColNames,
            examples: constantColNames.slice(0, MAX_EXAMPLES_PER_ISSUE)
        });
        deduct(4, opts.drop_constant_cols);
    }

    // (28b) High-missingness columns (> 50% NA)
    if (highNaColNames.length > 0) {
        optionalFixes.push({
            id: "high_na_cols",
            optionKey: "drop_high_na_threshold",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.high_na_cols.title", highNaColNames.length, { count: highNaColNames.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.high_na_cols.why"),
            recommendation: tKey("utils.datasetDoctor.issues.high_na_cols.recommendation"),
            count: highNaColNames.length,
            columns: highNaColNames,
            examples: highNaColNames.slice(0, MAX_EXAMPLES_PER_ISSUE)
        });
        deduct(5, opts.drop_high_na_threshold > 0 && highNaOverThresholdCount === highNaColNames.length);
    }

    // (20b) Header special characters (optional)
    if (headerPlan.specialCharCols.length > 0) {
        optionalFixes.push({
            id: "header_special_chars",
            optionKey: "sanitize_header_chars",
            severity: "info",
            title: tcKey("utils.datasetDoctor.issues.header_special_chars.title", headerPlan.specialCharCols.length, { count: headerPlan.specialCharCols.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.header_special_chars.why"),
            recommendation: tKey("utils.datasetDoctor.issues.header_special_chars.recommendation"),
            count: headerPlan.specialCharCols.length,
            columns: headerPlan.specialCharCols,
            examples: headerPlan.specialExamples
        });
        deduct(2, opts.sanitize_header_chars);
    }

    // (24) Suspected transposed matrix
    if (isSuspectedTransposed) {
        optionalFixes.push({
            id: "transposed_matrix",
            optionKey: "transpose",
            severity: "warning",
            title: tKey("utils.datasetDoctor.issues.transposed_matrix.title", { rows: nonEmptyRowCount, cols: nonEmptyColIndices.length }),
            plainWhy: tKey("utils.datasetDoctor.issues.transposed_matrix.why"),
            recommendation: tKey("utils.datasetDoctor.issues.transposed_matrix.recommendation"),
            count: nonEmptyColIndices.length,
            columns: colCount > 0 ? [colMeta[0].name] : [],
            examples: [tKey("utils.datasetDoctor.examples.transpose_shape", { rowsIn: nonEmptyRowCount, colsIn: nonEmptyColIndices.length, rowsOut: nonEmptyColIndices.length - 1, colsOut: nonEmptyRowCount + 1 })]
        });
        deduct(10, opts.transpose);
    }

    // (25) Excel date-mangled gene symbols (advisory only, never auto-edited)
    if (excelDateGeneCount > 0) {
        advisories.push({
            id: "excel_date_genes",
            optionKey: null,
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.excel_date_genes.title", excelDateGeneCount, { count: excelDateGeneCount }),
            plainWhy: tKey("utils.datasetDoctor.issues.excel_date_genes.why"),
            recommendation: tKey("utils.datasetDoctor.issues.excel_date_genes.recommendation"),
            count: excelDateGeneCount,
            columns: colCount > 0 ? [colMeta[0].name] : [],
            examples: excelDateGenes
        });
        deduct(4, false);
    }

    // Duplicate sample ID advisory
    if (duplicateSampleIds.length > 0) {
        advisories.push({
            id: "duplicate_sample_ids",
            optionKey: null,
            severity: "warning",
            title: tcKey("utils.datasetDoctor.issues.duplicate_sample_ids.title", duplicateSampleIds.length, { column: colMeta[0].name }),
            plainWhy: tKey("utils.datasetDoctor.issues.duplicate_sample_ids.why", { column: colMeta[0].name }),
            recommendation: tKey("utils.datasetDoctor.issues.duplicate_sample_ids.recommendation"),
            count: duplicateSampleIds.length,
            columns: [colMeta[0].name],
            examples: duplicateSampleIds.map(function(id) { return colMeta[0].name + ": " + JSON.stringify(id); })
        });
    }

    // Clamp readiness scores and cap blocking scores <= 35
    var hasUnclosedQuote = state.unclosedQuoteLine !== null && typeof state.unclosedQuoteLine !== "undefined";
    scoreBefore = Math.max(0, Math.min(100, Math.round(scoreBefore)));
    scoreAfter = Math.max(0, Math.min(100, Math.round(scoreAfter)));
    if (hasUnclosedQuote || geomBlockedBefore) {
        scoreBefore = Math.min(35, scoreBefore);
    }
    if (hasUnclosedQuote || geomBlockedAfter) {
        scoreAfter = Math.min(35, scoreAfter);
    }

    // Determine auto-open status
    var hasAutoOpenOptional = false;
    for (var oi = 0; oi < optionalFixes.length; oi++) {
        if (AUTO_OPEN_OPTIONAL_IDS[optionalFixes[oi].id]) {
            hasAutoOpenOptional = true;
            break;
        }
    }
    var hasAutoOpenIssues = blocking.length > 0 || safeFixes.length > 0 || hasAutoOpenOptional;

    // Missing token breakdown sorted by frequency descending
    var missingTokens = Object.keys(missingTokenMap).map(function(k) {
        return missingTokenMap[k];
    }).sort(function(a, b) {
        return b.count - a.count;
    });

    // (29) Downstream ML & Discovery Processing Advisor
    var mlRecommendations = buildMlRecommendations(
        colMeta,
        colPostStats,
        columnDiagnostics,
        keptColIndices,
        rowCompSums,
        opts.transpose ? rowsOut : evalRowCount,
        colsOut,
        detectCounts.censored > 0
    );

    // Release retained valueCounts objects
    for (var vr = 0; vr < colCount; vr++) {
        colPostStats[vr].valueCounts = null;
    }

    var hasFormatConversion = state.sourceKind === "excel" ||
        Boolean(state.hasBom) ||
        Boolean(isLegacyEnc) ||
        Boolean(state.hasNulBytes) ||
        (state.lineEndings && state.lineEndings !== "LF") ||
        state.sepDirective !== null ||
        (state.skipRows || 0) > 0 ||
        (state.delimiter && state.delimiter !== ",");

    var hasFixesToApply = hasFormatConversion ||
        summary.total_cells_changed > 0 ||
        summary.headers_renamed > 0 ||
        summary.empty_rows_dropped > 0 ||
        summary.empty_cols_dropped > 0 ||
        summary.ragged_rows_fixed > 0 ||
        summary.duplicates_removed > 0 ||
        summary.constant_cols_dropped > 0 ||
        summary.high_na_cols_dropped > 0 ||
        summary.transposed;

    var canUploadOriginal = state.sourceKind !== "excel" && !hasUnclosedQuote && !geomBlockedBefore;

    var diagnosis = {
        options: opts,
        scoreBefore: scoreBefore,
        scoreAfter: scoreAfter,
        hasAutoOpenIssues: hasAutoOpenIssues,
        hasFixesToApply: hasFixesToApply,
        canUploadOriginal: canUploadOriginal,
        issues: {
            blocking: blocking,
            safeFixes: safeFixes,
            optionalFixes: optionalFixes,
            advisories: advisories
        },
        missingTokens: missingTokens,
        detectedSentinels: detectedSentinels,
        columnDiagnostics: columnDiagnostics,
        mlRecommendations: mlRecommendations,
        summary: summary,
        stats: {
            fileName: state.fileName || "dataset.csv",
            fileSize: state.fileSize || 0,
            sourceKind: state.sourceKind || "delimited",
            isSampled: Boolean(state.isSampled),
            sampleBytes: state.sampleBytes || 0,
            encoding: state.encoding || "UTF-8",
            hasBom: Boolean(state.hasBom),
            hasNulBytes: Boolean(state.hasNulBytes),
            nulCount: state.nulCount || 0,
            hasReplacementChars: Boolean(state.hasReplacementChars),
            replacementCount: state.replacementCount || 0,
            lineEndings: state.lineEndings || "LF",
            sepDirective: state.sepDirective || null,
            detectedDelimiter: state.detectedDelimiter || ",",
            delimiter: state.delimiter || ",",
            detectedSkipRows: state.detectedSkipRows || 0,
            skipRows: state.skipRows || 0,
            unclosedQuoteLine: state.unclosedQuoteLine !== undefined ? state.unclosedQuoteLine : null,
            sheetNames: state.sheetNames ? state.sheetNames.slice() : [],
            sheetMeta: state.sheetMeta ? state.sheetMeta.slice() : [],
            activeSheet: state.activeSheet || null,
            excelFormulaErrorCount: state.excelFormulaErrorCount || 0,
            rowsTotal: authRowsTotal,
            colsTotal: authColsTotal,
            sampleRows: rowCount,
            sampleCols: colCount,
            rowsAfter: rowsOut,
            colsAfter: colsOut,
            rescuedNumericCols: rescuedNumericCols,
            disguisedNaTotal: totalDisguisedNa,
            blockingCount: blocking.length,
            safeFixCount: safeFixes.length,
            optionalFixCount: optionalFixes.length,
            advisoryCount: advisories.length
        },
        serverDiagnostics: state.serverDiagnostics || null
    };

    // Build filtered headers & rows if full output or transposed preview is requested
    var finalHeaders = null;
    var finalRows = null;
    if (cleanedRowsBuffer !== null) {
        var keptSet = new Array(colCount);
        for (var ks = 0; ks < colCount; ks++) {
            keptSet[ks] = !columnDiagnostics[ks].dropped;
        }
        var projectedHeaders = [];
        for (var ph = 0; ph < keptColIndices.length; ph++) {
            projectedHeaders.push(headerPlan.cleaned[keptColIndices[ph]]);
        }
        var projectedRows = new Array(cleanedRowsBuffer.length);
        for (var pr = 0; pr < cleanedRowsBuffer.length; pr++) {
            var fullRow = cleanedRowsBuffer[pr];
            var nextRow = [];
            for (var pcIdx = 0; pcIdx < fullRow.length; pcIdx++) {
                if (pcIdx >= colCount || keptSet[pcIdx]) {
                    nextRow.push(fullRow[pcIdx]);
                }
            }
            projectedRows[pr] = nextRow;
        }
        if (opts.transpose) {
            if (collectFullOutput) {
                var tFull = transposeMatrix(projectedHeaders, projectedRows, opts);
                finalHeaders = tFull.headers;
                finalRows = tFull.rows;
            } else {
                finalHeaders = projectedHeaders;
                finalRows = projectedRows;
            }
        } else {
            finalHeaders = projectedHeaders;
            finalRows = projectedRows;
        }
    }

    var preview = null;
    if (!collectFullOutput) {
        if (opts.transpose) {
            preview = buildTransposedPreview(finalHeaders || [], finalRows || [], opts, rowCount, colCount, rowsOut, colsOut);
        } else {
            var previewCols = new Array(previewColLimit);
            for (var pv = 0; pv < previewColLimit; pv++) {
                var cDiag = columnDiagnostics[pv];
                previewCols[pv] = {
                    index: pv,
                    originalName: cDiag.originalName,
                    cleanedName: cDiag.cleanedName,
                    headerChanged: cDiag.originalName !== cDiag.cleanedName,
                    dropped: cDiag.dropped,
                    dropReason: cDiag.dropReason,
                    rawType: cDiag.rawType,
                    cleanedType: cDiag.cleanedType,
                    rescuedNumeric: cDiag.rescuedNumeric
                };
            }
            for (var pvr = 0; pvr < previewRowsRaw.length; pvr++) {
                var pRow = previewRowsRaw[pvr];
                if (pRow.dropped) {
                    continue;
                }
                for (var pvc = 0; pvc < pRow.cells.length; pvc++) {
                    if (columnDiagnostics[pvc].dropped) {
                        pRow.cells[pvc].kind = "dropped";
                        pRow.cells[pvc].reason = "dropped_col";
                    }
                }
            }
            preview = {
                transposed: false,
                totalRowsBefore: rowCount,
                totalRowsAfter: rowsOut,
                totalColsBefore: colCount,
                totalColsAfter: colsOut,
                shownRows: previewRowsRaw.length,
                shownCols: previewCols.length,
                changedRowCount: changedRowCount,
                columns: previewCols,
                rows: previewRowsRaw
            };
        }
    }

    return {
        rawState: state,
        diagnosis: diagnosis,
        preview: preview,
        headers: finalHeaders,
        rows: finalRows
    };
}

/**
 * Re-run full 29-check diagnosis and 50x40 before/after diff preview for updated options.
 */
export function reanalyzeRawState(rawState, options) {
    var result = runDoctorPipeline(rawState, options, false);
    return {
        rawState: result.rawState,
        diagnosis: result.diagnosis,
        preview: result.preview
    };
}

/**
 * Serialize headers and 2D row arrays as clean UTF-8 RFC 4180 comma-delimited LF CSV text.
 */
export function serializeCsvRfc4180(headers, rows) {
    var safeHeaders = Array.isArray(headers) ? headers : [];
    var safeRows = Array.isArray(rows) ? rows : [];
    var lines = [];

    function escapeCell(val) {
        var s = val === null || typeof val === "undefined" ? "" : String(val);
        if (/[",\n\r]/.test(s)) {
            return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
    }

    function joinRow(arr) {
        var parts = new Array(arr.length);
        for (var i = 0; i < arr.length; i++) {
            parts[i] = escapeCell(arr[i]);
        }
        return parts.join(",");
    }

    if (safeHeaders.length > 0) {
        lines.push(joinRow(safeHeaders));
    }
    for (var r = 0; r < safeRows.length; r++) {
        lines.push(joinRow(Array.isArray(safeRows[r]) ? safeRows[r] : []));
    }

    return lines.length > 0 ? lines.join("\n") + "\n" : "";
}

/**
 * Apply cleaning options across all rows and columns of rawState and emit RFC 4180 CSV text.
 */
export function applyCleaningToRawState(rawState, options) {
    var result = runDoctorPipeline(rawState, options, true);
    var outHeaders = result.headers || [];
    var outRows = result.rows || [];
    var csvText = serializeCsvRfc4180(outHeaders, outRows);
    return {
        headers: outHeaders,
        rows: outRows,
        csvText: csvText,
        summary: result.diagnosis.summary,
        diagnosis: result.diagnosis
    };
}

/**
 * Create a browser File (with Blob fallback) wrapping cleaned RFC 4180 UTF-8 CSV output.
 */
export function createCleanedCsvFile(headers, rows, outputName) {
    var csvText = serializeCsvRfc4180(headers, rows);
    var safeName = outputName || "dataset_cleaned.csv";
    var mime = "text/csv;charset=utf-8";
    try {
        return new File([csvText], safeName, { type: mime });
    } catch (err) {
        var blob = new Blob([csvText], { type: mime });
        blob.name = safeName;
        blob.lastModifiedDate = new Date();
        return blob;
    }
}

function formatBytesHuman(bytes) {
    if (typeof bytes !== "number" || !isFinite(bytes) || bytes < 0) {
        return "0 B";
    }
    if (bytes < 1024) {
        return bytes + " B";
    }
    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(1) + " KiB";
    }
    return (bytes / (1024 * 1024)).toFixed(2) + " MiB";
}

/**
 * Build a readable, reproducible plain-text Methods-section audit report summarizing
 * detected format issues, applied repairs, token replacements, units, label merges,
 * advisories, and recommended PANDORA preprocessing steps.
 */
export function buildCleaningAuditReport(fileName, outputName, diagnosis, summary, options) {
    var diag = diagnosis || {};
    var stats = diag.stats || {};
    var sum = summary || diag.summary || {};
    var opts = normalizeDoctorOptions(options || diag.options);
    var issues = diag.issues || { blocking: [], safeFixes: [], optionalFixes: [], advisories: [] };
    var lines = [];

    lines.push("====================================================================");
    lines.push(tKey("utils.datasetDoctor.report.title"));
    lines.push("====================================================================");
    lines.push(tKey("utils.datasetDoctor.report.generated_utc", { timestamp: new Date().toISOString() }));
    lines.push(tKey("utils.datasetDoctor.report.input_filename", { name: fileName || stats.fileName || tKey("utils.datasetDoctor.report.unknown_filename") }));
    lines.push(tKey("utils.datasetDoctor.report.output_filename", { name: outputName || buildDefaultOutputName(fileName || stats.fileName, true) }));
    lines.push(tKey("utils.datasetDoctor.report.input_filesize", { size: formatBytesHuman(stats.fileSize || 0) }));
    if (stats.sourceKind === "excel") {
        lines.push(tKey("utils.datasetDoctor.report.mode_excel", { sheet: stats.activeSheet || "Sheet1" }));
    } else if (stats.sourceKind === "server") {
        lines.push(tKey("utils.datasetDoctor.report.mode_server"));
    } else if (stats.isSampled) {
        lines.push(tKey("utils.datasetDoctor.report.mode_sampled", { size: formatBytesHuman(stats.sampleBytes || HEAD_SAMPLE_BYTES) }));
    } else {
        lines.push(tKey("utils.datasetDoctor.report.mode_full"));
    }
    lines.push(
        stats.hasBom
            ? tKey("utils.datasetDoctor.report.encoding_line_bom", { encoding: stats.encoding || "UTF-8" })
            : tKey("utils.datasetDoctor.report.encoding_line", { encoding: stats.encoding || "UTF-8" })
    );
    lines.push(tKey("utils.datasetDoctor.report.line_endings", { endings: stats.lineEndings || "LF" }));
    if (stats.hasNulBytes) {
        lines.push(tKey("utils.datasetDoctor.report.nul_bytes", { count: stats.nulCount || 0 }));
    }
    if (stats.hasReplacementChars) {
        lines.push(tKey("utils.datasetDoctor.report.replacement_chars", { count: stats.replacementCount || 0 }));
    }
    lines.push(tKey("utils.datasetDoctor.report.delimiter_line", { detected: formatDelimiterLabel(stats.detectedDelimiter || ","), parsed: formatDelimiterLabel(stats.delimiter || ",") }));
    if (stats.sepDirective) {
        lines.push(tKey("utils.datasetDoctor.report.sep_directive", { sep: stats.sepDirective === "\t" ? "\\t" : stats.sepDirective }));
    }
    lines.push(tKey("utils.datasetDoctor.report.skipped_rows", { skip: stats.skipRows || 0, detected: stats.detectedSkipRows || 0 }));
    lines.push(tKey("utils.datasetDoctor.report.readiness_score", { before: typeof diag.scoreBefore === "number" ? diag.scoreBefore : 100, after: typeof diag.scoreAfter === "number" ? diag.scoreAfter : 100 }));
    lines.push(tKey("utils.datasetDoctor.report.dimensions_line", { rowsIn: stats.rowsTotal || sum.rows_in || 0, colsIn: stats.colsTotal || sum.cols_in || 0, rowsOut: sum.rows_out || 0, colsOut: sum.cols_out || 0 }));
    lines.push(tKey("utils.datasetDoctor.report.rescued_numeric_cols", { count: stats.rescuedNumericCols || 0 }));
    lines.push("");

    lines.push("--------------------------------------------------------------------");
    lines.push(tKey("utils.datasetDoctor.report.section_summary"));
    lines.push("--------------------------------------------------------------------");
    var metricRows = [
        [tKey("utils.datasetDoctor.report.metric_total_changed"), sum.total_cells_changed || 0],
        [tKey("utils.datasetDoctor.report.metric_disguised_na"), sum.na_tokens_replaced || 0],
        [tKey("utils.datasetDoctor.report.metric_custom_na"), sum.custom_na_replaced || 0],
        [tKey("utils.datasetDoctor.report.metric_inf"), sum.inf_replaced || 0],
        [tKey("utils.datasetDoctor.report.metric_decimal_comma"), sum.decimal_commas_fixed || 0],
        [tKey("utils.datasetDoctor.report.metric_thousands"), sum.thousands_stripped || 0],
        [tKey("utils.datasetDoctor.report.metric_units"), sum.units_stripped || 0],
        [tKey("utils.datasetDoctor.report.metric_censored", { policy: opts.censored_policy }), sum.censored_transformed || 0],
        [tKey("utils.datasetDoctor.report.metric_mixed"), sum.mixed_coerced || 0],
        [tKey("utils.datasetDoctor.report.metric_sentinels"), sum.sentinels_replaced || 0],
        [tKey("utils.datasetDoctor.report.metric_labels_merged"), sum.labels_merged || 0],
        [tKey("utils.datasetDoctor.report.metric_booleans"), sum.booleans_standardized || 0],
        [tKey("utils.datasetDoctor.report.metric_whitespace"), sum.whitespace_trimmed || 0],
        [tKey("utils.datasetDoctor.report.metric_headers_renamed"), sum.headers_renamed || 0],
        [tKey("utils.datasetDoctor.report.metric_empty_rows"), sum.empty_rows_dropped || 0],
        [tKey("utils.datasetDoctor.report.metric_empty_cols"), sum.empty_cols_dropped || 0],
        [tKey("utils.datasetDoctor.report.metric_ragged_rows"), sum.ragged_rows_fixed || 0],
        [tKey("utils.datasetDoctor.report.metric_duplicates"), sum.duplicates_removed || 0],
        [tKey("utils.datasetDoctor.report.metric_constant_cols"), sum.constant_cols_dropped || 0],
        [tKey("utils.datasetDoctor.report.metric_high_na_cols", { threshold: opts.drop_high_na_threshold || 0 }), sum.high_na_cols_dropped || 0],
        [tKey("utils.datasetDoctor.report.metric_transposed"), sum.transposed ? tKey("globals.common.yes") : tKey("globals.common.no")]
    ];
    for (var mr = 0; mr < metricRows.length; mr++) {
        var label = metricRows[mr][0];
        var padLen = Math.max(2, 46 - label.length);
        lines.push("  " + label + new Array(padLen + 1).join(" ") + metricRows[mr][1]);
    }
    if (opts.custom_na_tokens.length > 0) {
        lines.push(tKey("utils.datasetDoctor.report.custom_na_configured", { tokens: opts.custom_na_tokens.join(", ") }));
    }
    if (opts.sentinel_values.length > 0) {
        lines.push(tKey("utils.datasetDoctor.report.sentinels_replaced", { values: opts.sentinel_values.join(", ") }));
    }
    lines.push("");

    var missingTokens = Array.isArray(diag.missingTokens) ? diag.missingTokens : [];
    if (missingTokens.length > 0) {
        lines.push("--------------------------------------------------------------------");
        lines.push(tKey("utils.datasetDoctor.report.section_missing_tokens"));
        lines.push("--------------------------------------------------------------------");
        for (var mt = 0; mt < missingTokens.length; mt++) {
            var tok = missingTokens[mt];
            var actionText = tok.willConvert
                ? tKey("utils.datasetDoctor.report.action_converted")
                : tKey("utils.datasetDoctor.report.action_kept");
            if (tok.columns && tok.columns.length > 0) {
                lines.push(tKey("utils.datasetDoctor.report.token_row_cols", {
                    token: JSON.stringify(tok.token),
                    count: tok.count,
                    category: tok.category,
                    action: actionText,
                    columns: tok.columns.slice(0, 6).join(", ")
                }));
            } else {
                lines.push(tKey("utils.datasetDoctor.report.token_row", {
                    token: JSON.stringify(tok.token),
                    count: tok.count,
                    category: tok.category,
                    action: actionText
                }));
            }
        }
        lines.push("");
    }

    var extractedUnits = sum.extracted_units || {};
    var unitCols = Object.keys(extractedUnits);
    if (unitCols.length > 0) {
        lines.push("--------------------------------------------------------------------");
        lines.push(tKey("utils.datasetDoctor.report.section_units"));
        lines.push("--------------------------------------------------------------------");
        for (var ui = 0; ui < unitCols.length; ui++) {
            lines.push("  - " + unitCols[ui] + ": " + extractedUnits[unitCols[ui]]);
        }
        lines.push("");
    }

    var mergeMap = sum.label_merge_map || {};
    var mergeCols = Object.keys(mergeMap);
    if (mergeCols.length > 0) {
        lines.push("--------------------------------------------------------------------");
        lines.push(tKey("utils.datasetDoctor.report.section_label_merges"));
        lines.push("--------------------------------------------------------------------");
        for (var mc = 0; mc < mergeCols.length; mc++) {
            var colName = mergeCols[mc];
            var colMap = mergeMap[colName];
            var fromKeys = Object.keys(colMap);
            for (var fk = 0; fk < fromKeys.length; fk++) {
                lines.push("  - " + colName + ": " + JSON.stringify(fromKeys[fk]) + " -> " + JSON.stringify(colMap[fromKeys[fk]]));
            }
        }
        lines.push("");
    }

    function appendIssueGroup(heading, list) {
        if (!Array.isArray(list) || list.length === 0) {
            return;
        }
        lines.push("--------------------------------------------------------------------");
        lines.push(heading);
        lines.push("--------------------------------------------------------------------");
        for (var i = 0; i < list.length; i++) {
            var item = list[i];
            lines.push("  * " + item.title);
            if (item.recommendation) {
                lines.push(tKey("utils.datasetDoctor.report.issue_action", { recommendation: item.recommendation }));
            }
            if (item.examples && item.examples.length > 0) {
                lines.push(tKey("utils.datasetDoctor.report.issue_examples", { examples: item.examples.slice(0, 5).join(" ; ") }));
            }
        }
        lines.push("");
    }

    appendIssueGroup(tKey("utils.datasetDoctor.report.group_blocking"), issues.blocking);
    appendIssueGroup(tKey("utils.datasetDoctor.report.group_advisories"), issues.advisories);

    var ml = diag.mlRecommendations || { methods: [], reasons: [], notes: [], suggestedPreset: null };
    lines.push("--------------------------------------------------------------------");
    lines.push(tKey("utils.datasetDoctor.report.section_ml"));
    lines.push("--------------------------------------------------------------------");
    if (ml.suggestedPreset) {
        lines.push(tKey("utils.datasetDoctor.report.suggested_preset", { label: ml.suggestedPreset.label, tooltip: ml.suggestedPreset.tooltip }));
    }
    lines.push(tKey("utils.datasetDoctor.report.ordered_methods", { methods: ml.methods && ml.methods.length > 0 ? ml.methods.join(", ") : tKey("utils.datasetDoctor.report.none_required") }));
    if (ml.reasons && ml.reasons.length > 0) {
        for (var ri = 0; ri < ml.reasons.length; ri++) {
            lines.push("    - " + ml.reasons[ri].method + ": " + ml.reasons[ri].reason);
        }
    }
    if (ml.notes && ml.notes.length > 0) {
        lines.push(tKey("utils.datasetDoctor.report.statistical_notes"));
        for (var ni = 0; ni < ml.notes.length; ni++) {
            lines.push("    - " + ml.notes[ni].message);
        }
    }
    lines.push("");

    lines.push("--------------------------------------------------------------------");
    lines.push(tKey("utils.datasetDoctor.report.section_methods"));
    lines.push("--------------------------------------------------------------------");
    var preambleClause = (stats.skipRows || 0) > 0
        ? tcKey("utils.datasetDoctor.report.methods_preamble_clause", stats.skipRows, { count: stats.skipRows })
        : "";
    lines.push(
        tKey("utils.datasetDoctor.report.methods_summary", {
            inputName: fileName || stats.fileName || tKey("utils.datasetDoctor.report.default_dataset_name"),
            encoding: stats.encoding || "UTF-8",
            delimiter: formatDelimiterLabel(stats.delimiter || ","),
            preamble: preambleClause,
            outputName: outputName || buildDefaultOutputName(fileName || stats.fileName, true),
            rowsOut: sum.rows_out || 0,
            colsOut: sum.cols_out || 0,
            scoreBefore: typeof diag.scoreBefore === "number" ? diag.scoreBefore : 100,
            scoreAfter: typeof diag.scoreAfter === "number" ? diag.scoreAfter : 100,
            cellsChanged: sum.total_cells_changed || 0,
            naReplaced: sum.na_tokens_replaced || 0,
            policy: opts.censored_policy
        })
    );

    return lines.join("\n") + "\n";
}

/**
 * Generate a clean 12-row x 6-column example biomedical CSV template.
 */
export function buildSampleTemplateCsv() {
    var headers = ["Sample_ID", "Group", "Age", "IL6_pg_mL", "CRP_mg_L", "Score"];
    var rows = [
        ["S01", "Responder", "42", "4.8", "1.9", "78.4"],
        ["S02", "NonResponder", "58", "18.6", "9.4", "41.2"],
        ["S03", "Responder", "36", "3.5", "1.2", "84.0"],
        ["S04", "NonResponder", "64", "24.1", "12.7", "35.6"],
        ["S05", "Responder", "49", "6.2", "2.8", "73.5"],
        ["S06", "NonResponder", "53", "15.9", "7.6", "48.1"],
        ["S07", "Responder", "31", "2.9", "0.9", "88.2"],
        ["S08", "NonResponder", "61", "21.4", "11.3", "39.0"],
        ["S09", "Responder", "45", "5.4", "2.3", "76.8"],
        ["S10", "NonResponder", "56", "17.2", "8.5", "44.7"],
        ["S11", "Responder", "39", "4.1", "1.6", "81.9"],
        ["S12", "NonResponder", "67", "26.8", "14.1", "32.4"]
    ];
    return serializeCsvRfc4180(headers, rows);
}

/**
 * Trigger a browser download for a UTF-8 text payload and revoke its temporary object URL.
 */
export function triggerTextDownload(filename, content, mimeType) {
    if (typeof document === "undefined" || typeof window === "undefined") {
        return false;
    }
    var urlApi = window.URL || window.webkitURL;
    if (!urlApi || typeof urlApi.createObjectURL !== "function") {
        return false;
    }
    var blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    var url = urlApi.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename || "download.txt";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function() {
        urlApi.revokeObjectURL(url);
    }, 1000);
    return true;
}
