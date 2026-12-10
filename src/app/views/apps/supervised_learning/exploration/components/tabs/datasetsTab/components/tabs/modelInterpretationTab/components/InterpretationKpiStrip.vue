<template>
    <div v-if="cards.length > 0" class="interp-kpi-grid">
        <div
            v-for="(card, idx) in cards"
            :key="'kpi-' + idx"
            class="interp-kpi-card"
            :class="card.tone ? 'is-' + card.tone : ''"
        >
            <div class="kpi-eyebrow-row">
                <div class="kpi-eyebrow">{{ card.eyebrow }}</div>
                <help-tooltip
                    v-if="card.help"
                    :content="card.help"
                    :aria-label="card.eyebrow"
                    :max-width="290"
                    placement="top"
                ></help-tooltip>
            </div>
            <div class="kpi-main-row">
                <help-tooltip
                    :content="card.value !== undefined && card.value !== null ? String(card.value) : ''"
                    :disabled="!card.value || String(card.value).length < 18"
                    :inline="false"
                    class="kpi-value-wrap"
                    placement="top"
                >
                    <span class="kpi-value">{{ card.value }}</span>
                </help-tooltip>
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
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_flat")
                    : posCount >= negCount
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_increase", {
                          agree: Math.max(posCount, negCount),
                          total: nonFlatCount,
                      })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_decrease", {
                          agree: Math.max(posCount, negCount),
                          total: nonFlatCount,
                      });
            var excludedCount = modelNames.length - nonFlatCount;

            var heteroCard = {
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_eyebrow"),
                help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_help"),
                value: fmtNum(sum.iceHeterogeneity, 4),
                badge: sum.hasInteractionSignal
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_badge_signal")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_badge_homogeneous"),
                tone: sum.hasInteractionSignal ? "warn" : "neutral",
                subtitle: sum.hasInteractionSignal
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_sub_signal")
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_sub_homogeneous"),
            };
            if (sum.hasInteractionSignal) {
                heteroCard.actionText = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.hetero_action");
                heteroCard.actionEvent = "jump-interactions";
                heteroCard.actionPayload = fObj.remapped;
            }

            return [
                {
                    eyebrow: isAle
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.ale_shift_eyebrow")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.pdp_shift_eyebrow"),
                    help: isAle
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.ale_shift_help")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.pdp_shift_help"),
                    value: fmtSigned(delta, 4),
                    badge:
                        sum.direction === "positive"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.dir_positive")
                            : sum.direction === "negative"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.dir_negative")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.dir_flat"),
                    tone: dirTone,
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.shift_subtitle", {
                        baseline: fmtNum(sum.baselineMean, 3),
                        swing: fmtNum(sum.totalSwing, 3),
                    }),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.shape_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.shape_help"),
                    value: sum.shape || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.shape_default"),
                    badge:
                        sum.spearmanRho !== null && sum.spearmanRho !== undefined
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.shape_rho_badge", {
                                  rho: fmtNum(sum.spearmanRho, 2),
                              })
                            : "",
                    tone: "neutral",
                    subtitle: fObj.display,
                },
                heteroCard,
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_help"),
                    value: agreeVal,
                    badge: this.$tc(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_models_badge",
                        modelNames.length,
                        { count: modelNames.length }
                    ),
                    tone: nonFlatCount > 0 && (posCount === nonFlatCount || negCount === nonFlatCount) ? "pos" : "neutral",
                    subtitle:
                        excludedCount > 0
                            ? this.$tc(
                                  "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_excluded",
                                  excludedCount,
                                  { count: excludedCount }
                              )
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.effects.concordance_consensus"),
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
            var sampleCount = Array.isArray(ia.observedPoints) ? ia.observedPoints.length : 0;

            return [
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.top_h_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.top_h_help"),
                    value: topH ? topH.display : "-",
                    badge:
                        topH && topH.hScore != null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.top_h_badge", {
                                  score: fmtNum(topH.hScore, 3),
                              })
                            : "",
                    tone: topH && topH.hScore > 0.15 ? "pos" : "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.top_h_sub"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.pair_h_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.pair_h_help"),
                    value: ia.pairHScore !== null && ia.pairHScore !== undefined ? fmtNum(ia.pairHScore, 3) : "0.000",
                    badge:
                        this.surfaceType === "ale_2d"
                            ? "2D ALE"
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.pair_h_badge_pdp"),
                    tone: ia.pairHScore > 0.12 ? "pos" : "neutral",
                    subtitle: pairTitle,
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.swing_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.swing_help"),
                    value: surf && surf.jointSwing != null ? fmtNum(surf.jointSwing, 4) : "-",
                    badge: surf
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.swing_badge_range", {
                              min: fmtNum(surf.zMin, 2),
                              max: fmtNum(surf.zMax, 2),
                          })
                        : "",
                    tone: "neutral",
                    subtitle:
                        this.surfaceType === "ale_2d"
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.swing_sub_ale")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.swing_sub_pdp"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_help"),
                    value: this.$tc(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_value",
                        sampleCount,
                        { count: sampleCount }
                    ),
                    badge:
                        this.maskConvexHull && surf && surf.inHullCoveragePct != null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_badge_hull", {
                                  pct: surf.inHullCoveragePct,
                              })
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_badge_rug"),
                    tone: this.maskConvexHull ? "pos" : "neutral",
                    subtitle: this.maskConvexHull
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_sub_hull")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.interactions.support_sub_rug"),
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
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_eyebrow"),
                help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_help"),
                value: top1
                    ? top1.display
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_none"),
                badge:
                    top1 && top1.lossDrop != null
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_badge", {
                              loss: fmtNum(top1.lossDrop, 4),
                          })
                        : "",
                tone: top1 && top1.lossDrop > 0 ? "pos" : "neutral",
                subtitle:
                    gl.lossMetricLabel ||
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_sub_fallback"),
            };
            if (top1 && top1.remapped) {
                driverCard.actionText = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.driver_action");
                driverCard.actionEvent = "jump-effect";
                driverCard.actionPayload = top1.remapped;
            }

            return [
                driverCard,
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_help"),
                    value: this.$tc(
                        "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_value",
                        imp.length,
                        { effective: gl.effectiveFeatures80Pct || 0, total: imp.length }
                    ),
                    badge:
                        imp.length > 0 && gl.effectiveFeatures80Pct <= 3
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_compact")
                            : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_distributed"),
                    tone: "neutral",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.footprint_sub"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.fidelity_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.fidelity_help"),
                    value: surr && surr.rSquared != null ? (surr.rSquared * 100).toFixed(1) + "%" : "-",
                    badge: surr
                        ? this.$tc(
                              "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.fidelity_leaves_badge",
                              surr.nLeaves,
                              { count: surr.nLeaves }
                          )
                        : "",
                    tone: surr && surr.rSquared >= 0.7 ? "pos" : "neutral",
                    subtitle: surr
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.fidelity_sub", {
                              model: this.activeModel,
                              depth: surr.maxDepth,
                          })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.fidelity_unavailable"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.top_leaf_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.top_leaf_help"),
                    value:
                        topRule && topRule.surrogatePrediction != null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.top_leaf_value", {
                                  value: fmtNum(topRule.surrogatePrediction, 3),
                              })
                            : "-",
                    badge: topRule
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.global.top_leaf_badge", {
                              count: topRule.nSamples,
                              pct: topRule.pctSamples,
                          })
                        : "",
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
                var naLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.na");
                var gapAB = (Number(sExp.prediction) || 0) - (Number(sExpB.prediction) || 0);
                return [
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_a_eyebrow", {
                            sampleId: sExp.sampleId,
                        }),
                        help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_a_help"),
                        value: fmtNum(sExp.prediction, 4),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.true_badge", {
                            outcome: sExp.trueOutcome || naLabel,
                        }),
                        tone: "pos",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_a_sub"),
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_b_eyebrow", {
                            sampleId: sExpB.sampleId,
                        }),
                        help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_b_help"),
                        value: fmtNum(sExpB.prediction, 4),
                        badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.true_badge", {
                            outcome: sExpB.trueOutcome || naLabel,
                        }),
                        tone: "neutral",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.sample_b_sub"),
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.gap_eyebrow"),
                        help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.gap_help"),
                        value: fmtSigned(gapAB, 4),
                        badge:
                            gapAB >= 0
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.gap_gt")
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.gap_lt"),
                        tone: gapAB >= 0 ? "pos" : "neg",
                        subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.gap_sub"),
                    },
                    {
                        eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.top_diff_eyebrow"),
                        help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.top_diff_help"),
                        value: topDiff ? topDiff.display : "-",
                        badge: topDiff
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.top_diff_badge", {
                                  delta: fmtSigned(topDiff.delta, 4),
                              })
                            : "",
                        tone: topDiff && topDiff.delta >= 0 ? "pos" : "neg",
                        subtitle: topDiff
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.top_diff_sub", {
                                  valA: topDiff.valA,
                                  valB: topDiff.valB,
                              })
                            : "-",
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

            var naText = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.na");
            return [
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pred_vs_cohort_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pred_vs_cohort_help"),
                    value: fmtNum(predV, 4),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pred_vs_cohort_badge", {
                        delta: fmtSigned(delta, 4),
                    }),
                    tone: delta >= 0 ? "pos" : "neg",
                    subtitle: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pred_vs_cohort_sub", {
                        sampleId: sExp.sampleId,
                        baseline: fmtNum(baseV, 4),
                    }),
                },
                {
                    eyebrow: isLime
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.lime_fidelity_eyebrow")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.truth_eyebrow"),
                    help: isLime
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.lime_fidelity_help")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.truth_help"),
                    value:
                        isLime && sExp.lime && sExp.lime.localR2 != null
                            ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.lime_r2_value", {
                                  r2: fmtNum(sExp.lime.localR2, 3),
                              })
                            : sExp.trueOutcome || naText,
                    badge: isLime
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.true_badge", {
                              outcome: sExp.trueOutcome || naText,
                          })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.shapley_closure_badge"),
                    tone: "neutral",
                    subtitle: isLime
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.lime_fidelity_sub", {
                              sampleId: sExp.sampleId,
                          })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.shapley_closure_sub"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pos_push_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pos_push_help"),
                    value: bestPos ? fmtSigned(bestPos.val, 4) : this.$t("globals.common.none"),
                    badge: bestPos
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pos_push_badge")
                        : "",
                    tone: bestPos ? "pos" : "neutral",
                    subtitle: bestPos
                        ? bestPos.label
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.pos_push_empty"),
                },
                {
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.neg_pull_eyebrow"),
                    help: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.neg_pull_help"),
                    value: bestNeg ? fmtSigned(bestNeg.val, 4) : this.$t("globals.common.none"),
                    badge: bestNeg
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.neg_pull_badge")
                        : "",
                    tone: bestNeg ? "neg" : "neutral",
                    subtitle: bestNeg
                        ? bestNeg.label
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.kpi.local.neg_pull_empty"),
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

.kpi-eyebrow-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    margin-bottom: 4px;
}

.kpi-eyebrow {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: #64748b;
    min-width: 0;
}

.kpi-value-wrap {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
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
    display: block;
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
