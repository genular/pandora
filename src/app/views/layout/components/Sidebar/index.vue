<template>
    <div class="sidebar-wrapper">
        <scroll-bar class="sidebar-scroll">
            <el-menu class="sidebar-menu" mode="vertical" :default-active="$route.path" :collapse="isCollapse">
                <sidebar-item :routes="permission_routers"></sidebar-item>
            </el-menu>
        </scroll-bar>
        <server-load :currentServerLoad="currentServerLoad"></server-load>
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

// Import fetchServerLoad from api/backend
// import { fetchServerLoad } from "@/api/backend";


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
            serverLoadUpdate: null,
            serverLoadUpdateInterval: 15000
        };
    },
    computed: {
        ...mapGetters(["permission_routers", "sidebar", "backendServerLoad"]),
        isCollapse() {
            return !this.isCompact && !this.sidebar.opened;
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this.updateServerLoad();
        this.setUpdateInterval();
    },
    methods: {
        setUpdateInterval(){
            if (this.serverLoadUpdate) {
                clearInterval(this.serverLoadUpdate);
            }
            this.serverLoadUpdate = setInterval(() => {
                this.updateServerLoad();
            }, this.serverLoadUpdateInterval);
        },
        updateServerLoad() {
            this.$store
                .dispatch("setBackendServerLoad")
                .then(status => {
                    if (status === true && this.backendServerLoad && "cpu" in this.backendServerLoad) {
                        this.currentServerLoad = this.backendServerLoad.cpu;

                        if (this.currentServerLoad > 75 && this.serverLoadUpdateInterval === 15000) {
                            this.serverLoadUpdateInterval = 60000;
                            this.setUpdateInterval();
                        } else if (this.currentServerLoad < 75 && this.serverLoadUpdateInterval === 60000) {
                            this.serverLoadUpdateInterval = 15000;
                            this.setUpdateInterval();
                        }
                    }
                })
                .catch(error => {
                    console.log("==> setBackendServerLoad: ")
                    console.log(error);
                });
        }
    },
    beforeDestroy() {
        if (this.serverLoadUpdate) {
            clearInterval(this.serverLoadUpdate);
        }
    }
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
