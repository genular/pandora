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
                SIMON ML Packages ({{ packages.length }})
            </button>
            <button
                type="button"
                class="catalog-seg-btn"
                :class="{ 'is-active': section === 'datasets' }"
                @click="section = 'datasets'"
            >
                <i class="el-icon-collection" aria-hidden="true"></i>
                Public Datasets Catalog ({{ publicDatasets.length }})
            </button>
        </div>

        <!-- Section 1: SIMON ML Packages -->
        <div v-if="section === 'packages'" class="panel-card" v-loading="pkgLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-cpu" aria-hidden="true"></i>
                    <span>SIMON Machine Learning Algorithms ({{ packages.length }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="pkgFilters.search"
                        size="small"
                        clearable
                        placeholder="Filter by label, ID, or tag..."
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @input="fetchPackages"
                        @clear="fetchPackages"
                    ></el-input>
                    <el-select v-model="pkgFilters.mode" size="small" clearable placeholder="All problem types" class="toolbar-select" @change="fetchPackages">
                        <el-option label="Classification" value="classification"></el-option>
                        <el-option label="Regression" value="regression"></el-option>
                        <el-option label="Survival" value="survival"></el-option>
                    </el-select>
                    <el-select v-model="pkgFilters.installed" size="small" clearable placeholder="All states" class="toolbar-select" @change="fetchPackages">
                        <el-option label="Enabled" :value="1"></el-option>
                        <el-option label="Disabled" :value="0"></el-option>
                    </el-select>
                    <el-button size="small" type="primary" plain icon="el-icon-refresh" :loading="syncingR" @click="syncFromR">
                        Sync from R Pool
                    </el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="paginatedPackages" size="small" stripe style="width: 100%">
                    <el-table-column label="Algorithm" min-width="220">
                        <template slot-scope="scope">
                            <div><strong>{{ scope.row.label }}</strong></div>
                            <div class="sub-muted"><code>{{ scope.row.internal_id }}</code> &middot; #{{ scope.row.id }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Capabilities" min-width="190">
                        <template slot-scope="scope">
                            <div class="cap-tags">
                                <span v-if="scope.row.classification" class="cap-pill is-cls">Classification</span>
                                <span v-if="scope.row.regression" class="cap-pill is-reg">Regression</span>
                                <span v-if="scope.row.survival" class="cap-pill is-surv">Survival</span>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Tags" min-width="180">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ (scope.row.tags || []).slice(0, 4).join(", ") || "—" }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column label="Trained Models" width="125" align="center">
                        <template slot-scope="scope">
                            <strong>{{ scope.row.trained_models_count }}</strong>
                        </template>
                    </el-table-column>

                    <el-table-column label="Enabled" width="115" align="right">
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
                    <span>Public Datasets Catalog ({{ publicDatasets.length }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-button size="small" type="success" plain icon="el-icon-download" :loading="syncingDefaults" @click="syncDefaultAtlas">
                        Sync Default Atlas
                    </el-button>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchPublicDatasets">Refresh</el-button>
                    <el-button size="small" type="primary" icon="el-icon-plus" @click="openDatasetDialog(null)">
                        Add Public Dataset
                    </el-button>
                </div>
            </div>

            <div v-if="publicDatasets.length === 0" class="empty-state-mini">
                No datasets in the Public Catalog yet. Click <strong>Sync Default Atlas</strong> to restore the built-in cross-modality benchmarks, click <strong>Add Public Dataset</strong>, or publish any CSV file from the <strong>Storage &amp; Datasets</strong> tab.
            </div>
            <div v-else class="responsive-table-wrap">
                <el-table :data="publicDatasets" size="small" stripe style="width: 100%">
                    <el-table-column label="Title &amp; Description" min-width="260">
                        <template slot-scope="scope">
                            <div><strong>#{{ scope.row.id }} {{ scope.row.title }}</strong></div>
                            <div class="sub-muted">{{ scope.row.description || "No description" }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column label="Modality / Format" min-width="175">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ scope.row.format || "CSV (tabular)" }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="Dimensions" width="135">
                        <template slot-scope="scope">
                            {{ scope.row.rows }} &times; {{ scope.row.columns }}
                        </template>
                    </el-table-column>
                    <el-table-column prop="source" label="Source" min-width="140"></el-table-column>
                    <el-table-column prop="updated" label="Updated" width="145"></el-table-column>
                    <el-table-column label="Actions" width="150" align="right">
                        <template slot-scope="scope">
                            <el-button size="mini" plain @click="openDatasetDialog(scope.row)">Edit</el-button>
                            <el-button size="mini" type="danger" plain icon="el-icon-delete" @click="confirmDeleteDataset(scope.row)"></el-button>
                        </template>
                    </el-table-column>
                </el-table>
            </div>
        </div>

        <!-- Add / Edit Public Dataset Modal -->
        <el-dialog :title="dsDialog.form.id ? 'Edit Public Dataset' : 'Add Public Dataset'" :visible.sync="dsDialog.visible" width="520px" append-to-body>
            <el-form :model="dsDialog.form" label-position="top" size="small">
                <el-form-item label="Title *">
                    <el-input v-model="dsDialog.form.title" placeholder="Dataset title"></el-input>
                </el-form-item>
                <el-form-item v-if="!dsDialog.form.id" label="Source Workspace CSV File ID (optional — auto-copies dataset & dimensions)">
                    <el-input-number v-model="dsDialog.form.source_file_id" :min="0" style="width: 100%"></el-input-number>
                </el-form-item>
                <el-form-item label="Modality / Format">
                    <el-input v-model="dsDialog.form.format" placeholder="e.g. Mass Cytometry (CyTOF) · asinh5"></el-input>
                </el-form-item>
                <el-form-item label="Description">
                    <el-input v-model="dsDialog.form.description" type="textarea" :rows="3"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Rows">
                            <el-input-number v-model="dsDialog.form.rows" :min="6" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Columns">
                            <el-input-number v-model="dsDialog.form.columns" :min="6" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Source">
                            <el-input v-model="dsDialog.form.source"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Reference / DOI">
                            <el-input v-model="dsDialog.form.references"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="dsDialog.visible = false">Cancel</el-button>
                <el-button size="small" type="primary" :loading="dsDialog.saving" @click="submitSaveDataset">Save Dataset</el-button>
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
            adminUpdatePackages({
                action: "toggle",
                package_id: pkg.id,
                installed: Boolean(nextVal),
            })
                .then(() => {
                    pkg.installed = Boolean(nextVal);
                    this.$message.success((nextVal ? "Enabled " : "Disabled ") + pkg.label);
                    this.$emit("mutated");
                })
                .catch(() => {
                    this.fetchPackages();
                });
        },
        syncFromR: function () {
            this.syncingR = true;
            adminUpdatePackages({ action: "sync_from_r" })
                .then((res) => {
                    this.syncingR = false;
                    var d = res && res.data && res.data.data ? res.data.data : {};
                    this.$message.success(
                        "Synchronized packages with R analysis pool (" + (d.inserted || 0) + " added, " + (d.updated || 0) + " refreshed)."
                    );
                    this.fetchPackages();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.syncingR = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || "Package sync failed.";
                    this.$message.error(msg);
                });
        },
        fetchPublicDatasets: function () {
            this.dsLoading = true;
            adminFetchPublicDatasets()
                .then((res) => {
                    this.dsLoading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    this.publicDatasets = d && Array.isArray(d.items) ? d.items : [];
                })
                .catch(() => {
                    this.dsLoading = false;
                });
        },
        syncDefaultAtlas: function () {
            this.syncingDefaults = true;
            adminSyncDefaultPublicDatasets({ refresh_metadata: true })
                .then((res) => {
                    this.syncingDefaults = false;
                    var d = res && res.data && res.data.data ? res.data.data : {};
                    this.$message.success(
                        "Synced default benchmark atlas (" +
                            (d.inserted || 0) +
                            " added, " +
                            (d.updated || 0) +
                            " refreshed, " +
                            (d.archives_synced || 0) +
                            " archives provisioned)."
                    );
                    this.fetchPublicDatasets();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.syncingDefaults = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || "Could not sync default benchmark atlas.";
                    this.$message.error(msg);
                });
        },
        openDatasetDialog: function (row) {
            if (row) {
                this.dsDialog.form = {
                    id: row.id,
                    source_file_id: 0,
                    title: row.title || "",
                    format: row.format || "CSV (tabular)",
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
                    format: "CSV (tabular)",
                    description: "",
                    rows: 100,
                    columns: 25,
                    source: "PANDORA Instance",
                    references: "",
                };
            }
            this.dsDialog.visible = true;
        },
        submitSaveDataset: function () {
            this.dsDialog.saving = true;
            adminSavePublicDataset(this.dsDialog.form)
                .then(() => {
                    this.dsDialog.saving = false;
                    this.dsDialog.visible = false;
                    this.$message.success("Public dataset saved.");
                    this.fetchPublicDatasets();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.dsDialog.saving = false;
                    var msg = (err && err.response && err.response.data && err.response.data.message) || "Could not save dataset.";
                    this.$message.error(msg);
                });
        },
        confirmDeleteDataset: function (row) {
            this.$confirm('Remove "' + row.title + '" from the Public Datasets Catalog?', "Remove Dataset", { type: "warning" })
                .then(() => {
                    adminDeletePublicDataset({ id: row.id }).then(() => {
                        this.$message.success("Public dataset removed.");
                        this.fetchPublicDatasets();
                        this.$emit("mutated");
                    });
                })
                .catch(() => {});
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
