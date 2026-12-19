<template>
    <div class="app-container">
        <el-alert
            v-if="missingDeepLinkFileId !== null && !pageLoading"
            :title="$t('views.apps.unsupervised_learning.editing.index.empty.missing_dataset_title', { id: missingDeepLinkFileId })"
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 12px"
        >
            <div class="discovery-empty-alert-body">
                <span>{{ $t("views.apps.unsupervised_learning.editing.index.empty.missing_dataset_body") }}</span>
                <el-button size="mini" type="primary" plain icon="el-icon-folder-opened" @click="goToWorkspace">
                    {{ $t("views.apps.unsupervised_learning.editing.index.empty.go_to_workspace") }}
                </el-button>
            </div>
        </el-alert>
        <el-alert
            v-else-if="primarySelectedFileId === null && !pageLoading"
            :title="$t('globals.errors.no_file_selected')"
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 12px"
        >
            <div class="discovery-empty-alert-body">
                <span>{{ $t("views.apps.unsupervised_learning.editing.index.empty.select_file_body") }}</span>
                <el-button size="mini" type="primary" plain icon="el-icon-folder-opened" @click="goToWorkspace">
                    {{ $t("views.apps.unsupervised_learning.editing.index.empty.go_to_workspace") }}
                </el-button>
            </div>
        </el-alert>
        <div v-if="primarySelectedFileId !== null && missingDeepLinkFileId === null" class="discovery-header">
            <div class="discovery-header-top">
                <span class="discovery-file-chip" :title="activeFileName">
                    <i class="el-icon-document" aria-hidden="true"></i>
                    <span class="discovery-file-name">{{ activeFileName }}</span>
                </span>
                <span v-if="hasAvailableColumns" class="discovery-cols-pill">
                    {{ $tc("views.apps.unsupervised_learning.editing.index.header.column_count", availableColumnCount, { count: availableColumnCount }) }}
                </span>
                <span v-else-if="pageLoading" class="discovery-cols-pill">
                    {{ $t("views.apps.unsupervised_learning.editing.index.header.loading_columns") }}
                </span>
            </div>
            <p class="discovery-subtitle">{{ activeTabDescription }}</p>
        </div>
        <div class="discovery-tabs-stage">
            <div v-if="pageLoading && hasAvailableColumns" class="pandora-refresh-overlay" role="status" aria-live="polite">
                <span class="pandora-refresh-pill">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("globals.page_loading") }}</span>
                </span>
            </div>
            <el-tabs
                v-model="activeEditingTabName"
                type="border-card"
                class="tab-container-first"
                :class="{ 'pandora-stage-refreshing': pageLoading && hasAvailableColumns }"
            >
                <el-tab-pane
                    v-for="item in tabMapOptions"
                    :label="item.label"
                    :key="item.key"
                    :name="item.key"
                    :disabled="isTabDisabled(item) || !hasAvailableColumns"
                >
                    <span slot="label" class="discovery-tab-label">
                        <i :class="item.icon" class="discovery-tab-icon" aria-hidden="true"></i>
                        <span>{{ item.label }}</span>
                    </span>
                    <div v-if="activeEditingTabName == item.key && !hasAvailableColumns && pageLoading" class="discovery-initial-skeleton">
                        <pandora-skeleton variant="panel" :rows="3" :aria-label="$t('globals.page_loading')" />
                        <pandora-skeleton variant="chart" :aria-label="$t('globals.page_loading')" />
                    </div>
                    <keep-alive v-else>
                        <tab-pane v-if="activeEditingTabName == item.key && hasAvailableColumns" :currentView="item.key"></tab-pane>
                        <!-- inactive components will be cached! -->
                    </keep-alive>
                </el-tab-pane>
            </el-tabs>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import clipboard from "@/utils/clipboard";

import { readFilesInUserDirectory as ApiReadFilesInUserDirectory } from "@/api/backend";
import { getOverViewAavailableColumns } from "@/api/plots";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";
import { dismissAllTooltips } from "@/utils/tooltipGuard";

import tabPane from "./components/tabPane";

const EDITING_ROUTE_PATH = "/apps/unsupervised-learning/start-exploration";
const DEFAULT_L1_TAB = "overviewTab";
const ALLOWED_L1_TABS = [
    "overviewTab",
    "correlationTab",
    "clusteringTab",
    "pcaAnalysisTab",
    "tSNETab",
    "umapTab",
];

export default {
    name: "unsupervised_learning_exploration",
    components: { tabPane },
    data() {
        return {
            pageLoading: false,
            localActiveTab: DEFAULT_L1_TAB,
            missingDeepLinkFileId: null,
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
                    icon: "el-icon-s-grid",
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
                    icon: "el-icon-discover",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.umapTab.title"),
                    key: "umapTab",
                    icon: "el-icon-connection",
                    restriction: "selectedFileDetails",
                    restriction_details: -1,
                },
            ];
        },
        lastEditingFileId: {
            get() {
                var val = this.$store.getters.pandoraEditingLastFileId;
                return typeof val !== "undefined" ? val : null;
            },
            set(value) {
                this.$store.dispatch("setPandoraEditingLastFileId", value);
            },
        },
        activeEditingTabName: {
            get() {
                return this.isValidL1Tab(this.localActiveTab) ? this.localActiveTab : DEFAULT_L1_TAB;
            },
            set(value) {
                var nextTab = this.isValidL1Tab(value) ? value : DEFAULT_L1_TAB;
                var prevTab = this.localActiveTab;
                this.localActiveTab = nextTab;
                if (this.$store.getters.pandoraEditingActiveTabName !== nextTab) {
                    this.$store.dispatch("setSimonEditingActiveTabName", nextTab);
                }
                if (!this._suppressTabSync) {
                    var fid = this.primarySelectedFileId;
                    if (fid !== null) {
                        writeSessionState("disc:f" + fid, { tab: nextTab });
                    }
                    if (this.isOnEditingRoute() && prevTab !== nextTab) {
                        var patch = { tab: nextTab, sub: null };
                        if (fid !== null) {
                            patch.file = fid;
                        }
                        replaceRouteQuery(this.$router, this.$route, patch, { tab: DEFAULT_L1_TAB });
                    }
                }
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
        availableColumnCount() {
            if (this.selectedFileDetails && Array.isArray(this.selectedFileDetails.columns)) {
                return this.selectedFileDetails.columns.length;
            }
            return 0;
        },
        activeFileName() {
            if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]) {
                var file = this.selectedFiles[0];
                return file.basename || file.filename || file.name || this.$t("views.apps.unsupervised_learning.editing.index.header.dataset_fallback", { id: file.id });
            }
            return "";
        },
        activeTabDescription() {
            var map = {
                overviewTab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.overviewTab"),
                correlationTab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.correlationTab"),
                clusteringTab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.clusteringTab"),
                pcaAnalysisTab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.pcaAnalysisTab"),
                tSNETab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.tSNETab"),
                umapTab: this.$t("views.apps.unsupervised_learning.editing.index.tab_descriptions.umapTab"),
            };
            return map[this.activeEditingTabName] || map.overviewTab;
        },
    },
    watch: {
        activeEditingTabName() {
            dismissAllTooltips();
            if (typeof document !== "undefined" && document.activeElement && typeof document.activeElement.blur === "function") {
                document.activeElement.blur();
            }
        },
        primarySelectedFileId(newId, oldId) {
            if (newId === oldId || (newId !== null && oldId !== null && String(newId) === String(oldId))) {
                return;
            }
            if (!this._isActive || !this.isOnEditingRoute()) {
                return;
            }
            var urlFileId = this.getUrlFileId();
            if (urlFileId !== null && newId !== null && Number(newId) === urlFileId) {
                this.missingDeepLinkFileId = null;
            }
            this.getFileDetails();
        },
        "$route.query.tab"(next, prev) {
            if (!this._isActive || !this.isOnEditingRoute()) {
                return;
            }
            if (this.isValidL1Tab(next)) {
                if (next !== this.localActiveTab) {
                    this.setActiveTabSilently(next, this.primarySelectedFileId);
                }
            } else if ((typeof next === "undefined" || next === null || next === "") && prev && this.getUrlFileId() !== null) {
                if (this.localActiveTab !== DEFAULT_L1_TAB) {
                    this.setActiveTabSilently(DEFAULT_L1_TAB, this.primarySelectedFileId);
                }
            }
        },
        "$route.query.file"(next, prev) {
            if (!this._isActive || !this.isOnEditingRoute() || next === prev) {
                return;
            }
            var nextId = parsePositiveInt(next);
            if (nextId === null) {
                if (this.missingDeepLinkFileId !== null) {
                    this.missingDeepLinkFileId = null;
                    this.syncFromRouteAndLoad();
                }
                return;
            }
            if (
                this.primarySelectedFileId === null ||
                Number(this.primarySelectedFileId) !== nextId ||
                this.missingDeepLinkFileId !== null
            ) {
                this.syncFromRouteAndLoad();
            }
        },
    },
    created() {
        this._cancelSource = null;
        this._inFlightFileId = null;
        this._reqSeq = 0;
        this._isActive = true;
        this._skipNextActivate = false;
        this._suppressTabSync = false;

        // Pre-populate localActiveTab before first render so header highlights immediately while columns load
        var urlFileId = this.getUrlFileId();
        var initialFileId = urlFileId !== null ? urlFileId : this.primarySelectedFileId;
        var prevFileId = this.lastEditingFileId;
        var isGenuineSwitch =
            initialFileId !== null &&
            prevFileId !== null &&
            prevFileId !== "" &&
            String(prevFileId) !== String(initialFileId);
        this.localActiveTab = this.resolveInitialTabForFile(initialFileId, isGenuineSwitch);
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isActive = true;
        this._skipNextActivate = true;
        this.syncFromRouteAndLoad();
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this._isActive = true;
        if (this._skipNextActivate) {
            this._skipNextActivate = false;
            return;
        }
        this.syncFromRouteAndLoad();
    },
    deactivated() {
        dismissAllTooltips();
        this._isActive = false;
        this._skipNextActivate = false;
    },
    beforeDestroy() {
        this.cancelActiveRequest();
    },
    methods: {
        isValidL1Tab(key) {
            return typeof key === "string" && ALLOWED_L1_TABS.indexOf(key) !== -1;
        },
        isOnEditingRoute() {
            return Boolean(this.$route && this.$route.path === EDITING_ROUTE_PATH);
        },
        getUrlFileId() {
            return this.$route && this.$route.query ? parsePositiveInt(this.$route.query.file) : null;
        },
        getUrlTab() {
            var raw = this.$route && this.$route.query ? this.$route.query.tab : null;
            return this.isValidL1Tab(raw) ? raw : null;
        },
        resolveInitialTabForFile(fileId, isGenuineSwitch) {
            var urlTab = this.getUrlTab();
            if (urlTab) {
                return urlTab;
            }
            if (isGenuineSwitch) {
                return DEFAULT_L1_TAB;
            }
            if (fileId !== null && typeof fileId !== "undefined") {
                var saved = readSessionState("disc:f" + fileId, null);
                if (saved && typeof saved === "object" && this.isValidL1Tab(saved.tab)) {
                    return saved.tab;
                }
            }
            var storeTab = this.$store && this.$store.getters ? this.$store.getters.pandoraEditingActiveTabName : null;
            if (this.isValidL1Tab(storeTab)) {
                return storeTab;
            }
            return DEFAULT_L1_TAB;
        },
        setActiveTabSilently(tabKey, fileId) {
            var safeTab = this.isValidL1Tab(tabKey) ? tabKey : DEFAULT_L1_TAB;
            this._suppressTabSync = true;
            this.localActiveTab = safeTab;
            if (this.$store && this.$store.getters.pandoraEditingActiveTabName !== safeTab) {
                this.$store.dispatch("setSimonEditingActiveTabName", safeTab);
            }
            this._suppressTabSync = false;
            if (fileId !== null && typeof fileId !== "undefined") {
                writeSessionState("disc:f" + fileId, { tab: safeTab });
            }
        },
        syncEditingUrl(fileId, tabKey, clearSub) {
            if (!this.isOnEditingRoute()) {
                return;
            }
            var patch = {
                file: fileId !== null && typeof fileId !== "undefined" ? fileId : null,
                tab: this.isValidL1Tab(tabKey) ? tabKey : DEFAULT_L1_TAB,
            };
            if (clearSub === true) {
                patch.sub = null;
            }
            replaceRouteQuery(this.$router, this.$route, patch, { tab: DEFAULT_L1_TAB });
        },
        goToWorkspace() {
            if (this.$router) {
                this.$router.push("/workspace/index");
            }
        },
        normalizeWorkspaceFile(file) {
            if (!file || typeof file !== "object") {
                return null;
            }
            var parsedId = parsePositiveInt(file.id);
            if (parsedId === null) {
                return null;
            }
            var itemType = parseInt(file.item_type, 10);
            if (itemType === 3) {
                return null;
            }
            var rawExt = typeof file.extension === "string" ? file.extension : "";
            var cleanExt = rawExt.replace(/^\./, "").toLowerCase();
            var baseDisplay = file.display_filename || file.basename || file.filename || ("dataset_" + parsedId);
            var suffix = rawExt ? (rawExt.charAt(0) === "." ? rawExt : "." + rawExt) : "";
            var basename =
                suffix && baseDisplay.toLowerCase().slice(-suffix.length) === suffix.toLowerCase()
                    ? baseDisplay
                    : baseDisplay + suffix;
            var isCsv = cleanExt === "csv" || basename.toLowerCase().slice(-4) === ".csv";
            if (!isCsv) {
                return null;
            }
            return {
                id: parsedId,
                basename: basename,
                filename: file.filename || baseDisplay,
                extension: cleanExt || "csv",
                item_type: isFinite(itemType) && itemType > 0 ? itemType : 1,
            };
        },
        findMatchingCsvFile(list, urlFileId) {
            if (!Array.isArray(list)) {
                return null;
            }
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (item && Number(item.id) === urlFileId) {
                    var normalized = this.normalizeWorkspaceFile(item);
                    if (normalized) {
                        return normalized;
                    }
                }
            }
            return null;
        },
        syncFromRouteAndLoad() {
            var urlFileId = this.getUrlFileId();
            if (urlFileId !== null && (this.primarySelectedFileId === null || Number(this.primarySelectedFileId) !== urlFileId)) {
                this.hydrateFileFromUrl(urlFileId);
                return;
            }
            this.missingDeepLinkFileId = null;
            this.getFileDetails();
        },
        hydrateFileFromUrl(urlFileId) {
            this.cancelActiveRequest();
            const reqSeq = ++this._reqSeq;
            const source = axios.CancelToken.source();
            this._cancelSource = source;
            this._inFlightFileId = null;
            this.missingDeepLinkFileId = null;
            this.pageLoading = true;

            if (this.selectedFileDetails && (this.selectedFileDetails.id !== null || this.hasAvailableColumns)) {
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
            }

            const currentDir = this.$store.getters.workspace_current_directory || "uploads";
            const queryArgs = { sort_by: "created", sort: true };

            const tryFindInDir = (dir) => {
                return ApiReadFilesInUserDirectory(
                    { selectedDirectory: dir, settings: queryArgs },
                    { cancelToken: source.token }
                ).then((response) => {
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                        return this.findMatchingCsvFile(response.data.message, urlFileId);
                    }
                    return null;
                });
            };

            tryFindInDir(currentDir)
                .then((matched) => {
                    if (reqSeq !== this._reqSeq) {
                        return null;
                    }
                    if (!matched && currentDir !== "uploads") {
                        return tryFindInDir("uploads");
                    }
                    return matched;
                })
                .then((matched) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    if (matched) {
                        this.missingDeepLinkFileId = null;
                        this.selectedFiles = [matched];
                        this.getFileDetails();
                    } else {
                        this.missingDeepLinkFileId = urlFileId;
                        this.selectedFileDetails = { id: null, columns: [], summary: [] };
                        this.pageLoading = false;
                    }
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
                    this.missingDeepLinkFileId = urlFileId;
                    this.selectedFileDetails = { id: null, columns: [], summary: [] };
                    this.pageLoading = false;
                    console.error("Error hydrating deep-linked dataset:", error);
                });
        },
        cancelActiveRequest() {
            this._inFlightFileId = null;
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
                this.setActiveTabSilently(DEFAULT_L1_TAB, null);
                this.syncEditingUrl(null, DEFAULT_L1_TAB, true);
                this.$message({
                    message: this.$t("globals.errors.no_file_selected"),
                    type: "warning",
                    duration: 5000,
                    showClose: true,
                });
                return; // Exit if no file is selected
            }

            const prevFileId = this.lastEditingFileId;
            const urlFileId = this.getUrlFileId();
            const urlTab = this.getUrlTab();
            const hasUrlSubForTarget = Boolean(
                urlFileId !== null &&
                    String(urlFileId) === String(targetFileId) &&
                    this.$route &&
                    this.$route.query &&
                    this.$route.query.sub
            );
            const isGenuineSwitch =
                prevFileId !== null &&
                prevFileId !== "" &&
                String(prevFileId) !== String(targetFileId);
            const resolvedTab = this.resolveInitialTabForFile(targetFileId, isGenuineSwitch);
            const shouldClearSub = isGenuineSwitch && !urlTab && !hasUrlSubForTarget;

            this.setActiveTabSilently(resolvedTab, targetFileId);
            this.syncEditingUrl(targetFileId, resolvedTab, shouldClearSub);

            const currentLoadedId = this.selectedFileDetails ? this.selectedFileDetails.id : null;
            // Skip refetch when the same file's columns are already loaded
            if (currentLoadedId !== null && String(currentLoadedId) === String(targetFileId) && this.hasAvailableColumns) {
                if (String(this.lastEditingFileId) !== String(targetFileId)) {
                    this.lastEditingFileId = targetFileId;
                }
                this.pageLoading = false;
                return;
            }

            // Skip duplicate request if already loading this exact file
            if (this._cancelSource && this._inFlightFileId !== null && String(this._inFlightFileId) === String(targetFileId)) {
                return;
            }

            // Reset memory-only selectedFileDetails when switching or re-hydrating a file (do NOT reset activeEditingTabName on reload!)
            if (currentLoadedId === null || String(currentLoadedId) !== String(targetFileId)) {
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
            }

            this.lastEditingFileId = targetFileId;

            this.cancelActiveRequest();
            const reqSeq = ++this._reqSeq;
            const source = axios.CancelToken.source();
            this._cancelSource = source;
            this._inFlightFileId = targetFileId;

            this.pageLoading = true;
            getOverViewAavailableColumns({ selectedFileID: targetFileId }, { cancelToken: source.token })
                .then((response) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this._inFlightFileId = null;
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
                        this.lastEditingFileId = targetFileId;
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
                            this._inFlightFileId = null;
                            this.pageLoading = false;
                        }
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this._inFlightFileId = null;
                    this.$message({
                        message: this.$t("globals.errors.request_general") + (error && error.message ? ": " + error.message : ""),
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
    .discovery-empty-alert-body {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        margin-top: 4px;
    }

    .discovery-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 14px;
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 12px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }

    .discovery-header-top {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-width: 0;
        max-width: 100%;
    }

    .discovery-file-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        border-radius: 999px;
        background-color: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1e40af;
        font-size: 12.5px;
        font-weight: 600;
        max-width: 100%;
        min-width: 0;

        i {
            flex-shrink: 0;
            font-size: 13px;
            color: #2563eb;
        }

        .discovery-file-name {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .discovery-cols-pill {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        background-color: #f1f5f9;
        border: 1px solid #e2e8f0;
        color: #475569;
        font-size: 11.5px;
        font-weight: 600;
        white-space: nowrap;
    }

    .discovery-subtitle {
        margin: 0;
        flex: 1 1 320px;
        font-size: 12.5px;
        line-height: 1.45;
        color: #64748b;
    }

    .discovery-tab-label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .discovery-tabs-stage {
        position: relative;
    }

    .discovery-initial-skeleton {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .discovery-tab-icon {
        font-size: 14px;
        color: #64748b;
        transition: color 0.15s ease;
    }

    /deep/ .tab-container-first {
        border-radius: 10px;
        border-color: #e2e8f0;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

        > .el-tabs__header {
            border-top-left-radius: 10px;
            border-top-right-radius: 10px;
            overflow: hidden;
        }

        > .el-tabs__header .el-tabs__item.is-active .discovery-tab-icon {
            color: #2563eb;
        }
    }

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
