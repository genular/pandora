<template>
    <div v-if="cards.length > 0" class="interp-kpi-grid">
        <div
            v-for="(card, idx) in cards"
            :key="'kpi-' + idx"
            class="interp-kpi-card"
            :class="card.tone ? 'is-' + card.tone : ''"
        >
            <div class="kpi-eyebrow">{{ card.eyebrow }}</div>
            <div class="kpi-main-row">
                <span class="kpi-value" :title="card.value">{{ card.value }}</span>
                <span v-if="card.badge" class="kpi-badge">{{ card.badge }}</span>
            </div>
            <div class="kpi-sub">{{ card.subtitle }}</div>
            <button
                v-if="card.actionText && card.actionEvent"
                type="button"
                class="kpi-action-link"
                @click="$emit(card.actionEvent, card.actionPayload)"
            >
                {{ card.actionText }} &rarr;
            </button>
        </div>
    </div>
</template>

<script>
function fmtSigned(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "-";
    }
    var d = typeof digits === "number" ? digits : 4;
    return (n >= 0 ? "+" : "") + n.toFixed(d);
}

function fmtNum(val, digits) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "-";
    }
    return n.toFixed(typeof digits === "number" ? digits : 3);
}

export default {
    name: "InterpretationKpiStrip",
    props: {
        activeMode: {
            type: String,
            default: "effects",
        },
        activeModel: {
            type: String,
            default: "",
        },
        compareModels: {
            type: Boolean,
            default: false,
        },
        effectType: {
            type: String,
            default: "pdp_ice",
        },
        surfaceType: {
            type: String,
            default: "ale_2d",
        },
        localView: {
            type: String,
            default: "shapley",
        },
        activeFeature: {
            type: String,
            default: "",
        },
        activeSampleId: {
            type: String,
            default: "",
        },
        compareSampleId: {
            type: String,
            default: "",
        },
        maskConvexHull: {
            type: Boolean,
            default: false,
        },
        structured: {
            type: Object,
            default: null,
        },
        rankedModels: {
            type: Array,
            default: function () {
                return [];
            },
        },
    },
    computed: {
        cards: function () {
            if (!this.structured || typeof this.structured !== "object") {
                return [];
            }
            if (this.activeMode === "effects") {
                return this.buildEffectsCards();
            }
            if (this.activeMode === "interactions") {
                return this.buildInteractionsCards();
            }
            if (this.activeMode === "global") {
                return this.buildGlobalCards();
            }
            if (this.activeMode === "local") {
                return this.buildLocalCards();
            }
            return [];
        },
    },
    methods: {
        buildEffectsCards: function () {
            var effAll = this.structured.effects;
            if (!effAll || typeof effAll !== "object") {
                return [];
            }
            var mEffs = effAll[this.activeModel];
            if (!mEffs) {
                var keys = Object.keys(effAll);
                mEffs = keys.length > 0 ? effAll[keys[0]] : null;
            }
            if (!mEffs) {
                return [];
            }
            var fObj = mEffs[this.activeFeature];
            if (!fObj) {
                var fKeys = Object.keys(mEffs);
                fObj = fKeys.length > 0 ? mEffs[fKeys[0]] : null;
            }
            if (!fObj || !fObj.summary) {
                return [];
            }

            var sum = fObj.summary;
            var isAle = this.effectType === "ale_1d";
            var delta = isAle && sum.aleDeltaP10P90 !== null && sum.aleDeltaP10P90 !== undefined ? sum.aleDeltaP10P90 : sum.deltaP10P90;
            var dirTone = Math.abs(Number(delta) || 0) < 1e-4 ? "neutral" : Number(delta) > 0 ? "pos" : "neg";

            // Cross-model agreement across non-flat models
            var modelNames = Object.keys(effAll);
            var nonFlatCount = 0;
            var posCount = 0;
            var negCount = 0;
            for (var i = 0; i < modelNames.length; i++) {
                var mn = modelNames[i];
                var mf = effAll[mn] && effAll[mn][fObj.remapped];
                if (mf && mf.summary) {
                    var d = Number(mf.summary.deltaP10P90) || 0;
                    if (Math.abs(d) >= 1e-4) {
                        nonFlatCount += 1;
                        if (d > 0) {
                            posCount += 1;
                        } else {
                            negCount += 1;
                        }
                    }
                }
            }
            var agreeVal =
                nonFlatCount === 0
                    ? "Flat (0 active)"
                    : Math.max(posCount, negCount) + "/" + nonFlatCount + (posCount >= negCount ? " Increase ↑" : " Decrease ↓");

            var heteroCard = {
                eyebrow: "ICE Slope Heterogeneity",
                value: fmtNum(sum.iceHeterogeneity, 4),
                badge: sum.hasInteractionSignal ? "Interaction Signal" : "Homogeneous",
                tone: sum.hasInteractionSignal ? "warn" : "neutral",
                subtitle: sum.hasInteractionSignal
                    ? "Divergent sample slopes suggest a non-additive feature interaction"
                    : "Individual sample trajectories shift in parallel",
            };
            if (sum.hasInteractionSignal) {
                heteroCard.actionText = "Screen 2D Interactions";
                heteroCard.actionEvent = "jump-interactions";
                heteroCard.actionPayload = fObj.remapped;
            }

            return [
                {
                    eyebrow: isAle ? "1D ALE Shift (p10 → p90)" : "Marginal Effect Δ (p10 → p90)",
                    value: fmtSigned(delta, 4),
                    badge: sum.direction === "positive" ? "↑ Positive" : sum.direction === "negative" ? "↓ Negative" : "Flat",
                    tone: dirTone,
                    subtitle: "Cohort baseline E[f(X)] = " + fmtNum(sum.baselineMean, 3) + " · Total range swing = " + fmtNum(sum.totalSwing, 3),
                },
                {
                    eyebrow: "Response Curve Shape",
                    value: sum.shape || "Profile",
                    badge: sum.spearmanRho !== null && sum.spearmanRho !== undefined ? "ρ = " + fmtNum(sum.spearmanRho, 2) : "",
                    tone: "neutral",
                    subtitle: fObj.display,
                },
                heteroCard,
                {
                    eyebrow: "Cross-Model Concordance",
                    value: agreeVal,
                    badge: modelNames.length + (modelNames.length === 1 ? " model" : " models"),
                    tone: nonFlatCount > 0 && (posCount === nonFlatCount || negCount === nonFlatCount) ? "pos" : "neutral",
                    subtitle: nonFlatCount < modelNames.length ? modelNames.length - nonFlatCount + " flat/stump model excluded" : "Directional consensus across selected models",
                },
            ];
        },
        buildInteractionsCards: function () {
            var iaAll = this.structured.interactions;
            if (!iaAll || typeof iaAll !== "object") {
                return [];
            }
            var ia = iaAll[this.activeModel] || iaAll[Object.keys(iaAll)[0]];
            if (!ia) {
                return [];
            }
            var topH = Array.isArray(ia.overallH) && ia.overallH.length > 0 ? ia.overallH[0] : null;
            var surf = ia.surfaces ? ia.surfaces[this.surfaceType] || ia.surfaces.ale_2d || ia.surfaces.pdp_2d : null;
            var pairTitle =
                (ia.focalFeature ? ia.focalFeature.display : "") +
                " × " +
                (ia.partnerFeature ? ia.partnerFeature.display : "");

            return [
                {
                    eyebrow: "Strongest Interacting Biomarker",
                    value: topH ? topH.display : "-",
                    badge: topH && topH.hScore != null ? "H = " + fmtNum(topH.hScore, 3) : "",
                    tone: topH && topH.hScore > 0.15 ? "pos" : "neutral",
                    subtitle: "Overall Friedman H-statistic share of interaction variance",
                },
                {
                    eyebrow: "Active Pair Interaction (H)",
                    value: ia.pairHScore !== null && ia.pairHScore !== undefined ? fmtNum(ia.pairHScore, 3) : "0.000",
                    badge: this.surfaceType === "ale_2d" ? "2D ALE" : "2D PDP",
                    tone: ia.pairHScore > 0.12 ? "pos" : "neutral",
                    subtitle: pairTitle,
                },
                {
                    eyebrow: "2D Joint Surface Swing",
                    value: surf && surf.jointSwing != null ? fmtNum(surf.jointSwing, 4) : "-",
                    badge: surf ? "[" + fmtNum(surf.zMin, 2) + ", " + fmtNum(surf.zMax, 2) + "]" : "",
                    tone: "neutral",
                    subtitle: this.surfaceType === "ale_2d" ? "Pure 2nd-order synergy after removing 1D main effects" : "Combined 1D + 2D joint prediction surface",
                },
                {
                    eyebrow: "Empirical Data Support",
                    value: (Array.isArray(ia.observedPoints) ? ia.observedPoints.length : 0) + " samples",
                    badge:
                        this.maskConvexHull && surf && surf.inHullCoveragePct != null
                            ? surf.inHullCoveragePct + "% in Hull"
                            : "Rug Overlay",
                    tone: this.maskConvexHull ? "pos" : "neutral",
                    subtitle: this.maskConvexHull
                        ? "Extrapolated grid corners outside the observed 2D convex hull are masked"
                        : "Observed holdout sample coordinates plotted over surface",
                },
            ];
        },
        buildGlobalCards: function () {
            var glAll = this.structured.global;
            if (!glAll || typeof glAll !== "object") {
                return [];
            }
            var gl = glAll[this.activeModel] || glAll[Object.keys(glAll)[0]];
            if (!gl) {
                return [];
            }
            var imp = Array.isArray(gl.permutationImportance) ? gl.permutationImportance : [];
            var top1 = imp.length > 0 ? imp[0] : null;
            var surr = gl.surrogate || null;
            var topRule = surr && Array.isArray(surr.rules) && surr.rules.length > 0 ? surr.rules[0] : null;

            var driverCard = {
                eyebrow: "#1 Holdout Driver",
                value: top1 ? top1.display : "None (Flat)",
                badge: top1 && top1.lossDrop != null ? "+" + fmtNum(top1.lossDrop, 4) : "",
                tone: top1 && top1.lossDrop > 0 ? "pos" : "neutral",
                subtitle: gl.lossMetricLabel || "Permutation loss increase",
            };
            if (top1 && top1.remapped) {
                driverCard.actionText = "Inspect 1D Profile";
                driverCard.actionEvent = "jump-effect";
                driverCard.actionPayload = top1.remapped;
            }

            return [
                driverCard,
                {
                    eyebrow: "80% Attribution Footprint",
                    value: (gl.effectiveFeatures80Pct || 0) + " / " + imp.length + " features",
                    badge: imp.length > 0 && gl.effectiveFeatures80Pct <= 3 ? "Compact" : "Distributed",
                    tone: "neutral",
                    subtitle: "Minimum biomarkers explaining >=80% of total permutation loss",
                },
                {
                    eyebrow: "Tree Surrogate Fidelity (R²)",
                    value: surr && surr.rSquared != null ? (surr.rSquared * 100).toFixed(1) + "%" : "-",
                    badge: surr ? surr.nLeaves + " rule leaves" : "",
                    tone: surr && surr.rSquared >= 0.7 ? "pos" : "neutral",
                    subtitle: surr ? "Variance of " + this.activeModel + " explained by depth-" + surr.maxDepth + " rules" : "Surrogate unavailable",
                },
                {
                    eyebrow: "Highest-Score Surrogate Leaf",
                    value: topRule && topRule.surrogatePrediction != null ? "Pred " + fmtNum(topRule.surrogatePrediction, 3) : "-",
                    badge: topRule ? "n=" + topRule.nSamples + " (" + topRule.pctSamples + "%)" : "",
                    tone: "neutral",
                    subtitle: topRule ? topRule.rule : "-",
                },
            ];
        },
        buildLocalCards: function () {
            var locAll = this.structured.local;
            if (!locAll || typeof locAll !== "object") {
                return [];
            }
            var lm = locAll[this.activeModel] || locAll[Object.keys(locAll)[0]];
            if (!lm || !lm.samples) {
                return [];
            }
            var sExp = lm.samples[this.activeSampleId];
            if (!sExp) {
                var sKeys = Object.keys(lm.samples);
                sExp = sKeys.length > 0 ? lm.samples[sKeys[0]] : null;
            }
            if (!sExp) {
                return [];
            }

            // 2-Sample Contrastive KPI Mode when compareSampleId is active and loaded
            var sExpB = this.compareSampleId && lm.samples[this.compareSampleId] ? lm.samples[this.compareSampleId] : null;
            if (sExpB && sExpB.sampleId !== sExp.sampleId) {
                var useL = this.localView === "lime" && sExp.lime && sExpB.lime;
                var listA = useL ? sExp.lime.contributions || [] : (sExp.shapley && sExp.shapley.contributions) || [];
                var listB = useL ? sExpB.lime.contributions || [] : (sExpB.shapley && sExpB.shapley.contributions) || [];
                var mapB = Object.create(null);
                for (var bi = 0; bi < listB.length; bi++) {
                    if (!listB[bi].isRemainder) {
                        mapB[listB[bi].remapped] = listB[bi];
                    }
                }
                var topDiff = null;
                for (var ai = 0; ai < listA.length; ai++) {
                    var ca = listA[ai];
                    if (ca.isRemainder) continue;
                    var cb = mapB[ca.remapped] || null;
                    var va = useL ? Number(ca.weight) || 0 : Number(ca.phi) || 0;
                    var vb = cb ? (useL ? Number(cb.weight) || 0 : Number(cb.phi) || 0) : 0;
                    var dVal = va - vb;
                    if (!topDiff || Math.abs(dVal) > Math.abs(topDiff.delta)) {
                        topDiff = {
                            display: ca.display,
                            valA: ca.value,
                            valB: cb ? cb.value : "-",
                            delta: dVal,
                        };
                    }
                }
                var gapAB = (Number(sExp.prediction) || 0) - (Number(sExpB.prediction) || 0);
                return [
                    {
                        eyebrow: "Sample A (" + sExp.sampleId + ")",
                        value: fmtNum(sExp.prediction, 4),
                        badge: "True: " + (sExp.trueOutcome || "N/A"),
                        tone: "pos",
                        subtitle: "Primary focal sample prediction",
                    },
                    {
                        eyebrow: "Sample B (" + sExpB.sampleId + ")",
                        value: fmtNum(sExpB.prediction, 4),
                        badge: "True: " + (sExpB.trueOutcome || "N/A"),
                        tone: "neutral",
                        subtitle: "Contrasting reference sample prediction",
                    },
                    {
                        eyebrow: "Prediction Gap (A − B)",
                        value: fmtSigned(gapAB, 4),
                        badge: gapAB >= 0 ? "A > B" : "A < B",
                        tone: gapAB >= 0 ? "pos" : "neg",
                        subtitle: "Net model output difference between Sample A and Sample B",
                    },
                    {
                        eyebrow: "Top Differentiating Biomarker",
                        value: topDiff ? topDiff.display : "-",
                        badge: topDiff ? "Δ = " + fmtSigned(topDiff.delta, 4) : "",
                        tone: topDiff && topDiff.delta >= 0 ? "pos" : "neg",
                        subtitle: topDiff ? "A = " + topDiff.valA + " vs. B = " + topDiff.valB : "-",
                    },
                ];
            }

            var isLime = this.localView === "lime" && sExp.lime;
            var contribs = isLime
                ? sExp.lime.contributions || []
                : sExp.shapley
                ? sExp.shapley.contributions || []
                : [];

            var bestPos = null;
            var bestNeg = null;
            for (var i = 0; i < contribs.length; i++) {
                var c = contribs[i];
                if (c.isRemainder) {
                    continue;
                }
                var val = isLime ? Number(c.weight) || 0 : Number(c.phi) || 0;
                if (val > 0 && (!bestPos || val > bestPos.val)) {
                    bestPos = { label: c.featureValueLabel || c.ruleDescription || c.display, val: val };
                }
                if (val < 0 && (!bestNeg || val < bestNeg.val)) {
                    bestNeg = { label: c.featureValueLabel || c.ruleDescription || c.display, val: val };
                }
            }

            var baseV = sExp.shapley && sExp.shapley.baseline != null ? sExp.shapley.baseline : sExp.baselineMean;
            var predV = sExp.prediction;
            var delta = Number(predV) - Number(baseV);

            return [
                {
                    eyebrow: "Sample Prediction vs. Cohort",
                    value: fmtNum(predV, 4),
                    badge: fmtSigned(delta, 4) + " vs. E[f(X)]",
                    tone: delta >= 0 ? "pos" : "neg",
                    subtitle: sExp.sampleId + " · Cohort baseline E[f(X)] = " + fmtNum(baseV, 4),
                },
                {
                    eyebrow: isLime ? "Local Surrogate Fidelity" : "Observed Cohort Truth",
                    value: isLime && sExp.lime && sExp.lime.localR2 != null ? "R² = " + fmtNum(sExp.lime.localR2, 3) : sExp.trueOutcome || "N/A",
                    badge: isLime ? "True: " + (sExp.trueOutcome || "N/A") : "Exact Σφ Closure",
                    tone: "neutral",
                    subtitle: isLime ? "Weighted local linear fit around " + sExp.sampleId : "Additive Shapley attributions sum strictly to f(x) - E[f(X)]",
                },
                {
                    eyebrow: "Strongest Positive Push",
                    value: bestPos ? fmtSigned(bestPos.val, 4) : "None",
                    badge: bestPos ? "+ Push" : "",
                    tone: bestPos ? "pos" : "neutral",
                    subtitle: bestPos ? bestPos.label : "No positive feature contribution",
                },
                {
                    eyebrow: "Strongest Negative Pull",
                    value: bestNeg ? fmtSigned(bestNeg.val, 4) : "None",
                    badge: bestNeg ? "- Pull" : "",
                    tone: bestNeg ? "neg" : "neutral",
                    subtitle: bestNeg ? bestNeg.label : "No negative feature contribution",
                },
            ];
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.interp-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
    box-sizing: border-box;
    max-width: 100%;
}

.interp-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #64748b;
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    &.is-pos {
        border-left-color: #2563eb;
        .kpi-badge {
            background: #dbeafe;
            color: #1e40af;
        }
    }
    &.is-neg {
        border-left-color: #dc2626;
        .kpi-badge {
            background: #fee2e2;
            color: #991b1b;
        }
    }
    &.is-warn {
        border-left-color: #d97706;
        background: #fffbeb;
        .kpi-badge {
            background: #fef3c7;
            color: #92400e;
        }
    }
}

.kpi-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #64748b;
    margin-bottom: 4px;
}

.kpi-main-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
}

.kpi-value {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
}

.kpi-badge {
    font-size: 10.5px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
}

.kpi-sub {
    margin-top: 4px;
    font-size: 11.5px;
    color: #475569;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}

.kpi-action-link {
    margin-top: 6px;
    padding: 0;
    border: none;
    background: transparent;
    color: #2563eb;
    font-size: 11.5px;
    font-weight: 700;
    text-align: left;
    cursor: pointer;

    &:hover {
        text-decoration: underline;
    }
}

@media (max-width: 1024px) {
    .interp-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 420px) {
    .kpi-value {
        font-size: 14.5px;
    }
}
</style>
