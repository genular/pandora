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
import {
    getLanguageOptions,
    loadElementLocale,
    switchLocale,
} from "@/utils/localeLoader";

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
            var activeLocale = (this.$i18n && this.$i18n.locale) || this.language || "en";
            return getLanguageOptions(this.$i18n, activeLocale);
        },
        selectLanguageLabel: function () {
            return this.$t("components.LangSelect.select_language");
        },
    },
    watch: {
        language: function (nextLang) {
            if (!nextLang) {
                return;
            }
            var loadedLanguages = this.$i18n && this.$i18n.messages ? Object.keys(this.$i18n.messages) : [];
            if (loadedLanguages.indexOf(nextLang) === -1 || (this.$i18n && this.$i18n.locale !== nextLang)) {
                this.handleSetLanguage(nextLang, true);
            }
        },
    },
    mounted: function () {
        this.initUserLanguage();
    },
    methods: {
        initUserLanguage: function () {
            var loadedLanguages = this.$i18n && this.$i18n.messages ? Object.keys(this.$i18n.messages) : [];
            if (loadedLanguages.indexOf(this.language) === -1 || (this.$i18n && this.$i18n.locale !== this.language)) {
                this.handleSetLanguage(this.language, true);
            }
        },
        getLanguages: function () {
            return this.availableLanguages;
        },
        onSelectLanguage: function (lang) {
            this.handleSetLanguage(lang, false);
        },
        loadElementLocale: function (lang) {
            return loadElementLocale(lang);
        },
        setI18nLanguage: function (lang, silent) {
            return switchLocale(this.$i18n, this.$store, lang, {
                silent: Boolean(silent),
                message: this.$message,
                forceStoreDispatch: true,
            });
        },
        handleSetLanguage: function (lang, silent) {
            return switchLocale(this.$i18n, this.$store, lang, {
                silent: Boolean(silent),
                message: this.$message,
            });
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
