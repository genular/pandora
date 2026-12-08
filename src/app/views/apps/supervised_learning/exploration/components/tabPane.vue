<template>
    <div>
        <component v-bind:is="currentView" :jobDetailsData="jobDetailsData" @refresh-queue="$emit('refresh-queue')">
            <!-- component changes when vm.currentView changes! -->
        </component>
    </div>
</template>

<script>
import datasetsTab from "./tabs/datasetsTab/datasetsTab.vue";

export default {
    name: "tabPane",
    props: {
        currentView: {
            type: String,
            default: "datasetsTab",
        },
        jobDetailsData: {
            type: Object,
            default: () => ({}),
        },
    },
    components: {
        datasetsTab,
    },
};
</script>
