// Pure ES5 mirror of PANDORA\Models\RegimeAdvisorService for zero-latency
// regime-aware algorithm presets and per-algorithm suitability risk badges.
import { tKey } from "@/utils/i18n";

var SMALL_N_COLLAPSE_IDS = {
    rpart: true,
    rpart1SE: true,
    rpart2: true,
    rpartCost: true,
    rpartScore: true,
    "C5.0Tree": true,
    "C5.0Rules": true,
    evtree: true,
    partDSA: true
};

var P_GE_N_UNREG_IDS = {
    glm: true,
    lm: true,
    lda: true,
    lda2: true,
    qda: true,
    QdaCov: true,
    multinom: true,
    polr: true,
    glmStepAIC: true,
    lmStepAIC: true,
    leapBackward: true,
    leapForward: true,
    leapSeq: true
};

var DATA_HUNGRY_IDS = {
    dnn: true,
    mlp: true,
    mlpML: true,
    mlpWeightDecay: true,
    mlpWeightDecayML: true,
    avNNet: true,
    nnet: true,
    monmlp: true,
    xgbDART: true,
    "FH.GBML": true,
    "FIR.DM": true,
    "FRBCS.CHI": true,
    "FRBCS.W": true,
    "FS.HGD": true,
    "GFS.FR.MOGUL": true,
    "GFS.LT.RS": true,
    "GFS.THRIFT": true,
    HYFIS: true,
    SLAVE: true,
    WM: true,
    ANFIS: true,
    DENFIS: true
};

var PRESET_DEFS = [
    {
        id: "high_dim_omics",
        icon: "el-icon-cpu",
        classification: ["glmnet", "sda", "sparseLDA", "spls", "svmLinear", "widekernelpls", "ranger"],
        regression: ["glmnet", "spls", "pls", "ridge", "svmLinear", "ranger"],
        survival: ["coxnet_lasso", "coxnet_elastic", "coxnet_ridge"]
    },
    {
        id: "small_n",
        icon: "el-icon-aim",
        classification: ["glmnet", "bayesglm", "lda", "naive_bayes", "svmLinear", "pls"],
        regression: ["glmnet", "ridge", "rlm", "pls", "bayesglm"],
        survival: ["coxnet_ridge", "coxnet_lasso", "coxph"]
    },
    {
        id: "clinical_tabular",
        icon: "el-icon-s-data",
        classification: ["glmnet", "glm", "bayesglm", "lda", "ranger", "xgbTree", "svmRadial"],
        regression: ["lm", "rlm", "glmnet", "ranger", "xgbTree", "cubist"],
        survival: ["coxph", "coxnet_elastic", "coxnet_lasso", "coxnet_ridge"]
    },
    {
        id: "nonlinear_interaction",
        icon: "el-icon-share",
        classification: ["ranger", "rf", "xgbTree", "gbm", "svmRadial", "avNNet"],
        regression: ["ranger", "rf", "xgbTree", "gbm", "svmRadial", "cubist"],
        survival: []
    },
    {
        id: "imbalanced",
        icon: "el-icon-scale-to-original",
        classification: ["glmnet", "ranger", "xgbTree", "svmLinearWeights2", "svmRadialWeights", "bayesglm"],
        regression: [],
        survival: []
    },
    {
        id: "fast_sanity",
        icon: "el-icon-timer",
        classification: ["glmnet", "bayesglm", "lda"],
        regression: ["lm", "glmnet", "ridge"],
        survival: ["coxph", "coxnet_lasso"]
    }
];

function getPresetCopy(id) {
    if (id === "high_dim_omics") {
        return {
            label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.high_dim_omics.label"),
            shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.high_dim_omics.short_label"),
            subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.high_dim_omics.subtitle")
        };
    }
    if (id === "small_n") {
        return {
            label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.small_n.label"),
            shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.small_n.short_label"),
            subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.small_n.subtitle")
        };
    }
    if (id === "clinical_tabular") {
        return {
            label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.clinical_tabular.label"),
            shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.clinical_tabular.short_label"),
            subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.clinical_tabular.subtitle")
        };
    }
    if (id === "nonlinear_interaction") {
        return {
            label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.nonlinear_interaction.label"),
            shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.nonlinear_interaction.short_label"),
            subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.nonlinear_interaction.subtitle")
        };
    }
    if (id === "imbalanced") {
        return {
            label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.imbalanced.label"),
            shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.imbalanced.short_label"),
            subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.imbalanced.subtitle")
        };
    }
    return {
        label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.fast_sanity.label"),
        shortLabel: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.fast_sanity.short_label"),
        subtitle: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.fast_sanity.subtitle")
    };
}

function getSamplingLabel(token) {
    if (token === "smote") {
        return tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.smote");
    }
    if (token === "up") {
        return tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.up");
    }
    return tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.down");
}

function parsePositiveNumber(v, fallback) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : fallback;
}

function parseNullableNumber(v) {
    if (v === null || v === undefined || v === "") {
        return null;
    }
    var n = Number(v);
    return isFinite(n) ? n : null;
}

function hasImputationToken(tokens) {
    if (!Array.isArray(tokens)) {
        return false;
    }
    for (var i = 0; i < tokens.length; i++) {
        if (String(tokens[i]).toLowerCase().indexOf("impute") !== -1) {
            return true;
        }
    }
    return false;
}

export function computeRegimeAdvice(input, packages) {
    var cfg = input || {};
    var pkgList = Array.isArray(packages) ? packages : [];
    var mode = cfg.outcomeMode === "regression" || cfg.outcomeMode === "survival"
        ? cfg.outcomeMode
        : "classification";

    var nRows = Math.max(0, Math.round(Number(cfg.nRows) || 0));
    var nFeatures = Math.max(0, Math.round(Number(cfg.nFeatures) || 0));
    var nClasses = Math.max(2, Math.round(Number(cfg.nClasses) || 2));
    var minClassCount = parseNullableNumber(cfg.minClassCount);
    var imbalanceRatio = parseNullableNumber(cfg.imbalanceRatio);
    var missingPct = Math.max(0, Math.min(100, Number(cfg.missingPct) || 0));
    var nUniqueGroups = parseNullableNumber(cfg.nUniqueGroups);
    var nEvents = parseNullableNumber(cfg.nEvents);
    var partitionSplit = Math.max(50, Math.min(95, parsePositiveNumber(cfg.partitionSplit, 75)));
    var timeLimitMinutes = Math.max(1, Math.min(1000, parsePositiveNumber(cfg.timeLimitMinutes, 5)));
    var hasProfile = nRows > 0 && nFeatures > 0;

    var effectiveUnits = (nUniqueGroups !== null && nUniqueGroups >= 2) ? Math.round(nUniqueGroups) : nRows;
    var unitLabel = (nUniqueGroups !== null && nUniqueGroups >= 2)
        ? tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.units.donors")
        : tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.units.samples");
    var nTrainEst = effectiveUnits > 0 ? Math.max(1, Math.round(effectiveUnits * partitionSplit / 100)) : 0;
    var nTestEst = effectiveUnits > 0 ? Math.max(0, effectiveUnits - nTrainEst) : 0;
    var pOverN = nTrainEst > 0 ? Math.round((nFeatures / nTrainEst) * 100) / 100 : 0;

    var detectedRegime = "clinical_tabular";
    var rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.no_profile");

    if (hasProfile) {
        if (mode === "survival") {
            if (nFeatures >= Math.max(15, 1.5 * nTrainEst)) {
                detectedRegime = "high_dim_omics";
                rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.survival_high_dim", {
                    nFeatures: nFeatures,
                    nTrainEst: nTrainEst,
                    unit: unitLabel,
                    pOverN: pOverN
                });
            } else if (nTrainEst < 80 || (nEvents !== null && nEvents < 25)) {
                detectedRegime = "small_n";
                rationale = nEvents !== null
                    ? tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.survival_small_n_events", {
                        nTrainEst: nTrainEst,
                        unit: unitLabel,
                        nEvents: nEvents
                    })
                    : tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.survival_small_n", {
                        nTrainEst: nTrainEst,
                        unit: unitLabel
                    });
            } else {
                detectedRegime = "clinical_tabular";
                rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.survival_clinical", {
                    nTrainEst: nTrainEst,
                    unit: unitLabel,
                    nFeatures: nFeatures
                });
            }
        } else if (nFeatures >= 1.5 * nTrainEst && nFeatures >= 10) {
            detectedRegime = "high_dim_omics";
            rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.high_dim_omics", {
                nFeatures: nFeatures,
                nTrainEst: nTrainEst,
                unit: unitLabel,
                pOverN: pOverN
            });
        } else if (nTrainEst < 80 || (minClassCount !== null && minClassCount < 15)) {
            detectedRegime = "small_n";
            rationale = minClassCount !== null
                ? tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.small_n_min_class", {
                    nTrainEst: nTrainEst,
                    unit: unitLabel,
                    minClassCount: minClassCount
                })
                : tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.small_n", {
                    nTrainEst: nTrainEst,
                    unit: unitLabel
                });
        } else if (mode === "classification" && imbalanceRatio !== null && imbalanceRatio >= 3.0) {
            detectedRegime = "imbalanced";
            rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.imbalanced", {
                ratio: imbalanceRatio.toFixed(1)
            });
        } else if (nTrainEst >= 80 && nFeatures <= 50) {
            detectedRegime = "clinical_tabular";
            rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.clinical_tabular", {
                nTrainEst: nTrainEst,
                unit: unitLabel,
                nFeatures: nFeatures
            });
        } else {
            detectedRegime = "nonlinear_interaction";
            rationale = tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.rationale.nonlinear_interaction", {
                nTrainEst: nTrainEst,
                unit: unitLabel,
                nFeatures: nFeatures
            });
        }
    }

    // Index eligible (non-disabled, installed) packages by internal_id
    var byInternal = {};
    for (var i = 0; i < pkgList.length; i++) {
        var pkg = pkgList[i];
        if (!pkg || !pkg.internal_id || pkg.internal_id === "null") {
            continue;
        }
        if (pkg.disabled) {
            continue;
        }
        byInternal[pkg.internal_id] = pkg;
    }

    var suggestedSampling = (mode === "classification" && imbalanceRatio !== null && imbalanceRatio >= 3.0)
        ? (minClassCount !== null && minClassCount >= 20 ? "down" : "smote")
        : null;
    var suggestedPreProcess = (missingPct > 0 && !hasImputationToken(cfg.selectedPreProcess))
        ? ["medianImpute"]
        : [];

    var presets = [];
    for (var p = 0; p < PRESET_DEFS.length; p++) {
        var def = PRESET_DEFS[p];
        var wanted = def[mode] || [];
        var matchedIds = [];
        var matchedInternals = [];
        for (var w = 0; w < wanted.length; w++) {
            var hit = byInternal[wanted[w]];
            if (hit) {
                matchedIds.push(hit.id);
                matchedInternals.push(hit.internal_id);
            }
        }
        if (wanted.length === 0) {
            continue;
        }
        var copy = getPresetCopy(def.id);
        presets.push({
            id: def.id,
            label: copy.label,
            shortLabel: copy.shortLabel,
            subtitle: copy.subtitle,
            icon: def.icon,
            recommended: hasProfile && def.id === detectedRegime && matchedIds.length > 0,
            available: matchedIds.length > 0,
            packageIds: matchedIds,
            internalIds: matchedInternals,
            suggestedImbalanceSampling: def.id === "imbalanced" ? (suggestedSampling || "down") : null,
            suggestedPreProcess: suggestedPreProcess
        });
    }

    var packageWarnings = {};
    if (hasProfile) {
        var limitMs = timeLimitMinutes * 60000;
        for (var j = 0; j < pkgList.length; j++) {
            var item = pkgList[j];
            if (!item || !item.internal_id) {
                continue;
            }
            var iid = item.internal_id;
            var warns = [];
            if (SMALL_N_COLLAPSE_IDS[iid] && (nTrainEst < 80 || (minClassCount !== null && minClassCount < 15))) {
                warns.push({
                    code: "SMALL_N_COLLAPSE",
                    severity: "warning",
                    label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.small_n_collapse_label"),
                    detail: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.small_n_collapse_detail")
                });
            }
            if (P_GE_N_UNREG_IDS[iid] && (nFeatures >= Math.max(3, 0.6 * nTrainEst) || ((iid === "qda" || iid === "QdaCov") && minClassCount !== null && nFeatures >= minClassCount))) {
                warns.push({
                    code: "P_GE_N_UNREGULARIZED",
                    severity: "danger",
                    label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.p_ge_n_label"),
                    detail: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.p_ge_n_detail", {
                        nFeatures: nFeatures,
                        nTrainEst: nTrainEst
                    })
                });
            }
            if (DATA_HUNGRY_IDS[iid] && nTrainEst < 120) {
                warns.push({
                    code: "DATA_HUNGRY",
                    severity: "warning",
                    label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.data_hungry_label"),
                    detail: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.data_hungry_detail")
                });
            }
            var tpm = Number(item.time_per_million);
            if (isFinite(tpm) && tpm > 0) {
                var estMs = (tpm * nTrainEst * Math.max(1, nFeatures)) / 1000000;
                if (estMs > limitMs) {
                    warns.push({
                        code: "EST_SLOW",
                        severity: "warning",
                        label: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.est_slow_label"),
                        detail: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.package_warnings.est_slow_detail", {
                            estMin: Math.ceil(estMs / 60000),
                            limitMin: timeLimitMinutes
                        })
                    });
                }
            }
            if (warns.length > 0) {
                packageWarnings[iid] = warns;
            }
        }
    }

    var cohortWarnings = [];
    if (hasProfile) {
        if (missingPct > 0 && suggestedPreProcess.length > 0) {
            cohortWarnings.push({
                code: "MISSING_VALUES",
                severity: "warning",
                message: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.cohort_warnings.missing_values", {
                    pct: missingPct.toFixed(1)
                })
            });
        }
        if (nTestEst > 0 && nTestEst < 10) {
            cohortWarnings.push({
                code: "SMALL_HOLDOUT",
                severity: "info",
                message: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.cohort_warnings.small_holdout", {
                    count: nTestEst,
                    unit: unitLabel
                })
            });
        }
        if (mode === "classification" && imbalanceRatio !== null && imbalanceRatio >= 3.0) {
            cohortWarnings.push({
                code: "CLASS_IMBALANCE",
                severity: "warning",
                message: tKey("views.apps.supervised_learning.analysis.components.PackageSelection.regime.cohort_warnings.class_imbalance", {
                    ratio: imbalanceRatio.toFixed(1),
                    minCount: minClassCount,
                    method: getSamplingLabel(suggestedSampling)
                })
            });
        }
    }

    return {
        hasProfile: hasProfile,
        outcomeMode: mode,
        detectedRegime: detectedRegime,
        rationale: rationale,
        cohortStats: {
            nRows: nRows,
            nFeatures: nFeatures,
            nClasses: nClasses,
            minClassCount: minClassCount,
            imbalanceRatio: imbalanceRatio,
            missingPct: missingPct,
            nUniqueGroups: nUniqueGroups,
            effectiveUnits: effectiveUnits,
            unitLabel: unitLabel,
            nTrainEst: nTrainEst,
            nTestEst: nTestEst,
            pOverN: pOverN
        },
        suggestedImbalanceSampling: suggestedSampling,
        suggestedPreProcess: suggestedPreProcess,
        presets: presets,
        packageWarnings: packageWarnings,
        cohortWarnings: cohortWarnings
    };
}
