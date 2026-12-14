<template>
    <div class="variableImportanceTab-container">
        <div v-if="!isTabDisabled">
            <!-- 4-Card Quantitative Biomarker & Multi-Model Consensus KPI Strip -->
            <pandora-skeleton
                v-if="listLoading && varImpKpiCards.length === 0"
                variant="kpi"
                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading')"
            />
            <div v-else-if="varImpKpiCards.length > 0" class="varimp-kpi-strip" :class="{ 'pandora-stage-refreshing': listLoading }">
                <div
                    v-for="(card, kIdx) in varImpKpiCards"
                    :key="'vkpi-' + kIdx"
                    class="varimp-kpi-card"
                    :class="card.tone ? 'is-' + card.tone : ''"
                >
                    <div class="vkpi-eyebrow">{{ card.eyebrow }}</div>
                    <div class="vkpi-main">
                        <span class="vkpi-val" :title="card.value">{{ card.value }}</span>
                        <span v-if="card.badge" class="vkpi-badge">{{ card.badge }}</span>
                    </div>
                    <div class="vkpi-sub">{{ card.subtitle }}</div>
                </div>
            </div>

            <el-row :gutter="16" class="editing-split-row">
                <el-col :xs="24" :lg="10" class="varimp-table-col">
                    <div class="filter-and-tags-container">
                        <!-- Inline Form for filters -->
                        <el-form :inline="true" size="small" class="filter-form">
                            <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.class_label')" class="filter-select-item">
                                <el-select v-model="paginateVariableImpData.selectedOutcomeOptionsIDs" collapse-tags size="small" multiple :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.class_placeholder')" @change="handleOutcomeFilterChange">
                                    <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.outcome_option', { name: item.class_original })" :value="item.id">
                                    </el-option>
                                </el-select>
                            </el-form-item>
                            <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.order_label')" class="filter-select-item">
                                <el-select @change="handleTableFilter" class="filter-item" v-model="paginateVariableImpData.sort_by" size="small">
                                    <el-option v-for="item in tableSortOptions" :key="item.key" :label="item.label" :value="item.key"></el-option>
                                </el-select>
                            </el-form-item>
                            <el-form-item class="filter-inline-action">
                                <el-switch v-model="paginateVariableImpData.sort" @change="handleTableFilter" active-color="#13ce66" inactive-color="#ff4949" :active-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_asc')" :inactive-text="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_desc')"></el-switch>
                            </el-form-item>
                            <el-form-item
                                v-if="displayVariableImportance.length > 0 && selectedVariableImp.length === 0 && topFeatureSelectCount > 0"
                                class="filter-inline-action"
                            >
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.top_in_pdp_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        plain
                                        round
                                        icon="el-icon-data-line"
                                        class="filter-item explain-top-pdp-btn"
                                        @click="explainTopFeaturesInPdp(3)"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.top_in_pdp", { count: topFeatureSelectCount }) }}
                                    </el-button>
                                </help-tooltip>
                            </el-form-item>
                            <el-form-item class="filter-inline-action filter-export-item">
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.export_table_tooltip')" placement="top">
                                    <el-button size="mini" round class="filter-item" type="success" :loading="downloadLoading" v-waves icon="el-icon-download" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.export_table_tooltip')" @click="downloadTable"></el-button>
                                </help-tooltip>
                            </el-form-item>
                        </el-form>
                    </div>

                    <!-- Selected Features Counter & Tags (only rendered when features are checked) -->
                    <div v-if="selectedVariableImp.length > 0" class="selected-features-bar">
                        <div class="selected-features-meta">
                            <span
                                class="selected-count-pill"
                                :class="{ 'is-over-limit': selectedVariableImp.length > 25 }"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.count_for_dotplot", { count: selectedVariableImp.length }) }}
                            </span>
                            <div class="selected-features-actions">
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.plot_pdp_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        plain
                                        round
                                        icon="el-icon-data-line"
                                        class="explain-pdp-btn"
                                        @click="explainSelectedInPdp"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.plot_pdp") }}
                                    </el-button>
                                </help-tooltip>
                                <el-button
                                    type="text"
                                    size="mini"
                                    class="clear-features-btn"
                                    @click="clearSelectedFeatures"
                                >
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.clear") }}
                                </el-button>
                            </div>
                        </div>
                        <div class="feature-tag-container">
                            <el-tag
                                size="mini"
                                :key="feature.id"
                                v-for="feature in visibleSelectedFeatureTags"
                                :disable-transitions="true"
                                type="success"
                                closable
                                :title="feature.original"
                                @close="deselectVariableImp(feature)"
                            >
                                {{ feature.original | truncateString(18) }}
                            </el-tag>
                            <el-tag
                                v-if="hiddenSelectedFeatureCount > 0 && !showAllSelectedTags"
                                size="mini"
                                type="info"
                                effect="plain"
                                :disable-transitions="true"
                                class="more-selected-tags-pill is-clickable"
                                @click="showAllSelectedTags = true"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.more_tags", { count: hiddenSelectedFeatureCount }) }}
                            </el-tag>
                            <el-tag
                                v-else-if="hiddenSelectedFeatureCount > 0"
                                size="mini"
                                type="info"
                                effect="plain"
                                :disable-transitions="true"
                                class="more-selected-tags-pill"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.more_tags", { count: hiddenSelectedFeatureCount }) }}
                            </el-tag>
                            <el-button
                                v-if="showAllSelectedTags && selectedVariableImp.length > maxCollapsedSelectedTags"
                                type="text"
                                size="mini"
                                class="clear-features-btn"
                                @click="showAllSelectedTags = false"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.show_fewer_tags") }}
                            </el-button>
                        </div>
                    </div>

                    <div class="var-imp-table-wrap">
                        <pandora-skeleton
                            v-if="listLoading && displayVariableImportance.length === 0"
                            variant="table"
                            :rows="6"
                            :columns="5"
                            :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading')"
                        />
                        <template v-else>
                        <div v-if="listLoading && displayVariableImportance.length > 0" class="pandora-refresh-overlay" role="status" aria-live="polite">
                            <span class="pandora-refresh-pill">
                                <i class="el-icon-loading" aria-hidden="true"></i>
                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading") }}</span>
                            </span>
                        </div>
                        <el-table
                            ref="variableImpTable"
                            class="var-imp-table"
                            :class="{ 'pandora-stage-refreshing': listLoading && displayVariableImportance.length > 0 }"
                            :data="displayVariableImportance"
                            :row-class-name="tableVariableImpClass"
                            row-key="id"
                            @select-all="handleVarImpSelection"
                            @select="handleVarImpSelection"
                            style="width: 100%"
                            :size="isMobile ? 'mini' : 'small'"
                            border
                        >
                            <el-table-column type="selection" width="44" align="center" :fixed="isMobile ? false : true" reserve-selection></el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="74" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.model')" prop="model_internal_id" show-overflow-tooltip>
                                <template slot-scope="scope">
                                    <span class="cell-model-code">{{ scope.row.model_internal_id }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="88" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.outcome')" show-overflow-tooltip>
                                <template slot-scope="scope">
                                    <span>{{ scope.row.class_original ? scope.row.class_original : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.overall") }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column :fixed="isMobile ? false : true" min-width="106" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.feature')" prop="original">
                                <template slot-scope="scope">
                                    <help-tooltip
                                        :content="getFeatureScoreTooltip(scope.row)"
                                        placement="top"
                                        :inline="false"
                                        :max-width="320"
                                    >
                                        <span class="feature-name-ellipsis">{{ scope.row.original }}</span>
                                    </help-tooltip>
                                </template>
                            </el-table-column>
                            <el-table-column min-width="74" align="center" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.rank')" prop="rank">
                                <template slot="header">
                                    <span class="vi-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.rank") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.rank_tooltip')" placement="top" :max-width="260"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">
                                    <span v-if="scope.row.rank !== undefined && scope.row.rank !== null && scope.row.rank !== ''">{{ scope.row.rank }}</span>
                                    <span v-else>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.not_available") }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column min-width="80" align="center" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.score')" prop="score_perc">
                                <template slot="header">
                                    <span class="vi-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.score") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.score_tooltip')" placement="top" :max-width="280"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">
                                    <span v-if="scope.row.score_perc !== undefined && scope.row.score_perc !== null && scope.row.score_perc !== ''">{{ scope.row.score_perc }}</span>
                                    <span v-else>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.not_available") }}</span>
                                </template>
                            </el-table-column>
                            <el-table-column width="68" align="center" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.pdp')">
                                <template slot="header">
                                    <span class="vi-th-help">
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.pdp") }}</span>
                                        <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.pdp_tooltip')" placement="top" :max-width="280"></help-tooltip>
                                    </span>
                                </template>
                                <template slot-scope="scope">
                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.explain_row_tooltip')" placement="left">
                                        <el-button
                                            type="text"
                                            size="mini"
                                            icon="el-icon-data-line"
                                            class="row-explain-btn"
                                            :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.explain_row_aria', { feature: scope.row.original || scope.row.feature_name || $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.feature_fallback') })"
                                            @click.stop="explainSingleFeatureInPdp(scope.row)"
                                        ></el-button>
                                    </help-tooltip>
                                </template>
                            </el-table-column>
                        </el-table>
                        </template>
                        <div
                            v-if="paginateVariableImpData.total_items > paginateVariableImpData.page_size"
                            class="pagination-container"
                        >
                            <el-pagination
                                background
                                :small="isMobile"
                                @size-change="handlePaginationPageSizeChange"
                                @current-change="handlePaginationPageChange"
                                :current-page.sync="paginateVariableImpData.page"
                                :page-sizes="[10, 20, 30, 50]"
                                :page-size="paginateVariableImpData.page_size"
                                :layout="compactPaginationLayout"
                                :total="paginateVariableImpData.total_items"
                            ></el-pagination>
                        </div>
                    </div>
                </el-col>
                <el-col :xs="24" :lg="14" class="varimp-chart-col">
                    <pandora-skeleton
                        v-if="listLoading && displayVariableImportance.length === 0 && !consensusResult && !consensusLoading"
                        variant="chart"
                        :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading')"
                    />
                    <div v-else-if="displayVariableImportance.length > 0 || consensusResult || consensusLoading">
                        <!-- Full-Visibility Responsive 6-Mode Pill Bar + Inline Consensus Settings Popover -->
                        <div class="varimp-mode-bar">
                            <div class="varimp-mode-pills" role="tablist" :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.tablist_aria')">
                                <help-tooltip
                                    v-for="mTab in chartModeOptions"
                                    :key="mTab.key"
                                    :content="mTab.tooltip"
                                    placement="top"
                                    :max-width="290"
                                >
                                    <button
                                        type="button"
                                        role="tab"
                                        :aria-selected="activeChartTab === mTab.key ? 'true' : 'false'"
                                        class="varimp-mode-pill"
                                        :class="{ 'is-active': activeChartTab === mTab.key }"
                                        @click="activeChartTab = mTab.key"
                                    >
                                        <i :class="mTab.icon" aria-hidden="true"></i>
                                        <span>{{ mTab.label }}</span>
                                    </button>
                                </help-tooltip>
                            </div>

                            <div v-if="isConsensusTabActive" class="varimp-consensus-popover-wrap">
                                <el-popover placement="bottom-end" width="330" trigger="click">
                                    <div class="consensus-popover-body">
                                        <div class="cpop-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.title") }}</div>
                                        <div class="cpop-row">
                                            <span class="cpop-label">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.top_k_limit") }}</span>
                                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.top_k_limit_tooltip')" placement="left" :max-width="260"></help-tooltip>
                                            </span>
                                            <el-input-number v-model="consensusForm.topKMax" :min="5" :max="50" size="mini" controls-position="right"></el-input-number>
                                        </div>
                                        <div class="cpop-row">
                                            <span class="cpop-label">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.cv_folds") }}</span>
                                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.cv_folds_tooltip')" placement="left" :max-width="260"></help-tooltip>
                                            </span>
                                            <el-input-number v-model="consensusForm.cvFolds" :min="3" :max="10" size="mini" controls-position="right"></el-input-number>
                                        </div>
                                        <div class="cpop-row">
                                            <span class="cpop-label">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.pareto_engine") }}</span>
                                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.pareto_engine_tooltip')" placement="left" :max-width="260"></help-tooltip>
                                            </span>
                                            <el-select v-model="consensusForm.paretoEngine" size="mini" style="width: 120px">
                                                <el-option :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.engine_auto')" value="auto"></el-option>
                                                <el-option label="ranger" value="ranger"></el-option>
                                                <el-option label="rf" value="rf"></el-option>
                                                <el-option label="glmnet" value="glmnet"></el-option>
                                            </el-select>
                                        </div>
                                        <div class="cpop-row">
                                            <span class="cpop-label">
                                                <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.min_btm_overlap") }}</span>
                                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.min_btm_overlap_tooltip')" placement="left" :max-width="260"></help-tooltip>
                                            </span>
                                            <el-input-number v-model="consensusForm.minModuleSize" :min="2" :max="15" size="mini" controls-position="right"></el-input-number>
                                        </div>
                                        <div class="cpop-actions">
                                            <el-button
                                                size="mini"
                                                type="primary"
                                                icon="el-icon-refresh"
                                                :loading="consensusLoading"
                                                @click="loadConsensus(true)"
                                            >
                                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.recompute") }}
                                            </el-button>
                                        </div>
                                    </div>
                                    <el-button slot="reference" size="mini" plain round icon="el-icon-setting">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.button") }}
                                    </el-button>
                                </el-popover>
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.refresh_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        plain
                                        round
                                        icon="el-icon-refresh"
                                        :loading="consensusLoading"
                                        :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.parameters.refresh_tooltip')"
                                        @click="loadConsensus(true)"
                                    ></el-button>
                                </help-tooltip>
                            </div>
                        </div>

                        <!-- Mode 1: Cohort Dotplot (Features across dataset) -->
                        <div v-if="activeChartTab === 'features_across_dataset'" key="vi-pane-dotplot">
                            <div v-if="selectedVariableImp.length > 0 && selectedVariableImp.length <= 25">
                                <var-imp-chart :selectedVariableImp="selectedVariableImp" :selectedOutcomeOptionsIDs="paginateVariableImpData.selectedOutcomeOptionsIDs"></var-imp-chart>
                            </div>
                            <div v-else-if="selectedVariableImp.length > 25" class="varimp-empty-prompt is-warning">
                                <div class="prompt-body">
                                    <i class="el-icon-warning-outline prompt-icon" aria-hidden="true"></i>
                                    <div class="prompt-copy">
                                        <div class="prompt-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.too_many_title", { count: selectedVariableImp.length }) }}</div>
                                        <div class="prompt-desc">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.too_many_desc") }}</div>
                                    </div>
                                </div>
                                <div class="prompt-actions">
                                    <el-button size="mini" type="primary" round @click="selectTopFeatures(5)">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.select_top", { count: topFeatureSelectCount }) }}
                                    </el-button>
                                    <el-button size="mini" plain round @click="clearSelectedFeatures">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.selection.clear") }}
                                    </el-button>
                                </div>
                            </div>
                            <div v-else class="varimp-empty-prompt">
                                <div class="prompt-body">
                                    <i class="el-icon-s-data prompt-icon" aria-hidden="true"></i>
                                    <div class="prompt-copy">
                                        <div class="prompt-title">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.empty_title") }}</div>
                                        <div class="prompt-desc">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.empty_desc") }}</div>
                                    </div>
                                </div>
                                <div class="prompt-actions">
                                    <el-button
                                        v-if="topFeatureSelectCount > 0"
                                        size="mini"
                                        type="primary"
                                        round
                                        icon="el-icon-magic-stick"
                                        @click="selectTopFeatures(5)"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.dotplot.select_top", { count: topFeatureSelectCount }) }}
                                    </el-button>
                                </div>
                            </div>
                        </div>

                        <!-- Mode 2: Normalized 0-100 Variable Importance Bars -->
                        <div v-else-if="activeChartTab === 'variable_importance_chart'" key="vi-pane-bars">
                            <div class="varimp-chart-toolbar">
                                <div class="toolbar-control">
                                    <span class="toolbar-label">{{ $t("views.apps.supervised_learning.exploration.varimp.top_n") }}:</span>
                                    <el-radio-group v-model="chartTopN" size="mini" @change="rebuildChartFromCache">
                                        <el-radio-button :label="10">10</el-radio-button>
                                        <el-radio-button :label="20">20</el-radio-button>
                                        <el-radio-button :label="25">25</el-radio-button>
                                        <el-radio-button :label="0">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.bars.all") }}</el-radio-button>
                                    </el-radio-group>
                                </div>
                                <div v-if="selectedModelsIDs.length > 1 || distinctChartModelCount > 1" class="toolbar-control">
                                    <span class="toolbar-label">{{ $t("views.apps.supervised_learning.exploration.varimp.group_by") }}:</span>
                                    <el-radio-group v-model="chartGroupBy" size="mini" @change="rebuildChartFromCache">
                                        <el-radio-button :label="'model'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.bars.group_model") }}</el-radio-button>
                                        <el-radio-button :label="'class'">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.bars.group_class") }}</el-radio-button>
                                    </el-radio-group>
                                </div>
                                <span v-if="totalChartFeatureCount > 0" class="toolbar-note">
                                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.bars.feature_count_note", { visible: visibleChartFeatureCount, total: totalChartFeatureCount }) }}
                                </span>
                            </div>
                            <div class="varimp-chart-surface">
                                <div v-if="chartLoading" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                    <span class="pandora-refresh-pill">
                                        <i class="el-icon-loading" aria-hidden="true"></i>
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_chart") }}</span>
                                    </span>
                                </div>
                                <pandora-skeleton
                                    v-if="chartLoading && visibleChartFeatureCount === 0"
                                    variant="chart"
                                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_chart')"
                                />
                                <category-stack
                                    v-else-if="visibleChartFeatureCount > 0"
                                    className="variable-importance-features-chart"
                                    :class="{ 'pandora-stage-refreshing': chartLoading }"
                                    :categoryStackData="categoryStackData"
                                    :exportFilename="'varImp_resample_' + selectedFeatureSetId"
                                    width="100%"
                                    :height="dynamicChartHeight"
                                ></category-stack>
                                <el-alert
                                    v-else-if="!chartLoading"
                                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.bars.no_scores')"
                                    type="info"
                                    show-icon
                                    :closable="false"
                                ></el-alert>
                            </div>
                        </div>

                        <!-- Mode 3: Cross-Model Biomarker x Model Concordance Heatmap -->
                        <div v-else-if="activeChartTab === 'crossModelHeatmap'" key="vi-pane-heatmap" class="varimp-consensus-stage">
                            <div v-if="consensusLoading" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                <span class="pandora-refresh-pill">
                                    <i class="el-icon-loading" aria-hidden="true"></i>
                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_consensus") }}</span>
                                </span>
                            </div>
                            <pandora-skeleton
                                v-if="consensusLoading && !(consensusResult && consensusResult.crossModelMatrix)"
                                variant="chart"
                                :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_consensus')"
                            />
                            <cross-model-heatmap
                                v-else-if="consensusResult && consensusResult.crossModelMatrix"
                                :class="{ 'pandora-stage-refreshing': consensusLoading }"
                                :matrix="consensusResult.crossModelMatrix"
                                :queue-id="effectiveQueueId"
                                :resample-id="selectedFeatureSetId"
                                @explain-feature="explainRemappedFeatureInPdp"
                            ></cross-model-heatmap>
                            <el-empty v-else-if="!consensusLoading" :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.heatmap_empty')"></el-empty>
                        </div>

                        <!-- Mode 4: Signed Multi-Model Consensus Leaderboard -->
                        <div v-else-if="activeChartTab === 'consensusLeaderboard'" key="vi-pane-consensus">
                            <div v-if="consensusError" class="consensus-error-box">
                                <el-alert :title="consensusError" type="error" show-icon :closable="false"></el-alert>
                            </div>
                            <div class="varimp-consensus-stage">
                                <div v-if="consensusLoading" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                    <span class="pandora-refresh-pill">
                                        <i class="el-icon-loading" aria-hidden="true"></i>
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_consensus") }}</span>
                                    </span>
                                </div>
                                <pandora-skeleton
                                    v-if="consensusLoading && !consensusResult"
                                    variant="table"
                                    :rows="6"
                                    :columns="6"
                                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_consensus')"
                                />
                                <div v-else-if="consensusResult" :class="{ 'pandora-stage-refreshing': consensusLoading }">
                                    <div class="consensus-table-actions">
                                        <el-input
                                            v-model="consensusSearch"
                                            size="mini"
                                            clearable
                                            prefix-icon="el-icon-search"
                                            :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.search_placeholder')"
                                            style="max-width: 240px;"
                                        ></el-input>
                                        <div class="consensus-action-btns">
                                            <el-tag v-if="excludedFlatModelsCount > 0" size="mini" type="warning" effect="plain">
                                                {{ $tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.flat_stump_excluded", excludedFlatModelsCount, { count: excludedFlatModelsCount }) }}
                                            </el-tag>
                                            <el-tag v-if="consensusCached" size="mini" type="info" effect="plain">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.cached") }}</el-tag>
                                            <el-button
                                                v-if="consensusResult.leaderboardCsvHash"
                                                size="mini"
                                                icon="el-icon-download"
                                                @click="downloadConsensusCsv"
                                            >
                                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.leaderboard_csv") }}
                                            </el-button>
                                        </div>
                                    </div>
                                    <el-table
                                        :data="pagedConsensusLeaderboard"
                                        size="mini"
                                        border
                                        stripe
                                        max-height="420"
                                        style="width: 100%;"
                                        @sort-change="handleConsensusSortChange"
                                    >
                                        <el-table-column prop="consensusRank" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.rank')" width="66" align="center" sortable="custom">
                                            <template slot-scope="scope">
                                                {{ scope.row.consensusRank != null ? scope.row.consensusRank : (scope.row.rank != null ? scope.row.rank : "-") }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="original" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.feature')" min-width="155" show-overflow-tooltip sortable="custom">
                                            <template slot-scope="scope">
                                                <span :title="scope.row.original && scope.row.feature && scope.row.original !== scope.row.feature ? (scope.row.original + ' (' + scope.row.feature + ')') : (scope.row.original || scope.row.feature)">
                                                    {{ scope.row.original || scope.row.feature || "-" }}
                                                </span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="consensusScore" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.consensus')" width="98" align="center" sortable="custom">
                                            <template slot-scope="scope">
                                                <strong>{{ formatConsensusNumber(scope.row.consensusScore, 2) }}</strong>
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="medianRank" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.median_rank')" width="92" align="center" sortable="custom">
                                            <template slot-scope="scope">
                                                {{ formatConsensusNumber(scope.row.medianRank, 1) }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="nModelsPresent" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.models')" width="84" align="center" sortable="custom">
                                            <template slot-scope="scope">
                                                {{ formatConsensusModelsCount(scope.row) }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="top20AgreementPct" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.stability_pct')" width="98" align="center" sortable="custom">
                                            <template slot-scope="scope">
                                                {{ formatConsensusStability(scope.row) }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column prop="direction" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.direction')" min-width="115" show-overflow-tooltip>
                                            <template slot-scope="scope">
                                                {{ scope.row.direction || scope.row.elevatedClass || "-" }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.effect_stat')" min-width="152" align="center" show-overflow-tooltip>
                                            <template slot-scope="scope">
                                                {{ formatConsensusEffect(scope.row) }}
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.bh_fdr_q')" width="92" align="center">
                                            <template slot-scope="scope">
                                                <el-tag
                                                    v-if="getConsensusRowQ(scope.row) !== null"
                                                    size="mini"
                                                    :type="Number(getConsensusRowQ(scope.row)) < 0.05 ? 'success' : 'info'"
                                                >
                                                    {{ formatConsensusPVal(getConsensusRowQ(scope.row)) }}
                                                </el-tag>
                                                <span v-else>-</span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column width="68" align="center" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.pdp')">
                                            <template slot="header">
                                                <span class="vi-th-help">
                                                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.columns.pdp") }}</span>
                                                    <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.pdp_tooltip')" placement="top" :max-width="280"></help-tooltip>
                                                </span>
                                            </template>
                                            <template slot-scope="scope">
                                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.explain_row_tooltip')" placement="left">
                                                    <el-button
                                                        type="text"
                                                        size="mini"
                                                        icon="el-icon-data-line"
                                                        class="row-explain-btn"
                                                        :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.explain_row_aria', { feature: scope.row.original || scope.row.feature || $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.feature_fallback') })"
                                                        @click.stop="explainRemappedFeatureInPdp(scope.row.feature || scope.row.original)"
                                                    ></el-button>
                                                </help-tooltip>
                                            </template>
                                        </el-table-column>
                                    </el-table>
                                    <div v-if="filteredConsensusLeaderboard.length > 25" class="pagination-container consensus-pagination">
                                        <el-pagination
                                            background
                                            small
                                            :current-page.sync="consensusPage"
                                            :page-size.sync="consensusPageSize"
                                            :page-sizes="[25, 50, 100]"
                                            :total="filteredConsensusLeaderboard.length"
                                            :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
                                            @size-change="handleConsensusPageSizeChange"
                                        ></el-pagination>
                                    </div>
                                </div>
                                <el-empty v-else-if="!consensusLoading" :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.consensus.empty')"></el-empty>
                            </div>
                        </div>

                        <!-- Mode 5: Pareto Sparse Signature Panel -->
                        <div v-else-if="activeChartTab === 'paretoPanel'" key="vi-pane-pareto">
                            <div v-if="consensusError" class="consensus-error-box">
                                <el-alert :title="consensusError" type="error" show-icon :closable="false"></el-alert>
                            </div>
                            <div class="varimp-consensus-stage">
                                <div v-if="consensusLoading && !(consensusResult && consensusResult.pareto)" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                    <span class="pandora-refresh-pill">
                                        <i class="el-icon-loading" aria-hidden="true"></i>
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_pareto") }}</span>
                                    </span>
                                </div>
                                <pandora-skeleton
                                    v-if="consensusLoading && !(consensusResult && consensusResult.pareto)"
                                    variant="chart"
                                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_pareto')"
                                />
                                <div v-else-if="consensusResult && consensusResult.pareto">
                                    <div class="pareto-summary-strip" :class="{ 'pandora-stage-refreshing': consensusLoading }">
                                        <el-tag size="small" type="success" effect="plain">
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.optimal_k", { value: consensusResult.pareto.optimalK1SE || "-" }) }}
                                        </el-tag>
                                        <el-tag size="small" type="info" effect="plain">
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.peak_k", { value: consensusResult.pareto.bestK || "-" }) }}
                                        </el-tag>
                                        <span v-if="paretoCurveChoices.length > 0" class="pareto-k-picker">
                                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.inspect_k") }}</span>
                                            <el-select v-model="selectedParetoK" size="mini" style="width: 110px;">
                                                <el-option
                                                    v-for="pt in paretoCurveChoices"
                                                    :key="'k-' + pt.k"
                                                    :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.k_option', { k: pt.k })"
                                                    :value="pt.k"
                                                ></el-option>
                                            </el-select>
                                        </span>
                                        <span v-if="activeParetoPoint" class="pareto-ci-readout">
                                            {{ activeParetoPoint.metricName || $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.metric_fallback") }}:
                                            <strong>{{ formatConsensusNumber(activeParetoPoint.metricMean, 3) }}</strong>
                                            <span v-if="activeParetoPoint.ciLabel"> ({{ activeParetoPoint.ciLabel }})</span>
                                            <span v-if="activeParetoPoint.secondaryName && activeParetoPoint.secondaryMean !== null">
                                                &middot; {{ activeParetoPoint.secondaryName }}: {{ formatConsensusNumber(activeParetoPoint.secondaryMean, 3) }}
                                            </span>
                                        </span>
                                        <el-button
                                            type="primary"
                                            size="mini"
                                            icon="el-icon-right"
                                            :disabled="activeParetoPanelFeatures.length === 0"
                                            @click="handoffPanelToSimon"
                                        >
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.train_simon", { count: activeParetoPanelFeatures.length }) }}
                                        </el-button>
                                    </div>
                                    <div v-if="activeParetoPanelDisplayItems.length > 0" class="pareto-feature-chips">
                                        <el-tag
                                            v-for="featItem in activeParetoPanelDisplayItems"
                                            :key="'pf-' + featItem.remapped"
                                            size="mini"
                                            effect="plain"
                                            :title="featItem.label !== featItem.remapped ? (featItem.label + ' (' + featItem.remapped + ')') : featItem.label"
                                        >
                                            {{ featItem.label }}
                                        </el-tag>
                                    </div>
                                    <plot-viewer
                                        v-if="paretoPlotUrl || paretoSvgHash || paretoSvgRaw"
                                        :src="paretoPlotUrl"
                                        :svg-hash="paretoSvgHash"
                                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.plot_title')"
                                        :filename="'pareto_panel_r' + selectedFeatureSetId"
                                        :loading="consensusLoading"
                                        :show-svg-download="Boolean(paretoSvgHash || paretoSvgRaw)"
                                        :resolve-svg="resolveParetoSvg"
                                        :cached="consensusCached"
                                        :cached-at="consensusCachedAt"
                                        compact
                                        @rerender="loadConsensus(true)"
                                        @download-svg="downloadSvgRaw(paretoSvgHash || paretoSvgRaw, 'pareto_panel_r' + selectedFeatureSetId)"
                                    ></plot-viewer>
                                </div>
                                <el-empty v-else-if="!consensusLoading" :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.empty')"></el-empty>
                            </div>
                        </div>

                        <!-- Mode 6: Blood Transcription Module (BTM) Enrichment -->
                        <div v-else-if="activeChartTab === 'btmEnrichment'" key="vi-pane-btm">
                            <div v-if="consensusError" class="consensus-error-box">
                                <el-alert :title="consensusError" type="error" show-icon :closable="false"></el-alert>
                            </div>
                            <div class="varimp-consensus-stage">
                                <div v-if="consensusLoading && !(consensusResult && consensusResult.btmEnrichment)" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                    <span class="pandora-refresh-pill">
                                        <i class="el-icon-loading" aria-hidden="true"></i>
                                        <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_btm") }}</span>
                                    </span>
                                </div>
                                <pandora-skeleton
                                    v-if="consensusLoading && !(consensusResult && consensusResult.btmEnrichment)"
                                    variant="table"
                                    :rows="5"
                                    :columns="5"
                                    :aria-label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.loading_btm')"
                                />
                                <div v-else-if="consensusResult && consensusResult.btmEnrichment">
                                    <el-alert
                                        v-if="consensusResult.btmEnrichment.status !== 'ok'"
                                        type="info"
                                        :title="btmUnavailableTitle"
                                        :description="consensusResult.btmEnrichment.statusNote || $t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.fallback_note')"
                                        show-icon
                                        :closable="false"
                                    ></el-alert>
                                    <template v-else>
                                        <div class="btm-summary-pills">
                                            <el-tag size="small" type="success" effect="plain">
                                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.matched_genes", { matched: consensusResult.btmEnrichment.matchedFeaturesCount, total: consensusResult.btmEnrichment.totalFeatures }) }}
                                            </el-tag>
                                            <el-tag size="small" type="info" effect="plain">
                                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.target_set_size", { size: consensusResult.btmEnrichment.targetSetSize }) }}
                                            </el-tag>
                                        </div>
                                        <el-table
                                            :data="btmModulesRows"
                                            :class="{ 'pandora-stage-refreshing': consensusLoading }"
                                            size="mini"
                                            border
                                            stripe
                                            max-height="320"
                                            style="width: 100%; margin-bottom: 12px;"
                                        >
                                            <el-table-column prop="moduleId" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.columns.id')" width="90"></el-table-column>
                                            <el-table-column prop="moduleName" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.columns.module')" min-width="180"></el-table-column>
                                            <el-table-column prop="overlapCount" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.columns.overlap')" width="80" align="center"></el-table-column>
                                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.columns.ora_q')" width="95" align="center">
                                                <template slot-scope="scope">
                                                    {{ formatConsensusPVal(scope.row.oraFDR != null ? scope.row.oraFDR : (scope.row.oraQValue != null ? scope.row.oraQValue : scope.row.oraPValue)) }}
                                                </template>
                                            </el-table-column>
                                            <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.columns.wilcox_q')" width="95" align="center">
                                                <template slot-scope="scope">
                                                    {{ formatConsensusPVal(scope.row.wilcoxFDR != null ? scope.row.wilcoxFDR : (scope.row.wilcoxonQValue != null ? scope.row.wilcoxonQValue : (scope.row.wilcoxPValue != null ? scope.row.wilcoxPValue : scope.row.wilcoxonPValue))) }}
                                                </template>
                                            </el-table-column>
                                        </el-table>
                                        <plot-viewer
                                            v-if="btmPlotUrl || btmSvgHash || btmSvgRaw"
                                            :src="btmPlotUrl"
                                            :svg-hash="btmSvgHash"
                                            :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.plot_title')"
                                            :filename="'btm_enrichment_r' + selectedFeatureSetId"
                                            :loading="consensusLoading"
                                            :show-svg-download="Boolean(btmSvgHash || btmSvgRaw)"
                                            :resolve-svg="resolveBtmSvg"
                                            :cached="consensusCached"
                                            :cached-at="consensusCachedAt"
                                            compact
                                            @rerender="loadConsensus(true)"
                                            @download-svg="downloadSvgRaw(btmSvgHash || btmSvgRaw, 'btm_enrichment_r' + selectedFeatureSetId)"
                                        ></plot-viewer>
                                    </template>
                                </div>
                                <el-empty v-else-if="!consensusLoading" :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.empty')"></el-empty>
                            </div>
                        </div>
                    </div>
                </el-col>
            </el-row>
        </div>
        <!-- ELSE if Tab is DISABLED -->
        <div v-else>
            <el-alert :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.alert.disabled_title')" :description="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.alert.disabled_description')" type="warning" style="margin-top: 12px" show-icon :closable="false"></el-alert>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { getVariableImportance } from "@/api/backend";
import { fetchVariableImportanceConsensus, downloadSavedObject } from "@/api/plots";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce, normalizeArray } from "@/utils/helpers";
import { parseTime } from "@/filters";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";
import { deleteCachedPlotResponse, withPlotCache } from "@/utils/plotCache";
import { createBlobRegistry, downloadPlotSvgAsset, makePlotSvgResolver, resolvePlotMediaSlot } from "@/utils/plotMedia";
import { updateExplorationStage } from "@/utils/closedLoopSession";

import varImpChart from "./charts/varImpChart";
import CrossModelHeatmap from "./components/CrossModelHeatmap";
import categoryStack from "@/components/Charts/categoryStack";
import PlotViewer from "@/components/PlotViewer";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";
var VALID_CHART_TABS = [
    "variable_importance_chart",
    "crossModelHeatmap",
    "features_across_dataset",
    "consensusLeaderboard",
    "paretoPanel",
    "btmEnrichment"
];
var VALID_CHART_TOP_N = [10, 20, 25, 0];
var VALID_CHART_GROUP_BY = ["class", "model"];
var VALID_PAGE_SIZES = [10, 20, 30, 50];
var VALID_SORT_BY = ["feature_name", "rank", "score_perc", "model_internal_id", "class_original"];
var MAX_PERSISTED_FEATURES = 25;

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function arraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function(v) {
            return String(v);
        })
        .join(",");
}

function toCompactFeatureSnapshot(entry) {
    if (!entry || typeof entry !== "object") {
        return null;
    }
    if (typeof entry.id === "undefined" && !entry.feature_name && !entry.original) {
        return null;
    }
    return {
        id: entry.id,
        feature_name: entry.feature_name || entry.original || "",
        original: entry.original || entry.feature_name || "",
        model_id: entry.model_id,
        model_internal_id: entry.model_internal_id || "",
        drm_id: entry.drm_id,
        class_original: entry.class_original || "",
        score_perc: entry.score_perc,
        rank: entry.rank
    };
}

var EMPTY_CHART_DATA = Object.freeze({
    yAxis: { type: "category", data: [] },
    series: [],
    breakdownByFeature: {},
    groupBy: "class"
});

export default {
    name: "variableImportanceTab",
    mixins: [responsiveMixin],
    directives: {
        waves
    },
    components: { varImpChart, categoryStack, PlotViewer, CrossModelHeatmap },
    props: {
        columnName: {
            type: String,
            default: ""
        },
        isTabDisabled: {
            type: Boolean,
            default: true
        },
        isActive: {
            type: Boolean,
            default: true
        },
        jobDetailsData: {
            type: Object,
            default: function() {
                return {};
            }
        },
        outcomeMode: {
            type: String,
            default: "classification"
        }
    },
    data() {
        return {
            activeChartTab: "variable_importance_chart",
            listLoading: false,
            chartLoading: false,
            selectedVariableImp: [],
            showAllSelectedTags: false,
            maxCollapsedSelectedTags: 12,
            maxExpandedSelectedTags: 50,

            chartTopN: 20,
            chartGroupBy: "model",
            totalChartFeatureCount: 0,
            visibleChartFeatureCount: 0,
            distinctChartModelCount: 0,
            categoryStackData: EMPTY_CHART_DATA,

            consensusForm: {
                topKMax: 25,
                cvFolds: 5,
                paretoEngine: "auto",
                minModuleSize: 3
            },
            consensusLoading: false,
            consensusError: "",
            consensusResult: null,
            consensusCached: false,
            consensusCachedAt: 0,
            consensusLoadedSig: "",
            consensusSearch: "",
            consensusPage: 1,
            consensusPageSize: 25,
            consensusSortProp: "",
            consensusSortOrder: "",
            selectedParetoK: null,
            paretoPlotUrl: "",
            paretoSvgHash: "",
            paretoSvgRaw: "",
            btmPlotUrl: "",
            btmSvgHash: "",
            btmSvgRaw: "",

            paginateVariableImpData: {
                page: 1,
                page_size: 20,
                sort: false,
                sort_by: "score_perc",
                total_items: 0,
                selectedOutcomeOptionsIDs: []
            },
            downloadLoading: false
        };
    },
    computed: {
        tableSortOptions: function() {
            return [
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_options.feature_name"),
                    key: "feature_name"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_options.rank"),
                    key: "rank"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_options.score_perc"),
                    key: "score_perc"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_options.model_internal_id"),
                    key: "model_internal_id"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.filters.sort_options.class_original"),
                    key: "class_original"
                }
            ];
        },
        topFeatureSelectCount() {
            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var seen = Object.create(null);
            var count = 0;
            for (var i = 0; i < rows.length; i++) {
                var entry = rows[i];
                if (!entry) {
                    continue;
                }
                var key = entry.feature_name || entry.original || String(entry.id);
                if (!seen[key]) {
                    seen[key] = true;
                    count += 1;
                    if (count >= 3) {
                        return 3;
                    }
                }
            }
            return count;
        },
        dynamicChartHeight() {
            var count = this.visibleChartFeatureCount || 0;
            var px = Math.max(260, Math.min(860, count * 30 + 100));
            return px + "px";
        },
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.selectedQueueID) || 0;
        },
        selectedQueueID: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedQueueID;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedQueueID", value);
            }
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            }
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            }
        },
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            }
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            }
        },
        displayVariableImportance: {
            get() {
                return this.$store.getters.pandoraExplorationDisplayVariableImportance;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDisplayVariableImportance", value);
            }
        },
        isConsensusTabActive() {
            return (
                this.activeChartTab === "crossModelHeatmap" ||
                this.activeChartTab === "consensusLeaderboard" ||
                this.activeChartTab === "paretoPanel" ||
                this.activeChartTab === "btmEnrichment"
            );
        },
        chartModeOptions: function() {
            return [
                {
                    key: "variable_importance_chart",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.importance_bars"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.importance_bars_tooltip"),
                    icon: "el-icon-s-data"
                },
                {
                    key: "crossModelHeatmap",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.model_heatmap"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.model_heatmap_tooltip"),
                    icon: "el-icon-menu"
                },
                {
                    key: "features_across_dataset",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.cohort_dotplot"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.cohort_dotplot_tooltip"),
                    icon: "el-icon-aim"
                },
                {
                    key: "consensusLeaderboard",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.consensus_table"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.consensus_table_tooltip"),
                    icon: "el-icon-trophy"
                },
                {
                    key: "paretoPanel",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.pareto_panel"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.pareto_panel_tooltip"),
                    icon: "el-icon-data-line"
                },
                {
                    key: "btmEnrichment",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.btm_modules"),
                    tooltip: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.modes.btm_modules_tooltip"),
                    icon: "el-icon-connection"
                }
            ];
        },
        excludedFlatModelsCount() {
            if (!this.consensusResult || !Array.isArray(this.consensusResult.excludedFlatModels)) {
                return 0;
            }
            return this.consensusResult.excludedFlatModels.length;
        },
        varImpKpiCards() {
            var lb = this.consensusLeaderboardRows || [];
            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            if (lb.length === 0 && rows.length === 0) {
                return [];
            }

            var cards = [];
            var topRow = lb.length > 0 ? lb[0] : null;
            if (topRow) {
                var effStr = this.formatConsensusEffect(topRow);
                cards.push({
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.top_consensus_eyebrow"),
                    value: String(topRow.original || topRow.feature || "-"),
                    badge: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.score_badge", { score: this.formatConsensusNumber(topRow.consensusScore, 1) }),
                    subtitle: (topRow.direction || topRow.elevatedClass || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.top_ranked_fallback")) + (effStr && effStr !== "-" ? " | " + effStr : ""),
                    tone: "primary"
                });
            } else {
                var r0 = rows[0];
                var r0Model = String((r0 && r0.model_internal_id) || "-");
                cards.push({
                    eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.top_ranked_eyebrow"),
                    value: String((r0 && (r0.original || r0.feature_name)) || "-"),
                    badge: r0 && r0.score_perc != null ? Number(r0.score_perc).toFixed(1) : "",
                    subtitle: this.consensusLoading
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.model_subtitle_computing", { model: r0Model })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.model_subtitle", { model: r0Model }),
                    tone: "primary"
                });
            }

            var cRes = this.consensusResult;
            var matrixModels = cRes && cRes.crossModelMatrix && Array.isArray(cRes.crossModelMatrix.models)
                ? cRes.crossModelMatrix.models.length
                : 0;
            var nFlat = this.excludedFlatModelsCount;
            var nActiveModels = topRow && Number(topRow.totalModels) > 0
                ? Number(topRow.totalModels)
                : (cRes && Number(cRes.modelsEvaluated) > 0 ? Number(cRes.modelsEvaluated) : Math.max(0, matrixModels - nFlat));
            var nSelected = normalizeArray(this.selectedModelsIDs).length;
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.concordance_eyebrow"),
                value: nActiveModels > 0
                    ? this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.active_models", nActiveModels, { count: nActiveModels })
                    : this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.models_count", nSelected, { count: nSelected }),
                badge: nFlat > 0
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.flat_excluded_badge", { count: nFlat })
                    : (topRow ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.top20_badge", { pct: this.formatConsensusStability(topRow) }) : ""),
                subtitle: topRow
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.concordance_subtitle", { models: this.formatConsensusModelsCount(topRow), rank: this.formatConsensusNumber(topRow.medianRank, 1) })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.concordance_evaluating"),
                tone: nActiveModels >= 2 ? "emerald" : "neutral"
            });

            var pareto = cRes && cRes.pareto ? cRes.pareto : null;
            var optK = pareto ? (pareto.optimalK1SE || pareto.bestK || null) : null;
            var optPt = null;
            if (optK && this.paretoCurveChoices.length > 0) {
                for (var pIdx = 0; pIdx < this.paretoCurveChoices.length; pIdx++) {
                    if (this.paretoCurveChoices[pIdx].k === Number(optK)) {
                        optPt = this.paretoCurveChoices[pIdx];
                        break;
                    }
                }
            }
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.pareto_eyebrow"),
                value: optK
                    ? this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.pareto_features", Number(optK), { count: String(optK) })
                    : (this.consensusLoading
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.evaluating")
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.pending")),
                badge: optPt && optPt.metricMean != null && !isNaN(Number(optPt.metricMean))
                    ? (optPt.metricName || "CV") + " " + Number(optPt.metricMean).toFixed(3)
                    : "",
                subtitle: optPt && optPt.ciLabel
                    ? optPt.ciLabel
                    : (pareto && pareto.bestK
                        ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.peak_cv_subtitle", { k: String(pareto.bestK) })
                        : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.parsimony_subtitle")),
                tone: "indigo"
            });

            var sig05 = 0;
            var sig10 = 0;
            var minQ = null;
            for (var qIdx = 0; qIdx < lb.length; qIdx++) {
                var qv = this.getConsensusRowQ(lb[qIdx]);
                if (qv !== null && !isNaN(Number(qv))) {
                    var qNum = Number(qv);
                    if (minQ === null || qNum < minQ) {
                        minQ = qNum;
                    }
                    if (qNum < 0.05) {
                        sig05 += 1;
                    }
                    if (qNum < 0.10) {
                        sig10 += 1;
                    }
                }
            }
            var totalFeat = cRes && Number(cRes.totalFeatures) > 0
                ? Number(cRes.totalFeatures)
                : (lb.length || Number(this.totalChartFeatureCount) || Number(this.paginateVariableImpData.total_items) || rows.length);
            var btmOk = cRes && cRes.btmEnrichment && cRes.btmEnrichment.status === "ok" && this.btmModulesRows.length > 0;
            cards.push({
                eyebrow: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.fdr_eyebrow"),
                value: lb.length > 0
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.fdr_sig_value", { sig: sig05, total: totalFeat })
                    : this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.features_count", totalFeat, { count: totalFeat }),
                badge: sig10 > sig05
                    ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.fdr_q10_badge", { count: sig10 })
                    : (minQ !== null ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.fdr_min_q_badge", { value: this.formatConsensusPVal(minQ) }) : ""),
                subtitle: btmOk
                    ? this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.btm_enriched_subtitle", this.btmModulesRows.length, { count: this.btmModulesRows.length })
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.kpi.fdr_subtitle"),
                tone: sig05 > 0 ? "amber" : "neutral"
            });

            return cards;
        },
        consensusLeaderboardRows() {
            if (!this.consensusResult) {
                return [];
            }
            return normalizeArray(this.consensusResult.leaderboard);
        },
        visibleSelectedFeatureTags: function () {
            var list = Array.isArray(this.selectedVariableImp) ? this.selectedVariableImp : [];
            var cap = this.showAllSelectedTags ? this.maxExpandedSelectedTags : this.maxCollapsedSelectedTags;
            return list.length > cap ? list.slice(0, cap) : list;
        },
        hiddenSelectedFeatureCount: function () {
            var list = Array.isArray(this.selectedVariableImp) ? this.selectedVariableImp : [];
            return Math.max(0, list.length - this.visibleSelectedFeatureTags.length);
        },
        filteredConsensusLeaderboard() {
            var q = (this.consensusSearch || "").trim().toLowerCase();
            if (!q) {
                return this.consensusLeaderboardRows;
            }
            return this.consensusLeaderboardRows.filter(function(row) {
                if (!row) {
                    return false;
                }
                var fname = String(row.feature || row.featureDisplay || "").toLowerCase();
                var oname = String(row.original || "").toLowerCase();
                return fname.indexOf(q) !== -1 || oname.indexOf(q) !== -1;
            });
        },
        sortedConsensusLeaderboard: function () {
            var rows = this.filteredConsensusLeaderboard;
            var prop = this.consensusSortProp;
            var order = this.consensusSortOrder;
            if (!prop || !order || rows.length <= 1) {
                return rows;
            }
            var dir = order === "descending" ? -1 : 1;
            return rows.slice().sort(function (a, b) {
                if (prop === "original") {
                    var s1 = String((a && (a.original || a.feature)) || "").toLowerCase();
                    var s2 = String((b && (b.original || b.feature)) || "").toLowerCase();
                    if (s1 === s2) return 0;
                    return s1 < s2 ? -1 * dir : 1 * dir;
                }
                var raw1 = prop === "consensusRank"
                    ? (a && a.consensusRank != null ? a.consensusRank : (a ? a.rank : null))
                    : (a ? a[prop] : null);
                var raw2 = prop === "consensusRank"
                    ? (b && b.consensusRank != null ? b.consensusRank : (b ? b.rank : null))
                    : (b ? b[prop] : null);
                var n1 = raw1 !== null && typeof raw1 !== "undefined" && raw1 !== "" ? Number(raw1) : NaN;
                var n2 = raw2 !== null && typeof raw2 !== "undefined" && raw2 !== "" ? Number(raw2) : NaN;
                var f1 = isFinite(n1);
                var f2 = isFinite(n2);
                if (!f1 && !f2) return 0;
                if (!f1) return 1;
                if (!f2) return -1;
                if (n1 === n2) return 0;
                return (n1 < n2 ? -1 : 1) * dir;
            });
        },
        pagedConsensusLeaderboard: function () {
            var rows = this.sortedConsensusLeaderboard;
            var start = (this.consensusPage - 1) * this.consensusPageSize;
            return rows.slice(start, start + this.consensusPageSize);
        },
        paretoCurveChoices() {
            if (!this.consensusResult || !this.consensusResult.pareto) {
                return [];
            }
            var self = this;
            return normalizeArray(this.consensusResult.pareto.curve).map(function(pt) {
                var mean = pt && pt.meanScore !== undefined
                    ? pt.meanScore
                    : (pt && pt.metricMean !== undefined ? pt.metricMean : (pt ? pt.score : null));
                var lo = pt && pt.ci95Low !== undefined ? pt.ci95Low : (pt && pt.metricLower !== undefined ? pt.metricLower : null);
                var hi = pt && pt.ci95High !== undefined ? pt.ci95High : (pt && pt.metricUpper !== undefined ? pt.metricUpper : null);
                var secMean = pt && pt.secondaryMean !== undefined ? pt.secondaryMean : null;
                var secName = pt && (pt.secondaryMetricName || pt.secondaryMetric) ? String(pt.secondaryMetricName || pt.secondaryMetric) : "";
                var ciLabel = lo !== null && hi !== null && !isNaN(Number(lo)) && !isNaN(Number(hi))
                    ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.pareto.ci_label", { low: Number(lo).toFixed(3), high: Number(hi).toFixed(3) })
                    : "";
                return {
                    k: Number(pt.k || pt.panelSize || 0),
                    metricMean: mean,
                    metricName: (pt && (pt.metricName || pt.metric)) || "",
                    secondaryMean: secMean,
                    secondaryName: secName,
                    ciLabel: ciLabel
                };
            }).filter(function(pt) {
                return pt.k > 0;
            });
        },
        activeParetoPoint() {
            var targetK = Number(this.selectedParetoK || 0);
            for (var i = 0; i < this.paretoCurveChoices.length; i++) {
                if (this.paretoCurveChoices[i].k === targetK) {
                    return this.paretoCurveChoices[i];
                }
            }
            return this.paretoCurveChoices.length > 0 ? this.paretoCurveChoices[0] : null;
        },
        paretoFeatureDisplayMap() {
            var map = Object.create(null);
            var lb = this.consensusLeaderboardRows || [];
            for (var i = 0; i < lb.length; i++) {
                var r = lb[i];
                if (r && r.feature && r.original) {
                    map[String(r.feature)] = String(r.original);
                }
            }
            var shObjs = this.consensusResult && this.consensusResult.simonHandoff
                ? normalizeArray(this.consensusResult.simonHandoff.panelFeatureObjects)
                : [];
            for (var j = 0; j < shObjs.length; j++) {
                var o = shObjs[j];
                if (o && o.remapped && o.original) {
                    map[String(o.remapped)] = String(o.original);
                }
            }
            return map;
        },
        activeParetoPanelFeatures() {
            if (!this.consensusResult || !this.consensusResult.pareto) {
                return [];
            }
            var pareto = this.consensusResult.pareto;
            var byK = pareto.panelFeaturesByK || {};
            var kKey = String(this.selectedParetoK || pareto.optimalK1SE || pareto.bestK || "");
            if (kKey && byK && typeof byK[kKey] !== "undefined") {
                return normalizeArray(byK[kKey]);
            }
            var defaultList = normalizeArray(pareto.panelFeatures);
            if (this.selectedParetoK && this.consensusLeaderboardRows.length > 0) {
                var topK = this.consensusLeaderboardRows.slice(0, Number(this.selectedParetoK)).map(function(r) {
                    return r.feature || r.featureDisplay;
                }).filter(function(f) {
                    return Boolean(f);
                });
                if (topK.length > 0) {
                    return topK;
                }
            }
            return defaultList;
        },
        activeParetoPanelDisplayItems() {
            var feats = this.activeParetoPanelFeatures;
            var dispMap = this.paretoFeatureDisplayMap;
            return feats.map(function(remapped) {
                var key = String(remapped || "");
                return {
                    remapped: key,
                    label: dispMap[key] || key
                };
            });
        },
        btmModulesRows() {
            if (!this.consensusResult || !this.consensusResult.btmEnrichment) {
                return [];
            }
            return normalizeArray(this.consensusResult.btmEnrichment.modules);
        },
        btmUnavailableTitle() {
            var status = this.consensusResult && this.consensusResult.btmEnrichment ? String(this.consensusResult.btmEnrichment.status || "") : "";
            if (status === "no_gene_matches" || status === "no_gene_symbols") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.unavailable.no_genes");
            }
            if (status === "no_eligible_modules") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.unavailable.no_eligible");
            }
            if (status === "error") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.unavailable.error");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.unavailable.generic", {
                status: status || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.btm.unavailable.skipped")
            });
        }
    },
    created() {
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._tableCancelSource = null;
        this._chartCancelSource = null;
        this._consensusCancelSource = null;
        this._consensusBlobRegistry = createBlobRegistry();
        this._consensusRenderEpoch = 0;
        this._isDestroyed = false;
        this._tableSeq = 0;
        this._chartSeq = 0;
        this._consensusSeq = 0;
        this._consensusInFlightSig = "";
        this._chartCacheKey = "";
        this._chartInFlightKey = "";
        this._rawChartRows = null;
        this._pendingFeatureIds = [];
        this._pendingFeatureSnapshots = [];
        this._isHydratingVarImp = false;
        this._didClampPageRetry = false;
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this._lastSyncedTopFeaturesSig = "";
        this._lastTopFeatContextSig = "";
        this._hasConsensusTopFeaturesForCtx = "";
        this._didAutoSeedContextSig = "";
        this._debouncedRefresh = debounce(() => {
            if (!this._isViewActive || this.isTabDisabled) {
                this._isDirty = true;
                return;
            }
            this._isDirty = false;
            this.handleFetchVariableImp(true);
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
            this.ensureConsensusLoaded();
        }, 250);
        this.hydrateVarImpState(true);
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.paginateVariableImpData.selectedOutcomeOptionsIDs.length === 0 && this.selectedOutcomeOptionsIDs.length > 0) {
            this.paginateVariableImpData.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs.slice();
        }
        if (!this.isTabDisabled && this._isViewActive) {
            this.syncChartRouteQuery();
            this.handleFetchVariableImp(true);
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
            this.ensureConsensusLoaded();
        } else if (!this.isTabDisabled) {
            this._isDirty = true;
        }
    },
    activated() {
        this._isViewActive = true;
        this.syncChartRouteQuery();
        if (this._isDirty && !this.isTabDisabled) {
            this._isDirty = false;
            this.handleFetchVariableImp(true);
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
            this.ensureConsensusLoaded();
        } else if (!this.isTabDisabled) {
            if (this.activeChartTab === "variable_importance_chart") {
                this.ensureChartDataLoaded();
            }
            this.ensureConsensusLoaded();
        }
    },
    deactivated() {
        this._isViewActive = false;
        if (this._debouncedRefresh && typeof this._debouncedRefresh.clear === "function") {
            this._debouncedRefresh.clear();
        }
        if (this.listLoading || this._tableCancelSource) {
            this._isDirty = true;
        }
        this.cancelTableRequest();
        this.cancelChartRequest();
        this.cancelConsensusRequest();
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this._consensusRenderEpoch += 1;
        if (this._debouncedRefresh && typeof this._debouncedRefresh.clear === "function") {
            this._debouncedRefresh.clear();
        }
        this.cancelTableRequest();
        this.cancelChartRequest();
        this.cancelConsensusRequest();
        if (this._consensusBlobRegistry) {
            this._consensusBlobRegistry.revokeAll();
        }
        this._rawChartRows = null;
    },
    methods: {
        getFeatureScoreTooltip: function(row) {
            var feature = (row && (row.original || row.feature_name)) || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.feature_fallback");
            if (row && row.score_perc !== undefined && row.score_perc !== null && row.score_perc !== "") {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.feature_score_tooltip", {
                    feature: feature,
                    score: row.score_perc
                });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.table.feature_score_unavailable_tooltip", {
                feature: feature
            });
        },
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":varImp";
        },
        syncChartRouteQuery() {
            if (!this._isViewActive || this.isTabDisabled) {
                return;
            }
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            if (p !== EXPLORATION_ROUTE_PATH) {
                return;
            }
            replaceRouteQuery(
                this.$router,
                this.$route,
                {
                    chart: this.activeChartTab || "variable_importance_chart"
                },
                {
                    chart: "variable_importance_chart"
                }
            );
        },
        hydrateVarImpState(includeUrlQuery) {
            this._isHydratingVarImp = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var hasSaved = saved !== null && typeof saved === "object" && !Array.isArray(saved);

            var rawUrlChart = includeUrlQuery && this.$route && this.$route.query ? firstQueryScalar(this.$route.query.chart) : undefined;
            if (typeof rawUrlChart === "string" && VALID_CHART_TABS.indexOf(rawUrlChart) !== -1) {
                this.activeChartTab = rawUrlChart;
            } else if (hasSaved && typeof saved.activeChartTab === "string" && VALID_CHART_TABS.indexOf(saved.activeChartTab) !== -1) {
                this.activeChartTab = saved.activeChartTab;
            } else {
                this.activeChartTab = "variable_importance_chart";
            }

            if (hasSaved && saved.chartTopN === "all") {
                this.chartTopN = 0;
            } else if (hasSaved && typeof saved.chartTopN === "number" && VALID_CHART_TOP_N.indexOf(saved.chartTopN) !== -1) {
                this.chartTopN = saved.chartTopN;
            } else {
                this.chartTopN = 20;
            }

            if (hasSaved && typeof saved.chartGroupBy === "string" && VALID_CHART_GROUP_BY.indexOf(saved.chartGroupBy) !== -1) {
                this.chartGroupBy = saved.chartGroupBy;
            } else {
                this.chartGroupBy = Array.isArray(this.selectedModelsIDs) && this.selectedModelsIDs.length > 1 ? "model" : "class";
            }

            var nextPage = hasSaved ? parsePositiveInt(saved.page) : null;
            this.paginateVariableImpData.page = nextPage !== null ? nextPage : 1;

            var nextPageSize = hasSaved ? parsePositiveInt(saved.page_size) : null;
            this.paginateVariableImpData.page_size = nextPageSize !== null && VALID_PAGE_SIZES.indexOf(nextPageSize) !== -1 ? nextPageSize : 20;

            this.paginateVariableImpData.sort = hasSaved && typeof saved.sort === "boolean" ? saved.sort : false;
            this.paginateVariableImpData.sort_by =
                hasSaved && typeof saved.sort_by === "string" && VALID_SORT_BY.indexOf(saved.sort_by) !== -1 ? saved.sort_by : "score_perc";

            var fallbackOutcomes = Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                ? this.selectedOutcomeOptionsIDs.slice()
                : [];
            if (hasSaved && Array.isArray(saved.selectedOutcomeOptionsIDs) && saved.selectedOutcomeOptionsIDs.length > 0) {
                var validOptMap = Object.create(null);
                var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
                for (var o = 0; o < opts.length; o++) {
                    if (opts[o] && typeof opts[o].id !== "undefined") {
                        validOptMap[String(Number(opts[o].id))] = opts[o].id;
                    }
                }
                var hasOpts = Object.keys(validOptMap).length > 0;
                var restoredOutcomes = [];
                var seenOut = Object.create(null);
                for (var i = 0; i < saved.selectedOutcomeOptionsIDs.length; i++) {
                    var numId = Number(saved.selectedOutcomeOptionsIDs[i]);
                    if (!isFinite(numId) || numId < 0 || Math.floor(numId) !== numId) {
                        continue;
                    }
                    var oKey = String(numId);
                    if (seenOut[oKey]) {
                        continue;
                    }
                    if (!hasOpts || Object.prototype.hasOwnProperty.call(validOptMap, oKey)) {
                        seenOut[oKey] = true;
                        restoredOutcomes.push(hasOpts ? validOptMap[oKey] : numId);
                    }
                }
                this.paginateVariableImpData.selectedOutcomeOptionsIDs = restoredOutcomes.length > 0 ? restoredOutcomes : fallbackOutcomes;
            } else {
                this.paginateVariableImpData.selectedOutcomeOptionsIDs = fallbackOutcomes;
            }

            this._pendingFeatureIds =
                hasSaved && Array.isArray(saved.selectedFeatureIds)
                    ? saved.selectedFeatureIds.slice(0, MAX_PERSISTED_FEATURES).filter(function(id) {
                        return id !== null && typeof id !== "undefined" && id !== "";
                    })
                    : [];
            this._pendingFeatureSnapshots =
                hasSaved && Array.isArray(saved.selectedFeatures)
                    ? saved.selectedFeatures
                        .slice(0, MAX_PERSISTED_FEATURES)
                        .map(toCompactFeatureSnapshot)
                        .filter(function(item) {
                            return item !== null;
                        })
                    : [];
            this._isHydratingVarImp = false;
        },
        persistVarImpState() {
            if (this._isHydratingVarImp) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var hasPending =
                (Array.isArray(this._pendingFeatureIds) && this._pendingFeatureIds.length > 0) ||
                (Array.isArray(this._pendingFeatureSnapshots) && this._pendingFeatureSnapshots.length > 0);
            var featureIds = [];
            var featureSnapshots = [];
            if (hasPending && this.selectedVariableImp.length === 0) {
                featureIds = this._pendingFeatureIds.slice(0, MAX_PERSISTED_FEATURES);
                featureSnapshots = this._pendingFeatureSnapshots.slice(0, MAX_PERSISTED_FEATURES);
            } else {
                var sel = Array.isArray(this.selectedVariableImp) ? this.selectedVariableImp.slice(0, MAX_PERSISTED_FEATURES) : [];
                for (var i = 0; i < sel.length; i++) {
                    var snap = toCompactFeatureSnapshot(sel[i]);
                    if (snap) {
                        featureSnapshots.push(snap);
                        if (typeof snap.id !== "undefined" && snap.id !== null && snap.id !== "") {
                            featureIds.push(snap.id);
                        }
                    }
                }
            }
            writeSessionState(scope, {
                activeChartTab: this.activeChartTab || "variable_importance_chart",
                chartTopN: this.chartTopN,
                chartGroupBy: this.chartGroupBy || "model",
                page: this.paginateVariableImpData.page || 1,
                page_size: this.paginateVariableImpData.page_size || 20,
                sort: Boolean(this.paginateVariableImpData.sort),
                sort_by: this.paginateVariableImpData.sort_by || "score_perc",
                selectedOutcomeOptionsIDs: Array.isArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs)
                    ? this.paginateVariableImpData.selectedOutcomeOptionsIDs.slice()
                    : [],
                selectedFeatureIds: featureIds,
                selectedFeatures: featureSnapshots
            });
        },
        restorePendingFeatureSelection() {
            var pendingIds = Array.isArray(this._pendingFeatureIds) ? this._pendingFeatureIds : [];
            var pendingSnaps = Array.isArray(this._pendingFeatureSnapshots) ? this._pendingFeatureSnapshots : [];
            if (pendingIds.length === 0 && pendingSnaps.length === 0) {
                return;
            }
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];

            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var rowsById = Object.create(null);
            var rowsByName = Object.create(null);
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (!r) {
                    continue;
                }
                if (typeof r.id !== "undefined" && r.id !== null) {
                    rowsById[String(r.id)] = r;
                }
                if (r.feature_name && !rowsByName[r.feature_name]) {
                    rowsByName[r.feature_name] = r;
                }
            }

            var activeModelMap = Object.create(null);
            var modelIds = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs : [];
            for (var m = 0; m < modelIds.length; m++) {
                activeModelMap[String(modelIds[m])] = true;
            }

            var restored = [];
            var seenFeature = Object.create(null);
            var pushIfNew = function(item) {
                if (!item || restored.length >= MAX_PERSISTED_FEATURES) {
                    return;
                }
                var key = item.feature_name || item.original || String(item.id);
                if (!key || seenFeature[key]) {
                    return;
                }
                seenFeature[key] = true;
                restored.push(item);
            };

            // Match by ID on the loaded page first
            for (var p = 0; p < pendingIds.length; p++) {
                var liveById = rowsById[String(pendingIds[p])];
                if (liveById) {
                    pushIfNew(liveById);
                }
            }

            // Reconcile compact snapshots (prefer live row if present, else retain snapshot for multi-page selection)
            for (var s = 0; s < pendingSnaps.length; s++) {
                var snap = pendingSnaps[s];
                if (!snap) {
                    continue;
                }
                var live = typeof snap.id !== "undefined" && snap.id !== null ? rowsById[String(snap.id)] : null;
                if (!live && snap.feature_name) {
                    live = rowsByName[snap.feature_name] || null;
                }
                if (live) {
                    pushIfNew(live);
                } else {
                    var modelValid =
                        typeof snap.model_id === "undefined" ||
                        snap.model_id === null ||
                        modelIds.length === 0 ||
                        Boolean(activeModelMap[String(snap.model_id)]);
                    if (modelValid && snap.feature_name) {
                        pushIfNew(snap);
                    }
                }
            }

            this.selectedVariableImp = restored;
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.clearSelection();
                    for (var j = 0; j < restored.length; j++) {
                        this.$refs.variableImpTable.toggleRowSelection(restored[j], true);
                    }
                }
            });
            this.persistVarImpState();
        },
        cancelTableRequest() {
            this._tableSeq += 1;
            if (this._tableCancelSource) {
                this._tableCancelSource.cancel("VARIMP_TABLE_CANCELED");
                this._tableCancelSource = null;
            }
            this.listLoading = false;
        },
        cancelChartRequest() {
            this._chartSeq += 1;
            this._chartInFlightKey = "";
            if (this._chartCancelSource) {
                this._chartCancelSource.cancel("VARIMP_CHART_CANCELED");
                this._chartCancelSource = null;
            }
            this.chartLoading = false;
        },
        cancelConsensusRequest() {
            this._consensusSeq += 1;
            this._consensusInFlightSig = "";
            if (this._consensusCancelSource) {
                try {
                    this._consensusCancelSource.cancel("VARIMP_CONSENSUS_CANCELED");
                } catch (e) {
                    // Ignore cancellation cleanup errors
                }
                this._consensusCancelSource = null;
            }
            this.consensusLoading = false;
        },
        buildChartCacheKey() {
            var models = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.join(",") : "";
            var outcomes = Array.isArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs)
                ? this.paginateVariableImpData.selectedOutcomeOptionsIDs.join(",")
                : "";
            return String(this.effectiveQueueId) + "|" + String(this.selectedFeatureSetId) + "|" + models + "|" + outcomes;
        },
        scheduleDirtyOrRefresh(preserveHydratedPagination) {
            this.selectedVariableImp = [];
            this._chartCacheKey = "";
            this._chartInFlightKey = "";
            this._rawChartRows = null;
            this.categoryStackData = EMPTY_CHART_DATA;
            this.totalChartFeatureCount = 0;
            this.visibleChartFeatureCount = 0;
            this.distinctChartModelCount = 0;

            if (preserveHydratedPagination !== true) {
                this._pendingFeatureIds = [];
                this._pendingFeatureSnapshots = [];
                this.paginateVariableImpData.page = 1;
                this.persistVarImpState();
            }

            if (this.$refs.variableImpTable) {
                this.$refs.variableImpTable.clearSelection();
            }

            if (this.isTabDisabled) {
                this.cancelTableRequest();
                this.cancelChartRequest();
                this.cancelConsensusRequest();
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this.cancelTableRequest();
                this.cancelChartRequest();
                this.cancelConsensusRequest();
                return;
            }
            this._debouncedRefresh();
        },
        handleConsensusPageSizeChange: function () {
            this.consensusPage = 1;
        },
        handleConsensusSortChange: function (sortEvent) {
            this.consensusSortProp = sortEvent && sortEvent.order ? sortEvent.prop : "";
            this.consensusSortOrder = sortEvent && sortEvent.order ? sortEvent.order : "";
            this.consensusPage = 1;
        },
        deselectVariableImp(feature) {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = this.selectedVariableImp.filter((item) => {
                return item.feature_name !== feature.feature_name;
            });
            if (this.$refs.variableImpTable) {
                var liveRow = (this.displayVariableImportance || []).find(function(r) {
                    return r && (String(r.id) === String(feature.id) || r.feature_name === feature.feature_name);
                });
                this.$refs.variableImpTable.toggleRowSelection(liveRow || feature, false);
            }
            this.persistVarImpState();
        },
        clearSelectedFeatures() {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = [];
            if (this.$refs.variableImpTable) {
                this.$refs.variableImpTable.clearSelection();
            }
            this.persistVarImpState();
        },
        selectTopFeatures(maxCount) {
            var limit = typeof maxCount === "number" && maxCount > 0 ? maxCount : 3;
            var rows = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            var seen = Object.create(null);
            var picked = [];
            for (var i = 0; i < rows.length; i++) {
                var entry = rows[i];
                if (!entry) {
                    continue;
                }
                var key = entry.feature_name || entry.original || String(entry.id);
                if (seen[key]) {
                    continue;
                }
                seen[key] = true;
                picked.push(entry);
                if (picked.length >= limit) {
                    break;
                }
            }
            if (picked.length === 0) {
                return;
            }
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            this.selectedVariableImp = picked;
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.clearSelection();
                    for (var j = 0; j < picked.length; j++) {
                        this.$refs.variableImpTable.toggleRowSelection(picked[j], true);
                    }
                }
            });
            this.persistVarImpState();
        },
        collectUniqueFeatureKeys(rows, maxCount) {
            var list = Array.isArray(rows) ? rows : [];
            var limit = typeof maxCount === "number" && maxCount > 0 ? maxCount : 5;
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var entry = list[i];
                if (!entry || typeof entry !== "object") {
                    continue;
                }
                var rawKey = entry.feature_name || entry.original || "";
                var key = typeof rawKey === "string" ? rawKey.trim() : String(rawKey || "").trim();
                var lowerKey = key.toLowerCase();
                if (!key || seen[lowerKey]) {
                    continue;
                }
                seen[lowerKey] = true;
                out.push(key);
                if (out.length >= limit) {
                    break;
                }
            }
            return out;
        },
        explainSelectedInPdp() {
            var features = this.collectUniqueFeatureKeys(this.selectedVariableImp, 5);
            if (features.length === 0) {
                return;
            }
            this.$emit("explain-features", {
                features: features,
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.source_name")
            });
        },
        explainTopFeaturesInPdp(maxCount) {
            var limit = typeof maxCount === "number" && maxCount > 0 ? maxCount : 3;
            var features = this.collectUniqueFeatureKeys(this.displayVariableImportance, limit);
            if (features.length === 0) {
                return;
            }
            this.$emit("explain-features", {
                features: features,
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.source_name")
            });
        },
        explainSingleFeatureInPdp(row) {
            var features = this.collectUniqueFeatureKeys(row ? [row] : [], 1);
            if (features.length === 0) {
                return;
            }
            this.$emit("explain-features", {
                features: features,
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.source_name")
            });
        },
        explainRemappedFeatureInPdp(featKey) {
            var key = typeof featKey === "string" ? featKey.trim() : String(featKey || "").trim();
            if (!key) {
                return;
            }
            this.$emit("explain-features", {
                features: [key],
                plotKeys: ["iml_featureeffect_pdp_ice"],
                source: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.source_name")
            });
        },
        syncTopFeaturesToSession(rows, fromConsensus) {
            if (typeof updateExplorationStage !== "function") {
                return;
            }
            var list = Array.isArray(rows) ? rows : [];
            if (list.length === 0) {
                return;
            }
            var ctxSig = this.buildChartCacheKey();
            if (!fromConsensus && this._hasConsensusTopFeaturesForCtx === ctxSig) {
                return;
            }
            if (!fromConsensus && this._lastTopFeatContextSig === ctxSig) {
                var isDefaultDescScore =
                    this.paginateVariableImpData.page === 1 &&
                    this.paginateVariableImpData.sort === false &&
                    this.paginateVariableImpData.sort_by === "score_perc";
                var isDefaultAscRank =
                    this.paginateVariableImpData.page === 1 &&
                    this.paginateVariableImpData.sort === true &&
                    this.paginateVariableImpData.sort_by === "rank";
                if (!isDefaultDescScore && !isDefaultAscRank) {
                    return;
                }
            }
            var top5OrigNames = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var r = list[i];
                if (!r || typeof r !== "object") {
                    continue;
                }
                var rawLabel = fromConsensus
                    ? r.original || r.featureDisplay || r.feature || r.feature_name || ""
                    : r.original || r.feature_name || "";
                var label = typeof rawLabel === "string" ? rawLabel.trim() : String(rawLabel || "").trim();
                var lk = label.toLowerCase();
                if (!label || seen[lk]) {
                    continue;
                }
                seen[lk] = true;
                top5OrigNames.push(label);
                if (top5OrigNames.length >= 5) {
                    break;
                }
            }
            if (top5OrigNames.length === 0) {
                return;
            }
            this._lastTopFeatContextSig = ctxSig;
            if (fromConsensus) {
                this._hasConsensusTopFeaturesForCtx = ctxSig;
            }
            var sig = ctxSig + "::" + top5OrigNames.join("|");
            if (sig === this._lastSyncedTopFeaturesSig) {
                return;
            }
            this._lastSyncedTopFeaturesSig = sig;
            updateExplorationStage({
                topFeatures: top5OrigNames
            });
        },
        handleVarImpSelection(selection) {
            this._pendingFeatureIds = [];
            this._pendingFeatureSnapshots = [];
            const seen = Object.create(null);
            const uniqueSelection = [];
            for (var i = 0; i < selection.length; i++) {
                var entry = selection[i];
                if (!entry || seen[entry.feature_name]) {
                    continue;
                }
                seen[entry.feature_name] = true;
                uniqueSelection.push(entry);
            }
            this.selectedVariableImp = uniqueSelection;
            this.persistVarImpState();
        },
        handleOutcomeFilterChange() {
            this.paginateVariableImpData.page = 1;
            this._chartCacheKey = "";
            this._chartInFlightKey = "";
            this._rawChartRows = null;
            this.persistVarImpState();
            this.handleFetchVariableImp(true);
            if (this._isViewActive && !this.isTabDisabled) {
                this.ensureConsensusLoaded();
            }
        },
        handleTableFilter() {
            this.paginateVariableImpData.page = 1;
            this.persistVarImpState();
            // Table sorting/filtering does NOT refetch the 100k chart dataset
            this.handleFetchVariableImp(false);
        },
        handlePaginationPageSizeChange(val) {
            this.paginateVariableImpData.page_size = val;
            this.paginateVariableImpData.page = 1;
            this.persistVarImpState();
            this.handleFetchVariableImp(false);
        },
        handlePaginationPageChange(val) {
            this.paginateVariableImpData.page = val;
            this.persistVarImpState();
            this.handleFetchVariableImp(false);
        },
        handleFetchVariableImp(allowChartRefresh, isPageClampRetry) {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                this.displayVariableImportance = [];
                this.paginateVariableImpData.total_items = 0;
                this.listLoading = false;
                return;
            }
            if (isPageClampRetry !== true) {
                this._didClampPageRetry = false;
            }

            this.cancelTableRequest();
            var source = axios.CancelToken.source();
            this._tableCancelSource = source;
            var reqSeq = this._tableSeq;

            this.listLoading = true;
            var query = Object.assign(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs
                },
                this.paginateVariableImpData
            );

            getVariableImportance(query, { cancelToken: source.token })
                .then((response) => {
                    if (reqSeq !== this._tableSeq) {
                        return;
                    }
                    this._tableCancelSource = null;
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        var total = Number(response.data.total) || 0;
                        var maxPage = Math.max(1, Math.ceil(total / (this.paginateVariableImpData.page_size || 20)));
                        if (total > 0 && this.paginateVariableImpData.page > maxPage && !this._didClampPageRetry) {
                            this._didClampPageRetry = true;
                            this.paginateVariableImpData.page = maxPage;
                            this.persistVarImpState();
                            this.handleFetchVariableImp(allowChartRefresh, true);
                            return;
                        }

                        this.displayVariableImportance = rows;
                        this.paginateVariableImpData.total_items = total;
                        this.restorePendingFeatureSelection();
                        if (this.selectedVariableImp.length === 0 && rows.length > 0) {
                            var seedSig = this.buildChartCacheKey();
                            if (this._didAutoSeedContextSig !== seedSig) {
                                this._didAutoSeedContextSig = seedSig;
                                this.selectTopFeatures(5);
                            }
                        }
                        this.syncTopFeaturesToSession(rows, false);

                        // Load full chart dataset when on Importance Bars tab
                        if (allowChartRefresh !== false && this.activeChartTab === "variable_importance_chart") {
                            this.ensureChartDataLoaded();
                        }
                    } else {
                        console.log(response ? response.data : null);
                    }
                    this.listLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._tableSeq) {
                        return;
                    }
                    this._tableCancelSource = null;
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    this.listLoading = false;
                });
        },
        ensureChartDataLoaded() {
            var nextKey = this.buildChartCacheKey();
            if (this._chartCacheKey === nextKey && Array.isArray(this._rawChartRows)) {
                this.rebuildChartFromCache();
                return;
            }
            if (this._chartInFlightKey === nextKey && this._chartCancelSource) {
                return;
            }
            this.prepareDataForChart(nextKey);
        },
        prepareDataForChart(cacheKey) {
            var targetKey = cacheKey || this.buildChartCacheKey();
            this.cancelChartRequest();
            var source = axios.CancelToken.source();
            this._chartCancelSource = source;
            this._chartInFlightKey = targetKey;
            var reqSeq = this._chartSeq;

            this.chartLoading = true;
            getVariableImportance(
                {
                    pqid: this.effectiveQueueId || this.selectedQueueID,
                    resampleID: this.selectedFeatureSetId,
                    modelsID: this.selectedModelsIDs,
                    selectedOutcomeOptionsIDs: this.paginateVariableImpData.selectedOutcomeOptionsIDs,
                    page: 1,
                    page_size: 100000,
                    sort: false,
                    sort_by: "score_perc",
                    total_items: 100000
                },
                { cancelToken: source.token }
            )
                .then((response) => {
                    if (reqSeq !== this._chartSeq) {
                        return;
                    }
                    this._chartCancelSource = null;
                    this._chartInFlightKey = "";
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        this._rawChartRows = Object.freeze(rows);
                        this._chartCacheKey = targetKey;
                        this.rebuildChartFromCache();
                    }
                    this.chartLoading = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._chartSeq) {
                        return;
                    }
                    this._chartCancelSource = null;
                    this._chartInFlightKey = "";
                    console.error("Error fetching variable importance:", error);
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.messages.fetch_error"),
                        type: "error"
                    });
                    this.chartLoading = false;
                });
        },
        /**
         * O(N) mean-aggregated builder using Object.create(null) maps.
         * Fixes multi-model overwrite bug where later models clobbered earlier model scores.
         */
        rebuildChartFromCache() {
            var rows = Array.isArray(this._rawChartRows) ? this._rawChartRows : [];
            if (rows.length === 0) {
                this.totalChartFeatureCount = 0;
                this.visibleChartFeatureCount = 0;
                this.distinctChartModelCount = 0;
                this.categoryStackData = EMPTY_CHART_DATA;
                return;
            }

            var overallLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.overall");
            var unknownLabel = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.unknown");

            // O(1) lookup map from drm_id -> class_original
            var outcomeLabelMap = Object.create(null);
            var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
            for (var o = 0; o < opts.length; o++) {
                if (opts[o] && typeof opts[o].id !== "undefined") {
                    outcomeLabelMap[String(opts[o].id)] = opts[o].class_original || overallLabel;
                }
            }

            var distinctModels = Object.create(null);
            var distinctModelCount = 0;
            for (var m = 0; m < rows.length; m++) {
                var r0 = rows[m];
                if (!r0) {
                    continue;
                }
                var mKey = String(r0.model_id || r0.model_internal_id || "model");
                if (!distinctModels[mKey]) {
                    distinctModels[mKey] = true;
                    distinctModelCount += 1;
                }
            }
            this.distinctChartModelCount = distinctModelCount;

            var groupBy = distinctModelCount <= 1 && this.chartGroupBy === "model" ? "class" : this.chartGroupBy;

            // Accumulate sum & count per (feature, seriesName) so multi-model values compute MEAN instead of overwriting
            var aggMap = Object.create(null);
            var seriesOrder = [];
            var seriesSeen = Object.create(null);
            var breakdownMap = Object.create(null);

            for (var i = 0; i < rows.length; i++) {
                var item = rows[i];
                if (!item) {
                    continue;
                }
                var feature = item.original || item.feature_name || unknownLabel;
                var score = parseFloat(item.score_perc);
                if (!isFinite(score)) {
                    score = 0;
                }

                var drmKey = String(item.drm_id);
                var className = item.class_original || outcomeLabelMap[drmKey] || (item.drm_id === 0 || drmKey === "0" ? overallLabel : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.class_numbered", { id: drmKey }));
                var modelLabel = item.model_internal_id
                    ? (item.model_id ? item.model_internal_id + " (#" + item.model_id + ")" : String(item.model_internal_id))
                    : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.labels.model_numbered", { id: String(item.model_id || "") });

                var seriesName = groupBy === "model" ? modelLabel : className;

                if (!seriesSeen[seriesName]) {
                    seriesSeen[seriesName] = true;
                    seriesOrder.push(seriesName);
                }

                if (!aggMap[feature]) {
                    aggMap[feature] = Object.create(null);
                }
                if (!aggMap[feature][seriesName]) {
                    aggMap[feature][seriesName] = { sum: 0, count: 0 };
                }
                aggMap[feature][seriesName].sum += score;
                aggMap[feature][seriesName].count += 1;

                if (!breakdownMap[feature]) {
                    breakdownMap[feature] = [];
                }
                breakdownMap[feature].push({
                    label: modelLabel + " · " + className,
                    score: score
                });
            }

            // Drop all-zero "Overall" series when per-class > 0 series exist (prevents flat rpart from adding a dead zero bar)
            if (groupBy === "class" && seriesOrder.length > 1 && seriesSeen[overallLabel]) {
                var overallMax = 0;
                var otherMax = 0;
                var allFNames = Object.keys(aggMap);
                for (var af = 0; af < allFNames.length; af++) {
                    var fObj = aggMap[allFNames[af]];
                    var fKeys = Object.keys(fObj);
                    for (var fk = 0; fk < fKeys.length; fk++) {
                        var skName = fKeys[fk];
                        var bkt = fObj[skName];
                        var mScore = bkt && bkt.count > 0 ? bkt.sum / bkt.count : 0;
                        if (skName === overallLabel) {
                            if (mScore > overallMax) {
                                overallMax = mScore;
                            }
                        } else if (mScore > otherMax) {
                            otherMax = mScore;
                        }
                    }
                }
                if (overallMax <= 0 && otherMax > 0) {
                    seriesOrder = seriesOrder.filter(function(sn) {
                        return sn !== overallLabel;
                    });
                }
            }

            // Compute average 0-100% importance per feature across active series (NOT stacked 200% sum!)
            var featureNames = Object.keys(aggMap);
            var featureTotals = Object.create(null);
            for (var f = 0; f < featureNames.length; f++) {
                var fname = featureNames[f];
                var bySeries = aggMap[fname];
                var totalMean = 0;
                var activeCount = 0;
                for (var sk = 0; sk < seriesOrder.length; sk++) {
                    var bucket = bySeries[seriesOrder[sk]];
                    if (bucket && bucket.count > 0) {
                        totalMean += bucket.sum / bucket.count;
                        activeCount += 1;
                    }
                }
                featureTotals[fname] = activeCount > 0 ? totalMean / activeCount : 0;
            }

            featureNames.sort(function(a, b) {
                var diff = featureTotals[b] - featureTotals[a];
                if (diff !== 0) {
                    return diff;
                }
                return a < b ? -1 : a > b ? 1 : 0;
            });

            this.totalChartFeatureCount = featureNames.length;
            var limit = this.chartTopN > 0 ? Math.min(this.chartTopN, featureNames.length) : featureNames.length;
            var yAxisData = featureNames.slice(0, limit);
            this.visibleChartFeatureCount = yAxisData.length;

            // O(1) feature index map
            var visibleBreakdown = Object.create(null);
            for (var v = 0; v < yAxisData.length; v++) {
                var vf = yAxisData[v];
                var entries = breakdownMap[vf] ? breakdownMap[vf].slice() : [];
                entries.sort(function(a, b) {
                    return b.score - a.score;
                });
                visibleBreakdown[vf] = entries;
            }

            var series = seriesOrder.map(function(sName) {
                var dataArr = new Array(yAxisData.length);
                for (var idx = 0; idx < yAxisData.length; idx++) {
                    var feat = yAxisData[idx];
                    var b = aggMap[feat] && aggMap[feat][sName];
                    var meanVal = b && b.count > 0 ? Math.round((b.sum / b.count) * 100) / 100 : 0;
                    dataArr[idx] = meanVal;
                }
                return {
                    name: sName,
                    type: "bar",
                    data: dataArr
                };
            });

            this.categoryStackData = Object.freeze({
                yAxis: {
                    type: "category",
                    inverse: true,
                    data: yAxisData
                },
                series: series,
                breakdownByFeature: visibleBreakdown,
                groupBy: groupBy
            });
        },
        tableVariableImpClass({ row }) {
            if (row.score_perc > 50) {
                return "success-row";
            } else if (row.t_auc < 0.2) {
                return "warning-row";
            }
            return "";
        },
        // Export all features for selected models in Excel table
        downloadTable() {
            this.downloadLoading = true;

            getVariableImportance({
                pqid: this.selectedQueueID,
                resampleID: this.selectedFeatureSetId,
                modelsID: this.selectedModelsIDs,
                selectedOutcomeOptionsIDs: this.selectedOutcomeOptions.map((item) => item.id),
                page: 1,
                page_size: 100000,
                sort: false,
                sort_by: "score_perc",
                total_items: 100000
            })
                .then((response) => {
                    if (response && response.data && response.data.success === true) {
                        var rows = Array.isArray(response.data.data) ? response.data.data : [];
                        return import("@/vendor/Export2Excel").then((excel) => {
                            const filterVal = ["model_id", "model_internal_id", "original", "score_perc", "score_no"];
                            const tHeader = ["model_id", "model_name", "feature", "score_percentage", "score_numeric"];

                            const seenModels = Object.create(null);
                            const uniqueModels = [];
                            for (var i = 0; i < rows.length; i++) {
                                var mName = rows[i] && rows[i].model_internal_id;
                                if (mName && !seenModels[mName]) {
                                    seenModels[mName] = true;
                                    uniqueModels.push(mName);
                                }
                            }

                            excel.export_json_to_excel(
                                tHeader,
                                this.formatJson(filterVal, rows),
                                "varImp_resampleID_" + this.selectedFeatureSetId + "_" + uniqueModels.join("_")
                            );
                            this.downloadLoading = false;
                        });
                    }
                    this.downloadLoading = false;
                })
                .catch((error) => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    this.downloadLoading = false;
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) =>
                filterVal.map((j) => {
                    if (j === "submitted") {
                        return parseTime(v[j]);
                    }
                    return v[j];
                })
            );
        },
        buildConsensusSignature() {
            var models = normalizeArray(this.selectedModelsIDs).map(function(id) {
                return String(id);
            }).sort().join(",");
            var outcomes = normalizeArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs).map(function(id) {
                return String(id);
            }).sort().join(",");
            return [
                String(this.selectedFeatureSetId || 0),
                models,
                outcomes,
                String(this.consensusForm.topKMax || 25),
                String(this.consensusForm.cvFolds || 5),
                String(this.consensusForm.paretoEngine || "auto"),
                String(this.consensusForm.minModuleSize || 3)
            ].join("|");
        },
        ensureConsensusLoaded() {
            if (
                this.isTabDisabled ||
                !this._isViewActive ||
                !this.selectedFeatureSetId ||
                normalizeArray(this.selectedModelsIDs).length < 1
            ) {
                return;
            }
            var sig = this.buildConsensusSignature();
            if (this.consensusResult && this.consensusLoadedSig === sig) {
                return;
            }
            if (this._consensusInFlightSig === sig && this._consensusCancelSource) {
                return;
            }
            this.loadConsensus(false);
        },
        loadConsensus(forceRefresh, _isStaleRetry) {
            if (!this.selectedFeatureSetId || normalizeArray(this.selectedModelsIDs).length < 1) {
                return;
            }
            var sig = this.buildConsensusSignature();
            if (!forceRefresh && this._consensusInFlightSig === sig && this._consensusCancelSource) {
                return;
            }
            this.cancelConsensusRequest();
            var source = axios.CancelToken.source();
            this._consensusCancelSource = source;
            this._consensusInFlightSig = sig;
            var reqSeq = this._consensusSeq;

            var self = this;
            var payload = {
                resampleID: Number(this.selectedFeatureSetId),
                modelsIDs: normalizeArray(this.selectedModelsIDs).map(function(id) {
                    return Number(id);
                }).filter(function(id) {
                    return !isNaN(id);
                }),
                selectedOutcomeOptionsIDs: normalizeArray(this.paginateVariableImpData.selectedOutcomeOptionsIDs),
                topKMax: Number(this.consensusForm.topKMax || 25),
                cvFolds: Number(this.consensusForm.cvFolds || 5),
                paretoEngine: this.consensusForm.paretoEngine || "auto",
                minModuleSize: Number(this.consensusForm.minModuleSize || 3),
                forceRefresh: Boolean(forceRefresh)
            };
            var cacheParams = Object.assign({}, payload);
            delete cacheParams.forceRefresh;

            this.consensusLoading = true;
            this.consensusError = "";
            var userId = (this.$store && this.$store.getters && this.$store.getters.user_id) || "anon";

            withPlotCache(
                "plots/exploration/variable-importance/consensus",
                cacheParams,
                function() {
                    return fetchVariableImportanceConsensus(payload, { cancelToken: source.token });
                },
                {
                    forceRefresh: Boolean(forceRefresh),
                    userId: userId
                }
            )
                .then(function(cacheRes) {
                    if (self._isDestroyed || reqSeq !== self._consensusSeq) {
                        return;
                    }
                    var resp = cacheRes && cacheRes.response ? cacheRes.response : null;
                    var data = resp && resp.data ? resp.data : null;
                    var msg = data && data.message ? data.message : data;
                    if (!msg || typeof msg !== "object" || (data && data.success === false)) {
                        self._consensusCancelSource = null;
                        self._consensusInFlightSig = "";
                        self.consensusError = (data && (data.error || data.message)) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.messages.consensus_compute_failed");
                        self.consensusLoading = false;
                        return;
                    }
                    var wasCached = Boolean(cacheRes && cacheRes.cached);
                    self.consensusResult = msg;
                    self.consensusLoadedSig = sig;
                    self.consensusCached = wasCached;
                    self.consensusCachedAt = cacheRes && cacheRes.cachedAt ? cacheRes.cachedAt : Date.now();
                    if (msg.pareto) {
                        var defaultK = msg.pareto.optimalK1SE || msg.pareto.bestK || null;
                        self.selectedParetoK = defaultK ? Number(defaultK) : null;
                    }
                    if (Array.isArray(msg.leaderboard) && msg.leaderboard.length > 0) {
                        self.syncTopFeaturesToSession(normalizeArray(msg.leaderboard), true);
                    }
                    return self.hydrateConsensusPlots(msg, source.token).then(function(hydrateRes) {
                        if (self._isDestroyed || reqSeq !== self._consensusSeq) {
                            return;
                        }
                        if (hydrateRes && hydrateRes.stale404 && wasCached && _isStaleRetry !== true) {
                            self._consensusCancelSource = null;
                            self._consensusInFlightSig = "";
                            return deleteCachedPlotResponse("plots/exploration/variable-importance/consensus", cacheParams, userId)
                                .then(function() {
                                    if (!self._isDestroyed && reqSeq === self._consensusSeq) {
                                        self.loadConsensus(true, true);
                                    }
                                })
                                .catch(function() {
                                    if (!self._isDestroyed && reqSeq === self._consensusSeq) {
                                        self.loadConsensus(true, true);
                                    }
                                });
                        }
                        self._consensusCancelSource = null;
                        self._consensusInFlightSig = "";
                        self.consensusLoading = false;
                    });
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || self._isDestroyed || reqSeq !== self._consensusSeq) {
                        return;
                    }
                    self._consensusCancelSource = null;
                    self._consensusInFlightSig = "";
                    var errMsg = err && err.response && err.response.data && (err.response.data.error || err.response.data.message);
                    self.consensusError = errMsg || (err && err.message) || self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.variableImportanceTab.messages.consensus_load_failed");
                    self.consensusLoading = false;
                });
        },
        hydrateConsensusPlots(msg, cancelToken) {
            var self = this;
            var epoch = (this._consensusRenderEpoch || 0) + 1;
            this._consensusRenderEpoch = epoch;
            if (!msg) {
                if (this._consensusBlobRegistry) {
                    this._consensusBlobRegistry.revokeAll();
                }
                this.paretoPlotUrl = "";
                this.paretoSvgHash = "";
                this.paretoSvgRaw = "";
                this.btmPlotUrl = "";
                this.btmSvgHash = "";
                this.btmSvgRaw = "";
                return Promise.resolve({ stale404: false });
            }
            var nextRegistry = createBlobRegistry();
            var paretoPng = msg.pareto ? msg.pareto.plot_png : null;
            var paretoSvg = msg.pareto ? msg.pareto.plot : null;
            var btmPng = msg.btmEnrichment ? msg.btmEnrichment.plot_png : null;
            var btmSvg = msg.btmEnrichment ? msg.btmEnrichment.plot : null;

            return Promise.all([
                resolvePlotMediaSlot(paretoPng, paretoSvg, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(btmPng, btmSvg, nextRegistry, { cancelToken: cancelToken })
            ]).then(function(slots) {
                if (self._isDestroyed || epoch !== self._consensusRenderEpoch) {
                    nextRegistry.revokeAll();
                    return { stale404: false };
                }
                var pSlot = slots[0];
                var bSlot = slots[1];
                if ((pSlot && pSlot.stale404) || (bSlot && bSlot.stale404)) {
                    nextRegistry.revokeAll();
                    return { stale404: true };
                }
                if (self._consensusBlobRegistry) {
                    self._consensusBlobRegistry.revokeAll(450);
                }
                self._consensusBlobRegistry = nextRegistry;

                self.paretoPlotUrl = pSlot && pSlot.url ? pSlot.url : "";
                self.paretoSvgHash = pSlot && pSlot.svgHash ? pSlot.svgHash : "";
                self.paretoSvgRaw = !self.paretoSvgHash && typeof paretoSvg === "string" ? paretoSvg : "";

                self.btmPlotUrl = bSlot && bSlot.url ? bSlot.url : "";
                self.btmSvgHash = bSlot && bSlot.svgHash ? bSlot.svgHash : "";
                self.btmSvgRaw = !self.btmSvgHash && typeof btmSvg === "string" ? btmSvg : "";

                return { stale404: false };
            });
        },
        resetConsensusState() {
            this._consensusRenderEpoch = (this._consensusRenderEpoch || 0) + 1;
            this.cancelConsensusRequest();
            if (this._consensusBlobRegistry) {
                this._consensusBlobRegistry.revokeAll();
            }
            this.consensusResult = null;
            this.consensusError = "";
            this.consensusLoadedSig = "";
            this.paretoPlotUrl = "";
            this.paretoSvgHash = "";
            this.paretoSvgRaw = "";
            this.btmPlotUrl = "";
            this.btmSvgHash = "";
            this.btmSvgRaw = "";
        },
        downloadConsensusCsv() {
            if (!this.consensusResult || !this.consensusResult.leaderboardCsvHash) {
                return;
            }
            downloadSavedObject(
                this.consensusResult.leaderboardCsvHash,
                "pandora_r" + String(this.selectedFeatureSetId) + "_consensus_leaderboard.csv"
            );
        },
        resolveParetoSvg() {
            return makePlotSvgResolver(this.paretoSvgHash || this.paretoSvgRaw || "")();
        },
        resolveBtmSvg() {
            return makePlotSvgResolver(this.btmSvgHash || this.btmSvgRaw || "")();
        },
        downloadSvgRaw(svgTarget, filename) {
            if (!svgTarget) {
                return;
            }
            downloadPlotSvgAsset(svgTarget, (filename || "consensus_plot") + ".svg");
        },
        handoffPanelToSimon() {
            var base = this.consensusResult && this.consensusResult.simonHandoff ? this.consensusResult.simonHandoff : {};
            var handoff = Object.assign({}, base);
            var feats = this.activeParetoPanelFeatures.slice();
            if (feats.length === 0) {
                return;
            }
            var objByRemapped = Object.create(null);
            var baseObjs = normalizeArray(base.panelFeatureObjects);
            for (var i = 0; i < baseObjs.length; i++) {
                var obj = baseObjs[i];
                if (obj && obj.remapped) {
                    objByRemapped[String(obj.remapped)] = obj;
                }
            }
            var dispMap = this.paretoFeatureDisplayMap;
            var matchedObjs = feats.map(function(remapped) {
                var key = String(remapped);
                if (objByRemapped[key]) {
                    return objByRemapped[key];
                }
                return {
                    remapped: key,
                    original: dispMap[key] || key
                };
            });

            var qd = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails : null;
            var rawUfid =
                handoff.fileId ||
                handoff.ufid ||
                (qd && (qd.ufid || qd.file_id || qd.fileId)) ||
                (qd && qd.selectedOptions && (qd.selectedOptions.ufid || qd.selectedOptions.fileId || (Array.isArray(qd.selectedOptions.selectedFiles) && qd.selectedOptions.selectedFiles[0]))) ||
                "";
            var numUfid = Number(rawUfid);
            if (!isNaN(numUfid) && numUfid > 0) {
                handoff.fileId = numUfid;
                handoff.ufid = numUfid;
            }

            var kVal = Number(this.selectedParetoK || handoff.optimalK1SE || feats.length);
            handoff.k = kVal;
            handoff.selectedPanelK = kVal;
            handoff.panelFeatures = feats.slice();
            handoff.featureRemappedNames = feats.slice();
            handoff.panelFeatureObjects = matchedObjs;
            handoff.featureObjects = matchedObjs;
            handoff.outcomeObject = handoff.outcomeObject || (this.consensusResult && this.consensusResult.outcomeColumn ? this.consensusResult.outcomeColumn : null);
            if (!handoff.outcomeMode) {
                handoff.outcomeMode = this.outcomeMode || "classification";
            }
            handoff.preProcess = normalizeArray(base.preProcess);
            if (this.consensusResult && this.consensusResult.pareto && this.consensusResult.pareto.panelFeaturesByK) {
                handoff.panelFeaturesByK = this.consensusResult.pareto.panelFeaturesByK;
            }
            this.$store.dispatch("setPendingSimonPanelHandoff", handoff);
            if (!isNaN(numUfid) && numUfid > 0) {
                this.$router.push({
                    path: "/apps/supervised-learning/start-analysis",
                    query: { file: String(numUfid) }
                });
            } else {
                this.$router.push({ path: "/apps/supervised-learning/start-analysis" });
            }
        },
        formatConsensusNumber(val, decimals) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(decimals || 3);
        },
        formatConsensusModelsCount(row) {
            if (!row || typeof row !== "object") {
                return "-";
            }
            if (row.nModelsPresent != null && row.totalModels != null) {
                return String(row.nModelsPresent) + " / " + String(row.totalModels);
            }
            if (row.modelsAppeared != null) {
                return String(row.modelsAppeared);
            }
            return "-";
        },
        formatConsensusStability(row) {
            if (!row || typeof row !== "object") {
                return "-";
            }
            if (row.top20AgreementPct !== null && typeof row.top20AgreementPct !== "undefined" && !isNaN(Number(row.top20AgreementPct))) {
                return Number(row.top20AgreementPct).toFixed(1) + "%";
            }
            var fb = row.stabilityPct != null ? row.stabilityPct : row.selectionFreq;
            return this.formatConsensusPercent(fb);
        },
        formatConsensusPercent(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            if (n <= 1 && n > 0) {
                n = n * 100;
            }
            return n.toFixed(1) + "%";
        },
        formatConsensusPVal(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            if (n < 0.0001) {
                return n.toExponential(2);
            }
            return n.toFixed(4);
        },
        formatConsensusEffect(row) {
            if (!row || typeof row !== "object") {
                return "-";
            }
            var parts = [];
            var hr = typeof row.hazardRatio === "number" && !isNaN(row.hazardRatio)
                ? row.hazardRatio
                : (typeof row.coxHR === "number" && !isNaN(row.coxHR) ? row.coxHR : null);
            if (hr !== null) {
                parts.push("HR=" + hr.toFixed(2));
            }
            if (typeof row.univariateCIndex === "number" && !isNaN(row.univariateCIndex)) {
                parts.push("C=" + row.univariateCIndex.toFixed(3));
            }
            if (typeof row.pearsonR === "number" && !isNaN(row.pearsonR)) {
                parts.push("r=" + row.pearsonR.toFixed(3));
            }
            if (typeof row.spearmanRho === "number" && !isNaN(row.spearmanRho)) {
                parts.push("rho=" + row.spearmanRho.toFixed(3));
            }
            if (typeof row.univariateAUROC === "number" && !isNaN(row.univariateAUROC)) {
                parts.push("AUROC=" + row.univariateAUROC.toFixed(3));
            }
            if (typeof row.log2FC === "number" && !isNaN(row.log2FC)) {
                parts.push("log2FC=" + row.log2FC.toFixed(2));
            } else if (typeof row.hedgesG === "number" && !isNaN(row.hedgesG)) {
                parts.push("g=" + row.hedgesG.toFixed(2));
            } else if (typeof row.cliffsDelta === "number" && !isNaN(row.cliffsDelta)) {
                parts.push("d=" + row.cliffsDelta.toFixed(2));
            } else if (typeof row.foldChange === "number" && !isNaN(row.foldChange)) {
                parts.push("FC=" + row.foldChange.toFixed(2));
            } else if (typeof row.effectSize === "number" && !isNaN(row.effectSize)) {
                parts.push(row.effectSize.toFixed(3));
            }
            return parts.length > 0 ? parts.slice(0, 2).join(" · ") : "-";
        },
        getConsensusRowP(row) {
            if (!row || typeof row !== "object") {
                return null;
            }
            var candidates = [row.univariatePValue, row.coxP, row.coxLogRankP, row.pValue, row.wilcoxonP, row.ttestP];
            for (var i = 0; i < candidates.length; i++) {
                if (candidates[i] !== null && typeof candidates[i] !== "undefined" && !isNaN(Number(candidates[i]))) {
                    return candidates[i];
                }
            }
            return null;
        },
        getConsensusRowQ(row) {
            if (!row || typeof row !== "object") {
                return null;
            }
            var candidates = [row.fdrQValue, row.coxQ, row.qValue, row.fdrQ, row.bhQ];
            for (var i = 0; i < candidates.length; i++) {
                if (candidates[i] !== null && typeof candidates[i] !== "undefined" && !isNaN(Number(candidates[i]))) {
                    return candidates[i];
                }
            }
            return null;
        }
    },
    watch: {
        consensusSearch: function () {
            this.consensusPage = 1;
        },
        consensusLeaderboardRows: function () {
            this.consensusPage = 1;
        },
        selectedVariableImp: function (nextList) {
            if (!Array.isArray(nextList) || nextList.length <= this.maxCollapsedSelectedTags) {
                this.showAllSelectedTags = false;
            }
        },
        "$i18n.locale": function() {
            if (Array.isArray(this._rawChartRows)) {
                this.rebuildChartFromCache();
            }
        },
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (!active) {
                if (this._debouncedRefresh && typeof this._debouncedRefresh.clear === "function") {
                    this._debouncedRefresh.clear();
                }
                if (this.listLoading || this._tableCancelSource) {
                    this._isDirty = true;
                }
                this.cancelTableRequest();
                this.cancelChartRequest();
                this.cancelConsensusRequest();
                return;
            }
            this.syncChartRouteQuery();
            if (this._isDirty && !this.isTabDisabled) {
                this._isDirty = false;
                this.handleFetchVariableImp(true);
                if (this.activeChartTab === "variable_importance_chart") {
                    this.ensureChartDataLoaded();
                }
                this.ensureConsensusLoaded();
            } else if (!this.isTabDisabled) {
                if (this.activeChartTab === "variable_importance_chart") {
                    this.ensureChartDataLoaded();
                }
                this.ensureConsensusLoaded();
            }
        },
        activeChartTab(nextTab) {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
                this.syncChartRouteQuery();
            }
            if (nextTab === "variable_importance_chart" && !this.isTabDisabled && this._isViewActive) {
                this.ensureChartDataLoaded();
            } else if (this.isConsensusTabActive && !this.isTabDisabled && this._isViewActive) {
                this.ensureConsensusLoaded();
            }
        },
        chartTopN() {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
            }
        },
        chartGroupBy() {
            if (!this._isHydratingVarImp) {
                this.persistVarImpState();
            }
        },
        isMobile() {
            this.$nextTick(() => {
                if (this.$refs.variableImpTable) {
                    this.$refs.variableImpTable.doLayout();
                }
            });
        },
        /** Watch for model selection change (gated by active-tab dirty flag + 250ms debounce) */
        selectedModelsIDs(newVal) {
            var prevSig = this._lastModelsSig;
            var nextSig = arraySig(newVal);
            if (nextSig === prevSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            var preserveHydrated = !prevSig || !nextSig;
            this.scheduleDirtyOrRefresh(preserveHydrated);
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this.resetConsensusState();
            this.hydrateVarImpState(false);
            this.syncChartRouteQuery();
            this.scheduleDirtyOrRefresh(true);
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.syncChartRouteQuery();
                this.scheduleDirtyOrRefresh(true);
            } else {
                this.cancelTableRequest();
                this.cancelChartRequest();
                this.cancelConsensusRequest();
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.varimp-kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 14px;
}

.varimp-kpi-card {
    padding: 10px 12px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #94a3b8;
    border-radius: 10px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
    min-width: 0;

    &.is-primary {
        border-left-color: #2563eb;
        background: linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
    }
    &.is-emerald {
        border-left-color: #10b981;
    }
    &.is-indigo {
        border-left-color: #6366f1;
    }
    &.is-amber {
        border-left-color: #f59e0b;
    }

    .vkpi-eyebrow {
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 4px;
    }

    .vkpi-main {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 6px;
        min-width: 0;
    }

    .vkpi-val {
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
    }

    .vkpi-badge {
        display: inline-flex;
        align-items: center;
        padding: 1px 7px;
        border-radius: 999px;
        background: #eff6ff;
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
    }

    .vkpi-sub {
        margin-top: 4px;
        font-size: 11.5px;
        color: #64748b;
        line-height: 1.35;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

.varimp-mode-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
    padding: 6px 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
}

.varimp-mode-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
}

.varimp-mode-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: #475569;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;

    i {
        font-size: 13px;
        color: #64748b;
    }

    &:hover {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
    }

    &.is-active {
        background: #2563eb;
        border-color: #1d4ed8;
        color: #ffffff;
        box-shadow: 0 1px 3px rgba(37, 99, 235, 0.25);

        i {
            color: #ffffff;
        }
    }
}

.varimp-consensus-popover-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.consensus-popover-body {
    padding: 4px 2px;

    .cpop-title {
        font-size: 12.5px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 10px;
        padding-bottom: 6px;
        border-bottom: 1px solid #e2e8f0;
    }

    .cpop-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 8px;
        font-size: 12px;
        color: #334155;
    }

    .cpop-label {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        min-width: 0;
    }

    .cpop-actions {
        margin-top: 10px;
        display: flex;
        justify-content: flex-end;
    }
}

.vi-th-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    white-space: nowrap;
}

@media only screen and (max-width: 1199px) {
    .varimp-kpi-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media only screen and (max-width: 639px) {
    .varimp-kpi-strip {
        grid-template-columns: minmax(0, 1fr);
    }
}
.filter-and-tags-container {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-sizing: border-box;
}

.selected-features-bar {
    margin-top: 10px;
    padding: 8px 10px;
    background-color: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 8px;
}

.selected-features-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 8px;
    margin-bottom: 6px;

    .selected-features-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .explain-pdp-btn {
        padding: 4px 10px;
        font-size: 11.5px;
        font-weight: 600;
    }

    .selected-count-pill {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 999px;
        background-color: #dcfce7;
        color: #166534;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.3;

        &.is-over-limit {
            background-color: #fef3c7;
            color: #92400e;
        }
    }

    .clear-features-btn {
        padding: 0 4px;
        font-size: 12px;
        font-weight: 600;
        color: #475569;

        &:hover {
            color: #dc2626;
        }
    }
}

.explain-top-pdp-btn {
    padding: 5px 10px;
    font-weight: 600;
}

.row-explain-btn {
    padding: 2px 4px;
    font-size: 13px;
    color: #2563eb;

    &:hover {
        color: #1d4ed8;
    }
}

.feature-tag-container {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    overflow: auto;

    .el-tag {
        margin: 0;
    }
}

.filter-form {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    width: 100%;

    /deep/ .el-form-item {
        margin-bottom: 0;
        margin-right: 0;
        max-width: 100%;
    }
}

.var-imp-table-wrap {
    position: relative;
    margin-top: 10px;
}

.var-imp-table {
    min-height: 0;
    border-radius: 8px;
    overflow: hidden;

    /deep/ th.el-table__cell,
    /deep/ th {
        background-color: #f8fafc;
        color: #475569;
        font-size: 11.5px;
        font-weight: 600;
        padding: 6px 0;
    }

    /deep/ td.el-table__cell,
    /deep/ td {
        padding: 5px 0;
        font-size: 12px;
    }

    /deep/ .el-table__empty-block {
        min-height: 88px;
    }
}

.cell-model-code {
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 11.5px;
    color: #334155;
}

.feature-name-ellipsis {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: #0f172a;
}

.pagination-container {
    margin-top: 10px;
}

.varimp-empty-prompt {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px;
    background-color: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    color: #334155;

    &.is-warning {
        background-color: #fffbeb;
        border-color: #fcd34d;

        .prompt-icon {
            color: #d97706;
            background-color: #fef3c7;
        }
    }

    .prompt-body {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        flex: 1 1 240px;
        min-width: 0;
    }

    .prompt-icon {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 17px;
        color: #2563eb;
        background-color: #eff6ff;
    }

    .prompt-copy {
        min-width: 0;
    }

    .prompt-title {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.35;
    }

    .prompt-desc {
        margin-top: 2px;
        font-size: 12px;
        color: #64748b;
        line-height: 1.4;
    }

    .prompt-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }
}

.varimp-chart-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-bottom: 10px;
    padding: 6px 10px;
    background-color: #f8fafc;
    border: 1px solid #e6e8f0;
    border-radius: 8px;

    .toolbar-control {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    .toolbar-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
    }

    .toolbar-note {
        margin-left: auto;
        font-size: 11.5px;
        color: #64748b;
    }
}

.varimp-chart-surface {
    position: relative;
    min-height: 260px;
    background: #ffffff;
    border: 1px solid #e6e8f0;
    border-radius: 8px;
    padding: 8px;
    box-sizing: border-box;
}

.varimp-consensus-stage {
    position: relative;
}

@media only screen and (max-width: 1199px) {
    .varimp-table-col {
        margin-bottom: 12px;
    }
    .varimp-chart-col {
        margin-bottom: 0;
    }
}

@media only screen and (max-width: 767px) {
    .varimp-table-col {
        margin-bottom: 10px;
    }
    .var-imp-table {
        min-height: 0;
    }
    .varimp-empty-prompt {
        padding: 12px 14px;

        .prompt-actions {
            width: 100%;

            .el-button {
                width: 100%;
            }
        }
    }
    .varimp-chart-toolbar .toolbar-note {
        margin-left: 0;
        width: 100%;
    }
    .filter-form {
        gap: 6px;
        /deep/ .el-form-item.filter-select-item {
            flex: 1 1 calc(50% - 3px);
            min-width: 130px;
            .el-form-item__label {
                padding: 0 0 2px;
                line-height: 1.25;
                font-size: 12px;
            }
            .el-form-item__content,
            .el-select {
                width: 100%;
            }
        }
        /deep/ .el-form-item.filter-inline-action {
            width: auto;
            flex: 0 0 auto;
        }
        /deep/ .el-form-item.filter-export-item {
            margin-left: auto;
        }
    }
}

.consensus-config-bar {
    margin-top: 10px;
    margin-bottom: 0;
}

.consensus-error-box {
    margin-bottom: 10px;
}

.consensus-table-actions,
.consensus-action-btns,
.pareto-summary-strip,
.btm-summary-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
}

.pareto-summary-strip,
.btm-summary-pills {
    justify-content: flex-start;
}

.pareto-k-picker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #475569;
}

.pareto-ci-readout {
    font-size: 12.5px;
    color: #1e293b;
}

.pareto-feature-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
    padding: 8px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
}

.more-selected-tags-pill.is-clickable {
    cursor: pointer;
}

.consensus-pagination {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
}
</style>
