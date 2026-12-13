<template>
    <el-dropdown trigger="click" class="international" @command="onSelectLanguage">
        <span class="lang-trigger" role="button" tabindex="0" :aria-label="selectLanguageLabel" :title="selectLanguageLabel">
            <i class="fa fa-globe" aria-hidden="true"></i>
        </span>
        <el-dropdown-menu slot="dropdown" class="language-dropdown">
            <el-dropdown-item
                v-for="item in languageOptions"
                :key="item.code"
                :command="item.code"
                :disabled="language === item.code"
                :class="{ 'is-active-lang': language === item.code }"
            >
                <span class="lang-item-row">
                    <span class="lang-item-labels">
                        <span class="lang-native">{{ item.nativeName }}</span>
                        <span v-if="item.showLocalized" class="lang-localized"> · {{ item.localizedName }}</span>
                    </span>
                    <i v-if="language === item.code" class="el-icon-check lang-active-check" aria-hidden="true"></i>
                </span>
            </el-dropdown-item>
        </el-dropdown-menu>
    </el-dropdown>
</template>
<script>
import elementEnLocale from "element-ui/lib/locale/lang/en";
/**
 * This file is auto-generated via webpack plug-in:
 * src/app/translations/plugins/prepareMessagesPlugin.js
 */
import supportedLocales from "@/translations/files/langs.json";

var NATIVE_LANGUAGE_NAMES = {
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

var ELEMENT_LOCALE_MAP = {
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

export default {
    computed: {
        language: function () {
            return this.$store.getters.language;
        },
        availableLanguages: function () {
            return this.languageOptions.map(function (item) {
                return item.code;
            });
        },
        languageOptions: function () {
            var self = this;
            var activeLocale = (this.$i18n && this.$i18n.locale) || this.language || "en";
            var items = supportedLocales
                .filter(function (lang) {
                    return lang !== "ach";
                })
                .map(function (code) {
                    var key = "components.LangSelect.language." + code;
                    var localized = self.$te(key) ? String(self.$t(key)) : code;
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
                    return a.localizedName.localeCompare(b.localizedName, activeLocale, {
                        sensitivity: "base",
                    });
                } catch (e) {
                    return a.localizedName.localeCompare(b.localizedName);
                }
            });
            return items;
        },
        selectLanguageLabel: function () {
            return this.$t("components.LangSelect.select_language");
        },
    },
    mounted() {
        this.initUserLanguage();
    },
    methods: {
        initUserLanguage() {
            const loadedLanguages = Object.keys(this.$i18n.messages);
            if (!loadedLanguages.includes(this.language)) {
                this.handleSetLanguage(this.language, true);
            } else if (this.$i18n.locale !== this.language) {
                this.setI18nLanguage(this.language, true);
            }
        },
        getLanguages() {
            return this.availableLanguages;
        },
        onSelectLanguage(lang) {
            this.handleSetLanguage(lang, false);
        },
        loadElementLocale(lang) {
            const elFile = ELEMENT_LOCALE_MAP[lang];
            if (!elFile || elFile === "en") {
                return Promise.resolve(elementEnLocale);
            }
            return import(
                /* webpackMode: "lazy", webpackChunkName: "element-locale-[request]" */
                `element-ui/lib/locale/lang/${elFile}.js`
            )
                .then((mod) => {
                    if (mod && mod.default) {
                        return mod.default;
                    }
                    if (mod && mod.el) {
                        return mod;
                    }
                    return elementEnLocale;
                })
                .catch(() => elementEnLocale);
        },
        setI18nLanguage(lang, silent) {
            this.$i18n.locale = lang;
            const htmlEl = document.querySelector("html");
            if (htmlEl) {
                htmlEl.setAttribute("lang", lang);
            }
            this.$store.dispatch("setLanguage", lang);

            if (!silent) {
                this.$message({
                    message: this.$t("components.LangSelect.language_changed"),
                    type: "success",
                });
            }
        },
        handleSetLanguage(lang, silent) {
            if (!lang) {
                return;
            }
            if (!Object.keys(this.$i18n.messages).includes(lang)) {
                Promise.all([
                    import(
                        /* webpackMode: "lazy", webpackChunkName: "language-[request]" */
                        `@/translations/files/translated/${lang}.json`
                    ),
                    this.loadElementLocale(lang),
                ])
                    .then((results) => {
                        const appMod = results[0];
                        const elLocale = results[1] || elementEnLocale;
                        const appMessages = appMod && appMod.default ? appMod.default : (appMod || {});
                        this.$i18n.setLocaleMessage(lang, Object.assign({}, elementEnLocale, elLocale, appMessages));
                        this.setI18nLanguage(lang, Boolean(silent));
                    })
                    .catch((error) => {
                        console.error("Failed to load language pack:", lang, error);
                        if (!silent) {
                            const failMsg = this.$te("components.LangSelect.language_load_failed")
                                ? this.$t("components.LangSelect.language_load_failed")
                                : "Failed to load selected language";
                            this.$message({
                                message: failMsg,
                                type: "error",
                            });
                        }
                    });
            } else {
                this.setI18nLanguage(lang, Boolean(silent));
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.international {
    color: $white;

    .lang-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        border-radius: 3px;

        &:focus {
            outline: 2px solid $yellow;
            outline-offset: -2px;
        }
    }

    &:hover {
        i {
            color: $yellow;
        }
    }
}

.language-dropdown {
    min-width: 230px;
    max-height: 360px;
    overflow-y: auto;
    overflow-x: hidden;

    .lang-item-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
    }

    .lang-item-labels {
        display: inline-flex;
        align-items: baseline;
        white-space: nowrap;
    }

    .lang-native {
        font-weight: 500;
        color: #1e293b;
    }

    .lang-localized {
        font-size: 12px;
        color: #64748b;
    }

    .lang-active-check {
        color: #2563eb;
        font-weight: 700;
        flex-shrink: 0;
    }

    > li.is-active-lang {
        background-color: #eff6ff;

        .lang-native {
            color: #1d4ed8;
            font-weight: 600;
        }
    }

    > li:hover {
        color: #35224a;
    }
}
</style>
