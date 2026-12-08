/*
 * @Author: LogIN-
 * @Date:   2019-01-23 15:04:44
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2019-04-03 09:55:51
 */

import htmlentities from "@/utils/3rdparty/htmlentities";

function sanitizeUrl(url) {
	if (typeof url !== "string") {
		return "#";
	}
	var trimmed = url.trim();
	if (/^(https?:\/\/|\/)/i.test(trimmed)) {
		return htmlentities(trimmed, "ENT_QUOTES");
	}
	return "#";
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

	items.forEach(function (item) {
		if (!item) {
			return;
		}
		var safeUrl = sanitizeUrl(item["download_url"]);
		var safeFilename = htmlentities(String(item["filename"] || "download"), "ENT_QUOTES");

		template += '<span class="download_link">';
		template +=
			'<a class="alert_download_item" href="' +
			safeUrl +
			'" target="_blank" rel="noopener noreferrer" title="' +
			safeFilename +
			'">' +
			safeFilename +
			"</a>";
		if (typeof item["local_download_url"] !== "undefined" && item["local_download_url"]) {
			var safeLocalUrl = sanitizeUrl(item["local_download_url"]);
			template +=
				'<a class="alert_download_item_local" href="' +
				safeLocalUrl +
				'" title="Send to Workspace" target="_blank" rel="noopener noreferrer"><i class="el-icon-s-promotion"></i></a>';
		}

		template += "</span>";
	});

	return template;
}
