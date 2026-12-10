<template>
    <div class="genular-bottom-buttons">
        <el-button-group>
            <el-button
                :title="$t('components.GenularBottom.buttons.star')"
                :aria-label="$t('components.GenularBottom.buttons.star')"
                @click.prevent.stop="navigateTo('https://github.com/genular/pandora')"
                type="primary"
                size="medium"
                icon="fa fa-github"
            ></el-button>
            <el-button
                :title="$t('components.GenularBottom.buttons.help')"
                :aria-label="$t('components.GenularBottom.buttons.help')"
                @click.prevent.stop="navigateTo('https://crowdin.com/project/genular')"
                type="primary"
                size="medium"
                icon="fa fa-language"
            ></el-button>
            <el-button
                :title="$t('components.GenularBottom.buttons.about')"
                :aria-label="$t('components.GenularBottom.buttons.about')"
                @click.prevent.stop="navigateTo('about')"
                type="primary"
                size="medium"
                icon="fa fa-info-circle"
            ></el-button>
            <el-button
                class="terminal-toggle-btn"
                :class="{ 'is-terminal-active': isTerminalOpen }"
                data-testid="terminal-toggle"
                :title="toggleTerminalLabel"
                :aria-label="toggleTerminalLabel"
                :aria-pressed="String(isTerminalOpen)"
                @click.prevent.stop="toggleTerminal"
                type="primary"
                size="medium"
                icon="fa fa-terminal"
            ></el-button>
        </el-button-group>

        <el-dialog
            class="about-dialog"
            :visible.sync="centerDialogVisible"
            width="600px"
            :show-close="false"
            append-to-body
        >
            <div slot="title" class="about-hero">
                <div class="about-hero__left">
                    <div class="about-hero__badge" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M12 2.5L20 7.2V16.8L12 21.5L4 16.8V7.2L12 2.5Z" stroke="#ffffff" stroke-width="2" stroke-linejoin="round" />
                            <circle cx="12" cy="12" r="3" fill="#ffffff" />
                        </svg>
                    </div>
                    <div class="about-hero__text">
                        <div class="about-hero__title-row">
                            <span class="about-hero__wordmark">PANDORA</span>
                            <span class="about-hero__version">v{{ packageVersion }}</span>
                        </div>
                        <p class="about-hero__subtitle">{{ $t("components.GenularBottom.dialog.subtitle") }}</p>
                    </div>
                </div>
                <button
                    type="button"
                    class="about-hero__close"
                    :aria-label="$t('components.GenularBottom.dialog.close_aria')"
                    :title="$t('globals.buttons.close')"
                    @click="centerDialogVisible = false"
                >
                    <i class="el-icon-close" aria-hidden="true"></i>
                </button>
            </div>

            <div class="about-container">
                <p class="about-intro">
                    {{ $t("components.GenularBottom.dialog.intro") }}
                </p>

                <blockquote class="about-quote" :cite="$t('components.GenularBottom.dialog.citation.author')">
                    <p class="about-quote__text">
                        {{ $t("components.GenularBottom.dialog.citation.text") }}
                    </p>
                    <footer class="about-quote__author">
                        &mdash; {{ $t("components.GenularBottom.dialog.citation.author") }}
                    </footer>
                </blockquote>

                <p class="about-ending">
                    {{ $t("components.GenularBottom.dialog.ending") }}
                </p>

                <div class="about-footer-copy" v-html="safeFooterHtml"></div>

                <div class="about-resources">
                    <div class="about-resources__heading">
                        {{ $t("components.GenularBottom.dialog.links.title") }}
                    </div>
                    <div class="about-resources__grid">
                        <a
                            class="about-resource-card"
                            href="https://atomic-lab.org"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <span class="about-resource-card__icon">
                                <i class="fa fa-globe" aria-hidden="true"></i>
                            </span>
                            <span class="about-resource-card__body">
                                <span class="about-resource-card__title">{{ $t("components.GenularBottom.dialog.links.website_title") }}</span>
                                <span class="about-resource-card__meta">{{ $t("components.GenularBottom.dialog.links.website_meta") }}</span>
                            </span>
                            <i class="fa fa-external-link about-resource-card__ext" aria-hidden="true"></i>
                        </a>

                        <el-tooltip
                            effect="dark"
                            :content="$t('components.GenularBottom.dialog.links.tooltip.github')"
                            placement="top"
                            :open-delay="250"
                        >
                            <a
                                class="about-resource-card"
                                href="https://github.com/genular/pandora"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span class="about-resource-card__icon">
                                    <i class="fa fa-github" aria-hidden="true"></i>
                                </span>
                                <span class="about-resource-card__body">
                                    <span class="about-resource-card__title">{{ $t("components.GenularBottom.dialog.links.github_title") }}</span>
                                    <span class="about-resource-card__meta">{{ $t("components.GenularBottom.dialog.links.github_meta") }}</span>
                                </span>
                                <i class="fa fa-external-link about-resource-card__ext" aria-hidden="true"></i>
                            </a>
                        </el-tooltip>

                        <el-tooltip
                            effect="dark"
                            :content="$t('components.GenularBottom.dialog.links.tooltip.translation')"
                            placement="top"
                            :open-delay="250"
                        >
                            <a
                                class="about-resource-card"
                                href="https://crowdin.com/project/genular"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span class="about-resource-card__icon">
                                    <i class="fa fa-language" aria-hidden="true"></i>
                                </span>
                                <span class="about-resource-card__body">
                                    <span class="about-resource-card__title">{{ $t("components.GenularBottom.dialog.links.translation_title") }}</span>
                                    <span class="about-resource-card__meta">{{ $t("components.GenularBottom.dialog.links.translation_meta") }}</span>
                                </span>
                                <i class="fa fa-external-link about-resource-card__ext" aria-hidden="true"></i>
                            </a>
                        </el-tooltip>
                    </div>
                </div>
            </div>

            <div slot="footer" class="about-dialog-footer">
                <span class="about-dialog-footer__meta">
                    {{ $t("components.GenularBottom.dialog.footer_meta", { version: packageVersion }) }}
                </span>
                <el-button size="small" class="about-dialog-footer__btn" @click="centerDialogVisible = false">
                    {{ $t("globals.buttons.close") }}
                </el-button>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import { mapMutations } from "vuex";
import responsiveMixin from "@/utils/responsiveMixin";
import { isValidServerUrl, sanitizeHtml } from "@/utils/sanitize";

export default {
    name: "GenularBottom",
    mixins: [responsiveMixin],
    data() {
        return {
            centerDialogVisible: false,
        };
    },
    computed: {
        packageVersion() {
            const raw =
                this.$store && this.$store.getters && this.$store.getters.packageVersion
                    ? String(this.$store.getters.packageVersion).trim()
                    : "";
            if (!raw || raw === "N/A") {
                return "2.1.0";
            }
            return raw.replace(/^v/i, "");
        },
        safeFooterHtml() {
            const raw = String(this.$t("components.GenularBottom.dialog.footer") || "");
            const withRel = raw.replace(/<a\b([^>]*)>/gi, function (match, attrs) {
                if (/rel\s*=/i.test(attrs)) {
                    return match;
                }
                return "<a" + attrs + ' rel="noopener noreferrer">';
            });
            return sanitizeHtml(withRel);
        },
        isTerminalOpen: {
            get() {
                return this.$store.getters.terminalIsOpen;
            },
            set(value) {
                this.SET_TERMINAL_OPEN(value);
            },
        },
        toggleTerminalLabel: function () {
            return this.$t("components.GenularBottom.buttons.terminal");
        },
    },
    mounted() {
        this.$root.$on("pandora:open-about", this.openAboutDialog);
    },
    beforeDestroy() {
        this.$root.$off("pandora:open-about", this.openAboutDialog);
    },
    methods: {
        ...mapMutations({
            SET_TERMINAL_OPEN: "SET_TERMINAL_OPEN",
        }),
        openAboutDialog() {
            this.centerDialogVisible = true;
            if (this.isCompact && this.$store && this.$store.getters && this.$store.getters.sidebar && this.$store.getters.sidebar.opened) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        },
        navigateTo(command) {
            if (command === "about") {
                this.openAboutDialog();
            } else if (isValidServerUrl(command)) {
                window.open(command, "_blank", "noopener,noreferrer");
            }
        },
        toggleTerminal() {
            this.isTerminalOpen = !this.isTerminalOpen;
            if (this.isCompact && this.isTerminalOpen) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
.app-wrapper:not(.mobile).hideSidebar {
    .genular-bottom-buttons {
        .el-button-group {
            flex-direction: column;
            width: 50px;

            .el-button {
                width: 50px;
                flex: 0 0 auto;
                padding: 11px 0;
                margin-left: 0;
                border: 0 none;
                border-bottom: 1px solid rgba(148, 163, 184, 0.1);
                border-radius: 0;

                &:last-child {
                    border-bottom: 0;
                }

                .fa {
                    font-size: 16px;
                }

                &.is-terminal-active {
                    box-shadow: inset 3px 0 0 #3b82f6;
                }
            }
        }
    }
}

.genular-bottom-buttons {
    flex: 0 0 auto;
    width: 100%;
    background-color: #0f172a;
    border-top: 1px solid rgba(148, 163, 184, 0.14);

    a {
        width: auto !important;
    }

    .el-button-group {
        width: 100%;
        display: flex;
        /* Ensures buttons are aligned horizontally */

        .el-button {
            flex: 1 1 25%;
            width: 25%;
            padding: 11px 0;
            border-radius: 0;
            margin-left: 0;
            background-color: #0f172a;
            border: 0;
            border-right: 1px solid rgba(148, 163, 184, 0.12);
            color: #cbd5e1;
            transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;

            &:last-child {
                border-right: 0;
            }

            &:hover {
                background-color: rgba(255, 255, 255, 0.08);
                color: #ffffff;
            }

            &:focus {
                background-color: rgba(255, 255, 255, 0.08);
                color: #ffffff;
                outline: none;
            }

            &:focus-visible {
                box-shadow: inset 0 0 0 2px rgba(59, 130, 246, 0.75);
            }

            &.is-terminal-active {
                background-color: rgba(59, 130, 246, 0.2);
                color: #60a5fa;
                box-shadow: inset 0 2px 0 #3b82f6;

                &:hover,
                &:focus {
                    background-color: rgba(59, 130, 246, 0.28);
                    color: #93c5fd;
                }
            }

            .fa {
                font-size: 17px;
            }
        }
    }
}

.about-dialog {
    > .el-dialog {
        background: #ffffff;
        border-radius: 14px;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28), 0 4px 16px rgba(15, 23, 42, 0.12);
        border: 1px solid rgba(148, 163, 184, 0.22);

        .el-dialog__header {
            padding: 0 !important;
            margin: 0;
            line-height: normal;
            text-align: left;
        }

        .el-dialog__body {
            background-color: #ffffff;
            padding: 20px 22px 24px !important;
            max-height: 66vh;
            max-height: 66dvh;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            text-align: left;
            word-break: normal;
            overflow-wrap: break-word;
        }

        .el-dialog__footer {
            padding: 0 !important;
            border-top: 1px solid #e2e8f0;
            background-color: #f8fafc;
        }
    }

    .about-hero {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 20px 18px 22px;
        background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    }

    .about-hero__left {
        display: flex;
        align-items: center;
        gap: 13px;
        min-width: 0;
    }

    .about-hero__badge {
        flex: 0 0 38px;
        width: 38px;
        height: 38px;
        border-radius: 10px;
        background: linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.38);
    }

    .about-hero__text {
        min-width: 0;
    }

    .about-hero__title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
    }

    .about-hero__wordmark {
        font-size: 18px;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: #f8fafc;
        line-height: 1.2;
    }

    .about-hero__version {
        font-size: 11px;
        font-weight: 600;
        color: #bfdbfe;
        background-color: rgba(59, 130, 246, 0.22);
        border: 1px solid rgba(96, 165, 250, 0.35);
        border-radius: 999px;
        padding: 2px 8px;
        line-height: 1.35;
    }

    .about-hero__subtitle {
        margin: 4px 0 0;
        font-size: 12.5px;
        color: #94a3b8;
        line-height: 1.35;
    }

    .about-hero__close {
        flex: 0 0 auto;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        background-color: rgba(255, 255, 255, 0.06);
        color: #cbd5e1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;

        &:hover,
        &:focus {
            background-color: rgba(255, 255, 255, 0.14);
            border-color: rgba(148, 163, 184, 0.4);
            color: #ffffff;
            outline: none;
        }
    }

    .about-container {
        font-size: 14px;
        color: #334155;
        line-height: 1.65;
    }

    .about-intro {
        margin: 0 0 18px;
        color: #334155;
        line-height: 1.65;
    }

    .about-quote {
        margin: 0 0 18px;
        padding: 14px 16px;
        background-color: #f8fafc;
        border: 1px solid #e2e8f0;
        border-left: 3.5px solid #2563eb;
        border-radius: 0 10px 10px 0;
        position: relative;

        &:before,
        &:after {
            content: none !important;
            display: none !important;
        }
    }

    .about-quote__text {
        margin: 0;
        font-size: 14px;
        font-style: italic;
        font-weight: 500;
        color: #1e293b;
        line-height: 1.65;
    }

    .about-quote__author {
        margin-top: 10px;
        text-align: right;
        font-size: 12.5px;
        font-style: normal;
        font-weight: 600;
        color: #475569;
        letter-spacing: 0.01em;
    }

    .about-ending {
        margin: 0 0 12px;
        color: #334155;
        line-height: 1.65;
    }

    .about-footer-copy {
        margin: 0 0 20px;
        font-size: 13.5px;
        color: #475569;
        line-height: 1.6;

        a {
            color: #2563eb;
            font-weight: 600;
            text-decoration: underline;
            text-underline-offset: 2px;

            &:hover,
            &:focus {
                color: #1d4ed8;
            }
        }
    }

    .about-resources__heading {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.07em;
        color: #64748b;
        margin-bottom: 10px;
    }

    .about-resources__grid {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }

    .about-resource-card {
        flex: 1 1 160px;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        color: #0f172a;
        text-decoration: none;
        transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;

        &:hover,
        &:focus {
            background-color: #eff6ff;
            border-color: #2563eb;
            box-shadow: 0 2px 8px rgba(37, 99, 235, 0.1);
            outline: none;

            .about-resource-card__icon {
                background-color: #dbeafe;
                color: #1d4ed8;
            }

            .about-resource-card__ext {
                color: #2563eb;
            }
        }
    }

    .about-resource-card__icon {
        flex: 0 0 32px;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        background-color: #f1f5f9;
        color: #334155;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        transition: background-color 0.15s ease, color 0.15s ease;
    }

    .about-resource-card__body {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
    }

    .about-resource-card__title {
        font-size: 12.5px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.25;
    }

    .about-resource-card__meta {
        font-size: 11px;
        color: #64748b;
        line-height: 1.3;
        margin-top: 1px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .about-resource-card__ext {
        flex: 0 0 auto;
        font-size: 10.5px;
        color: #94a3b8;
        transition: color 0.15s ease;
    }

    .about-dialog-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 22px;
    }

    .about-dialog-footer__meta {
        font-size: 12px;
        color: #64748b;
        text-align: left;
    }

    .about-dialog-footer__btn {
        border-radius: 8px;
        background-color: #0f172a;
        border-color: #0f172a;
        color: #ffffff;
        font-weight: 600;
        padding: 8px 18px;

        &:hover,
        &:focus {
            background-color: #1e293b;
            border-color: #1e293b;
            color: #ffffff;
        }
    }

    @media only screen and (max-width: 767px) {
        > .el-dialog {
            border-radius: 12px;

            .el-dialog__body {
                padding: 16px 18px 22px !important;
                max-height: 62vh;
                max-height: 62dvh;
            }
        }

        .about-hero {
            padding: 14px 16px;
        }

        .about-hero__wordmark {
            font-size: 16px;
        }

        .about-hero__subtitle {
            font-size: 11.5px;
        }

        .about-resources__grid {
            flex-direction: column;
        }

        .about-resource-card {
            flex: 0 0 auto;
            width: 100%;
        }

        .about-dialog-footer {
            padding: 10px 16px;
            flex-wrap: wrap;
        }
    }
}
</style>
