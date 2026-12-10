var DEFAULT_READY_PATH = "/backend/system/ready";

/**
 * Unauthenticated raw fetch() probe against GET /backend/system/ready.
 * Kept separate from @/utils/request so background polling never triggers
 * Axios error interceptors or circular module imports.
 */
export function fetchSystemReadiness(newBaseURL, options) {
    var opts = options || {};
    var timeoutMs = typeof opts.timeoutMs === "number" && opts.timeoutMs > 0 ? opts.timeoutMs : 5000;
    var trimmedBase = typeof newBaseURL === "string" ? newBaseURL.trim().replace(/\/+$/, "") : "";
    var targetUrl = trimmedBase + DEFAULT_READY_PATH;

    var buildResult = function (overrides) {
        return Object.assign(
            {
                ready: false,
                httpStatus: 0,
                stage: "connecting",
                label: "Waiting for PANDORA backend service...",
                needsSetup: false,
                services: null,
                workers: null,
                networkError: false,
                aborted: false,
            },
            overrides
        );
    };

    if (typeof fetch !== "function") {
        return Promise.resolve(buildResult({ networkError: true }));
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
            return res.text().then(function (bodyText) {
                var data = null;
                if (bodyText) {
                    try {
                        data = JSON.parse(bodyText);
                    } catch (e) {
                        data = null;
                    }
                }
                var isReady = Boolean(res.ok && data && data.ready === true);
                return buildResult({
                    ready: isReady,
                    httpStatus: res.status,
                    stage: data && typeof data.stage === "string" ? data.stage : isReady ? "ready" : "connecting",
                    label:
                        data && typeof data.label === "string"
                            ? data.label
                            : isReady
                            ? "All core services are ready."
                            : "Waiting for PANDORA backend service...",
                    needsSetup: Boolean(data && data.needs_setup === true),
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
                return buildResult({ aborted: true });
            }
            return buildResult({ networkError: true });
        });
}
