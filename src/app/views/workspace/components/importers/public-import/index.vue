<template>
    <div class="workspace-public-import">
        <el-button icon="el-icon-collection" size="small" type="primary" round v-waves :loading="datasetsLoading && !datasetsDialog" @click.prevent.stop="openCatalog">
            {{ $t("views.workspace.components.importers.public_import.button") }}
        </el-button>

        <el-dialog
            :visible.sync="datasetsDialog"
            :width="isMobile ? '96%' : 'min(1160px, 94vw)'"
            top="4vh"
            append-to-body
            :close-on-click-modal="false"
            custom-class="pandora-atlas-dialog"
        >
            <div slot="title" class="atlas-dialog-header">
                <div class="atlas-dialog-title-row">
                    <i class="el-icon-collection atlas-dialog-icon" aria-hidden="true"></i>
                    <div>
                        <h3 class="atlas-dialog-title">{{ $t("views.workspace.components.importers.public_import.dialog.atlas_title") }}</h3>
                        <p class="atlas-dialog-subtitle">
                            {{ $t("views.workspace.components.importers.public_import.dialog.atlas_subtitle") }}
                        </p>
                    </div>
                </div>
            </div>

            <!-- Modality / Workflow Category Filter Pills -->
            <div class="atlas-category-bar" role="tablist" :aria-label="$t('views.workspace.components.importers.public_import.dialog.categories_aria')">
                <button
                    v-for="cat in categoryTabs"
                    :key="cat.key"
                    type="button"
                    role="tab"
                    :aria-selected="filterQuery.category === cat.key ? 'true' : 'false'"
                    class="atlas-cat-pill"
                    :class="{ 'is-active': filterQuery.category === cat.key }"
                    @click="selectCategory(cat.key)"
                >
                    <span>{{ cat.label }}</span>
                    <span v-if="typeof categoryCounts[cat.key] === 'number'" class="atlas-cat-count">{{ categoryCounts[cat.key] }}</span>
                </button>
            </div>

            <!-- Search, Batch Import & Utility Toolbar -->
            <div class="atlas-toolbar">
                <div class="atlas-toolbar-left">
                    <el-input
                        class="atlas-search-input"
                        size="small"
                        clearable
                        prefix-icon="el-icon-search"
                        :placeholder="$t('views.workspace.components.importers.public_import.dialog.toolbar.search_placeholder')"
                        v-model="filterQuery.custom"
                        @clear="filterUpdate(1, 'page')"
                        @keyup.enter.native="filterUpdate(1, 'page')"
                    ></el-input>
                    <el-button size="small" type="primary" plain icon="el-icon-search" @click.prevent.stop="filterUpdate(1, 'page')">
                        {{ $t("views.workspace.components.importers.public_import.dialog.filters.buttons.search") }}
                    </el-button>
                    <el-button
                        v-if="filterQuery.custom || filterQuery.category !== 'all'"
                        size="small"
                        type="text"
                        @click.prevent.stop="resetFilters"
                    >
                        {{ $t("globals.common.reset") }}
                    </el-button>
                </div>
                <div class="atlas-toolbar-right">
                    <el-button
                        v-if="selectedRows.length > 0"
                        size="small"
                        type="success"
                        icon="el-icon-download"
                        :loading="importing"
                        @click.prevent.stop="importSelected"
                    >
                        {{ $t("views.workspace.components.importers.public_import.dialog.toolbar.import_selected", { count: selectedRows.length }) }}
                    </el-button>
                    <el-button size="small" icon="el-icon-document" plain @click.prevent.stop="exportData">
                        {{ $t("views.workspace.components.importers.public_import.dialog.toolbar.export_list") }}
                    </el-button>
                </div>
            </div>

            <!-- Responsive Catalog Table -->
            <div class="atlas-table-wrap">
                <el-table
                    :data="datasetsData"
                    size="small"
                    row-key="datasetID"
                    v-loading="datasetsLoading || importing"
                    :element-loading-text="importing ? $t('views.workspace.components.importers.public_import.dialog.loading.importing') : $t('views.workspace.components.importers.public_import.dialog.loading.catalog')"
                    ref="datasetGenularImport"
                    :empty-text="$t('views.workspace.components.importers.public_import.dialog.table.no_data')"
                    :default-sort="{ prop: 'datasetID', order: 'ascending' }"
                    @sort-change="sortDatasetResults"
                    @selection-change="handleSelectionChange"
                    @row-click="handleRowClick"
                    stripe
                    style="width: 100%"
                    class="atlas-table"
                >
                    <el-table-column type="selection" width="42" :reserve-selection="true" align="center"></el-table-column>

                    <el-table-column type="expand" width="36">
                        <template slot-scope="props">
                            <div class="atlas-expand-panel">
                                <!-- Quick-Start Recipe Cards -->
                                <div v-if="props.row.atlasMeta" class="atlas-recipe-grid">
                                    <div class="atlas-recipe-item">
                                        <span class="atlas-recipe-label">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.recommended_targets") }}</span>
                                        <div class="atlas-chip-row">
                                            <code
                                                v-for="(tgt, ti) in props.row.atlasMeta.recommended_targets || []"
                                                :key="'t_' + ti"
                                                class="atlas-code-chip"
                                            >{{ tgt }}</code>
                                            <span v-if="!(props.row.atlasMeta.recommended_targets && props.row.atlasMeta.recommended_targets.length)" class="atlas-muted">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.unsupervised_exploratory") }}</span>
                                        </div>
                                    </div>
                                    <div class="atlas-recipe-item">
                                        <span class="atlas-recipe-label">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.native_transforms") }}</span>
                                        <div class="atlas-chip-row">
                                            <span
                                                v-for="(tr, tri) in props.row.atlasMeta.recommended_transforms || []"
                                                :key="'tr_' + tri"
                                                class="atlas-pill is-transform"
                                            >{{ tr }}</span>
                                        </div>
                                    </div>
                                    <div v-if="props.row.atlasMeta.group_column" class="atlas-recipe-item">
                                        <span class="atlas-recipe-label">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.group_split_column") }}</span>
                                        <div class="atlas-chip-row">
                                            <code class="atlas-code-chip is-group">{{ props.row.atlasMeta.group_column }}</code>
                                        </div>
                                    </div>
                                    <div v-if="props.row.atlasMeta.paired_cohort_id" class="atlas-recipe-item">
                                        <span class="atlas-recipe-label">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.external_validation_pair") }}</span>
                                        <div>
                                            <el-button
                                                size="mini"
                                                type="primary"
                                                plain
                                                icon="el-icon-connection"
                                                @click.stop="importPair(props.row)"
                                            >
                                                {{ $t("views.workspace.components.importers.public_import.dialog.recipe.import_pair") }}
                                            </el-button>
                                        </div>
                                    </div>
                                </div>

                                <div class="atlas-meta-text">
                                    <p v-if="props.row.description" class="atlas-desc-full">{{ props.row.description }}</p>
                                    <div class="atlas-citation-bar">
                                        <span v-if="props.row.source"><strong>{{ $t("views.workspace.components.importers.public_import.dialog.recipe.source_label") }}</strong> {{ props.row.source }}</span>
                                        <span v-if="props.row.references"><strong>{{ $t("views.workspace.components.importers.public_import.dialog.recipe.reference_label") }}</strong> {{ props.row.references }}</span>
                                        <a
                                            v-if="props.row.atlasMeta && props.row.atlasMeta.doi"
                                            :href="formatDoiUrl(props.row.atlasMeta.doi)"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            class="atlas-doi-link"
                                            @click.stop
                                        >
                                            {{ $t("views.workspace.components.importers.public_import.dialog.recipe.doi_prefix", { doi: props.row.atlasMeta.doi }) }}
                                        </a>
                                        <span v-if="props.row.atlasMeta && props.row.atlasMeta.license" class="atlas-license-tag">
                                            {{ props.row.atlasMeta.license }}
                                        </span>
                                    </div>
                                </div>

                                <!-- Inline 5-Row CSV Preview -->
                                <div class="atlas-preview-section">
                                    <div class="atlas-preview-header">
                                        <span class="atlas-recipe-label">
                                            {{ previewColumns(props.row).length ? $t("views.workspace.components.importers.public_import.dialog.preview.heading_rows_cols", { rows: (props.row.example || []).length, shown: previewColumns(props.row).length, total: props.row.columns }) : $tc("views.workspace.components.importers.public_import.dialog.preview.heading_rows", (props.row.example || []).length, { rows: (props.row.example || []).length }) }}
                                        </span>
                                        <el-button
                                            size="mini"
                                            plain
                                            icon="el-icon-download"
                                            :loading="downloadingId === props.row.datasetID"
                                            @click.stop="downloadRawCsv(props.row)"
                                        >
                                            {{ $t("views.workspace.components.importers.public_import.dialog.preview.download_raw") }}
                                        </el-button>
                                    </div>
                                    <div v-if="previewColumns(props.row).length > 0" class="atlas-preview-scroll">
                                        <el-table :data="props.row.example" size="mini" border class="atlas-mini-table">
                                            <el-table-column
                                                v-for="(colItem, colIndex) in previewColumns(props.row)"
                                                :key="colItem + '_' + colIndex"
                                                :label="colItem"
                                                min-width="115"
                                                show-overflow-tooltip
                                            >
                                                <template slot-scope="cellScope">
                                                    <span>{{ formatPreviewVal(cellScope.row[colItem]) }}</span>
                                                </template>
                                            </el-table-column>
                                        </el-table>
                                    </div>
                                    <div v-else class="atlas-preview-empty">
                                        {{ $t("views.workspace.components.importers.public_import.dialog.preview.unavailable", { action: $t("views.workspace.components.importers.public_import.dialog.preview.download_raw") }) }}
                                    </div>
                                </div>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="title"
                        sortable="custom"
                        :sort-orders="['ascending', 'descending']"
                        :label="$t('views.workspace.components.importers.public_import.dialog.table.header.dataset_modality')"
                        min-width="320"
                    >
                        <template slot-scope="scope">
                            <div class="atlas-title-cell">
                                <div class="atlas-row-title">{{ scope.row.title }}</div>
                                <div class="atlas-badge-row">
                                    <span class="atlas-pill is-technique">{{ displayTechnique(scope.row) }}</span>
                                    <span
                                        v-for="(task, idx) in displayTasks(scope.row)"
                                        :key="'task_' + idx"
                                        class="atlas-pill"
                                        :class="taskPillClass(task)"
                                    >{{ task }}</span>
                                    <span
                                        v-for="(tr, tidx) in displayTransforms(scope.row)"
                                        :key="'trm_' + tidx"
                                        class="atlas-pill is-transform"
                                    >{{ tr }}</span>
                                    <el-tooltip
                                        v-if="scope.row.atlasMeta && scope.row.atlasMeta.group_column"
                                        :content="$t('views.workspace.components.importers.public_import.dialog.recipe.group_column_tooltip')"
                                        placement="top"
                                        :open-delay="120"
                                    >
                                        <span class="atlas-pill is-group">{{ $t("views.workspace.components.importers.public_import.dialog.recipe.group_column_badge") }}</span>
                                    </el-tooltip>
                                </div>
                                <div class="atlas-row-snippet">{{ truncateText(scope.row.description, 138) }}</div>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="rows"
                        sortable="custom"
                        :sort-orders="['ascending', 'descending']"
                        :label="$t('views.workspace.components.importers.public_import.dialog.table.header.dimensions')"
                        width="132"
                        align="center"
                    >
                        <template slot-scope="scope">
                            <div class="atlas-dims-primary">{{ formatInt(scope.row.rows) }} &times; {{ formatInt(scope.row.columns) }}</div>
                            <div class="atlas-dims-sub">{{ $t("views.workspace.components.importers.public_import.dialog.table.dimensions_unit") }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column
                        prop="sparsity"
                        sortable="custom"
                        :sort-orders="['ascending', 'descending']"
                        :label="$t('views.workspace.components.importers.public_import.dialog.table.header.missing')"
                        width="112"
                        align="center"
                    >
                        <template slot-scope="scope">
                            <span class="atlas-sparsity-badge" :class="sparsityClass(scope.row.sparsity)">
                                {{ formatSparsity(scope.row.sparsity) }}
                            </span>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.workspace.components.importers.public_import.dialog.table.header.actions')" width="196" align="right">
                        <template slot-scope="scope">
                            <div class="atlas-action-btns" @click.stop>
                                <el-tooltip
                                    :content="$t('views.workspace.components.importers.public_import.dialog.table.actions.inspect_tooltip')"
                                    placement="top"
                                    :open-delay="120"
                                >
                                    <el-button
                                        size="mini"
                                        plain
                                        class="atlas-icon-btn"
                                        icon="el-icon-view"
                                        :aria-label="$t('views.workspace.components.importers.public_import.dialog.table.actions.inspect_tooltip')"
                                        @click="toggleExpandRow(scope.row)"
                                    ></el-button>
                                </el-tooltip>
                                <el-tooltip
                                    :content="$t('views.workspace.components.importers.public_import.dialog.table.actions.download_tooltip')"
                                    placement="top"
                                    :open-delay="120"
                                >
                                    <el-button
                                        size="mini"
                                        plain
                                        class="atlas-icon-btn"
                                        icon="el-icon-download"
                                        :aria-label="$t('views.workspace.components.importers.public_import.dialog.table.actions.download_tooltip')"
                                        :loading="downloadingId === scope.row.datasetID"
                                        @click="downloadRawCsv(scope.row)"
                                    ></el-button>
                                </el-tooltip>
                                <el-button
                                    size="mini"
                                    type="success"
                                    class="atlas-import-btn"
                                    icon="el-icon-plus"
                                    :loading="importingId === scope.row.datasetID"
                                    @click="importDatasets([scope.row.datasetID], [scope.row.title])"
                                >{{ $t("views.workspace.components.importers.public_import.dialog.table.actions.import") }}</el-button>
                            </div>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <div class="atlas-footer-bar">
                <div class="atlas-footer-hint">
                    <template v-if="selectedRows.length > 0">
                        <span>
                            {{ $t(selectedRows.length === 1 ? "views.workspace.components.importers.public_import.dialog.footer.selected_one" : "views.workspace.components.importers.public_import.dialog.footer.selected_other", { count: selectedRows.length }) }}
                        </span>
                        &middot;
                        <el-button type="text" size="mini" @click="clearSelection">{{ $t("views.workspace.components.importers.public_import.dialog.footer.clear_selection") }}</el-button>
                    </template>
                    <template v-else>
                        {{ $t("views.workspace.components.importers.public_import.dialog.footer.tip") }}
                    </template>
                </div>
                <el-pagination
                    background
                    :small="isMobile"
                    @size-change="val => filterUpdate(val, 'limit')"
                    @current-change="val => filterUpdate(val, 'page')"
                    :current-page.sync="filterQuery.page"
                    :page-sizes="[12, 25, 50]"
                    :page-size="filterQuery.limit"
                    :total="itemsTotal"
                    :layout="paginationLayout"
                ></el-pagination>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import waves from "@/directive/waves";
import {
    getPublicDatasets as ApiGetPublicDatasets,
    importPublicDatasets as ApiImportPublicDatasets,
    downloadPublicDataset as ApiDownloadPublicDataset,
} from "@/api/backend";
import { parseTime } from "@/filters";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "workspace-public-import",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    data: function () {
        return {
            datasetsData: [],
            datasetsDialog: false,
            datasetsLoading: false,
            importing: false,
            importingId: null,
            downloadingId: null,
            selectedRows: [],
            categoryCounts: {},
            filterQuery: {
                page: 1,
                limit: 12,
                sort_by: "id",
                sort: "+",
                custom: "",
                category: "all",
            },
            itemsTotal: 0,
        };
    },
    computed: {
        categoryTabs: function () {
            return [
                { key: "all", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.all") },
                { key: "vaccinology", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.vaccinology") },
                { key: "cytof_flow", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.cytof_flow") },
                { key: "proteomics", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.proteomics") },
                { key: "transcriptomics", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.transcriptomics") },
                { key: "metabolomics_microbiome", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.metabolomics_microbiome") },
                { key: "epigenetics_survival", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.epigenetics_survival") },
                { key: "multi_omics", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.multi_omics") },
                { key: "external_validation", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.external_validation") },
                { key: "tutorials", label: this.$t("views.workspace.components.importers.public_import.dialog.categories.tutorials") },
            ];
        },
    },
    methods: {
        openCatalog: function () {
            this.fetchDatasets();
        },
        selectCategory: function (catKey) {
            if (this.filterQuery.category === catKey) {
                return;
            }
            this.filterQuery.category = catKey;
            this.filterQuery.page = 1;
            this.fetchDatasets();
        },
        resetFilters: function () {
            this.filterQuery.category = "all";
            this.filterQuery.custom = "";
            this.filterQuery.page = 1;
            this.fetchDatasets();
        },
        handleSelectionChange: function (rows) {
            this.selectedRows = Array.isArray(rows) ? rows : [];
        },
        clearSelection: function () {
            if (this.$refs.datasetGenularImport) {
                this.$refs.datasetGenularImport.clearSelection();
            }
            this.selectedRows = [];
        },
        handleRowClick: function (row) {
            this.toggleExpandRow(row);
        },
        toggleExpandRow: function (row) {
            if (this.$refs.datasetGenularImport && row) {
                this.$refs.datasetGenularImport.toggleRowExpansion(row);
            }
        },
        importSelected: function () {
            if (!this.selectedRows.length) {
                return;
            }
            var ids = this.selectedRows.map(function (r) {
                return r.datasetID;
            });
            var titles = this.selectedRows.map(function (r) {
                return r.title;
            });
            this.importDatasets(ids, titles);
        },
        importPair: function (row) {
            if (!row || !row.atlasMeta || !row.atlasMeta.paired_cohort_id) {
                return;
            }
            var pairId = row.atlasMeta.paired_cohort_id;
            var pairLabel = row.atlasMeta.paired_cohort_label || this.$t("views.workspace.components.importers.public_import.dialog.messages.dataset_fallback", { id: pairId });
            this.importDatasets([row.datasetID, pairId], [row.title, pairLabel]);
        },
        importDatasets: function (datasetIDs, titles) {
            if (!Array.isArray(datasetIDs) || datasetIDs.length === 0) {
                return;
            }
            if (this.$config && this.$config.isDemoServer) {
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
                return;
            }
            var singleTitle = (titles && titles[0]) || this.$t("views.workspace.components.importers.public_import.dialog.messages.dataset_fallback", { id: datasetIDs[0] });
            var labelText = datasetIDs.length === 1
                ? this.$t("views.workspace.components.importers.public_import.dialog.messages.confirm_single", { title: singleTitle })
                : this.$t("views.workspace.components.importers.public_import.dialog.messages.confirm_multiple", { count: datasetIDs.length });

            var self = this;
            this.$confirm(labelText, this.$t("views.workspace.components.importers.public_import.dialog.messages.confirm_title"), {
                confirmButtonText: this.$t("views.workspace.components.importers.public_import.dialog.table.actions.import"),
                cancelButtonText: this.$t("globals.buttons.cancel"),
                type: "info",
            })
                .then(function () {
                    self.importing = true;
                    self.importingId = datasetIDs.length === 1 ? datasetIDs[0] : null;
                    ApiImportPublicDatasets({ datasetIDs: datasetIDs })
                        .then(function (response) {
                            self.importing = false;
                            self.importingId = null;
                            if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                                var okCount = 0;
                                var failCount = 0;
                                response.data.message.forEach(function (item) {
                                    if (item.status === true) {
                                        okCount++;
                                    } else {
                                        failCount++;
                                    }
                                });
                                if (okCount === 1 && failCount === 0) {
                                    var first = response.data.message[0];
                                    var firstTitle = first.title || self.$t("views.workspace.components.importers.public_import.dialog.messages.dataset_fallback", { id: first.datasetID });
                                    if (first.rows && first.columns) {
                                        self.$message.success(self.$t("views.workspace.components.importers.public_import.dialog.messages.imported_single_dims", { title: firstTitle, rows: first.rows, cols: first.columns }));
                                    } else {
                                        self.$message.success(self.$t("views.workspace.components.importers.public_import.dialog.messages.imported_single", { title: firstTitle }));
                                    }
                                } else if (okCount > 0 && failCount === 0) {
                                    self.$message.success(self.$t("views.workspace.components.importers.public_import.dialog.messages.imported_multiple", { count: okCount }));
                                } else {
                                    self.$message.warning(self.$t("views.workspace.components.importers.public_import.dialog.messages.imported_partial", { ok: okCount, failed: failCount }));
                                }
                                if (datasetIDs.length > 1) {
                                    self.clearSelection();
                                }
                                self.$emit("refresh-items");
                            } else {
                                self.$message.error(self.$t("views.workspace.components.importers.public_import.dialog.messages.import_failed"));
                            }
                        })
                        .catch(function (error) {
                            self.importing = false;
                            self.importingId = null;
                            self.$message.error(self.$t("globals.errors.request_general"));
                            console.error("importPublicDatasets failed:", error);
                        });
                })
                .catch(function () {});
        },
        downloadRawCsv: function (row) {
            if (!row || !row.datasetID) {
                return;
            }
            this.downloadingId = row.datasetID;
            var self = this;
            ApiDownloadPublicDataset(row.datasetID)
                .then(function (response) {
                    self.downloadingId = null;
                    var blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
                    var url = window.URL.createObjectURL(blob);
                    var link = document.createElement("a");
                    var safeName = String(row.title || ("dataset_" + row.datasetID))
                        .replace(/[^A-Za-z0-9._-]+/g, "_")
                        .replace(/^_+|_+$/g, "")
                        .slice(0, 80);
                    link.href = url;
                    link.setAttribute("download", (safeName || ("dataset_" + row.datasetID)) + ".csv");
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                })
                .catch(function (error) {
                    self.downloadingId = null;
                    self.$message.error(self.$t("views.workspace.components.importers.public_import.dialog.messages.download_failed"));
                    console.error("downloadPublicDataset failed:", error);
                });
        },
        filterUpdate: function (value, updateType) {
            if (typeof this.filterQuery[updateType] !== "undefined") {
                this.filterQuery[updateType] = value;
                if (updateType === "limit") {
                    this.filterQuery.page = 1;
                }
                this.fetchDatasets();
            }
        },
        sortDatasetResults: function (sortEvent) {
            var prop = sortEvent ? sortEvent.prop : null;
            var order = sortEvent ? sortEvent.order : null;
            var sortColumn = "id";
            if (prop && prop !== "datasetID") {
                sortColumn = prop;
            }
            var sortOrdering = order === "descending" ? "-" : "+";
            if (this.filterQuery.sort_by !== sortColumn || this.filterQuery.sort !== sortOrdering) {
                this.filterQuery.sort_by = sortColumn;
                this.filterQuery.sort = sortOrdering;
                this.fetchDatasets();
            }
        },
        fetchDatasets: function () {
            this.datasetsLoading = true;
            var payload = {
                page: this.filterQuery.page,
                limit: this.filterQuery.limit,
                sort_by: this.filterQuery.sort_by,
                sort: this.filterQuery.sort,
                custom: this.filterQuery.custom || "",
                category: this.filterQuery.category === "all" ? "" : this.filterQuery.category,
            };
            ApiGetPublicDatasets(payload)
                .then((response) => {
                    if (response && response.data && response.data.success === true && response.data.message) {
                        this.datasetsData = Array.isArray(response.data.message.itemsList) ? response.data.message.itemsList : [];
                        this.itemsTotal = Number(response.data.message.itemsTotal) || 0;
                        if (response.data.message.categoryCounts && typeof response.data.message.categoryCounts === "object") {
                            this.categoryCounts = response.data.message.categoryCounts;
                        }
                    } else {
                        this.datasetsData = [];
                        this.itemsTotal = 0;
                    }
                    this.datasetsDialog = true;
                    this.datasetsLoading = false;
                })
                .catch((error) => {
                    console.error("Cannot get ApiGetPublicDatasets:", error);
                    this.$message.error(this.$t("globals.errors.request_general"));
                    this.datasetsLoading = false;
                });
        },
        previewColumns: function (row) {
            if (row && Array.isArray(row.example) && row.example.length > 0 && row.example[0] && typeof row.example[0] === "object") {
                return Object.keys(row.example[0]);
            }
            return [];
        },
        formatPreviewVal: function (val) {
            if (val === null || typeof val === "undefined" || val === "") {
                return this.$t("views.workspace.components.importers.public_import.dialog.preview.empty_value");
            }
            var s = String(val);
            return s.length > 24 ? s.slice(0, 22) + "..." : s;
        },
        displayTechnique: function (row) {
            if (row && row.atlasMeta && row.atlasMeta.technique) {
                return row.atlasMeta.technique;
            }
            var fmt = row && row.format ? String(row.format) : "CSV";
            return fmt.split("·")[0].trim();
        },
        displayTasks: function (row) {
            if (row && row.atlasMeta && Array.isArray(row.atlasMeta.ml_tasks)) {
                return row.atlasMeta.ml_tasks.slice(0, 3);
            }
            return [];
        },
        displayTransforms: function (row) {
            if (row && row.atlasMeta && Array.isArray(row.atlasMeta.recommended_transforms)) {
                return row.atlasMeta.recommended_transforms.slice(0, 2);
            }
            return [];
        },
        taskPillClass: function (task) {
            var t = String(task || "").toLowerCase();
            if (t.indexOf("classif") !== -1) {
                return "is-cls";
            }
            if (t.indexOf("regress") !== -1) {
                return "is-reg";
            }
            if (t.indexOf("surviv") !== -1) {
                return "is-surv";
            }
            if (t.indexOf("external") !== -1) {
                return "is-ext";
            }
            return "is-unsup";
        },
        sparsityClass: function (val) {
            var n = Number(val) || 0;
            if (n <= 5) {
                return "is-low";
            }
            if (n < 30) {
                return "is-med";
            }
            return "is-high";
        },
        formatSparsity: function (val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "0%";
            }
            return (n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)) + "%";
        },
        formatInt: function (val) {
            var n = Number(val) || 0;
            return n.toLocaleString();
        },
        truncateText: function (str, maxLen) {
            var s = String(str || "").trim();
            if (s.length <= maxLen) {
                return s;
            }
            return s.slice(0, maxLen).replace(/\s+\S*$/, "") + "...";
        },
        formatDoiUrl: function (doi) {
            var d = String(doi || "").trim();
            if (d.indexOf("http://") === 0 || d.indexOf("https://") === 0) {
                return d;
            }
            return "https://doi.org/" + d.replace(/^doi:\s*/i, "");
        },
        exportData: function () {
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    var tHeader = ["datasetID", "title", "format", "rows", "columns", "sparsity", "source", "references", "updated"];
                    var data = this.datasetsData.map(function (v) {
                        return tHeader.map(function (k) {
                            return k === "updated" ? parseTime(v[k]) : (v[k] || "");
                        });
                    });
                    excel.export_json_to_excel(tHeader, data, "pandora-public-datasets-atlas");
                })
                .catch((error) => {
                    console.error("Failed to export public datasets:", error);
                    this.$message.error(this.$t("globals.errors.request_general"));
                });
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
.pandora-atlas-dialog {
    border-radius: 12px;
    overflow: hidden;

    .el-dialog__header {
        padding: 16px 20px 12px;
        border-bottom: 1px solid #e2e8f0;
        background: #f8fafc;
    }

    .el-dialog__body {
        padding: 14px 20px 18px;
    }

    .atlas-dialog-title-row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding-right: 26px;
    }

    .atlas-dialog-icon {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        background: #dbeafe;
        color: #1d4ed8;
        font-size: 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-top: 2px;
    }

    .atlas-dialog-title {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
    }

    .atlas-dialog-subtitle {
        margin: 3px 0 0;
        font-size: 12.5px;
        color: #475569;
        line-height: 1.4;
    }

    .atlas-category-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
    }

    .atlas-cat-pill {
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 999px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: all 0.14s ease;

        &:hover {
            border-color: #3b82f6;
            color: #1d4ed8;
            background: #eff6ff;
        }

        &.is-active {
            border-color: #1d4ed8;
            background: #1d4ed8;
            color: #ffffff;

            .atlas-cat-count {
                background: rgba(255, 255, 255, 0.22);
                color: #ffffff;
            }
        }
    }

    .atlas-cat-count {
        font-size: 10.5px;
        font-weight: 700;
        padding: 0 5px;
        border-radius: 999px;
        background: #f1f5f9;
        color: #475569;
        min-width: 18px;
        text-align: center;
    }

    .atlas-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 12px;
    }

    .atlas-toolbar-left,
    .atlas-toolbar-right {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
    }

    .atlas-search-input {
        width: 340px;
        max-width: 100%;
    }

    .atlas-table-wrap {
        width: 100%;
        overflow-x: auto;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
    }

    .atlas-table {
        .cell {
            word-break: normal;
            overflow-wrap: break-word;
        }
        th .cell {
            white-space: nowrap;
        }
        .el-table__row {
            cursor: pointer;
        }
    }

    .atlas-mini-table {
        th .cell {
            text-transform: none;
            white-space: nowrap;
            font-family: monospace;
            font-size: 11px;
        }
    }

    .atlas-title-cell {
        padding: 3px 0;
        word-break: normal;
        overflow-wrap: break-word;
    }

    .atlas-row-title {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.35;
        margin-bottom: 4px;
    }

    .atlas-badge-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 4px;
    }

    .atlas-pill {
        display: inline-block;
        padding: 1px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.5;
        white-space: nowrap;

        &.is-technique {
            background: #e2e8f0;
            color: #1e293b;
        }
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
        &.is-ext {
            background: #f3e8ff;
            color: #7e22ce;
        }
        &.is-unsup {
            background: #e0f2fe;
            color: #0369a1;
        }
        &.is-transform {
            background: #ecfeff;
            color: #0f766e;
            border: 1px solid #99f6e4;
        }
        &.is-group {
            background: #fff7ed;
            color: #c2410c;
            border: 1px solid #fed7aa;
        }
    }

    .atlas-row-snippet {
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.35;
    }

    .atlas-dims-primary {
        font-size: 12.5px;
        font-weight: 700;
        color: #1e293b;
        font-variant-numeric: tabular-nums;
    }

    .atlas-dims-sub {
        font-size: 10.5px;
        color: #94a3b8;
    }

    .atlas-sparsity-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;

        &.is-low {
            background: #ecfdf5;
            color: #047857;
        }
        &.is-med {
            background: #fffbeb;
            color: #b45309;
        }
        &.is-high {
            background: #fef2f2;
            color: #b91c1c;
        }
    }

    .atlas-action-btns {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        flex-wrap: nowrap;
        gap: 5px;
        white-space: nowrap;

        .el-button {
            margin-left: 0;
        }

        .atlas-icon-btn {
            padding: 7px 8px;
        }

        .atlas-import-btn {
            padding: 7px 10px;
        }
    }

    .atlas-expand-panel {
        padding: 12px 16px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
    }

    .atlas-recipe-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 14px 24px;
        padding-bottom: 10px;
        margin-bottom: 10px;
        border-bottom: 1px dashed #cbd5e1;
    }

    .atlas-recipe-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .atlas-recipe-label {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
    }

    .atlas-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        align-items: center;
    }

    .atlas-code-chip {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #0f172a;
        padding: 1px 6px;
        border-radius: 4px;
        font-size: 11px;
        font-family: monospace;

        &.is-group {
            border-color: #fdba74;
            color: #9a3412;
            background: #fff7ed;
        }
    }

    .atlas-desc-full {
        margin: 0 0 8px;
        font-size: 12.5px;
        color: #334155;
        line-height: 1.5;
    }

    .atlas-citation-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        font-size: 11.5px;
        color: #475569;
        margin-bottom: 12px;
    }

    .atlas-doi-link {
        color: #1d4ed8;
        font-weight: 600;
        text-decoration: underline;
    }

    .atlas-license-tag {
        background: #e2e8f0;
        color: #334155;
        padding: 1px 7px;
        border-radius: 4px;
        font-size: 10.5px;
        font-weight: 600;
    }

    .atlas-preview-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 6px;
    }

    .atlas-preview-scroll {
        width: 100%;
        overflow-x: auto;
    }

    .atlas-preview-empty {
        font-size: 12px;
        color: #64748b;
        padding: 10px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
    }

    .atlas-footer-bar {
        margin-top: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
    }

    .atlas-footer-hint {
        font-size: 12px;
        color: #64748b;
    }

    .atlas-muted {
        font-size: 11.5px;
        color: #94a3b8;
    }
}

@media (max-width: 767px) {
    .pandora-atlas-dialog {
        .el-dialog__header {
            padding: 12px 14px 10px;
        }
        .el-dialog__body {
            padding: 10px 12px 14px;
        }
        .atlas-search-input {
            width: 100%;
        }
        .atlas-toolbar-left,
        .atlas-toolbar-right {
            width: 100%;
        }
    }
}
</style>
