<template>
    <div class="samrAnalysisTab-container">
        <div v-if="!isTabDisabled">
            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :md="9" :lg="7" v-loading="loadingOptions" element-loading-text="Processing">
                    <el-form ref="settingsForm" :model="settingsForm" class="samr_form pandora-settings-form" size="large" :label-position="isCompact ? 'top' : 'left'" label-width="200px">
                        <el-form-item label="Delta">
                            <el-slider
                                v-model="settingsForm.deltaInput.value"
                                :min="settingOptions.deltaInput.min"
                                :max="settingOptions.deltaInput.max"
                                :step="settingOptions.deltaInput.step"
                                show-input
                            >
                            </el-slider>
                        </el-form-item>
                        <el-form-item label="Response">
                            <el-select v-model="settingsForm.responseType_array" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.responseType_array" :key="index" :label="item.title" :value="item.value"> </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Test Statistic">
                            <el-select v-model="settingsForm.testStatistic" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.testStatistic" :key="index" :label="item.title" :value="item.value"> </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Median center the arrays">
                            <el-select v-model="settingsForm.centerArrays" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.centerArrays" :key="index" :label="item.title" :value="item.value"> </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Analysis Type">
                            <el-select v-model="settingsForm.analysisType" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.analysisType" :key="index" :label="item.title" :value="item.value"> </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="Time Summary Type">
                            <el-select v-model="settingsForm.timeSummaryType" placeholder="Select">
                                <el-option v-for="(item, index) in settingOptions.timeSummaryType" :key="index" :label="item.title" :value="item.value"> </el-option>
                            </el-select>
                        </el-form-item>
                        <el-form-item label="K-Nearest Neighbors">
                            <el-slider
                                v-model="settingsForm.numberOfNeighbors.value"
                                :min="settingOptions.numberOfNeighbors.min"
                                :max="settingOptions.numberOfNeighbors.max"
                                :step="settingOptions.numberOfNeighbors.step"
                                show-input
                            >
                            </el-slider>
                        </el-form-item>
                        <el-form-item label="Number of Permutations">
                            <el-input-number
                                v-model="settingsForm.nperms.value"
                                :step="settingOptions.nperms.step"
                                :max="settingOptions.nperms.max"
                                :min="settingOptions.nperms.min"
                            >
                            </el-input-number>
                        </el-form-item>
                        <el-form-item label="Random Seed">
                            <el-input-number v-model="settingsForm.random_seed" :min="1" :max="10000"> </el-input-number>
                        </el-form-item>
                        <el-form-item>
                            <div class="pandora-action-buttons">
                                <el-button type="primary" :loading="loadingResults" round @click="recalculateSAM">Calculate</el-button>
                            </div>
                        </el-form-item>
                    </el-form>
                </el-col>
                <el-col :xs="24" :md="15" :lg="17" v-loading="loadingResults" element-loading-text="Processing">
                    <el-row>
                        <el-col :span="24" style="text-align: center;">
                            <!--
                                    c("Row", "Gene ID", "Gene Name", "Score(d)", "Numerator(r)", "Denominator(s+s0)", "Fold Change", "q-value(%)", "status")
                                    c("row", "gene_id", "gene_name", "score", "numerator", "denominator", "fold_change", "q_value", "status")
                                -->
                            <el-table
                                :data="resultsData.sig_table"
                                :default-sort="{ prop: 'score', order: 'descending' }"
                                :size="isMobile ? 'mini' : 'small'"
                                border
                                stripe
                                empty-text="No data available. Please adjust your parameters."
                                style="width: 100%;"
                            >
                                <el-table-column prop="gene_name" label="Name" min-width="175" show-overflow-tooltip sortable></el-table-column>
                                <el-table-column prop="score" label="Score" min-width="105" align="right" sortable>
                                    <template slot-scope="scope">
                                        <span :title="String(scope.row.score)">{{ formatNumeric(scope.row.score) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="fold_change" label="Fold Change" min-width="138" align="right" sortable>
                                    <template slot-scope="scope">
                                        <span :title="String(scope.row.fold_change)">{{ formatNumeric(scope.row.fold_change) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="q_value" label="Q-Value" min-width="112" align="right" sortable>
                                    <template slot-scope="scope">
                                        <span :title="String(scope.row.q_value)">{{ formatNumeric(scope.row.q_value) }}</span>
                                    </template>
                                </el-table-column>
                                <el-table-column prop="status" label="Status" min-width="96" align="center" sortable>
                                    <template slot-scope="scope">
                                        <el-tag size="mini" :type="scope.row.status === 'UP' ? 'success' : 'danger'">{{ scope.row.status }}</el-tag>
                                    </template>
                                </el-table-column>
                            </el-table>
                        </el-col>
                    </el-row>
                    <el-row v-if="resultsData.request">
                        <el-col :span="24" style="margin-top: 12px;">
                            <div class="samr-params-label">Input parameters</div>
                            <pre class="code-output"><code class="highlight_code">{{ resultsData.request }}</code></pre>
                        </el-col>
                    </el-row>
                </el-col>
            </el-row>
        </div>
        <!-- ELSE if Tab is DISABLED -->
        <div v-else>
            <el-alert title="Notification" description="Unfortunately this function is currently disabled." type="warning" style="margin-top: 20px;" show-icon :closable="false">
            </el-alert>
        </div>
    </div>
</template>
<script>
import { fetchSamrFormOptions, submitSAMJob } from "@/api/analysis";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "samrAnalysisTab",
    mixins: [responsiveMixin],
    props: {
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        }
    },
    data() {
        return {
            settingOptions: {
                deltaInput: {
                    value: 0.01,
                    min: 0.01,
                    max: 10,
                    step: 0.01
                },
                responseType_array: [],
                testStatistic: [],
                centerArrays: [],
                analysisType: [],
                timeSummaryType: [],
                numberOfNeighbors: {
                    value: 10,
                    min: 1,
                    max: 50,
                    step: 1
                },
                nperms: {
                    value: 100,
                    min: 25,
                    max: 5000,
                    step: 5
                },
                random_seed: 1337
            },
            settingsForm: {
                deltaInput: {
                    value: 0
                },
                responseType_array: "Two class unpaired",
                testStatistic: "standard",
                centerArrays: "No",
                analysisType: "Standard",
                timeSummaryType: "slope",
                numberOfNeighbors: {
                    value: 10
                },
                nperms: {
                    value: 100
                },
                random_seed: 6187
            },
            loadingOptions: false,
            loadingResults: false,
            resultsData: {
                sig_table: [],
                request: null
            }
        };
    },
    mounted() {
        console.log("mounted: samrAnalysisTab");
        if (this.isTabDisabled === false) {
            this.handleFetchFormOptions();
        }
    },
    computed: {
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            }
        }
    },
    methods: {
        formatNumeric(val) {
            const num = Number(val);
            if (val === null || val === "" || isNaN(num)) {
                return val;
            }
            return Number.isInteger(num) ? String(num) : num.toFixed(4);
        },
        recalculateSAM() {
            this.handleSubmitSAMJob();
        },
        handleSubmitSAMJob() {
            this.loadingResults = true;
            submitSAMJob({ resampleID: this.selectedFeatureSetId, settings: encodeURIComponent(window.btoa(JSON.stringify(this.settingsForm))) })
                .then(response => {
                    if (response.data.status === "success" && response.data.message) {
                        this.resultsData = {
                            sig_table: Array.isArray(response.data.message.sig_table) ? response.data.message.sig_table : [],
                            request: response.data.message.request ? JSON.stringify(response.data.message.request, null, 2) : null
                        };
                    } else {
                        const errMsg = response.data && typeof response.data.message === "string"
                            ? response.data.message
                            : this.$t("globals.errors.request_general");
                        this.$message({ message: errMsg, type: "warning" });
                        console.log(response.data);
                    }
                    this.loadingResults = false;
                })
                .catch(error => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    this.loadingResults = false;
                });
        },
        handleFetchFormOptions() {
            this.loadingOptions = true;
            fetchSamrFormOptions()
                .then(response => {
                    if (response.data.status === "success") {
                        console.log(response.data.message);
                        this.settingOptions = response.data.message;
                        if (!this.settingsForm.analysisType && Array.isArray(this.settingOptions.analysisType) && this.settingOptions.analysisType.length > 0) {
                            this.settingsForm.analysisType = this.settingOptions.analysisType[0].value;
                        }
                        if (!this.settingsForm.timeSummaryType && Array.isArray(this.settingOptions.timeSummaryType) && this.settingOptions.timeSummaryType.length > 0) {
                            this.settingsForm.timeSummaryType = this.settingOptions.timeSummaryType[0].value;
                        }
                        if (typeof this.settingOptions.deltaInput === "object" && this.settingOptions.deltaInput !== null && !this.settingsForm.deltaInput.value) {
                            this.settingsForm.deltaInput.value = this.settingOptions.deltaInput.value;
                        }
                    } else {
                        console.log(response.data);
                    }
                    this.loadingOptions = false;
                })
                .catch(error => {
                    console.log(error);
                    this.loadingOptions = false;
                });
        }
    },
    watch: {
        /**
         * Once tab is enabled lets load the data
         * @param  boolean  newVal New item value
         * @param  boolean  oldVal Old item value
         * @return null
         */
        isTabDisabled: function(newVal, oldVal) {
            if (newVal === false) {
                this.handleFetchFormOptions();
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.samr_form {
    .el-form-item {
        margin-bottom: 5px;
        label {
            color: #333333;
            font-weight: 500;
        }
    }
}
.samr-params-label {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 6px;
}
.code-output {
    max-width: 100%;
    max-height: 280px;
    margin: 0;
    padding: 10px 12px;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    font-size: 12px;
    line-height: 1.45;
    background-color: #f6f8fa;
    border: 1px solid #e2e5ef;
    border-radius: 6px;
    color: #24292e;
    box-sizing: border-box;
    text-align: left;
    white-space: pre;
}
</style>
