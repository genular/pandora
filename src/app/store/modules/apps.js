import {
    fetchSimonAvailablePackages as ApiFetchSimonAvailablePackages,
    pandoraHeaderVerify as ApiSimonHeaderVerify,
    submitDatasetQueueTask as ApiSubmitDatasetQueueTask,
} from "@/api/backend";

import { DEFAULT_EDITING_PREPROCESS, resolvePreProcessSelection } from "@/utils/preprocessing";
import {
    getActivePersistenceUser,
    loadUserWorkspace,
    saveUserWorkspacePatch,
} from "@/utils/workspacePersistence";

var MAX_PERSISTED_FEATURE_ARRAY = 500;
var EMPTY_FROZEN_ARRAY = Object.freeze([]);

function freezeReadonlyArray(list) {
    if (!Array.isArray(list) || list.length === 0) {
        return EMPTY_FROZEN_ARRAY;
    }
    var copy = list.slice();
    for (var i = 0; i < copy.length; i++) {
        var item = copy[i];
        if (item && typeof item === "object" && !Object.isFrozen(item)) {
            copy[i] = Object.freeze(item);
        }
    }
    return Object.freeze(copy);
}

function boundFeatureArray(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > MAX_PERSISTED_FEATURE_ARRAY) {
        return [];
    }
    return value.slice();
}

function persistAppsPatch(patch) {
    var uid = getActivePersistenceUser();
    if (uid > 0) {
        saveUserWorkspacePatch(uid, "apps", patch);
    }
}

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
        selectedColumns: Array.isArray(settingsForm.selectedColumns) ? settingsForm.selectedColumns.slice() : [],
        excludedColumns: Array.isArray(settingsForm.excludedColumns) ? settingsForm.excludedColumns.slice() : [],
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

function createDefaultExplorationOutcomeOptions() {
    return [{
        id: 0,
        drid: 0,
        class_column: "",
        class_type: 2,
        class_original: "Overall",
        class_remapped: "overall",
    }];
}

function createDefaultAnalysisState() {
    return {
        job_id: "",
        selectedFilesHash: "",

        // Kept in memory only (avoid serializing 30k-50k column metadata arrays to localStorage)
        avaliableFeatures: EMPTY_FROZEN_ARRAY,
        selectedFeatures: [],
        excludeFeatures: [],
        selectedOutcome: [],
        selectedClasses: [],
        selectedFormula: [],
        timeSeriesDate: [],
        selectedPreProcess: ["center", "scale"],
        selectedPartitionSplit: 75,
        outcomeMode: "classification",
        survivalTimeColumn: [],
        groupColumn: [],
        imbalanceSampling: "none",
        permuteLabels: false,
        cvConfig: Object.assign({}, DEFAULT_CV_CONFIG),
        batchColumn: [],
        batchAdjustMethod: "none",
        residualizeCovariates: [],
        // Kept in memory only (avoid serializing wide column profiles to localStorage)
        datasetProfile: null,

        modelProcessingTimeLimit: 5,

        total_samples: 0,
        invalid_samples: [],
        total_na_values: 0,

        filter: {
            features: false,
            outcome: false,
            extraction: false,
            backwardSelection: false,
        },
    };
}

function createDefaultExplorationState() {
    return {
        queueIDs: [],
        selectedQueueID: "",
        lastLoadedQueueID: "",
        selectedFeatureSetId: 0,
        selectedModelsIDs: [],

        selectedOutcomeOptions: createDefaultExplorationOutcomeOptions(),
        selectedOutcomeOptionsIDs: [0],
        // Kept in memory only (avoid serializing large variable-importance tables to localStorage)
        displayVariableImportance: EMPTY_FROZEN_ARRAY,

        activeTabName: "datasetsTab",
        datasetsTabMapOptions: [],
    };
}

function createDefaultEditingState() {
    return {
        lastFileId: null,
        activeTabName: "overviewTab",
        selectedColumns: [],
        selectedPreProcess: DEFAULT_EDITING_PREPROCESS.slice(),
        tabs: {
            tsne: {
                mlSettingsForm: { selectedColumns: [], excludedColumns: [], dataset: null },
                settingsForm: Object.assign({}, DEFAULT_TSNE_SETTINGS, {
                    excludedColumns: [],
                    groupingVariables: [],
                    colorVariables: [],
                    preProcessDataset: [],
                    resolution_increments: [0.05, 0.1, 0.2, 0.4],
                    min_modularities: [0.4, 0.6, 0.8],
                    target_clusters_range: [3, 6],
                    selectedColumnsSIMON: [],
                    weights: { AUROC: 1, modularity: 0, silhouette: 0 },
                }),
            },
        },
    };
}

var apps = {
    state: {
        pandora: {
            // Kept in memory only (avoid serializing 239-package metadata arrays to localStorage)
            avaliablePackages: [],
            selectedPackages: [],
            selectedPackageIds: null,
            pendingSimonPanelHandoff: null,
            pendingCloneAnalysisConfig: null,
            analysis: createDefaultAnalysisState(),
            exploration: createDefaultExplorationState(),
            editing: createDefaultEditingState(),
        },
    },

    mutations: {
        RESET_PANDORA_APPS_STATE: function (state) {
            state.pandora.avaliablePackages = [];
            state.pandora.selectedPackages = [];
            state.pandora.selectedPackageIds = null;
            state.pandora.pendingSimonPanelHandoff = null;
            state.pandora.pendingCloneAnalysisConfig = null;
            state.pandora.analysis = createDefaultAnalysisState();
            state.pandora.exploration = createDefaultExplorationState();
            state.pandora.editing = createDefaultEditingState();
        },
        HYDRATE_PANDORA_APPS_WORKSPACE: function (state, savedApps) {
            var src = savedApps && typeof savedApps === "object" ? savedApps : {};
            state.pandora.avaliablePackages = [];
            state.pandora.selectedPackages = [];
            state.pandora.selectedPackageIds = Array.isArray(src.selectedPackageIds) ? src.selectedPackageIds.slice() : null;
            state.pandora.pendingSimonPanelHandoff = null;
            state.pandora.pendingCloneAnalysisConfig = null;

            var nextAnalysis = createDefaultAnalysisState();
            var savedAnalysis = src.analysis && typeof src.analysis === "object" ? src.analysis : {};
            if (typeof savedAnalysis.job_id === "string") {
                nextAnalysis.job_id = savedAnalysis.job_id;
            }
            if (typeof savedAnalysis.selectedFilesHash === "string") {
                nextAnalysis.selectedFilesHash = savedAnalysis.selectedFilesHash;
            }
            if (Array.isArray(savedAnalysis.selectedFeatures)) {
                nextAnalysis.selectedFeatures = boundFeatureArray(savedAnalysis.selectedFeatures);
            }
            if (Array.isArray(savedAnalysis.excludeFeatures)) {
                nextAnalysis.excludeFeatures = boundFeatureArray(savedAnalysis.excludeFeatures);
            }
            if (Array.isArray(savedAnalysis.selectedOutcome)) {
                nextAnalysis.selectedOutcome = savedAnalysis.selectedOutcome.slice();
            }
            if (Array.isArray(savedAnalysis.selectedClasses)) {
                nextAnalysis.selectedClasses = savedAnalysis.selectedClasses.slice();
            }
            if (Array.isArray(savedAnalysis.selectedFormula)) {
                nextAnalysis.selectedFormula = savedAnalysis.selectedFormula.slice();
            }
            if (Array.isArray(savedAnalysis.timeSeriesDate)) {
                nextAnalysis.timeSeriesDate = savedAnalysis.timeSeriesDate.slice();
            }
            if (Array.isArray(savedAnalysis.selectedPreProcess)) {
                nextAnalysis.selectedPreProcess = savedAnalysis.selectedPreProcess.slice();
            }
            if (typeof savedAnalysis.selectedPartitionSplit === "number" && isFinite(savedAnalysis.selectedPartitionSplit) && savedAnalysis.selectedPartitionSplit > 0) {
                nextAnalysis.selectedPartitionSplit = savedAnalysis.selectedPartitionSplit;
            }
            if (typeof savedAnalysis.outcomeMode === "string" && savedAnalysis.outcomeMode !== "") {
                nextAnalysis.outcomeMode = savedAnalysis.outcomeMode;
            }
            if (Array.isArray(savedAnalysis.survivalTimeColumn)) {
                nextAnalysis.survivalTimeColumn = savedAnalysis.survivalTimeColumn.slice();
            }
            if (Array.isArray(savedAnalysis.groupColumn)) {
                nextAnalysis.groupColumn = savedAnalysis.groupColumn.slice();
            }
            if (typeof savedAnalysis.imbalanceSampling === "string" && savedAnalysis.imbalanceSampling !== "") {
                nextAnalysis.imbalanceSampling = savedAnalysis.imbalanceSampling;
            }
            if (typeof savedAnalysis.permuteLabels === "boolean") {
                nextAnalysis.permuteLabels = savedAnalysis.permuteLabels;
            }
            if (savedAnalysis.cvConfig && typeof savedAnalysis.cvConfig === "object") {
                nextAnalysis.cvConfig = normalizeCvConfig(savedAnalysis.cvConfig);
            }
            if (Array.isArray(savedAnalysis.batchColumn)) {
                nextAnalysis.batchColumn = savedAnalysis.batchColumn.slice(0, 1);
            }
            if (typeof savedAnalysis.batchAdjustMethod === "string") {
                nextAnalysis.batchAdjustMethod = normalizeBatchAdjustMethod(savedAnalysis.batchAdjustMethod);
            }
            if (Array.isArray(savedAnalysis.residualizeCovariates)) {
                nextAnalysis.residualizeCovariates = savedAnalysis.residualizeCovariates.slice(0, 8);
            }
            if (typeof savedAnalysis.modelProcessingTimeLimit === "number" && isFinite(savedAnalysis.modelProcessingTimeLimit) && savedAnalysis.modelProcessingTimeLimit > 0) {
                nextAnalysis.modelProcessingTimeLimit = savedAnalysis.modelProcessingTimeLimit;
            }
            if (typeof savedAnalysis.total_samples === "number" && isFinite(savedAnalysis.total_samples) && savedAnalysis.total_samples >= 0) {
                nextAnalysis.total_samples = savedAnalysis.total_samples;
            }
            if (Array.isArray(savedAnalysis.invalid_samples)) {
                nextAnalysis.invalid_samples = savedAnalysis.invalid_samples.slice();
            }
            if (typeof savedAnalysis.total_na_values === "number" && isFinite(savedAnalysis.total_na_values) && savedAnalysis.total_na_values >= 0) {
                nextAnalysis.total_na_values = savedAnalysis.total_na_values;
            }
            if (savedAnalysis.filter && typeof savedAnalysis.filter === "object") {
                nextAnalysis.filter = {
                    features: Boolean(savedAnalysis.filter.features),
                    outcome: Boolean(savedAnalysis.filter.outcome),
                    extraction: Boolean(savedAnalysis.filter.extraction),
                    backwardSelection: Boolean(savedAnalysis.filter.backwardSelection),
                };
            }
            if (nextAnalysis.filter.features === true) {
                nextAnalysis.selectedFeatures = [];
            }
            state.pandora.analysis = nextAnalysis;

            var nextExploration = createDefaultExplorationState();
            var savedExp = src.exploration && typeof src.exploration === "object" ? src.exploration : {};
            if (Array.isArray(savedExp.queueIDs)) {
                nextExploration.queueIDs = savedExp.queueIDs.slice();
            }
            if (typeof savedExp.selectedQueueID === "string" || typeof savedExp.selectedQueueID === "number") {
                nextExploration.selectedQueueID = savedExp.selectedQueueID;
            }
            if (typeof savedExp.lastLoadedQueueID === "string" || typeof savedExp.lastLoadedQueueID === "number") {
                nextExploration.lastLoadedQueueID = savedExp.lastLoadedQueueID;
            }
            if (typeof savedExp.selectedFeatureSetId === "number" && isFinite(savedExp.selectedFeatureSetId)) {
                nextExploration.selectedFeatureSetId = savedExp.selectedFeatureSetId;
            }
            if (Array.isArray(savedExp.selectedModelsIDs)) {
                nextExploration.selectedModelsIDs = savedExp.selectedModelsIDs.slice();
            }
            if (Array.isArray(savedExp.selectedOutcomeOptions) && savedExp.selectedOutcomeOptions.length > 0) {
                nextExploration.selectedOutcomeOptions = savedExp.selectedOutcomeOptions.slice();
            }
            if (Array.isArray(savedExp.selectedOutcomeOptionsIDs) && savedExp.selectedOutcomeOptionsIDs.length > 0) {
                nextExploration.selectedOutcomeOptionsIDs = savedExp.selectedOutcomeOptionsIDs.slice();
            }
            if (typeof savedExp.activeTabName === "string" && savedExp.activeTabName !== "") {
                nextExploration.activeTabName = savedExp.activeTabName;
            }
            if (Array.isArray(savedExp.datasetsTabMapOptions)) {
                nextExploration.datasetsTabMapOptions = savedExp.datasetsTabMapOptions.slice();
            }
            state.pandora.exploration = nextExploration;

            var nextEditing = createDefaultEditingState();
            var savedEditing = src.editing && typeof src.editing === "object" ? src.editing : {};
            if (typeof savedEditing.lastFileId !== "undefined") {
                nextEditing.lastFileId = savedEditing.lastFileId;
            }
            if (typeof savedEditing.activeTabName === "string" && savedEditing.activeTabName !== "") {
                nextEditing.activeTabName = savedEditing.activeTabName;
            }
            if (Array.isArray(savedEditing.selectedColumns)) {
                nextEditing.selectedColumns = boundFeatureArray(savedEditing.selectedColumns);
            }
            if (Array.isArray(savedEditing.selectedPreProcess)) {
                nextEditing.selectedPreProcess = resolvePreProcessSelection(savedEditing.selectedPreProcess, { sort: true });
            }
            var savedTsne =
                savedEditing.tabs &&
                typeof savedEditing.tabs === "object" &&
                savedEditing.tabs.tsne &&
                typeof savedEditing.tabs.tsne === "object"
                    ? savedEditing.tabs.tsne
                    : null;
            if (savedTsne) {
                if (savedTsne.mlSettingsForm && typeof savedTsne.mlSettingsForm === "object") {
                    nextEditing.tabs.tsne.mlSettingsForm = sanitizeMlSettingsForStorage(savedTsne.mlSettingsForm);
                }
                if (savedTsne.settingsForm && typeof savedTsne.settingsForm === "object") {
                    nextEditing.tabs.tsne.settingsForm = Object.assign(
                        {},
                        nextEditing.tabs.tsne.settingsForm,
                        sanitizeTsneSettingsForStorage(savedTsne.settingsForm)
                    );
                }
            }
            state.pandora.editing = nextEditing;
        },

        SET_PANDORA_AVALIABLE_PACKAGES: function (state, avaliablePackages) {
            state.pandora.avaliablePackages = freezePackageItems(avaliablePackages);
        },
        SET_PANDORA_SELECTED_PACKAGES: function (state, selectedPackages) {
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
            persistAppsPatch({ selectedPackageIds: ids });
        },

        // exploration
        SET_PANDORA_EXPLORATION_QUEUE_IDS: function (state, queueIDs) {
            state.pandora.exploration.queueIDs = queueIDs;
            persistAppsPatch({ exploration: { queueIDs: queueIDs } });
        },
        SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID: function (state, selectedQueueID) {
            state.pandora.exploration.selectedQueueID = selectedQueueID;
            persistAppsPatch({ exploration: { selectedQueueID: selectedQueueID } });
        },
        SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID: function (state, lastLoadedQueueID) {
            state.pandora.exploration.lastLoadedQueueID = lastLoadedQueueID;
            persistAppsPatch({ exploration: { lastLoadedQueueID: lastLoadedQueueID } });
        },
        SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID: function (state, selectedFeatureSetId) {
            state.pandora.exploration.selectedFeatureSetId = selectedFeatureSetId;
            persistAppsPatch({ exploration: { selectedFeatureSetId: selectedFeatureSetId } });
        },
        SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID: function (state, selectedModelsIDs) {
            state.pandora.exploration.selectedModelsIDs = selectedModelsIDs;
            persistAppsPatch({ exploration: { selectedModelsIDs: selectedModelsIDs } });
        },
        SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS: function (state, selectedOutcomeOptions) {
            state.pandora.exploration.selectedOutcomeOptions = selectedOutcomeOptions;
            persistAppsPatch({ exploration: { selectedOutcomeOptions: selectedOutcomeOptions } });
        },
        SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS: function (state, selectedOutcomeOptionsIDs) {
            state.pandora.exploration.selectedOutcomeOptionsIDs = selectedOutcomeOptionsIDs;
            persistAppsPatch({ exploration: { selectedOutcomeOptionsIDs: selectedOutcomeOptionsIDs } });
        },
        SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE: function (state, displayVariableImportance) {
            state.pandora.exploration.displayVariableImportance = freezeReadonlyArray(displayVariableImportance);
        },
        SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME: function (state, activeTabName) {
            state.pandora.exploration.activeTabName = activeTabName;
            persistAppsPatch({ exploration: { activeTabName: activeTabName } });
        },
        SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS: function (state, datasetsTabMapOptions) {
            state.pandora.exploration.datasetsTabMapOptions = datasetsTabMapOptions;
            persistAppsPatch({ exploration: { datasetsTabMapOptions: datasetsTabMapOptions } });
        },

        // editing
        SET_PANDORA_EDITING_LAST_FILE_ID: function (state, lastFileId) {
            state.pandora.editing.lastFileId = lastFileId;
            persistAppsPatch({ editing: { lastFileId: lastFileId } });
        },
        SET_PANDORA_EDITING_ACTIVE_TAB_NAME: function (state, activeTabName) {
            state.pandora.editing.activeTabName = activeTabName;
            persistAppsPatch({ editing: { activeTabName: activeTabName } });
        },
        SET_PANDORA_EDITING_SELECTED_PREPROCESS: function (state, selectedPreProcess) {
            var clean = resolvePreProcessSelection(selectedPreProcess, { sort: true });
            state.pandora.editing.selectedPreProcess = clean;
            persistAppsPatch({ editing: { selectedPreProcess: clean } });
        },
        SET_PANDORA_EDITING_ML_SETTINGS_FORM: function (state, settingsForm) {
            state.pandora.editing.tabs.tsne.mlSettingsForm = settingsForm;
            persistAppsPatch({
                editing: {
                    tabs: {
                        tsne: {
                            mlSettingsForm: sanitizeMlSettingsForStorage(settingsForm),
                        },
                    },
                },
            });
        },
        SET_PANDORA_EDITING_TSNE_SETTINGS_FORM: function (state, settingsForm) {
            state.pandora.editing.tabs.tsne.settingsForm = settingsForm;
            persistAppsPatch({
                editing: {
                    tabs: {
                        tsne: {
                            settingsForm: sanitizeTsneSettingsForStorage(settingsForm),
                        },
                    },
                },
            });
        },
        SET_PANDORA_EDITING_SELECTED_COLUMNS: function (state, selectedColumns) {
            state.pandora.editing.selectedColumns = selectedColumns;
            persistAppsPatch({ editing: { selectedColumns: boundFeatureArray(selectedColumns) } });
        },

        // analysis
        SET_PANDORA_ANALYSIS_JOB_ID: function (state, job_id) {
            state.pandora.analysis.job_id = job_id;
            persistAppsPatch({ analysis: { job_id: job_id } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_FILES_HASH: function (state, selectedFilesHash) {
            state.pandora.analysis.selectedFilesHash = selectedFilesHash;
            persistAppsPatch({ analysis: { selectedFilesHash: selectedFilesHash } });
        },
        SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES: function (state, avaliableFeatures) {
            state.pandora.analysis.avaliableFeatures = freezeReadonlyArray(avaliableFeatures);
        },
        SET_PANDORA_ANALYSIS_SELECTED_FEATURES: function (state, selectedFeatures) {
            state.pandora.analysis.selectedFeatures = selectedFeatures;
            var filterOn = Boolean(state.pandora.analysis.filter && state.pandora.analysis.filter.features === true);
            persistAppsPatch({ analysis: { selectedFeatures: filterOn ? [] : boundFeatureArray(selectedFeatures) } });
        },
        SET_PANDORA_ANALYSIS_EXCLUDE_FEATURES: function (state, excludeFeatures) {
            state.pandora.analysis.excludeFeatures = excludeFeatures;
            persistAppsPatch({ analysis: { excludeFeatures: boundFeatureArray(excludeFeatures) } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_OUTCOME: function (state, selectedOutcome) {
            state.pandora.analysis.selectedOutcome = selectedOutcome;
            persistAppsPatch({ analysis: { selectedOutcome: selectedOutcome } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_CLASSES: function (state, selectedClasses) {
            state.pandora.analysis.selectedClasses = selectedClasses;
            persistAppsPatch({ analysis: { selectedClasses: selectedClasses } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_FORMULA: function (state, selectedFormula) {
            state.pandora.analysis.selectedFormula = selectedFormula;
            persistAppsPatch({ analysis: { selectedFormula: selectedFormula } });
        },
        SET_PANDORA_ANALYSIS_TIME_SERIES_DATE: function (state, timeSeriesDate) {
            state.pandora.analysis.timeSeriesDate = timeSeriesDate;
            persistAppsPatch({ analysis: { timeSeriesDate: timeSeriesDate } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_PREPROCESS: function (state, selectedPreProcess) {
            state.pandora.analysis.selectedPreProcess = selectedPreProcess;
            persistAppsPatch({ analysis: { selectedPreProcess: selectedPreProcess } });
        },
        SET_PANDORA_ANALYSIS_SELECTED_PARITTIONSPLIT: function (state, selectedPartitionSplit) {
            state.pandora.analysis.selectedPartitionSplit = selectedPartitionSplit;
            persistAppsPatch({ analysis: { selectedPartitionSplit: selectedPartitionSplit } });
        },
        SET_PANDORA_ANALYSIS_MODEL_PROCESSING_TIME_LIMIT: function (state, modelProcessingTimeLimit) {
            state.pandora.analysis.modelProcessingTimeLimit = modelProcessingTimeLimit;
            persistAppsPatch({ analysis: { modelProcessingTimeLimit: modelProcessingTimeLimit } });
        },
        SET_PANDORA_ANALYSIS_TOTAL_SAMPLES: function (state, total_samples) {
            state.pandora.analysis.total_samples = total_samples;
            persistAppsPatch({ analysis: { total_samples: total_samples } });
        },
        SET_PANDORA_ANALYSIS_INVALID_SAMPLES: function (state, invalid_samples) {
            state.pandora.analysis.invalid_samples = invalid_samples;
            persistAppsPatch({ analysis: { invalid_samples: invalid_samples } });
        },
        SET_PANDORA_ANALYSIS_TOTAL_NA_VALUES: function (state, total_na_values) {
            state.pandora.analysis.total_na_values = total_na_values;
            persistAppsPatch({ analysis: { total_na_values: total_na_values } });
        },
        SET_PANDORA_ANALYSIS_FILTER_FEATURES: function (state, filter_features) {
            var flag = Boolean(filter_features);
            state.pandora.analysis.filter.features = flag;
            var patch = { filter: { features: flag } };
            if (flag) {
                patch.selectedFeatures = [];
            }
            persistAppsPatch({ analysis: patch });
        },
        SET_PANDORA_ANALYSIS_FILTER_OUTCOME: function (state, filter_outcome) {
            var flag = Boolean(filter_outcome);
            state.pandora.analysis.filter.outcome = flag;
            persistAppsPatch({ analysis: { filter: { outcome: flag } } });
        },
        SET_PANDORA_ANALYSIS_FILTER_EXTRACTION: function (state, filter_extraction) {
            var flag = Boolean(filter_extraction);
            state.pandora.analysis.filter.extraction = flag;
            persistAppsPatch({ analysis: { filter: { extraction: flag } } });
        },
        SET_PANDORA_ANALYSIS_BACKWARD_SELECTION: function (state, backwardSelection) {
            var flag = Boolean(backwardSelection);
            state.pandora.analysis.filter.backwardSelection = flag;
            persistAppsPatch({ analysis: { filter: { backwardSelection: flag } } });
        },
        SET_PANDORA_ANALYSIS_OUTCOME_MODE: function (state, outcomeMode) {
            state.pandora.analysis.outcomeMode = outcomeMode;
            persistAppsPatch({ analysis: { outcomeMode: outcomeMode } });
        },
        SET_PANDORA_ANALYSIS_SURVIVAL_TIME_COLUMN: function (state, survivalTimeColumn) {
            state.pandora.analysis.survivalTimeColumn = survivalTimeColumn;
            persistAppsPatch({ analysis: { survivalTimeColumn: survivalTimeColumn } });
        },
        SET_PANDORA_ANALYSIS_GROUP_COLUMN: function (state, groupColumn) {
            state.pandora.analysis.groupColumn = groupColumn;
            persistAppsPatch({ analysis: { groupColumn: groupColumn } });
        },
        SET_PANDORA_ANALYSIS_IMBALANCE_SAMPLING: function (state, imbalanceSampling) {
            state.pandora.analysis.imbalanceSampling = imbalanceSampling;
            persistAppsPatch({ analysis: { imbalanceSampling: imbalanceSampling } });
        },
        SET_PANDORA_ANALYSIS_PERMUTE_LABELS: function (state, permuteLabels) {
            var flag = Boolean(permuteLabels);
            state.pandora.analysis.permuteLabels = flag;
            persistAppsPatch({ analysis: { permuteLabels: flag } });
        },
        SET_PANDORA_ANALYSIS_CV_CONFIG: function (state, cvConfig) {
            var clean = normalizeCvConfig(cvConfig);
            state.pandora.analysis.cvConfig = clean;
            persistAppsPatch({ analysis: { cvConfig: clean } });
        },
        SET_PANDORA_ANALYSIS_BATCH_COLUMN: function (state, batchColumn) {
            var clean = Array.isArray(batchColumn) ? batchColumn.slice(0, 1) : [];
            state.pandora.analysis.batchColumn = clean;
            persistAppsPatch({ analysis: { batchColumn: clean } });
        },
        SET_PANDORA_ANALYSIS_BATCH_ADJUST_METHOD: function (state, batchAdjustMethod) {
            var clean = normalizeBatchAdjustMethod(batchAdjustMethod);
            state.pandora.analysis.batchAdjustMethod = clean;
            persistAppsPatch({ analysis: { batchAdjustMethod: clean } });
        },
        SET_PANDORA_ANALYSIS_RESIDUALIZE_COVARIATES: function (state, residualizeCovariates) {
            var clean = Array.isArray(residualizeCovariates) ? residualizeCovariates.slice(0, 8) : [];
            state.pandora.analysis.residualizeCovariates = clean;
            persistAppsPatch({ analysis: { residualizeCovariates: clean } });
        },
        SET_PANDORA_ANALYSIS_DATASET_PROFILE: function (state, datasetProfile) {
            state.pandora.analysis.datasetProfile = datasetProfile && typeof datasetProfile === "object" ? datasetProfile : null;
        },
        SET_PENDING_SIMON_PANEL_HANDOFF: function (state, payload) {
            state.pandora.pendingSimonPanelHandoff = payload || null;
        },
        SET_PENDING_CLONE_ANALYSIS_CONFIG: function (state, payload) {
            state.pandora.pendingCloneAnalysisConfig = payload || null;
        },
    },

    actions: {
        resetPandoraAppsState: function (context) {
            context.commit("RESET_PANDORA_APPS_STATE");
        },
        hydrateUserWorkspace: function (context, uid) {
            var envelope = loadUserWorkspace(uid);
            context.commit("HYDRATE_MAIN_WORKSPACE", envelope && envelope.main ? envelope.main : null);
            context.commit("HYDRATE_PANDORA_APPS_WORKSPACE", envelope && envelope.apps ? envelope.apps : null);
            return envelope;
        },
        resetPandoraSelectedQueue: function (context) {
            var commit = context.commit;
            commit("SET_PANDORA_EXPLORATION_QUEUE_IDS", []);
            commit("SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID", "");
            commit("SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID", "");
            commit("SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID", 0);
            commit("SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID", []);
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS", createDefaultExplorationOutcomeOptions());
            commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS", [0]);
            commit("SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE", []);

            commit("SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME", "datasetsTab");
            commit("SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS", []);
        },
        addSimonJobAnalysis: function (context, submitData) {
            return new Promise(function (resolve) {
                ApiSubmitDatasetQueueTask(submitData)
                    .then(function (response) {
                        console.log("ApiSubmitDatasetQueueTask reponse:");
                        if (response && response.data && response.data.success === true) {
                            resolve(true);
                        } else {
                            console.log(response);
                            resolve(false);
                        }
                    })
                    .catch(function (error) {
                        console.log(error);
                        resolve(false);
                    });
            });
        },
        /** Fetch and set available statistical packages in the Store */
        setSimonAvailablePackages: function (context, selectedFiles) {
            var commit = context.commit;
            var state = context.state;
            return new Promise(function (resolve, reject) {
                ApiFetchSimonAvailablePackages(selectedFiles)
                    .then(function (response) {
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
                    .catch(function (error) {
                        reject(error);
                    });
            });
        },

        /** Read features for desired file from back-end API */
        setSimonAnalysisFeatures: function (context, selectedFiles) {
            var commit = context.commit;
            return new Promise(function (resolve, reject) {
                ApiSimonHeaderVerify(selectedFiles)
                    .then(function (response) {
                        var success = response && response.data ? response.data.success : undefined;
                        var message = response && response.data ? response.data.message : null;

                        var status = true;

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
                    .catch(function (error) {
                        reject(error);
                    });
            });
        },
        /** Re-hydrate in-memory avaliableFeatures after page reload without resetting saved selections */
        hydrateSimonAnalysisFeatures: function (context, selectedFiles) {
            return new Promise(function (resolve, reject) {
                ApiSimonHeaderVerify(selectedFiles)
                    .then(function (response) {
                        var success = response && response.data ? response.data.success : undefined;
                        var message = response && response.data ? response.data.message : null;
                        if (success === true && Array.isArray(message)) {
                            context.commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", message);
                            resolve(true);
                        } else if (success === false) {
                            context.commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", []);
                            resolve(message);
                        } else {
                            reject("Invalid response");
                        }
                    })
                    .catch(function (error) {
                        reject(error);
                    });
            });
        },
        setSimonAvaliablePackages: function (context, packages) {
            context.commit("SET_PANDORA_AVALIABLE_PACKAGES", packages);
        },
        setSimonSelectedPackages: function (context, packages) {
            context.commit("SET_PANDORA_SELECTED_PACKAGES", packages);
        },
        setSimonAnalysisJobId: function (context, job_id) {
            context.commit("SET_PANDORA_ANALYSIS_JOB_ID", job_id);
        },
        setSimonAnalysisSelectedFileHash: function (context, selectedFilesHash) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_FILES_HASH", selectedFilesHash);
        },
        setSimonAnalysisAvaliableFeatures: function (context, avaliableFeatures) {
            context.commit("SET_PANDORA_ANALYSIS_AVALIABLE_FEATURES", avaliableFeatures);
        },
        setSimonAnalysisSelectedFeatures: function (context, selectedFeatures) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_FEATURES", selectedFeatures);
        },
        setSimonAnalysisExcludeFeatures: function (context, excludeFeatures) {
            context.commit("SET_PANDORA_ANALYSIS_EXCLUDE_FEATURES", excludeFeatures);
        },
        setSimonAnalysisSelectedOutcome: function (context, selectedOutcome) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_OUTCOME", selectedOutcome);
        },
        setSimonAnalysisSelectedClasses: function (context, selectedClasses) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_CLASSES", selectedClasses);
        },
        setSimonAnalysisSelectedFormula: function (context, selectedFormula) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_FORMULA", selectedFormula);
        },
        setSimonAnalysisTimeSeriesDate: function (context, timeSeriesDate) {
            context.commit("SET_PANDORA_ANALYSIS_TIME_SERIES_DATE", timeSeriesDate);
        },
        setSimonAnalysisSelectedPreProcess: function (context, selectedPreProcess) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_PREPROCESS", selectedPreProcess);
        },
        setSimonAnalysisSelectedPartitionSplit: function (context, selectedPartitionSplit) {
            context.commit("SET_PANDORA_ANALYSIS_SELECTED_PARITTIONSPLIT", selectedPartitionSplit);
        },
        setSimonAnalysisModelProcessingTimeLimit: function (context, modelProcessingTimeLimit) {
            context.commit("SET_PANDORA_ANALYSIS_MODEL_PROCESSING_TIME_LIMIT", modelProcessingTimeLimit);
        },
        setSimonAnalysisTotalSamples: function (context, total_samples) {
            context.commit("SET_PANDORA_ANALYSIS_TOTAL_SAMPLES", total_samples);
        },
        setSimonAnalysisInvalidSamples: function (context, total_samples) {
            context.commit("SET_PANDORA_ANALYSIS_INVALID_SAMPLES", total_samples);
        },
        setSimonAnalysisTotalNAValues: function (context, total_na_values) {
            context.commit("SET_PANDORA_ANALYSIS_TOTAL_NA_VALUES", total_na_values);
        },
        setSimonAnalysisFilterFeatures: function (context, filter_features) {
            context.commit("SET_PANDORA_ANALYSIS_FILTER_FEATURES", filter_features);
        },
        setSimonAnalysisFilterOutcome: function (context, filter_outcome) {
            context.commit("SET_PANDORA_ANALYSIS_FILTER_OUTCOME", filter_outcome);
        },
        setSimonAnalysisFilterExtraction: function (context, filter_extraction) {
            context.commit("SET_PANDORA_ANALYSIS_FILTER_EXTRACTION", filter_extraction);
        },
        setSimonAnalysisBackwardSelection: function (context, backwardSelection) {
            context.commit("SET_PANDORA_ANALYSIS_BACKWARD_SELECTION", backwardSelection);
        },
        setSimonAnalysisOutcomeMode: function (context, outcomeMode) {
            context.commit("SET_PANDORA_ANALYSIS_OUTCOME_MODE", outcomeMode);
        },
        setSimonAnalysisSurvivalTimeColumn: function (context, survivalTimeColumn) {
            context.commit("SET_PANDORA_ANALYSIS_SURVIVAL_TIME_COLUMN", survivalTimeColumn);
        },
        setSimonAnalysisGroupColumn: function (context, groupColumn) {
            context.commit("SET_PANDORA_ANALYSIS_GROUP_COLUMN", groupColumn);
        },
        setSimonAnalysisImbalanceSampling: function (context, imbalanceSampling) {
            context.commit("SET_PANDORA_ANALYSIS_IMBALANCE_SAMPLING", imbalanceSampling);
        },
        setSimonAnalysisPermuteLabels: function (context, permuteLabels) {
            context.commit("SET_PANDORA_ANALYSIS_PERMUTE_LABELS", permuteLabels);
        },
        setSimonCvConfig: function (context, cvConfig) {
            context.commit("SET_PANDORA_ANALYSIS_CV_CONFIG", cvConfig);
        },
        setSimonBatchColumn: function (context, batchColumn) {
            context.commit("SET_PANDORA_ANALYSIS_BATCH_COLUMN", batchColumn);
        },
        setSimonBatchAdjustMethod: function (context, batchAdjustMethod) {
            context.commit("SET_PANDORA_ANALYSIS_BATCH_ADJUST_METHOD", batchAdjustMethod);
        },
        setSimonResidualizeCovariates: function (context, residualizeCovariates) {
            context.commit("SET_PANDORA_ANALYSIS_RESIDUALIZE_COVARIATES", residualizeCovariates);
        },
        setSimonDatasetProfile: function (context, datasetProfile) {
            context.commit("SET_PANDORA_ANALYSIS_DATASET_PROFILE", datasetProfile);
        },
        setPendingSimonPanelHandoff: function (context, payload) {
            context.commit("SET_PENDING_SIMON_PANEL_HANDOFF", payload);
        },
        setPendingCloneAnalysisConfig: function (context, payload) {
            context.commit("SET_PENDING_CLONE_ANALYSIS_CONFIG", payload);
        },
        // exploration
        setSimonExplorationQueueIDs: function (context, queueIDs) {
            context.commit("SET_PANDORA_EXPLORATION_QUEUE_IDS", queueIDs);
        },
        setSimonExplorationSelectedQueueID: function (context, selectedQueueID) {
            context.commit("SET_PANDORA_EXPLORATION_SELECTED_QUEUE_ID", selectedQueueID);
        },
        setPandoraExplorationLastLoadedQueueID: function (context, lastLoadedQueueID) {
            context.commit("SET_PANDORA_EXPLORATION_LAST_LOADED_QUEUE_ID", lastLoadedQueueID);
        },
        setSimonExplorationSelectedFeatureSetId: function (context, selectedFeatureSetId) {
            context.commit("SET_PANDORA_EXPLORATION_SELECTED_FEATURE_SET_ID", selectedFeatureSetId);
        },
        setSimonExplorationSelectedModelId: function (context, selectedModelsIDs) {
            context.commit("SET_PANDORA_EXPLORATION_SELECTED_MODEL_ID", selectedModelsIDs);
        },
        setSimonExplorationSelectedOutcomeOptions: function (context, selectedOutcomeOptions) {
            context.commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS", selectedOutcomeOptions);
        },
        setSimonExplorationSelectedOutcomeOptionsIDs: function (context, selectedOutcomeOptionsIDs) {
            context.commit("SET_PANDORA_EXPLORATION_SELECTED_OUTCOME_OPTIONS_IDS", selectedOutcomeOptionsIDs);
        },
        setSimonExplorationDisplayVariableImportance: function (context, displayVariableImportance) {
            context.commit("SET_PANDORA_EXPLORATION_DISPLAY_VARIABLE_IMPORTANCE", displayVariableImportance);
        },
        setSimonExplorationnActiveTabName: function (context, activeTabName) {
            context.commit("SET_PANDORA_EXPLORATION_ACTIVE_TAB_NAME", activeTabName);
        },
        setSimonExplorationDatasetsTabMapOptions: function (context, datasetsTabMapOptions) {
            context.commit("SET_PANDORA_EXPLORATION_ACTIVE_DATASETS_TAB_MAP_OPTIONS", datasetsTabMapOptions);
        },
        // editing
        setPandoraEditingLastFileId: function (context, lastFileId) {
            context.commit("SET_PANDORA_EDITING_LAST_FILE_ID", lastFileId);
        },
        setSimonEditingActiveTabName: function (context, activeTabName) {
            context.commit("SET_PANDORA_EDITING_ACTIVE_TAB_NAME", activeTabName);
        },
        setSimonEditingSelectedPreProcess: function (context, selectedPreProcess) {
            context.commit("SET_PANDORA_EDITING_SELECTED_PREPROCESS", selectedPreProcess);
        },
        setPandoraEditingMLSettingsForm: function (context, settingsForm) {
            context.commit("SET_PANDORA_EDITING_ML_SETTINGS_FORM", settingsForm);
        },
        setPandoraEditingTSNESettingsForm: function (context, settingsForm) {
            context.commit("SET_PANDORA_EDITING_TSNE_SETTINGS_FORM", settingsForm);
        },
        setPandoraEditingSelectedColumns: function (context, selectedColumns) {
            context.commit("SET_PANDORA_EDITING_SELECTED_COLUMNS", selectedColumns);
        },
    },
};

export default apps;
