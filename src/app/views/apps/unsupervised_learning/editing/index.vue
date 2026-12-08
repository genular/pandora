<template>
    <div class="app-container" v-loading="pageLoading" :element-loading-text="$t('globals.page_loading')">
        <el-alert
            v-if="primarySelectedFileId === null && !pageLoading"
            :title="$te('globals.errors.no_file_selected') ? $t('globals.errors.no_file_selected') : 'No dataset selected'"
            description="Please select a CSV file from Workspace to start Data Discovery."
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 12px"
        ></el-alert>
        <el-tabs v-model="activeEditingTabName" type="border-card" class="tab-container-first">
            <el-tab-pane
                v-for="item in tabMapOptions"
                :label="item.label"
                :key="item.key"
                :name="item.key"
                :disabled="isTabDisabled(item) || !hasAvailableColumns"
            >
                <span slot="label">
                    <i :class="item.icon" style="color: #8492a6; font-size: 16px; margin-right: 4px;"></i>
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
import axios from "axios";
import clipboard from "@/utils/clipboard";

import { getOverViewAavailableColumns } from "@/api/plots";

import tabPane from "./components/tabPane";

export default {
    name: "unsupervised_learning_exploration",
    components: { tabPane },
    data() {
        return {
            pageLoading: false,
        };
    },
    computed: {
        tabMapOptions() {
            return [
                {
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
            ];
        },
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
        primarySelectedFileId() {
            if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]) {
                return typeof this.selectedFiles[0].id !== "undefined" ? this.selectedFiles[0].id : null;
            }
            return null;
        },
        selectedFileDetails: {
            get() {
                return this.$store.getters.selectedFileDetails;
            },
            set(value) {
                this.$store.dispatch("setSelectedFileDetails", value);
            },
        },
        hasAvailableColumns() {
            return Boolean(
                this.selectedFileDetails &&
                    Array.isArray(this.selectedFileDetails.columns) &&
                    this.selectedFileDetails.columns.length >= 1
            );
        },
    },
    watch: {
        activeEditingTabName() {
            if (typeof document !== "undefined" && document.activeElement && typeof document.activeElement.blur === "function") {
                document.activeElement.blur();
            }
        },
        primarySelectedFileId(newId, oldId) {
            if (newId === oldId) {
                return;
            }
            this.getFileDetails();
        },
    },
    created() {
        this._cancelSource = null;
        this._reqSeq = 0;
        this._skipNextActivate = false;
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
    beforeDestroy() {
        this.cancelActiveRequest();
    },
    methods: {
        cancelActiveRequest() {
            if (this._cancelSource) {
                var source = this._cancelSource;
                this._cancelSource = null;
                try {
                    source.cancel("FILE_DETAILS_CANCELED");
                } catch (e) {
                    // Ignore cancellation errors
                }
                this._reqSeq += 1;
            }
        },
        getFileDetails() {
            const targetFileId = this.primarySelectedFileId;
            if (targetFileId === null) {
                this.cancelActiveRequest();
                this.pageLoading = false;
                if (this.selectedFileDetails && (this.selectedFileDetails.id !== null || this.hasAvailableColumns)) {
                    this.selectedFileDetails = { id: null, columns: [], summary: [] };
                }
                this.activeEditingTabName = "overviewTab";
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

            const currentLoadedId = this.selectedFileDetails ? this.selectedFileDetails.id : null;
            // Skip refetch when the same file's columns are already loaded
            if (currentLoadedId === targetFileId && this.hasAvailableColumns) {
                this.pageLoading = false;
                return;
            }

            // Reset selectedFileDetails when a new file is selected
            if (currentLoadedId !== targetFileId) {
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
                this.activeEditingTabName = "overviewTab";
            }

            this.cancelActiveRequest();
            const reqSeq = ++this._reqSeq;
            const source = axios.CancelToken.source();
            this._cancelSource = source;

            this.pageLoading = true;
            getOverViewAavailableColumns({ selectedFileID: targetFileId }, { cancelToken: source.token })
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    if (
                        response &&
                        response.data &&
                        response.data.success === true &&
                        response.data.message &&
                        Array.isArray(response.data.message.columns)
                    ) {
                        // Store full column metadata in Vuex (frozen in store/modules/main.js); ColumnSelect caps visible DOM items to 60
                        this.selectedFileDetails = {
                            id: targetFileId,
                            columns: response.data.message.columns,
                            summary: response.data.message.summary || [],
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
                    if (axios.isCancel(error)) {
                        if (reqSeq === this._reqSeq) {
                            this._cancelSource = null;
                            this.pageLoading = false;
                        }
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this.$message({
                        message: this.$t("globals.errors.request_general") + (error && error.message ? `: ${error.message}` : ""),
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
            if (item && item.restriction !== undefined) {
                let restrictionVariable = false;

                if (Array.isArray(item.restriction)) {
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
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false && restrictionVariable !== null) {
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
                } else if (restrictionVariable === null) {
                    check = true;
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
        opacity: 0.4;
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

    /deep/ .code-output {
        max-height: 70vh;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
        font-size: 12px;
        margin-top: 12px;
        text-align: left;

        .highlight_code {
            font-family: monospace;
            white-space: pre;
            background-color: #20262e;
            color: #afff00;
            border-radius: 8px;
            padding: 12px;
            font-size: 13px;
            overflow: auto;
            -webkit-overflow-scrolling: touch;
        }

        .code-header {
            font-size: 13.5px;
            line-height: 1.5;
            color: #303133;
            padding-bottom: 10px;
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
            font-size: 13px;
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
