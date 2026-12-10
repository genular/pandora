<template>
    <div :ref="id" :action="url" class="dropzone" :id="id">
        <input type="file" name="file" />
    </div>
</template>
<script>
import Dropzone from "dropzone";

Dropzone.autoDiscover = false;

export default {
    name: "dropzone",
    data() {
        return {
            isDestroyEvent: false,
            isSilentClear: false,
            dropzone: null,
            initOnce: true
        };
    },
    computed: {
       workingDirectory: {
            get() {
                return this.$store.getters.workspace_current_directory;
            },
            set(value) {
                this.$store.dispatch("setWorkspaceDirectory", value);
            },
        }
    },
    mounted() {
        const element = document.getElementById(this.id);
        const vm = this;

        this.dropzone = new Dropzone(element, {
            clickable: true,
            withCredentials: true,
            previewsContainer: ".dropzone-previews",
            thumbnailWidth: this.thumbnailWidth,
            thumbnailHeight: this.thumbnailHeight,
            maxFiles: this.maxFiles,
            maxFilesize: this.maxFilesize,
            dictRemoveFile: this.$t("views.workspace.components.dropzone.buttons.delete_file"),
            addRemoveLinks: this.showRemoveLink,
            acceptedFiles: this.acceptedFiles,
            ignoreHiddenFiles: true,
            autoProcessQueue: this.autoProcessQueue,
            chunking: true,
            chunkSize: 250 * 1024 * 1024,
            forceChunking: false,
            parallelChunkUploads: false,
            retryChunks: true,
            retryChunksLimit: 3,
            createImageThumbnails: false,
            timeout: (1000 * 60 * 60 * 24 * 2),
            dictDefaultMessage:
                '<span class="dz-upload-prompt">' +
                '<i class="el-icon-upload dz-upload-icon" aria-hidden="true"></i>' +
                '<span class="dz-upload-label">' +
                this.$t("views.workspace.components.dropzone.messages.upload_placeholder") +
                "</span></span>",
            headers: {
                "X-Token": this.authToken || "failed",
                "U-Path": this.workingDirectory
            },
            dictMaxFilesExceeded: this.$t("views.workspace.components.dropzone.messages.max_files_exceeded"),
            previewTemplate: `
                <div class="dz-preview dz-file-preview">
                    <div class="dz-image" style="width: ${this.thumbnailWidth}px; height: ${this.thumbnailHeight}px" >
                        <img data-dz-thumbnail style="margin: 0 auto; width: ${this.thumbnailWidth}px; height: ${this.thumbnailHeight}px" />
                    </div>
                    <div class="dz-details">
                        <div class="dz-size"><span data-dz-size></span></div>
                        <div class="dz-filename"><span data-dz-name></span></div>
                    </div> 
                    <div class="dz-progress">
                        <span class="dz-upload" data-dz-uploadprogress></span>
                    </div>
                    <div class="dz-error-message">
                        <span data-dz-errormessage></span>
                    </div>
                    <div class="dz-success-mark">
                        <i class="el-icon-success"></i> 
                    </div>
                    <div class="dz-error-mark">
                        <i class="el-icon-warning"></i>
                    </div>
                </div>
            `,

            init() {
                const val = vm.defaultImg;
                if (!val) return;
                if (Array.isArray(val)) {
                    val.map((v, i) => {
                        this.dropzone.options.addedfile.call(this.dropzone, v);
                        this.dropzone.options.thumbnail.call(this.dropzone, v, v.url);
                        v.previewElement.classList.add("dz-success");
                        v.previewElement.classList.add("dz-complete");
                        vm.initOnce = false;
                        return true;
                    });
                }
            },
            accept: (file, done) => {
                if (typeof vm.beforeAccept === "function" && file && !file._skipIntakeDoctor) {
                    vm.beforeAccept(file, done, vm);
                } else {
                    done();
                }
            },
            sending: (file, xhr, formData) => {
                vm.initOnce = false;
            }
        });

        if (this.$config.isDemoServer) {
            this.dropzone.disable();
        }

        if (this.couldPaste) {
            document.addEventListener("paste", this.pasteImg);
        }

        this.dropzone.on("success", (file, response) => {
            let addedFile = file;
            if (response.success === true) {
                const remoteFileInfo = response.message;
                addedFile.fileId = remoteFileInfo.id;
                remoteFileInfo.item_type = parseInt(remoteFileInfo.item_type) || 1;


                if(remoteFileInfo.item_type === 1){
                    addedFile.basename = remoteFileInfo.filename + remoteFileInfo.extension;
                    addedFile.extension = remoteFileInfo.extension.replace(".", "");
                }else{
                    addedFile.basename = remoteFileInfo.filename;
                    addedFile.extension = "";
                }

                addedFile.mime_type = remoteFileInfo.mime_type || "text/plain";
                addedFile.item_type = remoteFileInfo.item_type || 1;

                if(addedFile.item_type === 1){
                    addedFile.url = "/static/icons/file_type.png";    
                }else if(addedFile.item_type === 3){
                    addedFile.url = "/static/icons/directory_type.png";
                }

            } else {
                addedFile.remote_message = response.message;
                if (response && response.diagnostics) {
                    addedFile.remote_diagnostics = response.diagnostics;
                }
                addedFile._originalRawFile = file;
            }
            vm.$emit("fileUploaded", addedFile, vm.dropzone.element);
            // Remove file from dropzone if there was error in upload
            if (typeof addedFile.remote_message !== "undefined") {
                this.dropzone.files = this.dropzone.files.filter(({ upload }) => {
                    let removedCheck = true;
                    if (typeof upload != "undefined") {
                        if (upload.uuid === addedFile.upload.uuid) {
                            removedCheck = false;
                        }
                    }
                    return removedCheck;
                });
                this.dropzone.removeFile(file);
            }
        });


        this.dropzone.on("addedfile", item => {
            
            if(item.item_type === 1){
                this.dropzone.emit("thumbnail", item, "/static/icons/file_type.png");
            }else if(item.item_type === 3){
                this.dropzone.emit("thumbnail", item, "/static/icons/directory_type.png");
            } else {
                this.dropzone.emit("thumbnail", item, "/static/icons/file_type.png");
            }

            item.previewElement.addEventListener(
                "click",
                e => {
                    if (e.target && e.target.classList && e.target.classList.contains("dz-remove")) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        if (item._uploadFailed || !item.fileId) {
                            vm.removeSinglePreviewSilently(item);
                        } else {
                            vm.$emit("fileRemoveRequested", item);
                        }
                        return;
                    }
                },
                true
            );

            item.previewElement.addEventListener("click", e => {
                vm.$emit("actionListener", { action: "click", file: item, event: e });
            });
            
            item.previewElement.addEventListener("contextmenu", e => {
                vm.$emit("actionListener", { action: "contextmenu", file: item, event: e });
            });

            const sizeEl = item.previewElement.querySelector(".dz-size");
            if (sizeEl && sizeEl.textContent.trim() === "0 b") {
                sizeEl.style.display = "none";
            }
        });

        this.dropzone.on("removedfile", file => {
            if (this.isDestroyEvent === false) {
                console.log("Event: removedfile");
                // https://github.com/enyo/dropzone/issues/1175#issuecomment-412302917
                if (file.manuallyAdded) {
                    vm.dropzone.options.maxFiles++;
                }
                if (this.isSilentClear === true) {
                    return;
                }
                // Remove file from dropzone if there was error in upload
                if (typeof file.remote_message === "undefined" && !file._uploadFailed && file.fileId) {
                    vm.$emit("fileRemoved", file);
                } else if (typeof file.remote_message !== "undefined") {
                    vm.dropzone.options.maxFiles--;
                }
            }
        });


        this.dropzone.on("error", (file, error, xhr) => {
            console.log("==> Error: ", error);
            if (file) {
                file._uploadFailed = true;
            }
            vm.$emit("dropzone-error", file, error, xhr);
        });

        this.dropzone.on("successmultiple", (file, error, xhr) => {
            vm.$emit("dropzone-successmultiple", file, error, xhr);
        });

        this.dropzone.on("sending", (file, xhr) => {
            /*Called just before each file is sent*/
            if (xhr) {
                xhr.ontimeout = () => {
                    /*Execute on case of timeout only*/
                    console.log("==> Server Timeout");
                    if (file) {
                        file._uploadFailed = true;
                    }
                    vm.$emit("dropzone-error", file, vm.$t("views.workspace.components.dropzone.messages.upload_timeout"), xhr);
                };
            }
        });
    },
    methods: {
        filesAvaliable() {
            return this.dropzone ? this.dropzone.files.length : 0;
        },
        getFiles() {
            if (!this.dropzone || !Array.isArray(this.dropzone.files)) {
                return [];
            }
            return this.dropzone.files
                .filter(f => f && f.fileId && !f._uploadFailed && typeof f.remote_message === "undefined")
                .map(f => ({
                    fileId: parseInt(f.fileId, 10),
                    item_type: parseInt(f.item_type, 10) || 1,
                    name: f.name || ""
                }));
        },
        removeSinglePreviewSilently(file) {
            if (!this.dropzone || !file) {
                return;
            }
            this.isSilentClear = true;
            try {
                this.dropzone.removeFile(file);
            } finally {
                this.isSilentClear = false;
            }
        },
        clearPreviewsSilently() {
            if (!this.dropzone) {
                return;
            }
            this.isSilentClear = true;
            try {
                this.dropzone.removeAllFiles(false);
            } finally {
                this.isSilentClear = false;
            }
        },
        removeAllFiles(bool) {
            console.log("Removing all files from workspace");
            if (this.dropzone) {
                this.dropzone.removeAllFiles(bool);
            }
        },
        processQueue() {
            if (this.dropzone) {
                this.dropzone.processQueue();
            }
        },
        pasteImg(event) {
            const items = (event.clipboardData || event.originalEvent.clipboardData).items;
            if (items && items[0] && items[0].kind === "file") {
                this.dropzone.addFile(items[0].getAsFile());
            }
        },
        addRawFile(file) {
            if (!this.dropzone || !file) {
                return;
            }
            file._skipIntakeDoctor = true;
            this.dropzone.addFile(file);
        },
        manuallyAddFile(file) {
            file.manuallyAdded = true;
            this.dropzone.emit("addedfile", file);
            if (file.previewElement) {
                file.previewElement.classList.add("dz-complete");
            }
            this.dropzone.files.push(file);
            if (this.dropzone.options.maxFiles) this.dropzone.options.maxFiles--;
        },
        preselectFilesByID(selectedFiles) {
            if (!this.dropzone) {
                return;
            }
            this.dropzone.files.forEach((item, itemIndex) => {
                const isAlreadySelected = selectedFiles.some(file => file.id === item.fileId);

                if (isAlreadySelected && this.dropzone.files[itemIndex].previewElement) {
                    this.dropzone.files[itemIndex].previewElement.classList.add("dz-selected");
                }
            });
        },
        deselectAllFiles() {
            if (!this.dropzone) {
                return;
            }
            this.dropzone.files.forEach((item, itemIndex) => {
                if (this.dropzone.files[itemIndex].previewElement) {
                    this.dropzone.files[itemIndex].previewElement.classList.remove("dz-selected");
                }
            });
        }
    },
    destroyed() {
        this.isDestroyEvent = true;
        document.removeEventListener("paste", this.pasteImg);
        if (this.dropzone) {
            this.dropzone.destroy();
            this.dropzone = null;
        }
        this.isDestroyEvent = false;
    },
    watch: {
        defaultImg(val) {
            if (val.length === 0) {
                this.initOnce = false;
                return;
            }
            if (!this.initOnce) return;
            this.initFiles(val);
            this.initOnce = false;
        },
        workingDirectory(newVal, oldVal) {
            if (newVal !== oldVal) {
              this.dropzone.options.headers['U-Path'] = newVal;
            }
        }
    },
    props: {
        id: {
            type: String,
            required: true
        },
        url: {
            type: String,
            required: true
        },
        authToken: {
            type: String,
            required: true
        },
        clickable: {
            type: Boolean,
            default: true
        },
        acceptedFiles: {
            type: String
        },
        thumbnailHeight: {
            type: Number,
            default: 100
        },
        thumbnailWidth: {
            type: Number,
            default: 100
        },
        showRemoveLink: {
            type: Boolean,
            default: true
        },
        maxFilesize: {
            type: Number,
            default: 2
        },
        maxFiles: {
            type: Number,
            default: 3
        },
        autoProcessQueue: {
            type: Boolean,
            default: true
        },
        useCustomDropzoneOptions: {
            type: Boolean,
            default: false
        },
        defaultImg: {
            default: false
        },
        couldPaste: {
            default: false
        },
        beforeAccept: {
            type: Function,
            default: null
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss">
@import "~scss_vars";

.dropzone {
    border: 0 none;

    color: #333;
    min-height: 0;
    padding: 0;

    &:not(:last-child) {
        min-height: 100px;
        border-bottom: 2px dashed #eff0f9;
        padding: 10px;
    }
    &:not(:empty) {
        padding: 10px;
    }

    i {
        color: #8b8b8b;
    }
    input[name="file"] {
        display: none;
    }

    > .dz-default {
        padding: 20px 14px;
        margin: 0;

        > span {
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .dz-upload-prompt {
            display: inline-flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 10px;
            font-family: inherit;
        }

        .dz-upload-icon {
            font-size: 26px;
            color: #2563eb;
            line-height: 1;
        }

        .dz-upload-label {
            font-family: inherit;
            font-size: 14.5px;
            font-weight: 600;
            color: #475569;
            letter-spacing: -0.005em;
            line-height: 1.35;
        }
    }

    > .dz-selected {
        border: 1.5px solid #3b82f6 !important;
        background: #eff6ff !important;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
    }

    > .dz-preview {
        margin: 0;
        vertical-align: middle;
        transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
        border: 1.5px solid transparent;
        border-radius: 10px;
        padding: 4px;
        min-height: 120px;

        &:not(:first-child) {
            margin: 0;
        }

        &:hover {
            background: #f8fafc;
            border-color: #cbd5e1;

            .dz-image {
                > img {
                    filter: blur(0.6px);
                }
            }
        }

        .dz-image {
            border-radius: 8px;
            width: 100%;
            height: 100%;

            img[src=""] {
                display: none;
            }
        }
        .dz-details {
            bottom: 0;
            top: 0;
            color: #ffffff;
            text-align: left;
            opacity: 1;
            background: transparent;
            padding: 0;
            cursor: pointer;
            .dz-size {
                text-align: center;
                font-size: 10.5px;
                font-weight: 600;
                line-height: 1.25;
                font-variant-numeric: tabular-nums;
                position: absolute;
                top: 6px;
                left: 6px;
                padding: 2px 7px;
                border-radius: 999px;
                background-color: #0f172a;
                color: #f8fafc;
                box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
                margin-bottom: 0;
            }
            .dz-filename {
                overflow: visible;
                position: absolute;
                bottom: 5px;
                color: #0f172a;
                font-size: 12px;
                font-weight: 500;
                text-align: center;
                width: 100%;
            }
            .dz-filename span,
            .dz-size span {
                background-color: transparent;
            }
            .dz-filename:not(:hover) span {
                border: none;
            }
            .dz-filename:hover span {
                background-color: #f1f5f9;
                border-radius: 4px;
                padding: 1px 4px;
                white-space: nowrap;
                border: none;
            }
        }
        .dz-progress {
            opacity: 0;
            z-index: 1000;
            pointer-events: none;
            position: absolute;
            height: 7px;
            left: 10px;
            right: 10px;
            top: 50%;
            width: auto;
            margin-top: -3px;
            margin-left: 0;
            background: rgba(255, 255, 255, 0.92);
            border: 1px solid rgba(53, 34, 74, 0.25);
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
            border-radius: 4px;
            overflow: hidden;
            transition: opacity 0.25s ease;

            .dz-upload {
                display: block;
                position: absolute;
                top: 0;
                left: 0;
                bottom: 0;
                width: 0;
                background: linear-gradient(90deg, $ui-background 0%, #409eff 100%);
                border-radius: 4px;
                transition: width 0.2s ease-out;
            }
        }
        &.dz-processing:not(.dz-complete) .dz-progress {
            opacity: 1;
        }
        &.dz-complete .dz-progress {
            opacity: 0;
        }
        .dz-remove {
            position: absolute;
            z-index: 1000;
            color: #fff;
            padding: 2px 6px;
            text-decoration: none;
            text-transform: uppercase;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 0.6px;
            text-align: center;
            bottom: 24px;
            left: 50%;
            opacity: 0;
            border-radius: 999px;
            background-color: #dc2626;
            box-shadow: 0 1px 3px rgba(220, 38, 38, 0.3);
            transform: translateX(-50%);
            transition: opacity 0.18s ease;
        }
        &:hover {
            .dz-remove {
                opacity: 1;
            }
        }
        @media (hover: none), (pointer: coarse) {
            .dz-remove {
                opacity: 0;
                pointer-events: none;
            }
            &.dz-selected .dz-remove {
                opacity: 0;
            }
        }
        .dz-success-mark,
        .dz-error-mark {
            margin-left: auto;
            margin-top: auto;
            width: 100%;
            top: 35%;
            left: 0;
            text-align: center;
            i {
                color: #333333;
            }
        }
        .dz-error-message {
            z-index: 9999;
            top: 100px;
        }
    }
}
</style>
