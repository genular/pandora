<template>
    <div id="app" :class="'device-' + device">
        <connection-banner></connection-banner>
        <router-view></router-view>
    </div>
</template>

<script>
import { mapGetters } from "vuex";
import { debounce } from "@/utils/helpers";
import ConnectionBanner from "@/components/ConnectionBanner";
import { initConnectionMonitor, teardownConnectionMonitor } from "@/utils/connectionMonitor";

export default {
    name: "APP",
    components: {
        "connection-banner": ConnectionBanner,
    },
    computed: {
        ...mapGetters(["device"]),
    },
    mounted() {
        initConnectionMonitor();
        this._handleViewportResize = debounce(() => {
            this.$store.dispatch("setViewportWidth", window.innerWidth);
        }, 120);
        this.$store.dispatch("setViewportWidth", window.innerWidth);
        window.addEventListener("resize", this._handleViewportResize);
        window.addEventListener("orientationchange", this._handleViewportResize);
    },
    beforeDestroy() {
        teardownConnectionMonitor();
        if (this._handleViewportResize) {
            window.removeEventListener("resize", this._handleViewportResize);
            window.removeEventListener("orientationchange", this._handleViewportResize);
            if (typeof this._handleViewportResize.clear === "function") {
                this._handleViewportResize.clear();
            }
            this._handleViewportResize = null;
        }
    },
};
</script>
