<template>
    <div class="menu-wrapper">
        <div v-for="item in visibleRoutes" :key="item.name || item.path">
            <el-menu-item
                v-if="item.children.length === 1 && !item.children[0].children"
                :index="resolvePath(item.path, item.children[0].path)"
                :class="{ 'submenu-title-noDropdown': !isNest }"
                @click="checkRouteAction($event, { name: item.children[0].name, meta: item.children[0].meta, path: resolvePath(item.path, item.children[0].path) })"
            >
                <i v-if="item.children[0].meta && item.children[0].meta.icon" :class="item.children[0].meta.icon" aria-hidden="true"></i>
                <span slot="title" v-if="item.children[0].meta && item.children[0].meta.title">{{ generateRouteTitle(item.children[0].meta.title) }}</span>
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
                    </el-menu-item>
                </div>
            </el-submenu>
        </div>
    </div>
</template>
<script>
import { generateRouteTitle } from "@/utils/i18n";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "SidebarItem",
    mixins: [responsiveMixin],

    computed: {
        visibleRoutes() {
            if (!Array.isArray(this.routes)) {
                return [];
            }
            return this.routes.filter(function (item) {
                return !item.hidden && item.children;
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
        currentRouteName() {
            return this.$route.path;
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
        // Some menu Items must have disabled class because they can only be used if some specific file is selected

        generateMenuClass: function (childItem) {
            let cssClass = "ready";

            // Check if there is any meta set for given route
            if (childItem && childItem.meta && childItem.meta.restrictions) {
                // Check if given meta contains any specific file restrictions
                if (childItem.meta.restrictions.file === true) {
                    cssClass = "notready";

                    if (this.selectedFiles.length > 0) {
                        if (childItem.meta.restrictions.extension.includes(this.selectedFiles[0].extension)) {
                            cssClass = "ready";
                        }
                    }
                }

                // Check if given meta contains any specific file restrictions
                if (childItem.meta.restrictions.action === true) {
                    cssClass = "notready";
                    if (this.$store.getters.hasOwnProperty(childItem.meta.restrictions.actionType)) {
                        if (childItem.meta.restrictions.checkType === "string") {
                            if (this.$store.getters[childItem.meta.restrictions.actionType] !== "") {
                                cssClass = "ready";
                            }
                        }
                    }
                }
            }
            // If we are browsing current path but that path is not valid anymore lets redirect user to main page
            if (cssClass === "notready" && childItem && childItem.name && this.$router.currentRoute.name === childItem.name) {
                this.$router.push({
                    path: "/",
                });
            }

            return cssClass;
        },
        checkRouteAction: function (event, data) {
            // If we are already on that page close compact drawer and do nothing else
            if (data.path === this.currentRouteName) {
                if (this.isCompact) {
                    this.$store.dispatch("closeSideBar", { withoutAnimation: false });
                }
                return;
            }

            let pass = false;

            if (this.generateMenuClass(data) === "ready") {
                pass = true;
            }

            if (pass === true) {
                this.$router.push({
                    path: data.path,
                });
                if (this.isCompact) {
                    this.$store.dispatch("closeSideBar", { withoutAnimation: false });
                }
            } else {
                this.$message({
                    message: this.$t("views.layout.components.Sidebar.action_not_allowed"),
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
    .notready {
        background: repeating-linear-gradient(-55deg, #222, #222 10px, #333 10px, #333 29px);
        opacity: 0.5;
        cursor: default;
    }
    .el-menu-item {
        color: #ffffff;
        height: 50px;
        line-height: 50px;
        font-size: 18px;
    }
    .is-active {
        background-color: $ui-background-secondary !important;

        &:before {
            content: "";
            display: block;
            position: absolute;
            width: 5px;
            background-color: $pink;
            height: 50px;
            left: 0;
        }
    }
}

.showSidebar {
    .menu-wrapper {
        .is-active {
            &:before {
                content: "";
                display: block;
                position: absolute;
                width: 5px;
                background-color: $pink;
                height: 50px;
                left: 0;
            }
        }
    }
}
.hideSidebar {
    .menu-wrapper {
        .is-active {
            &:before {
                content: "";
                display: block;
                position: absolute;
                width: 5px;
                background-color: $pink;
                height: 50px;
                left: 0;
            }
        }
    }
}
</style>
