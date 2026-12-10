/*
 * @Author: LogIN-
 * @Date:   2019-01-22 10:26:55
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2021-02-04 15:01:13
 */
import axios from "axios";
import request, { isAllowedApiOrigin } from "@/utils/request";
import { store } from "@/store";
import { sanitizeServerUrl } from "@/utils/sanitize";
import { encodeJsonBase64, encodeStringBase64 } from "@/utils/helpers";

const baseUrlPath = "/backend";

function isCaptchaPayload(val) {
    return Boolean(
        val &&
            typeof val === "object" &&
            (Object.prototype.hasOwnProperty.call(val, "id") ||
                Object.prototype.hasOwnProperty.call(val, "answer"))
    );
}

function normalizeCaptchaPayload(captcha) {
    if (!isCaptchaPayload(captcha)) {
        return null;
    }
    var id = typeof captcha.id === "string" ? captcha.id.trim() : "";
    var answer = typeof captcha.answer === "string" ? captcha.answer.trim() : "";
    if (!id && !answer) {
        return null;
    }
    return {
        id: id,
        answer: answer,
    };
}

/**
 * Fetch a self-hosted offline SVG CAPTCHA challenge for authentication forms.
 * @param {string} purpose - One of "login", "register", or "reset"
 * @param {Object} [extraConfig] - Optional axios request config overrides
 */
export function fetchAuthCaptcha(purpose, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/captcha",
                method: "GET",
                params: {
                    purpose: purpose || "login",
                },
                silentError: true,
            },
            extraConfig && typeof extraConfig === "object" ? extraConfig : undefined
        )
    );
}

/**
 * Updates user profile information including first name, last name, phone, and OpenAI API key.
 *
 * @param {string} first_name - First name of the user
 * @param {string} last_name - Last name of the user
 * @param {string} phone - Phone number of the user
 * @param {string} openai_api - OpenAI API key for the user
 * @returns {Promise} A Promise that resolves to the response of the update profile request.
 */
export function updateUserProfile(data, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/update-profile",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

/**
 * Login user to back-end and create Auth Token in the database
 * @param {string} username - Username or email of the user
 * @param {string} password - Password of the user
 * @param {Object} [captcha] - Optional { id, answer } CAPTCHA payload (or legacy extraConfig)
 * @param {Object} [extraConfig] - Optional axios request config overrides
 */
export function userLogin(username, password, captcha, extraConfig) {
    var captchaArg = captcha;
    var cfgArg = extraConfig;
    if (captchaArg && typeof captchaArg === "object" && !isCaptchaPayload(captchaArg) && typeof cfgArg === "undefined") {
        cfgArg = captchaArg;
        captchaArg = null;
    }
    var data = {
        username: username,
        password: password,
    };
    var normalizedCaptcha = normalizeCaptchaPayload(captchaArg);
    if (normalizedCaptcha) {
        data.captcha = normalizedCaptcha;
    }
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/login",
                method: "POST",
                data: data,
                silentError: true,
            },
            cfgArg && typeof cfgArg === "object" ? cfgArg : undefined
        )
    );
}

export function userPasswordReset(email, password, registration_key, captcha, extraConfig) {
    var captchaArg = captcha;
    var cfgArg = extraConfig;
    if (captchaArg && typeof captchaArg === "object" && !isCaptchaPayload(captchaArg) && typeof cfgArg === "undefined") {
        cfgArg = captchaArg;
        captchaArg = null;
    }
    var data = {
        email: email,
        password: password,
        registration_key: registration_key,
    };
    var normalizedCaptcha = normalizeCaptchaPayload(captchaArg);
    if (normalizedCaptcha) {
        data.captcha = normalizedCaptcha;
    }
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/password-reset",
                method: "POST",
                data: data,
                silentError: true,
            },
            cfgArg && typeof cfgArg === "object" ? cfgArg : undefined
        )
    );
}

/**
 * @return {[type]}
 */
export function userLogout(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/logout",
                method: "POST",
            },
            extraConfig && typeof extraConfig === "object" ? extraConfig : undefined
        )
    );
}

export function userRegister(userForm, planForm, captcha, extraConfig) {
    var captchaArg = captcha;
    var cfgArg = extraConfig;
    if (captchaArg && typeof captchaArg === "object" && !isCaptchaPayload(captchaArg) && typeof cfgArg === "undefined") {
        cfgArg = captchaArg;
        captchaArg = null;
    }
    var data = {
        user: userForm,
        plan: planForm,
    };
    var normalizedCaptcha = normalizeCaptchaPayload(captchaArg);
    if (normalizedCaptcha) {
        data.captcha = normalizedCaptcha;
    }
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/register",
                method: "POST",
                data: data,
                silentError: true,
            },
            cfgArg && typeof cfgArg === "object" ? cfgArg : undefined
        )
    );
}

export function userDetials(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/details",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function checkUpdates(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/check-updates",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function checkRegistration(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/check-registration",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function fetchServerLoad(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/serverload",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function fetchLiveLogs(cursors, options, extraConfig) {
    let opts = options;
    let cfg = extraConfig;
    if (
        opts &&
        typeof opts === "object" &&
        (Object.prototype.hasOwnProperty.call(opts, "cancelToken") ||
            Object.prototype.hasOwnProperty.call(opts, "paramsSerializer") ||
            Object.prototype.hasOwnProperty.call(opts, "silentError")) &&
        typeof cfg === "undefined"
    ) {
        cfg = opts;
        opts = {};
    }
    const resolvedScope = opts && opts.scope === "system" ? "system" : "user";
    return request(
        Object.assign(
            {
                url: "/backend/system/live-logs",
                method: "GET",
                params: {
                    scope: resolvedScope,
                    cursor: cursors || {},
                },
            },
            cfg
        )
    );
}

export function clearLiveLogs(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: "/backend/system/live-logs/clear",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

/**
 * Checks if value is available in specific Database Table, like user-name, email address
 * Returns true or false. TRUE if record is available
 *
 * @param  {[string]} validationTable
 * @param  {[string]} validationField
 * @param  {[string]} validationValue
 * @return {[type]}
 */
export function checkDatabaseAvailability(validationTable, validationField, validationValue, extraConfig) {
    return request(
        Object.assign(
            {
                url:
                    baseUrlPath +
                    "/system/validation/database/" +
                    encodeStringBase64(validationTable) +
                    "/" +
                    encodeStringBase64(validationField) +
                    "/" +
                    encodeStringBase64(validationValue),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Retrieves all plans for specific customer group with all details
 *
 */
export function retrieveAllActivePlans(customerType, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/plans/list/" + encodeStringBase64(customerType),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * @return {[type]}
 */
export function fetchServerStats(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/dashboard/stats",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function systemConfigure(newBaseURL, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/status/bb5dc8842ca31d4603d6aa11448d1654",
                method: "GET",
                baseURL: newBaseURL,
                withCredentials: true,
            },
            extraConfig
        )
    );
}

export function searchCountry(input, extraConfig) {
    return request(
        Object.assign(
            {
                url: "https://restcountries.eu/rest/v2/name/" + encodeURIComponent(input) + "?fields=name;alpha2Code",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function searchAddressSuggest(input, app_code, app_id, extraConfig) {
    return request(
        Object.assign(
            {
                url: "http://places.cit.api.here.com/places/v1/suggest?app_code=" + app_code + "&app_id=" + app_id + "&pretty=true&q=" + encodeURIComponent(input),
                method: "GET",
                headers: { "X-Map-Viewport": "13.3704,52.5122,13.4194,52.5262" },
            },
            extraConfig
        )
    );
}

export function searchAddressDetails(input, app_code, app_id, extraConfig) {
    return request(
        Object.assign(
            {
                url:
                    "https://geocoder.cit.api.here.com/6.2/geocode.json?searchtext=" +
                    encodeURIComponent(input) +
                    "&app_id=" +
                    app_id +
                    "&app_code=" +
                    app_code +
                    "&gen=9&jsonattributes=1&locationattributes=address&maxresults=1&addressattributes=country,city,postalCode,addressLines&language=en-US",
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Returns all user queues and their details
 * @param  {[type]} query [description]
 * @return {[type]}       [description]
 */
export function fetchQueueList(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/list",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * Updates queue specific field
 * @param  {[type]} submitData [description]
 * @return {[type]}            [description]
 */
export function updateQueueName(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/update",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

// Exploration => details
export function fetchQueueExplorationDetails(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/exploration/list",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

// Dashboard => details
export function fetchQueueResamples(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/details",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

export function fetchResampleModels(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/resamples/details",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

/**
 * Retrives list of files fot the user uploaded in specific user directory
 * @param  {object} submitData Object containing one string variable: selectedDirectory that corresponds to upload_directory column in users_files table
 * @return {object}            JSON decoded API response object
 */
export function readFilesInUserDirectory(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/list/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function filePreview(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/preview-file/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function inspectWorkspaceFile(fileId, options, extraConfig) {
    return request(
        Object.assign(
            {
                url: "/backend/system/filesystem/inspect-file",
                method: "post",
                data: {
                    fileId: fileId,
                    options: options || {},
                },
                silentError: true,
            },
            extraConfig || {}
        )
    );
}

export function cleanWorkspaceFile(fileId, options, outputFilename, extraConfig) {
    return request(
        Object.assign(
            {
                url: "/backend/system/filesystem/clean-file",
                method: "post",
                data: {
                    fileId: fileId,
                    options: options || {},
                    output_filename: outputFilename || "",
                },
                silentError: true,
            },
            extraConfig || {}
        )
    );
}

/**
 * Creates new directory in users upload directory
 * @param  {object} submitData Object containing one string variable: selectedDirectory that corresponds to upload_directory column in users_files table
 * @return {object}            JSON decoded API response object
 */
export function createDirectory(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/directory-create/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Moves a cached plots artifact referenced by objectHash into the user's workspace upload directory.
 * @param  {string} objectHash
 * @param  {string} new_file_name
 * @param  {object} [extraConfig]
 * @return {Promise} JSON decoded API response object
 */
export function uploadTempToWorkspace(objectHash, new_file_name, extraConfig) {
    return request(
        Object.assign(
            {
                url: `${baseUrlPath}/system/filesystem/local-upload`,
                method: "POST",
                data: {
                    objectHash: String(objectHash || ""),
                    fileName: String(new_file_name || ""),
                },
            },
            extraConfig
        )
    );
}

/**
 * Deletes file from database and from file system
 * @param  {int} fileID ID of the desired file to be deleted from users_files database table
 * @return {object}            JSON decoded API response object
 */
export function deleteFile(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/delete/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function fetchSimonAvailablePackages(selectedFiles, extraConfig) {
    const data = {
        selectedFiles: encodeJsonBase64(selectedFiles),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/available-packages",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

export function pandoraHeaderVerify(selectedFiles, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/header/" + encodeJsonBase64(selectedFiles) + "/verify",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function getSimonHeaderSuggest(selectedFiles, input, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/header/" + encodeJsonBase64(selectedFiles) + "/suggest/" + encodeStringBase64(input),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Suggest features of requested re-sample ID
 * @param  {object} Containing 3 variables
 * resampleID: database ID of the resample, userInput: user inputed string, inputType: features, outcome, classes
 * @return {object}            JSON decoded API response object
 */
export function resamplesFeaturesSuggest(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/resamples/features/suggest/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function getSimonPreAnalysisDetails(submitData, extraConfig) {
    // URL Encode two times, since PHP pre-analysis endpoint explicitly double-decodes urldecode()
    var data = {
        submitData: encodeURIComponent(window.btoa(encodeURIComponent(JSON.stringify(submitData)))),
    };

    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/pre-analysis",
                method: "POST",
                data: data,
            },
            extraConfig
        )
    );
}

export function fetchRegimeAdvice(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/regime-advice",
                method: "POST",
                data: payload,
            },
            extraConfig
        )
    );
}

export function fetchQueueTelemetry(queueId, extraConfig) {
    var safeId = encodeURIComponent(String(queueId));
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/" + safeId + "/telemetry",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function submitDatasetQueueTask(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };

    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-queue",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

export function cancelDatasetQueueTask(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-queue/cancel",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

export function pauseDatasetQueueTask(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-queue/pause",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

export function resumeDatasetQueueTask(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-queue/resume",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

/**
 * Deletes selected Queue from database with all associated data
 * @param  {[type]} submitData [description]
 * @return {[type]}            [description]
 */
export function deleteDatasetQueueTask(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-queue/delete",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

/**
 * Deletes selected Queue Resample from database
 * @param  {[type]} submitData [description]
 * @return {[type]}            [description]
 */
export function deleteDatasetResampleTask(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/dataset-resample/delete/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Generates publicly accessible download link for specific file ID
 * @param  {object} Containing two variables:
 * downloadType: (resample, queue)
 * recordID: main ID of the queue or resample
 * @return {object}            JSON decoded API response object
 */
export function genarateFileDownloadLink(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/download/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function getVariableImportance(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/exploration/variableImportance",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

export function getPublicDatasets(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/dataset/import/public/list/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function importPublicDatasets(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/dataset/import/public/import/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function downloadPublicDataset(datasetID, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/dataset/import/public/download/" + encodeURIComponent(datasetID),
                method: "GET",
                responseType: "blob",
            },
            extraConfig
        )
    );
}

/**
 * Generates publicly accessible download link for specific file ID
 * @param  {object} Containing two variables:
 * downloadType: (resample, queue)
 * recordID: main ID of the queue or resample
 * @return {object}            JSON decoded API response object
 */
export function generateSystemLogFileDownloadLink(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/generate-log-file/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Fetch detailed file metadata for selected workspace files
 */
export function fetchSelectedFilesDetails(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/filesystem/file-details/" + encodeJsonBase64(submitData),
                method: "GET",
            },
            extraConfig
        )
    );
}

/**
 * Calls openai API with input text as a parameter
 * @param  {[type]} submitData [description]
 * @return {[type]}            [description]
 */
export function openaiApi(submitData, extraConfig) {
    const data = {
        submitData: encodeJsonBase64(submitData),
    };
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/describe_ai",
                method: "POST",
                data,
            },
            extraConfig
        )
    );
}

/**
 * Fetches AI assistant configuration status, readiness, and host agy-api availability.
 * @param  {Object} params      Optional query parameters (e.g., { refresh: 1 })
 * @param  {Object} extraConfig Optional Axios request overrides
 * @return {Promise}
 */
export function fetchAssistantStatus(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/assistant/status",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

/**
 * Sends a chat request to the backend AI assistant endpoint.
 * @param  {Object} submitData  Assistant chat payload
 * @param  {Object} extraConfig Optional Axios request overrides (e.g., cancelToken)
 * @return {Promise}
 */
export function sendAssistantChat(submitData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/assistant/chat",
                method: "POST",
                timeout: 155000,
                data: submitData,
            },
            extraConfig
        )
    );
}

function buildAssistantStreamError(status, data, fallbackMessage, retryAfterHeader) {
    var payload = data && typeof data === "object" ? data : null;
    var message =
        payload && typeof payload.message === "string" && payload.message.trim() !== ""
            ? payload.message.trim()
            : fallbackMessage || "Assistant request failed.";
    var code = payload && typeof payload.code === "string" ? payload.code : "";
    var retryAfter = null;
    if (payload && typeof payload.retry_after !== "undefined" && payload.retry_after !== null) {
        var parsedBodyRetry = Number(payload.retry_after);
        if (isFinite(parsedBodyRetry) && parsedBodyRetry > 0) {
            retryAfter = Math.ceil(parsedBodyRetry);
        }
    } else if (retryAfterHeader !== null && typeof retryAfterHeader !== "undefined" && String(retryAfterHeader).trim() !== "") {
        var parsedHeaderRetry = Number(String(retryAfterHeader).trim());
        if (isFinite(parsedHeaderRetry) && parsedHeaderRetry > 0) {
            retryAfter = Math.ceil(parsedHeaderRetry);
        }
    }
    var err = {
        message: message,
        status: typeof status === "number" ? status : 0,
        code: code,
        response: {
            status: typeof status === "number" ? status : 0,
            data: payload,
        },
    };
    if (retryAfter !== null) {
        err.retry_after = retryAfter;
    }
    return err;
}

function resolveAssistantChatUrl() {
    var relativePath = baseUrlPath + "/system/assistant/chat";
    var explicitDefaultBase =
        request && request.defaults && typeof request.defaults.baseURL === "string"
            ? request.defaults.baseURL.trim()
            : "";
    var configuredBackendBase =
        store && store.getters
            ? sanitizeServerUrl(store.getters.user_settings_server_address_backend)
            : "";
    var resolvedBase = explicitDefaultBase !== "" ? explicitDefaultBase : configuredBackendBase;
    if (resolvedBase === "") {
        return relativePath;
    }
    return resolvedBase.replace(/\/+$/, "") + relativePath;
}

/**
 * Streams AI assistant milestone SSE events (`status`, `tool_start`, `tool_done`, `result`, `error`),
 * falling back seamlessly to `sendAssistantChat()` when browser Fetch streaming APIs are unavailable
 * or returning parsed JSON directly if the server responds with `application/json`.
 *
 * @param  {Object} submitData Assistant chat payload
 * @param  {Object} [handlers] Optional callbacks: `{ onEvent(eventName, data), onCancelReady(cancelFn) }`
 * @return {Promise<Object>}   Resolves with the final assistant JSON response envelope
 */
export function sendAssistantChatStream(submitData, handlers) {
    var h = handlers && typeof handlers === "object" ? handlers : {};
    var INACTIVITY_TIMEOUT_MS = 155000;
    var OVERALL_TIMEOUT_MS = 310000;

    if (
        typeof window === "undefined" ||
        typeof window.fetch !== "function" ||
        typeof window.ReadableStream === "undefined" ||
        typeof window.TextDecoder === "undefined"
    ) {
        var extraConfig = {};
        if (
            typeof h.onCancelReady === "function" &&
            axios &&
            axios.CancelToken &&
            typeof axios.CancelToken.source === "function"
        ) {
            var cancelSource = axios.CancelToken.source();
            extraConfig.cancelToken = cancelSource.token;
            try {
                h.onCancelReady(function () {
                    cancelSource.cancel("Cancelled by user");
                });
            } catch (cbErr) {
                // Ignore cancel registration error
            }
        }
        return sendAssistantChat(submitData, extraConfig).then(
            function (res) {
                return res && typeof res.data !== "undefined" ? res.data : res;
            },
            function (err) {
                if (axios && typeof axios.isCancel === "function" && axios.isCancel(err)) {
                    return Promise.reject({ message: "Cancelled by user", isCancelled: true });
                }
                return Promise.reject(err);
            }
        );
    }

    var fullUrl = resolveAssistantChatUrl();
    if (!isAllowedApiOrigin({ url: fullUrl })) {
        return Promise.reject(
            buildAssistantStreamError(0, { code: "disallowed_origin" }, "Disallowed backend API origin.")
        );
    }

    var headers = {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
    };
    if (store && store.getters && store.getters.auth_token) {
        headers["X-TOKEN"] = store.getters.auth_token;
    }
    if (store && store.getters && store.getters.language) {
        headers["Accept-Language"] = store.getters.language;
    }

    var bodyPayload = Object.assign({}, submitData && typeof submitData === "object" ? submitData : {}, {
        stream: true,
    });
    var serializedBody;
    try {
        serializedBody = JSON.stringify(bodyPayload);
    } catch (jsonErr) {
        return Promise.reject(
            buildAssistantStreamError(0, { code: "invalid_payload" }, "Failed to serialize assistant request payload.")
        );
    }

    return new Promise(function (resolve, reject) {
        var settled = false;
        var cancelled = false;
        var timedOut = false;
        var activeReader = null;
        var inactivityTimer = null;
        var overallTimer = null;
        var controller = typeof window.AbortController === "function" ? new window.AbortController() : null;

        function clearTimers() {
            if (inactivityTimer !== null) {
                clearTimeout(inactivityTimer);
                inactivityTimer = null;
            }
            if (overallTimer !== null) {
                clearTimeout(overallTimer);
                overallTimer = null;
            }
        }

        function abortUnderlying() {
            if (controller && typeof controller.abort === "function") {
                try {
                    controller.abort();
                } catch (e) {
                    // Ignore abort failures
                }
            }
            if (activeReader && typeof activeReader.cancel === "function") {
                try {
                    activeReader.cancel().catch(function () {});
                } catch (e2) {
                    // Ignore reader cancel failures
                }
            }
        }

        function settleResolve(val) {
            if (settled) {
                return;
            }
            settled = true;
            clearTimers();
            resolve(val);
        }

        function settleReject(err) {
            if (settled) {
                return;
            }
            settled = true;
            clearTimers();
            reject(err);
        }

        function handleTimeout() {
            if (settled) {
                return;
            }
            timedOut = true;
            abortUnderlying();
            settleReject(
                buildAssistantStreamError(
                    0,
                    { code: "ECONNABORTED" },
                    "Request timed out while waiting for the server. Please try again."
                )
            );
        }

        function resetInactivityTimer() {
            if (settled) {
                return;
            }
            if (inactivityTimer !== null) {
                clearTimeout(inactivityTimer);
            }
            inactivityTimer = setTimeout(handleTimeout, INACTIVITY_TIMEOUT_MS);
        }

        function cancelFn() {
            if (settled) {
                return;
            }
            cancelled = true;
            abortUnderlying();
            settleReject({ message: "Cancelled by user", isCancelled: true });
        }

        if (typeof h.onCancelReady === "function") {
            try {
                h.onCancelReady(cancelFn);
            } catch (hookErr) {
                // Ignore listener error
            }
        }

        resetInactivityTimer();
        overallTimer = setTimeout(handleTimeout, OVERALL_TIMEOUT_MS);

        var fetchOpts = {
            method: "POST",
            credentials: "include",
            headers: headers,
            body: serializedBody,
        };
        if (controller && controller.signal) {
            fetchOpts.signal = controller.signal;
        }

        window
            .fetch(fullUrl, fetchOpts)
            .then(function (resp) {
                if (settled) {
                    return null;
                }
                resetInactivityTimer();

                var retryAfterHeader =
                    resp.headers && typeof resp.headers.get === "function" ? resp.headers.get("Retry-After") : null;
                var contentType =
                    resp.headers && typeof resp.headers.get === "function"
                        ? String(resp.headers.get("content-type") || "").toLowerCase()
                        : "";

                if (!resp.ok) {
                    return resp.text().then(function (rawErrText) {
                        var parsedErr = null;
                        if (rawErrText) {
                            try {
                                parsedErr = JSON.parse(rawErrText);
                            } catch (parseE) {
                                parsedErr = null;
                            }
                        }
                        settleReject(
                            buildAssistantStreamError(
                                resp.status,
                                parsedErr,
                                "Request failed with status " + resp.status + ".",
                                retryAfterHeader
                            )
                        );
                        return null;
                    });
                }

                if (contentType.indexOf("application/json") !== -1) {
                    return resp.text().then(function (rawJsonText) {
                        try {
                            var parsedJson = JSON.parse(rawJsonText);
                            settleResolve(parsedJson);
                        } catch (jsonParseErr) {
                            settleReject(
                                buildAssistantStreamError(
                                    resp.status,
                                    { code: "invalid_json" },
                                    "Received malformed JSON from assistant endpoint."
                                )
                            );
                        }
                        return null;
                    });
                }

                if (contentType.indexOf("text/event-stream") === -1 || !resp.body || typeof resp.body.getReader !== "function") {
                    return resp.text().then(function (rawFallback) {
                        try {
                            var parsedFallback = JSON.parse(rawFallback);
                            settleResolve(parsedFallback);
                        } catch (fbErr) {
                            settleReject(
                                buildAssistantStreamError(
                                    resp.status,
                                    { code: "unexpected_response" },
                                    "Unexpected response format from assistant endpoint."
                                )
                            );
                        }
                        return null;
                    });
                }

                activeReader = resp.body.getReader();
                var decoder = new window.TextDecoder("utf-8");
                var buffer = "";
                var finalEventHandled = false;

                function processFrame(rawFrame) {
                    if (settled || !rawFrame) {
                        return;
                    }
                    var lines = rawFrame.split(/\r?\n/);
                    var eventName = "message";
                    var dataLines = [];
                    for (var i = 0; i < lines.length; i++) {
                        var line = lines[i];
                        if (line === "" || line.charAt(0) === ":") {
                            continue;
                        }
                        var colonIdx = line.indexOf(":");
                        var field = colonIdx === -1 ? line : line.slice(0, colonIdx);
                        var val = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
                        if (val.charAt(0) === " ") {
                            val = val.slice(1);
                        }
                        if (field === "event") {
                            eventName = val.trim() || "message";
                        } else if (field === "data") {
                            dataLines.push(val);
                        }
                    }
                    if (dataLines.length === 0) {
                        return;
                    }
                    var dataStr = dataLines.join("\n");
                    var parsed = null;
                    try {
                        parsed = JSON.parse(dataStr);
                    } catch (frameParseErr) {
                        if (eventName === "error") {
                            parsed = { message: dataStr };
                        } else {
                            return;
                        }
                    }
                    if (typeof h.onEvent === "function") {
                        try {
                            h.onEvent(eventName, parsed);
                        } catch (evErr) {
                            // Isolate caller event handler errors
                        }
                    }
                    if (eventName === "result") {
                        finalEventHandled = true;
                        settleResolve(parsed);
                    } else if (eventName === "error") {
                        finalEventHandled = true;
                        var errStatus = parsed && typeof parsed.status === "number" ? parsed.status : 0;
                        settleReject(
                            buildAssistantStreamError(
                                errStatus,
                                parsed,
                                "Assistant failed while processing the request."
                            )
                        );
                    }
                }

                function pump() {
                    if (settled) {
                        return null;
                    }
                    return activeReader.read().then(function (step) {
                        if (settled) {
                            return null;
                        }
                        var hasBytes = Boolean(step && step.value && step.value.byteLength > 0);
                        if (hasBytes) {
                            resetInactivityTimer();
                            buffer += decoder.decode(step.value, { stream: !step.done });
                        } else if (step && step.done) {
                            buffer += decoder.decode();
                        }

                        var frames = buffer.split(/\r?\n\r?\n/);
                        buffer = frames.length > 0 ? frames.pop() : "";
                        for (var f = 0; f < frames.length && !settled; f++) {
                            processFrame(frames[f]);
                        }

                        if (settled) {
                            if (finalEventHandled) {
                                if (activeReader && typeof activeReader.cancel === "function") {
                                    try {
                                        activeReader.cancel().catch(function () {});
                                    } catch (cancelErr) {
                                        // Ignore reader cancel failures
                                    }
                                }
                            } else {
                                abortUnderlying();
                            }
                            return null;
                        }

                        if (step && step.done) {
                            if (buffer.trim() !== "") {
                                processFrame(buffer);
                                buffer = "";
                            }
                            if (!settled && !finalEventHandled) {
                                if (cancelled) {
                                    settleReject({ message: "Cancelled by user", isCancelled: true });
                                } else if (timedOut) {
                                    handleTimeout();
                                } else {
                                    settleReject(
                                        buildAssistantStreamError(
                                            0,
                                            { code: "stream_interrupted" },
                                            "Connection interrupted before the assistant finished responding."
                                        )
                                    );
                                }
                            }
                            return null;
                        }

                        return pump();
                    });
                }

                return pump();
            })
            .catch(function (err) {
                if (settled) {
                    return;
                }
                if (cancelled || (err && err.name === "AbortError" && !timedOut)) {
                    settleReject({ message: "Cancelled by user", isCancelled: true });
                    return;
                }
                if (timedOut) {
                    handleTimeout();
                    return;
                }
                settleReject(
                    buildAssistantStreamError(
                        0,
                        { code: "network_error" },
                        (err && typeof err.message === "string" && err.message) ||
                            "Unable to reach the server. Please check your connection and try again."
                    )
                );
            });
    });
}

/**
 * Resets a scoped AI assistant session thread on the backend.
 * @param  {string} threadId    Client conversation thread identifier
 * @param  {Object} extraConfig Optional Axios request overrides
 * @return {Promise}
 */
export function resetAssistantSession(threadId, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/assistant/session/reset",
                method: "POST",
                data: { thread_id: threadId },
            },
            extraConfig
        )
    );
}

/**
 * Initiates a system update by sending a POST request to the system update endpoint.
 * This function calls the backend API to perform operations such as pulling the latest
 * changes for the project's frontend and backend from their respective git repositories
 * and rebuilding the frontend if necessary.
 *
 * @returns {Promise} A Promise that resolves to the response of the system update request.
 */
export function systemUpdate(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/update",
                method: "POST",
            },
            extraConfig
        )
    );
}

export function rotatePersonalRecoveryKey(data, extraConfig) {
    var payload = {};
    var config = extraConfig;
    if (data && typeof data === "object") {
        var looksLikeAxiosConfig =
            typeof extraConfig === "undefined" &&
            !Object.prototype.hasOwnProperty.call(data, "current_password") &&
            (typeof data.cancelToken !== "undefined" ||
                typeof data.timeout !== "undefined" ||
                typeof data.headers !== "undefined" ||
                typeof data.silentError !== "undefined" ||
                typeof data.params !== "undefined");
        if (looksLikeAxiosConfig) {
            config = data;
        } else {
            payload = data;
        }
    }
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/rotate-recovery-key",
                method: "POST",
                data: payload,
            },
            config
        )
    );
}

// =========================================================================
// Global Administration Center API (/backend/admin/*)
// =========================================================================

export function adminFetchOverview(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/overview",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminFetchSystemHealth(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/system/health",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminFetchAuditLogs(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/audit-logs",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminFetchUsers(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminFetchUserDossier(uid, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users/" + encodeURIComponent(uid),
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminCreateUser(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users/create",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminUpdateUser(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users/update",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminResetUserPassword(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users/reset-password",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminDeleteUser(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/users/delete",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminRevokeSessions(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/sessions/revoke",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminFetchInvites(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/invites",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminCreateInvite(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/invites/create",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminUpdateInviteOrSettings(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/invites/update",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminFetchQueues(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/queues",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminInspectQueue(queueId, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/queues/" + encodeURIComponent(queueId) + "/inspect",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminQueueAction(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/queues/action",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminFetchFiles(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/files",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminPreviewFile(fileId, params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/files/" + encodeURIComponent(fileId) + "/preview",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminDeleteFiles(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/files/delete",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminFetchPackages(params, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/packages",
                method: "GET",
                params: params || {},
            },
            extraConfig
        )
    );
}

export function adminUpdatePackages(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/packages/update",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminFetchPublicDatasets(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/public-datasets",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function adminSavePublicDataset(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/public-datasets/save",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function adminSyncDefaultPublicDatasets(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/public-datasets/sync-defaults",
                method: "POST",
                data: payload || { refresh_metadata: true },
            },
            extraConfig
        )
    );
}

export function adminDeletePublicDataset(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/admin/public-datasets/delete",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function fetchUserApiKeys(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/api-keys",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function createUserApiKey(payload, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/api-keys/create",
                method: "POST",
                data: payload || {},
            },
            extraConfig
        )
    );
}

export function revealUserApiKey(keyId, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/api-keys/" + encodeURIComponent(String(keyId)) + "/reveal",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function deleteUserApiKey(keyId, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/api-keys/delete",
                method: "POST",
                data: { id: keyId },
            },
            extraConfig
        )
    );
}

export function systemReady(newBaseURL, options) {
    var opts = options || {};
    var timeoutMs = typeof opts.timeoutMs === "number" && opts.timeoutMs > 0 ? opts.timeoutMs : 5000;
    var trimmedBase = typeof newBaseURL === "string" ? newBaseURL.trim().replace(/\/+$/, "") : "";
    var targetUrl = trimmedBase + baseUrlPath + "/system/ready";

    var fallbackResult = function (overrides) {
        return Object.assign(
            {
                ready: false,
                httpStatus: 0,
                stage: "connecting",
                label: "Waiting for PANDORA backend service...",
                services: null,
                workers: null,
                networkError: false,
                aborted: false,
            },
            overrides
        );
    };

    if (typeof fetch !== "function") {
        return systemConfigure(trimmedBase, { timeout: timeoutMs })
            .then(function (response) {
                var ok = Boolean(response && response.data && response.data.success === true);
                return fallbackResult({
                    ready: ok,
                    httpStatus: ok ? 200 : 503,
                    stage: ok ? "ready" : "starting",
                    label: ok ? "All core services are ready." : "Initializing PANDORA services...",
                });
            })
            .catch(function () {
                return fallbackResult({ networkError: true });
            });
    }

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var didTimeout = false;
    var didExternalAbort = false;
    var timerId = null;

    if (controller) {
        timerId = setTimeout(function () {
            didTimeout = true;
            controller.abort();
        }, timeoutMs);
        if (typeof opts.onCancel === "function") {
            opts.onCancel(function () {
                didExternalAbort = true;
                if (timerId !== null) {
                    clearTimeout(timerId);
                    timerId = null;
                }
                controller.abort();
            });
        }
    }

    return fetch(targetUrl, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: {
            Accept: "application/json",
        },
        signal: controller ? controller.signal : undefined,
    })
        .then(function (res) {
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
            return res
                .text()
                .then(function (bodyText) {
                    var data = null;
                    if (bodyText) {
                        try {
                            data = JSON.parse(bodyText);
                        } catch (e) {
                            data = null;
                        }
                    }
                    var isReady = Boolean(res.ok && data && data.ready === true);
                    return fallbackResult({
                        ready: isReady,
                        httpStatus: res.status,
                        stage: data && typeof data.stage === "string" ? data.stage : isReady ? "ready" : "connecting",
                        label:
                            data && typeof data.label === "string"
                                ? data.label
                                : isReady
                                ? "All core services are ready."
                                : "Waiting for PANDORA backend service...",
                        services: data && data.services && typeof data.services === "object" ? data.services : null,
                        workers: data && data.workers && typeof data.workers === "object" ? data.workers : null,
                        networkError: false,
                        aborted: false,
                    });
                });
        })
        .catch(function () {
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
            if (didExternalAbort && !didTimeout) {
                return fallbackResult({ aborted: true });
            }
            return fallbackResult({ networkError: true });
        });
}

export function fetchOpenApiSpec(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/api/openapi.json",
                method: "GET",
            },
            extraConfig
        )
    );
}
