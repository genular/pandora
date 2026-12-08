<template>
    <div class="app-container" v-loading="explorationLoading" :element-loading-text="$t('globals.page_loading')">
        <div class="exploration-context-bar">
            <div class="context-bar-top">
                <div class="context-title-block">
                    <h2 class="context-heading">Results Exploration</h2>
                    <p class="context-subtitle">
                        Inspect dataset splits, compare trained models, and explore variable importance &amp; ROC curves
                    </p>
                </div>
                <div class="header-badges">
                    <el-tooltip placement="top" v-if="selectedQueueID">
                        <div slot="content">{{ $t("globals.buttons.copy") }} ({{ $t("views.apps.supervised_learning.exploration.header.selected_queue") }}: {{ selectedQueueID }})</div>
                        <button type="button" class="context-pill is-queue" @click="copyToClipboard(selectedQueueID, $event)">
                            <i class="el-icon-collection-tag" aria-hidden="true"></i>
                            <span>Queue #{{ selectedQueueID }}</span>
                        </button>
                    </el-tooltip>
                    <el-tooltip placement="top" v-if="selectedFeatureSetId > 0">
                        <div slot="content">{{ $t("globals.buttons.copy") }} ({{ $t("views.apps.supervised_learning.exploration.header.selected_dataset") }}: {{ selectedFeatureSetId }})</div>
                        <button type="button" class="context-pill is-split" @click="copyToClipboard(selectedFeatureSetId, $event)">
                            <i class="el-icon-files" aria-hidden="true"></i>
                            <span>Split #{{ selectedFeatureSetId }}</span>
                        </button>
                    </el-tooltip>
                    <el-tooltip placement="top" v-if="selectedModelsIDs.length > 0">
                        <div slot="content">{{ $t("globals.buttons.copy") }} (IDs: {{ selectedModelsIDs.join(", ") }})</div>
                        <button type="button" class="context-pill is-models" @click="copyToClipboard(JSON.stringify(selectedModelsIDs), $event)">
                            <i class="el-icon-cpu" aria-hidden="true"></i>
                            <span>{{ selectedModelsIDs.length }} {{ selectedModelsIDs.length === 1 ? "model" : "models" }} selected</span>
                        </button>
                    </el-tooltip>
                    <span v-else-if="selectedFeatureSetId > 0" class="context-pill is-neutral">
                        0 models selected
                    </span>
                </div>
            </div>

            <div class="context-bar-controls">
                <div class="control-group">
                    <label class="control-label">Outcome</label>
                    <el-select
                        class="header-select"
                        v-model="selectedOutcomeOptionsIDs"
                        collapse-tags
                        size="small"
                        multiple
                        placeholder="Outcome class"
                        @change="handleOutcomeSelectionChange"
                    >
                        <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="'Outcome: ' + item.class_original" :value="item.id">
                        </el-option>
                    </el-select>
                </div>
                <div class="control-group">
                    <label class="control-label">Performance metrics</label>
                    <el-select
                        class="header-select"
                        v-model="jobDetailsData.performance"
                        multiple
                        filterable
                        collapse-tags
                        size="small"
                        :loading="explorationLoading"
                        :placeholder="$t('globals.performanceVariables.placeholder')"
                    >
                        <el-option v-for="item in jobDetailsData.performaceVariables" :key="item" :value="item" :label="$t(['globals.performanceVariables.options.', item, '.title'].join(''))">
                            <span>{{ $t("globals.performanceVariables.options." + item + ".title") }}</span>
                        </el-option>
                    </el-select>
                </div>
            </div>
        </div>

        <div v-if="tabMapOptions.length <= 1" class="exploration-single-pane">
            <keep-alive>
                <tab-pane
                    v-if="tabMapOptions.length === 1"
                    :currentView="tabMapOptions[0].key"
                    :jobDetailsData="jobDetailsData"
                    @refresh-queue="getDatasetResamples"
                ></tab-pane>
            </keep-alive>
        </div>
        <el-tabs v-else v-model="activeTabName" type="border-card" class="tab-container">
            <el-tab-pane v-for="item in tabMapOptions" :label="item.label" :key="item.key" :name="item.key" :disabled="isTabDisabled(item)">
                <span slot="label">
                    <i :class="item.icon"></i>
                    {{ item.label }}
                </span>
                <keep-alive>
                    <tab-pane v-if="activeTabName == item.key" :currentView="item.key" :jobDetailsData="jobDetailsData" @refresh-queue="getDatasetResamples"></tab-pane>
                    <!-- inactive components will be cached! -->
                </keep-alive>
            </el-tab-pane>
        </el-tabs>
    </div>
</template>
<script>
import axios from "axios";
import clipboard from "@/utils/clipboard";

import { fetchQueueExplorationDetails as ApiFetchQueueExplorationDetails } from "@/api/backend";

import tabPane from "./components/tabPane";

export default {
    name: "exploration",
    components: { tabPane },
    data() {
        return {
            explorationLoading: true,
            tabMapOptions: [
                { label: "Datasets", key: "datasetsTab", icon: "el-icon-date", restriction: ["jobDetailsData", "resamplesList"] },
                // {
                //     label: "Correlation",
                //     key: "correlationTab",
                //     icon: "el-icon-date",
                //     restriction: "selectedFeatureSetId",
                // },
                // {
                //     label: "Clustering",
                //     key: "clusteringTab",
                //     icon: "el-icon-date",
                //     restriction: "selectedFeatureSetId",
                // },
                // {
                //     label: "Data distribution",
                //     key: "distributionTab",
                //     icon: "el-icon-date",
                //     restriction: "selectedFeatureSetId",
                // },
            ],

            initialMeasurements: [],

            jobDetailsData: {
                // Returned from server
                resamplesList: [],
                modelsList: [],
                queueDetails: {},
                performaceVariables: [],
                // In the JS
                resampleModels: [],
                // Array of selected performaceVariables
                performance: [],
            },
        };
    },
    computed: {
        activeTabName: {
            get() {
                return this.$store.getters.pandoraExplorationActiveTabName;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationnActiveTabName", value);
            },
        },
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            },
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            },
        },
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            },
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            },
        },
    },
    created() {
        this._loadedQueueID = null;
        this._reqSeq = 0;
        this._cancelSource = null;
        this._hasMounted = false;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._hasMounted = true;
        this.resetExploration();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        if (this._hasMounted) {
            this._hasMounted = false;
            return;
        }
        // Preserve scroll, selected models & cached charts when hopping back to the same loaded queue
        if (this._loadedQueueID !== null && this.selectedQueueID === this._loadedQueueID) {
            return;
        }
        this.resetExploration();
    },
    deactivated() {
        this._hasMounted = false;
    },
    beforeDestroy() {
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
    },
    methods: {
        resetExploration() {
            this._loadedQueueID = null;
            // Check if new queue is selected if we already have loaded queue details
            if (typeof this.jobDetailsData.queueDetails.id !== "undefined") {
                // If completely new queue is selected
                if (this.selectedQueueID !== this.jobDetailsData.queueDetails.id) {
                    this.selectedFeatureSetId = 0;
                    this.jobDetailsData = {
                        // Returned from server
                        resamplesList: [],
                        modelsList: [],
                        queueDetails: {},
                        performaceVariables: [],
                        // In the JS
                        resampleModels: [],
                        // Array of selected performaceVariables
                        performance: [],
                    };
                    // Reset any selected models for the resample
                    this.selectedModelsIDs = [];
                }
            } else {
                // First load
                this.selectedFeatureSetId = 0;
                this.selectedModelsIDs = [];
            }

            this.$nextTick(() => {
                this.activeTabName = "datasetsTab";
                this.selectedOutcomeOptionsIDs = [0];
                this.getDatasetResamples();
            });
        },
        handleOutcomeSelectionChange(val) {
            var list = Array.isArray(val) ? val.slice() : [];
            if (list.length === 0) {
                this.selectedOutcomeOptionsIDs = [0];
            } else if (list.length > 1 && list[list.length - 1] === 0) {
                // User explicitly clicked "Outcome: Overall" -> clear specific classes
                this.selectedOutcomeOptionsIDs = [0];
            } else if (list.length > 1 && list.indexOf(0) !== -1) {
                // "Overall" was active and user picked specific class(es) -> drop 0
                this.selectedOutcomeOptionsIDs = list.filter(function (id) {
                    return Number(id) !== 0;
                });
            }
            this.getDatasetResamples();
        },
        getDatasetResamples() {
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded exploration details request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;
            var requestedQueueID = this.selectedQueueID;

            this.explorationLoading = true;
            ApiFetchQueueExplorationDetails(
                {
                    queueID: requestedQueueID,
                    measurements: this.initialMeasurements,
                    selectedOutcomeOptionsIDs: this.selectedOutcomeOptionsIDs,
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    if (response && response.data && response.data.success === true) {
                        var msg = response.data.message || {};
                        var availVars = Array.isArray(msg.performaceVariables) ? msg.performaceVariables : [];
                        this.jobDetailsData.resamplesList = Array.isArray(msg.resamplesList) ? msg.resamplesList : [];
                        this.jobDetailsData.modelsList = Array.isArray(msg.modelsList) ? msg.modelsList : [];
                        this.jobDetailsData.queueDetails = msg.queueDetails || {};
                        this.jobDetailsData.performaceVariables = availVars;
                        this._loadedQueueID = requestedQueueID;

                        if (this.jobDetailsData.queueDetails.outcomeMappings && this.jobDetailsData.queueDetails.outcomeMappings.length > 0) {
                            // Copy the first outcomeMapping and modify it as needed
                            var newOutcomeOption = Object.assign({}, this.jobDetailsData.queueDetails.outcomeMappings[0], {
                                id: 0,
                                class_original: "Overall",
                                class_remapped: "overall",
                            });

                            // Prepare selectedOutcomeOptions by mapping outcomeMappings
                            var mappedOptions = this.jobDetailsData.queueDetails.outcomeMappings.map(function (mapping) {
                                return {
                                    id: mapping.id,
                                    drid: mapping.drid,
                                    class_column: mapping.class_column,
                                    class_type: mapping.class_type,
                                    class_original: mapping.class_original,
                                    class_remapped: mapping.class_remapped,
                                };
                            });

                            mappedOptions.unshift(newOutcomeOption);
                            this.selectedOutcomeOptions = mappedOptions;
                        }

                        // Keep still-valid chosen performance variables; preselect defaults when empty
                        var keptPerformance = (this.jobDetailsData.performance || []).filter(function (item) {
                            return availVars.indexOf(item) !== -1;
                        });
                        if (keptPerformance.length < 1) {
                            var preferredVariables = ["Accuracy", "PredictAUC", "Sensitivity", "Specificity", "Recall"];
                            var defaults = [];
                            for (var i = 0; i < preferredVariables.length; i++) {
                                if (availVars.indexOf(preferredVariables[i]) !== -1) {
                                    defaults.push(preferredVariables[i]);
                                }
                            }
                            var neededVars = 5 - defaults.length;
                            if (neededVars > 0) {
                                var additionalVars = availVars
                                    .filter(function (item) {
                                        return defaults.indexOf(item) === -1;
                                    })
                                    .slice(0, neededVars);
                                defaults = defaults.concat(additionalVars);
                            }
                            this.jobDetailsData.performance = defaults;
                        } else {
                            this.jobDetailsData.performance = keptPerformance;
                        }
                    } else {
                        this._loadedQueueID = null;
                        // Something went wrong, cannot fetch details from Server
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                            duration: 10000,
                            showClose: true,
                        });
                    }
                    this.explorationLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this._loadedQueueID = null;
                    console.log(error);
                    this.explorationLoading = false;
                });
        },
        isTabDisabled(item) {
            let check = false;
            if (item.restriction !== undefined) {
                let restrictionVariable = false;

                if (Array.isArray(item.restriction)) {
                    let varCount = 0;
                    item.restriction.forEach((element) => {
                        if (varCount === 0) {
                            if (this[element] !== undefined) {
                                restrictionVariable = this[element];
                            }
                        } else if (restrictionVariable !== false && restrictionVariable !== null && typeof restrictionVariable === "object") {
                            if (restrictionVariable[element] !== undefined) {
                                restrictionVariable = restrictionVariable[element];
                            } else {
                                restrictionVariable = false;
                            }
                        }
                        varCount++;
                    });
                } else if (this[item.restriction] !== undefined) {
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false) {
                    if (Number.isInteger(restrictionVariable)) {
                        if (restrictionVariable < 1) {
                            check = true;
                        }
                    } else if (Array.isArray(restrictionVariable)) {
                        // If there is nothing in array TAB is always disabled
                        if (restrictionVariable.length < 1) {
                            check = true;
                            return check;
                        }
                        if (item.restriction_details !== undefined) {
                            if (restrictionVariable.length < item.restriction_details) {
                                check = true;
                                return check;
                            }
                        }
                    } else {
                        check = restrictionVariable === 0;
                    }
                }
            }
            return check;
        },
        copyToClipboard(content, event) {
            clipboard(content, event);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.exploration-context-bar {
    background-color: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 14px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    box-sizing: border-box;
}

.context-bar-top {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px 16px;
    margin-bottom: 12px;
}

.context-title-block {
    min-width: 0;
    flex: 1 1 280px;

    .context-heading {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        line-height: 1.3;
        color: #0f172a;
        letter-spacing: -0.01em;
    }

    .context-subtitle {
        margin: 3px 0 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: #64748b;
    }
}

.header-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    max-width: 100%;

    .context-pill {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        line-height: 1.3;
        white-space: nowrap;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: background-color 0.14s ease, border-color 0.14s ease;

        i {
            font-size: 12px;
            flex-shrink: 0;
        }

        &.is-queue {
            cursor: copy;
            background-color: #eef2ff;
            border: 1px solid #c7d2fe;
            color: #3730a3;

            &:hover {
                background-color: #e0e7ff;
                border-color: #a5b4fc;
            }
        }

        &.is-split {
            cursor: copy;
            background-color: #ecfdf5;
            border: 1px solid #a7f3d0;
            color: #065f46;

            &:hover {
                background-color: #d1fae5;
                border-color: #6ee7b7;
            }
        }

        &.is-models {
            cursor: copy;
            background-color: #f0f9ff;
            border: 1px solid #bae6fd;
            color: #0369a1;

            &:hover {
                background-color: #e0f2fe;
                border-color: #7dd3fc;
            }
        }

        &.is-neutral {
            cursor: default;
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            color: #64748b;
            font-weight: 500;
        }
    }
}

.context-bar-controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 14px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;

    .control-group {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .control-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #475569;
        line-height: 1.2;
        margin-bottom: 4px;
    }

    .header-select {
        width: 100%;
        min-width: 0;
    }
}

.exploration-single-pane {
    min-height: 360px;
}

.tab-container {
    min-height: 420px;
    height: 100%;
    border-radius: 10px;
    border-color: #e2e8f0;

    /deep/ .el-tabs__item.is-disabled {
        opacity: 0.45;
        cursor: not-allowed !important;
    }
}

@media only screen and (max-width: 991px) {
    .header-badges {
        justify-content: flex-start;
    }
}

@media only screen and (max-width: 767px) {
    .exploration-context-bar {
        padding: 12px;
        margin-bottom: 12px;
    }

    .context-bar-top {
        gap: 8px;
        margin-bottom: 10px;
    }

    .context-title-block {
        .context-heading {
            font-size: 15px;
        }
        .context-subtitle {
            font-size: 12px;
        }
    }

    .header-badges {
        gap: 5px;

        .context-pill {
            font-size: 11.5px;
            padding: 3px 9px;
        }
    }

    .context-bar-controls {
        grid-template-columns: 1fr;
        gap: 8px;
    }
}
</style>
