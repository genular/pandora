<template>
    <div class="navbar" role="navigation">
        <div class="left-menu">
            <hamburger class="hamburger-container" :toggleClick="toggleSideBar" :isActive="sidebar.opened"></hamburger>
            <breadcrumb class="breadcrumb-container"></breadcrumb>
        </div>
        <div class="right-menu">
            <!-- Selected Files and Exploration IDs (shown inline on tablet/desktop; moved to sub-bar on phone) -->
            <selected-files v-if="!isMobile" class="right-menu-item selected-files-inline"></selected-files>
            <router-link v-else-if="!hasActiveSelections" to="/workspace/index" class="right-menu-item mobile-select-chip" :title="$t('components.SelectedFiles.select_file')">
                <i class="fa fa-file-o" aria-hidden="true"></i>
            </router-link>

            <error-log v-if="errorLogs.length > 0" class="right-menu-item error-logs"></error-log>
            <lang-select class="right-menu-item international"></lang-select>
            <el-dropdown class="avatar-container right-menu-item" trigger="click">
                <div class="avatar-wrapper">
                    <i class="el-icon-user-solid user-avatar" aria-hidden="true"></i>
                    <i class="el-icon-caret-bottom" aria-hidden="true"></i>
                </div>
                <el-dropdown-menu slot="dropdown">
                    <router-link to="/">
                        <el-dropdown-item>
                            {{ generateRouteTitle("dashboard") }}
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
        ...mapGetters(["sidebar", "errorLogs", "user_id", "user_settings_server_address_backend", "selectedFiles", "pandoraExplorationSelectedQueueID"]),
        hasActiveSelections() {
            return (this.selectedFiles && this.selectedFiles.length > 0) || !!this.pandoraExplorationSelectedQueueID;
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
    height: 46px;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 0 none;
    background: $ui-background;
    padding: 0 8px 0 4px;
    overflow: hidden;

    .left-menu {
        display: flex;
        align-items: center;
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
        overflow: hidden;
    }

    .hamburger-container {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 46px;
        min-width: 42px;
        padding: 0 10px;
        cursor: pointer;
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
        gap: 6px;
        max-width: 65%;

        &:focus {
            outline: none;
        }

        .right-menu-item {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 40px;
        }

        .selected-files-inline {
            flex: 0 1 auto;
            min-width: 0;
            max-width: 420px;
            overflow-x: auto;
            scrollbar-width: none;
            &::-webkit-scrollbar {
                display: none;
            }
        }

        .mobile-select-chip {
            width: 34px;
            height: 32px;
            border-radius: 4px;
            background-color: $yellow;
            color: $ui-background;
            font-size: 15px;
        }

        .international {
            font-size: 20px;
            cursor: pointer;
            width: 34px;
            text-align: center;
        }

        .error-logs {
            color: #E4D04D;
            font-size: 18px;
            cursor: pointer;
            width: 34px;
            text-align: center;
        }

        .avatar-container {
            height: 40px;
            padding: 0 4px;
            cursor: pointer;
            color: $white;

            .avatar-wrapper {
                display: inline-flex;
                align-items: center;
                gap: 2px;
                .user-avatar {
                    font-size: 22px;
                }
                .el-icon-caret-bottom {
                    font-size: 11px;
                }
            }
        }

        .update-watcher-item {
            padding: 0 4px;
        }
    }

    @media only screen and (max-width: 767px) {
        height: 42px;
        padding: 0 6px 0 2px;

        .hamburger-container {
            height: 42px;
            min-width: 38px;
            padding: 0 8px;
        }

        .right-menu {
            gap: 2px;
            max-width: none;

            .mobile-select-chip {
                width: 30px;
                height: 28px;
                font-size: 13px;
            }

            .international,
            .error-logs {
                width: 30px;
                font-size: 17px;
            }

            .avatar-container .avatar-wrapper .user-avatar {
                font-size: 19px;
            }
        }
    }
}
</style>
