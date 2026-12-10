<template>
    <div class="admin-catalog-tab">
        <div class="catalog-switch-bar">
            <button
                type="button"
                class="catalog-seg-btn"
                :class="{ 'is-active': section === 'packages' }"
                @click="section = 'packages'"
            >
                <i class="el-icon-cpu" aria-hidden="true"></i>
                {{ $t("views.admin.catalog.seg_packages", { count: packages.length }) }}
            </button>
            <button
                type="button"
                class="catalog-seg-btn"
                :class="{ 'is-active': section === 'datasets' }"
                @click="section = 'datasets'"
            >
                <i class="el-icon-collection" aria-hidden="true"></i>
                {{ $t("views.admin.catalog.seg_datasets", { count: publicDatasets.length }) }}
            </button>
        </div>

        <!-- Section 1: SIMON ML Packages -->
        <div v-if="section === 'packages'" class="panel-card" v-loading="pkgLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-cpu" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.catalog.packages_title", { count: packages.length }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="pkgFilters.search"
                        size="small"
                        clearable
                        :placeholder="$t('views.admin.catalog.search_placeholder')"
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @input="fetchPackages"
                        @clear="fetchPackages"
                    ></el-input>
                    <el-select v-model="pkgFilters.mode" size="small" clearable :placeholder="$t('views.admin.catalog.all_problem_types')" class="toolbar-select" @change="fetchPackages">
                        <el-option :label="$t('globals.common.classification')" value="classification"></el-option>
                        <el-option :label="$t('globals.common.regression')" value="regression"></el-option>
                        <el-option :label="$t('globals.common.survival')" value="survival"></el-option>
                    </el-select>
                    <el-select v-model="pkgFilters.installed" size="small" clearable :placeholder="$t('views.admin.catalog.all_states')" class="toolbar-select" @change="fetchPackages">
                        <el-option :label="$t('globals.common.enabled')" :value="1"></el-option>
                        <el-option :label="$t('globals.common.disabled')" :value="0"></el-option>
                    </el-select>
                    <span class="action-with-help">
                        <help-tooltip :content="$t('views.admin.catalog.sync_r_tooltip')" placement="top">
                            <el-button size="small" type="primary" plain icon="el-icon-refresh" :loading="syncingR" @click="syncFromR">
                                {{ $t("views.admin.catalog.sync_r_btn") }}
                            </el-button>
                        </help-tooltip>
                        <help-tooltip
                            :content="$t('views.admin.catalog.sync_r_tooltip')"
                            :aria-label="$t('views.admin.catalog.sync_r_btn')"
                            placement="top"
                        />
                    </span>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="paginatedPackages" size="small" stripe style="width: 100%">
                    <el-table-column :label="$t('views.admin.catalog.col_algorithm')" min-width="220">
                        <template slot-scope="scope">
                            <div><strong>{{ scope.row.label }}</strong></div>
                            <div class="sub-muted"><code>{{ scope.row.internal_id }}</code> &middot; #{{ scope.row.id }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.catalog.col_capabilities')" min-width="190">
                        <template slot-scope="scope">
                            <div class="cap-tags">
                                <span v-if="scope.row.classification" class="cap-pill is-cls">{{ $t("globals.common.classification") }}</span>
                                <span v-if="scope.row.regression" class="cap-pill is-reg">{{ $t("globals.common.regression") }}</span>
                                <span v-if="scope.row.survival" class="cap-pill is-surv">{{ $t("globals.common.survival") }}</span>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.catalog.col_tags')" min-width="180">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ (scope.row.tags || []).slice(0, 4).join(", ") || "—" }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.catalog.col_trained_models')" width="125" align="center">
                        <template slot-scope="scope">
                            <strong>{{ scope.row.trained_models_count }}</strong>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.enabled')" width="115" align="right">
                        <template slot-scope="scope">
                            <el-switch
                                :value="scope.row.installed"
                                @change="togglePackage(scope.row, $event)"
                            ></el-switch>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <div v-if="packages.length > pkgPageSize" class="pagination-bar">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :current-page.sync="pkgPage"
                    :page-size="pkgPageSize"
                    :total="packages.length"
                ></el-pagination>
            </div>
        </div>

        <!-- Section 2: Public Datasets Catalog -->
        <div v-else class="panel-card" v-loading="dsLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-collection" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.catalog.datasets_title", { count: publicDatasets.length }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <span class="action-with-help">
                        <help-tooltip :content="$t('views.admin.catalog.sync_atlas_tooltip')" placement="top">
                            <el-button size="small" type="success" plain icon="el-icon-download" :loading="syncingDefaults" @click="syncDefaultAtlas">
                                {{ $t("views.admin.catalog.sync_atlas_btn") }}
                            </el-button>
                        </help-tooltip>
                        <help-tooltip
                            :content="$t('views.admin.catalog.sync_atlas_tooltip')"
                            :aria-label="$t('views.admin.catalog.sync_atlas_btn')"
                            placement="top"
                        />
                    </span>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchPublicDatasets">{{ $t("globals.common.refresh") }}</el-button>
                    <el-button size="small" type="primary" icon="el-icon-plus" @click="openDatasetDialog(null)">
                        {{ $t("views.admin.catalog.add_dataset_btn") }}
                    </el-button>
                </div>
            </div>

            <div v-if="publicDatasets.length === 0" class="empty-state-mini">
                {{ $t("views.admin.catalog.empty_datasets") }}
            </div>
            <div v-else class="responsive-table-wrap">
                <el-table :data="publicDatasets" size="small" stripe style="width: 100%">
                    <el-table-column :label="$t('views.admin.catalog.col_title_desc')" min-width="260">
                        <template slot-scope="scope">
                            <div><strong>#{{ scope.row.id }} {{ scope.row.title }}</strong></div>
                            <div class="sub-muted">{{ scope.row.description || $t("views.admin.catalog.no_description") }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.catalog.col_modality_format')" min-width="175">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ scope.row.format || $t("views.admin.catalog.default_format") }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.common.dimensions')" width="135">
                        <template slot-scope="scope">
                            {{ scope.row.rows }} &times; {{ scope.row.columns }}
                        </template>
                    </el-table-column>
                    <el-table-column prop="source" :label="$t('views.admin.common.source')" min-width="140"></el-table-column>
                    <el-table-column prop="updated" :label="$t('globals.common.updated')" width="145"></el-table-column>
                    <el-table-column :label="$t('globals.common.actions')" width="150" align="right">
                        <template slot-scope="scope">
                            <el-button size="mini" plain @click="openDatasetDialog(scope.row)">{{ $t("globals.common.edit") }}</el-button>
                            <el-button
                                size="mini"
                                type="danger"
                                plain
                                icon="el-icon-delete"
                                :aria-label="$t('views.admin.catalog.delete_dataset_aria')"
                                @click="confirmDeleteDataset(scope.row)"
                            ></el-button>
                        </template>
                    </el-table-column>
                </el-table>
            </div>
        </div>

        <!-- Add / Edit Public Dataset Modal -->
        <el-dialog :title="dsDialog.form.id ? $t('views.admin.catalog.edit_dialog_title') : $t('views.admin.catalog.add_dialog_title')" :visible.sync="dsDialog.visible" width="520px" append-to-body>
            <el-form :model="dsDialog.form" label-position="top" size="small">
                <el-form-item :label="$t('views.admin.catalog.field_title_req')">
                    <el-input v-model="dsDialog.form.title" :placeholder="$t('views.admin.catalog.placeholder_title')"></el-input>
                </el-form-item>
                <el-form-item v-if="!dsDialog.form.id">
                    <span slot="label" class="field-label-inline">
                        <span>{{ $t("views.admin.catalog.field_source_file_id") }}</span>
                        <help-tooltip
                            :content="$t('views.admin.catalog.source_file_id_tooltip')"
                            :aria-label="$t('views.admin.catalog.field_source_file_id')"
                            placement="top"
                            :max-width="330"
                        />
                    </span>
                    <el-input-number v-model="dsDialog.form.source_file_id" :min="0" style="width: 100%"></el-input-number>
                </el-form-item>
                <el-form-item :label="$t('views.admin.catalog.col_modality_format')">
                    <el-input v-model="dsDialog.form.format" :placeholder="$t('views.admin.catalog.placeholder_format')"></el-input>
                </el-form-item>
                <el-form-item :label="$t('views.admin.common.description')">
                    <el-input v-model="dsDialog.form.description" type="textarea" :rows="3"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('globals.common.rows')">
                            <el-input-number v-model="dsDialog.form.rows" :min="6" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('globals.common.columns')">
                            <el-input-number v-model="dsDialog.form.columns" :min="6" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.common.source')">
                            <el-input v-model="dsDialog.form.source"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.catalog.field_ref_doi')">
                            <el-input v-model="dsDialog.form.references"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="dsDialog.visible = false">{{ $t("globals.buttons.cancel") }}</el-button>
                <el-button size="small" type="primary" :loading="dsDialog.saving" @click="submitSaveDataset">{{ $t("views.admin.catalog.save_dataset_btn") }}</el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import {
    adminFetchPackages,
    adminUpdatePackages,
    adminFetchPublicDatasets,
    adminSavePublicDataset,
    adminSyncDefaultPublicDatasets,
    adminDeletePublicDataset,
} from "@/api/backend";

export default {
    name: "AdminCatalogTab",
    data: function () {
        return {
            section: "packages",
            pkgLoading: false,
            syncingR: false,
            packages: [],
            pkgPage: 1,
            pkgPageSize: 30,
            pkgFilters: {
                search: "",
                mode: "",
                installed: "",
            },
            dsLoading: false,
            syncingDefaults: false,
            publicDatasets: [],
            dsDialog: {
                visible: false,
                saving: false,
                form: {
                    id: 0,
                    source_file_id: 0,
                    title: "",
                    format: "CSV (tabular)",
                    description: "",
                    rows: 100,
                    columns: 25,
                    source: "PANDORA",
                    references: "",
                },
            },
        };
    },
    computed: {
        paginatedPackages: function () {
            var start = (this.pkgPage - 1) * this.pkgPageSize;
            return this.packages.slice(start, start + this.pkgPageSize);
        },
    },
    mounted: function () {
        this.fetchPackages();
        this.fetchPublicDatasets();
    },
    methods: {
        fetchPackages: function () {
            this.pkgLoading = true;
            this.pkgPage = 1;
            adminFetchPackages(this.pkgFilters)
                .then((res) => {
                    this.pkgLoading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    this.packages = d && Array.isArray(d.items) ? d.items : [];
                })
                .catch(() => {
                    this.pkgLoading = false;
                });
        },
        togglePackage: function (pkg, nextVal) {
            var self = this;
            adminUpdatePackages({
                action: "toggle",
                package_id: pkg.id,
                installed: Boolean(nextVal),
            })
                .then(function () {
                    pkg.installed = Boolean(nextVal);
                    self.$message.success(
                        self.$t(nextVal ? "views.admin.catalog.toasts.pkg_enabled" : "views.admin.catalog.toasts.pkg_disabled", {
                            label: pkg.label,
                        })
                    );
                    self.$emit("mutated");
                })
                .catch(function () {
                    self.fetchPackages();
                });
        },
        syncFromR: function () {
            var self = this;
            self.syncingR = true;
            adminUpdatePackages({ action: "sync_from_r" })
                .then(function (res) {
                    self.syncingR = false;
                    var d = res && res.data && res.data.data ? res.data.data : {};
                    self.$message.success(
                        self.$t("views.admin.catalog.toasts.sync_r_success", {
                            inserted: d.inserted || 0,
                            updated: d.updated || 0,
                        })
                    );
                    self.fetchPackages();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.syncingR = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.catalog.toasts.sync_r_failed");
                    self.$message.error(msg);
                });
        },
        fetchPublicDatasets: function () {
            var self = this;
            self.dsLoading = true;
            adminFetchPublicDatasets()
                .then(function (res) {
                    self.dsLoading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    self.publicDatasets = d && Array.isArray(d.items) ? d.items : [];
                })
                .catch(function () {
                    self.dsLoading = false;
                });
        },
        syncDefaultAtlas: function () {
            var self = this;
            self.syncingDefaults = true;
            adminSyncDefaultPublicDatasets({ refresh_metadata: true })
                .then(function (res) {
                    self.syncingDefaults = false;
                    var d = res && res.data && res.data.data ? res.data.data : {};
                    self.$message.success(
                        self.$t("views.admin.catalog.toasts.sync_atlas_success", {
                            inserted: d.inserted || 0,
                            updated: d.updated || 0,
                            archives: d.archives_synced || 0,
                        })
                    );
                    self.fetchPublicDatasets();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.syncingDefaults = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.catalog.toasts.sync_atlas_failed");
                    self.$message.error(msg);
                });
        },
        openDatasetDialog: function (row) {
            if (row) {
                this.dsDialog.form = {
                    id: row.id,
                    source_file_id: 0,
                    title: row.title || "",
                    format: row.format || this.$t("views.admin.catalog.default_format"),
                    description: row.description || "",
                    rows: row.rows || 100,
                    columns: row.columns || 25,
                    source: row.source || "",
                    references: row.references || "",
                };
            } else {
                this.dsDialog.form = {
                    id: 0,
                    source_file_id: 0,
                    title: "",
                    format: this.$t("views.admin.catalog.default_format"),
                    description: "",
                    rows: 100,
                    columns: 25,
                    source: this.$t("views.admin.storage.default_source"),
                    references: "",
                };
            }
            this.dsDialog.visible = true;
        },
        submitSaveDataset: function () {
            var self = this;
            self.dsDialog.saving = true;
            adminSavePublicDataset(self.dsDialog.form)
                .then(function () {
                    self.dsDialog.saving = false;
                    self.dsDialog.visible = false;
                    self.$message.success(self.$t("views.admin.catalog.toasts.dataset_saved"));
                    self.fetchPublicDatasets();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.dsDialog.saving = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || self.$t("views.admin.catalog.toasts.save_dataset_failed");
                    self.$message.error(msg);
                });
        },
        confirmDeleteDataset: function (row) {
            var self = this;
            self.$confirm(
                self.$t("views.admin.catalog.toasts.remove_dataset_confirm", { title: row.title }),
                self.$t("views.admin.catalog.toasts.remove_dataset_title"),
                {
                    confirmButtonText: self.$t("globals.buttons.ok"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    adminDeletePublicDataset({ id: row.id }).then(function () {
                        self.$message.success(self.$t("views.admin.catalog.toasts.dataset_removed"));
                        self.fetchPublicDatasets();
                        self.$emit("mutated");
                    });
                })
                .catch(function () {});
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.catalog-switch-bar {
    display: inline-flex;
    gap: 6px;
    padding: 4px;
    background: #e2e8f0;
    border-radius: 10px;
    margin-bottom: 12px;
    flex-wrap: wrap;
}

.catalog-seg-btn {
    border: 0;
    background: transparent;
    color: #475569;
    font-size: 12.5px;
    font-weight: 700;
    padding: 7px 14px;
    border-radius: 7px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background-color 0.15s ease, color 0.15s ease;

    &.is-active {
        background: #ffffff;
        color: #0f172a;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
    }
}

.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;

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

.filter-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.action-with-help,
.field-label-inline {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.toolbar-search {
    width: 220px;
}

.toolbar-select {
    width: 150px;
}

.responsive-table-wrap {
    width: 100%;
    overflow-x: auto;

    /deep/ .cell {
        word-break: normal;
        overflow-wrap: break-word;
    }
}

.sub-muted {
    font-size: 11.5px;
    color: #64748b;
}

.cap-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.cap-pill {
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;

    &.is-cls {
        background: #dbeafe;
        color: #1d4ed8;
    }
    &.is-reg {
        background: #dcfce7;
        color: #15803d;
    }
    &.is-surv {
        background: #fef3c7;
        color: #b45309;
    }
}

.pagination-bar {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

.empty-state-mini {
    padding: 24px;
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
