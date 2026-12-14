<template>
    <div>
        <component v-bind:is="currentView">
            <!-- component changes when vm.currentView changes! -->
        </component>
    </div>
</template>

<script>
import { loadAsyncChunk } from "@/utils/chunkRecovery";

export default {
    name: "tabPane",
    props: {
        currentView: {
            type: String,
            default: "overviewTab",
        },
    },
    components: {
        overviewTab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-overview" */ "./tabs/overviewTab/overviewTab.vue");
            });
        },
        correlationTab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-correlation" */ "./tabs/correlationTab/correlationTab.vue");
            });
        },
        clusteringTab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-clustering" */ "./tabs/clusteringTab/clusteringTab.vue");
            });
        },
        pcaAnalysisTab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-pca" */ "./tabs/pcaAnalysisTab/pcaAnalysisTab.vue");
            });
        },
        tSNETab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-tsne" */ "./tabs/tSNETab/tSNETab.vue");
            });
        },
        umapTab: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "disc-umap" */ "./tabs/umapTab/umapTab.vue");
            });
        },
    },
};
</script>
