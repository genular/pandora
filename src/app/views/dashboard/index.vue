<template>
    <div class="app-container dashboard-container">
        <component :is="currentRole"></component>
    </div>
</template>
<script>
import { mapGetters } from "vuex";

import adminDashboard from "./admin";

export default {
    name: "dashboard",
    components: {
        adminDashboard
    },
    data() {
        return {
            currentRole: "adminDashboard"
        };
    },
    computed: {
        ...mapGetters(["user_role"])
    },
    created() {
        // if (!this.user_role || this.user_role !== 2) {
        this.currentRole = "adminDashboard";
        // }
    }
};
</script>
