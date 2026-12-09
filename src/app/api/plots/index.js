/*
 * @Author: LogIN-
 * @Date:   2018-03-22 13:10:06
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2021-02-01 11:02:53
 */
import request from "@/utils/request";
import { store } from "@/store";
import { downloadUrlAsFile } from "@/utils/plotMedia";
const baseUrlPath = "/plots";

/**
 * [fetchCorrPlotImage description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig] Optional axios request config (e.g. cancelToken, silentError, timeout)
 * @return {[type]}       [description]
 */
export function fetchCorrPlotImage(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/correlation/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchEditingCorrPlotImage description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchEditingCorrPlotImage(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/correlation/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchEditingPcaAnalysisPlot Fetch available columns for PCA analysis]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function getPCAavailableColumns(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/pcaAnalysis/getAvaliableColumns",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [getOverViewAavailableColumns Fetch overview of available columns]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function getOverViewAavailableColumns(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/overview/getAvaliableColumns",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchEditingPcaAnalysisPlot description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchEditingPcaAnalysisPlot(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/pcaAnalysis/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchOverViewPlot description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchOverViewPlot(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/overview/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchTsnePlot description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchTsnePlot(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/tsne/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchUmapPlot description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchUmapPlot(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/umap/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchEditingPcaAnalysisPlotZoomed description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchEditingPcaAnalysisPlotZoomed(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/pcaAnalysis/render-plot-zoomed",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchHeatmapImage description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchHeatmapImage(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/heatmap/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchHeatmapImage description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchEditingClusteringPlotImage(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/heatmap/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchGraphVariableImportance description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchGraphVariableImportance(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/variableImportance/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchDatasetStatisticsBoolean description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchDatasetStatisticsBoolean(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/stats/two-class",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchDatasetStatisticsOther description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchDatasetStatisticsOther(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/stats/multi-class",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchGraphSummary description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchGraphSummary(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/summary/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchGraphModelSummaryTwoClass description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchGraphModelSummaryTwoClass(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/model-summary/render-plot/two-class",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchGraphModelSummaryMultiClass description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchGraphModelSummaryMultiClass(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/model-summary/render-plot/multi-class",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

export function fetchModelInterpretationPlot(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/model-interpretation/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [fetchGraphDistribution description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function fetchGraphDistribution(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/distribution/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * [getDatasetTempPath description]
 * @param  {[type]} query [description]
 * @param  {object} [extraConfig]
 * @return {[type]}       [description]
 */
export function getDatasetTempPath(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/general/get-temp-file-path",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * Export a brushed/selected cohort subset as CSV
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function exportCohortCsv(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/cohort/export-csv",
                method: "POST",
                data: data,
            },
            extraConfig
        )
    );
}

/**
 * Inspect brushed/selected cohort(s) for numeric biomarker shifts, categorical purity, and leakage candidates
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function inspectCohortSelection(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/cohort/inspect",
                method: "POST",
                data: data,
            },
            extraConfig
        )
    );
}

/**
 * Predict outcomes on a cohort dataset using trained exploration model(s)
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function predictOnCohort(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/predict-cohort",
                method: "POST",
                data: data
            },
            extraConfig
        )
    );
}

/**
 * Run fcab084 repeated permutation & Combrisson-Jerbi exact chance validation
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchPermutationChance(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/permutation-chance",
                method: "POST",
                data: data
            },
            extraConfig
        )
    );
}

/**
 * Fetch signed consensus biomarker leaderboard, Pareto k-marker curve, and BTM immune module enrichment
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchVariableImportanceConsensus(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/variable-importance/consensus",
                method: "POST",
                data: data
            },
            extraConfig
        )
    );
}

/**
 * Generate STAR Methods, TRIPOD+AI checklist, BibTeX, reproducible R script, and Markdown/HTML reports
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchManuscriptReport(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/manuscript-report",
                method: "POST",
                data: data
            },
            extraConfig
        )
    );
}

/**
 * Build direct download URL for a cached plots server artifact (/plots/general/download-saved-object)
 * @param  {string} objectHash
 * @param  {string} [downloadFilename]
 * @return {string}
 */
export function buildSavedObjectDownloadUrl(objectHash, downloadFilename) {
    if (!objectHash) {
        return "";
    }
    var plotsBase = "";
    if (store && store.getters && store.getters.user_settings_server_address_plots) {
        plotsBase = String(store.getters.user_settings_server_address_plots).replace(/\/+$/, "");
    }
    var url = plotsBase + baseUrlPath + "/general/download-saved-object?objectHash=" + encodeURIComponent(String(objectHash));
    if (downloadFilename) {
        url += "&downloadFilename=" + encodeURIComponent(String(downloadFilename));
    }
    return url;
}

/**
 * Trigger browser file download for a cached plots server artifact
 * @param  {string} objectHash
 * @param  {string} [downloadFilename]
 * @return {boolean}
 */
export function downloadSavedObject(objectHash, downloadFilename) {
    var url = buildSavedObjectDownloadUrl(objectHash, downloadFilename);
    if (!url) {
        return false;
    }
    return downloadUrlAsFile(url, downloadFilename || String(objectHash));
}

