/*
 * @Author: LogIN-
 * @Date:   2018-03-22 13:10:06
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2021-02-01 11:02:53
 */
import axios from "axios";
import { Notification } from "element-ui";
import request from "@/utils/request";
import { store } from "@/store";
import {
    extractBlobErrorMessage,
    getHeaderValue,
    resolveDownloadFilename,
    sanitizeServerUrl,
    triggerBlobDownload,
} from "@/utils/sanitize";
import { tKey } from "@/utils/i18n";
const baseUrlPath = "/plots";

/**
 * Extract an artifact object hash / token returned by plots export or get-temp-file-path endpoints,
 * ignoring raw server filesystem paths.
 * @param  {object|string} message
 * @param  {string} [fallbackHash]
 * @return {string}
 */
export function resolveTempArtifactToken(message, fallbackHash) {
    var fallback = typeof fallbackHash === "string" ? fallbackHash.trim() : "";
    if (message && typeof message === "object") {
        var candidate = message.objectHash || message.artifactToken || message.saveObjectHash || message.saveDatasetHash || "";
        if (typeof candidate === "string" && candidate.trim() !== "") {
            return candidate.trim();
        }
        return fallback;
    }
    if (typeof message === "string") {
        var trimmed = message.trim();
        if (trimmed !== "" && trimmed.indexOf("/") === -1 && trimmed.indexOf("\\") === -1) {
            return trimmed;
        }
    }
    return fallback;
}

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

export function fetchModelInterpretationSamples(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/model-interpretation/samples",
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
 * Forecast learning-curve performance and minimum sample size N* for 80%/90% power
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchLearningCurve(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/learning-curve",
                method: "POST",
                data: data,
                timeout: 120000
            },
            extraConfig
        )
    );
}

/**
 * Audit model score independence against clinical covariates and confounders
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchConfounderAudit(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/exploration/confounder-audit",
                method: "POST",
                data: data,
                timeout: 90000
            },
            extraConfig
        )
    );
}

/**
 * Preview paired longitudinal delta statistics and donor trajectories
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function previewLongitudinalDelta(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/longitudinal/preview",
                method: "POST",
                data: data,
                timeout: 90000
            },
            extraConfig
        )
    );
}

/**
 * Generate a derived longitudinal delta / fold-rise / slope CSV artifact for Workspace import
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function generateLongitudinalDeltaCsv(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/longitudinal/generate-csv",
                method: "POST",
                data: data,
                timeout: 90000
            },
            extraConfig
        )
    );
}

/**
 * Compute PVCA-lite variance partitioning, marginal PERMANOVA, confounding matrix, and batch preview
 * @param  {object} data
 * @param  {object} [extraConfig]
 * @return {Promise}
 */
export function fetchBatchVarianceAudit(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/editing/batch/variance-audit",
                method: "POST",
                data: data,
                timeout: 90000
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
 * @deprecated Unauthenticated direct URL downloads for cached plots artifacts are disabled (SEC-09).
 * Use downloadSavedObject(objectHash, downloadFilename) instead so X-Token is sent via request header.
 * @return {string}
 */
export function buildSavedObjectDownloadUrl() {
    if (typeof console !== "undefined" && typeof console.warn === "function") {
        console.warn("buildSavedObjectDownloadUrl() is deprecated; use downloadSavedObject(objectHash, downloadFilename).");
    }
    return "";
}

/**
 * Download a cached plots server artifact via authenticated Axios Blob request (sends X-Token header).
 * @param  {string} objectHash
 * @param  {string} [downloadFilename]
 * @param  {object} [extraConfig]
 * @return {Promise<{filename: string, size: number}>}
 */
export function downloadSavedObject(objectHash, downloadFilename, extraConfig) {
    if (!objectHash) {
        return Promise.reject(new Error(tKey("utils.core.download.missing_object_hash")));
    }
    var plotsBase = "";
    if (store && store.getters && store.getters.user_settings_server_address_plots) {
        plotsBase = sanitizeServerUrl(store.getters.user_settings_server_address_plots).replace(/\/+$/, "");
    }
    var params = {
        objectHash: String(objectHash),
        downloadFilename: downloadFilename ? String(downloadFilename) : undefined,
    };
    var reqConfig = Object.assign(
        {
            url: baseUrlPath + "/general/download-saved-object",
            method: "get",
            params: params,
            responseType: "blob",
        },
        extraConfig
    );
    if (plotsBase && !reqConfig.baseURL) {
        reqConfig.baseURL = plotsBase;
    }
    var silent = Boolean(extraConfig && extraConfig.silentError === true);
    return request(reqConfig)
        .then(function (response) {
            var headers = response && response.headers ? response.headers : {};
            var contentType = getHeaderValue(headers, "content-type");
            var blob =
                typeof Blob !== "undefined" && response.data instanceof Blob
                    ? response.data
                    : new Blob([response.data], { type: contentType || "application/octet-stream" });
            var finalName = resolveDownloadFilename(downloadFilename, headers, String(objectHash));
            if (!triggerBlobDownload(blob, finalName)) {
                throw new Error(tKey("utils.core.download.browser_init_failed"));
            }
            return { filename: finalName, size: blob.size };
        })
        .catch(function (error) {
            if (axios.isCancel(error)) {
                return Promise.reject(error);
            }
            var status = error && error.response ? error.response.status : 0;
            return extractBlobErrorMessage(error, tKey("utils.core.download.generic_requested_failed")).then(function (msg) {
                if (!silent && status !== 401) {
                    Notification.error({
                        title: tKey("utils.core.download.failed_title"),
                        message: msg,
                        duration: 5000,
                    });
                }
                var outErr = new Error(msg);
                outErr.originalError = error;
                return Promise.reject(outErr);
            });
        });
}

