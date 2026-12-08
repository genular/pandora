<template>
    <div class="selected-files-container">
        <router-link v-if="selectedFiles.length < 1 && !selectedQueueID" to="/workspace/index" class="files-view-item empty-selection">
            {{ $t("components.SelectedFiles.select_file") }}
        </router-link>
        <div v-for="file in selectedFiles" :key="file.id" class="files-view-item active" :title="file.basename">
            <span class="file-label">{{ file.basename }}</span>
            <button
                type="button"
                class="close-container"
                @click="closeSelectedFile(file.id)"
                :aria-label="'Remove file ' + file.basename"
                :title="'Remove file ' + file.basename"
            >&times;</button>
        </div>
        <div v-if="selectedQueueID && selectedQueueID !== ''" class="files-view-item selectedQueueID">
            <span class="file-label">Queue ID: <strong>{{ selectedQueueID }}</strong></span>
            <button
                type="button"
                class="close-container"
                @click.prevent.stop="closeSelectedQueue()"
                aria-label="Clear queue selection"
                title="Clear queue selection"
            >&times;</button>
        </div>
    </div>
</template>
<script>
export default {
    computed: {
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
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            },
        },
    },
    methods: {
        closeSelectedQueue() {
            this.$store.dispatch("resetPandoraSelectedQueue");
        },
        closeSelectedFile(selectdFileID) {
            if (this.selectedFiles.length === 1) {
                this.$store.dispatch("resetPandoraSelectedFiles");
            } else {
                this.selectedFiles = this.selectedFiles.filter(function (item) {
                    return selectdFileID !== item.id;
                });
                this.selectedFileDetails = { id: null, columns: [], summary: [] };
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.selected-files-container {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 6px;
    max-width: 100%;

    .empty-selection {
        font-size: 13px;
        font-weight: 500;
        color: $ui-background;
        display: inline-block;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 390px;
        padding: 0 12px;
    }

    .files-view-item {
        display: inline-flex;
        align-items: center;
        flex: 0 0 auto;
        background-color: $yellow;
        color: $ui-background;
        padding: 0 10px;
        height: 32px;
        line-height: 32px;
        border-radius: 3px;
        font-size: 13px;
        cursor: default;
        max-width: 240px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        &.empty-selection {
            display: inline-block;
            cursor: pointer;
            max-width: 390px;
        }

        .file-label {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            min-width: 0;
        }

        .close-container {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 0;
            background: transparent;
            color: inherit;
            padding: 0;
            cursor: pointer;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            text-align: center;
            font-weight: bold;
            font-size: 14px;
            line-height: 19px;
            margin-left: 6px;

            &:hover,
            &:focus {
                background-color: $ui-background;
                color: #fff;
                outline: none;
            }

            &:focus-visible {
                box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
            }
        }
    }

    .selectedQueueID {
        background-color: $pink;
        color: $white;
    }

    @media only screen and (max-width: 767px) {
        .files-view-item {
            height: 24px;
            line-height: 24px;
            font-size: 11.5px;
            padding: 0 7px;
            max-width: 210px;
            border-radius: 3px;

            .close-container {
                width: 16px;
                height: 16px;
                line-height: 15px;
                font-size: 13px;
                margin-left: 5px;
            }
        }
    }
}
</style>
