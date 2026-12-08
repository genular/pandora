<template>
    <el-dropdown trigger="click" class="international" @command="onSelectLanguage">
        <span class="lang-trigger" role="button" tabindex="0" :aria-label="selectLanguageLabel" :title="selectLanguageLabel">
            <i class="fa fa-globe" aria-hidden="true"></i>
        </span>
        <el-dropdown-menu slot="dropdown" class="language-dropdown">
            <el-dropdown-item v-for="lang in availableLanguages" :key="lang" :command="lang" :disabled="language === lang">
                {{ $t("components.LangSelect.language." + lang) }}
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

const ELEMENT_LOCALE_MAP = {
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
        language() {
            return this.$store.getters.language;
        },
        availableLanguages() {
            return supportedLocales.filter((lang) => lang !== "ach");
        },
        selectLanguageLabel() {
            return this.$te("components.LangSelect.select_language")
                ? this.$t("components.LangSelect.select_language")
                : "Select language";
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
    max-height: 300px;
    overflow-y: auto;
    overflow-x: hidden;

    > li:hover {
        color: #35224a;
    }
}
</style>
