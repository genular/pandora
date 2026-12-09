<template>
    <div class="navbar" role="navigation">
        <div class="left-menu">
            <hamburger class="hamburger-container" :toggleClick="toggleSideBar" :isActive="sidebar.opened"></hamburger>
            <breadcrumb class="breadcrumb-container"></breadcrumb>
        </div>
        <div class="right-menu">
            <!-- Selected Files and Exploration IDs (shown inline on tablet/desktop; moved to sub-bar on phone) -->
            <selected-files v-if="!isMobile" class="right-menu-item selected-files-inline"></selected-files>
            <router-link
                v-else-if="!hasActiveSelections"
                to="/workspace/index"
                class="right-menu-item mobile-select-chip"
                :title="$t('components.SelectedFiles.select_file')"
                :aria-label="$t('components.SelectedFiles.select_file')"
            >
                <i class="el-icon-folder-opened" aria-hidden="true"></i>
            </router-link>

            <button
                type="button"
                class="right-menu-item cmd-search-trigger"
                :title="'Quick search (' + shortcutLabel + ')'"
                aria-label="Open command palette"
                @click="$emit('open-command-palette')"
            >
                <i class="el-icon-search cmd-search-icon" aria-hidden="true"></i>
                <span v-if="!isMobile" class="cmd-search-text">Search…</span>
                <kbd v-if="!isMobile" class="cmd-search-kbd">{{ shortcutLabel }}</kbd>
            </button>

            <error-log v-if="errorLogs.length > 0" class="right-menu-item error-logs"></error-log>
            <lang-select class="right-menu-item international"></lang-select>
            <el-dropdown class="avatar-container right-menu-item" trigger="click">
                <div class="avatar-wrapper">
                    <i class="el-icon-user-solid user-avatar" aria-hidden="true"></i>
                    <i class="el-icon-caret-bottom" aria-hidden="true"></i>
                </div>
                <el-dropdown-menu slot="dropdown" class="pandora-user-dropdown">
                    <router-link to="/">
                        <el-dropdown-item>
                            {{ generateRouteTitle("dashboard") }}
                        </el-dropdown-item>
                    </router-link>
                    <router-link v-if="isGlobalAdmin" to="/admin/index">
                        <el-dropdown-item>
                            <i class="fa fa-shield" style="margin-right: 4px; color: #2563eb;" aria-hidden="true"></i>
                            {{ generateRouteTitle("administration") }}
                        </el-dropdown-item>
                    </router-link>
                    <router-link to="/api/index">
                        <el-dropdown-item>
                            <i class="fa fa-key" style="margin-right: 4px; color: #0f766e;" aria-hidden="true"></i>
                            {{ generateRouteTitle("api_docs") }}
                        </el-dropdown-item>
                    </router-link>
                    <router-link to="/settings/?startIndex=1">
                        <el-dropdown-item>
                            {{ generateRouteTitle("settings") }}
                        </el-dropdown-item>
                    </router-link>
                    <el-dropdown-item divided @click.native="logoutUser">
                        <span>
                            {{ $t('views.layout.components.Navbar.logout') }}
                        </span>
                    </el-dropdown-item>
                </el-dropdown-menu>
            </el-dropdown>
            <UpdateWatcher class="right-menu-item update-watcher-item" />
        </div>
    </div>
</template>
<script>
import { mapGetters } from "vuex";
import Breadcrumb from "@/components/Breadcrumb";
import Hamburger from "@/components/Hamburger";
import ErrorLog from "@/components/ErrorLog";
import LangSelect from "@/components/LangSelect";
import SelectedFiles from "@/components/SelectedFiles";
import responsiveMixin from "@/utils/responsiveMixin";

import { generateRouteTitle } from "@/utils/i18n";
export default {
    mixins: [responsiveMixin],
    components: {
        Breadcrumb,
        SelectedFiles,
        Hamburger,
        ErrorLog,
        LangSelect,
        UpdateWatcher: () => import("@/components/UpdateWatcher"),
    },
    computed: {
        ...mapGetters(["sidebar", "errorLogs", "user_id", "user_role", "user_settings_server_address_backend", "selectedFiles", "pandoraExplorationSelectedQueueID"]),
        isGlobalAdmin() {
            return parseInt(this.user_role, 10) === 1;
        },
        hasActiveSelections() {
            return (this.selectedFiles && this.selectedFiles.length > 0) || !!this.pandoraExplorationSelectedQueueID;
        },
        shortcutLabel() {
            if (typeof navigator !== "undefined") {
                var ua = String(navigator.platform || navigator.userAgent || "");
                if (/Mac|iPhone|iPad|iPod/i.test(ua)) {
                    return "⌘K";
                }
            }
            return "Ctrl K";
        },
    },
    methods: {
        generateRouteTitle,
        toggleSideBar() {
            this.$store.dispatch("toggleSideBar");
        },
        logoutUser() {
            this.$store
                .dispatch("userLogout")
                .then((status) => {
                    console.log("userLogout status: " + status);
                    if (status === true) {
                        location.reload();
                    }
                })
                .catch((error) => {
                    console.log(error);
                });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.navbar {
    flex: 0 0 auto;
    height: 48px;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 0 none;
    border-bottom: 1px solid rgba(148, 163, 184, 0.14);
    background: #0f172a;
    padding: 0 10px 0 8px;
    overflow: hidden;

    .left-menu {
        display: flex;
        align-items: center;
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
        gap: 4px;
        overflow: hidden;
    }

    .hamburger-container {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 34px;
        width: 34px;
        min-width: 34px;
        padding: 0;
        border-radius: 8px;
        cursor: pointer;
        transition: background-color 0.15s ease;

        &:hover {
            background-color: rgba(255, 255, 255, 0.09);
        }

        /deep/ .hamburger {
            width: 17px;
            height: 17px;
            path {
                fill: #e2e8f0;
            }
        }

        &:hover /deep/ .hamburger path {
            fill: #ffffff;
        }
    }

    .breadcrumb-container {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
    }

    .right-menu {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        height: 100%;
        gap: 4px;
        max-width: 68%;

        &:focus {
            outline: none;
        }

        .right-menu-item {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 34px;
        }

        .selected-files-inline {
            flex: 0 1 auto;
            min-width: 0;
            max-width: 440px;
            margin-right: 4px;
            overflow-x: auto;
            scrollbar-width: none;
            &::-webkit-scrollbar {
                display: none;
            }
        }

        .mobile-select-chip {
            width: 32px;
            height: 30px;
            border-radius: 999px;
            background-color: rgba(59, 130, 246, 0.16);
            color: #bfdbfe;
            border: 1px solid rgba(96, 165, 250, 0.35);
            font-size: 14px;
            transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;

            &:hover,
            &:focus {
                background-color: rgba(59, 130, 246, 0.28);
                border-color: rgba(147, 197, 253, 0.55);
                color: #ffffff;
            }
        }

        .cmd-search-trigger {
            height: 30px;
            padding: 0 8px 0 9px;
            gap: 6px;
            border-radius: 8px;
            border: 1px solid rgba(148, 163, 184, 0.34);
            background-color: rgba(255, 255, 255, 0.1);
            color: #f1f5f9;
            font-size: 12px;
            font-family: inherit;
            cursor: pointer;
            margin-right: 2px;
            transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

            &:hover,
            &:focus-visible {
                background-color: rgba(255, 255, 255, 0.18);
                border-color: rgba(129, 140, 248, 0.75);
                color: #ffffff;
                outline: none;
            }

            .cmd-search-icon {
                font-size: 14px;
                color: #e2e8f0;
            }

            &:hover .cmd-search-icon {
                color: #ffffff;
            }

            .cmd-search-text {
                font-size: 12px;
                color: #e2e8f0;
                white-space: nowrap;
            }

            .cmd-search-kbd {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                height: 18px;
                padding: 0 5px;
                border-radius: 4px;
                background-color: rgba(15, 23, 42, 0.65);
                border: 1px solid rgba(148, 163, 184, 0.38);
                color: #cbd5e1;
                font-size: 10.5px;
                font-family: inherit;
                font-weight: 600;
                line-height: 1;
                white-space: nowrap;
            }
        }

        .international {
            font-size: 17px;
            cursor: pointer;
            width: 34px;
            height: 34px;
            border-radius: 8px;
            text-align: center;
            color: #e2e8f0;
            transition: background-color 0.15s ease, color 0.15s ease;

            &:hover {
                background-color: rgba(255, 255, 255, 0.09);
                color: #ffffff;

                /deep/ i {
                    color: #ffffff;
                }
            }

            /deep/ .lang-trigger {
                border-radius: 8px;
                &:focus {
                    outline: none;
                }
                &:focus-visible {
                    box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.7);
                }
            }
        }

        .error-logs {
            color: #fcd34d;
            font-size: 17px;
            cursor: pointer;
            width: 34px;
            height: 34px;
            border-radius: 8px;
            text-align: center;
            transition: background-color 0.15s ease;

            &:hover {
                background-color: rgba(255, 255, 255, 0.09);
            }
        }

        .avatar-container {
            height: 34px;
            padding: 0 7px;
            border-radius: 8px;
            cursor: pointer;
            color: #e2e8f0;
            transition: background-color 0.15s ease, color 0.15s ease;

            &:hover {
                background-color: rgba(255, 255, 255, 0.09);
                color: #ffffff;
            }

            .avatar-wrapper {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                .user-avatar {
                    font-size: 18px;
                }
                .el-icon-caret-bottom {
                    font-size: 10px;
                    color: #94a3b8;
                }
            }
        }

        .update-watcher-item {
            padding: 0;
        }
    }

    @media only screen and (max-width: 767px) {
        height: 44px;
        padding: 0 6px 0 4px;

        .hamburger-container {
            height: 32px;
            width: 32px;
            min-width: 32px;
        }

        .right-menu {
            gap: 2px;
            max-width: none;

            .cmd-search-trigger {
                width: 32px;
                height: 32px;
                padding: 0;
                gap: 0;
                margin-right: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;

                .cmd-search-icon {
                    font-size: 15px;
                    color: #f1f5f9;
                }
            }

            .mobile-select-chip {
                width: 30px;
                height: 28px;
                font-size: 13px;
            }

            .international,
            .error-logs {
                width: 32px;
                height: 32px;
                font-size: 16px;
            }

            .avatar-container {
                height: 32px;
                padding: 0 5px;
                .avatar-wrapper .user-avatar {
                    font-size: 17px;
                }
            }
        }
    }
}
</style>
