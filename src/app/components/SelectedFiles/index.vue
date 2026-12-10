<template>
    <div class="selected-files-container">
        <router-link
            v-if="selectedFiles.length < 1 && !selectedQueueID"
            to="/workspace/index"
            class="files-view-item empty-selection"
            :title="$t('components.SelectedFiles.select_file')"
        >
            <i class="el-icon-folder-opened pill-icon" aria-hidden="true"></i>
            <span class="file-label">{{ $t("components.SelectedFiles.select_file") }}</span>
        </router-link>
        <div
            v-for="file in selectedFiles"
            :key="file.id"
            class="files-view-item active"
            :title="file.basename"
        >
            <i class="el-icon-document pill-icon" aria-hidden="true"></i>
            <span class="file-label">{{ file.basename }}</span>
            <button
                type="button"
                class="close-container"
                @click="closeSelectedFile(file.id)"
                :aria-label="$t('components.SelectedFiles.remove_file', { name: file.basename })"
                :title="$t('components.SelectedFiles.remove_file', { name: file.basename })"
            >&times;</button>
        </div>
        <div
            v-if="selectedQueueID && selectedQueueID !== ''"
            class="files-view-item selectedQueueID"
            :title="$t('components.SelectedFiles.queue_label', { id: selectedQueueID })"
        >
            <i class="el-icon-data-analysis pill-icon" aria-hidden="true"></i>
            <span class="file-label">{{ $t("components.SelectedFiles.queue_label", { id: selectedQueueID }) }}</span>
            <button
                type="button"
                class="close-container"
                @click.prevent.stop="closeSelectedQueue()"
                :aria-label="$t('components.SelectedFiles.clear_queue')"
                :title="$t('components.SelectedFiles.clear_queue')"
            >&times;</button>
        </div>
    </div>
</template>
<script>
import { replaceRouteQuery } from "@/utils/viewState";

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
            if (this.$route && this.$route.query && typeof this.$route.query.queue !== "undefined") {
                replaceRouteQuery(this.$router, this.$route, {
                    queue: null,
                    split: null,
                    models: null,
                    tab: null,
                    chart: null,
                    view: null,
                    outcome: null,
                });
            }
            this.$store.dispatch("resetPandoraSelectedQueue");
        },
        closeSelectedFile(selectdFileID) {
            var remaining = this.selectedFiles.filter(function (item) {
                return selectdFileID !== item.id;
            });
            if (this.selectedFiles.length <= 1 || remaining.length === 0) {
                if (this.$route && this.$route.query && typeof this.$route.query.file !== "undefined") {
                    replaceRouteQuery(this.$router, this.$route, {
                        file: null,
                        tab: null,
                        sub: null,
                    });
                }
                this.$store.dispatch("resetPandoraSelectedFiles");
            } else {
                this.selectedFiles = remaining;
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

    .pill-icon {
        flex: 0 0 auto;
        font-size: 13px;
        margin-right: 5px;
        line-height: 1;
    }

    .files-view-item {
        display: inline-flex;
        align-items: center;
        flex: 0 0 auto;
        background-color: #fef3c7;
        color: #92400e;
        border: 1px solid #fcd34d;
        padding: 0 6px 0 10px;
        height: 28px;
        line-height: 26px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 500;
        cursor: default;
        max-width: 240px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-sizing: border-box;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        &.empty-selection {
            background-color: rgba(59, 130, 246, 0.16);
            color: #bfdbfe;
            border: 1px solid rgba(96, 165, 250, 0.35);
            padding: 0 12px;
            cursor: pointer;
            max-width: 420px;
            text-decoration: none;

            &:hover,
            &:focus {
                background-color: rgba(59, 130, 246, 0.26);
                border-color: rgba(147, 197, 253, 0.55);
                color: #ffffff;
                outline: none;
            }
        }

        .file-label {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            min-width: 0;
            line-height: 1.2;

            strong {
                font-weight: 700;
            }
        }

        .close-container {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 0;
            background: transparent;
            color: inherit;
            opacity: 0.72;
            padding: 0;
            cursor: pointer;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            text-align: center;
            font-weight: 700;
            font-size: 13px;
            line-height: 1;
            margin-left: 5px;
            transition: background-color 0.14s ease, color 0.14s ease, opacity 0.14s ease;

            &:hover,
            &:focus {
                opacity: 1;
                background-color: rgba(146, 64, 14, 0.16);
                color: #78350f;
                outline: none;
            }

            &:focus-visible {
                box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.45);
            }
        }
    }

    .selectedQueueID {
        background-color: #dbeafe;
        color: #1e40af;
        border: 1px solid #93c5fd;

        .close-container {
            &:hover,
            &:focus {
                background-color: rgba(30, 64, 175, 0.16);
                color: #1e3a8a;
            }

            &:focus-visible {
                box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.45);
            }
        }
    }

    @media only screen and (max-width: 767px) {
        .pill-icon {
            font-size: 12px;
            margin-right: 4px;
        }

        .files-view-item {
            height: 25px;
            line-height: 23px;
            font-size: 11.5px;
            padding: 0 5px 0 9px;
            max-width: 220px;

            .close-container {
                width: 16px;
                height: 16px;
                font-size: 12px;
                margin-left: 4px;
            }
        }
    }
}
</style>
