/**
 * Canonical preprocessing rules, symmetric conflict guard, assay presets,
 * and helpers.R:265-272 pipeline ordering.
 * Strictly ES5/Babel-6 compatible (no ?., ??, or object spread).
 */
import { tKey } from "@/utils/i18n";

export var PREPROCESS_ORDER = [
    "asinh5",
    "asinh150",
    "log2_lod",
    "clr",
    "zv",
    "nzv",
    "conditionalX",
    "medianImpute",
    "bagImpute",
    "knnImpute",
    "expoTrans",
    "YeoJohnson",
    "BoxCox",
    "center",
    "scale",
    "range",
    "pareto",
    "pca",
    "ica",
    "spatialSign",
    "corr"
];

export var IMPUTATION_METHODS = ["medianImpute", "knnImpute", "bagImpute"];

export var PREPROCESS_RULES = [
    { value: "asinh5", incompatible: ["asinh150", "log2_lod", "clr"], disabled: false },
    { value: "asinh150", incompatible: ["asinh5", "log2_lod", "clr"], disabled: false },
    { value: "log2_lod", incompatible: ["asinh5", "asinh150", "clr"], disabled: false },
    { value: "clr", incompatible: ["asinh5", "asinh150", "log2_lod"], disabled: false },
    { value: "pareto", incompatible: ["center", "scale", "range"], disabled: false },
    { value: "BoxCox", incompatible: ["YeoJohnson", "range"], disabled: false },
    { value: "YeoJohnson", incompatible: ["BoxCox"], disabled: false },
    { value: "expoTrans", incompatible: [], disabled: true },
    { value: "center", incompatible: ["pca", "spatialSign", "pareto", "range"], disabled: false },
    { value: "scale", incompatible: ["range", "pca", "spatialSign", "pareto"], disabled: false },
    { value: "range", incompatible: ["center", "scale", "BoxCox", "knnImpute", "pareto"], disabled: false },
    { value: "knnImpute", incompatible: ["range", "bagImpute", "medianImpute"], disabled: false },
    { value: "bagImpute", incompatible: ["medianImpute", "knnImpute"], disabled: false },
    { value: "medianImpute", incompatible: ["bagImpute", "knnImpute"], disabled: false },
    { value: "pca", incompatible: ["ica", "scale", "center"], disabled: true },
    { value: "spatialSign", incompatible: ["scale", "center"], disabled: true },
    { value: "corr", incompatible: [], disabled: false },
    { value: "zv", incompatible: [], disabled: false },
    { value: "nzv", incompatible: [], disabled: false },
    { value: "conditionalX", incompatible: [], disabled: true }
];

function defineAssayPreset(key, labelGetter, tooltipGetter, methods) {
    var preset = {
        key: key,
        methods: methods
    };
    Object.defineProperty(preset, "label", {
        enumerable: true,
        configurable: true,
        get: labelGetter
    });
    Object.defineProperty(preset, "tooltip", {
        enumerable: true,
        configurable: true,
        get: tooltipGetter
    });
    return preset;
}

export var ASSAY_PRESETS = [
    defineAssayPreset(
        "cytof",
        function () {
            return tKey("utils.core.preprocessing.presets.cytof.label");
        },
        function () {
            return tKey("utils.core.preprocessing.presets.cytof.tooltip");
        },
        ["asinh5", "zv", "nzv", "pareto"]
    ),
    defineAssayPreset(
        "flow",
        function () {
            return tKey("utils.core.preprocessing.presets.flow.label");
        },
        function () {
            return tKey("utils.core.preprocessing.presets.flow.tooltip");
        },
        ["asinh150", "zv", "nzv", "pareto"]
    ),
    defineAssayPreset(
        "cytokine",
        function () {
            return tKey("utils.core.preprocessing.presets.cytokine.label");
        },
        function () {
            return tKey("utils.core.preprocessing.presets.cytokine.tooltip");
        },
        ["log2_lod", "zv", "center", "scale"]
    ),
    defineAssayPreset(
        "compositional",
        function () {
            return tKey("utils.core.preprocessing.presets.compositional.label");
        },
        function () {
            return tKey("utils.core.preprocessing.presets.compositional.tooltip");
        },
        ["clr", "zv", "center", "scale"]
    ),
    defineAssayPreset(
        "standard",
        function () {
            return tKey("utils.core.preprocessing.presets.standard.label");
        },
        function () {
            return tKey("utils.core.preprocessing.presets.standard.tooltip");
        },
        ["center", "scale"]
    )
];

export var DEFAULT_EDITING_PREPROCESS = ["zv", "nzv", "medianImpute", "center", "scale", "corr"];

export function buildPreProcessConflictMap(rules) {
    var list = Array.isArray(rules) ? rules : PREPROCESS_RULES;
    var map = Object.create(null);
    for (var i = 0; i < list.length; i++) {
        var opt = list[i];
        if (!opt || !opt.value) {
            continue;
        }
        if (!map[opt.value]) {
            map[opt.value] = [];
        }
        var peers = Array.isArray(opt.incompatible) ? opt.incompatible : [];
        for (var j = 0; j < peers.length; j++) {
            var other = peers[j];
            if (map[opt.value].indexOf(other) === -1) {
                map[opt.value].push(other);
            }
            if (!map[other]) {
                map[other] = [];
            }
            if (map[other].indexOf(opt.value) === -1) {
                map[other].push(opt.value);
            }
        }
    }
    return map;
}

export var PREPROCESS_CONFLICT_MAP = buildPreProcessConflictMap(PREPROCESS_RULES);

var ENABLED_METHOD_SET = (function() {
    var set = Object.create(null);
    for (var i = 0; i < PREPROCESS_RULES.length; i++) {
        if (!PREPROCESS_RULES[i].disabled) {
            set[PREPROCESS_RULES[i].value] = true;
        }
    }
    return set;
})();

export function hasImputationMethod(list) {
    if (!Array.isArray(list)) {
        return false;
    }
    for (var i = 0; i < list.length; i++) {
        if (IMPUTATION_METHODS.indexOf(list[i]) !== -1) {
            return true;
        }
    }
    return false;
}

export function sortPreProcessMethods(methods) {
    if (!Array.isArray(methods) || methods.length === 0) {
        return [];
    }
    return methods.slice().sort(function(a, b) {
        var ia = PREPROCESS_ORDER.indexOf(a);
        var ib = PREPROCESS_ORDER.indexOf(b);
        var ra = ia === -1 ? 999 : ia;
        var rb = ib === -1 ? 999 : ib;
        return ra - rb;
    });
}

/**
 * Filter to enabled methods, enforce symmetric mutual exclusion (most-recent wins),
 * and sort into canonical helpers.R:265-272 order.
 */
export function resolvePreProcessSelection(nextValues, options) {
    if (!Array.isArray(nextValues) || nextValues.length === 0) {
        return [];
    }
    var opts = options && typeof options === "object" ? options : {};
    var shouldSort = opts.sort !== false;
    var allowDisabled = opts.allowDisabled === true;

    var cleaned = [];
    for (var i = nextValues.length - 1; i >= 0; i--) {
        var val = typeof nextValues[i] === "string" ? nextValues[i].trim() : "";
        if (!val || (!allowDisabled && !ENABLED_METHOD_SET[val])) {
            continue;
        }
        if (cleaned.indexOf(val) !== -1) {
            continue;
        }
        var peers = PREPROCESS_CONFLICT_MAP[val] || [];
        var hasLaterConflict = false;
        for (var j = 0; j < cleaned.length; j++) {
            if (peers.indexOf(cleaned[j]) !== -1) {
                hasLaterConflict = true;
                break;
            }
        }
        if (!hasLaterConflict) {
            cleaned.unshift(val);
        }
    }
    return shouldSort ? sortPreProcessMethods(cleaned) : cleaned;
}

export function computePreProcessOptions(selectedValues, options) {
    var current = Array.isArray(selectedValues) ? selectedValues : [];
    var opts = options && typeof options === "object" ? options : {};
    var includeDisabled = opts.includeDisabled !== false;
    var out = [];

    for (var i = 0; i < PREPROCESS_RULES.length; i++) {
        var rule = PREPROCESS_RULES[i];
        if (!includeDisabled && rule.disabled) {
            continue;
        }
        var isSelected = current.indexOf(rule.value) !== -1;
        var conflicts = [];
        if (!rule.disabled && !isSelected) {
            var peers = PREPROCESS_CONFLICT_MAP[rule.value] || [];
            for (var j = 0; j < peers.length; j++) {
                if (current.indexOf(peers[j]) !== -1) {
                    conflicts.push(peers[j]);
                }
            }
        }
        out.push({
            value: rule.value,
            incompatible: rule.incompatible,
            disabled: rule.disabled,
            conflictsWith: conflicts,
            conflictHint:
                conflicts.length > 0
                    ? tKey("utils.core.preprocessing.incompatible_with", { methods: conflicts.join(", ") })
                    : "",
            effectiveDisabled: Boolean(rule.disabled || conflicts.length > 0)
        });
    }
    return out;
}

export function buildAssayPresetMethods(preset, hasNa) {
    if (!preset || !Array.isArray(preset.methods)) {
        return [];
    }
    var methods = preset.methods.slice();
    if (hasNa && methods.indexOf("medianImpute") === -1) {
        methods.push("medianImpute");
    }
    return resolvePreProcessSelection(methods, { sort: true });
}

export function isAssayPresetActive(preset, currentValues, hasNa) {
    var target = buildAssayPresetMethods(preset, hasNa);
    var current = Array.isArray(currentValues) ? currentValues : [];
    if (target.length === 0 || current.length !== target.length) {
        return false;
    }
    for (var i = 0; i < target.length; i++) {
        if (current.indexOf(target[i]) === -1) {
            return false;
        }
    }
    return true;
}
