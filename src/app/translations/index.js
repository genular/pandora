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
import translatedEn from "@/translations/files/translated/en.json";

Vue.use(VueI18n);

/**
 * Layer canonical compiled English source keys (`translations.json`) over the
 * Crowdin-synced `translated/en.json` file so newly added or refined source
 * strings render immediately in English — and serve as `fallbackLocale` for
 * every partially translated locale — without ever editing Crowdin-managed
 * files under `src/app/translations/files/translated/`.
 */
const i18n = new VueI18n({
	locale: estore.get("main-language") || "en",
	fallbackLocale: "en",
	silentFallbackWarn: process.env.NODE_ENV === "production",
	messages: {
		en: Object.assign({}, translatedEn, sourceTranslations, elementEnLocale),
	},
});

export default i18n;
