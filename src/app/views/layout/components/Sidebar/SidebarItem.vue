<template>
    <div class="menu-wrapper">
        <div v-for="item in visibleRoutes" :key="item.name || item.path">
            <el-menu-item
                v-if="hasOneShowingChild(item) && !(item.meta && item.meta.alwaysShow)"
                :index="resolvePath(item.path, getOnlyShowingChild(item).path)"
                :class="{ 'submenu-title-noDropdown': !isNest }"
                @click="checkRouteAction($event, { name: getOnlyShowingChild(item).name, meta: getOnlyShowingChild(item).meta, path: resolvePath(item.path, getOnlyShowingChild(item).path) })"
            >
                <i v-if="getOnlyShowingChild(item).meta && getOnlyShowingChild(item).meta.icon" :class="getOnlyShowingChild(item).meta.icon" aria-hidden="true"></i>
                <span slot="title" v-if="getOnlyShowingChild(item).meta && getOnlyShowingChild(item).meta.title">{{ generateRouteTitle(getOnlyShowingChild(item).meta.title) }}</span>
            </el-menu-item>

            <el-submenu v-else :index="item.name || item.path">
                <div slot="title">
                    <i v-if="item.meta && item.meta.icon" :class="item.meta.icon" aria-hidden="true"></i>
                    <span v-if="item.meta && item.meta.title" :title="generateRouteTitle(item.meta.title)">{{ generateRouteTitle(item.meta.title) }}</span>
                </div>
                <div v-for="child in getVisibleChildren(item)" :key="child.name || child.path">
                    <sidebar-item
                        :is-nest="true"
                        class="nest-menu"
                        v-if="child.children && child.children.length > 0"
                        :routes="[child]"
                    >
                    </sidebar-item>
                    <el-menu-item
                        v-else
                        :index="resolvePath(item.path, child.path)"
                        :class="generateMenuClass(child)"
                        @click="checkRouteAction($event, { name: child.name, meta: child.meta, path: resolvePath(item.path, child.path) })"
                    >
                        <i v-if="child.meta && child.meta.icon" :class="child.meta.icon" aria-hidden="true"></i>
                        <span slot="title" v-if="child.meta && child.meta.title">{{ generateRouteTitle(child.meta.title) }}</span>
                        <i
                            v-if="generateMenuClass(child) === 'notready'"
                            class="fa fa-lock restriction-lock-hint"
                            aria-hidden="true"
                        ></i>
                    </el-menu-item>
                </div>
            </el-submenu>
        </div>
    </div>
</template>
<script>
import { generateRouteTitle } from "@/utils/i18n";
import responsiveMixin from "@/utils/responsiveMixin";
import { parsePositiveInt } from "@/utils/viewState";

export default {
    name: "SidebarItem",
    mixins: [responsiveMixin],

    computed: {
        visibleRoutes() {
            if (!Array.isArray(this.routes)) {
                return [];
            }
            var userRole = this.$store && this.$store.getters ? parseInt(this.$store.getters.user_role, 10) || 0 : 0;
            return this.routes.filter(function (item) {
                if (!item || item.hidden || !item.children) {
                    return false;
                }
                if (item.meta && Array.isArray(item.meta.roles) && item.meta.roles.length > 0) {
                    if (userRole !== 1 && item.meta.roles.indexOf(userRole) === -1) {
                        return false;
                    }
                }
                return true;
            });
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
        },
        selectedQueueID() {
            return this.$store.getters.pandoraExplorationSelectedQueueID;
        },
        currentRouteName() {
            return this.$route.path;
        },
    },
    watch: {
        selectedFiles() {
            this.enforceCurrentRouteRestrictions();
        },
        selectedQueueID() {
            this.enforceCurrentRouteRestrictions();
        },
        $route() {
            this.enforceCurrentRouteRestrictions();
        },
    },
    props: {
        routes: {
            type: Array,
        },
        isNest: {
            type: Boolean,
            default: false,
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this.enforceCurrentRouteRestrictions();
    },
    methods: {
        generateRouteTitle,
        resolvePath(basePath, childPath) {
            const base = basePath === "/" ? "" : (basePath || "").replace(/\/+$/, "");
            const child = (childPath || "").replace(/^\/+/, "");
            return base + "/" + child;
        },
        getVisibleChildren(item) {
            if (!item || !Array.isArray(item.children)) {
                return [];
            }
            return item.children.filter(function (child) {
                return !child.hidden;
            });
        },
        hasOneShowingChild(item) {
            const showing = this.getVisibleChildren(item);
            return showing.length === 1 && (!showing[0].children || showing[0].children.length === 0);
        },
        getOnlyShowingChild(item) {
            const showing = this.getVisibleChildren(item);
            return showing[0] || {};
        },
        matchesAllowedExtension(file, allowedExtensions) {
            if (!file || !Array.isArray(allowedExtensions) || allowedExtensions.length === 0) {
                return false;
            }
            const normalizedAllowed = allowedExtensions.map(function (ext) {
                return String(ext || "").replace(/^\./, "").toLowerCase();
            });
            let fileExt = "";
            if (file.extension) {
                fileExt = String(file.extension).replace(/^\./, "").toLowerCase();
            } else if (file.basename) {
                const extMatch = String(file.basename).match(/\.([^.]+)$/);
                fileExt = extMatch ? extMatch[1].toLowerCase() : "";
            }
            if (fileExt && normalizedAllowed.indexOf(fileExt) !== -1) {
                return true;
            }
            if (normalizedAllowed.indexOf("csv") !== -1 && file.basename) {
                return /\.csv$/i.test(String(file.basename));
            }
            return false;
        },
        getRestrictionFailure(childItem) {
            if (!childItem || !childItem.meta || !childItem.meta.restrictions) {
                return null;
            }
            const restrictions = childItem.meta.restrictions;
            // Check file restrictions (case-insensitive extension check)
            if (restrictions.file === true) {
                const hasValidFile =
                    Array.isArray(this.selectedFiles) &&
                    this.selectedFiles.length > 0 &&
                    this.matchesAllowedExtension(this.selectedFiles[0], restrictions.extension);
                if (!hasValidFile) {
                    return "file";
                }
            }
            // Check Vuex action/selection restrictions
            if (restrictions.action === true) {
                const getterKey = restrictions.actionType;
                let actionSatisfied = false;
                if (getterKey && Object.prototype.hasOwnProperty.call(this.$store.getters, getterKey)) {
                    const getterVal = this.$store.getters[getterKey];
                    if (restrictions.checkType === "string") {
                        actionSatisfied =
                            (typeof getterVal === "string" && getterVal.trim() !== "") ||
                            (typeof getterVal === "number" && isFinite(getterVal) && getterVal > 0);
                    }
                }
                if (!actionSatisfied) {
                    return "action";
                }
            }
            return null;
        },
        // Pure helper: some menu items have disabled styling until prerequisites are met
        generateMenuClass: function (childItem) {
            return this.getRestrictionFailure(childItem) === null ? "ready" : "notready";
        },
        enforceCurrentRouteRestrictions() {
            if (this.isNest || !this.$route || !this.$route.meta || !this.$route.meta.restrictions) {
                return;
            }
            if (this.$route.path === "/" || this.$route.path === "/dashboard") {
                return;
            }
            var restrictions = this.$route.meta.restrictions;
            var query = this.$route.query || {};
            var failure = this.getRestrictionFailure(this.$route);
            if (failure === "action" && restrictions.actionType === "pandoraExplorationSelectedQueueID" && parsePositiveInt(query.queue) !== null) {
                return;
            }
            if (failure === "file" && restrictions.file === true && parsePositiveInt(query.file) !== null) {
                return;
            }
            if (failure !== null) {
                this.$router.push({
                    path: "/",
                });
            }
        },
        getRestrictionHintMessage(data, reason) {
            if (reason === "file") {
                if (this.$te("views.layout.components.Sidebar.select_csv_first")) {
                    return this.$t("views.layout.components.Sidebar.select_csv_first");
                }
                return "Select a CSV file in Workspace first";
            }
            if (reason === "action") {
                if (this.$te("views.layout.components.Sidebar.select_completed_task_first")) {
                    return this.$t("views.layout.components.Sidebar.select_completed_task_first");
                }
                return "Select a completed task on Dashboard first";
            }
            return this.$t("views.layout.components.Sidebar.action_not_allowed");
        },
        checkRouteAction: function (event, data) {
            // If we are already on that page close compact drawer and do nothing else
            if (data.path === this.currentRouteName) {
                if (this.isCompact) {
                    this.$store.dispatch("closeSideBar", { withoutAnimation: false });
                }
                return;
            }

            const failureReason = this.getRestrictionFailure(data);

            if (failureReason === null) {
                this.$router.push({
                    path: data.path,
                });
                if (this.isCompact) {
                    this.$store.dispatch("closeSideBar", { withoutAnimation: false });
                }
            } else {
                this.$message({
                    message: this.getRestrictionHintMessage(data, failureReason),
                    type: "warning",
                });
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.menu-wrapper {
    .el-menu-item {
        position: relative;
        color: #cbd5e1;
        background-color: transparent;
        height: 44px;
        line-height: 44px;
        font-size: 14px;
        font-weight: 500;
        transition: background-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;

        /deep/ .fa-icon,
        > i {
            color: #94a3b8;
            transition: color 0.15s ease;
        }

        &:hover,
        &:focus {
            background-color: rgba(148, 163, 184, 0.1) !important;
            color: #f8fafc;

            /deep/ .fa-icon,
            > i {
                color: #e2e8f0;
            }
        }
    }

    /deep/ .el-submenu {
        > .el-submenu__title {
            color: #cbd5e1;
            background-color: transparent;
            height: 44px;
            line-height: 44px;
            font-size: 14px;
            font-weight: 500;
            transition: background-color 0.15s ease, color 0.15s ease;

            .fa-icon,
            i {
                color: #94a3b8;
                transition: color 0.15s ease;
            }

            .el-submenu__icon-arrow {
                color: #64748b;
                font-size: 12px;
            }

            &:hover,
            &:focus {
                background-color: rgba(148, 163, 184, 0.1) !important;
                color: #f8fafc;

                .fa-icon,
                i {
                    color: #e2e8f0;
                }
            }
        }

        > .el-menu {
            background-color: rgba(2, 6, 23, 0.28) !important;
        }
    }

    .notready {
        background: transparent !important;
        opacity: 0.45;
        color: #94a3b8;
        cursor: not-allowed;
        padding-right: 30px !important;

        .restriction-lock-hint {
            position: absolute;
            right: 12px;
            top: 50%;
            transform: translateY(-50%);
            font-size: 11px;
            color: #64748b;
            opacity: 0.25;
            transition: opacity 0.15s ease, color 0.15s ease;
            pointer-events: none;
        }

        &:hover,
        &:focus {
            opacity: 0.62;
            background-color: rgba(148, 163, 184, 0.06) !important;
            color: #cbd5e1;

            .restriction-lock-hint {
                opacity: 0.9;
                color: #94a3b8;
            }
        }
    }

    .is-active {
        background-color: rgba(59, 130, 246, 0.18) !important;
        color: #ffffff !important;
        font-weight: 600;

        /deep/ .fa-icon,
        > i {
            color: #60a5fa !important;
        }

        &:before {
            content: "";
            display: block;
            position: absolute;
            width: 3px;
            background-color: #3b82f6;
            height: 100%;
            left: 0;
            top: 0;
        }

        &:hover,
        &:focus {
            background-color: rgba(59, 130, 246, 0.24) !important;
            color: #ffffff !important;
        }
    }
}

.showSidebar,
.hideSidebar {
    .menu-wrapper {
        .is-active {
            &:before {
                content: "";
                display: block;
                position: absolute;
                width: 3px;
                background-color: #3b82f6;
                height: 100%;
                left: 0;
                top: 0;
            }
        }
    }
}
</style>
