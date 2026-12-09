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
    parts.push(entry.uniqueCount === 2 ? "Binary (2 classes)" : entry.uniqueCount + " classes");
    if (entry.imbalanceRatio !== null) {
        parts.push(entry.imbalanceRatio <= 2.5 ? "well balanced (" + entry.imbalanceRatio.toFixed(1) + ":1)" : entry.imbalanceRatio.toFixed(1) + ":1 ratio");
    }
    if (entry.naRatio === 0) {
        parts.push("complete (0% NA)");
    } else {
        parts.push(formatPctLabel(entry.naRatio) + " missing");
    }
    if (entry.isGroupHint) {
        parts.push("recognized cohort label");
    }
    return parts.join(" · ");
}

function buildNumericReason(entry) {
    var parts = [];
    if (entry.naRatio === 0) {
        parts.push("0% NA");
    } else {
        parts.push(formatPctLabel(entry.naRatio) + " NA");
    }
    if (entry.hasRange) {
        parts.push("range " + formatShortNum(entry.minVal) + " to " + formatShortNum(entry.maxVal));
        if (entry.medianVal !== null) {
            parts.push("med " + formatShortNum(entry.medianVal));
        }
    }
    if (entry.isSkewed) {
        parts.push("right-skewed");
    }
    if (entry.isOutcomeNumHint) {
        parts.push("endpoint / clinical metric");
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
                label: "Compositional (CLR)",
                methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["clr", "center", "scale", "zv"]), { sort: true }),
                reason: "Most numeric features lie in [0, 1] or [0, 100]; centered log-ratio (clr) removes constant-sum distortion in relative frequencies and microbiome data.",
            });
        }
    }
    if (nCont >= 3 && nonNeg / nCont >= 0.85 && highDyn >= 2) {
        assayCues.push({
            key: "cytokine",
            label: "Cytokine / Count (log2_lod)",
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["log2_lod", "center", "scale", "zv"]), { sort: true }),
            reason: "Non-negative values span >4 decades (max > 10,000); log2_lod stabilizes extreme right-skewed intensities and counts.",
        });
        assayCues.push({
            key: "flow",
            label: "Flow MFI (asinh150)",
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["asinh150", "pareto", "zv", "nzv"]), { sort: true }),
            reason: "High dynamic-range positive fluorescence values; arcsinh(x/150) + Pareto scaling compresses bright tails while staying linear near zero.",
        });
    } else if (nCont >= 3 && nonNeg / nCont >= 0.85 && modDyn >= 2) {
        assayCues.push({
            key: "cytof",
            label: "CyTOF (asinh5)",
            methods: resolvePreProcessSelection((hasNa ? ["medianImpute"] : []).concat(["asinh5", "pareto", "zv", "nzv"]), { sort: true }),
            reason: "Non-negative moderate-range intensities detected; arcsinh(x/5) + Pareto scaling suits mass cytometry and linear marker scales.",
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
        prepReasons.push("missing entries detected (medianImpute)");
    }
    if (hasConstant) {
        prepReasons.push("constant column(s) removed (zv)");
    }
    if (isHighDim) {
        prepReasons.push("more features than samples (p > n, nzv)");
    }
    if (hasMixedScales) {
        prepReasons.push("feature ranges differ by >" + (scaleRatio >= 1000 ? "1,000x" : Math.round(scaleRatio) + "x") + " (center + scale)");
    } else if (hasNegative) {
        prepReasons.push("already signed/log-scale — center + scale equalizes variance");
    } else {
        prepReasons.push("equalizes feature contribution (center + scale)");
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
            rationale: prepReasons.join("; ") + ".",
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
    var nTxt = diag.totalRows > 0 ? diag.totalRows.toLocaleString() : "your";
    var pTxt = diag.numericCount.toLocaleString();
    var grpName = groupTop ? groupTop.original : "a categorical cohort column";

    if (mode === "overview") {
        return {
            goal: "Inspect distributions, skewness, extreme outliers, and pairwise trends across " + nTxt + " samples before running multivariate models.",
            howToRead: "Diagonal curves show each feature's shape (bell-shaped vs right-skewed). The first column you pick also sorts every row in the Table Plot tab so you can spot linked missingness patterns.",
            pitfall: "Selecting more than 5–6 features crowds the pairwise matrix and slows rendering. If a column has >10% NA, check Table Plot to verify missing values are not concentrated in one clinical group.",
            tip: diag.hasMixedScales || diag.isMostlySkewed
                ? "Your numeric spans are skewed or on mixed units — turning Preprocess ON (or checking right-skewed analytes before modeling) reveals hidden bimodality."
                : "Your leading features share fairly balanced scales — color by " + grpName + " to spot class separation early.",
        };
    }
    if (mode === "correlation") {
        return {
            goal: "Quantify co-expressed or redundant feature modules across " + pTxt + " numeric columns and relate baseline markers to continuous outcomes.",
            howToRead: "Hierarchical clustering order (hclust) groups positively correlated analytes into crisp diagonal blocks. Redundancy (>|0.85|) signals collinear predictors during ML training.",
            pitfall: "Pearson correlation measures strictly linear relationships and can be distorted by a single extreme outlier. Leaving NA handling on listwise deletion drops every patient missing even one feature.",
            tip: diag.isMostlySkewed
                ? "Because " + diag.skewedCount + " numeric features are right-skewed or span wide ranges, Spearman rank correlation + pairwise.complete.obs is safer here."
                : "Enable significance testing (with FDR p-value adjustment) under Correlation Settings before reporting pairwise associations in a manuscript.",
        };
    }
    if (mode === "clustering") {
        return {
            goal: "Discover coherent sample subgroups and co-regulated biomarker signatures simultaneously using a two-way clustered heatmap.",
            howToRead: "In PANDORA heatmaps, Columns = top categorical annotation bars (e.g. " + grpName + "), while Rows = the measured numeric features. Dendrogram branch heights reflect Euclidean/correlation dissimilarity.",
            pitfall: "Mixing annotations into numeric rows fails validation, and omitting center + scale lets one high-magnitude column (e.g. 10,000 MFI) flatten the color scale of smaller features (e.g. 0–1).",
            tip: "Start with 15–25 variable rows and 1–2 biological annotation bars so row labels remain legible, then inspect whether samples cluster by biology or by batch/donor.",
        };
    }
    if (mode === "pca") {
        return {
            goal: "Compress " + pTxt + " correlated measurements into orthogonal Principal Components (PC1, PC2, …) that explain the largest linear variance.",
            howToRead: "Check Scree plot first (how much variance PC1+PC2 capture), Individuals plot (colored by " + grpName + ") for group drift or outliers, and Variable Contribution / Cos2 to see which features drive each axis.",
            pitfall: "Never leave unique IDs or grouping labels inside the numeric input matrix — always put labels in Grouping variable so confidence ellipses are painted post-hoc without data leakage.",
            tip: diag.isHighDim
                ? "This is a wide table (p = " + pTxt + " > n = " + nTxt + "); focusing on the cleanest variable subset and enabling nzv + center + scale keeps the biplot readable."
                : "If PC1 separates samples by batch or acquisition plate instead of biology, adjust design or filter technical confounders before ML.",
        };
    }
    if (mode === "tsne") {
        var safePerp = diag.totalRows > 6 ? Math.max(5, Math.min(30, Math.floor((diag.totalRows - 1) / 4))) : 5;
        return {
            goal: "Reveal fine-grained nonlinear local neighborhoods and immune/cellular subclusters across " + nTxt + " observations.",
            howToRead: "Points sitting tightly together in a cluster share similar multivariate profiles. Color by " + grpName + " or overlay a continuous marker via Color variable, then inspect Cluster Markers.",
            pitfall: "Do not over-interpret the size of clusters or the empty gap between distant islands in t-SNE — t-SNE preserves local neighbors, not global Euclidean distances.",
            tip: diag.isSmallN
                ? "Only n = " + nTxt + " samples detected: t-SNE needs perplexity < (n - 1) / 3 and can look unstable below n = 30. Compare against PCA and Hierarchical clustering."
                : "Keep Auto-tune ON, or start near perplexity = " + safePerp + " for n = " + nTxt + " samples.",
        };
    }
    return {
        goal: "Build a fast nonlinear 2D manifold preserving both local subclusters and more macro-scale trajectory geometry than t-SNE.",
        howToRead: "Compare cluster colors (Louvain/KNN) against " + grpName + " (categorical) and continuous markers (Color variable). Adding a Grouping variable also unlocks supervised metric-learning UMAP tabs.",
        pitfall: "As with t-SNE, raw unscaled units or unexcluded ID columns warp nearest-neighbor graphs immediately. Always standardize features and verify clusters with PCA or differential markers.",
        tip: repeatedIds.length > 0
            ? "Repeated subject ID (" + repeatedIds[0].original + ") detected — try checking whether points cluster by donor rather than disease state."
            : (diag.isSmallN
                ? "With n = " + nTxt + " samples, UMAP embeddings are sensitive to random seed and neighbor count — cross-check with PCA."
                : "Start with clean scaled features and inspect Louvain Cluster Markers right beneath the interactive scatter plot."),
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
        headlineChips.push(diag.totalRows.toLocaleString() + " rows");
    }
    headlineChips.push(diag.numericCount + " numeric");
    if (groupingCandidates.length > 0) {
        headlineChips.push(groupingCandidates.length + (groupingCandidates.length === 1 ? " group col" : " group cols"));
    }
    if (diag.hasNa) {
        headlineChips.push(formatPctLabel(diag.overallNaPct, true) + " NA");
    }
    if (diag.assayCues.length > 0) {
        headlineChips.push(diag.assayCues[0].label);
    } else if (diag.isMostlySkewed) {
        headlineChips.push("Right-skewed");
    } else if (diag.hasMixedScales) {
        headlineChips.push("Mixed scales");
    }

    var cautions = [];
    if (repeatedIdColumns.length > 0) {
        cautions.push(
            "Repeated subject ID detected (" +
                repeatedIdColumns.map(function (r) { return r.original; }).slice(0, 2).join(", ") +
                ") — kept out of suggested numeric inputs to avoid donor-ID distortion."
        );
    }
    if (diag.isSmallN && (mode === "tsne" || mode === "umap")) {
        cautions.push(
            "Small sample size (n = " + totalRows + "): nonlinear embeddings can vary sharply by seed. Cross-check groupings in PCA and Hierarchical clustering."
        );
    }
    if (diag.highNaNumeric > 0 && (mode === "overview" || mode === "correlation")) {
        cautions.push(
            diag.highNaNumeric + " numeric column" + (diag.highNaNumeric === 1 ? " has" : "s have") +
                " >10% missing values — suggestions prioritize the cleanest columns first."
        );
    }

    // Tab-specific presets, clickable chip groups & 1-click starter recipe
    var presets = [];
    var starter = {
        label: "Apply starter recipe",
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
                label: "Top " + ovTop4.length + " cleanest variable",
                items: ovTop4.map(function (x) { return x.raw; }),
                tooltip: "Ideal compact grid (" + ovTop4.length + "x" + ovTop4.length + ") ranked by completeness, continuous range, and dispersion.",
            });
        }
        if (outcomeNumeric.length >= 2) {
            var ovOut = outcomeNumeric.slice(0, 4);
            presets.push({
                key: "ov_outcomes",
                target: "columns",
                label: "Endpoint / clinical (" + ovOut.length + ")",
                items: ovOut.map(function (x) { return x.raw; }),
                tooltip: "Recognized outcome, titer, fold-change, or clinical covariate columns.",
            });
        }
        if (ovTop6.length > 4) {
            presets.push({
                key: "ov_top6",
                target: "columns",
                label: "Top " + ovTop6.length + " features",
                items: ovTop6.map(function (x) { return x.raw; }),
                tooltip: "Slightly broader 6-column comparison for Distribution and Table Plot.",
            });
        }
        starter.columns = ovTop4.map(function (x) { return x.raw; });
        starter.grouping = topGroup ? topGroup.raw : null;
        starter.preProcessedData = diag.hasMixedScales || diag.isMostlySkewed;
        starter.summary =
            ovTop4.length + " readable features" +
            (topGroup ? " + group by " + topGroup.original : "") +
            (starter.preProcessedData ? " + scaled" : "");
    } else if (mode === "correlation") {
        var corrTop12 = pickDiverseTop(numericFeatures, 12);
        var corrTop20 = pickDiverseTop(numericFeatures, 20);
        if (corrTop12.length > 0) {
            presets.push({
                key: "corr_top12",
                target: "columns",
                label: "Top " + corrTop12.length + " cleanest variable",
                items: corrTop12.map(function (x) { return x.raw; }),
                tooltip: "Keeps axis labels legible while capturing the cleanest, most informative numeric markers.",
            });
        }
        if (outcomeNumeric.length >= 2) {
            var corrOut = outcomeNumeric.slice(0, 12);
            presets.push({
                key: "corr_outcomes",
                target: "columns",
                label: "Endpoints / fold-change (" + corrOut.length + ")",
                items: corrOut.map(function (x) { return x.raw; }),
                tooltip: "Compare correlations strictly across outcome, antibody, viral load, or clinical endpoints.",
            });
        }
        if (corrTop20.length > 12) {
            presets.push({
                key: "corr_top20",
                target: "columns",
                label: "Top " + corrTop20.length + " features",
                items: corrTop20.map(function (x) { return x.raw; }),
                tooltip: "Broader correlation map for detecting co-regulated biomarker blocks.",
            });
        }
        starter.columns = corrTop12.map(function (x) { return x.raw; });
        starter.correlationMethod = recommendedCorrMethod;
        starter.naAction = "pairwise.complete.obs";
        starter.reorderCorrelation = "hclust";
        starter.preProcess = diag.assayCues.length > 0 ? diag.assayCues[0].methods : [];
        starter.summary =
            corrTop12.length + " features · " +
            (recommendedCorrMethod === "spearman" ? "Spearman" : "Pearson") +
            " · hclust · pairwise NA";
    } else if (mode === "clustering") {
        var clTop20 = pickDiverseTop(numericFeatures, 20);
        var clTop35 = pickDiverseTop(numericFeatures, 35);
        if (clTop20.length > 0) {
            presets.push({
                key: "cl_top20",
                target: "rows",
                label: "Top " + clTop20.length + " feature rows",
                items: clTop20.map(function (x) { return x.raw; }),
                tooltip: "Readable two-way heatmap prioritizing low-missingness numeric features with wide spread.",
            });
        }
        if (clTop35.length > 20) {
            presets.push({
                key: "cl_top35",
                target: "rows",
                label: "Top " + clTop35.length + " feature rows",
                items: clTop35.map(function (x) { return x.raw; }),
                tooltip: "Richer signature heatmap showing broader pathway/panel clustering.",
            });
        }
        if (outcomeNumeric.length >= 2) {
            presets.push({
                key: "cl_outcomes",
                target: "rows",
                label: "Endpoints / clinical (" + outcomeNumeric.length + ")",
                items: outcomeNumeric.map(function (x) { return x.raw; }),
                tooltip: "Cluster samples across continuous outcome or clinical biomarker rows.",
            });
        }
        starter.grouping = topTwoGroups.map(function (g) { return g.raw; });
        starter.rows = clTop20.map(function (x) { return x.raw; });
        starter.preProcess = preferredPreProcess;
        starter.summary =
            (topTwoGroups.length > 0 ? topTwoGroups.length + " annotation bar" + (topTwoGroups.length > 1 ? "s" : "") + " + " : "") +
            clTop20.length + " numeric rows + " + preferredPreProcess.join(", ");
    } else {
        // PCA, t-SNE, UMAP share feature selection + grouping + exclusion + preprocessing
        var cap = numericFeatures.length > 50 ? 50 : numericFeatures.length;
        var embTop = pickDiverseTop(numericFeatures, cap);
        var embTop25 = pickDiverseTop(numericFeatures, 25);
        if (embTop.length > 0) {
            presets.push({
                key: mode + "_top",
                target: "columns",
                label: cap === numericFeatures.length ? "All " + cap + " clean numeric" : "Top " + cap + " cleanest numeric",
                items: embTop.map(function (x) { return x.raw; }),
                tooltip: "Excludes IDs, constants, and categorical labels while keeping the most complete variable numeric features.",
            });
        }
        if (embTop25.length >= 8 && numericFeatures.length > 30) {
            presets.push({
                key: mode + "_top25",
                target: "columns",
                label: "Compact top 25",
                items: embTop25.map(function (x) { return x.raw; }),
                tooltip: "Faster embedding with reduced noise from sparse or low-spread variables.",
            });
        }
        starter.columns = embTop.map(function (x) { return x.raw; });
        starter.grouping = topGroup ? [topGroup.raw] : [];
        starter.excluded = excludeCandidates.concat(repeatedIdColumns).map(function (x) { return x.raw; });
        starter.preProcess = preferredPreProcess;
        if (mode === "tsne") {
            starter.perplexity = safePerp;
        }
        starter.summary =
            embTop.length + " numeric cols" +
            (topGroup ? " · color by " + topGroup.original : "") +
            (starter.excluded.length > 0 ? " · exclude " + starter.excluded.length + " ID/const" : "") +
            " · " + preferredPreProcess.join(", ");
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
            ? diag.skewedCount + " of " + diag.numericCount + " numeric features are right-skewed or span wide scales — Spearman rank correlation resists outliers."
            : "Feature distributions look reasonably symmetric — Pearson captures linear relationships (switch to Spearman if outliers appear).",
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

