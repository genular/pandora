<template>
    <div class="tags-view-container">
        <scroll-pane class="tags-view-wrapper" ref="scrollPane">
            <router-link
                ref="tag"
                class="tags-view-item"
                :class="isActive(tag) ? 'active' : ''"
                v-for="tag in visitedViews"
                :to="tag.fullPath || tag.path"
                :key="tag.path"
                @contextmenu.prevent.native="openMenu(tag, $event)"
            >
                <span v-if="isActive(tag)" class="tag-active-dot" aria-hidden="true"></span>
                <span class="tag-title">{{ formatTagTitle(tag.title) }}</span>
                <button
                    v-if="visitedViews.length > 1"
                    type="button"
                    class="tag-close-btn el-icon-close"
                    :title="closeTabLabel"
                    :aria-label="closeTabLabel + ': ' + formatTagTitle(tag.title)"
                    @click.prevent.stop="closeSelectedTag(tag)"
                ></button>
            </router-link>
        </scroll-pane>

        <div class="context-menu" v-show="visible" :style="{ left: left + 'px', top: top + 'px' }" role="menu">
            <ul class="menu-options">
                <li class="menu-option" role="menuitem" @click="closeSelectedTag(selectedTag)">{{ $t('views.layout.components.TagsView.context_menu.close') }}</li>
                <li class="menu-option" role="menuitem" @click="closeOthersTags">{{ $t('views.layout.components.TagsView.context_menu.close_others') }}</li>
                <li class="menu-option" role="menuitem" @click="closeAllTags">{{ $t('views.layout.components.TagsView.context_menu.close_all') }}</li>
            </ul>
        </div>
    </div>
</template>
<script>
import ScrollPane from "@/components/ScrollPane";
import { generateRouteTitle } from "@/utils/i18n";

const ROUTE_TITLE_FALLBACKS = {
    newAnalysis: "New Analysis",
    dataDiscovery: "Data Discovery",
};

export default {
    components: {
        ScrollPane,
    },
    data() {
        return {
            visible: false,
            top: 0,
            left: 0,
            selectedTag: {},
        };
    },
    computed: {
        visitedViews() {
            return this.$store.state.tagsView.visitedViews;
        },
        closeTabLabel() {
            return this.$te("views.layout.components.TagsView.close_tab")
                ? this.$t("views.layout.components.TagsView.close_tab")
                : "Close tab";
        },
    },
    watch: {
        $route() {
            this.addViewTags();
            this.moveToCurrentTag();
        },
        visible(value) {
            if (value) {
                window.addEventListener("click", this.closeMenu);
            } else {
                window.removeEventListener("click", this.closeMenu);
            }
        },
    },
    mounted() {
        this.addViewTags();
        this.moveToCurrentTag();
    },
    beforeDestroy() {
        window.removeEventListener("click", this.closeMenu);
    },
    methods: {
        generateRouteTitle,
        formatTagTitle(title) {
            if (!title) {
                return "";
            }
            if (this.$te("route." + title)) {
                return this.$t("route." + title);
            }
            if (this.$te("sidebar." + title)) {
                return this.$t("sidebar." + title);
            }
            if (ROUTE_TITLE_FALLBACKS[title]) {
                return ROUTE_TITLE_FALLBACKS[title];
            }
            return title;
        },
        generateRoute() {
            if (this.$route.name) {
                return this.$route;
            }
            return false;
        },
        isActive(route) {
            return route.path === this.$route.path || (Boolean(route.name) && route.name === this.$route.name);
        },
        addViewTags() {
            const route = this.generateRoute();
            if (!route) {
                return false;
            }
            this.$store.dispatch("addVisitedViews", route);
        },
        moveToCurrentTag() {
            this.$nextTick(() => {
                const tags = this.$refs.tag;
                if (!tags || !tags.length || !this.$refs.scrollPane) {
                    return;
                }
                for (var i = 0; i < tags.length; i++) {
                    var tag = tags[i];
                    var tagPath = typeof tag.to === "string"
                        ? tag.to.split("?")[0].split("#")[0]
                        : (tag.to && tag.to.path ? tag.to.path : "");
                    if (tagPath === this.$route.path) {
                        this.$refs.scrollPane.moveToTarget(tag.$el);
                        break;
                    }
                }
            });
        },
        closeSelectedTag(view) {
            this.$store.dispatch("delVisitedViews", view).then((views) => {
                if (this.isActive(view)) {
                    const latestView = views.slice(-1)[0];
                    if (latestView) {
                        this.$router.push(latestView.fullPath || latestView.path);
                    } else if (this.$route.path === "/dashboard") {
                        this.addViewTags();
                    } else {
                        this.$router.push("/dashboard");
                    }
                }
            });
        },
        closeOthersTags() {
            if (this.selectedTag && this.selectedTag.path && this.selectedTag.path !== this.$route.path) {
                this.$router.push(this.selectedTag.fullPath || this.selectedTag.path);
            }
            this.$store.dispatch("delOthersViews", this.selectedTag).then(() => {
                this.moveToCurrentTag();
            });
        },
        closeAllTags() {
            this.$store.dispatch("delAllViews").then(() => {
                if (this.$route.path === "/dashboard") {
                    this.addViewTags();
                    this.moveToCurrentTag();
                } else {
                    this.$router.push("/dashboard");
                }
            });
        },
        openMenu(tag, e) {
            if (this.$store.state.tagsView.visitedViews.length > 1) {
                const menuMinWidth = 170;
                const menuHeight = 130;
                const maxLeft = Math.max(8, window.innerWidth - menuMinWidth - 8);
                const maxTop = Math.max(8, window.innerHeight - menuHeight - 8);

                this.visible = true;
                this.selectedTag = tag;

                this.left = Math.min(Math.max(8, e.clientX), maxLeft);
                this.top = Math.min(Math.max(8, e.clientY), maxTop);
            }
        },
        closeMenu() {
            this.visible = false;
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.tags-view-container {
    flex: 0 0 auto;
    width: 100%;
    height: 36px;
    position: relative;
    z-index: 100;
    padding: 0 10px;
    border-bottom: 1px solid #e2e8f0;
    background: #ffffff;

    .tags-view-wrapper {
        height: 36px;

        .tags-view-item {
            display: inline-flex;
            align-items: center;
            position: relative;
            height: 26px;
            line-height: 26px;
            color: #475569;
            background: #f1f5f9;
            border: 1px solid transparent;
            border-radius: 7px;
            padding: 0 10px;
            font-size: 12.5px;
            font-weight: 500;
            margin-right: 6px;
            flex: 0 0 auto;
            overflow: hidden;
            transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;

            &:hover {
                background-color: #e2e8f0;
                color: #0f172a;
            }

            &.active {
                background-color: #0f172a;
                border-color: #0f172a;
                color: #ffffff;
                font-weight: 600;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.14);

                .tag-close-btn {
                    color: #94a3b8;

                    &:hover,
                    &:focus {
                        background-color: rgba(255, 255, 255, 0.18);
                        color: #ffffff;
                    }
                }
            }
        }
    }

    .tag-active-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #3b82f6;
        margin-right: 6px;
        flex: 0 0 auto;
    }

    .tag-title {
        white-space: nowrap;
        line-height: 1;
    }

    .context-menu {
        position: fixed;
        z-index: 1001;
        min-width: 156px;
        background-color: #ffffff;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06);
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 4px;

        .menu-options {
            list-style: none;
            padding: 0;
            margin: 0;

            .menu-option {
                font-size: 13px;
                font-weight: 500;
                color: #334155;
                padding: 8px 14px;
                line-height: 1.35;
                border-radius: 6px;
                cursor: pointer;
                transition: background-color 0.13s ease, color 0.13s ease;

                &:hover {
                    background-color: #f1f5f9;
                    color: #0f172a;
                }
            }
        }
    }
}

.tags-view-wrapper {
    .tags-view-item {
        .el-icon-close {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 0;
            background: transparent;
            color: #64748b;
            padding: 0;
            cursor: pointer;
            margin-left: 6px;
            margin-right: -3px;
            width: 16px;
            height: 16px;
            line-height: 16px;
            border-radius: 50%;
            text-align: center;
            transition: background-color 0.15s ease, color 0.15s ease;
            font-weight: 700;
            font-size: 10px;

            &:hover,
            &:focus {
                background-color: rgba(15, 23, 42, 0.12);
                color: #0f172a;
                outline: none;
            }

            &:focus-visible {
                box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.55);
            }
        }
    }
}

@media (max-width: 767px) {
    .tags-view-container {
        height: 32px;
        padding: 0 8px;

        .tags-view-wrapper {
            height: 32px;

            .tags-view-item {
                height: 23px;
                line-height: 23px;
                font-size: 11.5px;
                padding: 0 8px;
                margin-right: 5px;
                border-radius: 6px;
            }
        }

        .tag-active-dot {
            width: 5px;
            height: 5px;
            margin-right: 5px;
        }
    }
}
</style>
