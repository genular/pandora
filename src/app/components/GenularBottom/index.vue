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
        <el-dialog class="about-dialog" :title="$t('components.GenularBottom.dialog.title')" :visible.sync="centerDialogVisible" width="600px" append-to-body center>
            <div class="about-container">
                <div>
                    {{ $t("components.GenularBottom.dialog.intro") }}
                </div>
                <blockquote :cite="$t('components.GenularBottom.dialog.citation.author')">
                    {{ $t("components.GenularBottom.dialog.citation.text") }}
                </blockquote>
                <div>
                    {{ $t("components.GenularBottom.dialog.ending") }}
                </div>
                <div>
                    <br />
                    <div v-html="$t('components.GenularBottom.dialog.footer')"></div>
                </div>
                <div>
                    <br />
                    {{ $t("components.GenularBottom.dialog.links.title") }}:
                    <ul>
                        <li><a href="https://atomic-lab.org" target="_blank" rel="noopener noreferrer">aTomic Lab website</a></li>

                        <!--
                        <li>
                            <el-tooltip class="item" effect="dark" :content="$t('components.GenularBottom.dialog.links.tooltip.forums')" placement="left">
                                <a href="https://community.atomic-lab.org" target="_blank" rel="noopener noreferrer">community forums</a>
                            </el-tooltip>
                        </li>
                        -->

                        <li>
                            <el-tooltip class="item" effect="dark" :content="$t('components.GenularBottom.dialog.links.tooltip.github')" placement="left">
                                <a href="https://github.com/genular/" target="_blank" rel="noopener noreferrer">github development page</a>
                            </el-tooltip>
                        </li>
                        <li>
                            <el-tooltip class="item" effect="dark" :content="$t('components.GenularBottom.dialog.links.tooltip.translation')" placement="left">
                                <a href="https://crowdin.com/project/genular" target="_blank" rel="noopener noreferrer">translation community</a>
                            </el-tooltip>
                        </li>
                    </ul>
                </div>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import { mapMutations } from "vuex";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "GenularBottom",
    mixins: [responsiveMixin],
    data() {
        return {
            centerDialogVisible: false
        };
    },
    computed: {
        isTerminalOpen: {
            get() {
                return this.$store.getters.terminalIsOpen;
            },
            set(value) {
                this.SET_TERMINAL_OPEN(value);
            }
        },
        toggleTerminalLabel() {
            return this.$te("components.GenularBottom.buttons.terminal")
                ? this.$t("components.GenularBottom.buttons.terminal")
                : "Toggle terminal";
        }
    },
    methods: {
        ...mapMutations({
            SET_TERMINAL_OPEN: 'SET_TERMINAL_OPEN'
        }),
        
        navigateTo(command) {
            if (command === "about") {
                this.centerDialogVisible = true;
                if (this.isCompact) {
                    this.$store.dispatch("closeSideBar", { withoutAnimation: false });
                }
            } else {
                window.open(command, "_blank", "noopener,noreferrer");
            }
        },
        toggleTerminal() {
            this.isTerminalOpen = !this.isTerminalOpen;
            if (this.isCompact && this.isTerminalOpen) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        }
    }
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
                padding: 10px 0;
                margin-left: 0;
                border: 0 none;
                border-radius: 0;

                .fa {
                    font-size: 18px;
                }
            }
        }
    }
}

.genular-bottom-buttons {
    flex: 0 0 auto;
    width: 100%;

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
            padding: 10px 0;
            border-radius: 0;
            margin-left: 0;

            .fa {
                font-size: 20px;
            }
        }
    }
}

.about-dialog {
    >.el-dialog {
        background-image: url(/static/images/sky.png);
        background-color: #eff0f9;
        background-repeat: no-repeat;
        background-position: bottom;
        background-size: contain;

        .el-dialog__body {
            max-height: 68vh;
            max-height: 68dvh;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            padding-bottom: 24px;
        }
    }

    .about-container {
        font-size: 14px;
        color: #606266;
        letter-spacing: 0.4px;
        word-break: break-word;

        >div {
            line-height: 20px;
        }

        blockquote {
            display: block;
            margin-top: 25px;
            position: relative;
            padding-top: 25px;
            padding-bottom: 10px;
            font-size: 15px;
            margin-bottom: 25px;
            margin-left: 0;
            margin-right: 0;

            color: #191919;
            font-weight: bold;

            &:before {
                content: "\201C";
                position: absolute;
                top: 0em;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 4rem;
                height: 3rem;
                font-size: 64px;
                color: #593e4b;
                text-align: center;
            }

            &:after {
                content: "\2013 \2003" attr(cite);
                display: block;
                text-align: right;
                font-size: 13px;
                color: #000;
            }
        }
    }
}
</style>
