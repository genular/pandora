const getters = {
    /** main.js **/
    sidebar: (state) => state.main.sidebar,
    device: (state) => state.main.device,
    viewportWidth: (state) => state.main.viewportWidth,
    is_online: (state) => state.main.is_online,
    backendServerLoad: (state) => state.main.backendServerLoad,
    systemUpdate: (state) => state.main.systemUpdate,
    language: (state) => state.main.language,
    is_configured: (state) => state.main.is_configured,
    registrationCheckCounter: (state) => state.main.registration_check_counter,
    selectedFiles: (state) => state.main.selectedFiles,
    selectedFileDetails: (state) => state.main.selectedFileDetails,
    packageVersion: (state) => state.main.packageVersion,
    packageEnviroment: (state) => state.main.packageEnviroment,

    workspace_current_directory: (state) => state.main.workspace.currentDirectory,

    /** terminal **/
    terminalIsOpen: (state) => state.main.terminal.isTerminalOpen,
    terminalMainTab: (state) => state.main.terminal.mainTab,
    terminalActiveTab: (state) => state.main.terminal.activeTab,
    terminalLlmActiveTab: (state) => state.main.terminal.llmActiveTab,
    terminalHeight: (state) => state.main.terminal.terminalHeight,
    terminalIsMaximized: (state) => state.main.terminal.isMaximized,
    terminalDockPosition: (state) => state.main.terminal.dockPosition,
    terminalDockCustomized: (state) => state.main.terminal.dockCustomized,
    terminalWidth: (state) => state.main.terminal.terminalWidth,
    terminalFloatRect: (state) => state.main.terminal.floatRect,
    assistantStatusVersion: (state) => state.main.terminal.assistantStatusVersion,

    /** tagsView.js **/
    visitedViews: (state) => state.tagsView.visitedViews,
    cachedViews: (state) => state.tagsView.cachedViews,

    /** user.js **/
    user_username: (state) => state.user.username,
    auth_token: (state) => state.user.auth_token,
    user_id: (state) => state.user.user_id,
    user_role: (state) => state.user.role,
    has_recovery_key: (state) => state.user.has_recovery_key,
    has_llm_key: (state) => state.user.has_llm_key,
    llm_api_key_hint: (state) => state.user.llm_api_key_hint,
    llm_provider: (state) => state.user.llm_provider,
    llm_model: (state) => state.user.llm_model,

    user_settings_server_address_analysis: (state) => state.user.settings.server.address.analysis,
    user_settings_server_address_backend: (state) => state.user.settings.server.address.backend,
    user_settings_server_address_plots: (state) => state.user.settings.server.address.plots,
    user_settings_server_address_frontend: (state) => state.user.settings.server.address.frontend,

    /** permission.js **/
    permission_routers: (state) => state.permission.routers,
    addRouters: (state) => state.permission.addRouters,

    /** errorLog.js **/
    errorLogs: (state) => state.errorLog.logs,

    /** apps.js **/
    pandoraAvaliablePackages: (state) => state.apps.pandora.avaliablePackages,
    pandoraSelectedPackages: (state) => state.apps.pandora.selectedPackages,

    pandoraAnalysisJobId: (state) => state.apps.pandora.analysis.job_id,
    pandoraAnalysisSelectedFileHash: (state) => state.apps.pandora.analysis.selectedFilesHash,
    pandoraAnalysisAvaliableFeatures: (state) => state.apps.pandora.analysis.avaliableFeatures,
    pandoraAnalysisSelectedFeatures: (state) => state.apps.pandora.analysis.selectedFeatures,
    pandoraAnalysisExcludeFeatures: (state) => state.apps.pandora.analysis.excludeFeatures,
    pandoraAnalysisSelectedOutcome: (state) => state.apps.pandora.analysis.selectedOutcome,
    pandoraAnalysisSelectedClasses: (state) => state.apps.pandora.analysis.selectedClasses,
    pandoraAnalysisSelectedFormula: (state) => state.apps.pandora.analysis.selectedFormula,
    pandoraAnalysisTimeSeriesDate: (state) => state.apps.pandora.analysis.timeSeriesDate,
    pandoraAnalysisSelectedPreProcess: (state) => state.apps.pandora.analysis.selectedPreProcess,
    pandoraAnalysisSelectedPartitionSplit: (state) => state.apps.pandora.analysis.selectedPartitionSplit,
    pandoraAnalysisTotalSamples: (state) => state.apps.pandora.analysis.total_samples,
    pandoraAnalysisInvalidSamples: (state) => state.apps.pandora.analysis.invalid_samples,
    pandoraAnalysisTotalNAValues: (state) => state.apps.pandora.analysis.total_na_values,
    pandoraAnalysisFilterFeatures: (state) => state.apps.pandora.analysis.filter.features,
    pandoraAnalysisFilterOutcome: (state) => state.apps.pandora.analysis.filter.outcome,
    pandoraAnalysisFilterExtraction: (state) => state.apps.pandora.analysis.filter.extraction,
    pandoraAnalysisBackwardSelection: (state) => state.apps.pandora.analysis.filter.backwardSelection,
    pandoraAnalysisModelProcessingTimeLimit: (state) => state.apps.pandora.analysis.modelProcessingTimeLimit,
    pandoraAnalysisOutcomeMode: (state) => state.apps.pandora.analysis.outcomeMode,
    pandoraAnalysisSurvivalTimeColumn: (state) => state.apps.pandora.analysis.survivalTimeColumn,
    pandoraAnalysisGroupColumn: (state) => state.apps.pandora.analysis.groupColumn,
    pandoraAnalysisImbalanceSampling: (state) => state.apps.pandora.analysis.imbalanceSampling,
    pandoraAnalysisPermuteLabels: (state) => state.apps.pandora.analysis.permuteLabels,
    pandoraAnalysisCvConfig: function(state) {
        return state.apps.pandora.analysis.cvConfig;
    },
    pandoraAnalysisBatchColumn: function(state) {
        return state.apps.pandora.analysis.batchColumn;
    },
    pandoraAnalysisBatchAdjustMethod: function(state) {
        return state.apps.pandora.analysis.batchAdjustMethod;
    },
    pandoraAnalysisResidualizeCovariates: function(state) {
        return state.apps.pandora.analysis.residualizeCovariates;
    },
    pandoraAnalysisDatasetProfile: function(state) {
        return state.apps.pandora.analysis.datasetProfile;
    },
    pendingSimonPanelHandoff: (state) => state.apps.pandora.pendingSimonPanelHandoff,
    pendingCloneAnalysisConfig: function (state) {
        return state.apps.pandora.pendingCloneAnalysisConfig;
    },
    // exploration
    pandoraExplorationQueueIDs: (state) => state.apps.pandora.exploration.queueIDs,
    pandoraExplorationSelectedQueueID: (state) => state.apps.pandora.exploration.selectedQueueID,
    pandoraExplorationLastLoadedQueueID: (state) => state.apps.pandora.exploration.lastLoadedQueueID,
    pandoraExplorationSelectedFeatureSetId: (state) => state.apps.pandora.exploration.selectedFeatureSetId,
    pandoraExplorationSelectedModelId: (state) => state.apps.pandora.exploration.selectedModelsIDs,
    pandoraExplorationDisplayVariableImportance: (state) => state.apps.pandora.exploration.displayVariableImportance,

    pandoraExplorationSelectedOutcomeOptions: (state) => state.apps.pandora.exploration.selectedOutcomeOptions,
    pandoraExplorationSelectedOutcomeOptionsIDs: (state) => state.apps.pandora.exploration.selectedOutcomeOptionsIDs,

    pandoraExplorationActiveTabName: (state) => state.apps.pandora.exploration.activeTabName,
    datasetsTabMapOptions: (state) => state.apps.pandora.exploration.datasetsTabMapOptions,
    // editing
    pandoraEditingLastFileId: (state) => state.apps.pandora.editing.lastFileId,
    pandoraEditingActiveTabName: (state) => state.apps.pandora.editing.activeTabName,
    pandoraEditingSelectedColumns: (state) => state.apps.pandora.editing.selectedColumns,
    pandoraEditingSelectedPreProcess: (state) => state.apps.pandora.editing.selectedPreProcess,

    // TSNE TAB
    pandoraEditingMLSettingsForm: (state) => state.apps.pandora.editing.tabs.tsne.mlSettingsForm,
    pandoraEditingTSNESettingsForm: (state) => state.apps.pandora.editing.tabs.tsne.settingsForm,
};
export default getters;
