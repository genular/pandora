/**
 * This function translates sidebar components from router.meta.title key located in src/app/router/index.js
 * This translations are also used in breadcrumb and tag boxes
 * @param  string title [description]
 * @return string       [description]
 */
export function generateRouteTitle(title) {
	var key = "sidebar." + title;
	if (this && typeof this.$te === "function" && this.$te(key)) {
		return this.$t(key);
	}
	const translatedTitle = this && typeof this.$t === "function" ? this.$t(key) : "";
	if (translatedTitle && translatedTitle !== key) {
		return translatedTitle;
	}
	return title ? String(title).charAt(0).toUpperCase() + String(title).slice(1) : "";
}