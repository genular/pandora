/*
 * @Author: LogIN-
 * @Date:   2019-01-22 10:26:55
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2021-02-04 15:01:13
 */
import request from "@/utils/request";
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
 * Moves file from temporary directory to users upload directory
 * @return {object}            JSON decoded API response object
 */
export function uploadTempToWorkspace(local_file_path, new_file_name, extraConfig) {
    const encodedFilePath = encodeStringBase64(local_file_path);
    const encodedFileName = encodeStringBase64(new_file_name);

    return request(
        Object.assign(
            {
                url: `${baseUrlPath}/system/filesystem/local-upload/${encodedFilePath}/${encodedFileName}`,
                method: "GET",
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
    const data = {
        submitData: encodeURIComponent(window.btoa(encodeURIComponent(JSON.stringify(submitData)))),
    };

    return request(
        Object.assign(
            {
                url: baseUrlPath + "/system/pandora/pre-analysis",
                method: "POST",
                data,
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
 * Initiates a system update by sending a GET request to the system update endpoint.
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
                method: "GET",
            },
            extraConfig
        )
    );
}

export function rotatePersonalRecoveryKey(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/user/rotate-recovery-key",
                method: "POST",
                data: {},
            },
            extraConfig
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
