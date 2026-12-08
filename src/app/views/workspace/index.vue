<template>
    <div class="app-container workspace-container" v-loading="loading" :element-loading-text="$t('globals.page_loading')" @click="closeContextMenus">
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
                <dropzone ref="workspaceDropzone" id="workspaceDropzone" v-on:fileRemoved="dropzoneRemoved" v-on:fileUploaded="dropzoneUploaded" v-on:actionListener="dropzoneFileClick" :showRemoveLink="!$config.isDemoServer" :thumbnailHeight="100" :thumbnailWidth="100" :maxFiles="1000" :maxFilesize="1000000" :authToken="auth_token" acceptedFiles=".txt,.csv,.gz,.fcs" :url="user_settings_server_address_backend + '/backend/system/filesystem/upload'"></dropzone>
            </el-col>
        </el-row>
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
                <el-switch v-model="fetchSettings.args.sort" @change="refreshFilesInDirectory" active-color="#13ce66" inactive-color="#ff4949" active-text="ASC" inactive-text="DESC"></el-switch>
            </div>
        </div>
        <div v-if="selectedFiles.length > 0" class="workspace-selected-actions">
            <span class="selected-file-label">
                <i class="el-icon-document"></i>
                {{ selectedFiles[0].basename }}
            </span>
            <div class="selected-file-buttons">
                <el-button
                    v-if="selectedFiles[0].extension === 'csv'"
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
        <el-row class="files-container" type="flex" align="top">
            <el-col :span="24">
                <div class="dropzone-previews dropzone"></div>
            </el-col>
        </el-row>
        <div class="dropzone-context-menu">
            <ul class="menu-options">
                <li class="menu-option" @click="contextAction('select')">{{ $t("views.workspace.index.context_menu.select") }}</li>
                <li class="menu-option"
                    @click="contextAction('download')">{{ $t("views.workspace.index.context_menu.download") }}</li>
                <li class="menu-option" @click="contextAction('delete')">{{ $t("views.workspace.index.context_menu.delete") }}</li>
                <li class="menu-option" v-if="contextmenu.selectedFile && contextmenu.selectedFile.extension === 'csv'" @click="contextAction('preview')">{{ $t("views.workspace.index.context_menu.preview") }}</li>
            </ul>
        </div>
        <el-dialog :title="'Preview of the First ' + currentPreviewRows + ' Rows and 50 Columns'" :visible.sync="previewFileDataDialog" width="75%" append-to-body>
            <div class="dataset_preview_container">
                <el-table 
                    height="500" 
                    border 
                    :summary-method="getPreviewSummaries" 
                    show-summary 
                    :data="previewFileData" 
                    size="medium" 
                    v-if="previewFileData.length > 0"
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
            </div>
        </el-dialog>
    </div>
</template>
<script>
import { Dropzone, publicImport } from "./components";
import { mapGetters } from "vuex";

import { readFilesInUserDirectory as ApiReadFilesInUserDirectory, deleteFile as ApiDeleteFile, createDirectory as ApiCreateDirectory, filePreview as ApiFilePreview, genarateFileDownloadLink as ApiGenarateFileDownloadLink } from "@/api/backend";
import { md5String } from "@/utils";
import { downloadItemsTemplate } from "@/utils/templates.js";


export default {
    name: "workspace",

    components: {
        Dropzone,
        publicImport,
    },
    data() {
        return {
            loading: false,
            refreshLoading: false,
            totalFileSize: 0,
            totalFiles: 0,
            directoryFilesHash: "",

            previewFileData: [],
            currentPreviewPage: 1,

            currentPreviewRows: 100,
            currentPreviewColumns: 100,

            previewFileDataDialog: false,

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
    mounted() {
        this.contextmenu.element = document.querySelector(".dropzone-context-menu");
        this.fetchReadFilesInDirectory();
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
    },
    methods: {
        changeDirectory(newDirectory) {
            console.log("Current directory: " + this.workspace_current_directory);
            console.log("New directory: " + newDirectory);

            if (newDirectory !== this.workspace_current_directory) {
                this.workspace_current_directory = newDirectory;
                this.refreshFilesInDirectory();
            }
        },
        deleteFilesInDirectory() {
            this.$confirm(this.$t("views.workspace.index.operations.delete_all.dialog.description"), this.$t("views.workspace.index.operations.delete_all.dialog.title"), {
                    type: "warning",
                })
                .then((_) => {
                    if (!this.$config.isDemoServer) {
                        if (this.$refs.workspaceDropzone) {
                            this.$refs.workspaceDropzone.removeAllFiles(false);
                        }
                    } else {
                        this.$message({
                            type: "warning",
                            message: this.$t("globals.demo_server.function_disabled"),
                        });
                    }
                })
                .catch((_) => {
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

        loadPreview(page = 1) {
            this.loading = true;
            this.currentPreviewPage = page;

            ApiFilePreview({ selectedFile: this.contextmenu.selectedFile, page: this.currentPreviewPage, rows: this.currentPreviewRows })
                .then(response => {
                    if (response.data.success) {
                        if (page === 1) {
                            this.previewFileData = response.data.message;
                        } else {
                            this.previewFileData = [...this.previewFileData, ...response.data.message];
                        }
                        this.previewFileDataDialog = true;
                    } else {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.not_implemented"),
                        });
                        this.previewFileDataDialog = false;
                    }
                    this.loading = false;
                })
                .catch(error => {
                    console.error(error);
                    this.loading = false;
                    this.previewFileDataDialog = false;
                });
        },
        contextAction(action) {
            console.log(action);
            if (action === "select") {
                this.dropzoneFileClick({ file: this.contextmenu.selectedFile });
            } else if (action === "preview") {
                this.loadPreview(this.currentPreviewPage);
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
                this.dropzoneRemoved(this.contextmenu.selectedFile);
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
                let errorMessage = uploadResponse.name + " " + this.$t("globals.messages.upload_unsucessfull") + "<br /><br />";
                let counter = 1;
                uploadResponse.remote_message.forEach((item) => {
                    errorMessage += counter + ". " + this.$t("views.workspace.components.dropzone.messages." + item) + "<br />";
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
        dropzoneRemoved(file) {
            if (this.refreshLoading === true) {
                return;
            }
            this.loading = true;
            ApiDeleteFile({ selectedFiles: [file] })
                .then((response) => {
                    if (response.data.success === true) {
                        this.$message({ message: file.name + " " + this.$t("globals.messages.deleted"), type: "success" });
                        this.selectedFiles = this.selectedFiles.filter(function(item) {
                            return file.fileId !== item.id;
                        });
                    } else {
                        console.log(response);
                        if (file.item_type === 3) {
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
            this.refreshLoading = true;
            this.directoryFilesHash = "";
            if (this.$refs.workspaceDropzone) {
                this.$refs.workspaceDropzone.removeAllFiles(false);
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
    margin-top: 12px;

    .workspace-path {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 200px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;

        .path-home-icon {
            font-size: 20px;
            line-height: 1;
            flex: 0 0 auto;
        }

        .path-breadcrumb {
            font-size: 16px;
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
    gap: 8px;
    margin-top: 10px;
    padding: 8px 12px;
    background-color: #f4f5fb;
    border: 1px solid #e0e3f0;
    border-radius: 6px;

    .selected-file-label {
        font-size: 13px;
        font-weight: 600;
        color: #35224a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
    }

    .selected-file-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;

        .el-button {
            margin-left: 0 !important;
        }
    }
}

.dropzone-container {
    margin-top: 10px;

    #workspaceDropzone {
        border: 2px dashed #d2d6e6;
        border-radius: 8px;
        background-color: #fafbfe;
        min-height: 82px;
        transition: border-color 0.2s ease, background-color 0.2s ease;

        &:hover {
            border-color: #35224a;
            background-color: #f3f4fb;
        }

        > .dz-default {
            padding: 16px 12px;
            span i {
                font-size: 20px !important;
            }
        }
    }
}

.dropzone-context-menu {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    position: fixed;
    display: none;
    z-index: 1001;
    background-color: #ffffff;

    .menu-options {
        list-style: none;
        padding: 0;
        margin: 0;

        .menu-option {
            font-size: 14px;
            padding: 10px 32px 10px 18px;
            cursor: pointer;

            &:hover {
                background: rgb(239, 240, 249);
            }
        }
    }
}

.files-container {
    margin-top: 10px;

    .dropzone-previews {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: flex-start;
    }
}

.dataset_preview_container {
    max-height: 60vh;
    overflow: auto;
    .custom-column .cell {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

@media (max-width: 767px) {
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
            font-size: 14px;
        }

        .workspace-sort-controls {
            width: 100%;
            justify-content: space-between;
        }
    }
}
</style>
