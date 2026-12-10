/*
 * @Author: LogIN-
 * @Date:   2019-01-23 15:04:44
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2019-04-03 09:55:51
 */

import { Notification } from "element-ui";
import htmlentities from "@/utils/3rdparty/htmlentities";
import request from "@/utils/request";
import {
	extractBlobErrorMessage,
	getHeaderValue,
	resolveDownloadFilename,
	sanitizeHtml,
	triggerBlobDownload,
} from "@/utils/sanitize";
import { tKey } from "@/utils/i18n";

var AUTH_DOWNLOAD_PATH_MARKERS = [
	"/backend/system/filesystem/fetch-download/",
	"/backend/system/filesystem/local-upload/",
	"/plots/general/download-saved-object",
];

var delegatedListenerAttached = false;

function normalizeSafeUrl(url) {
	if (typeof url !== "string") {
		return "";
	}
	var trimmed = url.trim();
	if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) {
		return "";
	}
	// Reject protocol-relative URLs (//... or /\...)
	if (trimmed.indexOf("//") === 0 || trimmed.indexOf("/\\") === 0) {
		return "";
	}
	if (/^\/[^/\\]/.test(trimmed) || trimmed === "/") {
		return trimmed;
	}
	if (/^https?:\/\//i.test(trimmed)) {
		try {
			var parsed = new URL(trimmed);
			if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname) {
				return trimmed;
			}
		} catch (e) {
			return "";
		}
	}
	return "";
}

function stripLegacyQueryToken(rawUrl) {
	var qIdx = rawUrl.indexOf("?");
	if (qIdx === -1) {
		return rawUrl;
	}
	var base = rawUrl.slice(0, qIdx);
	var query = rawUrl.slice(qIdx + 1);
	var hash = "";
	var hashIdx = query.indexOf("#");
	if (hashIdx !== -1) {
		hash = query.slice(hashIdx);
		query = query.slice(0, hashIdx);
	}
	var parts = query.split("&");
	var kept = [];
	for (var i = 0; i < parts.length; i++) {
		var part = parts[i];
		if (!part) {
			continue;
		}
		var eqIdx = part.indexOf("=");
		var key = (eqIdx !== -1 ? part.slice(0, eqIdx) : part).toLowerCase();
		if (key === "http_x_token" || key === "x-token") {
			continue;
		}
		kept.push(part);
	}
	return base + (kept.length > 0 ? "?" + kept.join("&") : "") + hash;
}

function isAuthenticatedDownloadUrl(normalizedUrl) {
	if (!normalizedUrl) {
		return false;
	}
	var pathOnly = normalizedUrl;
	try {
		if (/^https?:\/\//i.test(normalizedUrl)) {
			pathOnly = new URL(normalizedUrl).pathname || "";
		}
	} catch (e) {
		return false;
	}
	for (var i = 0; i < AUTH_DOWNLOAD_PATH_MARKERS.length; i++) {
		if (pathOnly.indexOf(AUTH_DOWNLOAD_PATH_MARKERS[i]) !== -1) {
			return true;
		}
	}
	return false;
}

export function sanitizeUrl(url) {
	var normalized = normalizeSafeUrl(url);
	if (!normalized) {
		return "#";
	}
	return htmlentities(normalized, "ENT_QUOTES");
}

function readBlobAsText(blob) {
	return new Promise(function (resolve, reject) {
		if (typeof FileReader === "undefined") {
			reject(new Error(tKey("utils.core.download.filereader_unavailable")));
			return;
		}
		var reader = new FileReader();
		reader.onload = function () {
			resolve(typeof reader.result === "string" ? reader.result : "");
		};
		reader.onerror = function () {
			reject(new Error(tKey("utils.core.download.read_payload_failed")));
		};
		reader.readAsText(blob);
	});
}

/**
 * Download an authenticated backend/plots file as a Blob so X-Token is transmitted strictly via header.
 * @param  {string} url
 * @param  {string} [filename]
 * @return {Promise}
 */
export function downloadBackendFile(url, filename) {
	var normalized = normalizeSafeUrl(url);
	if (!normalized) {
		var invalidErr = new Error(tKey("utils.core.download.invalid_url"));
		Notification.error({
			title: tKey("utils.core.download.failed_title"),
			message: invalidErr.message,
			duration: 5000,
		});
		return Promise.reject(invalidErr);
	}
	var requestUrl = stripLegacyQueryToken(normalized);
	return request({
		url: requestUrl,
		method: "get",
		responseType: "blob",
		timeout: 300000,
	})
		.then(function (response) {
			var headers = response && response.headers ? response.headers : {};
			var contentType = getHeaderValue(headers, "content-type").toLowerCase();
			var disposition = getHeaderValue(headers, "content-disposition").toLowerCase();
			var isAttachment = disposition.indexOf("attachment") !== -1;
			var blob =
				typeof Blob !== "undefined" && response.data instanceof Blob
					? response.data
					: new Blob([response.data], { type: contentType || "application/octet-stream" });

			if (!isAttachment && contentType.indexOf("application/json") !== -1) {
				return readBlobAsText(blob).then(function (text) {
					var parsed = null;
					try {
						parsed = JSON.parse(text);
					} catch (e) {
						// Treat malformed JSON as downloadable file fallback
					}
					if (parsed && typeof parsed === "object" && Object.prototype.hasOwnProperty.call(parsed, "success")) {
						if (parsed.success === true) {
							var okMsg =
								parsed.message && typeof parsed.message === "string"
									? parsed.message
									: parsed.message && parsed.message.display_filename
										? tKey("utils.core.download.saved_to_workspace", { filename: parsed.message.display_filename })
										: tKey("utils.core.download.action_completed");
							Notification.success({
								title: tKey("globals.common.success"),
								message: okMsg,
								duration: 5000,
							});
							return parsed;
						}
						var errMsg =
							typeof parsed.message === "string" && parsed.message
								? parsed.message
								: tKey("utils.core.download.request_failed");
						Notification.error({
							title: tKey("utils.core.download.failed_title"),
							message: errMsg,
							duration: 5000,
						});
						return Promise.reject(new Error(errMsg));
					}
					var fallbackJsonName = resolveDownloadFilename(filename, headers, "download.json");
					triggerBlobDownload(blob, fallbackJsonName);
					return { filename: fallbackJsonName, size: blob.size };
				});
			}

			var resolvedName = resolveDownloadFilename(filename, headers, "download");
			if (!triggerBlobDownload(blob, resolvedName)) {
				throw new Error(tKey("utils.core.download.browser_init_failed"));
			}
			return { filename: resolvedName, size: blob.size };
		})
		.catch(function (error) {
			var status = error && error.response ? error.response.status : 0;
			return extractBlobErrorMessage(error, tKey("utils.core.download.generic_failed")).then(function (msg) {
				if (status !== 401) {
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

function findAuthDownloadAnchor(target) {
	var node = target;
	while (node && node !== document) {
		if (node.nodeType === 1 && String(node.tagName).toUpperCase() === "A" && node.getAttribute("data-auth-download") === "1") {
			return node;
		}
		node = node.parentNode;
	}
	return null;
}

/**
 * Attach a single delegated document click listener for authenticated links produced by downloadItemsTemplate().
 */
export function initAuthenticatedDownloadHandler() {
	if (delegatedListenerAttached || typeof document === "undefined") {
		return;
	}
	delegatedListenerAttached = true;
	document.addEventListener(
		"click",
		function (event) {
			var anchor = findAuthDownloadAnchor(event && event.target ? event.target : null);
			if (!anchor) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			if (anchor.getAttribute("data-downloading") === "1") {
				return;
			}
			var workspaceHash = anchor.getAttribute("data-workspace-upload-hash") || "";
			var rawUrl = anchor.getAttribute("data-download-url") || "";
			var filename = anchor.getAttribute("data-download-filename") || "";
			if (!workspaceHash && !rawUrl) {
				return;
			}
			anchor.setAttribute("data-downloading", "1");
			anchor.style.opacity = "0.6";
			anchor.style.pointerEvents = "none";
			var actionPromise;
			if (workspaceHash) {
				actionPromise = request({
					url: "/backend/system/filesystem/local-upload",
					method: "POST",
					data: {
						objectHash: workspaceHash,
						fileName: filename || "dataset.csv",
					},
					timeout: 120000,
				})
					.then(function (response) {
						var data = response && response.data ? response.data : null;
						if (data && data.success === true) {
							var savedName =
								data.message && data.message.display_filename
									? data.message.display_filename
									: filename || tKey("utils.core.download.default_file_label");
							Notification.success({
								title: tKey("utils.core.download.saved_to_workspace_title"),
								message: tKey("utils.core.download.saved_to_workspace", { filename: savedName }),
								duration: 5000,
							});
							return data;
						}
						var errText =
							data && Array.isArray(data.message) && data.message.length > 0
								? String(data.message.join(", "))
								: data && typeof data.message === "string" && data.message
									? data.message
									: tKey("utils.core.download.save_failed");
						Notification.error({
							title: tKey("utils.core.download.save_failed_title"),
							message: errText,
							duration: 5000,
						});
					})
					.catch(function (error) {
						var status = error && error.response ? error.response.status : 0;
						if (status !== 401) {
							Notification.error({
								title: tKey("utils.core.download.save_failed_title"),
								message:
									status === 404
										? tKey("utils.core.download.export_expired")
										: tKey("utils.core.download.save_failed"),
								duration: 5000,
							});
						}
					});
			} else {
				actionPromise = downloadBackendFile(rawUrl, filename).catch(function () {
					// User-facing notification already emitted by downloadBackendFile
				});
			}
			actionPromise.then(function () {
				anchor.removeAttribute("data-downloading");
				anchor.style.opacity = "";
				anchor.style.pointerEvents = "";
			});
		},
		true
	);
}

/**
 * [downloadItemsTemplate description]
 * @param  {array} items Array containing URLS to download files
 * @return {string}
 */
export function downloadItemsTemplate(items) {
	var template = "";
	if (!Array.isArray(items)) {
		return template;
	}
	initAuthenticatedDownloadHandler();

	items.forEach(function (item) {
		if (!item) {
			return;
		}
		var rawFilename = String(item["filename"] || "download");
		var safeFilename = htmlentities(rawFilename, "ENT_QUOTES");
		var normalizedUrl = normalizeSafeUrl(item["download_url"]);
		var isAuthPrimary = isAuthenticatedDownloadUrl(normalizedUrl);
		var safeUrl = normalizedUrl ? htmlentities(isAuthPrimary ? stripLegacyQueryToken(normalizedUrl) : normalizedUrl, "ENT_QUOTES") : "#";

		template += '<span class="download_link">';
		if (isAuthPrimary) {
			template +=
				'<a class="alert_download_item" href="#" role="button" data-auth-download="1" data-download-url="' +
				safeUrl +
				'" data-download-filename="' +
				safeFilename +
				'" title="' +
				safeFilename +
				'">' +
				safeFilename +
				"</a>";
		} else {
			template +=
				'<a class="alert_download_item" href="' +
				safeUrl +
				'" target="_blank" rel="noopener noreferrer" title="' +
				safeFilename +
				'">' +
				safeFilename +
				"</a>";
		}
		var rawObjectHash = typeof item["objectHash"] === "string" ? item["objectHash"].trim() : "";
		var safeSendTitle = htmlentities(tKey("utils.core.download.send_to_workspace"), "ENT_QUOTES");
		if (rawObjectHash) {
			template +=
				'<a class="alert_download_item_local" href="#" role="button" data-auth-download="1" data-workspace-upload-hash="' +
				htmlentities(rawObjectHash, "ENT_QUOTES") +
				'" data-download-filename="' +
				safeFilename +
				'" title="' +
				safeSendTitle +
				'"><i class="el-icon-s-promotion"></i></a>';
		} else if (typeof item["local_download_url"] !== "undefined" && item["local_download_url"] && item["local_download_url"] !== item["download_url"]) {
			var normalizedLocalUrl = normalizeSafeUrl(item["local_download_url"]);
			var isAuthLocal = isAuthenticatedDownloadUrl(normalizedLocalUrl) || (normalizedLocalUrl && normalizedLocalUrl.indexOf("/backend/") !== -1);
			var safeLocalUrl = normalizedLocalUrl
				? htmlentities(isAuthLocal ? stripLegacyQueryToken(normalizedLocalUrl) : normalizedLocalUrl, "ENT_QUOTES")
				: "#";
			if (isAuthLocal) {
				template +=
					'<a class="alert_download_item_local" href="#" role="button" data-auth-download="1" data-download-url="' +
					safeLocalUrl +
					'" data-download-filename="' +
					safeFilename +
					'" title="' +
					safeSendTitle +
					'"><i class="el-icon-s-promotion"></i></a>';
			} else {
				template +=
					'<a class="alert_download_item_local" href="' +
					safeLocalUrl +
					'" title="' +
					safeSendTitle +
					'" target="_blank" rel="noopener noreferrer"><i class="el-icon-s-promotion"></i></a>';
			}
		}

		template += "</span>";
	});

	return sanitizeHtml(template, {
		ADD_ATTR: ["target", "rel", "role", "title", "data-auth-download", "data-download-url", "data-download-filename", "data-workspace-upload-hash"],
	});
}
