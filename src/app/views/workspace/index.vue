<template>
    <div class="app-container workspace-container" v-loading="loading" :element-loading-text="$t('globals.page_loading')" @click="closeContextMenus">
        <!-- Compact page header -->
        <header class="workspace-page-header">
            <div class="workspace-header-text">
                <h2 class="workspace-page-title">{{ $t("views.workspace.index.header.title") }}</h2>
                <p class="workspace-page-subtitle">
                    {{ $t("views.workspace.index.header.subtitle") }}
                </p>
            </div>
            <span v-if="totalFiles > 0" class="workspace-count-pill">
                <i class="el-icon-document" aria-hidden="true"></i>
                <span>{{ $tc("views.workspace.index.header.item_count", totalFiles, { count: totalFiles }) }}</span>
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
            <div v-if="!$config.isDemoServer" class="workspace-intake-bar">
                <div class="intake-toggle-wrap">
                    <el-switch
                        v-model="inspectUploadsEnabled"
                        :width="34"
                        active-color="#2563eb"
                        inactive-color="#94a3b8"
                        :aria-label="$t('views.workspace.index.intake.toggle_aria')"
                        @change="persistInspectUploads"
                    ></el-switch>
                    <span class="intake-toggle-label">{{ $t("views.workspace.index.intake.toggle_label") }}</span>
                    <help-tooltip
                        :content="$t('views.workspace.index.intake.toggle_tooltip')"
                        placement="top"
                        :max-width="310"
                    ></help-tooltip>
                    <span class="intake-toggle-hint">{{ $t("views.workspace.index.intake.toggle_hint") }}</span>
                </div>
                <el-popover
                    placement="bottom-end"
                    width="320"
                    trigger="click"
                    popper-class="workspace-format-guide-popover"
                >
                    <div class="format-guide-content">
                        <div class="format-guide-title">{{ $t("views.workspace.index.intake.format_guide.title") }}</div>
                        <ul class="format-guide-list">
                            <li>{{ $t("views.workspace.index.intake.format_guide.layout_rule", { samples: $t("views.workspace.index.intake.format_guide.layout_samples"), features: $t("views.workspace.index.intake.format_guide.layout_features") }) }}</li>
                            <li>{{ $t("views.workspace.index.intake.format_guide.size_rule", { minCols: $t("views.workspace.index.intake.format_guide.min_cols"), minRows: $t("views.workspace.index.intake.format_guide.min_rows") }) }}</li>
                            <li>{{ $t("views.workspace.index.intake.format_guide.convert_rule") }}</li>
                            <li>{{ $t("views.workspace.index.intake.format_guide.missing_rule") }}</li>
                        </ul>
                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            round
                            icon="el-icon-download"
                            @click="downloadSampleTemplate"
                        >
                            {{ $t("views.workspace.index.intake.format_guide.download_sample") }}
                        </el-button>
                    </div>
                    <el-button
                        slot="reference"
                        size="mini"
                        type="text"
                        icon="el-icon-info"
                        class="intake-guide-btn"
                    >
                        {{ $t("views.workspace.index.intake.format_guide.button") }}
                    </el-button>
                </el-popover>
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
                        :beforeAccept="handleBeforeDropzoneAccept"
                        :showRemoveLink="!$config.isDemoServer"
                        :thumbnailHeight="100"
                        :thumbnailWidth="100"
                        :maxFiles="1000"
                        :maxFilesize="1000000"
                        :authToken="auth_token"
                        acceptedFiles=".csv,.tsv,.txt,.xlsx,.xls,.gz,.fcs"
                        :url="user_settings_server_address_backend + '/backend/system/filesystem/upload'"
                    ></dropzone>
                </el-col>
            </el-row>
            <pandora-recovery-card
                v-if="lastUploadRecoveryError"
                :error="lastUploadRecoveryError"
                :context="lastUploadRecoveryContext"
                :compact="true"
                :dismissible="true"
                class="workspace-upload-recovery"
                @dismiss="clearUploadRecoveryError"
                @action="handleUploadRecoveryAction"
            />
            <div v-if="lastRejectedUpload" class="workspace-rejected-banner" role="alert">
                <i class="el-icon-warning rejected-icon" aria-hidden="true"></i>
                <div class="rejected-body">
                    <div class="rejected-title">{{ $t("views.workspace.index.rejected.title", { fileName: lastRejectedUpload.fileName }) }}</div>
                    <div class="rejected-summary">{{ lastRejectedUpload.summaryText }}</div>
                </div>
                <div class="rejected-actions">
                    <el-button
                        v-if="lastRejectedUpload.rawFile && !$config.isDemoServer"
                        size="mini"
                        type="danger"
                        plain
                        round
                        icon="el-icon-magic-stick"
                        @click="reopenRejectedInDoctor"
                    >
                        {{ $t("views.workspace.index.rejected.inspect_button") }}
                    </el-button>
                    <el-tooltip
                        :content="$t('views.workspace.index.rejected.dismiss_aria')"
                        placement="top"
                        :open-delay="120"
                    >
                        <button
                            type="button"
                            class="rejected-dismiss-btn"
                            :aria-label="$t('views.workspace.index.rejected.dismiss_aria')"
                            @click="lastRejectedUpload = null"
                        >
                            <i class="el-icon-close"></i>
                        </button>
                    </el-tooltip>
                </div>
            </div>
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
                        <el-option v-for="item in sortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
                    </el-select>
                    <el-tooltip
                        :content="$t('views.workspace.index.sort.direction_tooltip')"
                        placement="top"
                        :open-delay="150"
                    >
                        <el-switch
                            v-model="fetchSettings.args.sort"
                            @change="refreshFilesInDirectory"
                            active-color="#059669"
                            inactive-color="#64748b"
                            :active-text="$t('views.workspace.index.sort.asc')"
                            :inactive-text="$t('views.workspace.index.sort.desc')"
                        ></el-switch>
                    </el-tooltip>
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
                        <el-tooltip
                            :content="$t('views.workspace.index.buttons.data_discovery_tooltip')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button
                                size="mini"
                                round
                                class="btn-launch-discovery"
                                icon="el-icon-data-line"
                                @click.prevent.stop="navigateToModule('/apps/unsupervised-learning/start-exploration')"
                            >{{ $t("views.workspace.index.buttons.data_discovery") }}</el-button>
                        </el-tooltip>
                        <el-tooltip
                            :content="$t('views.workspace.index.buttons.train_ml_tooltip')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button
                                size="mini"
                                type="primary"
                                round
                                class="btn-launch-ml"
                                icon="el-icon-cpu"
                                @click.prevent.stop="navigateToModule('/apps/supervised-learning/start-analysis')"
                            >{{ $t("views.workspace.index.buttons.train_ml") }}</el-button>
                        </el-tooltip>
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
                        <el-tooltip
                            v-if="isSelectedFileTabular && !$config.isDemoServer"
                            :content="$t('views.workspace.index.buttons.clean_fix_tooltip')"
                            placement="top"
                            :open-delay="150"
                        >
                            <el-button
                                size="mini"
                                round
                                class="btn-clean-file"
                                icon="el-icon-magic-stick"
                                data-testid="workspace-clean-file-btn"
                                @click.prevent.stop="runSelectedFileAction('clean')"
                            >{{ $t("views.workspace.index.buttons.clean_fix") }}</el-button>
                        </el-tooltip>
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
                <li class="menu-option" v-if="isContextFileTabular(contextmenu.selectedFile) && !$config.isDemoServer" @click="contextAction('clean')">{{ $t("views.workspace.index.context_menu.clean_fix") }}</li>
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
                        {{ previewFileName || $t("views.workspace.index.preview.default_title") }}
                    </span>
                    <span class="preview-dialog-subtitle">
                        {{ previewActiveTab === "profile" ? $t("views.workspace.index.preview.subtitle_profile") : $t("views.workspace.index.preview.subtitle_raw", { rows: currentPreviewRows, cols: 50 }) }}
                    </span>
                </div>
                <div class="preview-dialog-head-actions">
                    <el-tooltip
                        :content="$t('views.workspace.index.buttons.refresh_profile_tooltip')"
                        placement="bottom"
                        :open-delay="150"
                    >
                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="previewProfileLoading"
                            class="btn-preview-refresh"
                            @click="refreshPreviewProfile"
                        >
                            {{ $t("views.workspace.index.buttons.profile_preview") }}
                        </el-button>
                    </el-tooltip>
                </div>
            </div>

            <el-tabs v-model="previewActiveTab" class="workspace-preview-tabs">
                <el-tab-pane name="profile" :label="$t('views.workspace.index.preview.tab_profile')">
                    <dataset-profiler
                        :columns="previewProfileColumns"
                        :summary="previewProfileSummary"
                        :file-name="previewFileName"
                        :loading="previewProfileLoading"
                        :error-message="previewProfileError"
                        :show-workspace-actions="true"
                        :show-clean-action="!$config.isDemoServer"
                        @open-doctor="openDoctorForPreviewFile"
                        @open-discovery="openPreviewFileInDiscovery"
                        @open-analysis="openPreviewFileInAnalysis"
                    ></dataset-profiler>
                </el-tab-pane>

                <el-tab-pane name="raw" :label="$t('views.workspace.index.preview.tab_raw', { rows: currentPreviewRows, cols: 50 })">
                    <div class="dataset_preview_container" v-loading="previewRawLoading" :element-loading-text="$t('views.workspace.index.preview.loading_raw')">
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
                            <span>{{ previewRawError || $t("views.workspace.index.preview.no_rows") }}</span>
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
                        {{ previewActiveTab === "profile" ? $t("views.workspace.index.buttons.view_raw_sample") : $t("views.workspace.index.buttons.profile_preview") }}
                    </el-button>
                </div>
                <div class="preview-footer-right">
                    <el-button size="small" round @click="previewFileDataDialog = false">{{ $t("globals.buttons.close") }}</el-button>
                </div>
            </div>
        </el-dialog>

        <data-intake-doctor-dialog
            :visible.sync="doctorDialogVisible"
            :mode="doctorMode"
            :initial-result="doctorInitialResult"
            :workspace-file="doctorWorkspaceFile"
            :queue-index="doctorQueueIndex"
            :queue-total="doctorQueueTotal"
            :saving="doctorSaving"
            :external-error="doctorExternalError"
            @apply-upload="handleDoctorApplyUpload"
            @apply-upload-server="handleDoctorApplyUploadServer"
            @upload-original="handleDoctorUploadOriginal"
            @apply-clean-existing="handleDoctorApplyCleanExisting"
            @cancel="handleDoctorCancel"
        ></data-intake-doctor-dialog>
    </div>
</template>
<script>
import axios from "axios";
import { Dropzone, publicImport } from "./components";
import DatasetProfiler from "@/components/DatasetProfiler";
import { mapGetters } from "vuex";

import {
    readFilesInUserDirectory as ApiReadFilesInUserDirectory,
    deleteFile as ApiDeleteFile,
    createDirectory as ApiCreateDirectory,
    filePreview as ApiFilePreview,
    genarateFileDownloadLink as ApiGenarateFileDownloadLink,
    cleanWorkspaceFile as ApiCleanWorkspaceFile,
} from "@/api/backend";
import {
    isTabularCandidate,
    inspectLocalFile,
    buildSampleTemplateCsv,
    triggerTextDownload,
    formatDelimiterLabel,
} from "@/utils/datasetDoctor";
import { getOverViewAavailableColumns } from "@/api/plots";
import { withPlotCache } from "@/utils/plotCache";
import { md5String } from "@/utils";
import { downloadItemsTemplate } from "@/utils/templates.js";
import responsiveMixin from "@/utils/responsiveMixin";
import { readSessionState, writeSessionState, replaceRouteQuery, sanitizeWorkspaceDir } from "@/utils/viewState";
import { extractStructuredError } from "@/utils/errorRecovery";

const DELETE_BATCH_SIZE = 50;
const ALLOWED_SORT_BY = ["display_filename", "created", "size", "item_type"];
const WS_SESSION_SCOPE = "ws";
const WS_QUERY_DEFAULTS = { dir: "uploads", sortBy: "created", order: "asc" };
const INSPECT_UPLOADS_STORAGE_KEY = "pandora:ws:inspectUploads";
const DOCTOR_RECS_SESSION_KEY = "pandora:fileDoctorRecs";

function readInspectUploadsPreference() {
    try {
        return window.localStorage.getItem(INSPECT_UPLOADS_STORAGE_KEY) !== "false";
    } catch (e) {
        return true;
    }
}

function saveDoctorRecommendations(fileId, diagnosis) {
    if (!fileId || !diagnosis || !diagnosis.mlRecommendations || !Array.isArray(diagnosis.mlRecommendations.methods)) {
        return;
    }
    var methods = diagnosis.mlRecommendations.methods;
    if (methods.length === 0) {
        return;
    }
    try {
        var raw = window.sessionStorage.getItem(DOCTOR_RECS_SESSION_KEY);
        var map = raw ? JSON.parse(raw) : {};
        if (!map || typeof map !== "object" || Array.isArray(map)) {
            map = {};
        }
        map[String(fileId)] = {
            methods: methods.slice(),
            ts: Date.now(),
        };
        window.sessionStorage.setItem(DOCTOR_RECS_SESSION_KEY, JSON.stringify(map));
    } catch (e) {
        // Ignore sessionStorage quota or privacy errors
    }
}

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
        "data-intake-doctor-dialog": function () {
            return import(/* webpackChunkName: "data-intake-doctor" */ "@/components/DataIntakeDoctorDialog");
        },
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

            inspectUploadsEnabled: readInspectUploadsPreference(),
            doctorDialogVisible: false,
            doctorMode: "upload",
            doctorInitialResult: null,
            doctorWorkspaceFile: null,
            doctorQueueIndex: 0,
            doctorQueueTotal: 0,
            doctorSaving: false,
            doctorExternalError: "",
            lastRejectedUpload: null,
            lastUploadRecoveryError: null,
            lastUploadRecoveryContext: null,

            fetchSettings: {
                args: {
                    sort_by: "created",
                    sort: true,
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
        this._doctorQueue = [];
        this._doctorActiveItem = null;
        this._doctorClosingHandled = false;
        this._pendingDoctorRecsByName = {};
        this._pendingServerCleanByName = {};
        this.hydrateWorkspaceState();
    },
    mounted() {
        this.contextmenu.element = document.querySelector(".dropzone-context-menu");
        this.syncWorkspaceState();
        this.fetchReadFilesInDirectory();
    },
    beforeDestroy() {
        this.cancelPreviewRequests();
        this._doctorQueue = [];
        this._doctorActiveItem = null;
        this._pendingDoctorRecsByName = {};
        this._pendingServerCleanByName = {};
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
        isSelectedFileTabular() {
            if (!Array.isArray(this.selectedFiles) || this.selectedFiles.length === 0) {
                return false;
            }
            return this.isContextFileTabular(this.selectedFiles[0]);
        },
        sortOptions() {
            return [
                { label: this.$t("views.workspace.index.sort.name"), key: "display_filename" },
                { label: this.$t("views.workspace.index.sort.date"), key: "created" },
                { label: this.$t("views.workspace.index.sort.size"), key: "size" },
                { label: this.$t("views.workspace.index.sort.type"), key: "item_type" },
            ];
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
                    message: this.$t("views.workspace.index.operations.delete_all.empty"),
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
                                message: this.$tc(
                                    "views.workspace.index.operations.delete_all.success",
                                    compactFiles.length,
                                    { count: compactFiles.length }
                                ),
                            });
                        } else if (anySucceeded) {
                            this.$message({
                                type: "warning",
                                message: this.$t("views.workspace.index.operations.delete_all.partial"),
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
                    sums[index] = this.$t("views.workspace.index.preview.summary_na");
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
                        self.previewProfileError = self.$t("views.workspace.index.preview.profile_incomplete");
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
                    self.previewProfileError = self.$t("views.workspace.index.preview.profile_error");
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
                    this.previewRawError = this.$t("views.workspace.index.preview.raw_error");
                    this.previewRawLoading = false;
                });
        },
        contextAction(action) {
            console.log(action);
            if (action === "select") {
                this.dropzoneFileClick({ file: this.contextmenu.selectedFile });
            } else if (action === "preview") {
                this.loadPreview(1);
            } else if (action === "clean") {
                this.openDoctorForWorkspaceFile(this.contextmenu.selectedFile);
            } else if (action === "download") {

                    ApiGenarateFileDownloadLink({ downloadType: "userFile", recordID: this.contextmenu.selectedFile.fileId })
                        .then((response) => {
                            if (response.data.success === true && response.data.message.length > 0) {
                                this.$alert(downloadItemsTemplate(response.data.message), this.$t("views.workspace.index.operations.download.dialog_title"), {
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
        isContextFileTabular(file) {
            if (!file || Number(file.item_type) === 3) {
                return false;
            }
            var ext = String(file.extension || "").replace(/^\./, "").toLowerCase();
            if (ext === "csv" || ext === "tsv" || ext === "txt") {
                return true;
            }
            var base = String(file.basename || file.name || "").toLowerCase();
            return base.slice(-4) === ".csv" || base.slice(-4) === ".tsv" || base.slice(-4) === ".txt";
        },
        persistInspectUploads(enabled) {
            try {
                window.localStorage.setItem(INSPECT_UPLOADS_STORAGE_KEY, enabled ? "true" : "false");
            } catch (e) {
                // Ignore localStorage quota or privacy errors
            }
        },
        downloadSampleTemplate() {
            var csv = buildSampleTemplateCsv();
            triggerTextDownload("pandora_sample_dataset.csv", csv, "text/csv;charset=utf-8");
        },
        restoreDropzonePreviewEl(file) {
            if (file && file.previewElement && file.previewElement.style) {
                file.previewElement.style.display = "";
            }
        },
        handleBeforeDropzoneAccept(file, done, dzComponent) {
            this.lastRejectedUpload = null;
            this.lastUploadRecoveryError = null;
            this.lastUploadRecoveryContext = null;
            if (
                !this.inspectUploadsEnabled ||
                (this.$config && this.$config.isDemoServer) ||
                !file ||
                !isTabularCandidate(file.name)
            ) {
                done();
                return;
            }

            if (file.previewElement && file.previewElement.style) {
                file.previewElement.style.display = "none";
            }

            var self = this;
            Promise.resolve(inspectLocalFile(file))
                .then(function (res) {
                    if (self._isDestroyed) {
                        return;
                    }
                    var nameLower = String(file.name || "").toLowerCase();
                    var isCsvExt = nameLower.slice(-4) === ".csv";
                    if (
                        res &&
                        res.rawState &&
                        !res.rawState.isSampled &&
                        res.diagnosis &&
                        !res.diagnosis.hasAutoOpenIssues &&
                        isCsvExt
                    ) {
                        file._cleanScore = typeof res.diagnosis.scoreAfter === "number"
                            ? Math.round(res.diagnosis.scoreAfter)
                            : 100;
                        self.restoreDropzonePreviewEl(file);
                        done();
                        return;
                    }
                    var payload = res && typeof res === "object" ? Object.assign({}, res, { file: res.file || file }) : { file: file };
                    self.enqueueDoctorItem({
                        file: file,
                        done: done,
                        dzComponent: dzComponent || self.$refs.workspaceDropzone,
                        isReopen: false,
                        result: payload,
                    });
                })
                .catch(function (err) {
                    if (self._isDestroyed) {
                        return;
                    }
                    var msg = err && err.message ? err.message : self.$t("views.workspace.index.doctor.inspect_browser_error");
                    self.enqueueDoctorItem({
                        file: file,
                        done: done,
                        dzComponent: dzComponent || self.$refs.workspaceDropzone,
                        isReopen: false,
                        result: { file: file, error: msg },
                    });
                });
        },
        enqueueDoctorItem(entry) {
            this._doctorQueue.push(entry);
            this.doctorQueueTotal = this.doctorQueueTotal + 1;
            if (!this.doctorDialogVisible && !this._doctorActiveItem) {
                this.openNextDoctorQueueItem();
            }
        },
        openNextDoctorQueueItem() {
            if (!this._doctorQueue || this._doctorQueue.length === 0) {
                this._doctorActiveItem = null;
                this.doctorInitialResult = null;
                this.doctorQueueIndex = 0;
                this.doctorQueueTotal = 0;
                this.doctorExternalError = "";
                this.doctorSaving = false;
                this.doctorDialogVisible = false;
                return;
            }
            var next = this._doctorQueue.shift();
            this._doctorActiveItem = next;
            this._doctorClosingHandled = false;
            this.doctorMode = "upload";
            this.doctorWorkspaceFile = null;
            this.doctorInitialResult = next.result;
            this.doctorQueueIndex = this.doctorQueueIndex + 1;
            this.doctorExternalError = "";
            this.doctorSaving = false;
            this.doctorDialogVisible = true;
        },
        openDoctorForWorkspaceFile(rawFile) {
            if (this.$config && this.$config.isDemoServer) {
                return;
            }
            var record = this.buildPreviewSelectedFile(rawFile);
            if (!record || !record.id) {
                return;
            }
            this._doctorActiveItem = null;
            this._doctorClosingHandled = false;
            this.doctorMode = "existing";
            this.doctorInitialResult = null;
            this.doctorWorkspaceFile = record;
            this.doctorQueueIndex = 1;
            this.doctorQueueTotal = 1;
            this.doctorExternalError = "";
            this.doctorSaving = false;
            this.doctorDialogVisible = true;
        },
        openDoctorForPreviewFile() {
            if (!this.previewFileRecord || !this.previewFileRecord.id) {
                return;
            }
            var record = Object.assign({}, this.previewFileRecord);
            this.previewFileDataDialog = false;
            this.openDoctorForWorkspaceFile(record);
        },
        reopenRejectedInDoctor() {
            var rejected = this.lastRejectedUpload;
            if (!rejected || !rejected.rawFile) {
                return;
            }
            var rawFile = rejected.rawFile;
            var dz = this.$refs.workspaceDropzone;
            this.lastRejectedUpload = null;
            var self = this;
            Promise.resolve(inspectLocalFile(rawFile))
                .then(function (res) {
                    if (self._isDestroyed) {
                        return;
                    }
                    var payload = res && typeof res === "object" ? Object.assign({}, res, { file: res.file || rawFile }) : { file: rawFile };
                    self.enqueueDoctorItem({
                        file: rawFile,
                        done: null,
                        dzComponent: dz,
                        isReopen: true,
                        result: payload,
                    });
                })
                .catch(function (err) {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.enqueueDoctorItem({
                        file: rawFile,
                        done: null,
                        dzComponent: dz,
                        isReopen: true,
                        result: {
                            file: rawFile,
                            error: err && err.message ? err.message : self.$t("views.workspace.index.doctor.inspect_browser_error"),
                        },
                    });
                });
        },
        handleDoctorApplyUpload(payload) {
            var current = this._doctorActiveItem;
            this._doctorClosingHandled = true;
            this._doctorActiveItem = null;
            this.doctorDialogVisible = false;

            if (payload && payload.outputName && payload.diagnosis) {
                this._pendingDoctorRecsByName[payload.outputName] = {
                    diagnosis: payload.diagnosis,
                    summary: payload.summary || null,
                };
            }
            if (current && current.dzComponent) {
                if (!current.isReopen && current.file) {
                    current.dzComponent.removeSinglePreviewSilently(current.file);
                }
                if (payload && payload.file) {
                    payload.file._doctorDiagnosis = payload.diagnosis || null;
                    payload.file._doctorSummary = payload.summary || null;
                    current.dzComponent.addRawFile(payload.file);
                }
            }
            this.$nextTick(function () {
                this.openNextDoctorQueueItem();
            });
        },
        handleDoctorApplyUploadServer(payload) {
            var current = this._doctorActiveItem;
            this._doctorClosingHandled = true;
            this._doctorActiveItem = null;
            this.doctorDialogVisible = false;

            if (current && current.file && payload) {
                this._pendingServerCleanByName[current.file.name] = {
                    outputName: payload.outputName,
                    options: payload.options,
                    diagnosis: payload.diagnosis || null,
                };
                if (current.isReopen && current.dzComponent) {
                    current.dzComponent.addRawFile(current.file);
                } else {
                    this.restoreDropzonePreviewEl(current.file);
                    if (typeof current.done === "function") {
                        current.done();
                    }
                }
            }
            this.$nextTick(function () {
                this.openNextDoctorQueueItem();
            });
        },
        handleDoctorUploadOriginal() {
            var current = this._doctorActiveItem;
            this._doctorClosingHandled = true;
            this._doctorActiveItem = null;
            this.doctorDialogVisible = false;

            if (current) {
                if (current.isReopen && current.dzComponent && current.file) {
                    current.dzComponent.addRawFile(current.file);
                } else {
                    this.restoreDropzonePreviewEl(current.file);
                    if (typeof current.done === "function") {
                        current.done();
                    }
                }
            }
            this.$nextTick(function () {
                this.openNextDoctorQueueItem();
            });
        },
        handleDoctorCancel() {
            if (this._doctorClosingHandled) {
                this._doctorClosingHandled = false;
                return;
            }
            if (this.doctorMode === "existing") {
                this.doctorDialogVisible = false;
                this.doctorWorkspaceFile = null;
                this.doctorExternalError = "";
                return;
            }
            var current = this._doctorActiveItem;
            this._doctorActiveItem = null;
            this.doctorDialogVisible = false;
            if (current && !current.isReopen && current.dzComponent && current.file) {
                current.dzComponent.removeSinglePreviewSilently(current.file);
            }
            this.$nextTick(function () {
                this.openNextDoctorQueueItem();
            });
        },
        handleDoctorApplyCleanExisting(payload) {
            if (!payload || !payload.fileId) {
                return;
            }
            this.doctorSaving = true;
            this.doctorExternalError = "";
            var self = this;
            ApiCleanWorkspaceFile(payload.fileId, payload.options, payload.outputName, { silentError: true })
                .then(function (response) {
                    var data = response && response.data ? response.data : null;
                    if (!data || data.success !== true) {
                        var errMsg = data && data.message
                            ? (Array.isArray(data.message) ? data.message.join("; ") : String(data.message))
                            : self.$t("views.workspace.index.doctor.save_copy_error");
                        self.doctorExternalError = errMsg;
                        self.doctorSaving = false;
                        self.$message({ type: "error", showClose: true, message: errMsg });
                        return;
                    }
                    self.doctorSaving = false;
                    self._doctorClosingHandled = true;
                    self.doctorDialogVisible = false;
                    self.finalizeServerCleanedFile(data.file, payload.outputName, data.summary, payload.diagnosis);
                })
                .catch(function (error) {
                    var msg = self.$t("views.workspace.index.doctor.save_copy_server_error");
                    if (error && error.response && error.response.data && error.response.data.message) {
                        var rm = error.response.data.message;
                        msg = Array.isArray(rm) ? rm.join("; ") : String(rm);
                    }
                    self.doctorExternalError = msg;
                    self.doctorSaving = false;
                    self.$message({ type: "error", showClose: true, message: msg });
                });
        },
        runServerCleanAfterUpload(fileId, uploadedName, pending) {
            var self = this;
            this.$message({
                type: "info",
                duration: 5000,
                message: this.$t("views.workspace.index.doctor.streaming_clean_started", { fileName: uploadedName }),
            });
            this.loading = true;
            ApiCleanWorkspaceFile(fileId, pending.options, pending.outputName, { silentError: true })
                .then(function (response) {
                    self.loading = false;
                    var data = response && response.data ? response.data : null;
                    if (data && data.success === true) {
                        self.finalizeServerCleanedFile(data.file, pending.outputName, data.summary, pending.diagnosis);
                    } else {
                        var errMsg = data && data.message
                            ? (Array.isArray(data.message) ? data.message.join("; ") : String(data.message))
                            : self.$t("views.workspace.index.doctor.server_clean_failed");
                        self.$message({ type: "error", showClose: true, duration: 8000, message: errMsg });
                    }
                })
                .catch(function (error) {
                    self.loading = false;
                    var msg = self.$t("views.workspace.index.doctor.server_clean_failed");
                    if (error && error.response && error.response.data && error.response.data.message) {
                        var rm = error.response.data.message;
                        msg = Array.isArray(rm) ? rm.join("; ") : String(rm);
                    }
                    self.$message({ type: "error", showClose: true, duration: 8000, message: msg });
                });
        },
        finalizeServerCleanedFile(createdFile, fallbackName, summary, diagnosis) {
            var createdName = fallbackName || "cleaned.csv";
            if (createdFile && createdFile.id) {
                var extWithDot = createdFile.extension ? String(createdFile.extension) : ".csv";
                if (extWithDot.charAt(0) !== ".") {
                    extWithDot = "." + extWithDot;
                }
                createdName = (createdFile.display_filename || fallbackName || ("file_" + createdFile.id));
                if (createdName.toLowerCase().slice(-extWithDot.length) !== extWithDot.toLowerCase()) {
                    createdName = createdName + extWithDot;
                }
                saveDoctorRecommendations(createdFile.id, diagnosis);
                this.selectedFiles = [
                    {
                        id: parseInt(createdFile.id, 10),
                        basename: createdName,
                        extension: extWithDot.replace(/^\./, ""),
                        item_type: parseInt(createdFile.item_type, 10) || 1,
                    },
                ];
            }
            this.refreshFilesInDirectory();
            this.$message({
                type: "success",
                showClose: true,
                duration: 6500,
                message: this.formatCleanSuccessMessage(createdName, summary, true),
            });
        },
        formatCleanSuccessMessage(fileName, summary, isSavedCopy) {
            var prefix = isSavedCopy
                ? this.$t("views.workspace.index.doctor.saved_prefix", { fileName: fileName })
                : this.$t("views.workspace.index.doctor.uploaded_prefix", { fileName: fileName });
            if (!summary || typeof summary !== "object") {
                return prefix;
            }
            var parts = [];
            var naCount = Number(summary.na_tokens_replaced || summary.naTokensReplaced || 0) +
                Number(summary.inf_replaced || summary.infReplaced || 0);
            if (naCount > 0) {
                parts.push(this.$t("views.workspace.index.doctor.summary_missing_standardized", { count: naCount }));
            }
            var numFix = Number(summary.decimal_commas_fixed || summary.decimalCommasFixed || 0) +
                Number(summary.thousands_stripped || summary.thousandsStripped || 0) +
                Number(summary.units_stripped || summary.unitsStripped || 0) +
                Number(summary.censored_transformed || summary.censoredTransformed || 0) +
                Number(summary.mixed_coerced || summary.mixedCoerced || 0) +
                Number(summary.sentinels_replaced || summary.sentinelsReplaced || 0);
            if (numFix > 0) {
                parts.push(this.$t("views.workspace.index.doctor.summary_numeric_fixed", { count: numFix }));
            }
            var labelMerged = Number(summary.labels_merged || summary.labelsMerged || 0) +
                Number(summary.booleans_standardized || summary.booleansStandardized || 0);
            if (labelMerged > 0) {
                parts.push(this.$t("views.workspace.index.doctor.summary_labels_normalized", { count: labelMerged }));
            }
            var headersFixed = Number(summary.headers_renamed || summary.headersRenamed || 0);
            if (headersFixed > 0) {
                parts.push(this.$tc("views.workspace.index.doctor.summary_headers_fixed", headersFixed, { count: headersFixed }));
            }
            var rowsDropped = Number(summary.empty_rows_dropped || summary.emptyRowsDropped || 0) +
                Number(summary.duplicates_removed || summary.duplicatesRemoved || 0);
            if (rowsDropped > 0) {
                parts.push(this.$tc("views.workspace.index.doctor.summary_rows_removed", rowsDropped, { count: rowsDropped }));
            }
            var colsDropped = Number(summary.empty_cols_dropped || summary.emptyColsDropped || 0) +
                Number(summary.constant_cols_dropped || summary.constantColsDropped || 0) +
                Number(summary.high_na_cols_dropped || summary.highNaColsDropped || 0);
            if (colsDropped > 0) {
                parts.push(this.$tc("views.workspace.index.doctor.summary_cols_removed", colsDropped, { count: colsDropped }));
            }
            if (summary.transposed) {
                parts.push(this.$t("views.workspace.index.doctor.summary_transposed"));
            }
            return parts.length > 0
                ? this.$t("views.workspace.index.doctor.summary_with_details", { prefix: prefix, details: parts.join(", ") })
                : prefix;
        },
        buildRejectionSummaryText(diag, messageLines) {
            if (diag && typeof diag === "object") {
                if (typeof diag.summary_text === "string" && diag.summary_text.trim() !== "") {
                    return diag.summary_text.trim();
                }
                var bits = [];
                if (diag.detected_delimiter && diag.detected_delimiter !== ",") {
                    bits.push(this.$t("views.workspace.index.rejected.detected_delimiter", { delimiter: formatDelimiterLabel(diag.detected_delimiter) }));
                }
                if (typeof diag.cols_total === "number") {
                    bits.push(this.$tc("views.workspace.index.rejected.columns_found", diag.cols_total, { count: diag.cols_total }));
                }
                if (typeof diag.rows_total === "number") {
                    bits.push(this.$tc("views.workspace.index.rejected.data_rows", diag.rows_total, { count: diag.rows_total }));
                }
                if (diag.encoding && String(diag.encoding).toUpperCase() !== "UTF-8") {
                    bits.push(this.$t("views.workspace.index.rejected.encoding", { encoding: diag.encoding }));
                }
                if (bits.length > 0) {
                    return this.$t("views.workspace.index.rejected.open_doctor_hint", { details: bits.join(" \u00b7 ") });
                }
            }
            return Array.isArray(messageLines) && messageLines.length > 0
                ? messageLines.join(" ")
                : this.$t("views.workspace.index.rejected.default_summary");
        },
        dropzoneUploaded(uploadResponse, element) {
            // If we have file info than upload is successful
            if (typeof uploadResponse.remote_message === "undefined") {
                this.lastUploadRecoveryError = null;
                this.lastUploadRecoveryContext = null;
                var pendingServer = uploadResponse.name ? this._pendingServerCleanByName[uploadResponse.name] : null;
                if (pendingServer) {
                    delete this._pendingServerCleanByName[uploadResponse.name];
                    if (uploadResponse.fileId) {
                        this.runServerCleanAfterUpload(uploadResponse.fileId, uploadResponse.name, pendingServer);
                        return;
                    }
                }
                var pendingMeta = uploadResponse.name ? this._pendingDoctorRecsByName[uploadResponse.name] : null;
                if (pendingMeta) {
                    delete this._pendingDoctorRecsByName[uploadResponse.name];
                }
                var diag = uploadResponse._doctorDiagnosis || (pendingMeta ? pendingMeta.diagnosis : null);
                var cleanSummary = uploadResponse._doctorSummary || (pendingMeta ? pendingMeta.summary : null);
                if (uploadResponse.fileId && diag) {
                    saveDoctorRecommendations(uploadResponse.fileId, diag);
                }
                if (cleanSummary) {
                    this.$message({
                        message: this.formatCleanSuccessMessage(uploadResponse.name, cleanSummary, false),
                        type: "success",
                        duration: 5500,
                        showClose: true,
                    });
                } else if (typeof uploadResponse._cleanScore === "number") {
                    this.$message({
                        message: uploadResponse.name + " " + this.$t("views.workspace.components.dropzone.messages.upload_sucessfull") + " " + this.$t("views.workspace.index.doctor.upload_ready_suffix", { score: uploadResponse._cleanScore }),
                        type: "success",
                    });
                } else {
                    this.$message({ message: uploadResponse.name + " " + this.$t("views.workspace.components.dropzone.messages.upload_sucessfull"), type: "success" });
                }
            } else {
                if (uploadResponse.name && this._pendingServerCleanByName[uploadResponse.name]) {
                    delete this._pendingServerCleanByName[uploadResponse.name];
                }
                if (uploadResponse.name && this._pendingDoctorRecsByName[uploadResponse.name]) {
                    delete this._pendingDoctorRecsByName[uploadResponse.name];
                }
                var safeName = escapeHtmlText(uploadResponse.name);
                var failedLabel = escapeHtmlText(
                    this.$t("views.workspace.components.dropzone.messages.upload_unsucessfull")
                );
                var errorMessage = safeName + " " + failedLabel + "<br /><br />";
                var messages = Array.isArray(uploadResponse.remote_message)
                    ? uploadResponse.remote_message
                    : [uploadResponse.remote_message];
                var plainLines = [];
                var counter = 1;
                var selfMsg = this;
                messages.forEach(function (item) {
                    var key = "views.workspace.components.dropzone.messages." + item;
                    var text = selfMsg.$te && selfMsg.$te(key) ? selfMsg.$t(key) : String(item);
                    plainLines.push(text);
                    errorMessage += counter + ". " + escapeHtmlText(text) + "<br />";
                    counter++;
                });
                var remoteDiag = uploadResponse.remote_diagnostics || null;
                if (remoteDiag && typeof remoteDiag.summary_text === "string" && remoteDiag.summary_text.trim() !== "") {
                    errorMessage += "<br />" + escapeHtmlText(remoteDiag.summary_text.trim());
                }
                if (remoteDiag || (uploadResponse._originalRawFile && isTabularCandidate(uploadResponse.name))) {
                    this.lastRejectedUpload = {
                        fileName: uploadResponse.name || this.$t("views.workspace.index.rejected.fallback_filename"),
                        summaryText: this.buildRejectionSummaryText(remoteDiag, plainLines),
                        rawFile: uploadResponse._originalRawFile || null,
                    };
                }
                if (uploadResponse.errorCode || !this.lastRejectedUpload) {
                    var rejCtx = {
                        view: "workspace",
                        fileName: uploadResponse.name || "",
                        allowRetry: true,
                    };
                    var rejText =
                        remoteDiag && typeof remoteDiag.summary_text === "string" && remoteDiag.summary_text.trim() !== ""
                            ? remoteDiag.summary_text.trim()
                            : plainLines.join("; ");
                    this.lastUploadRecoveryContext = rejCtx;
                    this.lastUploadRecoveryError = extractStructuredError(
                        {
                            errorCode: uploadResponse.errorCode || "",
                            message: plainLines.join("; ") || rejText,
                            rawDetail: rejText,
                            data: uploadResponse,
                        },
                        rejCtx
                    );
                }

                this.$message({
                    showClose: true,
                    message: errorMessage,
                    dangerouslyUseHTMLString: true,
                    duration: 10000,
                    type: "error",
                });
            }
        },
        clearUploadRecoveryError() {
            this.lastUploadRecoveryError = null;
            this.lastUploadRecoveryContext = null;
        },
        handleUploadRecoveryAction(action) {
            if (!action) {
                return;
            }
            if (action.id === "retry") {
                this.clearUploadRecoveryError();
                if (this.lastRejectedUpload && this.lastRejectedUpload.rawFile && !(this.$config && this.$config.isDemoServer)) {
                    this.reopenRejectedInDoctor();
                    return;
                }
                var dzComp = this.$refs.workspaceDropzone;
                var dzEl = dzComp && dzComp.$el ? dzComp.$el : null;
                if (dzEl && typeof dzEl.click === "function") {
                    dzEl.click();
                }
            }
        },
        dropzoneError(file, errorMessage, xhr) {
            var fileName = file && file.name ? file.name : this.$t("views.workspace.index.errors.fallback_file");
            var detail = "";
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
                    detail = this.$t("views.workspace.index.errors.upload_timeout");
                } else if (xhr.status === 413) {
                    detail = this.$t("views.workspace.index.errors.file_too_large");
                } else if (xhr.status === 401) {
                    detail = this.$t("views.workspace.index.errors.session_expired");
                } else if (xhr.status >= 400) {
                    detail = this.$t("views.workspace.index.errors.http_status", { status: xhr.status });
                }
            }
            if (!detail) {
                detail = this.$t("views.workspace.components.dropzone.messages.upload_unsucessfull");
            }
            var xhrStatus = xhr && typeof xhr.status === "number" ? xhr.status : 0;
            var rawPayloadData = null;
            if (errorMessage && typeof errorMessage === "object") {
                rawPayloadData = errorMessage;
            } else if (xhr && typeof xhr.responseText === "string" && xhr.responseText.trim() !== "") {
                rawPayloadData = xhr.responseText;
            } else {
                rawPayloadData = errorMessage;
            }
            var errCtx = {
                view: "workspace",
                fileName: fileName,
                allowRetry: true,
            };
            this.lastUploadRecoveryContext = errCtx;
            this.lastUploadRecoveryError = extractStructuredError(
                {
                    response: {
                        status: xhrStatus,
                        data: rawPayloadData,
                    },
                    message: detail,
                },
                errCtx
            );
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
            var label = file.name || file.basename || ("#" + file.fileId);
            var confirmMsg = this.$t("views.workspace.index.operations.delete_single.confirm_with_name", {
                description: this.$t("views.workspace.index.operations.delete_single.dialog.description"),
                name: label,
            });
            var confirmTitle = this.$t("views.workspace.index.operations.delete_single.dialog.title");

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
                        var bodyCode = response && response.data && typeof response.data.errorCode === "string"
                            ? response.data.errorCode.trim().toUpperCase()
                            : "";
                        if (bodyCode === "FILE_IN_ACTIVE_QUEUE" || bodyCode === "RATE_LIMITED" || bodyCode === "DISK_FULL") {
                            var delBodyCtx = {
                                view: "workspace",
                                fileName: file.name || "",
                                allowRetry: false,
                            };
                            this.lastUploadRecoveryContext = delBodyCtx;
                            this.lastUploadRecoveryError = extractStructuredError({ response: response }, delBodyCtx);
                        } else if (compactItem.item_type === 3) {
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
                    var errStatus = error && error.response ? error.response.status : 0;
                    var errCode =
                        error && error.response && error.response.data && typeof error.response.data.errorCode === "string"
                            ? error.response.data.errorCode.trim().toUpperCase()
                            : "";
                    if (errStatus === 409 || errStatus === 507 || errCode === "FILE_IN_ACTIVE_QUEUE" || errCode === "DISK_FULL") {
                        var delErrCtx = {
                            view: "workspace",
                            fileName: file.name || "",
                            allowRetry: false,
                        };
                        this.lastUploadRecoveryContext = delErrCtx;
                        this.lastUploadRecoveryError = extractStructuredError(error, delErrCtx);
                    }
                    if (errStatus !== 429 && errCode !== "FILE_IN_ACTIVE_QUEUE") {
                        this.$message({ message: this.$t("globals.errors.request_general"), type: "warning" });
                    }
                    this.refreshFilesInDirectory();
                });
        },
        createDirectory() {
            this.$prompt(
                this.$t("views.workspace.index.operations.create_directory.prompt_message"),
                this.$t("views.workspace.index.operations.create_directory.prompt_title"),
                {
                    confirmButtonText: this.$t("globals.buttons.ok"),
                    cancelButtonText: this.$t("globals.buttons.cancel"),
                }
            ).then(({ value }) => {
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
                    message: this.$t("views.workspace.index.operations.create_directory.canceled")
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

    .btn-clean-file {
        background-color: #ecfdf5;
        border-color: #a7f3d0;
        color: #047857;
        font-weight: 600;

        &:hover,
        &:focus {
            background-color: #d1fae5;
            border-color: #6ee7b7;
            color: #065f46;
        }
    }
}

.workspace-intake-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
    margin-top: 10px;
    padding: 6px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;

    .intake-toggle-wrap {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        min-width: 0;
        flex: 1 1 200px;
    }

    .intake-toggle-label {
        font-size: 12.5px;
        font-weight: 600;
        color: #0f172a;
        white-space: nowrap;
    }

    .intake-toggle-hint {
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.3;
    }

    .intake-guide-btn {
        padding: 2px 4px;
        font-size: 12px;
        font-weight: 600;
        color: #2563eb;
        flex: 0 0 auto;

        &:hover {
            color: #1d4ed8;
        }
    }
}

.workspace-format-guide-popover {
    max-width: calc(100vw - 24px);
    padding: 13px 14px;
    border-radius: 10px;
    word-break: normal !important;
    overflow-wrap: break-word;
    text-align: left;

    .format-guide-title {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 7px;
    }

    .format-guide-list {
        margin: 0 0 10px;
        padding-left: 17px;
        font-size: 12px;
        line-height: 1.5;
        color: #334155;

        li + li {
            margin-top: 4px;
        }

        code {
            padding: 0 4px;
            border-radius: 4px;
            background: #f1f5f9;
            font-size: 11px;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
    }
}

.workspace-upload-recovery {
    margin-top: 10px;
}

.workspace-rejected-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 9px;
    background: #fff1f2;
    border: 1px solid #fecdd3;
    border-left: 3px solid #e11d48;
    color: #881337;

    .rejected-icon {
        font-size: 18px;
        color: #e11d48;
        flex: 0 0 auto;
    }

    .rejected-body {
        flex: 1 1 210px;
        min-width: 0;
    }

    .rejected-title {
        font-size: 12.5px;
        font-weight: 700;
        word-break: break-word;
    }

    .rejected-summary {
        margin-top: 2px;
        font-size: 12px;
        line-height: 1.4;
        color: #9f1239;
        word-break: break-word;
    }

    .rejected-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex: 0 0 auto;
        max-width: 100%;
    }

    .rejected-dismiss-btn {
        border: 0;
        background: transparent;
        color: #9f1239;
        cursor: pointer;
        padding: 4px;
        font-size: 14px;
        line-height: 1;

        &:hover {
            color: #4c0519;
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
