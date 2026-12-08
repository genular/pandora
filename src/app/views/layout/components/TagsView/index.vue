<template>
    <div class="tags-view-container">
        <scroll-pane class="tags-view-wrapper" ref="scrollPane">
            <router-link
                ref="tag"
                class="tags-view-item"
                :class="isActive(tag) ? 'active' : ''"
                v-for="tag in visitedViews"
                :to="tag.path"
                :key="tag.path"
                @contextmenu.prevent.native="openMenu(tag, $event)"
            >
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
        ScrollPane
    },
    data() {
        return {
            visible: false,
            top: 0,
            left: 0,
            selectedTag: {}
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
        }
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
        }
    },
    mounted() {
        this.addViewTags();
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
            return route.path === this.$route.path || route.name === this.$route.name;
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
                for (const tag of tags) {
                    if (tag.to === this.$route.path) {
                        this.$refs.scrollPane.moveToTarget(tag.$el);
                        break;
                    }
                }
            });
        },
        closeSelectedTag(view) {
            this.$store.dispatch("delVisitedViews", view).then(views => {
                if (this.isActive(view)) {
                    const latestView = views.slice(-1)[0];
                    if (latestView) {
                        this.$router.push(latestView.path);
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
                this.$router.push(this.selectedTag.path);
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
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";
.tags-view-container {
    flex: 0 0 auto;
    width: 100%;
    height: 34px;
    position: relative;
    z-index: 100;
    padding: 0 8px;
    border-bottom: 1px solid #e6e8f0;
    background: #fafbfe;

    .tags-view-wrapper {
        height: 34px;
        .tags-view-item {
            display: inline-flex;
            align-items: center;
            position: relative;
            height: 25px;
            line-height: 25px;
            color: #4a4d5c;
            background: #eceef5;
            border: 1px solid #dcdfea;
            border-radius: 4px;
            padding: 0 9px;
            font-size: 12.5px;
            font-weight: 500;
            margin-right: 5px;
            flex: 0 0 auto;
            overflow: hidden;
            transition: background-color 0.15s ease, color 0.15s ease;

            &:hover {
                background-color: #e2e5f0;
                color: #1f222d;
            }

            &.active {
                background-color: $ui-background;
                border-color: $ui-background;
                color: #ffffff;
                padding-left: 11px;
                &::before {
                    content: "";
                    display: block;
                    position: absolute;
                    width: 3px;
                    background-color: #e3006e;
                    height: 100%;
                    left: 0;
                    top: 0;
                }
            }
        }
    }
    .context-menu {
        position: fixed;
        z-index: 1001;
        background-color: #ffffff;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
        border: 1px solid #e4e7ed;
        border-radius: 3px;

        .menu-options {
            list-style: none;
            padding: 0;
            margin: 0;

            .menu-option {
                font-size: 14px;
                padding: 10px 32px 10px 16px;
                line-height: 20px;
                cursor: pointer;

                &:hover {
                    background: rgb(239, 240, 249);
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
            color: inherit;
            padding: 0;
            cursor: pointer;
            margin-left: 6px;
            width: 18px;
            height: 18px;
            line-height: 18px;
            border-radius: 50%;
            text-align: center;
            transition: background-color 0.2s ease, color 0.2s ease;
            font-weight: bold;
            font-size: 11px;
            &:hover,
            &:focus {
                background-color: #e3006e;
                color: #FFFFFF;
                outline: none;
            }
            &:focus-visible {
                box-shadow: 0 0 0 2px rgba(227, 0, 110, 0.45);
            }
        }
    }
}

@media (max-width: 767px) {
    .tags-view-container {
        height: 30px;
        padding: 0 6px;

        .tags-view-wrapper {
            height: 30px;

            .tags-view-item {
                height: 22px;
                line-height: 22px;
                font-size: 11.5px;
                padding: 0 7px;
                margin-right: 4px;

                &.active {
                    padding-left: 9px;
                }
            }
        }
    }
}
</style>
