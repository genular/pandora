/*
 * Shared "Clone & Tweak" workflow helper for re-running or fixing an existing
 * supervised-learning queue task in Predictive Setup.
 *
 * Strictly Babel 6 / Webpack 4 ES5-safe (no optional chaining, nullish coalescing,
 * object spread, or Promise.prototype.finally).
 */

import { Message } from "element-ui";
import { fetchQueueConfig } from "@/api/backend";
import { tKey } from "@/utils/i18n";
import { extractStructuredError } from "@/utils/errorRecovery";

function parsePositiveId(val) {
    if (typeof val === "number") {
        return isFinite(val) && val > 0 && Math.floor(val) === val ? val : 0;
    }
    if (typeof val === "string") {
        var trimmed = val.trim();
        if (/^\d+$/.test(trimmed)) {
            var num = parseInt(trimmed, 10);
            return isFinite(num) && num > 0 ? num : 0;
        }
    }
    return 0;
}

function buildSelectedFileRecord(sourceFile) {
    if (!sourceFile || typeof sourceFile !== "object") {
        return null;
    }
    var id = parsePositiveId(
        typeof sourceFile.id !== "undefined"
            ? sourceFile.id
            : typeof sourceFile.file_id !== "undefined"
            ? sourceFile.file_id
            : sourceFile.fileId
    );
    if (id <= 0) {
        return null;
    }
    var itemType = parseInt(sourceFile.item_type, 10) || 1;
    if (itemType === 3) {
        return null;
    }
    var rawExt = typeof sourceFile.extension === "string" ? sourceFile.extension : "";
    var cleanExt = rawExt.replace(/^\./, "") || "csv";
    var baseLabel =
        typeof sourceFile.basename === "string" && sourceFile.basename.trim() !== ""
            ? sourceFile.basename.trim()
            : typeof sourceFile.display_filename === "string" && sourceFile.display_filename.trim() !== ""
            ? sourceFile.display_filename.trim()
            : typeof sourceFile.filename === "string" && sourceFile.filename.trim() !== ""
            ? sourceFile.filename.trim()
            : "dataset_" + String(id);
    var dotExt = "." + cleanExt;
    var fullName =
        baseLabel.toLowerCase().slice(-dotExt.length) === dotExt.toLowerCase()
            ? baseLabel
            : baseLabel + dotExt;

    return {
        id: id,
        basename: fullName,
        extension: cleanExt,
        item_type: itemType,
    };
}

function notifyUser(messageFn, silent, type, text) {
    if (silent || !text) {
        return;
    }
    var fn = typeof messageFn === "function" ? messageFn : Message;
    if (typeof fn === "function") {
        fn({
            type: type || "info",
            message: text,
            duration: type === "error" || type === "warning" ? 6000 : 4000,
        });
    }
}

function navigateToPredictiveSetup(router, queueId) {
    if (!router || typeof router.push !== "function") {
        return;
    }
    try {
        var nav = router.push({
            path: "/apps/supervised-learning/start-analysis",
            query: {
                cloneQueue: String(queueId),
            },
        });
        if (nav && typeof nav.catch === "function") {
            nav.catch(function (err) {
                if (
                    err &&
                    (err.name === "NavigationDuplicated" ||
                        (err.message && err.message.indexOf("Redirected when going from") !== -1) ||
                        (err.message && err.message.indexOf("redundant navigation") !== -1))
                ) {
                    return;
                }
            });
        }
    } catch (e) {
        // Ignore router navigation exceptions
    }
}

export function cloneAndTweakQueue(options) {
    var opts = options && typeof options === "object" ? options : {};
    var rawQueueId = typeof opts.queueID !== "undefined" ? opts.queueID : opts.queueId;
    var resolvedQueueId = parsePositiveId(rawQueueId);
    var router = opts.router || null;
    var store = opts.store || null;
    var messageFn = opts.message || null;
    var fixPatch = opts.fixPatch && typeof opts.fixPatch === "object" ? opts.fixPatch : null;
    var fixSummary = typeof opts.fixSummary === "string" ? opts.fixSummary.trim() : "";
    var silent = Boolean(opts.silent);

    if (resolvedQueueId <= 0) {
        var invalidErr = new Error(tKey("utils.clone_queue.invalid_queue"));
        notifyUser(messageFn, silent, "error", invalidErr.message);
        return Promise.resolve({ ok: false, error: invalidErr });
    }

    return fetchQueueConfig(resolvedQueueId, { silentError: true })
        .then(function (response) {
            var body = response && response.data && typeof response.data === "object" ? response.data : null;
            if (!body || body.success !== true) {
                var extractedFail = extractStructuredError({ response: response });
                var failMsg =
                    !extractedFail.isGenericHttpMessage && extractedFail.message
                        ? extractedFail.message
                        : tKey("utils.clone_queue.load_failed", { id: resolvedQueueId });
                var respErr = new Error(failMsg);
                respErr.response = response;
                notifyUser(messageFn, silent, "error", failMsg);
                return { ok: false, error: respErr };
            }

            var rawConfig =
                body.message && typeof body.message === "object"
                    ? body.message
                    : body.config && typeof body.config === "object"
                    ? body.config
                    : body.data && typeof body.data === "object"
                    ? body.data
                    : null;

            if (!rawConfig) {
                var emptyMsg = tKey("utils.clone_queue.load_failed", { id: resolvedQueueId });
                var emptyErr = new Error(emptyMsg);
                notifyUser(messageFn, silent, "error", emptyMsg);
                return { ok: false, error: emptyErr };
            }

            var clonePayload = Object.assign({}, rawConfig, {
                queueID: resolvedQueueId,
                queueId: resolvedQueueId,
                requestedAt: Date.now(),
            });

            var rawSourceFile =
                clonePayload.sourceFile && typeof clonePayload.sourceFile === "object"
                    ? clonePayload.sourceFile
                    : clonePayload.source_file && typeof clonePayload.source_file === "object"
                    ? clonePayload.source_file
                    : null;
            if (rawSourceFile && !clonePayload.sourceFile) {
                clonePayload.sourceFile = rawSourceFile;
            }

            var hasPatch = Boolean(fixPatch && Object.keys(fixPatch).length > 0);
            var resolvedFixSummary = fixSummary || (fixPatch && typeof fixPatch.summary === "string" ? fixPatch.summary.trim() : "");
            if (hasPatch || resolvedFixSummary !== "") {
                clonePayload.suggestedFix = Object.assign(
                    {},
                    hasPatch ? fixPatch : {},
                    resolvedFixSummary !== "" ? { summary: resolvedFixSummary } : {}
                );
            }

            var sourceExists = Boolean(rawSourceFile && rawSourceFile.exists === true);
            var fileRec = sourceExists ? buildSelectedFileRecord(rawSourceFile) : null;

            var dispatchTasks = [];
            if (store && typeof store.dispatch === "function") {
                dispatchTasks.push(Promise.resolve(store.dispatch("setPendingCloneAnalysisConfig", clonePayload)));
                if (sourceExists && fileRec) {
                    dispatchTasks.push(Promise.resolve(store.dispatch("setSelectedFiles", [fileRec])));
                }
            }

            return Promise.all(dispatchTasks).then(function () {
                navigateToPredictiveSetup(router, resolvedQueueId);
                if (!sourceExists || !fileRec) {
                    notifyUser(
                        messageFn,
                        silent,
                        "warning",
                        tKey("utils.clone_queue.source_missing_notice", { id: resolvedQueueId })
                    );
                } else if (resolvedFixSummary !== "") {
                    notifyUser(
                        messageFn,
                        silent,
                        "success",
                        tKey("utils.clone_queue.loaded_with_fix", {
                            id: resolvedQueueId,
                            fix: resolvedFixSummary,
                        })
                    );
                } else {
                    notifyUser(
                        messageFn,
                        silent,
                        "success",
                        tKey("utils.clone_queue.loaded", { id: resolvedQueueId })
                    );
                }
                return { ok: true, config: clonePayload };
            });
        })
        .catch(function (error) {
            var extracted = extractStructuredError(error);
            var errMsg =
                !extracted.isGenericHttpMessage && extracted.message
                    ? extracted.message
                    : tKey("utils.clone_queue.load_failed", { id: resolvedQueueId });
            notifyUser(messageFn, silent, "error", errMsg);
            return { ok: false, error: error };
        });
}
