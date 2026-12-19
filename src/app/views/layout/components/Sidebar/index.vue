<template>
    <div class="sidebar-wrapper">
        <router-link
            to="/dashboard"
            class="sidebar-brand"
            :class="{ 'is-collapsed': isCollapse }"
            :title="$t('views.layout.components.Sidebar.brand_title')"
            @click.native="handleBrandClick"
        >
            <span class="sidebar-brand__icon" aria-hidden="true">
                <img :src="brandLogo" alt="" class="sidebar-brand__logo" width="28" height="28" />
            </span>
            <span v-if="!isCollapse" class="sidebar-brand__wordmark">PANDORA</span>
            <span v-if="!isCollapse" class="sidebar-brand__version">v{{ shortVersion }}</span>
        </router-link>

        <scroll-bar class="sidebar-scroll">
            <el-menu class="sidebar-menu" mode="vertical" :default-active="$route.path" :collapse="isCollapse">
                <sidebar-item :routes="effectiveRoutes"></sidebar-item>
            </el-menu>
        </scroll-bar>
        <server-load :currentServerLoad="currentServerLoad" :serverLoadInfo="backendServerLoad"></server-load>
        <genular-bottom></genular-bottom>
    </div>
</template>

<script>
import { mapGetters } from "vuex";

import ScrollBar from "@/components/ScrollBar";
import SidebarItem from "./SidebarItem";

import GenularBottom from "@/components/GenularBottom";

import ServerLoad from "@/components/ServerLoad";
import responsiveMixin from "@/utils/responsiveMixin";
import { createVisibilityPoller } from "@/utils/visibilityPoll";
import brandLogo from "@/assets/logo/png/logo-mark-128.png";

export default {
    name: "Sidebar",
    mixins: [responsiveMixin],
    components: {
        SidebarItem,
        ScrollBar,
        GenularBottom,
        ServerLoad,
    },
    data() {
        return {
            brandLogo: brandLogo,
            currentServerLoad: 0,
        };
    },
    computed: {
        ...mapGetters(["permission_routers", "sidebar", "backendServerLoad"]),
        effectiveRoutes() {
            if (Array.isArray(this.permission_routers) && this.permission_routers.length > 0) {
                return this.permission_routers;
            }
            if (this.$router && this.$router.options && Array.isArray(this.$router.options.routes)) {
                return this.$router.options.routes;
            }
            return [];
        },
        isCollapse() {
            return !this.isCompact && !this.sidebar.opened;
        },
        shortVersion() {
            const raw =
                this.$store && this.$store.getters && this.$store.getters.packageVersion
                    ? String(this.$store.getters.packageVersion).trim().replace(/^v/i, "")
                    : "";
            if (!raw || raw === "N/A") {
                return "2.1";
            }
            const parts = raw.split(".");
            if (parts.length >= 2) {
                return parts[0] + "." + parts[1];
            }
            return raw;
        },
    },
    watch: {
        "sidebar.opened"(opened) {
            if (opened && this._serverLoadPoller) {
                this._serverLoadPoller.trigger();
            }
        },
    },
    created() {
        this._serverLoadPoller = null;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._serverLoadPoller = createVisibilityPoller({
            fn: () => this.updateServerLoad(),
            getInterval: () => (this.currentServerLoad > 75 ? 60000 : 15000),
            shouldRun: () => this.shouldPollServerLoad(),
            immediate: true,
        });
    },
    methods: {
        handleBrandClick() {
            if (this.isCompact && this.sidebar && this.sidebar.opened) {
                this.$store.dispatch("closeSideBar", { withoutAnimation: false });
            }
        },
        shouldPollServerLoad() {
            if (!this.sidebar || !this.sidebar.opened) {
                return false;
            }
            if (typeof window !== "undefined" && window.innerHeight < 600) {
                return false;
            }
            return true;
        },
        updateServerLoad() {
            return this.$store
                .dispatch("setBackendServerLoad")
                .then((status) => {
                    const loadData = this.backendServerLoad;
                    if (status === true && loadData) {
                        let rawLoad = null;
                        if (typeof loadData.load_pct !== "undefined" && loadData.load_pct !== null) {
                            rawLoad = Number(loadData.load_pct);
                        } else if (typeof loadData.cpu !== "undefined" && loadData.cpu !== null) {
                            rawLoad = Number(loadData.cpu);
                        }
                        if (rawLoad !== null && isFinite(rawLoad)) {
                            this.currentServerLoad = rawLoad;
                        }
                    }
                })
                .catch((error) => {
                    console.log("==> setBackendServerLoad: ");
                    console.log(error);
                });
        },
    },
    beforeDestroy() {
        if (this._serverLoadPoller) {
            this._serverLoadPoller.stop();
            this._serverLoadPoller = null;
        }
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.sidebar-wrapper {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 100%;
    width: 100%;
    overflow: hidden;
    background-color: #0f172a;
    border-right: 1px solid rgba(148, 163, 184, 0.12);
}

.sidebar-brand {
    flex: 0 0 auto;
    display: flex !important;
    align-items: center;
    gap: 10px;
    height: 48px;
    width: 100%;
    padding: 0 16px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    text-decoration: none;
    background-color: #0f172a;
    transition: background-color 0.15s ease, padding 0.2s ease;
    box-sizing: border-box;
    overflow: hidden;

    &:hover {
        background-color: rgba(255, 255, 255, 0.04);
    }

    &.is-collapsed {
        padding: 0;
        justify-content: center;
        gap: 0;
    }
}

.sidebar-brand__icon {
    flex: 0 0 28px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

.sidebar-brand__logo {
    display: block;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    object-fit: contain;
    filter: drop-shadow(0 2px 6px rgba(209, 28, 92, 0.35));
    transition: transform 0.18s ease, filter 0.18s ease;
}

.sidebar-brand:hover .sidebar-brand__logo {
    transform: scale(1.05);
    filter: drop-shadow(0 2px 9px rgba(253, 158, 2, 0.42));
}

.sidebar-brand__wordmark {
    font-size: 14.5px;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: #f8fafc;
    line-height: 1;
    white-space: nowrap;
}

.sidebar-brand__version {
    margin-left: auto;
    font-size: 10px;
    font-weight: 600;
    color: #94a3b8;
    background-color: rgba(148, 163, 184, 0.12);
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 999px;
    padding: 2px 7px;
    line-height: 1.25;
    white-space: nowrap;
}

.sidebar-scroll {
    flex: 1 1 0%;
    height: auto !important;
    min-height: 0;
    background-color: #0f172a;

    /deep/ .scroll-wrapper {
        padding: 6px 0;
    }
}

.sidebar-menu {
    background-color: #0f172a !important;
    border-right: none !important;
}

@media only screen and (max-width: 767px) {
    .sidebar-brand {
        height: 44px;
    }
}
</style>
