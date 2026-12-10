// Pure ES5 mirror of PANDORA\Models\RegimeAdvisorService for zero-latency
// regime-aware algorithm presets and per-algorithm suitability risk badges.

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
        label: "High-Dimensional Omics (P >> N)",
        shortLabel: "Omics (P >> N)",
        subtitle: "Penalized linear, shrinkage DA & latent-component models resistant to overfitting.",
        icon: "el-icon-cpu",
        classification: ["glmnet", "sda", "sparseLDA", "spls", "svmLinear", "widekernelpls", "ranger"],
        regression: ["glmnet", "spls", "pls", "ridge", "svmLinear", "ranger"],
        survival: ["coxnet_lasso", "coxnet_elastic", "coxnet_ridge"]
    },
    {
        id: "small_n",
        label: "Small-N Regularized Screening",
        shortLabel: "Small-N Regularized",
        subtitle: "Low-variance regularized learners suited for pilot cohorts (N_train < 80).",
        icon: "el-icon-aim",
        classification: ["glmnet", "bayesglm", "lda", "naive_bayes", "svmLinear", "pls"],
        regression: ["glmnet", "ridge", "rlm", "pls", "bayesglm"],
        survival: ["coxnet_ridge", "coxnet_lasso", "coxph"]
    },
    {
        id: "clinical_tabular",
        label: "Clinical Tabular",
        shortLabel: "Clinical Tabular",
        subtitle: "Balanced mix of interpretable linear models, ensembles & kernels for clinical panels.",
        icon: "el-icon-s-data",
        classification: ["glmnet", "glm", "bayesglm", "lda", "ranger", "xgbTree", "svmRadial"],
        regression: ["lm", "rlm", "glmnet", "ranger", "xgbTree", "cubist"],
        survival: ["coxph", "coxnet_elastic", "coxnet_lasso", "coxnet_ridge"]
    },
    {
        id: "nonlinear_interaction",
        label: "Non-Linear Interaction Suite",
        shortLabel: "Non-Linear Suite",
        subtitle: "Tree ensembles, boosting & smooth kernels to capture higher-order biomarker interactions.",
        icon: "el-icon-share",
        classification: ["ranger", "rf", "xgbTree", "gbm", "svmRadial", "avNNet"],
        regression: ["ranger", "rf", "xgbTree", "gbm", "svmRadial", "cubist"],
        survival: []
    },
    {
        id: "imbalanced",
        label: "Imbalanced Cohort Suite",
        shortLabel: "Imbalanced Cohort",
        subtitle: "Class-weighted SVMs, regularized GLMs & ensembles robust to skewed prevalence (>= 3:1).",
        icon: "el-icon-scale-to-original",
        classification: ["glmnet", "ranger", "xgbTree", "svmLinearWeights2", "svmRadialWeights", "bayesglm"],
        regression: [],
        survival: []
    },
    {
        id: "fast_sanity",
        label: "Fast Sanity Run",
        shortLabel: "Fast Sanity",
        subtitle: "Three lightweight baseline models to verify split integrity & signal quickly.",
        icon: "el-icon-timer",
        classification: ["glmnet", "bayesglm", "lda"],
        regression: ["lm", "glmnet", "ridge"],
        survival: ["coxph", "coxnet_lasso"]
    }
];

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
    var unitLabel = (nUniqueGroups !== null && nUniqueGroups >= 2) ? "donors" : "samples";
    var nTrainEst = effectiveUnits > 0 ? Math.max(1, Math.round(effectiveUnits * partitionSplit / 100)) : 0;
    var nTestEst = effectiveUnits > 0 ? Math.max(0, effectiveUnits - nTrainEst) : 0;
    var pOverN = nTrainEst > 0 ? Math.round((nFeatures / nTrainEst) * 100) / 100 : 0;

    var detectedRegime = "clinical_tabular";
    var rationale = "Select an uploaded dataset with profiled dimensions for tailored regime scoring.";

    if (hasProfile) {
        if (mode === "survival") {
            if (nFeatures >= Math.max(15, 1.5 * nTrainEst)) {
                detectedRegime = "high_dim_omics";
                rationale = "Detected P = " + nFeatures + " features vs ~" + nTrainEst + " training " + unitLabel + " (P/N = " + pOverN + "). Penalized Coxnet models prevent overfitting.";
            } else if (nTrainEst < 80 || (nEvents !== null && nEvents < 25)) {
                detectedRegime = "small_n";
                rationale = "Pilot survival cohort (~" + nTrainEst + " training " + unitLabel + (nEvents !== null ? ", " + nEvents + " events" : "") + "). Regularized Cox regression improves concordance stability.";
            } else {
                detectedRegime = "clinical_tabular";
                rationale = "Clinical survival cohort (~" + nTrainEst + " training " + unitLabel + ", P = " + nFeatures + "). Combine multivariable Cox PH with penalized Coxnet benchmarks.";
            }
        } else if (nFeatures >= 1.5 * nTrainEst && nFeatures >= 10) {
            detectedRegime = "high_dim_omics";
            rationale = "High-dimensional regime: P = " + nFeatures + " predictors vs ~" + nTrainEst + " training " + unitLabel + " (P/N = " + pOverN + "). Strongly favor regularized and latent-projection models.";
        } else if (nTrainEst < 80 || (minClassCount !== null && minClassCount < 15)) {
            detectedRegime = "small_n";
            rationale = "Small-N cohort (~" + nTrainEst + " training " + unitLabel + (minClassCount !== null ? ", smallest class n = " + minClassCount : "") + "). Low-variance regularized models resist stump collapse and high fold variance.";
        } else if (mode === "classification" && imbalanceRatio !== null && imbalanceRatio >= 3.0) {
            detectedRegime = "imbalanced";
            rationale = "Class imbalance detected (" + imbalanceRatio.toFixed(1) + ":1). Pair class-weighted/regularized learners with CV-internal down-sampling or SMOTE.";
        } else if (nTrainEst >= 80 && nFeatures <= 50) {
            detectedRegime = "clinical_tabular";
            rationale = "Well-powered tabular regime (~" + nTrainEst + " training " + unitLabel + ", P = " + nFeatures + "). Benchmark interpretable linear models alongside tree ensembles and RBF SVM.";
        } else {
            detectedRegime = "nonlinear_interaction";
            rationale = "Moderate-to-large multi-feature cohort (~" + nTrainEst + " training " + unitLabel + ", P = " + nFeatures + "). Ensembles and kernel methods can capture non-linear feature interactions.";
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
        presets.push({
            id: def.id,
            label: def.label,
            shortLabel: def.shortLabel,
            subtitle: def.subtitle,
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
                    label: "Small-N collapse risk",
                    detail: "Single decision trees often prune to a flat constant root node when training N < 80 or minority class n < 15."
                });
            }
            if (P_GE_N_UNREG_IDS[iid] && (nFeatures >= Math.max(3, 0.6 * nTrainEst) || ((iid === "qda" || iid === "QdaCov") && minClassCount !== null && nFeatures >= minClassCount))) {
                warns.push({
                    code: "P_GE_N_UNREGULARIZED",
                    severity: "danger",
                    label: "Overparameterized (P >= N)",
                    detail: "Unregularized covariance/design matrix (P = " + nFeatures + ", N_train ~ " + nTrainEst + ") can become singular or severely overfit. Prefer glmnet, bayesglm, or sda."
                });
            }
            if (DATA_HUNGRY_IDS[iid] && nTrainEst < 120) {
                warns.push({
                    code: "DATA_HUNGRY",
                    severity: "warning",
                    label: "Data-hungry",
                    detail: "Typically requires N_train >= 120 to tune reliably without high CV variance."
                });
            }
            var tpm = Number(item.time_per_million);
            if (isFinite(tpm) && tpm > 0) {
                var estMs = (tpm * nTrainEst * Math.max(1, nFeatures)) / 1000000;
                if (estMs > limitMs) {
                    warns.push({
                        code: "EST_SLOW",
                        severity: "warning",
                        label: "May hit timeout",
                        detail: "Estimated runtime (~" + Math.ceil(estMs / 60000) + " min) exceeds your " + timeLimitMinutes + " min per-model limit."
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
                message: missingPct.toFixed(1) + "% missing values detected without an imputation step selected (consider adding medianImpute)."
            });
        }
        if (nTestEst > 0 && nTestEst < 10) {
            cohortWarnings.push({
                code: "SMALL_HOLDOUT",
                severity: "info",
                message: "Estimated holdout split is small (~" + nTestEst + " " + unitLabel + "); interpret single-split metrics with permutation testing."
            });
        }
        if (mode === "classification" && imbalanceRatio !== null && imbalanceRatio >= 3.0) {
            cohortWarnings.push({
                code: "CLASS_IMBALANCE",
                severity: "warning",
                message: "Class ratio is " + imbalanceRatio.toFixed(1) + ":1 (smallest class n = " + minClassCount + "). Consider CV-internal " + suggestedSampling + " sampling."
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
