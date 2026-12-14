/*
 * @Author: LogIN-
 * @Date:   2018-10-31 11:23:36
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2026-12-10 07:38:00
 */
import Vue from "vue";
import VueI18n from "vue-i18n";
import estore from "@/utils/storage/settings";

import elementEnLocale from "element-ui/lib/locale/lang/en";
import sourceTranslations from "@/translations/files/translations.json";

Vue.use(VueI18n);

/**
 * Use the canonical compiled English source (`translations.json`) directly so
 * newly added or refined source strings render immediately in English — and
 * serve as `fallbackLocale` for every partially translated locale — without
 * duplicating `translated/en.json` inside `main.js` or editing Crowdin files.
 */
const i18n = new VueI18n({
	locale: estore.get("main-language") || "en",
	fallbackLocale: "en",
	silentFallbackWarn: process.env.NODE_ENV === "production",
	messages: {
		en: Object.assign({}, sourceTranslations, elementEnLocale),
	},
});

export default i18n;
