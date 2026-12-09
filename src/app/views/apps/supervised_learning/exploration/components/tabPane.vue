<template>
    <div>
        <component
            v-bind:is="currentView"
            :jobDetailsData="jobDetailsData"
            :outcomeMode="outcomeMode"
            @refresh-queue="$emit('refresh-queue')"
            @external-cohort-complete="$emit('external-cohort-complete', $event)"
        >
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
            default: "datasetsTab"
        },
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        }
    },
    components: {
        datasetsTab,
    },
};
</script>
