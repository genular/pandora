<template>
    <div class="admin-storage-tab">
        <!-- Orphan & Storage Health Strip -->
        <div class="panel-card orphan-strip">
            <div class="orphan-strip__info">
                <span class="orphan-strip__title">
                    <i class="el-icon-brush" aria-hidden="true"></i>
                    {{ $t("views.admin.storage.orphan_title") }}
                </span>
                <p class="orphan-strip__subtitle">
                    {{ $t("views.admin.storage.orphan_subtitle") }}
                </p>
                <div class="orphan-metrics">
                    <span class="orphan-metric-item">
                        {{ $t("views.admin.storage.unreferenced_artifacts") }}
                        <strong>{{ orphans.unreferenced_artifacts_count || 0 }}</strong>
                        <help-tooltip
                            :content="$t('views.admin.storage.unreferenced_artifacts_tooltip')"
                            :aria-label="$t('views.admin.storage.unreferenced_artifacts')"
                            placement="top"
                        />
                    </span>
                    <span class="orphan-metric-item">
                        {{ $t("views.admin.storage.dangling_user_files") }}
                        <strong>{{ orphans.dangling_user_files_count || 0 }}</strong>
                        <help-tooltip
                            :content="$t('views.admin.storage.dangling_user_files_tooltip')"
                            :aria-label="$t('views.admin.storage.dangling_user_files')"
                            placement="top"
                        />
                    </span>
                    <span class="orphan-metric-item">
                        {{ $t("views.admin.storage.missing_on_disk") }}
                        <strong>{{ orphans.missing_on_disk_count || 0 }}</strong>
                        <help-tooltip
                            :content="$t('views.admin.storage.missing_on_disk_tooltip')"
                            :aria-label="$t('views.admin.storage.missing_on_disk')"
                            placement="top"
                        />
                    </span>
                    <span class="orphan-metric-item">
                        {{ $t("views.admin.storage.reclaimable") }}
                        <strong>{{ formatBytes(orphans.reclaimable_bytes || 0) }}</strong>
                    </span>
                </div>
            </div>
            <help-tooltip
                :content="hasOrphans ? $t('views.admin.storage.clean_orphans_tooltip') : $t('views.admin.storage.clean_orphans_none_tooltip')"
                :wrap-focusable="true"
                placement="top"
            >
                <el-button
                    size="small"
                    type="warning"
                    plain
                    icon="el-icon-magic-stick"
                    :loading="cleaningOrphans"
                    :disabled="!hasOrphans"
                    @click="confirmCleanOrphans"
                >
                    {{ $t("views.admin.storage.clean_orphans_btn") }}
                </el-button>
            </help-tooltip>
        </div>

        <!-- Global Files Table -->
        <div class="panel-card" v-loading="loading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-coin" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.storage.files_title", { count: total }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        :placeholder="$t('views.admin.storage.search_placeholder')"
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <span class="filter-with-help">
                        <el-select v-model="filters.item_type" size="small" clearable :placeholder="$t('views.admin.storage.all_file_types')" class="toolbar-select" @change="handleFilterChange">
                            <el-option :label="$t('views.admin.storage.opt_uploaded_csv')" :value="1"></el-option>
                            <el-option :label="$t('views.admin.storage.opt_system_artifact')" :value="2"></el-option>
                        </el-select>
                        <help-tooltip
                            :content="$t('views.admin.storage.category_filter_tooltip')"
                            :aria-label="$t('views.admin.storage.col_category')"
                            placement="top"
                        />
                    </span>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchFiles">{{ $t("globals.common.refresh") }}</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="files" size="small" stripe style="width: 100%">
                    <el-table-column :label="$t('views.admin.storage.col_file')" min-width="225">
                        <template slot-scope="scope">
                            <div class="file-name-row">
                                <span class="fid-pill">#{{ scope.row.fileID }}</span>
                                <strong>{{ scope.row.displayFilename }}{{ scope.row.extension || "" }}</strong>
                            </div>
                            <div class="sub-muted">{{ $t("views.admin.common.created_at", { date: scope.row.created }) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.common.owner')" width="135">
                        <template slot-scope="scope">
                            <strong>@{{ scope.row.username }}</strong>
                            <div class="sub-muted">{{ $t("views.admin.common.uid_tag", { uid: scope.row.uid }) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.storage.col_category')" width="155">
                        <template slot="header">
                            <span class="th-with-help">
                                <span>{{ $t("views.admin.storage.col_category") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.storage.category_filter_tooltip')"
                                    :aria-label="$t('views.admin.storage.col_category')"
                                    placement="top"
                                />
                            </span>
                        </template>
                        <template slot-scope="scope">
                            <help-tooltip
                                :content="scope.row.itemType === 1 ? $t('views.admin.storage.badge_uploaded_csv_tooltip') : $t('views.admin.storage.badge_system_artifact_tooltip')"
                                :wrap-focusable="true"
                                placement="top"
                            >
                                <span class="type-pill" :class="scope.row.itemType === 1 ? 'is-upload' : 'is-artifact'">
                                    {{ scope.row.itemType === 1 ? $t("views.admin.storage.badge_uploaded_csv") : $t("views.admin.storage.badge_system_artifact") }}
                                </span>
                            </help-tooltip>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.size')" width="110">
                        <template slot-scope="scope">
                            <strong>{{ formatBytes(scope.row.size) }}</strong>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.storage.col_disk_refs')" width="145">
                        <template slot-scope="scope">
                            <el-tag size="mini" :type="scope.row.existsOnDisk ? 'success' : 'danger'">
                                {{ scope.row.existsOnDisk ? $t("views.admin.storage.on_disk") : $t("views.admin.storage.missing") }}
                            </el-tag>
                            <span v-if="scope.row.referencedQueues > 0" class="sub-muted" style="margin-left: 5px;">
                                {{ $tc("views.admin.storage.tasks_ref_count", scope.row.referencedQueues, { count: scope.row.referencedQueues }) }}
                            </span>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.actions')" min-width="230" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" type="primary" plain @click="openPreview(scope.row)">
                                    {{ isCsvRow(scope.row) ? $t("views.admin.storage.preview_csv_btn") : $t("views.admin.common.inspect") }}
                                </el-button>
                                <help-tooltip v-if="scope.row.itemType === 1 && isCsvRow(scope.row)" :content="$t('views.admin.storage.publish_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        plain
                                        @click="openPublishModal(scope.row)"
                                    >
                                        {{ $t("views.admin.storage.publish_btn") }}
                                    </el-button>
                                </help-tooltip>
                                <el-button
                                    size="mini"
                                    type="danger"
                                    plain
                                    icon="el-icon-delete"
                                    :aria-label="$t('views.admin.storage.delete_file_aria')"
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
            :title="preview.file ? $t('views.admin.storage.preview_title_file', { id: preview.file.fileID, name: preview.file.displayFilename }) : $t('views.admin.storage.preview_title_default')"
            :visible.sync="preview.visible"
            width="880px"
            top="5vh"
            append-to-body
        >
            <div v-loading="preview.loading">
                <div v-if="preview.file">
                    <div class="preview-meta-bar">
                        <div>
                            <strong>{{ $t("views.admin.storage.meta_owner") }}</strong> @{{ preview.file.username }} (#{{ preview.file.uid }}) &middot;
                            <strong>{{ $t("views.admin.storage.meta_size") }}</strong> {{ formatBytes(preview.file.size) }}
                            <span v-if="preview.file.rowsTotal !== null">
                                &middot; <strong>{{ $t("views.admin.storage.meta_dimensions") }}</strong> {{ $t("views.admin.storage.dimensions_value", { rows: preview.file.rowsTotal, cols: preview.file.columnsTotal }) }}
                            </span>
                        </div>
                        <a
                            v-if="preview.file.downloadUrl"
                            :href="preview.file.downloadUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="download-link-btn"
                            @click="handlePreviewDownload($event)"
                        >
                            <i class="el-icon-download" aria-hidden="true"></i> {{ $t("views.admin.storage.download_archive") }}
                        </a>
                    </div>

                    <div v-if="preview.isCsv && preview.headers.length > 0" class="csv-preview-wrap">
                        <div class="sub-muted" style="margin-bottom: 6px;">
                            {{ $t("views.admin.storage.preview_summary", { rows: preview.rows.length, cols: preview.headers.length }) }}
                            <span v-if="preview.truncated">{{ $t("views.admin.storage.preview_truncated") }}</span>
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
                        {{ $t("views.admin.storage.preview_binary_note") }}
                    </div>
                </div>
            </div>
        </el-dialog>

        <!-- Publish Workspace CSV to Public Catalog Modal -->
        <el-dialog :title="$t('views.admin.storage.publish_dialog_title')" :visible.sync="publishDialog.visible" width="500px" append-to-body>
            <el-form :model="publishDialog.form" label-position="top" size="small">
                <el-form-item :label="$t('views.admin.storage.field_catalog_title_req')">
                    <el-input v-model="publishDialog.form.title" :placeholder="$t('views.admin.storage.placeholder_catalog_title')"></el-input>
                </el-form-item>
                <el-form-item :label="$t('views.admin.storage.field_scientific_desc')">
                    <el-input v-model="publishDialog.form.description" type="textarea" :rows="3" :placeholder="$t('views.admin.storage.placeholder_scientific_desc')"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.storage.field_source_study')">
                            <el-input v-model="publishDialog.form.source" :placeholder="$t('views.admin.storage.placeholder_source_study')"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.storage.field_doi_ref')">
                            <el-input v-model="publishDialog.form.references" :placeholder="$t('views.admin.storage.placeholder_doi_ref')"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="publishDialog.visible = false">{{ $t("globals.buttons.cancel") }}</el-button>
                <el-button size="small" type="primary" :loading="publishDialog.saving" @click="submitPublishDataset">
                    {{ $t("views.admin.storage.publish_all_users_btn") }}
                </el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import { adminFetchFiles, adminPreviewFile, adminDeleteFiles, adminSavePublicDataset } from "@/api/backend";
import { downloadBackendFile } from "@/utils/templates";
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
                    source: "",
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
        handlePreviewDownload: function (event) {
            var file = this.preview && this.preview.file ? this.preview.file : null;
            var url = file && typeof file.downloadUrl === "string" ? file.downloadUrl : "";
            if (!url) {
                return;
            }
            if (
                url.indexOf("/backend/system/filesystem/fetch-download/") !== -1 ||
                url.indexOf("/backend/system/filesystem/local-upload/") !== -1 ||
                url.indexOf("/plots/general/download-saved-object") !== -1
            ) {
                if (event && typeof event.preventDefault === "function") {
                    event.preventDefault();
                }
                downloadBackendFile(url, file.displayFilename || "");
            }
        },
        confirmDeleteFile: function (row) {
            var self = this;
            self.$confirm(
                self.$t("views.admin.storage.toasts.delete_file_confirm", {
                    id: row.fileID,
                    name: row.displayFilename,
                    username: row.username,
                }),
                self.$t("views.admin.storage.toasts.delete_file_title"),
                {
                    confirmButtonText: self.$t("globals.common.delete"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    adminDeleteFiles({ file_ids: [row.fileID] })
                        .then(function () {
                            self.$message.success(self.$t("views.admin.storage.toasts.file_deleted"));
                            self.fetchFiles();
                            self.$emit("mutated");
                        })
                        .catch(function (err) {
                            var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.storage.toasts.delete_file_failed");
                            self.$message.error(msg);
                        });
                })
                .catch(function () {});
        },
        confirmCleanOrphans: function () {
            var self = this;
            self.$confirm(
                self.$t("views.admin.storage.toasts.clean_orphans_confirm"),
                self.$t("views.admin.storage.toasts.clean_orphans_title"),
                {
                    confirmButtonText: self.$t("views.admin.storage.toasts.clean_orphans_confirm_btn"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    self.cleaningOrphans = true;
                    adminDeleteFiles({ cleanup_orphans: true })
                        .then(function (res) {
                            self.cleaningOrphans = false;
                            var cnt = res && res.data && res.data.data ? res.data.data.cleaned_count : 0;
                            self.$message.success(self.$tc("views.admin.storage.toasts.orphans_cleaned", cnt || 0, { count: cnt || 0 }));
                            self.fetchFiles();
                            self.$emit("mutated");
                        })
                        .catch(function () {
                            self.cleaningOrphans = false;
                        });
                })
                .catch(function () {});
        },
        openPublishModal: function (row) {
            this.publishDialog.form = {
                source_file_id: row.fileID,
                title: row.displayFilename || this.$t("views.admin.storage.default_dataset_title", { id: row.fileID }),
                description: this.$t("views.admin.storage.default_publish_desc"),
                source: this.$t("views.admin.storage.default_publish_source", { username: row.username }),
                references: "",
            };
            this.publishDialog.visible = true;
        },
        submitPublishDataset: function () {
            var self = this;
            self.publishDialog.saving = true;
            adminSavePublicDataset(self.publishDialog.form)
                .then(function () {
                    self.publishDialog.saving = false;
                    self.publishDialog.visible = false;
                    self.$message.success(self.$t("views.admin.storage.toasts.dataset_published"));
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.publishDialog.saving = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.storage.toasts.publish_failed");
                    self.$message.error(msg);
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
        margin-bottom: 2px;
    }

    &__subtitle {
        margin: 0 0 6px;
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.4;
    }
}

.orphan-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    font-size: 12px;
    color: #475569;
}

.orphan-metric-item,
.filter-with-help,
.th-with-help {
    display: inline-flex;
    align-items: center;
    gap: 3px;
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
