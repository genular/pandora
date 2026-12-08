<template>
    <div class="app-container" v-loading="pageLoading" :element-loading-text="$t('globals.page_loading')">
        <el-tabs v-model="activeEditingTabName" type="border-card" class="tab-container-first">
            <el-tab-pane v-for="item in tabMapOptions" :label="item.label" :key="item.key" :name="item.key" :disabled="isTabDisabled(item) || !selectedFileDetails.columns || selectedFileDetails.columns.length < 1">
                <span slot="label">
                    <i :class="item.icon" style="color: #8492a6; font-size: 16px; margin-right: 4px;"></i> <!-- Adjust color and size here -->
                    {{ item.label }}
                </span>
                <keep-alive>
                    <tab-pane v-if="activeEditingTabName == item.key" :currentView="item.key"></tab-pane>
                    <!-- inactive components will be cached! -->
                </keep-alive>
            </el-tab-pane>
        </el-tabs>
    </div>
</template>
<script>
import clipboard from "@/utils/clipboard";

import { fetchSelectedFilesDetails as ApiFetchSelectedFilesDetails } from "@/api/backend";
import { getOverViewAavailableColumns } from "@/api/plots";

import tabPane from "./components/tabPane";

export default {
    name: "editing",
    components: { tabPane },
    data() {
        return {
            pageLoading: true,
            tabMapOptions: [{
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.title"),
                    key: "overviewTab",
                    icon: "el-icon-s-data",
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.title"),
                    key: "correlationTab",
                    icon: "el-icon-s-operation",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.title"),
                    key: "clusteringTab",
                    icon: "el-icon-share",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.title"),
                    key: "pcaAnalysisTab",
                    icon: "el-icon-pie-chart",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.title"),
                    key: "tSNETab",
                    icon: "el-icon-s-promotion",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.umapTab.title"),
                    key: "umapTab",
                    icon: "el-icon-s-flag",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
            ],
        };
    },
    computed: {
        activeEditingTabName: {
            get() {
                return this.$store.getters.pandoraEditingActiveTabName;
            },
            set(value) {
                this.$store.dispatch("setSimonEditingActiveTabName", value);
            },
        },
        // Array of selected files from Workspace
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
        },
        selectedFileDetails: {
            get() {
                return this.$store.getters.selectedFileDetails;
            },
            set(value) {
                this.$store.dispatch("setSelectedFileDetails", value);
            },
        },
    },
    watch: {
        activeEditingTabName() {
            if (typeof document !== "undefined") {
                if (document.activeElement && typeof document.activeElement.blur === "function") {
                    document.activeElement.blur();
                }
                document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
            }
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._skipNextActivate = true;
        this.getFileDetails();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        if (this._skipNextActivate) {
            this._skipNextActivate = false;
            return;
        }
        this.getFileDetails();
    },
    deactivated() {
        this._skipNextActivate = false;
    },
    methods: {
        getFileDetails() {
            const selectedFilesIDs = this.selectedFiles.map((x) => x.id);
            if (selectedFilesIDs.length === 0) {
                this.pageLoading = false;
                this.$message({
                    message: this.$te("globals.errors.no_file_selected")
                        ? this.$t("globals.errors.no_file_selected")
                        : "Please select a file from Workspace first.",
                    type: "warning",
                    duration: 5000,
                    showClose: true,
                });
                return; // Exit if no file is selected
            }

            // Reset selectedFileDetails when a new file is selected
            if (this.selectedFileDetails.id !== selectedFilesIDs[0]) {
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
                this.activeEditingTabName = "overviewTab";
            } else {
                this.pageLoading = false;
                return; // No need to proceed if the selected file has not changed
            }

            this.pageLoading = true;
            getOverViewAavailableColumns({ selectedFileID: selectedFilesIDs[0] })
                .then((response) => {
                    if (response.data.success && response.data.message && response.data.message.columns) {
                        this.selectedFileDetails = {
                            id: selectedFilesIDs[0],
                            columns: response.data.message.columns.slice(0, 500), // Limit initial columns to 500
                            summary: response.data.message.summary || [], // Use summary from response if available
                            saveObjectHash: response.data.message.saveObjectHash,
                        };
                    } else {
                        // Server returned an unsuccessful response
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                            duration: 10000,
                            showClose: true,
                        });
                    }
                    this.pageLoading = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general") + `: ${error.message}`,
                        type: "error",
                        duration: 10000,
                        showClose: true,
                    });
                    console.error("Error fetching file details:", error);
                    this.pageLoading = false;
                });
        },
        isTabDisabled(item) {
            let check = false;
            if (item.restriction !== undefined) {
                let restrictionVariable = false;

                if (Array.isArray(item.restriction)) {
                    //console.log("== restriction - step 1");
                    let varCount = 0;
                    item.restriction.forEach((element) => {
                        if (varCount === 0) {
                            if (this[element] !== undefined) {
                                restrictionVariable = this[element];
                            }
                        } else if (restrictionVariable && restrictionVariable[element] !== undefined) {
                            restrictionVariable = restrictionVariable[element];
                        } else {
                            restrictionVariable = false;
                        }
                        varCount++;
                    });
                } else if (this[item.restriction] !== undefined) {
                    //console.log("== restriction - step 2");
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false) {
                    //console.log("== restriction - step 3");
                    if (Number.isInteger(restrictionVariable)) {
                        //console.log("== restriction - step 4");
                        if (restrictionVariable < 1) {
                            check = true;
                        }
                    } else if (Array.isArray(restrictionVariable)) {
                        //console.log("== restriction - step 5");
                        let more_or_eq = 0;
                        // If there is nothing in array TAB is always disabled
                        if (restrictionVariable.length < 1) {
                            //console.log("== restriction - step 6");
                            check = true;
                            return check;
                        }
                        if (item.restriction_details !== undefined) {
                            //console.log("== restriction - step 7");
                            if (restrictionVariable.length < item.restriction_details) {
                                //console.log("== restriction - step 8");
                                check = true;
                                return check;
                            }
                        }
                    } else {
                        //console.log("== restriction - step 9");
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

.app-container {
    /deep/ .is-disabled {
        opacity: 0.25;
        cursor: no-drop !important;
    }

    /deep/ .el-select__tags-text {
        display: inline-flex;
        text-overflow: ellipsis;
        overflow: hidden;
        max-width: 125px;
        white-space: nowrap;
    }

    /deep/ .plot-placeholder {
        text-align: center;
        height: 100%;
        font-size: 256px;
        line-height: 1.2;
        opacity: 0.2;

        i {
            margin: 0 auto;
            margin-top: 50px;
        }
    }

    /deep/ .item_danger {
        opacity: 0.4;
    }

    /deep/ .is_tab_active {
        opacity: 0.1;
    }

    /deep/ .code-output {
        max-height: 70vh;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
        font-size: 12px;
        margin-top: 15px;
        text-align: left;

        .highlight_code {
            font-family: monospace;
            white-space: pre;
            background-color: #20262e;
            color: #afff00;
            border-radius: 15px;
            padding: 10px;
            font-size: 14px;
            overflow: auto;
            -webkit-overflow-scrolling: touch;
        }

        .code-header {
            font-size: 16px;
            padding-bottom: 15px;
            word-break: break-word;
        }
    }

    /deep/ .box-column-item {
        margin-top: 10px;

        .box-column-item-text {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-start;
            gap: 6px;
            font-size: 14px;
            padding-top: 5px;
            word-break: break-word;

            .box-column-item-details {
                float: none;
                margin-left: auto;
                font-weight: 600;
                text-align: right;
                word-break: break-word;
            }
        }
    }
}
</style>
