<template>
    <div>
        <component
            v-bind:is="currentView"
            :columnName="columnName"
            :isTabDisabled="isTabDisabled"
            :isActive="isActive"
            :jobDetailsData="jobDetailsData"
            :outcomeMode="outcomeMode"
            :selectedResample="selectedResample"
            :selectedModels="selectedModels"
            :selectedModelsIDs="selectedModelsIDs"
            :explainFeaturesRequest="currentView === 'modelInterpretationTab' ? explainFeaturesRequest : null"
            @explain-features="$emit('explain-features', $event)"
        >
            <!-- component changes when vm.currentView changes! -->
        </component>
    </div>
</template>

<script>
import { variableImportanceTab, summaryTab, rocAnalysisTab, samrAnalysisTab, modelInterpretationTab, permutationChanceTab } from "./tabs";

export default {
    name: "subTabPane",
    props: {
        currentView: {
            type: String,
            default: "variableImportanceTab"
        },
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        },
        isActive: {
            type: Boolean,
            default: false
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
        },
        selectedResample: {
            type: Object,
            default: function() {
                return {};
            }
        },
        selectedModels: {
            type: Array,
            default: function() {
                return [];
            }
        },
        selectedModelsIDs: {
            type: Array,
            default: function() {
                return [];
            }
        },
        explainFeaturesRequest: {
            type: Object,
            default: null
        }
    },
    components: {
        variableImportanceTab,
        summaryTab,
        rocAnalysisTab,
        samrAnalysisTab,
        modelInterpretationTab,
        permutationChanceTab
    },
    data() {
        return {};
    },
    created() {},
    methods: {}
};
</script>
