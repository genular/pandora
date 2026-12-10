<template>
    <el-breadcrumb class="app-breadcrumb" separator-class="el-icon-arrow-right">
        <el-breadcrumb-item v-for="(item, index) in visibleLevelList" :key="item.path + '_' + index">
            <span
                v-if="item.redirect === 'noredirect' || index === visibleLevelList.length - 1"
                class="no-redirect"
                :class="{ 'is-leaf': index === visibleLevelList.length - 1 }"
                :title="formatBreadcrumbTitle(item)"
            >
                {{ formatBreadcrumbTitle(item) }}
            </span>
            <router-link v-else :to="item.redirect || item.path">{{ formatBreadcrumbTitle(item) }}</router-link>
        </el-breadcrumb-item>
    </el-breadcrumb>
</template>
<script>
import { generateRouteTitle } from "@/utils/i18n";
import responsiveMixin from "@/utils/responsiveMixin";

const ROUTE_TITLE_FALLBACKS = {
    newAnalysis: "New Analysis",
    dataDiscovery: "Data Discovery",
};

export default {
    mixins: [responsiveMixin],
    created() {
        this.getBreadcrumb();
    },
    data() {
        return {
            levelList: [],
        };
    },
    computed: {
        titledLevelList() {
            return (this.levelList || []).filter((item) => item.meta && (item.meta.title || item.meta.tabTitle));
        },
        visibleLevelList() {
            const items = this.titledLevelList;
            if (this.isMobile && items.length > 1) {
                return [items[items.length - 1]];
            }
            return items;
        },
    },
    watch: {
        $route() {
            this.getBreadcrumb();
        },
    },
    methods: {
        generateRouteTitle,
        formatBreadcrumbTitle(item) {
            const meta = item && item.meta ? item.meta : {};
            const key = this.isMobile && meta.tabTitle ? meta.tabTitle : (meta.title || meta.tabTitle || "");
            if (!key) {
                return "";
            }
            if (this.$te("route." + key)) {
                return this.$t("route." + key);
            }
            if (this.$te("sidebar." + key)) {
                return this.$t("sidebar." + key);
            }
            if (ROUTE_TITLE_FALLBACKS[key]) {
                return ROUTE_TITLE_FALLBACKS[key];
            }
            return key;
        },
        getBreadcrumb() {
            let matched = this.$route.matched.filter((item) => item.name);
            const first = matched[0];
            if (first && first.name !== "dashboard") {
                matched = [
                    {
                        path: "/dashboard",
                        meta: {
                            title: "dashboard", // i18n-ignore: router meta key resolved via generateRouteTitle()
                        },
                    },
                ].concat(matched);
            }
            this.levelList = matched;
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.app-breadcrumb.el-breadcrumb {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    white-space: nowrap;
    overflow: hidden;
    font-size: 13.5px;
    height: 100%;
    line-height: 1.3;
    margin-left: 4px;
    max-width: 100%;

    /deep/ .el-breadcrumb__item {
        display: inline-flex;
        align-items: center;
        float: none;
        min-width: 0;
        line-height: 1.3;
        &:last-child {
            flex: 0 1 auto;
            overflow: hidden;
            .el-breadcrumb__separator {
                display: none;
            }
        }
    }

    /deep/ .el-breadcrumb__inner {
        display: inline-flex;
        align-items: center;
        line-height: 1.3;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: #94a3b8;
    }

    /deep/ .el-breadcrumb__separator {
        display: inline-flex;
        align-items: center;
        line-height: 1;
        margin: 0 7px;
        font-size: 11px;
        font-weight: 600;
        color: #475569;
    }

    .no-redirect {
        color: #94a3b8;
        font-weight: 500;
        cursor: text;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 1.3;
        max-width: 100%;

        &.is-leaf {
            color: #f8fafc;
            font-weight: 600;
        }
    }

    /deep/ .el-breadcrumb__inner.is-link,
    /deep/ .el-breadcrumb__inner a {
        color: #94a3b8;
        font-weight: 500;
        transition: color 0.15s ease;

        &:hover,
        &:focus {
            color: #f8fafc;
        }
    }

    @media only screen and (max-width: 767px) {
        font-size: 13.5px;
        margin-left: 2px;

        .no-redirect {
            color: #f8fafc;
            font-weight: 600;
        }
    }
}
</style>
