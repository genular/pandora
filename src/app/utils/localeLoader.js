/*
 * Shared lazy locale loader for PANDORA UI and Element UI 2 language packs.
 *
 * Preserves Webpack 4 magic comments and English base merging so `vue-i18n` v8
 * `$te()` / `$t()` work identically with `locale-delta-loader.js`.
 *
 * Strictly Babel 6 / Webpack 4 ES5-safe (no optional chaining, nullish coalescing,
 * object spread, or Promise.prototype.finally).
 */

import { Message } from "element-ui";
import elementEnLocale from "element-ui/lib/locale/lang/en";
import supportedLocales from "@/translations/files/langs.json";

export var NATIVE_LANGUAGE_NAMES = {
    ar: "العربية",
    az: "Azərbaycan",
    be: "Беларуская",
    cs: "Čeština",
    da: "Dansk",
    de: "Deutsch",
    en: "English",
    et: "Eesti",
    fr: "Français",
    hr: "Hrvatski",
    hu: "Magyar",
    it: "Italiano",
    ka: "ქართული",
    lv: "Latviešu",
    mn: "Монгол",
    nl: "Nederlands",
    no: "Norsk",
    pl: "Polski",
    ro: "Română",
    ru: "Русский",
    sk: "Slovenčina",
    sr: "Српски",
    tr: "Türkçe",
    vi: "Tiếng Việt",
    zh: "简体中文",
};

export var ELEMENT_LOCALE_MAP = {
    ar: "ar",
    az: "az",
    cs: "cs-CZ",
    da: "da",
    de: "de",
    en: "en",
    et: "ee",
    fr: "fr",
    hr: "hr",
    hu: "hu",
    it: "it",
    lv: "lv",
    mn: "mn",
    nl: "nl",
    no: "nb-NO",
    pl: "pl",
    ro: "ro",
    ru: "ru-RU",
    sk: "sk",
    sr: "sr",
    tr: "tr-TR",
    vi: "vi",
    zh: "zh-CN",
};

export function getLanguageOptions(i18n, activeLocale) {
    var resolvedLocale = activeLocale || (i18n && i18n.locale) || "en";
    var locales = Array.isArray(supportedLocales) ? supportedLocales : ["en"];
    var items = locales
        .filter(function (lang) {
            return lang !== "ach";
        })
        .map(function (code) {
            var key = "components.LangSelect.language." + code;
            var localized =
                i18n && typeof i18n.te === "function" && (i18n.te(key) || i18n.te(key, "en"))
                    ? String(i18n.t(key))
                    : code;
            var nativeName = NATIVE_LANGUAGE_NAMES[code] || localized;
            var showLocalized =
                Boolean(localized) &&
                localized.toLowerCase() !== nativeName.toLowerCase();
            return {
                code: code,
                nativeName: nativeName,
                localizedName: localized,
                showLocalized: showLocalized,
            };
        });

    items.sort(function (a, b) {
        if (a.code === "en" && b.code !== "en") {
            return -1;
        }
        if (b.code === "en" && a.code !== "en") {
            return 1;
        }
        try {
            return a.localizedName.localeCompare(b.localizedName, resolvedLocale, {
                sensitivity: "base",
            });
        } catch (e) {
            return a.localizedName.localeCompare(b.localizedName);
        }
    });
    return items;
}

export function loadElementLocale(lang) {
    var elFile = ELEMENT_LOCALE_MAP[lang];
    if (!elFile || elFile === "en") {
        return Promise.resolve(elementEnLocale);
    }
    return import(
        /* webpackMode: "lazy", webpackChunkName: "element-locale-[request]" */
        `element-ui/lib/locale/lang/${elFile}.js`
    )
        .then(function (mod) {
            if (mod && mod.default) {
                return mod.default;
            }
            if (mod && mod.el) {
                return mod;
            }
            return elementEnLocale;
        })
        .catch(function () {
            return elementEnLocale;
        });
}

function applyActiveLocale(i18n, store, lang, opts) {
    if (i18n) {
        i18n.locale = lang;
    }
    if (typeof document !== "undefined" && typeof document.querySelector === "function") {
        var htmlEl = document.querySelector("html");
        if (htmlEl) {
            htmlEl.setAttribute("lang", lang);
        }
    }
    if (store && typeof store.dispatch === "function") {
        var currentStoreLang = store.getters && typeof store.getters.language === "string" ? store.getters.language : "";
        if (currentStoreLang !== lang || opts.forceStoreDispatch === true) {
            store.dispatch("setLanguage", lang);
        }
    }
    if (!opts.silent) {
        var notify = typeof opts.message === "function" ? opts.message : Message;
        var successMsg =
            i18n && typeof i18n.t === "function"
                ? String(i18n.t("components.LangSelect.language_changed"))
                : "";
        if (notify && successMsg) {
            notify({
                message: successMsg,
                type: "success",
            });
        }
    }
}

export function switchLocale(i18n, store, lang, options) {
    var opts = options && typeof options === "object" ? options : {};
    if (!lang || typeof lang !== "string") {
        return Promise.resolve({ ok: false, lang: "" });
    }
    var trimmed = lang.trim();
    if (!trimmed) {
        return Promise.resolve({ ok: false, lang: "" });
    }
    if (trimmed === "en" || trimmed === "ach") {
        applyActiveLocale(i18n, store, "en", opts);
        return Promise.resolve({ ok: true, lang: "en" });
    }

    var loadedKeys = i18n && i18n.messages ? Object.keys(i18n.messages) : [];
    if (loadedKeys.indexOf(trimmed) !== -1) {
        applyActiveLocale(i18n, store, trimmed, opts);
        return Promise.resolve({ ok: true, lang: trimmed });
    }

    return Promise.all([
        import(
            /* webpackMode: "lazy", webpackChunkName: "locale-[request]", webpackExclude: /(^|[\\/])(en|ach)\.json$/ */
            `@/translations/files/translated/${trimmed}.json`
        ),
        loadElementLocale(trimmed),
    ])
        .then(function (results) {
            var appMod = results[0];
            var elLocale = results[1] || elementEnLocale;
            var appMessages = appMod && appMod.default ? appMod.default : appMod || {};
            var enMessages =
                i18n && i18n.messages && i18n.messages.en
                    ? i18n.messages.en
                    : {};
            if (i18n && typeof i18n.setLocaleMessage === "function") {
                i18n.setLocaleMessage(
                    trimmed,
                    Object.assign({}, enMessages, elementEnLocale, elLocale, appMessages)
                );
            }
            applyActiveLocale(i18n, store, trimmed, opts);
            return { ok: true, lang: trimmed };
        })
        .catch(function (error) {
            console.error("Failed to load language pack:", trimmed, error);
            if (!opts.silent) {
                var notify = typeof opts.message === "function" ? opts.message : Message;
                var failMsg =
                    i18n && typeof i18n.t === "function"
                        ? String(i18n.t("components.LangSelect.language_load_failed"))
                        : "";
                if (notify && failMsg) {
                    notify({
                        message: failMsg,
                        type: "error",
                    });
                }
            }
            return { ok: false, lang: trimmed, error: error };
        });
}
