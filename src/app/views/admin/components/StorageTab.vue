<template>
    <div class="admin-storage-tab">
        <!-- Orphan & Storage Health Strip -->
        <div class="panel-card orphan-strip">
            <div class="orphan-strip__info">
                <span class="orphan-strip__title">
                    <i class="el-icon-Brush" aria-hidden="true"></i>
                    Storage Hygiene &amp; Orphan Scanner
                </span>
                <div class="orphan-metrics">
                    <span>Unreferenced Artifacts: <strong>{{ orphans.unreferenced_artifacts_count || 0 }}</strong></span>
                    <span>Dangling User Files: <strong>{{ orphans.dangling_user_files_count || 0 }}</strong></span>
                    <span>Missing on Disk: <strong>{{ orphans.missing_on_disk_count || 0 }}</strong></span>
                    <span>Reclaimable: <strong>{{ formatBytes(orphans.reclaimable_bytes || 0) }}</strong></span>
                </div>
            </div>
            <el-button
                size="small"
                type="warning"
                plain
                icon="el-icon-magic-stick"
                :loading="cleaningOrphans"
                :disabled="!hasOrphans"
                @click="confirmCleanOrphans"
            >
                Clean Orphaned Records
            </el-button>
        </div>

        <!-- Global Files Table -->
        <div class="panel-card" v-loading="loading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-coin" aria-hidden="true"></i>
                    <span>Global Workspace &amp; Generated Files ({{ total }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        placeholder="Search filename or @username..."
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <el-select v-model="filters.item_type" size="small" clearable placeholder="All file types" class="toolbar-select" @change="handleFilterChange">
                        <el-option label="Uploaded Datasets (CSV)" :value="1"></el-option>
                        <el-option label="System Artifacts (Splits/Models)" :value="2"></el-option>
                    </el-select>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchFiles">Refresh</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="files" size="small" stripe style="width: 100%">
                    <el-table-column label="File" min-width="225">
                        <template slot-scope="scope">
                            <div class="file-name-row">
                                <span class="fid-pill">#{{ scope.row.fileID }}</span>
                                <strong>{{ scope.row.displayFilename }}{{ scope.row.extension || "" }}</strong>
                            </div>
                            <div class="sub-muted">Created {{ scope.row.created }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Owner" width="135">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.username }}</strong>
                            <div class="sub-muted">UID #{{ scope.row.uid }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Category" width="145">
                        <template slot-scope="scope">
                            <span class="type-pill" :class="scope.row.itemType === 1 ? 'is-upload' : 'is-artifact'">
                                {{ scope.row.itemType === 1 ? "Uploaded CSV" : "System Artifact" }}
                            </span>
                        </template>
                    </el-table-column>

                    <el-table-column label="Size" width="110">
                        <template slot-scope="scope">
                            <strong>{{ formatBytes(scope.row.size) }}</strong>
                        </template>
                    </el-table-column>

                    <el-table-column label="Disk &amp; Refs" width="145">
                        <template slot-scope="scope">
                            <el-tag size="mini" :type="scope.row.existsOnDisk ? 'success' : 'danger'">
                                {{ scope.row.existsOnDisk ? "On Disk" : "Missing" }}
                            </el-tag>
                            <span v-if="scope.row.referencedQueues > 0" class="sub-muted" style="margin-left: 5px;">
                                {{ scope.row.referencedQueues }} task{{ scope.row.referencedQueues === 1 ? "" : "s" }}
                            </span>
                        </template>
                    </el-table-column>

                    <el-table-column label="Actions" min-width="230" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" type="primary" plain @click="openPreview(scope.row)">
                                    {{ isCsvRow(scope.row) ? "Preview CSV" : "Inspect" }}
                                </el-button>
                                <el-button
                                    v-if="scope.row.itemType === 1 && isCsvRow(scope.row)"
                                    size="mini"
                                    plain
                                    title="Publish dataset to Public Datasets Catalog"
                                    @click="openPublishModal(scope.row)"
                                >
                                    Publish
                                </el-button>
                                <el-button
                                    size="mini"
                                    type="danger"
                                    plain
                                    icon="el-icon-delete"
                                    @click="confirmDeleteFile(scope.row)"
                                ></el-button>
                            </div>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <div v-if="total > filters.limit" class="pagination-bar">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :current-page.sync="filters.page"
                    :page-size="filters.limit"
                    :total="total"
                    @current-change="fetchFiles"
                ></el-pagination>
            </div>
        </div>

        <!-- Read-Only CSV Dataset Preview Modal -->
        <el-dialog
            :title="preview.file ? 'Read-Only File Inspector — #' + preview.file.fileID + ' ' + preview.file.displayFilename : 'File Preview'"
            :visible.sync="preview.visible"
            width="880px"
            top="5vh"
            append-to-body
        >
            <div v-loading="preview.loading">
                <div v-if="preview.file">
                    <div class="preview-meta-bar">
                        <div>
                            <strong>Owner:</strong> @{{ preview.file.username }} (#{{ preview.file.uid }}) &middot;
                            <strong>Size:</strong> {{ formatBytes(preview.file.size) }}
                            <span v-if="preview.file.rowsTotal !== null">
                                &middot; <strong>Dimensions:</strong> {{ preview.file.rowsTotal }} rows &times; {{ preview.file.columnsTotal }} columns
                            </span>
                        </div>
                        <a
                            v-if="preview.file.downloadUrl"
                            :href="preview.file.downloadUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="download-link-btn"
                        >
                            <i class="el-icon-download" aria-hidden="true"></i> Download Archive
                        </a>
                    </div>

                    <div v-if="preview.isCsv && preview.headers.length > 0" class="csv-preview-wrap">
                        <div class="sub-muted" style="margin-bottom: 6px;">
                            Showing first {{ preview.rows.length }} row(s) across {{ preview.headers.length }} column(s)
                            <span v-if="preview.truncated">(wide matrix truncated to first 40 columns for preview)</span>
                        </div>
                        <el-table :data="preview.rows" size="mini" border max-height="360" style="width: 100%">
                            <el-table-column
                                v-for="col in preview.headers"
                                :key="col"
                                :prop="col"
                                :label="col"
                                min-width="115"
                                show-overflow-tooltip
                            ></el-table-column>
                        </el-table>
                    </div>
                    <div v-else class="empty-state-mini">
                        Binary or compressed model artifact — use Download Archive above to inspect locally in R.
                    </div>
                </div>
            </div>
        </el-dialog>

        <!-- Publish Workspace CSV to Public Catalog Modal -->
        <el-dialog title="Publish CSV Dataset to Public Catalog" :visible.sync="publishDialog.visible" width="500px" append-to-body>
            <el-form :model="publishDialog.form" label-position="top" size="small">
                <el-form-item label="Catalog Title *">
                    <el-input v-model="publishDialog.form.title" placeholder="e.g. Influenza Cohort Cytokine Panel"></el-input>
                </el-form-item>
                <el-form-item label="Scientific Description">
                    <el-input v-model="publishDialog.form.description" type="textarea" :rows="3" placeholder="Cohort summary, outcomes, and assay details"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Source / Study">
                            <el-input v-model="publishDialog.form.source" placeholder="e.g. aTomic Lab"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="DOI / Reference">
                            <el-input v-model="publishDialog.form.references" placeholder="DOI or citation"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="publishDialog.visible = false">Cancel</el-button>
                <el-button size="small" type="primary" :loading="publishDialog.saving" @click="submitPublishDataset">
                    Publish to All Users
                </el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import { adminFetchFiles, adminPreviewFile, adminDeleteFiles, adminSavePublicDataset } from "@/api/backend";
import { formatBytes } from "../adminUtils";

export default {
    name: "AdminStorageTab",
    data: function () {
        return {
            loading: false,
            cleaningOrphans: false,
            files: [],
            total: 0,
            orphans: {
                unreferenced_artifacts_count: 0,
                dangling_user_files_count: 0,
                missing_on_disk_count: 0,
                reclaimable_bytes: 0,
            },
            filters: {
                search: "",
                item_type: "",
                page: 1,
                limit: 25,
            },
            preview: {
                visible: false,
                loading: false,
                file: null,
                isCsv: false,
                headers: [],
                rows: [],
                truncated: false,
            },
            publishDialog: {
                visible: false,
                saving: false,
                form: {
                    source_file_id: 0,
                    title: "",
                    description: "",
                    source: "PANDORA Instance",
                    references: "",
                },
            },
        };
    },
    computed: {
        hasOrphans: function () {
            return (
                Number(this.orphans.unreferenced_artifacts_count) > 0 ||
                Number(this.orphans.dangling_user_files_count) > 0 ||
                Number(this.orphans.missing_on_disk_count) > 0
            );
        },
    },
    mounted: function () {
        this.fetchFiles();
    },
    methods: {
        formatBytes: formatBytes,
        isCsvRow: function (row) {
            var ext = String((row && row.extension) || "").toLowerCase();
            return ext === ".csv" || ext === "csv";
        },
        handleFilterChange: function () {
            this.filters.page = 1;
            this.fetchFiles();
        },
        fetchFiles: function () {
            this.loading = true;
            adminFetchFiles(this.filters)
                .then((res) => {
                    this.loading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.files = Array.isArray(d.items) ? d.items : [];
                        this.total = Number(d.total) || 0;
                        if (d.orphans) {
                            this.orphans = d.orphans;
                        }
                    }
                })
                .catch(() => {
                    this.loading = false;
                });
        },
        openPreview: function (row) {
            this.preview.visible = true;
            this.preview.loading = true;
            this.preview.file = null;
            this.preview.headers = [];
            this.preview.rows = [];
            adminPreviewFile(row.fileID, { rows: 25 })
                .then((res) => {
                    this.preview.loading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.preview.file = d.file;
                        this.preview.isCsv = Boolean(d.is_csv);
                        this.preview.headers = Array.isArray(d.headers) ? d.headers : [];
                        this.preview.rows = Array.isArray(d.rows) ? d.rows : [];
                        this.preview.truncated = Boolean(d.total_columns_truncated);
                    }
                })
                .catch(() => {
                    this.preview.loading = false;
                });
        },
        confirmDeleteFile: function (row) {
            this.$confirm(
                'Delete file #' + row.fileID + ' "' + row.displayFilename + '" (@' + row.username + ") from storage and database?",
                "Delete File",
                {
                    confirmButtonText: "Delete",
                    cancelButtonText: "Cancel",
                    type: "warning",
                }
            )
                .then(() => {
                    adminDeleteFiles({ file_ids: [row.fileID] })
                        .then(() => {
                            this.$message.success("File deleted.");
                            this.fetchFiles();
                            this.$emit("mutated");
                        })
                        .catch((err) => {
                            var msg = (err && err.response && err.response.data && err.response.data.message) || "Could not delete file.";
                            this.$message.error(msg);
                        });
                })
                .catch(() => {});
        },
        confirmCleanOrphans: function () {
            this.$confirm(
                "Remove unreferenced generated artifacts, files from deleted users, and broken missing-disk file entries?",
                "Clean Storage Orphans",
                {
                    confirmButtonText: "Clean Orphans",
                    cancelButtonText: "Cancel",
                    type: "warning",
                }
            )
                .then(() => {
                    this.cleaningOrphans = true;
                    adminDeleteFiles({ cleanup_orphans: true })
                        .then((res) => {
                            this.cleaningOrphans = false;
                            var cnt = res && res.data && res.data.data ? res.data.data.cleaned_count : 0;
                            this.$message.success("Cleaned " + cnt + " orphaned file record(s).");
                            this.fetchFiles();
                            this.$emit("mutated");
                        })
                        .catch(() => {
                            this.cleaningOrphans = false;
                        });
                })
                .catch(() => {});
        },
        openPublishModal: function (row) {
            this.publishDialog.form = {
                source_file_id: row.fileID,
                title: row.displayFilename || ("Dataset #" + row.fileID),
                description: "Shared dataset published by platform administrator.",
                source: "PANDORA Instance (@" + row.username + ")",
                references: "",
            };
            this.publishDialog.visible = true;
        },
        submitPublishDataset: function () {
            this.publishDialog.saving = true;
            adminSavePublicDataset(this.publishDialog.form)
                .then(() => {
                    this.publishDialog.saving = false;
                    this.publishDialog.visible = false;
                    this.$message.success("Dataset published to Public Datasets Catalog.");
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.publishDialog.saving = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || "Failed to publish dataset.";
                    this.$message.error(msg);
                });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 14px;

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
    }

    &__title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }
}

.orphan-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    background: #f8fafc;

    &__title {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 4px;
    }
}

.orphan-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    font-size: 12px;
    color: #475569;
}

.filter-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.toolbar-search {
    width: 230px;
}

.toolbar-select {
    width: 195px;
}

.responsive-table-wrap {
    width: 100%;
    overflow-x: auto;
}

.file-name-row {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #0f172a;
}

.fid-pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    color: #475569;
    background: #f1f5f9;
    padding: 1px 6px;
    border-radius: 5px;
}

.type-pill {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;

    &.is-upload {
        background: #dbeafe;
        color: #1d4ed8;
    }
    &.is-artifact {
        background: #f1f5f9;
        color: #475569;
    }
}

.sub-muted {
    font-size: 11.5px;
    color: #64748b;
}

.row-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    justify-content: flex-end;

    .el-button + .el-button {
        margin-left: 0;
    }
}

.preview-meta-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding: 9px 12px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 12.5px;
    margin-bottom: 12px;
}

.download-link-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 6px;
    background: #0f172a;
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;

    &:hover {
        background: #1e293b;
        color: #ffffff;
    }
}

.pagination-bar {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

.empty-state-mini {
    padding: 22px;
    text-align: center;
    font-size: 12.5px;
    color: #64748b;
}

@media (max-width: 767px) {
    .toolbar-search,
    .toolbar-select {
        width: 100%;
    }
}
</style>
