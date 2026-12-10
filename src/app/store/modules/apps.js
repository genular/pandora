import {
    fetchSimonAvailablePackages as ApiFetchSimonAvailablePackages,
    pandoraHeaderVerify as ApiSimonHeaderVerify,
    submitDatasetQueueTask as ApiSubmitDatasetQueueTask,
} from "@/api/backend";

import estore from "@/utils/storage/settings";
import { DEFAULT_EDITING_PREPROCESS, resolvePreProcessSelection } from "@/utils/preprocessing";

function freezePackageItems(list) {
    if (!Array.isArray(list)) {
        return [];
    }
    return list.map(function (pkg) {
        if (pkg && typeof pkg === "object" && !Object.isFrozen(pkg)) {
            return Object.freeze(pkg);
        }
        return pkg;
    });
}

function getPackageKey(pkg) {
    if (!pkg || typeof pkg !== "object") {
        return null;
    }
    if (typeof pkg.id !== "undefined" && pkg.id !== null) {
        return String(pkg.id);
    }
    if (typeof pkg.internal_id !== "undefined" && pkg.internal_id !== null) {
        return String(pkg.internal_id);
    }
    return null;
}

function sanitizeMlSettingsForStorage(settingsForm) {
    if (!settingsForm || typeof settingsForm !== "object") {
        return { selectedColumns: [], excludedColumns: [], dataset: null };
    }
    return {
        selectedColumns: Array.isArray(settingsForm.selectedColumns) ? settingsForm.selectedColumns : [],
        excludedColumns: Array.isArray(settingsForm.excludedColumns) ? settingsForm.excludedColumns : [],
        dataset: null,
    };
}

function sanitizeTsneSettingsForStorage(settingsForm) {
    if (!settingsForm || typeof settingsForm !== "object") {
        return {};
    }
    var copy = {};
    var keys = Object.keys(settingsForm);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = settingsForm[k];
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
            copy[k] = v;
        } else if (Array.isArray(v)) {
            // Persist compact scalar arrays (skip bloated column metadata arrays)
            if (v.length <= 50 && v.every(function (x) { return typeof x === "string" || typeof x === "number" || typeof x === "boolean"; })) {
                copy[k] = v.slice();
            } else {
                copy[k] = [];
            }
        } else if (k === "weights" && v && typeof v === "object") {
            copy[k] = {
                AUROC: Number(v.AUROC) || 0,
                modularity: Number(v.modularity) || 0,
                silhouette: Number(v.silhouette) || 0,
            };
        }
    }
    return copy;
}

var DEFAULT_TSNE_SETTINGS = {
    excludedColumns: [],
    groupingVariables: [],
    colorVariables: [],
    preProcessDataset: [],

    fontSize: 12,
    pointSize: 2.5,
    theme: "theme_bw",
    colorPalette: "Dark2",
    aspect_ratio: 1,
    plot_size: 12,

    clusterType: "Louvain",
    clusterSpace: "embedding_2d",
    epsQuantile: 0.9,
    excludeOutliers: true,

    // Immunaut Specific parameters for Louvain clustering
    resolution_increments: [0.05, 0.1, 0.2, 0.4],
    min_modularities: [0.4, 0.6, 0.8],
    target_clusters_range: [3, 6],
    pickBestClusterMethod: "Modularity",
    selectedColumnsSIMON: [],
    weights: { AUROC: 1, modularity: 0, silhouette: 0 },

    cutOffColumnSize: 50000,
    removeNA: true,

    autoTune: true,
    perplexity: 0,
    exaggeration_factor: 0,
    max_iter: 1500,
    theta: 0.5,
    eta: 0,

    knn_clusters: 25,
    clustLinkage: "ward.D2",

    clustGroups: 3,
    legendPosition: "right",

    datasetAnalysisClustLinkage: "ward.D2",
    datasetAnalysisType: "heatmap",
    datasetAnalysisGrouped: true,
    datasetAnalysisRemoveOutliersDownstream: true,

    datasetAnalysisSortColumn: "pandora_cluster",
    datasetAnalysisClustOrdering: 1,
    anyNAValues: false,
    categoricalVariables: false,
};

var savedSelectedPackageIds = estore.get("apps-pandora-selectedPackageIds");
var savedTsneSettings = estore.get("apps-pandora-editing-tsne-settingsForm");
var savedMlSettings = estore.get("apps-pandora-editing-mlSettingsForm");
var savedEditingPreProcess = estore.get("apps-pandora-editing-selectedPreProcess");

var DEFAULT_CV_CONFIG = {
    method: "repeatedcv",
    folds: 10,
    repeats: 2
};

var VALID_BATCH_ADJUST_METHODS = {
    none: true,
    eb_combat: true,
    location_only: true,
    ols_residualize: true,
    combat_plus_ols: true
};

function normalizeCvConfig(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    var method = src.method === "cv" ? "cv" : "repeatedcv";
    var folds = Math.round(Number(src.folds));
    if (!isFinite(folds) || folds <= 0) {
        folds = DEFAULT_CV_CONFIG.folds;
    } else if (folds < 3) {
        folds = 3;
    } else if (folds > 10) {
        folds = 10;
    }
    var repeats = 1;
    if (method !== "cv") {
        repeats = Math.round(Number(src.repeats));
        if (!isFinite(repeats) || repeats <= 0) {
            repeats = DEFAULT_CV_CONFIG.repeats;
        } else if (repeats > 5) {
            repeats = 5;
        }
    }
    return {
        method: method,
        folds: folds,
        repeats: repeats
    };
}

function normalizeBatchAdjustMethod(raw) {
    var key = typeof raw === "string" ? raw.toLowerCase().trim() : "";
    return VALID_BATCH_ADJUST_METHODS[key] ? key : "none";
}

var savedCvConfig = estore.get("apps-pandora-analysis-cvConfig");
var savedBatchColumn = estore.get("apps-pandora-analysis-batchColumn");
var savedBatchAdjustMethod = estore.get("apps-pandora-analysis-batchAdjustMethod");
var savedResidualizeCovariates = estore.get("apps-pandora-analysis-residualizeCovariates");

const apps = {
    state: {
        pandora: {
            // Kept in memory only (avoid serializing 239-package metadata arrays to localStorage)
            avaliablePackages: [],
            selectedPackages: [],
            selectedPackageIds: Array.isArray(savedSelectedPackageIds) ? savedSelectedPackageIds : null,
            pendingSimonPanelHandoff: null,
            analysis: {
                job_id: estore.get("apps-pandora-analysis-job_id") || "",
                selectedFilesHash: estore.get("apps-pandora-analysis-selectedFilesHash") || "",

                avaliableFeatures: estore.get("apps-pandora-analysis-avaliableFeatures") || [],
                selectedFeatures: estore.get("apps-pandora-analysis-selectedFeatures") || [],
                excludeFeatures: estore.get("apps-pandora-analysis-excludeFeatures") || [],
                selectedOutcome: estore.get("apps-pandora-analysis-selectedOutcome") || [],
                selectedClasses: estore.get("apps-pandora-analysis-selectedClasses") || [],
                selectedFormula: estore.get("apps-pandora-analysis-selectedFormula") || [],
                timeSeriesDate: estore.get("apps-pandora-analysis-timeSeriesDate") || [],
                selectedPreProcess: estore.get("apps-pandora-analysis-selectedPreProcess") || ["center", "scale"],
                selectedPartitionSplit: estore.get("apps-pandora-analysis-selectedPartitionSplit") || 75,
                outcomeMode: estore.get("apps-pandora-analysis-outcomeMode") || "classification",
                survivalTimeColumn: estore.get("apps-pandora-analysis-survivalTimeColumn") || [],
                groupColumn: estore.get("apps-pandora-analysis-groupColumn") || [],
                imbalanceSampling: estore.get("apps-pandora-analysis-imbalanceSampling") || "none",
                permuteLabels: estore.get("apps-pandora-analysis-permuteLabels") === true,
                cvConfig: normalizeCvConfig(savedCvConfig),
                batchColumn: Array.isArray(savedBatchColumn) ? savedBatchColumn.slice(0, 1) : [],
                batchAdjustMethod: normalizeBatchAdjustMethod(savedBatchAdjustMethod),
                residualizeCovariates: Array.isArray(savedResidualizeCovariates) ? savedResidualizeCovariates.slice(0, 8) : [],
                // Kept in memory only (avoid serializing wide column profiles to localStorage)
                datasetProfile: null,

                modelProcessingTimeLimit: estore.get("apps-pandora-analysis-modelProcessingTimeLimit") || 5,

                total_samples: estore.get("apps-pandora-analysis-total_samples") || 0,
                invalid_samples: estore.get("apps-pandora-analysis-invalid_samples") || [],
                total_na_values: estore.get("apps-pandora-analysis-total_na_values") || 0,

                filter: {
                    features: estore.get("apps-pandora-analysis-filter-features") || false,
                    outcome: estore.get("apps-pandora-analysis-filter-outcome") || false,
                    extraction: estore.get("apps-pandora-analysis-filter-extraction") || false,
                    backwardSelection: estore.get("apps-pandora-analysis-filter-backwardSelection") || false
                }
            },
            exploration: {
                queueIDs: estore.get("apps-pandora-exploration-queueIDs") || [],
                selectedQueueID: estore.get("apps-pandora-exploration-selected-queueID") || "",
                lastLoadedQueueID: estore.get("apps-pandora-exploration-lastLoadedQueueID") || "",
                selectedFeatureSetId: estore.get("apps-pandora-exploration-selectedFeatureSetId") || 0,
                selectedModelsIDs: estore.get("apps-pandora-exploration-selectedModelsIDs") || [],

                selectedOutcomeOptions: estore.get("apps-pandora-exploration-selectedOutcomeOptions") || [{
                    "id": 0,
                    "drid": 0,
                    "class_column": "",
                    "class_type": 2,
                    "class_original": "Overall",
                    "class_remapped": "overall"
                }],
                selectedOutcomeOptionsIDs: estore.get("apps-pandora-exploration-selectedOutcomeOptionsIDs") || [0],
                displayVariableImportance: estore.get("apps-pandora-exploration-displayVariableImportance") || [],

                activeTabName: estore.get("apps-pandora-exploration-activeTabName") || "datasetsTab",
                datasetsTabMapOptions: estore.get("apps-pandora-exploration-datasetsTabMapOptions") || [],
            },
            editing: {
                lastFileId: typeof estore.get("apps-pandora-editing-lastFileId") !== "undefined" ? estore.get("apps-pandora-editing-lastFileId") : null,
                activeTabName: estore.get("apps-pandora-editing-activeTabName") || "overviewTab",

                selectedColumns: estore.get("apps-pandora-editing-selectedColumns") || [],

                selectedPreProcess: Array.isArray(savedEditingPreProcess)
                    ? resolvePreProcessSelection(savedEditingPreProcess, { sort: true })
                    : DEFAULT_EDITING_PREPROCESS.slice(),

                tabs: {
                    tsne: {
                        mlSettingsForm: sanitizeMlSettingsForStorage(savedMlSettings),
                        settingsForm: Object.assign(
                            {},
                            DEFAULT_TSNE_SETTINGS,
                            savedTsneSettings && typeof savedTsneSettings === "object" ? savedTsneSettings : {}
                        )
                    }
                }
            },
        },
    },

    mutations: {
        SET_PANDORA_AVALIABLE_PACKAGES: (state, avaliablePackages) => {
            state.pandora.avaliablePackages = freezePackageItems(avaliablePackages);
        },
        SET_PANDORA_SELECTED_PACKAGES: (state, selectedPackages) => {
            var frozen = freezePackageItems(selectedPackages);
            state.pandora.selectedPackages = frozen;
            var ids = [];
            for (var i = 0; i < frozen.length; i++) {
                var key = getPackageKey(frozen[i]);
                if (key !== null) {
                    ids.push(key);
                }
            }
            state.pandora.selectedPackageIds = ids;
            estore.set("apps-pandora-selectedPackageIds", ids);
        },

        // exploration
        SET_PANDORA_EXPLORATION_QUEUE_IDS: (state, queueIDs) => {
            state.pandora.exploration.queueIDs = queueIDs;
            estore.set("apps-pandora-exploration-queueIDs", queueIDs);
        },
        SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID: (state, selectedQueueID) => {
            state.pandora.exploration.selectedQueueID = selectedQueueID;
            estore.set("apps-pandora-exploration-selected-queueID", selectedQueueID);
        },
        SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID: (state, lastLoadedQueueID) => {
            state.pandora.exploration.lastLoadedQueueID = lastLoadedQueueID;
            estore.set("apps-pandora-exploration-lastLoadedQueueID", lastLoadedQueueID);
        },
        SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID: (state, selectedFeatureSetId) => {
            state.pandora.exploration.selectedFeatureSetId = selectedFeatureSetId;
            estore.set("apps-pandora-exploration-selectedFeatureSetId", selectedFeatureSetId);
        },
        SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID: (state, selectedModelsIDs) => {
            state.pandora.exploration.selectedModelsIDs = selectedModelsIDs;
            estore.set("apps-pandora-exploration-selectedModelsIDs", selectedModelsIDs);
        },
        SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS: (state, selectedOutcomeOptions) => {
            state.pandora.exploration.selectedOutcomeOptions = selectedOutcomeOptions;
            estore.set("apps-pandora-exploration-selectedOutcomeOptions", selectedOutcomeOptions);
        },
        SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS: (state, selectedOutcomeOptionsIDs) => {
            state.pandora.exploration.selectedOutcomeOptionsIDs = selectedOutcomeOptionsIDs;
            estore.set("apps-pandora-exploration-selectedOutcomeOptionsIDs", selectedOutcomeOptionsIDs);
        },
        SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE: (state, displayVariableImportance) => {
            state.pandora.exploration.displayVariableImportance = displayVariableImportance;
            estore.set("apps-pandora-exploration-displayVariableImportance", displayVariableImportance);
        },
        SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME: (state, activeTabName) => {
            state.pandora.exploration.activeTabName = activeTabName;
            estore.set("apps-pandora-exploration-activeTabName", activeTabName);
        },
        SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS: (state, datasetsTabMapOptions) => {
            state.pandora.exploration.datasetsTabMapOptions = datasetsTabMapOptions;
            estore.set("apps-pandora-exploration-datasetsTabMapOptions", datasetsTabMapOptions);
        },

        // editing
        SET_PANDORA_EDITING_LAST_FILE_ID: (state, lastFileId) => {
            state.pandora.editing.lastFileId = lastFileId;
            estore.set("apps-pandora-editing-lastFileId", lastFileId);
        },
        SET_PANDORA_EDITING_ACTIVE_TAB_NAME: (state, activeTabName) => {
            state.pandora.editing.activeTabName = activeTabName;
            estore.set("apps-pandora-editing-activeTabName", activeTabName);
        },
        SET_PANDORA_EDITING_SELECTED_PREPROCESS: (state, selectedPreProcess) => {
            var clean = resolvePreProcessSelection(selectedPreProcess, { sort: true });
            state.pandora.editing.selectedPreProcess = clean;
            estore.set("apps-pandora-editing-selectedPreProcess", clean);
        },
        SET_PANDORA_EDITING_ML_SETTINGS_FORM: (state, settingsForm) => {
            state.pandora.editing.tabs.tsne.mlSettingsForm = settingsForm;
            estore.set("apps-pandora-editing-mlSettingsForm", sanitizeMlSettingsForStorage(settingsForm));
        },
        SET_PANDORA_EDITING_TSNE_SETTINGS_FORM: (state, settingsForm) => {
            state.pandora.editing.tabs.tsne.settingsForm = settingsForm;
            estore.set("apps-pandora-editing-tsne-settingsForm", sanitizeTsneSettingsForStorage(settingsForm));
        },
        SET_PANDORA_EDITING_SELECTED_COLUMNS: (state, selectedColumns) => {
            state.pandora.editing.selectedColumns = selectedColumns;
            estore.set("apps-pandora-editing-selectedColumns", selectedColumns);
        },
        // analysis
        SET_PANDORA_ANALYSIS_JOB_ID: (state, job_id) => {
            state.pandora.analysis.job_id = job_id;
            estore.set("apps-pandora-analysis-job_id", job_id);
        },
        SET_PANDORA_ANALYSIS_SELECTED_FILES_HASH: (state, selectedFilesHash) => {
            state.pandora.analysis.selectedFilesHash = selectedFilesHash;
            estore.set("apps-pandora-analysis-selectedFilesHash", selectedFilesHash);
        },
        SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES: (state, avaliableFeatures) => {
            state.pandora.analysis.avaliableFeatures = avaliableFeatures;
            estore.set("apps-pandora-analysis-avaliableFeatures", avaliableFeatures);
        },
        SET_PANDORA_ANALYSIS_SELECTED_FEATURES: (state, selectedFeatures) => {
            state.pandora.analysis.selectedFeatures = selectedFeatures;
            estore.set("apps-pandora-analysis-selectedFeatures", selectedFeatures);
        },
        SET_PANDORA_ANALYSIS_EXCLUDE_FEATURES: (state, excludeFeatures) => {
            state.pandora.analysis.excludeFeatures = excludeFeatures;
            estore.set("apps-pandora-analysis-excludeFeatures", excludeFeatures);
        },
        SET_PANDORA_ANALYSIS_SELECTED_OUTCOME: (state, selectedOutcome) => {
            state.pandora.analysis.selectedOutcome = selectedOutcome;
            estore.set("apps-pandora-analysis-selectedOutcome", selectedOutcome);
        },
        SET_PANDORA_ANALYSIS_SELECTED_CLASSES: (state, selectedClasses) => {
            state.pandora.analysis.selectedClasses = selectedClasses;
            estore.set("apps-pandora-analysis-selectedClasses", selectedClasses);
        },
        SET_PANDORA_ANALYSIS_SELECTED_FORMULA: (state, selectedFormula) => {
            state.pandora.analysis.selectedFormula = selectedFormula;
            estore.set("apps-pandora-analysis-selectedFormula", selectedFormula);
        },
        SET_PANDORA_ANALYSIS_TIME_SERIES_DATE: (state, timeSeriesDate) => {
            state.pandora.analysis.timeSeriesDate = timeSeriesDate;
            estore.set("apps-pandora-analysis-timeSeriesDate", timeSeriesDate);
        },
        SET_PANDORA_ANALYSIS_SELECTED_PREPROCESS: (state, selectedPreProcess) => {
            state.pandora.analysis.selectedPreProcess = selectedPreProcess;
            estore.set("apps-pandora-analysis-selectedPreProcess", selectedPreProcess);
        },
        SET_PANDORA_ANALYSIS_SELECTED_PARITTIONSPLIT: (state, selectedPartitionSplit) => {
            state.pandora.analysis.selectedPartitionSplit = selectedPartitionSplit;
            estore.set("apps-pandora-analysis-selectedPartitionSplit", selectedPartitionSplit);
        },
        SET_PANDORA_ANALYSIS_MODEL_PROCESSING_TIME_LIMIT: (state, modelProcessingTimeLimit) => {
            state.pandora.analysis.modelProcessingTimeLimit = modelProcessingTimeLimit;
            estore.set("apps-pandora-analysis-modelProcessingTimeLimit", modelProcessingTimeLimit);
        },
        SET_PANDORA_ANALYSIS_TOTAL_SAMPLES: (state, total_samples) => {
            state.pandora.analysis.total_samples = total_samples;
            estore.set("apps-pandora-analysis-total_samples", total_samples);
        },
        SET_PANDORA_ANALYSIS_INVALID_SAMPLES: (state, invalid_samples) => {
            state.pandora.analysis.invalid_samples = invalid_samples;
            estore.set("apps-pandora-analysis-invalid_samples", invalid_samples);
        },
        SET_PANDORA_ANALYSIS_TOTAL_NA_VALUES: (state, total_na_values) => {
            state.pandora.analysis.total_na_values = total_na_values;
            estore.set("apps-pandora-analysis-total_na_values", total_na_values);
        },
        SET_PANDORA_ANALYSIS_FILTER_FEATURES: (state, filter_features) => {
            state.pandora.analysis.filter.features = filter_features;
            estore.set("apps-pandora-analysis-filter-features", filter_features);
        },
        SET_PANDORA_ANALYSIS_FILTER_OUTCOME: (state, filter_outcome) => {
            state.pandora.analysis.filter.outcome = filter_outcome;
            estore.set("apps-pandora-analysis-filter-outcome", filter_outcome);
        },
        SET_PANDORA_ANALYSIS_FILTER_EXTRACTION: (state, filter_extraction) => {
            state.pandora.analysis.filter.extraction = filter_extraction;
            estore.set("apps-pandora-analysis-filter-extraction", filter_extraction);
        },
        SET_PANDORA_ANALYSIS_BACKWARD_SELECTION: (state, backwardSelection) => {
            state.pandora.analysis.filter.backwardSelection = backwardSelection;
            estore.set("apps-pandora-analysis-filter-backwardSelection", backwardSelection);
        },
        SET_PANDORA_ANALYSIS_OUTCOME_MODE: (state, outcomeMode) => {
            state.pandora.analysis.outcomeMode = outcomeMode;
            estore.set("apps-pandora-analysis-outcomeMode", outcomeMode);
        },
        SET_PANDORA_ANALYSIS_SURVIVAL_TIME_COLUMN: (state, survivalTimeColumn) => {
            state.pandora.analysis.survivalTimeColumn = survivalTimeColumn;
            estore.set("apps-pandora-analysis-survivalTimeColumn", survivalTimeColumn);
        },
        SET_PANDORA_ANALYSIS_GROUP_COLUMN: (state, groupColumn) => {
            state.pandora.analysis.groupColumn = groupColumn;
            estore.set("apps-pandora-analysis-groupColumn", groupColumn);
        },
        SET_PANDORA_ANALYSIS_IMBALANCE_SAMPLING: (state, imbalanceSampling) => {
            state.pandora.analysis.imbalanceSampling = imbalanceSampling;
            estore.set("apps-pandora-analysis-imbalanceSampling", imbalanceSampling);
        },
        SET_PANDORA_ANALYSIS_PERMUTE_LABELS: (state, permuteLabels) => {
            state.pandora.analysis.permuteLabels = Boolean(permuteLabels);
            estore.set("apps-pandora-analysis-permuteLabels", Boolean(permuteLabels));
        },
        SET_PANDORA_ANALYSIS_CV_CONFIG: function(state, cvConfig) {
            var clean = normalizeCvConfig(cvConfig);
            state.pandora.analysis.cvConfig = clean;
            estore.set("apps-pandora-analysis-cvConfig", clean);
        },
        SET_PANDORA_ANALYSIS_BATCH_COLUMN: function(state, batchColumn) {
            var clean = Array.isArray(batchColumn) ? batchColumn.slice(0, 1) : [];
            state.pandora.analysis.batchColumn = clean;
            estore.set("apps-pandora-analysis-batchColumn", clean);
        },
        SET_PANDORA_ANALYSIS_BATCH_ADJUST_METHOD: function(state, batchAdjustMethod) {
            var clean = normalizeBatchAdjustMethod(batchAdjustMethod);
            state.pandora.analysis.batchAdjustMethod = clean;
            estore.set("apps-pandora-analysis-batchAdjustMethod", clean);
        },
        SET_PANDORA_ANALYSIS_RESIDUALIZE_COVARIATES: function(state, residualizeCovariates) {
            var clean = Array.isArray(residualizeCovariates) ? residualizeCovariates.slice(0, 8) : [];
            state.pandora.analysis.residualizeCovariates = clean;
            estore.set("apps-pandora-analysis-residualizeCovariates", clean);
        },
        SET_PANDORA_ANALYSIS_DATASET_PROFILE: function(state, datasetProfile) {
            state.pandora.analysis.datasetProfile = datasetProfile && typeof datasetProfile === "object" ? datasetProfile : null;
        },
        SET_PENDING_SIMON_PANEL_HANDOFF: (state, payload) => {
            state.pandora.pendingSimonPanelHandoff = payload || null;
        }
    },

    actions: {
        resetPandoraSelectedQueue({ commit, state }) {
            commit("SET_PANDORA_EXPLORATION_QUEUE_IDS", []);
            commit("SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID", "");
            commit("SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID", "");
            commit("SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID", 0);
            commit("SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID", []);
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS", [{
                "id": 0,
                "drid": 0,
                "class_column": "",
                "class_type": 2,
                "class_original": "Overall",
                "class_remapped": "overall"
            }]);
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS", [0]);
            commit("SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE", []);

            commit("SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME", "datasetsTab");
            commit("SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS", []);
        },
        addSimonJobAnalysis({ commit, state }, submitData) {
            return new Promise((resolve, reject) => {
                ApiSubmitDatasetQueueTask(submitData)
                    .then((response) => {
                        console.log("ApiSubmitDatasetQueueTask reponse:");
                        if (response.data.success === true) {
                            resolve(true);
                        } else {
                            console.log(response);
                            resolve(false);
                        }
                    })
                    .catch((error) => {
                        console.log(error);
                        resolve(false);
                    });
            });
        },
        /** Fetch and set available statistical packages in the Store */
        setSimonAvailablePackages({ commit, state }, selectedFiles) {
            return new Promise((resolve, reject) => {
                ApiFetchSimonAvailablePackages(selectedFiles)
                    .then((response) => {
                        if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                            var allPkgs = response.data.message;
                            var savedIds = state.pandora.selectedPackageIds;
                            // Distinguish [] (explicitly cleared by user) from null (first visit -> use preselected defaults)
                            var hasSaved = Array.isArray(savedIds);
                            var hasNonEmptySaved = hasSaved && savedIds.length > 0;
                            var savedMap = Object.create(null);
                            if (hasNonEmptySaved) {
                                for (var i = 0; i < savedIds.length; i++) {
                                    savedMap[String(savedIds[i])] = true;
                                }
                            }
                            var available = [];
                            var selected = [];
                            for (var j = 0; j < allPkgs.length; j++) {
                                var pkg = allPkgs[j];
                                var pkgKey = getPackageKey(pkg);
                                var isSel = hasSaved ? Boolean(hasNonEmptySaved && pkgKey !== null && savedMap[pkgKey]) : pkg.preselected === 1;
                                if (isSel) {
                                    selected.push(pkg);
                                } else {
                                    available.push(pkg);
                                }
                            }
                            if (hasNonEmptySaved && selected.length === 0) {
                                // Fallback to preselected defaults only if non-empty persisted IDs no longer exist
                                available = allPkgs.filter(function (obj) { return obj.preselected === 0; });
                                selected = allPkgs.filter(function (obj) { return obj.preselected === 1; });
                            }
                            commit("SET_PANDORA_AVALIABLE_PACKAGES", available);
                            commit("SET_PANDORA_SELECTED_PACKAGES", selected);
                            resolve(true);
                        } else {
                            reject(response ? response.data : null);
                        }
                    })
                    .catch((error) => {
                        reject(error);
                    });
            });
        },

        /** Read features for desired file from back-end API */
        setSimonAnalysisFeatures({ commit }, selectedFiles) {
            return new Promise((resolve, reject) => {
                ApiSimonHeaderVerify(selectedFiles)
                    .then(function(response) {
                        const success = response.data.success;
                        const message = response.data.message;

                        let status = true;

                        if (success === false) {
                            commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", []);
                            status = message;
                        } else if (success === true) {
                            commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", message);
                            console.log("Reseting all available features");

                            // Reset submission fields from prev analysis
                            commit("SET_PANDORA_ANALYSIS_SELECTED_FEATURES", []);
                            commit("SET_PANDORA_ANALYSIS_EXCLUDE_FEATURES", []);
                            commit("SET_PANDORA_ANALYSIS_SELECTED_OUTCOME", []);
                            commit("SET_PANDORA_ANALYSIS_SELECTED_CLASSES", []);
                            commit("SET_PANDORA_ANALYSIS_SELECTED_FORMULA", []);
                            commit("SET_PANDORA_ANALYSIS_TIME_SERIES_DATE", []);

                            commit("SET_PANDORA_ANALYSIS_SELECTED_PREPROCESS", ["center", "scale"]);
                            commit("SET_PANDORA_ANALYSIS_SELECTED_PARITTIONSPLIT", 75);
                            commit("SET_PANDORA_ANALYSIS_MODEL_PROCESSING_TIME_LIMIT", 5);
                            commit("SET_PANDORA_ANALYSIS_FILTER_EXTRACTION", false);
                            commit("SET_PANDORA_ANALYSIS_BACKWARD_SELECTION", false);
                            commit("SET_PANDORA_ANALYSIS_FILTER_FEATURES", false);
                            commit("SET_PANDORA_ANALYSIS_FILTER_OUTCOME", false);
                            commit("SET_PANDORA_ANALYSIS_OUTCOME_MODE", "classification");
                            commit("SET_PANDORA_ANALYSIS_SURVIVAL_TIME_COLUMN", []);
                            commit("SET_PANDORA_ANALYSIS_GROUP_COLUMN", []);
                            commit("SET_PANDORA_ANALYSIS_IMBALANCE_SAMPLING", "none");
                            commit("SET_PANDORA_ANALYSIS_PERMUTE_LABELS", false);
                            commit("SET_PANDORA_ANALYSIS_CV_CONFIG", Object.assign({}, DEFAULT_CV_CONFIG));
                            commit("SET_PANDORA_ANALYSIS_BATCH_COLUMN", []);
                            commit("SET_PANDORA_ANALYSIS_BATCH_ADJUST_METHOD", "none");
                            commit("SET_PANDORA_ANALYSIS_RESIDUALIZE_COVARIATES", []);
                        }

                        if (typeof success !== "undefined") {
                            resolve(status);
                        } else {
                            reject("Invalid response");
                        }
                    })
                    .catch((error) => {
                        reject(error);
                    });
            });
        },
        setSimonAvaliablePackages({ commit }, packages) {
            commit("SET_PANDORA_AVALIABLE_PACKAGES", packages);
        },
        setSimonSelectedPackages({ commit }, packages) {
            commit("SET_PANDORA_SELECTED_PACKAGES", packages);
        },
        setSimonAnalysisJobId({ commit }, job_id) {
            commit("SET_PANDORA_ANALYSIS_JOB_ID", job_id);
        },
        setSimonAnalysisSelectedFileHash({ commit }, selectedFilesHash) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_FILES_HASH", selectedFilesHash);
        },
        setSimonAnalysisAvaliableFeatures({ commit }, avaliableFeatures) {
            commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", avaliableFeatures);
        },
        setSimonAnalysisSelectedFeatures({ commit }, selectedFeatures) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_FEATURES", selectedFeatures);
        },
        setSimonAnalysisExcludeFeatures({ commit }, excludeFeatures) {
            commit("SET_PANDORA_ANALYSIS_EXCLUDE_FEATURES", excludeFeatures);
        },
        setSimonAnalysisSelectedOutcome({ commit }, selectedOutcome) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_OUTCOME", selectedOutcome);
        },
        setSimonAnalysisSelectedClasses({ commit }, selectedClasses) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_CLASSES", selectedClasses);
        },
        setSimonAnalysisSelectedFormula({ commit }, selectedFormula) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_FORMULA", selectedFormula);
        },
        setSimonAnalysisTimeSeriesDate({ commit }, timeSeriesDate) {
            commit("SET_PANDORA_ANALYSIS_TIME_SERIES_DATE", timeSeriesDate);
        },
        setSimonAnalysisSelectedPreProcess({ commit }, selectedPreProcess) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_PREPROCESS", selectedPreProcess);
        },
        setSimonAnalysisSelectedPartitionSplit({ commit }, selectedPartitionSplit) {
            commit("SET_PANDORA_ANALYSIS_SELECTED_PARITTIONSPLIT", selectedPartitionSplit);
        },
        setSimonAnalysisModelProcessingTimeLimit({ commit }, modelProcessingTimeLimit) {
            commit("SET_PANDORA_ANALYSIS_MODEL_PROCESSING_TIME_LIMIT", modelProcessingTimeLimit);
        },
        setSimonAnalysisTotalSamples({ commit }, total_samples) {
            commit("SET_PANDORA_ANALYSIS_TOTAL_SAMPLES", total_samples);
        },
        setSimonAnalysisInvalidSamples({ commit }, total_samples) {
            commit("SET_PANDORA_ANALYSIS_INVALID_SAMPLES", total_samples);
        },
        setSimonAnalysisTotalNAValues({ commit }, total_na_values) {
            commit("SET_PANDORA_ANALYSIS_TOTAL_NA_VALUES", total_na_values);
        },
        setSimonAnalysisFilterFeatures({ commit }, filter_features) {
            commit("SET_PANDORA_ANALYSIS_FILTER_FEATURES", filter_features);
        },
        setSimonAnalysisFilterOutcome({ commit }, filter_outcome) {
            commit("SET_PANDORA_ANALYSIS_FILTER_OUTCOME", filter_outcome);
        },
        setSimonAnalysisFilterExtraction({ commit }, filter_extraction) {
            commit("SET_PANDORA_ANALYSIS_FILTER_EXTRACTION", filter_extraction);
        },
        setSimonAnalysisBackwardSelection({ commit }, backwardSelection) {
            commit("SET_PANDORA_ANALYSIS_BACKWARD_SELECTION", backwardSelection);
        },
        setSimonAnalysisOutcomeMode({ commit }, outcomeMode) {
            commit("SET_PANDORA_ANALYSIS_OUTCOME_MODE", outcomeMode);
        },
        setSimonAnalysisSurvivalTimeColumn({ commit }, survivalTimeColumn) {
            commit("SET_PANDORA_ANALYSIS_SURVIVAL_TIME_COLUMN", survivalTimeColumn);
        },
        setSimonAnalysisGroupColumn({ commit }, groupColumn) {
            commit("SET_PANDORA_ANALYSIS_GROUP_COLUMN", groupColumn);
        },
        setSimonAnalysisImbalanceSampling({ commit }, imbalanceSampling) {
            commit("SET_PANDORA_ANALYSIS_IMBALANCE_SAMPLING", imbalanceSampling);
        },
        setSimonAnalysisPermuteLabels({ commit }, permuteLabels) {
            commit("SET_PANDORA_ANALYSIS_PERMUTE_LABELS", permuteLabels);
        },
        setSimonCvConfig: function(context, cvConfig) {
            context.commit("SET_PANDORA_ANALYSIS_CV_CONFIG", cvConfig);
        },
        setSimonBatchColumn: function(context, batchColumn) {
            context.commit("SET_PANDORA_ANALYSIS_BATCH_COLUMN", batchColumn);
        },
        setSimonBatchAdjustMethod: function(context, batchAdjustMethod) {
            context.commit("SET_PANDORA_ANALYSIS_BATCH_ADJUST_METHOD", batchAdjustMethod);
        },
        setSimonResidualizeCovariates: function(context, residualizeCovariates) {
            context.commit("SET_PANDORA_ANALYSIS_RESIDUALIZE_COVARIATES", residualizeCovariates);
        },
        setSimonDatasetProfile: function(context, datasetProfile) {
            context.commit("SET_PANDORA_ANALYSIS_DATASET_PROFILE", datasetProfile);
        },
        setPendingSimonPanelHandoff({ commit }, payload) {
            commit("SET_PENDING_SIMON_PANEL_HANDOFF", payload);
        },
        // exploration
        setSimonExplorationQueueIDs({ commit }, queueIDs) {
            commit("SET_PANDORA_EXPLORATION_QUEUE_IDS", queueIDs);
        },
        setSimonExplorationSelectedQueueID({ commit }, selectedQueueID) {
            commit("SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID", selectedQueueID);
        },
        setPandoraExplorationLastLoadedQueueID({ commit }, lastLoadedQueueID) {
            commit("SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID", lastLoadedQueueID);
        },
        setSimonExplorationSelectedFeatureSetId({ commit }, selectedFeatureSetId) {
            commit("SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID", selectedFeatureSetId);
        },
        setSimonExplorationSelectedModelId({ commit }, selectedModelsIDs) {
            commit("SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID", selectedModelsIDs);
        },

        setSimonExplorationSelectedOutcomeOptions({ commit }, selectedOutcomeOptions) {
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS", selectedOutcomeOptions);
        },
        setSimonExplorationSelectedOutcomeOptionsIDs({ commit }, selectedOutcomeOptionsIDs) {
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS", selectedOutcomeOptionsIDs);
        },
        setSimonExplorationDisplayVariableImportance({ commit }, displayVariableImportance) {
            commit("SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE", displayVariableImportance);
        },

        setSimonExplorationnActiveTabName({ commit }, activeTabName) {
            commit("SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME", activeTabName);
        },
        setSimonExplorationDatasetsTabMapOptions({ commit }, datasetsTabMapOptions) {
            commit("SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS", datasetsTabMapOptions);
        },
        // editing
        setPandoraEditingLastFileId({ commit }, lastFileId) {
            commit("SET_PANDORA_EDITING_LAST_FILE_ID", lastFileId);
        },
        setSimonEditingActiveTabName({ commit }, activeTabName) {
            commit("SET_PANDORA_EDITING_ACTIVE_TAB_NAME", activeTabName);
        },
        setSimonEditingSelectedPreProcess({ commit }, selectedPreProcess) {
            commit("SET_PANDORA_EDITING_SELECTED_PREPROCESS", selectedPreProcess);
        },
        setPandoraEditingMLSettingsForm({ commit }, settingsForm) {
            commit("SET_PANDORA_EDITING_ML_SETTINGS_FORM", settingsForm);
        },
        setPandoraEditingTSNESettingsForm({ commit }, settingsForm) {
            commit("SET_PANDORA_EDITING_TSNE_SETTINGS_FORM", settingsForm);
        },
        setPandoraEditingSelectedColumns({ commit }, selectedColumns) {
            commit("SET_PANDORA_EDITING_SELECTED_COLUMNS", selectedColumns);
        }
    },
};

export default apps;
