/**
 * Programmatic column profiler and educational starter-recipe generator
 * for all six Discovery (unsupervised_learning/editing) tabs:
 *   overview, correlation, clustering, pca, tsne, umap.
 *
 * Consumes the existing column metadata array & summary produced by
 * /plots/editing/overview/getAvaliableColumns without extra network requests.
 * Strictly ES5/Babel-6 compatible (no ?., ??, or object spread).
 */

import { resolvePreProcessSelection } from "@/utils/preprocessing";
import { tKey, tcKey } from "@/utils/i18n";

var UNIQUE_ID_RE = /^(id|row[_ .-]?id|sample[_ .-]?id|index|id[_ .-]?index|accession|barcode|uuid|case[_ .-]?id|cell[_ .-]?id|replicate[_ .-]?id|gsm[_ .-]?id)$/i;
var ENTITY_ID_RE = /^(patient|subject|donor|mouse|animal|participant|subid|individual|volunteer)[_ .-]?id\d*$|^subid\d*$|^donor[_ .-]?name$/i;
var GROUP_HINT_RE = /(outcome|response|responder|status|severity|diagnosis|disease|stim|stimulation|cell[_ .-]?type|population|group|infancy[_ .-]?vac|vaccine|genotype|treatment|behavior|icu|tb[_ .-]?status|phenotype|subtype|age[_ .-]?group|sex|gender|class|cohort|batch|timepoint|region|arm|cluster|lund|event|label)/i;
var OUTCOME_NUM_RE = /(fold[_ .-]?change|_fc$|^fc_|_fc_|hai|igg|iga|igm|titer|neutraliz|hfd|hospital[_ .-]?free|vent[_ .-]?free|viral[_ .-]?load|np[_ .-]?load|clinical[_ .-]?score|sofa|apache|charlson|acuity|age|bmi|os[_ .-]?months|survival|tmb|mutation[_ .-]?burden|calprotectin|crp|ferritin|ddimer|lactate|days[_ .-]?pso|days[_ .-]?from[_ .-]?onset|dfso|length[_ .-]?of[_ .-]?stay|z[_ .-]?score)/i;
var EXCLUDE_PREF_RE = /(id|index|barcode|uuid|accession|timestamp|date|replicate)/i;

function toNum(val) {
    if (val === null || typeof val === "undefined" || val === "") {
        return null;
    }
    var n = Number(val);
    return isFinite(n) ? n : null;
}

function normalizeNaRatio(col) {
    var pct = toNum(col.na_percentage);
    if (pct === null) {
        return 0;
    }
    if (pct > 1) {
        return Math.min(1, Math.max(0, pct / 100));
    }
    return Math.min(1, Math.max(0, pct));
}

function normalizeTopLevels(rawLevels) {
    if (!Array.isArray(rawLevels)) {
        return [];
    }
    var out = [];
    for (var i = 0; i < rawLevels.length; i++) {
        var lv = rawLevels[i];
        if (!lv || typeof lv !== "object") {
            continue;
        }
        var label = typeof lv.label !== "undefined" && lv.label !== null ? String(lv.label) : "";
        var count = toNum(lv.count);
        var pct = toNum(lv.pct);
        if (label !== "" && count !== null) {
            out.push({
                label: label,
                count: count,
                pct: pct !== null ? pct : 0,
            });
        }
    }
    return out;
}

export function formatShortNum(val) {
    if (val === null || typeof val === "undefined" || !isFinite(Number(val))) {
        return "—";
    }
    var n = Number(val);
    var abs = Math.abs(n);
    if (abs === 0) {
        return "0";
    }
    if (abs >= 100000 || abs < 0.001) {
        return n.toExponential(1);
    }
    if (abs >= 100) {
        return Math.round(n).toLocaleString();
    }
    if (abs >= 10) {
        return n.toFixed(1).replace(/\.0$/, "");
    }
    return n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function formatPctLabel(ratioOrPct, isAlreadyPct) {
    var p = toNum(ratioOrPct);
    if (p === null || p <= 0) {
        return "0%";
    }
    var val = isAlreadyPct ? p : p * 100;
    if (val < 1) {
        return "<1%";
    }
    return (val >= 10 ? Math.round(val) : Number(val.toFixed(1))) + "%";
}

function resolveTotalRows(summary, rawColumns) {
    if (summary && typeof summary === "object") {
        var candidates = [summary.total_rows, summary.rows, summary.n_rows, summary.observations];
        for (var i = 0; i < candidates.length; i++) {
            var n = toNum(candidates[i]);
            if (n !== null && n > 0) {
                return Math.round(n);
            }
        }
    }
    var maxSum = 0;
    for (var j = 0; j < rawColumns.length; j++) {
        var col = rawColumns[j];
        if (!col) {
            continue;
        }
        var naCnt = toNum(col.na_count);
        var naPct = normalizeNaRatio(col);
        if (naCnt !== null && naCnt > 0 && naPct > 0.01) {
            var est = Math.round(naCnt / naPct);
            if (est > maxSum) {
                maxSum = est;
            }
        }
        var u = toNum(col.unique_count);
        if (u !== null && u > maxSum) {
            maxSum = u;
        }
    }
    return maxSum;
}

function normalizeColumns(rawColumns, summary) {
    var list = Array.isArray(rawColumns) ? rawColumns : [];
    var totalRows = resolveTotalRows(summary, list);
    var entries = [];

    for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (!c || !c.remapped) {
            continue;
        }
        var original = String(c.original || c.remapped).trim();
        var remapped = String(c.remapped);
        var position = toNum(c.position);
        if (position === null) {
            position = i;
        }
        var uniqueCount = toNum(c.non_na_unique);
        if (uniqueCount === null) {
            uniqueCount = toNum(c.unique_count);
        }
        var naRatio = normalizeNaRatio(c);
        var naCount = toNum(c.na_count);
        var isNumeric = Number(c.valid_numeric) === 1;
        var isValidZv = Number(c.valid_zv) === 1;
        var isValid10p = Number(c.valid_10p) === 1;
        var isConstant = Number(c.is_constant) === 1 || (uniqueCount !== null && uniqueCount <= 1);
        var backendIdLike = Number(c.is_id_like) === 1;
        var isBinary = uniqueCount === 2;
        var isUniqueIdName = UNIQUE_ID_RE.test(original);
        var isEntityIdName = ENTITY_ID_RE.test(original);
        var isRowUnique = totalRows >= 5 && uniqueCount !== null && naRatio === 0 && uniqueCount >= totalRows;
        var isIdLike = backendIdLike || isUniqueIdName || (isEntityIdName && isRowUnique) || (!isNumeric && isRowUnique && totalRows >= 10);
        var isRepeatedId = !isIdLike && isEntityIdName && uniqueCount !== null && uniqueCount >= 3;

        var minVal = toNum(c.min);
        var medianVal = toNum(c.median);
        var maxVal = toNum(c.max);
        var hasRange = isNumeric && minVal !== null && maxVal !== null && maxVal > minVal;
        var span = hasRange ? maxVal - minVal : 0;

        var isSkewed = false;
        var spreadScore = 0;
        if (hasRange) {
            var sdVal = toNum(c.sd);
            var denom = medianVal !== null ? Math.max(Math.abs(medianVal), 0.05) : 1;
            var relSpan = Math.log(1 + span / denom) / Math.LN10;
            var decadeSpan = minVal >= 0 && maxVal > 0 ? Math.log(maxVal / Math.max(minVal, 0.01)) / Math.LN10 : relSpan;
            var sdBonus = sdVal !== null && sdVal > 0 ? Math.log(1 + sdVal / denom) / Math.LN10 : 0;
            spreadScore = Math.min(4, relSpan * 0.55 + Math.min(4, decadeSpan) * 0.35 + sdBonus * 0.4);

            if (medianVal !== null) {
                var upper = maxVal - medianVal;
                var lower = medianVal - minVal;
                if (minVal >= 0 && ((lower > 0 && upper / lower > 3.2) || (lower === 0 && upper > 0) || (medianVal > 0 && maxVal / medianVal > 5))) {
                    isSkewed = true;
                }
            }
        }

        var topLevels = normalizeTopLevels(c.top_levels);
        var minClassCount = toNum(c.min_class_count);
        var imbalanceRatio = toNum(c.imbalance_ratio);
        var hasImbalanceWarning = imbalanceRatio !== null && imbalanceRatio >= 4;
        var hasMinorityWarning = minClassCount !== null && minClassCount < 5;

        var isSparseFloat =
            isNumeric &&
            naRatio > 0.5 &&
            topLevels.some(function (lv) {
                return /\.\d+/.test(lv.label);
            });

        entries.push({
            original: original,
            remapped: remapped,
            position: position,
            uniqueCount: uniqueCount !== null ? uniqueCount : 0,
            naRatio: naRatio,
            naCount: naCount !== null ? naCount : 0,
            isNumeric: isNumeric,
            isValidZv: isValidZv,
            isValid10p: isValid10p,
            isConstant: isConstant,
            isIdLike: isIdLike,
            isRepeatedId: isRepeatedId,
            isBinary: isBinary,
            isSparseFloat: isSparseFloat,
            hasRange: hasRange,
            minVal: minVal,
            medianVal: medianVal,
            maxVal: maxVal,
            span: span,
            spreadScore: spreadScore,
            isSkewed: isSkewed,
            topLevels: topLevels,
            minClassCount: minClassCount,
            imbalanceRatio: imbalanceRatio,
            hasImbalanceWarning: hasImbalanceWarning,
            hasMinorityWarning: hasMinorityWarning,
            isGroupHint: GROUP_HINT_RE.test(original),
            isOutcomeNumHint: OUTCOME_NUM_RE.test(original),
            isExcludePref: EXCLUDE_PREF_RE.test(original),
            raw: c,
        });
    }

    entries.sort(function (a, b) {
        return a.position - b.position;
    });

    return {
        entries: entries,
        totalRows: totalRows,
    };
}

function isGroupingEligibleForMode(entry, mode) {
    if (!entry || entry.isConstant || entry.isIdLike || entry.isSparseFloat || entry.naRatio >= 0.9) {
        return false;
    }
    if (mode === "overview") {
        return entry.uniqueCount >= 2 && entry.uniqueCount <= 15;
    }
    if (mode === "clustering") {
        return entry.isValid10p && entry.uniqueCount >= 2 && entry.uniqueCount <= 15;
    }
    if (mode === "pca" || mode === "tsne" || mode === "umap") {
        return entry.isValid10p && entry.uniqueCount >= 2;
    }
    return false;
}

function buildGroupReason(entry) {
    var parts = [];
    parts.push(
        entry.uniqueCount === 2
            ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.binary_classes")
            : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.n_classes", { count: entry.uniqueCount })
    );
    if (entry.imbalanceRatio !== null) {
        parts.push(
            entry.imbalanceRatio <= 2.5
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.well_balanced", { ratio: entry.imbalanceRatio.toFixed(1) })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.imbalance_ratio", { ratio: entry.imbalanceRatio.toFixed(1) })
        );
    }
    if (entry.naRatio === 0) {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.complete_no_na"));
    } else {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.pct_missing", { pct: formatPctLabel(entry.naRatio) }));
    }
    if (entry.isGroupHint) {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.group_reason.recognized_cohort"));
    }
    return parts.join(" · ");
}

function buildNumericReason(entry) {
    var parts = [];
    if (entry.naRatio === 0) {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.zero_na"));
    } else {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.pct_na", { pct: formatPctLabel(entry.naRatio) }));
    }
    if (entry.hasRange) {
        parts.push(
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.range", {
                min: formatShortNum(entry.minVal),
                max: formatShortNum(entry.maxVal),
            })
        );
        if (entry.medianVal !== null) {
            parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.median", { median: formatShortNum(entry.medianVal) }));
        }
    }
    if (entry.isSkewed) {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.right_skewed"));
    }
    if (entry.isOutcomeNumHint) {
        parts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.numeric_reason.endpoint_metric"));
    }
    return parts.join(" · ");
}

function rankGroupingCandidates(entries, mode) {
    var list = [];
    for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (!isGroupingEligibleForMode(e, mode)) {
            continue;
        }
        var score = 0;
        if (e.isRepeatedId) {
            score -= 60;
        }
        if (e.isGroupHint) {
            score += 34;
        }
        if (!e.isNumeric) {
            score += 22;
        }
        if (e.uniqueCount === 2) {
            score += 18;
        } else if (e.uniqueCount <= 4) {
            score += 14;
        } else if (e.uniqueCount <= 8) {
            score += 8;
        } else if (e.uniqueCount <= 12) {
            score += 2;
        } else {
            score -= 10;
        }
        if (!e.hasMinorityWarning && !e.hasImbalanceWarning) {
            score += 12;
        } else if (e.hasMinorityWarning) {
            score -= 8;
        }
        score -= e.naRatio * 35;
        // Mild preference for metadata placed near the front of the CSV
        score += Math.max(0, 8 - e.position * 0.4);

        list.push({
            entry: e,
            score: score,
            reason: buildGroupReason(e),
        });
    }

    list.sort(function (a, b) {
        if (Math.abs(b.score - a.score) > 0.01) {
            return b.score - a.score;
        }
        return a.entry.position - b.entry.position;
    });

    return list.map(function (item) {
        return {
            original: item.entry.original,
            remapped: item.entry.remapped,
            position: item.entry.position,
            uniqueCount: item.entry.uniqueCount,
            naRatio: item.entry.naRatio,
            imbalanceRatio: item.entry.imbalanceRatio,
            minClassCount: item.entry.minClassCount,
            hasWarning: item.entry.hasMinorityWarning || item.entry.hasImbalanceWarning,
            topLevels: item.entry.topLevels,
            isRepeatedId: item.entry.isRepeatedId,
            reason: item.reason,
            raw: item.entry.raw,
        };
    });
}

function rankNumericFeatures(entries, mode) {
    var list = [];
    for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (!e.isNumeric || e.isConstant || e.isIdLike || e.isRepeatedId || e.isExcludePref) {
            continue;
        }
        if (mode === "correlation" && !e.isValidZv) {
            continue;
        }
        if (!e.hasRange || e.uniqueCount <= 2) {
            continue;
        }
        // Skip coarse ordinal category flags (e.g. 1..3 age_cat) when plenty of continuous features exist
        var isCoarseOrdinal = e.uniqueCount <= 5 && e.minVal !== null && e.maxVal !== null && e.maxVal - e.minVal <= 5;
        var completeness = 1 - e.naRatio;
        var richness = Math.min(1, Math.log(1 + e.uniqueCount) / Math.log(26));
        var lowNaBonus = e.naRatio <= 0.1 ? 22 : (e.naRatio <= 0.25 ? 8 : -16);
        var ordinalPenalty = isCoarseOrdinal ? -24 : 0;
        var score = completeness * 40 + lowNaBonus + richness * 18 + e.spreadScore * 7 + ordinalPenalty;

        list.push({
            entry: e,
            score: score,
            isCoarseOrdinal: isCoarseOrdinal,
            reason: buildNumericReason(e),
        });
    }

    list.sort(function (a, b) {
        if (Math.abs(b.score - a.score) > 0.01) {
            return b.score - a.score;
        }
        return a.entry.position - b.entry.position;
    });

    return list.map(function (item) {
        return {
            original: item.entry.original,
            remapped: item.entry.remapped,
            position: item.entry.position,
            uniqueCount: item.entry.uniqueCount,
            naRatio: item.entry.naRatio,
            minVal: item.entry.minVal,
            medianVal: item.entry.medianVal,
            maxVal: item.entry.maxVal,
            span: item.entry.span,
            spreadScore: item.entry.spreadScore,
            isSkewed: item.entry.isSkewed,
            isOutcomeNumHint: item.entry.isOutcomeNumHint,
            reason: item.reason,
            raw: item.entry.raw,
        };
    });
}

function detectAssayAndDiagnostics(entries, numericList, totalRows, summary) {
    var continuous = numericList.filter(function (c) {
        return c.minVal !== null && c.maxVal !== null && c.maxVal > c.minVal && c.uniqueCount > 4;
    });
    var nCont = continuous.length;
    var nonNeg = 0;
    var highDyn = 0;
    var modDyn = 0;
    var unitFrac = 0;
    var pctFrac = 0;
    var skewedCount = 0;
    var minSpan = Infinity;
    var maxSpan = 0;
    var highNaNumeric = 0;
    var anyNaNumeric = 0;

    for (var i = 0; i < nCont; i++) {
        var nc = continuous[i];
        if (nc.naRatio > 0) {
            anyNaNumeric += 1;
        }
        if (nc.naRatio > 0.1) {
            highNaNumeric += 1;
        }
        if (nc.isSkewed) {
            skewedCount += 1;
        }
        if (nc.span > 0) {
            if (nc.span < minSpan) {
                minSpan = nc.span;
            }
            if (nc.span > maxSpan) {
                maxSpan = nc.span;
            }
        }
        if (nc.minVal >= 0) {
            nonNeg += 1;
            if (nc.maxVal > 10000) {
                highDyn += 1;
            } else if (nc.maxVal > 100) {
                modDyn += 1;
            }
            if (nc.maxVal <= 1.05) {
                unitFrac += 1;
            } else if (nc.maxVal <= 100.5) {
                pctFrac += 1;
            }
        }
    }

    var overallNaPct = summary && toNum(summary.overall_na_pct) !== null ? toNum(summary.overall_na_pct) : 0;
    if (overallNaPct > 0 && overallNaPct <= 1) {
        overallNaPct = overallNaPct * 100;
    }
    var hasNa = overallNaPct > 0 || anyNaNumeric > 0;
    var hasConstant = entries.some(function (e) {
        return e.isConstant;
    });
    var isHighDim = totalRows > 0 && nCont > totalRows;
    var isSmallN = totalRows > 0 && totalRows < 30;
    var scaleRatio = minSpan > 0 && minSpan < Infinity && maxSpan > 0 ? maxSpan / minSpan : 1;
    var hasMixedScales = nCont >= 2 && scaleRatio >= 10;
    var isMostlySkewed = nCont >= 2 && (skewedCount / nCont >= 0.35 || highDyn >= 2);
    var hasNegative = nCont >= 3 && nonNeg / nCont < 0.7;

    var assayCues = [];
    if (nCont >= 3 && nonNeg / nCont >= 0.85 && (unitFrac / nCont >= 0.7 || pctFrac / nCont >= 0.7)) {
        var isUnitBeta = unitFrac / nCont >= 0.7 && nCont >= 30 && entries.some(function (e) {
            return /^cg\d{5,}$/i.test(e.original);
        });
        if (!isUnitBeta) {
            assayCues.push({
                key: "compositional",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.compositional_label"),
                methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["clr", "center", "scale", "zv"]), { sort: true }),
                reason: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.compositional_reason"),
            });
        }
    }
    if (nCont >= 3 && nonNeg / nCont >= 0.85 && highDyn >= 2) {
        assayCues.push({
            key: "cytokine",
            label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.cytokine_label"),
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["log2_lod", "center", "scale", "zv"]), { sort: true }),
            reason: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.cytokine_reason"),
        });
        assayCues.push({
            key: "flow",
            label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.flow_label"),
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["asinh150", "pareto", "zv", "nzv"]), { sort: true }),
            reason: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.flow_reason"),
        });
    } else if (nCont >= 3 && nonNeg / nCont >= 0.85 && modDyn >= 2) {
        assayCues.push({
            key: "cytof",
            label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.cytof_label"),
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["asinh5", "pareto", "zv", "nzv"]), { sort: true }),
            reason: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.assay_cues.cytof_reason"),
        });
    }

    var baseMethods = [];
    if (hasNa) {
        baseMethods.push("medianImpute");
    }
    if (hasConstant) {
        baseMethods.push("zv");
    }
    if (isHighDim) {
        baseMethods.push("nzv");
    }
    if (nCont > 0 || baseMethods.length === 0) {
        baseMethods.push("center", "scale");
    }
    var recommendedMethods = resolvePreProcessSelection(baseMethods, { sort: true });
    var prepReasons = [];
    if (hasNa) {
        prepReasons.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.missing_entries"));
    }
    if (hasConstant) {
        prepReasons.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.constant_removed"));
    }
    if (isHighDim) {
        prepReasons.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.high_dim"));
    }
    if (hasMixedScales) {
        prepReasons.push(
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.mixed_scales", {
                ratio: scaleRatio >= 1000 ? "1,000" : String(Math.round(scaleRatio)),
            })
        );
    } else if (hasNegative) {
        prepReasons.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.already_signed"));
    } else {
        prepReasons.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.equalize_contribution"));
    }

    return {
        totalRows: totalRows,
        totalCols: entries.length,
        numericCount: numericList.length,
        hasNa: hasNa,
        overallNaPct: overallNaPct,
        anyNaNumeric: anyNaNumeric,
        highNaNumeric: highNaNumeric,
        hasConstant: hasConstant,
        isHighDim: isHighDim,
        isSmallN: isSmallN,
        hasMixedScales: hasMixedScales,
        scaleRatio: scaleRatio,
        isMostlySkewed: isMostlySkewed,
        skewedCount: skewedCount,
        assayCues: assayCues,
        recommendedPreProcess: {
            methods: recommendedMethods,
            rationale: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.prep_reasons.rationale_sentence", {
                reasons: prepReasons.join("; "),
            }),
        },
    };
}

function pickDiverseTop(numericList, limit) {
    // Prefer low-NA (<=15%) columns first, preserving quality ranking; fall back to lowest-NA remaining
    var clean = [];
    var rest = [];
    for (var i = 0; i < numericList.length; i++) {
        if (numericList[i].naRatio <= 0.15) {
            clean.push(numericList[i]);
        } else {
            rest.push(numericList[i]);
        }
    }
    rest.sort(function (a, b) {
        if (Math.abs(a.naRatio - b.naRatio) > 0.02) {
            return a.naRatio - b.naRatio;
        }
        return b.spreadScore - a.spreadScore;
    });
    return clean.concat(rest).slice(0, limit);
}

function getLearnContent(mode, diag, repeatedIds, groupTop) {
    var hasRowCount = diag.totalRows > 0;
    var nTxt = hasRowCount ? diag.totalRows.toLocaleString() : "";
    var pTxt = diag.numericCount.toLocaleString();
    var grpName = groupTop
        ? groupTop.original
        : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.default_group");

    if (mode === "overview") {
        return {
            goal: hasRowCount
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.goal", { rows: nTxt })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.goal_generic"),
            howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.how_to_read"),
            pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.pitfall"),
            tip: diag.hasMixedScales || diag.isMostlySkewed
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.tip_skewed")
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.overview.tip_balanced", { group: grpName }),
        };
    }
    if (mode === "correlation") {
        return {
            goal: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.correlation.goal", { features: pTxt }),
            howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.correlation.how_to_read"),
            pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.correlation.pitfall"),
            tip: diag.isMostlySkewed
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.correlation.tip_skewed", { count: diag.skewedCount })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.correlation.tip_symmetric"),
        };
    }
    if (mode === "clustering") {
        return {
            goal: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.clustering.goal"),
            howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.clustering.how_to_read", { group: grpName }),
            pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.clustering.pitfall"),
            tip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.clustering.tip"),
        };
    }
    if (mode === "pca") {
        return {
            goal: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.pca.goal", { features: pTxt }),
            howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.pca.how_to_read", { group: grpName }),
            pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.pca.pitfall"),
            tip: diag.isHighDim
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.pca.tip_high_dim", { features: pTxt, rows: nTxt })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.pca.tip_standard"),
        };
    }
    if (mode === "tsne") {
        var safePerp = diag.totalRows > 6 ? Math.max(5, Math.min(30, Math.floor((diag.totalRows - 1) / 4))) : 5;
        return {
            goal: hasRowCount
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.goal", { rows: nTxt })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.goal_generic"),
            howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.how_to_read", { group: grpName }),
            pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.pitfall"),
            tip: diag.isSmallN
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.tip_small_n", { rows: nTxt })
                : (hasRowCount
                    ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.tip_standard", { perplexity: safePerp, rows: nTxt })
                    : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.tsne.tip_standard_generic", { perplexity: safePerp })),
        };
    }
    return {
        goal: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.goal"),
        howToRead: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.how_to_read", { group: grpName }),
        pitfall: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.pitfall"),
        tip: repeatedIds.length > 0
            ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.tip_repeated_id", { column: repeatedIds[0].original })
            : (diag.isSmallN
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.tip_small_n", { rows: nTxt })
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.learn.umap.tip_standard")),
    };
}

export function buildDiscoveryGuide(mode, rawColumns, summary) {
    var parsed = normalizeColumns(rawColumns, summary);
    var entries = parsed.entries;
    var totalRows = parsed.totalRows;

    var groupingCandidates = rankGroupingCandidates(entries, mode);
    var numericFeatures = rankNumericFeatures(entries, mode);
    var excludeCandidates = entries
        .filter(function (e) {
            return e.isIdLike || e.isConstant;
        })
        .map(function (e) {
            return {
                original: e.original,
                remapped: e.remapped,
                kind: e.isConstant ? "constant" : "ID-like",
                raw: e.raw,
            };
        });
    var repeatedIdColumns = entries
        .filter(function (e) {
            return e.isRepeatedId;
        })
        .map(function (e) {
            return {
                original: e.original,
                remapped: e.remapped,
                uniqueCount: e.uniqueCount,
                raw: e.raw,
            };
        });
    var outcomeNumeric = numericFeatures
        .filter(function (f) {
            return f.isOutcomeNumHint;
        })
        .slice(0, 10);

    var diag = detectAssayAndDiagnostics(entries, numericFeatures, totalRows, summary);
    var topGroup = groupingCandidates.length > 0 && !groupingCandidates[0].isRepeatedId ? groupingCandidates[0] : (groupingCandidates[0] || null);
    var topTwoGroups = groupingCandidates
        .filter(function (g) {
            return !g.isRepeatedId;
        })
        .slice(0, 2);

    var headlineChips = [];
    if (diag.totalRows > 0) {
        headlineChips.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.rows", { count: diag.totalRows.toLocaleString() }));
    }
    headlineChips.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.numeric", { count: diag.numericCount }));
    if (groupingCandidates.length > 0) {
        headlineChips.push(tcKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.group_cols", groupingCandidates.length, { count: groupingCandidates.length }));
    }
    if (diag.hasNa) {
        headlineChips.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.pct_na", { pct: formatPctLabel(diag.overallNaPct, true) }));
    }
    if (diag.assayCues.length > 0) {
        headlineChips.push(diag.assayCues[0].label);
    } else if (diag.isMostlySkewed) {
        headlineChips.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.right_skewed"));
    } else if (diag.hasMixedScales) {
        headlineChips.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.headline.mixed_scales"));
    }

    var cautions = [];
    if (repeatedIdColumns.length > 0) {
        cautions.push(
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.cautions.repeated_id", {
                columns: repeatedIdColumns.map(function (r) { return r.original; }).slice(0, 2).join(", "),
            })
        );
    }
    if (diag.isSmallN && (mode === "tsne" || mode === "umap")) {
        cautions.push(
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.cautions.small_n", { rows: totalRows })
        );
    }
    if (diag.highNaNumeric > 0 && (mode === "overview" || mode === "correlation")) {
        cautions.push(
            tcKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.cautions.high_na", diag.highNaNumeric, { count: diag.highNaNumeric })
        );
    }

    // Tab-specific presets, clickable chip groups & 1-click starter recipe
    var presets = [];
    var starter = {
        label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.label"),
        summary: "",
        columns: null,
        rows: null,
        grouping: null,
        excluded: null,
        preProcess: null,
        preProcessedData: null,
        correlationMethod: null,
        naAction: null,
        reorderCorrelation: null,
        perplexity: null,
    };

    var safePerp = totalRows > 6 ? Math.max(5, Math.min(30, Math.floor((totalRows - 1) / 4))) : 5;
    var recommendedCorrMethod = diag.isMostlySkewed ? "spearman" : "pearson";
    var preferredPreProcess = diag.assayCues.length > 0 ? diag.assayCues[0].methods : diag.recommendedPreProcess.methods;

    if (mode === "overview") {
        var ovTop4 = pickDiverseTop(numericFeatures, 4);
        var ovTop6 = pickDiverseTop(numericFeatures, 6);
        if (ovTop4.length > 0) {
            presets.push({
                key: "ov_top4",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_top4_label", { count: ovTop4.length }),
                items: ovTop4.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_top4_tooltip", { count: ovTop4.length }),
            });
        }
        if (outcomeNumeric.length >= 2) {
            var ovOut = outcomeNumeric.slice(0, 4);
            presets.push({
                key: "ov_outcomes",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_outcomes_label", { count: ovOut.length }),
                items: ovOut.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_outcomes_tooltip"),
            });
        }
        if (ovTop6.length > 4) {
            presets.push({
                key: "ov_top6",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_top6_label", { count: ovTop6.length }),
                items: ovTop6.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.ov_top6_tooltip"),
            });
        }
        starter.columns = ovTop4.map(function (x) { return x.raw; });
        starter.grouping = topGroup ? topGroup.raw : null;
        starter.preProcessedData = diag.hasMixedScales || diag.isMostlySkewed;
        var ovParts = [
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.overview_base", { count: ovTop4.length }),
        ];
        if (topGroup) {
            ovParts.push(
                tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.overview_group_part", { group: topGroup.original })
            );
        }
        if (starter.preProcessedData) {
            ovParts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.overview_scaled_part"));
        }
        starter.summary = ovParts.join(" + ");
    } else if (mode === "correlation") {
        var corrTop12 = pickDiverseTop(numericFeatures, 12);
        var corrTop20 = pickDiverseTop(numericFeatures, 20);
        if (corrTop12.length > 0) {
            presets.push({
                key: "corr_top12",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_top12_label", { count: corrTop12.length }),
                items: corrTop12.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_top12_tooltip"),
            });
        }
        if (outcomeNumeric.length >= 2) {
            var corrOut = outcomeNumeric.slice(0, 12);
            presets.push({
                key: "corr_outcomes",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_outcomes_label", { count: corrOut.length }),
                items: corrOut.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_outcomes_tooltip"),
            });
        }
        if (corrTop20.length > 12) {
            presets.push({
                key: "corr_top20",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_top20_label", { count: corrTop20.length }),
                items: corrTop20.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.corr_top20_tooltip"),
            });
        }
        starter.columns = corrTop12.map(function (x) { return x.raw; });
        starter.correlationMethod = recommendedCorrMethod;
        starter.naAction = "pairwise.complete.obs";
        starter.reorderCorrelation = "hclust";
        starter.preProcess = diag.assayCues.length > 0 ? diag.assayCues[0].methods : [];
        var methodDisplay =
            recommendedCorrMethod === "spearman"
                ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.method_spearman")
                : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.method_pearson");
        starter.summary = tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.correlation_summary", {
            count: corrTop12.length,
            method: methodDisplay,
        });
    } else if (mode === "clustering") {
        var clTop20 = pickDiverseTop(numericFeatures, 20);
        var clTop35 = pickDiverseTop(numericFeatures, 35);
        if (clTop20.length > 0) {
            presets.push({
                key: "cl_top20",
                target: "rows",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_top20_label", { count: clTop20.length }),
                items: clTop20.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_top20_tooltip"),
            });
        }
        if (clTop35.length > 20) {
            presets.push({
                key: "cl_top35",
                target: "rows",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_top35_label", { count: clTop35.length }),
                items: clTop35.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_top35_tooltip"),
            });
        }
        if (outcomeNumeric.length >= 2) {
            presets.push({
                key: "cl_outcomes",
                target: "rows",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_outcomes_label", { count: outcomeNumeric.length }),
                items: outcomeNumeric.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.cl_outcomes_tooltip"),
            });
        }
        starter.grouping = topTwoGroups.map(function (g) { return g.raw; });
        starter.rows = clTop20.map(function (x) { return x.raw; });
        starter.preProcess = preferredPreProcess;
        var clParts = [];
        if (topTwoGroups.length > 0) {
            clParts.push(
                tcKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.clustering_annotations", topTwoGroups.length, { count: topTwoGroups.length })
            );
        }
        clParts.push(tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.clustering_rows", { count: clTop20.length }));
        clParts.push(preferredPreProcess.join(", "));
        starter.summary = clParts.join(" + ");
    } else {
        // PCA, t-SNE, UMAP share feature selection + grouping + exclusion + preprocessing
        var cap = numericFeatures.length > 50 ? 50 : numericFeatures.length;
        var embTop = pickDiverseTop(numericFeatures, cap);
        var embTop25 = pickDiverseTop(numericFeatures, 25);
        if (embTop.length > 0) {
            presets.push({
                key: mode + "_top",
                target: "columns",
                label:
                    cap === numericFeatures.length
                        ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.emb_all_clean_label", { count: cap })
                        : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.emb_top_clean_label", { count: cap }),
                items: embTop.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.emb_top_tooltip"),
            });
        }
        if (embTop25.length >= 8 && numericFeatures.length > 30) {
            presets.push({
                key: mode + "_top25",
                target: "columns",
                label: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.emb_top25_label"),
                items: embTop25.map(function (x) { return x.raw; }),
                tooltip: tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.presets.emb_top25_tooltip"),
            });
        }
        starter.columns = embTop.map(function (x) { return x.raw; });
        starter.grouping = topGroup ? [topGroup.raw] : [];
        starter.excluded = excludeCandidates.concat(repeatedIdColumns).map(function (x) { return x.raw; });
        starter.preProcess = preferredPreProcess;
        if (mode === "tsne") {
            starter.perplexity = safePerp;
        }
        var embParts = [
            tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.embedding_cols", { count: embTop.length }),
        ];
        if (topGroup) {
            embParts.push(
                tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.embedding_color_by", { group: topGroup.original })
            );
        }
        if (starter.excluded.length > 0) {
            embParts.push(
                tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.starter.embedding_exclude", { count: starter.excluded.length })
            );
        }
        embParts.push(preferredPreProcess.join(", "));
        starter.summary = embParts.join(" · ");
    }

    var featureChipLimit = mode === "overview" ? 7 : 8;
    var colorCandidates = (mode === "tsne" || mode === "umap")
        ? (outcomeNumeric.length > 0 ? outcomeNumeric.slice(0, 5) : pickDiverseTop(numericFeatures, 5))
        : [];

    return {
        mode: mode,
        headlineChips: headlineChips,
        cautions: cautions,
        diagnostics: diag,
        groupingCandidates: groupingCandidates.slice(0, 5),
        featureCandidates: pickDiverseTop(numericFeatures, featureChipLimit),
        colorCandidates: colorCandidates,
        excludeCandidates: excludeCandidates,
        repeatedIdColumns: repeatedIdColumns,
        recommendedCorrMethod: recommendedCorrMethod,
        recommendedCorrReason: diag.isMostlySkewed
            ? tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.corr_reason.skewed", {
                  skewed: diag.skewedCount,
                  total: diag.numericCount,
              })
            : tKey("views.apps.unsupervised_learning.editing.components.discoverySuggestions.corr_reason.symmetric"),
        recommendedPerplexity: safePerp,
        presets: presets,
        starter: starter,
        learn: getLearnContent(mode, diag, repeatedIdColumns, topGroup),
    };
}

export function toggleColumnItem(list, col) {
    var arr = Array.isArray(list) ? list.slice() : [];
    var key = col && typeof col === "object" ? col.remapped : col;
    if (!key) {
        return arr;
    }
    var idx = -1;
    for (var i = 0; i < arr.length; i++) {
        var cur = arr[i] && typeof arr[i] === "object" ? arr[i].remapped : arr[i];
        if (cur === key) {
            idx = i;
            break;
        }
    }
    if (idx >= 0) {
        arr.splice(idx, 1);
    } else {
        arr.push(col);
    }
    return arr;
}

export function mergeUniqueColumns(list, additions) {
    var arr = Array.isArray(list) ? list.slice() : [];
    var seen = Object.create(null);
    for (var i = 0; i < arr.length; i++) {
        var k = arr[i] && typeof arr[i] === "object" ? arr[i].remapped : arr[i];
        if (k) {
            seen[k] = true;
        }
    }
    var add = Array.isArray(additions) ? additions : [];
    for (var j = 0; j < add.length; j++) {
        var item = add[j];
        var ak = item && typeof item === "object" ? item.remapped : item;
        if (ak && !seen[ak]) {
            seen[ak] = true;
            arr.push(item);
        }
    }
    return arr;
}

export function removeColumnsByKeys(list, toRemove) {
    var arr = Array.isArray(list) ? list : [];
    var drop = Object.create(null);
    var rem = Array.isArray(toRemove) ? toRemove : [toRemove];
    for (var i = 0; i < rem.length; i++) {
        var rk = rem[i] && typeof rem[i] === "object" ? rem[i].remapped : rem[i];
        if (rk) {
            drop[rk] = true;
        }
    }
    return arr.filter(function (item) {
        var k = item && typeof item === "object" ? item.remapped : item;
        return !k || !drop[k];
    });
}

