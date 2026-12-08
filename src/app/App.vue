<template>
    <div id="app" :class="'device-' + device">
        <router-view></router-view>
    </div>
</template>

<script>
import { mapGetters } from "vuex";
import { debounce } from "@/utils/helpers";

export default {
    name: "APP",
    computed: {
        ...mapGetters(["device"]),
    },
    mounted() {
        this._handleViewportResize = debounce(() => {
            this.$store.dispatch("setViewportWidth", window.innerWidth);
        }, 120);
        this.$store.dispatch("setViewportWidth", window.innerWidth);
        window.addEventListener("resize", this._handleViewportResize);
        window.addEventListener("orientationchange", this._handleViewportResize);
    },
    beforeDestroy() {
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
