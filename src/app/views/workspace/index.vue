<template>
    <div class="app-container workspace-container" v-loading="loading" :element-loading-text="$t('globals.page_loading')" @click="closeContextMenus">
        <!-- Compact page header -->
        <header class="workspace-page-header">
            <div class="workspace-header-text">
                <h2 class="workspace-page-title">Workspace</h2>
                <p class="workspace-page-subtitle">
                    Upload CSV datasets or import sample data. Click a file to select it, then jump to Discovery or Predictive modeling.
                </p>
            </div>
            <span v-if="totalFiles > 0" class="workspace-count-pill">
                <i class="el-icon-document" aria-hidden="true"></i>
                <span>{{ totalFiles }} {{ totalFiles === 1 ? "item" : "items" }}</span>
            </span>
        </header>

        <!-- Upload & import card -->
        <section class="workspace-card workspace-upload-card">
            <div class="workspace-toolbar">
                <div class="workspace-toolbar-left">
                    <public-import ref="publicImporte" v-on:refresh-items="refreshFilesInDirectory"></public-import>
                </div>
                <div class="workspace-toolbar-right">
                    <el-button icon="el-icon-folder-add" size="small" type="primary" round @click.prevent.stop="createDirectory">
                        {{ $t("views.workspace.index.buttons.create_directory") }}
                    </el-button>
                    <el-button icon="el-icon-delete" size="small" type="primary" plain round @click.prevent.stop="deleteFilesInDirectory">
                        {{ $t("views.workspace.index.buttons.delete_all") }}
                    </el-button>
                </div>
            </div>
            <el-row class="dropzone-container" type="flex" align="top">
                <el-col :span="24">
                    <dropzone
                        ref="workspaceDropzone"
                        id="workspaceDropzone"
                        v-on:fileRemoveRequested="confirmDeleteFile"
                        v-on:fileRemoved="dropzoneRemoved"
                        v-on:fileUploaded="dropzoneUploaded"
                        v-on:dropzone-error="dropzoneError"
                        v-on:actionListener="dropzoneFileClick"
                        :showRemoveLink="!$config.isDemoServer"
                        :thumbnailHeight="100"
                        :thumbnailWidth="100"
                        :maxFiles="1000"
                        :maxFilesize="1000000"
                        :authToken="auth_token"
                        acceptedFiles=".txt,.csv,.gz,.fcs"
                        :url="user_settings_server_address_backend + '/backend/system/filesystem/upload'"
                    ></dropzone>
                </el-col>
            </el-row>
        </section>

        <!-- Files browser card -->
        <section class="workspace-card workspace-files-card">
            <div class="workspace-path-sort-bar">
                <div class="workspace-path">
                    <i class="el-icon-s-home path-home-icon"></i>
                    <el-breadcrumb class="path-breadcrumb" separator-class="el-icon-arrow-right">
                        <el-breadcrumb-item v-for="(item, index) in workspace_current_directory.split('/')" :key="index">
                            <a @click="changeDirectory(workspace_current_directory.split('/').slice(0, index + 1).join('/'))">{{ item }}</a>
                        </el-breadcrumb-item>
                    </el-breadcrumb>
                </div>
                <div class="workspace-sort-controls">
                    <el-select @change="refreshFilesInDirectory" size="small" class="filter-item workspace-sort-select" v-model="fetchSettings.args.sort_by">
                        <el-option v-for="item in fetchSettings.options.sort" :key="item.key" :label="item.label" :value="item.key"></el-option>
                    </el-select>
                    <el-switch v-model="fetchSettings.args.sort" @change="refreshFilesInDirectory" active-color="#059669" inactive-color="#64748b" active-text="ASC" inactive-text="DESC"></el-switch>
                </div>
            </div>
            <div v-if="selectedFiles.length > 0" class="workspace-selected-actions">
                <div class="selected-file-meta">
                    <span class="selected-badge" aria-hidden="true">
                        <i class="el-icon-check"></i>
                    </span>
                    <span class="selected-file-label" :title="selectedFiles[0].basename">
                        <i class="el-icon-document" aria-hidden="true"></i>
                        {{ selectedFiles[0].basename }}
                    </span>
                </div>
                <div class="selected-file-controls">
                    <div v-if="isSelectedFileCsv" class="selected-launch-buttons">
                        <el-button
                            size="mini"
                            round
                            class="btn-launch-discovery"
                            icon="el-icon-data-line"
                            @click.prevent.stop="navigateToModule('/apps/unsupervised-learning/start-exploration')"
                        >Data Discovery</el-button>
                        <el-button
                            size="mini"
                            type="primary"
                            round
                            class="btn-launch-ml"
                            icon="el-icon-cpu"
                            @click.prevent.stop="navigateToModule('/apps/supervised-learning/start-analysis')"
                        >Train ML Models</el-button>
                    </div>
                    <span v-if="isSelectedFileCsv" class="selected-actions-divider" aria-hidden="true"></span>
                    <div class="selected-file-buttons">
                        <el-button
                            v-if="isSelectedFileCsv"
                            size="mini"
                            type="info"
                            plain
                            round
                            icon="el-icon-view"
                            @click.prevent.stop="runSelectedFileAction('preview')"
                        >{{ $t("views.workspace.index.context_menu.preview") }}</el-button>
                        <el-button
                            size="mini"
                            type="success"
                            plain
                            round
                            icon="el-icon-download"
                            @click.prevent.stop="runSelectedFileAction('download')"
                        >{{ $t("views.workspace.index.context_menu.download") }}</el-button>
                        <el-button
                            v-if="!$config.isDemoServer"
                            size="mini"
                            type="danger"
                            plain
                            round
                            icon="el-icon-delete"
                            @click.prevent.stop="runSelectedFileAction('delete')"
                        >{{ $t("views.workspace.index.context_menu.delete") }}</el-button>
                    </div>
                </div>
            </div>
            <el-row class="files-container" type="flex" align="top">
                <el-col :span="24">
                    <div class="dropzone-previews dropzone"></div>
                </el-col>
            </el-row>
        </section>
        <div class="dropzone-context-menu">
            <ul class="menu-options">
                <li class="menu-option" @click="contextAction('select')">{{ $t("views.workspace.index.context_menu.select") }}</li>
                <li class="menu-option" @click="contextAction('download')">{{ $t("views.workspace.index.context_menu.download") }}</li>
                <li class="menu-option" v-if="!$config.isDemoServer" @click="contextAction('delete')">{{ $t("views.workspace.index.context_menu.delete") }}</li>
                <li class="menu-option" v-if="contextmenu.selectedFile && contextmenu.selectedFile.extension === 'csv'" @click="contextAction('preview')">{{ $t("views.workspace.index.context_menu.preview") }}</li>
            </ul>
        </div>
        <el-dialog
            :visible.sync="previewFileDataDialog"
            :width="isCompact ? '96%' : '82%'"
            top="4vh"
            custom-class="workspace-preview-dialog"
            append-to-body
            @close="handlePreviewDialogClose"
        >
            <div slot="title" class="preview-dialog-header">
                <div class="preview-dialog-title-wrap">
                    <span class="preview-dialog-title" :title="previewFileName">
                        <i class="el-icon-data-analysis" aria-hidden="true"></i>
                        {{ previewFileName || "Dataset Preview" }}
                    </span>
                    <span class="preview-dialog-subtitle">
                        {{ previewActiveTab === "profile" ? "Dataset health profile & candidate targets" : "Preview of the First " + currentPreviewRows + " Rows and 50 Columns" }}
                    </span>
                </div>
                <div class="preview-dialog-head-actions">
                    <el-button
                        size="mini"
                        plain
                        round
                        icon="el-icon-refresh"
                        :loading="previewProfileLoading"
                        class="btn-preview-refresh"
                        @click="refreshPreviewProfile"
                    >
                        Profile &amp; Preview
                    </el-button>
                </div>
            </div>

            <el-tabs v-model="previewActiveTab" class="workspace-preview-tabs">
                <el-tab-pane name="profile" label="Health & Profile">
                    <dataset-profiler
                        :columns="previewProfileColumns"
                        :summary="previewProfileSummary"
                        :file-name="previewFileName"
                        :loading="previewProfileLoading"
                        :error-message="previewProfileError"
                        :show-workspace-actions="true"
                        @open-discovery="openPreviewFileInDiscovery"
                        @open-analysis="openPreviewFileInAnalysis"
                    ></dataset-profiler>
                </el-tab-pane>

                <el-tab-pane name="raw" :label="'Raw Data Sample (' + currentPreviewRows + '\u00d750)'">
                    <div class="dataset_preview_container" v-loading="previewRawLoading" element-loading-text="Loading raw sample...">
                        <el-table 
                            :max-height="isMobile ? 380 : 500"
                            border 
                            :summary-method="getPreviewSummaries" 
                            show-summary 
                            :data="previewFileData" 
                            size="medium" 
                            v-if="previewFileData.length > 0 && previewFileData[0]"
                        >
                            <!-- Existing columns -->
                            <el-table-column 
                                v-for="(colItem, colIndex) in Object.keys(previewFileData[0])" 
                                :prop="colItem" 
                                :key="colItem + '_' + colIndex" 
                                :label="colItem"
                                :width="150"
                                sortable
                                class-name="custom-column"
                            >
                                <template v-slot:header="{ column, $index }">
                                    <span :title="column.label " ><i class="el-icon-arrow-right"></i> {{ column.label }}</span>
                                </template>
                                <template v-slot:default="{ row }">
                                    <span 
                                        :style="{ 'margin-left': '10px', 'font-weight': isNaN(Number(row[colItem])) ? 'bold' : 'normal' }">
                                        {{ row[colItem] }}
                                    </span>
                                </template>
                            </el-table-column>
                        </el-table>
                        <div v-else-if="!previewRawLoading" class="preview-raw-empty">
                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                            <span>{{ previewRawError || "No preview rows returned for this file." }}</span>
                        </div>
                    </div>
                </el-tab-pane>
            </el-tabs>

            <div slot="footer" class="preview-dialog-footer">
                <div class="preview-footer-left">
                    <el-button
                        size="small"
                        plain
                        round
                        icon="el-icon-view"
                        @click="previewActiveTab = previewActiveTab === 'profile' ? 'raw' : 'profile'"
                    >
                        {{ previewActiveTab === "profile" ? "View Raw Sample" : "Profile & Preview" }}
                    </el-button>
                </div>
                <div class="preview-footer-right">
                    <el-button size="small" round @click="previewFileDataDialog = false">Close</el-button>
                </div>
            </div>
        </el-dialog>
    </div>
</template>
<script>
import axios from "axios";
import { Dropzone, publicImport } from "./components";
import DatasetProfiler from "@/components/DatasetProfiler";
import { mapGetters } from "vuex";

import { readFilesInUserDirectory as ApiReadFilesInUserDirectory, deleteFile as ApiDeleteFile, createDirectory as ApiCreateDirectory, filePreview as ApiFilePreview, genarateFileDownloadLink as ApiGenarateFileDownloadLink } from "@/api/backend";
import { getOverViewAavailableColumns } from "@/api/plots";
import { withPlotCache } from "@/utils/plotCache";
import { md5String } from "@/utils";
import { downloadItemsTemplate } from "@/utils/templates.js";
import responsiveMixin from "@/utils/responsiveMixin";
import { readSessionState, writeSessionState, replaceRouteQuery, sanitizeWorkspaceDir } from "@/utils/viewState";

const DELETE_BATCH_SIZE = 50;
const ALLOWED_SORT_BY = ["display_filename", "created", "size", "item_type"];
const WS_SESSION_SCOPE = "ws";
const WS_QUERY_DEFAULTS = { dir: "uploads", sortBy: "created", order: "asc" };

function escapeHtmlText(str) {
    return String(str === null || typeof str === "undefined" ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export default {
    name: "workspace",
    mixins: [responsiveMixin],

    components: {
        Dropzone,
        publicImport,
        DatasetProfiler,
    },
    data() {
        return {
            loading: false,
            refreshLoading: false,
            totalFileSize: 0,
            totalFiles: 0,
            directoryFilesHash: "",

            previewFileData: [],
            previewRawLoading: false,
            previewRawError: "",
            currentPreviewPage: 1,

            currentPreviewRows: 100,
            currentPreviewColumns: 100,

            previewFileDataDialog: false,
            previewActiveTab: "profile",
            previewFileRecord: null,
            previewFileName: "",
            previewProfileColumns: [],
            previewProfileSummary: null,
            previewProfileLoading: false,
            previewProfileError: "",

            fetchSettings: {
                args: {
                    sort_by: "created",
                    sort: true,
                },
                options: {
                    sort: [
                        { label: "Name", key: "display_filename" },
                        { label: "Date", key: "created" },
                        { label: "Size", key: "size" },
                        { label: "Type", key: "item_type" }
                    ],
                },
            },
            contextmenu: {
                element: null,
                visible: false,
                selectedFile: null,
            },
        };
    },
    created() {
        this._previewProfileCancelSource = null;
        this._previewRawCancelSource = null;
        this._previewProfileSeq = 0;
        this._previewRawSeq = 0;
        this.hydrateWorkspaceState();
    },
    mounted() {
        this.contextmenu.element = document.querySelector(".dropzone-context-menu");
        this.syncWorkspaceState();
        this.fetchReadFilesInDirectory();
    },
    beforeDestroy() {
        this.cancelPreviewRequests();
    },
    computed: {
        ...mapGetters(["user_settings_server_address_backend", "auth_token"]),
        workspace_current_directory: {
            get() {
                return this.$store.getters.workspace_current_directory;
            },
            set(value) {
                this.$store.dispatch("setWorkspaceDirectory", value);
            },
        },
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
        isSelectedFileCsv() {
            if (!Array.isArray(this.selectedFiles) || this.selectedFiles.length === 0) {
                return false;
            }
            const file = this.selectedFiles[0];
            if (!file) {
                return false;
            }
            const ext = String(file.extension || "").replace(/^\./, "").toLowerCase();
            if (ext === "csv") {
                return true;
            }
            const base = String(file.basename || "").toLowerCase();
            return base.slice(-4) === ".csv";
        },
    },
    methods: {
        hydrateWorkspaceState() {
            var rawSaved = readSessionState(WS_SESSION_SCOPE, {});
            var saved = rawSaved && typeof rawSaved === "object" && !Array.isArray(rawSaved) ? rawSaved : {};
            var isWs = Boolean(this.$route && this.$route.path === "/workspace/index");
            var q = isWs && this.$route.query && typeof this.$route.query === "object" ? this.$route.query : {};

            var targetDir = "uploads";
            if (typeof q.dir === "string" && q.dir.trim() !== "") {
                targetDir = sanitizeWorkspaceDir(q.dir, "uploads");
            } else if (typeof this.workspace_current_directory === "string" && this.workspace_current_directory.trim() !== "") {
                targetDir = sanitizeWorkspaceDir(this.workspace_current_directory, "uploads");
            }
            if (targetDir !== this.workspace_current_directory) {
                this.workspace_current_directory = targetDir;
            }

            var resolvedSortBy = "created";
            if (typeof q.sortBy === "string" && ALLOWED_SORT_BY.indexOf(q.sortBy) !== -1) {
                resolvedSortBy = q.sortBy;
            } else if (typeof saved.sortBy === "string" && ALLOWED_SORT_BY.indexOf(saved.sortBy) !== -1) {
                resolvedSortBy = saved.sortBy;
            }
            this.fetchSettings.args.sort_by = resolvedSortBy;

            var resolvedSort = true;
            if (q.order === "desc") {
                resolvedSort = false;
            } else if (q.order === "asc") {
                resolvedSort = true;
            } else if (saved.order === "desc") {
                resolvedSort = false;
            } else if (saved.order === "asc") {
                resolvedSort = true;
            }
            this.fetchSettings.args.sort = resolvedSort;
        },
        syncWorkspaceState() {
            var dir = sanitizeWorkspaceDir(this.workspace_current_directory, "uploads");
            var sortBy = ALLOWED_SORT_BY.indexOf(this.fetchSettings.args.sort_by) !== -1
                ? this.fetchSettings.args.sort_by
                : "created";
            var order = this.fetchSettings.args.sort === false ? "desc" : "asc";
            writeSessionState(WS_SESSION_SCOPE, {
                dir: dir,
                sortBy: sortBy,
                order: order,
            });
            if (this.$route && this.$route.path === "/workspace/index") {
                replaceRouteQuery(
                    this.$router,
                    this.$route,
                    {
                        dir: dir,
                        sortBy: sortBy,
                        order: order,
                    },
                    WS_QUERY_DEFAULTS
                );
            }
        },
        navigateToModule(path) {
            if (path && this.$router && (!this.$route || this.$route.path !== path)) {
                if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0] && this.selectedFiles[0].id) {
                    this.$router.push({
                        path: path,
                        query: { file: String(this.selectedFiles[0].id) },
                    });
                } else {
                    this.$router.push(path);
                }
            }
        },
        changeDirectory(newDirectory) {
            console.log("Current directory: " + this.workspace_current_directory);
            console.log("New directory: " + newDirectory);
            var safeDir = sanitizeWorkspaceDir(newDirectory, "uploads");

            if (safeDir !== this.workspace_current_directory) {
                this.workspace_current_directory = safeDir;
                this.refreshFilesInDirectory();
            }
        },
        tOr(key, fallback) {
            return this.$te && this.$te(key) ? this.$t(key) : fallback;
        },
        cancelPreviewRequests() {
            if (this._previewProfileCancelSource) {
                this._previewProfileCancelSource.cancel("Preview dialog closed");
                this._previewProfileCancelSource = null;
            }
            if (this._previewRawCancelSource) {
                this._previewRawCancelSource.cancel("Preview dialog closed");
                this._previewRawCancelSource = null;
            }
        },
        handlePreviewDialogClose() {
            this.cancelPreviewRequests();
            this._previewProfileSeq = (this._previewProfileSeq || 0) + 1;
            this._previewRawSeq = (this._previewRawSeq || 0) + 1;
            this.previewFileData = [];
            this.previewRawLoading = false;
            this.previewRawError = "";
            this.previewProfileColumns = [];
            this.previewProfileSummary = null;
            this.previewProfileLoading = false;
            this.previewProfileError = "";
            this.previewFileRecord = null;
            this.previewFileName = "";
            this.currentPreviewPage = 1;
            this.previewActiveTab = "profile";
        },
        deleteFilesInDirectory() {
            const allItems = this.$refs.workspaceDropzone ? this.$refs.workspaceDropzone.getFiles() : [];
            if (allItems.length === 0) {
                this.$message({
                    type: "info",
                    message: this.tOr(
                        "views.workspace.index.operations.delete_all.empty",
                        "Current directory is already empty."
                    ),
                });
                return;
            }

            this.$confirm(
                this.$t("views.workspace.index.operations.delete_all.dialog.description"),
                this.$t("views.workspace.index.operations.delete_all.dialog.title"),
                {
                    type: "warning",
                }
            )
                .then(async () => {
                    if (this.$config.isDemoServer) {
                        this.$message({
                            type: "warning",
                            message: this.$t("globals.demo_server.function_disabled"),
                        });
                        return;
                    }

                    // Compact payload: backend /system/filesystem/delete iterates selectedFiles[{ fileId, item_type }]
                    const compactFiles = allItems.map((item) => ({
                        fileId: item.fileId,
                        item_type: item.item_type,
                    }));

                    this.loading = true;
                    let allSucceeded = true;
                    let anySucceeded = false;

                    try {
                        // Single call when <= DELETE_BATCH_SIZE; chunk sequentially for very large dirs (GET URL length safety)
                        for (let offset = 0; offset < compactFiles.length; offset += DELETE_BATCH_SIZE) {
                            const chunk = compactFiles.slice(offset, offset + DELETE_BATCH_SIZE);
                            const response = await ApiDeleteFile({ selectedFiles: chunk });
                            if (response && response.data && response.data.success === true) {
                                anySucceeded = true;
                            } else {
                                allSucceeded = false;
                            }
                        }

                        const deletedIdSet = {};
                        for (let i = 0; i < compactFiles.length; i++) {
                            deletedIdSet[compactFiles[i].fileId] = true;
                        }
                        if (anySucceeded) {
                            this.selectedFiles = this.selectedFiles.filter((item) => !deletedIdSet[item.id]);
                        }

                        if (allSucceeded) {
                            this.$message({
                                type: "success",
                                message: this.tOr(
                                    "views.workspace.index.operations.delete_all.success",
                                    "Deleted " + compactFiles.length + " item(s)."
                                ),
                            });
                        } else if (anySucceeded) {
                            this.$message({
                                type: "warning",
                                message: this.tOr(
                                    "views.workspace.index.operations.delete_all.partial",
                                    "Some items could not be deleted. Directory has been refreshed."
                                ),
                            });
                        } else {
                            this.$message({
                                type: "warning",
                                message: this.$t("globals.errors.request_general"),
                            });
                        }
                    } catch (error) {
                        console.log(error);
                        this.$message({
                            type: "warning",
                            message: this.$t("globals.errors.request_general"),
                        });
                    } finally {
                        this.loading = false;
                        // Refresh directory ONCE after batch completion
                        this.refreshFilesInDirectory();
                    }
                })
                .catch(() => {
                    this.$message({
                        type: "info",
                        message: this.$t("globals.messages.canceled"),
                    });
                });
        },
        manuallyAddFiles(files) {
            if (Array.isArray(files) && this.$refs.workspaceDropzone) {
                files.map((file, i) => {
                    this.totalFileSize += file.size;

                    let name = "";
                    let extension = "";
                    let size = "";

                    if (parseInt(file.item_type) === 1) {
                        name = file.display_filename + file.extension;
                        extension = file.extension.replace(".", "");
                        size = file.size || 0;
                    } else if (parseInt(file.item_type) === 3) {
                        name = file.display_filename;
                        extension = "";
                        size = file.size || 0;
                    } else {
                        name = file.display_filename;
                        extension = "";
                        size = null;
                    }

                    this.$refs.workspaceDropzone.manuallyAddFile({
                        fileId: parseInt(file.id),
                        size: size,
                        name: name,
                        basename: file.display_filename,
                        extension: extension,
                        mime_type: file.mime_type || "text/plain",
                        item_type: parseInt(file.item_type),
                    });
                });
            }
        },
        closeContextMenus(event) {
            if (this.contextmenu.visible) {
                this.toggleMenu("hide");
            }
        },
        toggleMenu(command) {
            if (!this.contextmenu.element) {
                return;
            }
            const show = command === "show";
            this.contextmenu.element.style.display = show ? "block" : "none";
            this.contextmenu.visible = show;
        },
        setPosition({ top, left }) {
            if (!this.contextmenu.element) {
                return;
            }
            const menuWidth = 170;
            const menuHeight = 180;
            const clampedLeft = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - menuWidth - 8));
            const clampedTop = Math.min(Math.max(8, top), Math.max(8, window.innerHeight - menuHeight - 8));
            this.contextmenu.element.style.left = `${clampedLeft}px`;
            this.contextmenu.element.style.top = `${clampedTop}px`;
            this.toggleMenu("show");
        },
        runSelectedFileAction(action) {
            if (!this.selectedFiles || this.selectedFiles.length === 0) {
                return;
            }
            const f = this.selectedFiles[0];
            this.contextmenu.selectedFile = {
                fileId: f.id,
                id: f.id,
                name: f.basename,
                basename: f.basename,
                extension: f.extension,
                item_type: f.item_type,
            };
            this.contextAction(action);
        },
        getPreviewSummaries(param) {
            const { columns, data } = param;
            const sums = [];
            columns.forEach((column, index) => {

                // Convert column values to numbers, filtering out non-numeric values
                const values = data.map(item => parseFloat(item[column.property])).filter(value => !isNaN(value));

                if (values.length > 0) {
                    // Calculate sum and round to 3 decimal places
                    const sum = values.reduce((prev, curr) => prev + curr, 0);
                    sums[index] = parseFloat(sum.toFixed(3)); // Ensure the result is a number
                } else {
                    sums[index] = 'N/A'; // Use 'N/A' if there are no numeric values to sum
                }
            });
            return sums;
        },

        buildPreviewSelectedFile(rawFile) {
            if (!rawFile || typeof rawFile !== "object") {
                return null;
            }
            var rawId = typeof rawFile.fileId !== "undefined" ? rawFile.fileId : rawFile.id;
            var id = parseInt(rawId, 10);
            if (!isFinite(id) || id <= 0) {
                return null;
            }
            var ext = String(rawFile.extension || "").replace(/^\./, "");
            var base = String(rawFile.name || rawFile.basename || ("dataset_" + id));
            return {
                id: id,
                basename: base,
                extension: ext,
                item_type: parseInt(rawFile.item_type, 10) || 1,
            };
        },
        loadPreviewProfile(fileId, forceRefresh) {
            if (!fileId) {
                return;
            }
            if (this._previewProfileCancelSource) {
                this._previewProfileCancelSource.cancel("Superseded preview profile request");
                this._previewProfileCancelSource = null;
            }
            var source = axios.CancelToken.source();
            this._previewProfileCancelSource = source;
            var seq = (this._previewProfileSeq || 0) + 1;
            this._previewProfileSeq = seq;

            this.previewProfileLoading = true;
            this.previewProfileError = "";

            var self = this;
            withPlotCache(
                "/plots/editing/overview/getAvaliableColumns",
                { selectedFileID: fileId },
                function () {
                    return getOverViewAavailableColumns(
                        { selectedFileID: fileId },
                        { cancelToken: source.token, silentError: true }
                    );
                },
                {
                    forceRefresh: Boolean(forceRefresh),
                    userId: this.$store.getters.user_id,
                }
            )
                .then(function (cacheResult) {
                    if (seq !== self._previewProfileSeq) {
                        return;
                    }
                    self._previewProfileCancelSource = null;
                    var response = cacheResult && cacheResult.response ? cacheResult.response : cacheResult;
                    if (
                        response &&
                        response.data &&
                        response.data.success === true &&
                        response.data.message &&
                        Array.isArray(response.data.message.columns)
                    ) {
                        var cols = response.data.message.columns.map(function (c) {
                            return c && typeof c === "object" ? Object.freeze(c) : c;
                        });
                        var frozenCols = Object.freeze(cols);
                        var rawSummary = response.data.message.summary || null;
                        self.previewProfileColumns = frozenCols;
                        self.previewProfileSummary = rawSummary && typeof rawSummary === "object" ? Object.freeze(rawSummary) : null;
                        if (
                            Array.isArray(self.selectedFiles) &&
                            self.selectedFiles.length > 0 &&
                            self.selectedFiles[0] &&
                            String(self.selectedFiles[0].id) === String(fileId)
                        ) {
                            self.selectedFileDetails = {
                                id: fileId,
                                columns: frozenCols,
                                summary: rawSummary || [],
                                saveObjectHash: response.data.message.saveObjectHash,
                            };
                        }
                    } else {
                        self.previewProfileError = "Server returned an incomplete dataset profile.";
                    }
                    self.previewProfileLoading = false;
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._previewProfileSeq) {
                        return;
                    }
                    self._previewProfileCancelSource = null;
                    self.previewProfileLoading = false;
                    self.previewProfileError = "Unable to compute dataset health profile. You can still inspect the Raw Data Sample tab.";
                });
        },
        refreshPreviewProfile() {
            if (!this.previewFileRecord || !this.previewFileRecord.id) {
                return;
            }
            this.loadPreviewProfile(this.previewFileRecord.id, true);
        },
        openPreviewFileInDiscovery() {
            var fileObj = this.previewFileRecord;
            if (!fileObj || !fileObj.id) {
                return;
            }
            this.$store.dispatch("setSelectedFiles", [fileObj]);
            this.previewFileDataDialog = false;
            this.$router.push({
                path: "/apps/unsupervised-learning/start-exploration",
                query: { file: String(fileObj.id) },
            });
        },
        openPreviewFileInAnalysis(colObj) {
            var fileObj = this.previewFileRecord;
            if (!fileObj || !fileObj.id) {
                return;
            }
            this.$store.dispatch("setSelectedFiles", [fileObj]);
            if (colObj && typeof colObj === "object") {
                var outcomeObj = {
                    original: colObj.original,
                    remapped: colObj.remapped,
                    position: colObj.position,
                };
                if (typeof colObj.unique_count === "number" && isFinite(colObj.unique_count)) {
                    outcomeObj.unique_count = colObj.unique_count;
                }
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", [outcomeObj]);
                try {
                    window.sessionStorage.setItem(
                        "pandora:pendingAnalysisOutcome",
                        JSON.stringify({
                            fileId: fileObj.id,
                            outcome: outcomeObj,
                            enableAllPredictors: false,
                            ts: Date.now(),
                        })
                    );
                } catch (e) {
                    // Ignore sessionStorage quota or privacy errors
                }
            }
            this.previewFileDataDialog = false;
            this.$router.push({
                path: "/apps/supervised-learning/start-analysis",
                query: { file: String(fileObj.id) },
            });
        },
        loadPreview(page = 1) {
            const targetFile = this.contextmenu.selectedFile;
            const fileRecord = this.buildPreviewSelectedFile(targetFile);
            this.currentPreviewPage = page;

            if (page === 1) {
                this.previewFileRecord = fileRecord;
                this.previewFileName = fileRecord ? fileRecord.basename : "";
                this.previewActiveTab = "profile";
                this.previewFileData = [];
                this.previewRawError = "";
                this.previewProfileColumns = [];
                this.previewProfileSummary = null;
                this.previewProfileError = "";
                this.previewFileDataDialog = true;

                if (fileRecord && fileRecord.id) {
                    this.loadPreviewProfile(fileRecord.id, false);
                }
            }

            if (this._previewRawCancelSource) {
                this._previewRawCancelSource.cancel("Superseded raw preview request");
                this._previewRawCancelSource = null;
            }
            const rawSource = axios.CancelToken.source();
            this._previewRawCancelSource = rawSource;
            const rawSeq = (this._previewRawSeq || 0) + 1;
            this._previewRawSeq = rawSeq;

            this.previewRawLoading = true;
            ApiFilePreview(
                { selectedFile: targetFile, page: this.currentPreviewPage, rows: this.currentPreviewRows },
                { cancelToken: rawSource.token, silentError: true }
            )
                .then((response) => {
                    if (rawSeq !== this._previewRawSeq) {
                        return;
                    }
                    this._previewRawCancelSource = null;
                    if (response && response.data && response.data.success) {
                        const incoming = Array.isArray(response.data.message) ? response.data.message : [];
                        const frozenIncoming = incoming.map((row) => (row && typeof row === "object" ? Object.freeze(row) : row));
                        if (page === 1) {
                            this.previewFileData = Object.freeze(frozenIncoming);
                        } else {
                            this.previewFileData = Object.freeze(this.previewFileData.concat(frozenIncoming));
                        }
                    } else {
                        this.previewRawError = this.$t("globals.messages.not_implemented");
                    }
                    this.previewRawLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (rawSeq !== this._previewRawSeq) {
                        return;
                    }
                    this._previewRawCancelSource = null;
                    console.error(error);
                    this.previewRawError = "Could not load raw data sample.";
                    this.previewRawLoading = false;
                });
        },
        contextAction(action) {
            console.log(action);
            if (action === "select") {
                this.dropzoneFileClick({ file: this.contextmenu.selectedFile });
            } else if (action === "preview") {
                this.loadPreview(1);
            } else if (action === "download") {

                    ApiGenarateFileDownloadLink({ downloadType: "userFile", recordID: this.contextmenu.selectedFile.fileId })
                        .then((response) => {
                            if (response.data.success === true && response.data.message.length > 0) {
                                this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                                    dangerouslyUseHTMLString: true,
                                    callback: (action) => {},
                                });
                            }else{
                                console.log(response.data);
                            }
                        })
                        .catch((error) => {
                            console.log(error);
                        });

            } else if (action === "delete") {
                this.confirmDeleteFile(this.contextmenu.selectedFile);
            } else {
                this.$message({
                    type: "info",
                    message: this.$t("globals.messages.not_implemented"),
                });
            }
        },
        /**
         * Triggers on file click; action: click/contextmenu, file: item
         * @param  {[type]} item [description]
         * @return {[type]}      [description]
         */
        dropzoneFileClick(item) {
            if (this.contextmenu.visible) {
                this.toggleMenu("hide");
            }
            if (item.action === "contextmenu") {
                item.event.preventDefault();


                this.contextmenu.selectedFile = item.file;

                this.setPosition({
                    left: item.event.clientX,
                    top: item.event.clientY,
                });
                return false;
            }

            const selectedFile = {
                id: parseInt(item.file.fileId),
                basename: item.file.name,
                extension: item.file.extension,
                item_type: item.file.item_type,
            };

            if (selectedFile.item_type === 3) {
                let newDirectory = this.workspace_current_directory + "/" + selectedFile.basename;
                this.changeDirectory(newDirectory);
                return;
            }

            let isAlreadySelected = this.selectedFiles.some((file) => file.id === selectedFile.id);

            // if no files are selected select this one
            if (this.selectedFiles.length === 0) {
                this.selectedFiles = [selectedFile];
                item.file.previewElement.classList.add("dz-selected");
                // if file already selected deselect it
            } else if (isAlreadySelected === true) {
                this.selectedFiles = this.selectedFiles.filter(({ id }) => selectedFile.id !== id);
                item.file.previewElement.classList.remove("dz-selected");
                // if file is not selected deselect all others and select current
            } else {
                this.selectedFiles = this.selectedFiles.filter(({ id }) => selectedFile.id !== id);
                if (this.$refs.workspaceDropzone) {
                    this.$refs.workspaceDropzone.deselectAllFiles();
                }
                if (isAlreadySelected === false) {
                    if (item.file.previewElement) {
                        item.file.previewElement.classList.add("dz-selected");
                    }
                    this.selectedFiles = [selectedFile];
                }
            }
        },
        dropzoneUploaded(uploadResponse, element) {
            // If we have file info than upload is successful
            if (typeof uploadResponse.remote_message === "undefined") {
                this.$message({ message: uploadResponse.name + " " + this.$t("views.workspace.components.dropzone.messages.upload_sucessfull"), type: "success" });
            } else {
                const safeName = escapeHtmlText(uploadResponse.name);
                const failedLabel = escapeHtmlText(
                    this.tOr("views.workspace.components.dropzone.messages.upload_unsucessfull", "Errors while uploading file")
                );
                let errorMessage = safeName + " " + failedLabel + "<br /><br />";
                const messages = Array.isArray(uploadResponse.remote_message)
                    ? uploadResponse.remote_message
                    : [uploadResponse.remote_message];
                let counter = 1;
                messages.forEach((item) => {
                    const key = "views.workspace.components.dropzone.messages." + item;
                    const text = this.$te && this.$te(key) ? this.$t(key) : String(item);
                    errorMessage += counter + ". " + escapeHtmlText(text) + "<br />";
                    counter++;
                });

                this.$message({
                    showClose: true,
                    message: errorMessage,
                    dangerouslyUseHTMLString: true,
                    duration: 10000,
                    type: "error",
                });
            }
        },
        dropzoneError(file, errorMessage, xhr) {
            const fileName = file && file.name ? file.name : "File";
            let detail = "";
            if (typeof errorMessage === "string" && errorMessage.trim().length > 0) {
                detail = errorMessage.trim();
            } else if (errorMessage && typeof errorMessage === "object") {
                if (Array.isArray(errorMessage.message)) {
                    detail = errorMessage.message.join("; ");
                } else if (typeof errorMessage.message === "string") {
                    detail = errorMessage.message;
                } else if (typeof errorMessage.error === "string") {
                    detail = errorMessage.error;
                }
            }
            if (!detail && xhr) {
                if (xhr.status === 0) {
                    detail = "Upload timed out or connection was lost.";
                } else if (xhr.status === 413) {
                    detail = "File is too large for the server limit.";
                } else if (xhr.status === 401) {
                    detail = "Your session has expired. Please sign in again.";
                } else if (xhr.status >= 400) {
                    detail = "Server returned HTTP " + xhr.status + ".";
                }
            }
            if (!detail) {
                detail = this.tOr(
                    "views.workspace.components.dropzone.messages.upload_unsucessfull",
                    "Upload failed. Please try again."
                );
            }
            this.$message({
                showClose: true,
                type: "error",
                duration: 8000,
                message: fileName + ": " + detail,
            });
            if (file && this.$refs.workspaceDropzone) {
                this.$refs.workspaceDropzone.removeSinglePreviewSilently(file);
            }
        },
        confirmDeleteFile(file) {
            if (!file || !file.fileId) {
                return;
            }
            if (this.$config.isDemoServer) {
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
                return;
            }
            const label = file.name || file.basename || ("#" + file.fileId);
            const itemKind = Number(file.item_type) === 3 ? "directory" : "file";
            const confirmMsg = this.$te("views.workspace.index.operations.delete_single.dialog.description")
                ? this.$t("views.workspace.index.operations.delete_single.dialog.description") + " (" + label + ")"
                : 'Delete ' + itemKind + ' "' + label + '" permanently?';
            const confirmTitle = this.tOr(
                "views.workspace.index.operations.delete_single.dialog.title",
                this.$t("views.workspace.index.operations.delete_all.dialog.title")
            );

            this.$confirm(confirmMsg, confirmTitle, {
                type: "warning",
            })
                .then(() => {
                    this.dropzoneRemoved(file);
                })
                .catch(() => {
                    this.$message({
                        type: "info",
                        message: this.$t("globals.messages.canceled"),
                    });
                });
        },
        dropzoneRemoved(file) {
            if (this.refreshLoading === true || !file || !file.fileId) {
                return;
            }
            const compactItem = {
                fileId: parseInt(file.fileId, 10),
                item_type: parseInt(file.item_type, 10) || 1,
            };
            this.loading = true;
            ApiDeleteFile({ selectedFiles: [compactItem] })
                .then((response) => {
                    if (response && response.data && response.data.success === true) {
                        this.$message({ message: file.name + " " + this.$t("globals.messages.deleted"), type: "success" });
                        this.selectedFiles = this.selectedFiles.filter(function(item) {
                            return compactItem.fileId !== item.id;
                        });
                    } else {
                        console.log(response);
                        if (compactItem.item_type === 3) {
                            this.$message({
                                type: "info",
                                message: this.$t("globals.messages.not_implemented"),
                            });
                        } else {
                            this.$message({ message: this.$t("globals.errors.request_general"), type: "warning" });
                        }
                    }

                    this.refreshFilesInDirectory();
                    this.loading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.loading = false;
                    this.$message({ message: this.$t("globals.errors.request_general"), type: "warning" });
                    this.refreshFilesInDirectory();
                });
        },
        createDirectory() {
            this.$prompt('Please enter directory name', 'New directory', {
                confirmButtonText: 'OK',
                cancelButtonText: 'Cancel',
            }).then(({ value }) => {
                this.loading = true;
                ApiCreateDirectory({ currentDirectory: this.workspace_current_directory, subDirectory: value })
                    .then((response) => {
                        if (response.data.success === true) {
                            this.$message({ message: value + " " + this.$t("views.workspace.components.dropzone.messages.directory_created_success"), type: "success" });
                        } else {
                            this.$message({
                                type: 'error',
                                message: this.$t("views.workspace.components.dropzone.messages.directory_created_error")
                            });
                        }
                        this.loading = false;
                        this.refreshFilesInDirectory();
                    })
                    .catch((error) => {
                        console.log(error);
                        this.loading = false;
                        this.$message({
                            type: 'error',
                            message: this.$t("views.workspace.components.dropzone.messages.directory_created_error")
                        });
                    });
            }).catch(() => {
                this.$message({
                    type: 'info',
                    message: 'Input canceled'
                });
                this.refreshFilesInDirectory();
            });
        },
        fetchReadFilesInDirectory() {
            this.loading = true;
            ApiReadFilesInUserDirectory({ selectedDirectory: this.workspace_current_directory, settings: this.fetchSettings.args })
                .then((response) => {
                    if (response.data.success === true) {
                        const directoryFilesHash = md5String(JSON.stringify(response.data.message));
                        if (this.directoryFilesHash !== directoryFilesHash) {

                            this.totalFiles = response.data.message.length;
                            this.manuallyAddFiles(response.data.message);

                            if (this.selectedFiles.length > 0 && this.$refs.workspaceDropzone) {
                                this.$refs.workspaceDropzone.preselectFilesByID(this.selectedFiles);
                            }
                        }
                    } else {
                        console.log(response);
                    }
                    this.loading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.loading = false;
                });
        },
        refreshFilesInDirectory() {
            this.syncWorkspaceState();
            this.refreshLoading = true;
            this.directoryFilesHash = "";
            if (this.$refs.workspaceDropzone) {
                this.$refs.workspaceDropzone.clearPreviewsSilently();
            }
            this.fetchReadFilesInDirectory();
            this.refreshLoading = false;
        },
    },
    watch: {
        selectedFiles(newVal, oldVal) {
            if (newVal.length === 0) {
                if (this.$refs.workspaceDropzone) {
                    this.$refs.workspaceDropzone.deselectAllFiles();
                }
                // Reset selected file details that are set in editing module
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
            }
        },
    },
};

</script>
<style rel="stylesheet/scss" lang="scss">
.workspace-page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 16px;
    margin-bottom: 12px;
    padding: 2px 2px 0;

    .workspace-header-text {
        min-width: 0;
        flex: 1 1 260px;
    }

    .workspace-page-title {
        margin: 0;
        font-size: 19px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
        letter-spacing: -0.015em;
    }

    .workspace-page-subtitle {
        margin: 3px 0 0;
        font-size: 13px;
        line-height: 1.45;
        color: #64748b;
    }

    .workspace-count-pill {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 12px;
        font-weight: 600;
        color: #475569;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 5px 11px;
        font-variant-numeric: tabular-nums;
    }
}

.workspace-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

    & + .workspace-card {
        margin-top: 12px;
    }
}

.workspace-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;

    .workspace-toolbar-left,
    .workspace-toolbar-right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;

        .el-button {
            margin-left: 0 !important;
        }
    }
}

.workspace-path-sort-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-bottom: 12px;
    border-bottom: 1px solid #f1f5f9;

    .workspace-path {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 200px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;

        .path-home-icon {
            font-size: 18px;
            line-height: 1;
            color: #475569;
            flex: 0 0 auto;
        }

        .path-breadcrumb {
            font-size: 14.5px;
            font-weight: 600;
            line-height: 22px;
            white-space: nowrap;
        }
    }

    .workspace-sort-controls {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 0 0 auto;

        .workspace-sort-select {
            width: 130px;
        }
    }
}

.workspace-selected-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 12px;
    margin-top: 12px;
    padding: 10px 13px;
    background-color: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 10px;

    .selected-file-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 180px;
    }

    .selected-badge {
        flex: 0 0 auto;
        width: 20px;
        height: 20px;
        border-radius: 999px;
        background: #059669;
        color: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
    }

    .selected-file-label {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;

        i {
            color: #64748b;
            margin-right: 2px;
        }
    }

    .selected-file-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .selected-launch-buttons,
    .selected-file-buttons {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;

        .el-button {
            margin-left: 0 !important;
        }
    }

    .selected-actions-divider {
        width: 1px;
        height: 20px;
        background: #cbd5e1;
        flex: 0 0 auto;
    }

    .btn-launch-discovery {
        background-color: #eef2ff;
        border-color: #c7d2fe;
        color: #1d4ed8;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #e0e7ff;
            border-color: #93c5fd;
            color: #1e40af;
        }
    }

    .btn-launch-ml {
        background-color: #0f172a;
        border-color: #0f172a;
        color: #ffffff;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #1e293b;
            border-color: #1e293b;
        }
    }
}

.dropzone-container {
    margin-top: 12px;

    #workspaceDropzone {
        border: 2px dashed #cbd5e1;
        border-radius: 10px;
        background-color: #f8fafc;
        min-height: 82px;
        transition: border-color 0.2s ease, background-color 0.2s ease;

        &:hover {
            border-color: #2563eb;
            background-color: #eff6ff;
        }

        > .dz-default {
            padding: 16px 12px;
            color: #475569;

            span i {
                font-size: 20px !important;
            }
        }
    }
}

.dropzone-context-menu {
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.14);
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    position: fixed;
    display: none;
    z-index: 1001;
    background-color: #ffffff;
    overflow: hidden;

    .menu-options {
        list-style: none;
        padding: 4px 0;
        margin: 0;

        .menu-option {
            font-size: 13.5px;
            color: #0f172a;
            padding: 9px 28px 9px 16px;
            cursor: pointer;

            &:hover {
                background: #f1f5f9;
            }
        }
    }
}

.files-container {
    margin-top: 12px;

    .dropzone-previews {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: flex-start;
        border: 0 !important;
        padding: 4px 0 0 !important;
        min-height: 48px;
        background: transparent !important;
    }
}

.workspace-preview-dialog {
    border-radius: 14px;
    overflow: hidden;
    max-width: 1320px;

    .el-dialog__header {
        padding: 14px 44px 12px 18px;
        border-bottom: 1px solid #e2e8f0;
        background: #f8fafc;
    }

    .el-dialog__body {
        padding: 12px 18px 18px;
        max-height: 76vh;
        overflow-y: auto;
    }

    .el-dialog__footer {
        padding: 10px 18px 14px;
        border-top: 1px solid #e2e8f0;
        background: #f8fafc;
    }

    .preview-dialog-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 14px;
        min-width: 0;
    }

    .preview-dialog-title-wrap {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1 1 200px;
    }

    .preview-dialog-title {
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;

        i {
            color: #4f46e5;
            margin-right: 5px;
        }
    }

    .preview-dialog-subtitle {
        font-size: 12px;
        color: #64748b;
    }

    .preview-dialog-head-actions {
        flex: 0 0 auto;
    }

    .workspace-preview-tabs {
        .el-tabs__header {
            margin-bottom: 14px;
        }
        .el-tabs__item {
            font-weight: 600;
            color: #475569;
            &.is-active {
                color: #4f46e5;
            }
        }
        .el-tabs__active-bar {
            background-color: #4f46e5;
        }
    }

    .preview-dialog-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .preview-raw-empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 36px 16px;
        color: #64748b;
        background: #f8fafc;
        border: 1px dashed #cbd5e1;
        border-radius: 10px;
        font-size: 13px;
    }
}

.dataset_preview_container {
    min-height: 160px;
    max-height: 60vh;
    overflow: auto;
    .custom-column .cell {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

@media (max-width: 767px) {
    .workspace-preview-dialog {
        .el-dialog__header {
            padding: 12px 38px 10px 12px;
        }
        .el-dialog__body {
            padding: 10px 12px 14px;
        }
        .el-dialog__footer {
            padding: 10px 12px;
        }
    }
}

@media (max-width: 767px) {
    .workspace-page-header {
        margin-bottom: 10px;

        .workspace-page-title {
            font-size: 17px;
        }

        .workspace-page-subtitle {
            font-size: 12px;
        }
    }

    .workspace-card {
        padding: 11px 12px;
        border-radius: 10px;
    }

    .workspace-toolbar {
        .workspace-toolbar-left,
        .workspace-toolbar-right {
            width: 100%;

            .workspace-public-import {
                width: 100%;
                .el-button {
                    width: 100%;
                }
            }

            > .el-button {
                flex: 1 1 calc(50% - 4px);
            }
        }
    }

    .workspace-path-sort-bar {
        .workspace-path .path-breadcrumb {
            font-size: 13.5px;
        }

        .workspace-sort-controls {
            width: 100%;
            justify-content: space-between;
        }
    }

    .workspace-selected-actions {
        padding: 10px;
        gap: 8px;

        .selected-file-meta {
            width: 100%;
            flex: 1 1 100%;
        }

        .selected-file-controls {
            width: 100%;
            flex-direction: column;
            align-items: stretch;
            gap: 6px;
        }

        .selected-actions-divider {
            display: none;
        }

        .selected-launch-buttons,
        .selected-file-buttons {
            width: 100%;

            .el-button {
                flex: 1 1 auto;
                min-height: 30px;
            }
        }
    }
}
</style>
