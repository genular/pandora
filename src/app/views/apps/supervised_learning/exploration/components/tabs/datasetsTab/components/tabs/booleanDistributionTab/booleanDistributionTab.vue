<template>
    <div class="booleanDistributionTab-container" v-loading="isLoading">
        <div v-if="!isTabDisabled">
            <el-row v-if="isLoading === false && statisticalData.types.length === 2">
                <el-col :span="24" style="text-align: center; padding: 25px; font-size: 24px">
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.booleanDistributionTab.placeholder_notice") }}
                </el-col>
                <el-col :xs="24" :md="12">
                    <pie-chart className="chart1" :statisticalData="statisticalData"></pie-chart>
                </el-col>
                <el-col :xs="24" :md="12">
                    <bar-chart className="chart2" :statisticalData="statisticalData"></bar-chart>
                </el-col>
            </el-row>
        </div>
        <div v-else>
            <el-alert
                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.booleanDistributionTab.alert.disabled_title')"
                :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.booleanDistributionTab.alert.disabled_description')"
                type="warning"
                style="margin-top: 20px"
                show-icon
                :closable="false"
            ></el-alert>
        </div>
    </div>
</template>
<script>
import pieChart from "./charts/pieChart";
import barChart from "./charts/barChart";

import { fetchDatasetStatisticsBoolean } from "@/api/plots";

export default {
    name: "booleanDistributionTab",
    props: {
        columnName: {
            type: String,
            default: "",
        },
        isTabDisabled: {
            type: Boolean,
            default: true,
        },
    },
    components: { pieChart, barChart },
    data() {
        return {
            isLoading: false,
            statisticalData: {
                types: [],
            },
        };
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        if (!this.isTabDisabled) {
            this.handleFetchDatasetStatisticsBoolean();
        } else {
            this.isLoading = false;
        }
    },
    computed: {
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
    },
    methods: {
        handleFetchDatasetStatisticsBoolean() {
            this.isLoading = true;
            this.statisticalData.types = [];

            fetchDatasetStatisticsBoolean({ resampleID: this.selectedFeatureSetId, column_name: this.columnName })
                .then((response) => {
                    console.log(response);
                    if (response.data.status === "success") {
                        this.statisticalData = response.data.data;
                    } else {
                        console.log(response.data);
                    }
                    this.isLoading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.isLoading = false;
                });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss"></style>
