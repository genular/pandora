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
import { loadAsyncChunk } from "@/utils/chunkRecovery";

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
        variableImportanceTab: function() {
            return loadAsyncChunk(function() {
                return import(
                    /* webpackChunkName: "expl-var-importance" */ "./tabs/variableImportanceTab/variableImportanceTab.vue"
                );
            });
        },
        summaryTab: function() {
            return loadAsyncChunk(function() {
                return import(/* webpackChunkName: "expl-summary" */ "./tabs/summaryTab/summaryTab.vue");
            });
        },
        rocAnalysisTab: function() {
            return loadAsyncChunk(function() {
                return import(/* webpackChunkName: "expl-roc" */ "./tabs/rocAnalysisTab/rocAnalysisTab.vue");
            });
        },
        samrAnalysisTab: function() {
            return loadAsyncChunk(function() {
                return import(/* webpackChunkName: "expl-samr" */ "./tabs/samrAnalysisTab/samrAnalysisTab.vue");
            });
        },
        modelInterpretationTab: function() {
            return loadAsyncChunk(function() {
                return import(
                    /* webpackChunkName: "expl-interpretation" */ "./tabs/modelInterpretationTab/modelInterpretationTab.vue"
                );
            });
        },
        permutationChanceTab: function() {
            return loadAsyncChunk(function() {
                return import(
                    /* webpackChunkName: "expl-permutation" */ "./tabs/permutationChanceTab/permutationChanceTab.vue"
                );
            });
        }
    },
    data() {
        return {};
    },
    created() {},
    methods: {}
};
</script>
