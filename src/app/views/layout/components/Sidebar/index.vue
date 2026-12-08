<template>
    <div class="sidebar-wrapper">
        <scroll-bar class="sidebar-scroll">
            <el-menu class="sidebar-menu" mode="vertical" :default-active="$route.path" :collapse="isCollapse">
                <sidebar-item :routes="permission_routers"></sidebar-item>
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
            currentServerLoad: 0,
        };
    },
    computed: {
        ...mapGetters(["permission_routers", "sidebar", "backendServerLoad"]),
        isCollapse() {
            return !this.isCompact && !this.sidebar.opened;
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
    width: 100%;
    overflow: hidden;
}

.sidebar-scroll {
    flex: 1 1 auto;
    min-height: 0;
}
</style>
