<template>
    <div class="datasetsTab-container">
        <el-row align="top">
            <el-col :span="24">
                <el-card class="box-card step-card" shadow="never">
                    <div slot="header" class="card-header-flex">
                        <div class="step-heading-group">
                            <span class="step-circle" :class="{ 'is-complete': selectedFeatureSetId > 0 }" aria-hidden="true">1</span>
                            <div class="step-title-copy">
                                <div class="card_intro">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.heading") }}</div>
                                <div class="step-helper">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.helper") }}</div>
                            </div>
                        </div>
                        <div class="models_actions_right">
                            <span v-if="activeResamplesList.length > 0" class="selection-count-badge is-neutral">
                                {{ $tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.split_count", activeResamplesList.length, { count: activeResamplesList.length }) }}
                            </span>
                            <div v-if="selectedFeatureSetId > 0 && hasDynamicDistributionTabs && queueClassesDisplay.length > 0" class="models_actions_wrap">
                                <div class="models_actions">
                                    <el-select
                                        class="classes-select"
                                        v-model="selectedClasses"
                                        multiple
                                        filterable
                                        remote
                                        default-first-option
                                        :placeholder="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.filters.exploration_classes.placeholder')"
                                        size="small"
                                        :remote-method="filterAvaliableClasses"
                                        @change="selectChangeClasses"
                                        @focus="selectSuggestClasses"
                                    >
                                        <el-option v-for="classItem in queueClassesDisplay" :key="classItem.remapped" :label="classItem.original" :value="classItem.remapped" :disabled="classItem.unique < 2"></el-option>
                                    </el-select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Main queue Resamples Table -->
                    <div class="datasets-table-stage">
                        <pandora-skeleton
                            v-if="tableLoading.resamples && displayResamples.length === 0"
                            variant="table"
                            :rows="4"
                            :columns="6"
                            :aria-label="$t('globals.page_loading')"
                        />
                        <template v-else>
                            <div v-if="tableLoading.resamples && displayResamples.length > 0" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                <span class="pandora-refresh-pill">
                                    <i class="el-icon-loading" aria-hidden="true"></i>
                                    <span>{{ $t("globals.page_loading") }}</span>
                                </span>
                            </div>
                            <el-table ref="resamplesTable" :class="{ 'pandora-stage-refreshing': tableLoading.resamples && displayResamples.length > 0 }" :data="displayResamples" :row-class-name="resamplesTableRowClass" @select-all="selectResample" @select="selectResample" row-key="resampleID" :border="false" style="width: 100%" size="medium">
                        <el-table-column type="selection" width="48" :fixed="isMobile ? false : true" reserve-selection></el-table-column>

                        <el-table-column :fixed="isMobile ? false : true" min-width="136" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.ids')" prop="dataSource" :show-overflow-tooltip="true">
                            <template slot-scope="scope">
                                <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.title')">
                                    <span v-if="isNullResample(scope.row)" class="null-twin-cell">
                                        <el-tag size="mini" type="info" effect="plain">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.permuted_null") }}</el-tag>
                                        <span v-if="scope.row.parentResampleID" class="null-parent-ref"> -&gt; #{{ scope.row.parentResampleID }}</span>
                                    </span>
                                    <span v-else-if="isRfePredictedResample(scope.row)">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.predicted") }}
                                    </span>
                                    <span v-else-if="scope.row.dataSource == 2 || scope.row.dataSource == 0">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.original_rfe") }}</span>
                                    <span v-else>
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.data_source.initial") }}
                                    </span>
                                </span>
                                <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.resample_id')">-{{ scope.row.resampleID }}</span>
                            </template>
                        </el-table-column>

                        <el-table-column
                            v-for="(performanceItem, performanceIndex) in jobDetailsData.performance"
                            :prop="'performance|' + performanceItem"
                            :key="performanceItem + '_' + performanceIndex"
                            min-width="138"
                            :label="getPerformanceVariableTitle(performanceItem)"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'resamplesTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="typeof scope.row.performance !== 'undefined' && scope.row.performance !== null && scope.row.performance[performanceItem] !== undefined && scope.row.performance[performanceItem] !== null && scope.row.performance[performanceItem] !== ''">
                                    {{ formatMetricValue(performanceItem, scope.row.performance[performanceItem]) }}
                                </span>
                                <span v-else style="font-weight: bold; color: red;">N/A</span>
                            </template>
                        </el-table-column>

                        <el-table-column :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.details')" prop="samplesTotal" min-width="144">
                            <template slot-scope="scope">
                                <span style="white-space: nowrap;">
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_total')" v-if="scope.row.samplesTotal">{{ scope.row.samplesTotal }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_training')" v-if="scope.row.samplesTotal"> - {{ scope.row.samplesTraining }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.samples_testing')" v-if="scope.row.samplesTotal"> - {{ scope.row.samplesTesting }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.total_models')" v-if="scope.row.samplesTotal"> | {{ scope.row.modelsTotal }}</span>
                                    <span :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.total_features')" v-if="scope.row.featuresTotal"> - {{ scope.row.featuresTotal }}</span>
                                </span>
                            </template>
                        </el-table-column>

                        <el-table-column align="center" class-name="settings" :fixed="isMobile ? false : 'right'" width="124" :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.actions')">
                            <template slot="header">
                                <el-popover v-if="tableFiltersOrder['resamplesTable'].length > 0" placement="left" :trigger="isCompact ? 'click' : 'hover'">
                                    <el-card class="box-card">
                                        <div slot="header" class="clearfix">
                                            <el-button @click="clearTableFilter('resamplesTable')" type="text">{{ $t("globals.buttons.clear_all_filters") }}</el-button>
                                        </div>
                                        <div v-for="(item, index) in tableFiltersOrder['resamplesTable']" :key="item" class="text item">
                                            {{ index + 1 + ". " + item }}
                                        </div>
                                    </el-card>
                                    <el-button slot="reference" type="primary" size="mini">
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.filters.count_button", { count: tableFiltersOrder['resamplesTable'].length }) }}
                                    </el-button>
                                </el-popover>
                                <span v-else>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.actions") }}</span>
                            </template>
                            <template slot-scope="scope">
                                <el-button-group style="display: inline-flex; flex-wrap: nowrap;">
                                    <el-button size="mini" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.download.title')" type="success" icon="el-icon-download" @click="handleOperations('downloadResample', scope.row)"></el-button>
                                    <el-button size="mini" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.title')" type="danger" icon="el-icon-delete" @click="handleOperations('deleteResample', scope.row)"></el-button>
                                </el-button-group>
                            </template>
                        </el-table-column>
                            </el-table>
                        </template>
                    </div>
                    <el-pagination background :small="isMobile" @size-change="paginateResamplesSizeChange" @current-change="paginateResamples" :current-page.sync="paginateResamplesData.currentPage" :page-sizes="[5, 10, 25, 50]" :page-size="paginateResamplesData.page_size" :layout="paginationLayout" :total="paginateResamplesData.total_items" :disabled="paginateResamplesData.total_items <= 5"></el-pagination>
                </el-card>
            </el-col>
        </el-row>
        <el-row align="top" style="margin-top: 14px">
            <el-col :span="24">
                <el-card class="box-card step-card" shadow="never">
                    <div slot="header" class="card-header-flex">
                        <div class="step-heading-group">
                            <span class="step-circle" :class="{ 'is-complete': selectedModelsIDs.length > 0 }" aria-hidden="true">2</span>
                            <div class="step-title-copy">
                                <div class="card_intro">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.heading") }}</div>
                                <div class="step-helper">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.helper") }}</div>
                            </div>
                        </div>
                        <div class="models_actions models-header-actions">
                            <span
                                v-if="selectedFeatureSetId > 0 && activeModelsList.length > 0"
                                class="selection-count-badge"
                                :class="selectedModelsIDs.length > 0 ? 'is-active' : 'is-neutral'"
                            >
                                {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.selected_of_total", { selected: selectedModelsIDs.length, total: validModelsCount }) }}
                            </span>
                            <el-button
                                v-if="validModelsCount > 0"
                                size="mini"
                                plain
                                round
                                @click="toggleSelectAllModels"
                            >
                                {{ allValidModelsSelected ? $t("globals.common.clear") : $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.actions.select_all") }}
                            </el-button>
                            <el-button
                                v-if="selectedModelsIDs.length > 0 && !allValidModelsSelected"
                                size="mini"
                                type="text"
                                class="clear-selection-link"
                                @click="clearSelectedModels"
                            >
                                {{ $t("globals.common.clear") }}
                            </el-button>
                            <el-button
                                v-if="tableFiltersOrder['modelDetailsTable'].length > 0"
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-refresh-left"
                                @click="clearTableFilter('modelDetailsTable')"
                            >
                                {{ $t("globals.buttons.clear_all_filters") }} ({{ tableFiltersOrder['modelDetailsTable'].length }})
                            </el-button>
                            <div v-if="selectedModelsIDs.length > 0" class="models-toolbar-actions">
                                <help-tooltip :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.actions.predict_csv_tooltip')" placement="top">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        round
                                        icon="el-icon-cpu"
                                        class="predict-cohort-btn"
                                        @click="openPredictDialog(null)"
                                    >
                                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.actions.predict_csv", { count: selectedModelsIDs.length }) }}
                                    </el-button>
                                </help-tooltip>
                                <el-button-group>
                                    <el-button size="mini" :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.download.title')" type="success" icon="el-icon-download" @click="handleOperations('downloadModels', null)"></el-button>
                                    <!-- TODO
                                    <el-button
                                        size="small"
                                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.deploy.title')"
                                        type="success"
                                        icon="el-icon-share"
                                        @click="handleOperations('deployModels', null)"
                                    ></el-button>
                                    <el-button
                                        size="small"
                                        :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.title')"
                                        type="danger"
                                        icon="el-icon-delete"
                                        @click="handleOperations('deleteModels', null)"
                                    ></el-button>
                                    -->
                                </el-button-group>
                            </div>
                        </div>
                    </div>
                    <div
                        v-if="selectedResampleChanceBanner"
                        class="chance-threshold-banner"
                        role="status"
                    >
                        <div class="chance-banner-main">
                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                            <span>
                                <strong>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.title") }}</strong>
                                · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.sample_info", { nTest: selectedResampleChanceBanner.nTest, numClasses: selectedResampleChanceBanner.numClasses }) }}
                                · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.theoretical_label") }} <strong>{{ selectedResampleChanceBanner.theoreticalPct }}</strong>
                                ({{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.alpha05_cutoff") }} <strong>{{ selectedResampleChanceBanner.alpha05Pct }}</strong><span v-if="selectedResampleChanceBanner.alpha01Pct">, {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.alpha01_cutoff") }} <strong>{{ selectedResampleChanceBanner.alpha01Pct }}</strong></span>)
                                <span v-if="selectedResampleChanceBanner.nirPct">
                                    · {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.nir_label") }} <strong>{{ selectedResampleChanceBanner.nirPct }}</strong>
                                    ({{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.chance_banner.alpha05_cutoff") }} <strong>{{ selectedResampleChanceBanner.nirAlpha05Pct }}</strong>)
                                </span>
                            </span>
                        </div>
                    </div>

                    <!-- Model Details data -->
                    <div class="datasets-table-stage">
                        <pandora-skeleton
                            v-if="tableLoading.models && displayModels.length === 0"
                            variant="table"
                            :rows="5"
                            :columns="6"
                            :aria-label="$t('globals.page_loading')"
                        />
                        <template v-else>
                            <div v-if="tableLoading.models && displayModels.length > 0" class="pandora-refresh-overlay" role="status" aria-live="polite">
                                <span class="pandora-refresh-pill">
                                    <i class="el-icon-loading" aria-hidden="true"></i>
                                    <span>{{ $t("globals.page_loading") }}</span>
                                </span>
                            </div>
                            <el-table ref="modelDetailsTable" :class="{ 'pandora-stage-refreshing': tableLoading.models && displayModels.length > 0 }" :data="displayModels" @select-all="handleModelsSelectionChange" @select="handleModelsSelectionChange" row-key="modelID" :empty-text="modelsTableEmptyText" :border="false" style="width: 100%" size="medium">
                        <el-table-column type="selection" width="48" :fixed="isMobile ? false : true" reserve-selection :selectable="checkModelsSelectionChange"></el-table-column>
                        <el-table-column
                            :fixed="isMobile ? false : true"
                            align="center"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.header.resample_id')"
                            prop="modelID"
                            width="100"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span>{{ scope.row.modelID }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            :fixed="isMobile ? false : true"
                            min-width="190"
                            prop="modelName"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.header.model_name')"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <div class="model-name-cell">
                                    <span v-if="scope.row.status > 0" class="el-icon-success"></span>
                                    <el-tooltip v-else class="item" effect="dark" placement="top-start">
                                        <div slot="content">
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.messages.failed_model") }}
                                        </div>
                                        <span class="el-icon-warning"></span>
                                    </el-tooltip>
                                    <span class="model-name-text">{{ scope.row.modelName || "N/A" }}</span>
                                    <el-tooltip
                                        v-if="scope.row.chanceStats && scope.row.chanceStats.smallSampleWarning === true"
                                        placement="top"
                                        :content="formatChanceTooltip(scope.row.chanceStats)"
                                    >
                                        <el-tag size="mini" type="warning" class="model-chance-tag">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.tags.small_sample_chance") }}</el-tag>
                                    </el-tooltip>
                                    <el-tooltip
                                        v-else-if="scope.row.chanceStats && scope.row.chanceStats.passesSmallSampleAlpha05 === true"
                                        placement="top"
                                        :content="formatChanceTooltip(scope.row.chanceStats)"
                                    >
                                        <el-tag size="mini" type="success" class="model-chance-tag">
                                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.tags.p_value", { value: formatShortPValue(scope.row.chanceStats.binomPValueTheoretical) }) }}
                                        </el-tag>
                                    </el-tooltip>
                                </div>
                            </template>
                        </el-table-column>
                        <el-table-column
                            v-for="(performanceItem, performanceIndex) in jobDetailsData.performance"
                            :prop="'performance|' + performanceItem"
                            :key="performanceItem + '_' + performanceIndex"
                            min-width="138"
                            :label="getPerformanceVariableTitle(performanceItem)"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="typeof scope.row.performance !== 'undefined' && scope.row.performance !== null && scope.row.performance[performanceItem] !== undefined && scope.row.performance[performanceItem] !== null && scope.row.performance[performanceItem] !== ''">
                                    {{ formatMetricValue(performanceItem, scope.row.performance[performanceItem]) }}
                                </span>
                                <span v-else style="font-weight: bold; color: red;">N/A</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            v-if="hasAnyNullComparison"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.header.delta_vs_null')"
                            min-width="155"
                        >
                            <template slot-scope="scope">
                                <span v-if="scope.row.nullComparison" class="null-delta-text">
                                    {{ formatNullDeltaSummary(scope.row.nullComparison) }}
                                </span>
                                <span v-else>-</span>
                            </template>
                        </el-table-column>
                        <el-table-column
                            align="center"
                            prop="processing_time"
                            min-width="125"
                            :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.header.processing_time')"
                            :show-overflow-tooltip="true"
                            :render-header="
                                (h, { column, store }) => {
                                    return renderFilterHeader(h, { column, store }, 'modelDetailsTable');
                                }
                            "
                        >
                            <template slot-scope="scope">
                                <span v-if="scope.row.processing_time">{{ scope.row.processing_time | millisecondsToStr }}</span>
                                <span v-else>N/A</span>
                            </template>
                        </el-table-column>
                            </el-table>
                        </template>
                    </div>
                    <el-pagination background :small="isMobile" @current-change="paginateModels" :current-page.sync="paginateModelsData.currentPage" :page-size="paginateModelsData.page_size" :layout="compactPaginationLayout" :total="paginateModelsData.total_items" :disabled="paginateModelsData.total_items <= 5"></el-pagination>
                </el-card>
            </el-col>
        </el-row>
        <el-row v-if="selectedFeatureSetId > 0" ref="analysisStepSection" class="analysis-step-section">
            <el-col :span="24">
                <div class="analysis-section-header">
                    <div class="step-heading-group">
                        <span class="step-circle" :class="{ 'is-complete': selectedModelsIDs.length > 0 }" aria-hidden="true">3</span>
                        <div class="step-title-copy">
                            <div class="card_intro">{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.analysis_section.heading") }}</div>
                            <div class="step-helper">{{ activeSubTabDescription }}</div>
                        </div>
                    </div>
                </div>

                <div
                    v-if="selectedModelsIDs.length === 0 && activeModelsList.length > 0"
                    class="model-prompt-banner"
                    role="status"
                >
                    <div class="prompt-banner-main">
                        <i class="el-icon-info prompt-banner-icon" aria-hidden="true"></i>
                        <span class="prompt-banner-text">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.analysis_section.select_models_prompt") }}
                        </span>
                    </div>
                    <el-button
                        v-if="validModelsCount > 0"
                        size="mini"
                        type="primary"
                        round
                        icon="el-icon-magic-stick"
                        class="prompt-banner-btn"
                        @click="selectTopModels(3)"
                    >
                        {{ $tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.analysis_section.select_top_models", topAutoSelectCount, { count: topAutoSelectCount }) }}
                    </el-button>
                </div>

                <el-tabs v-model="activeDatasetSubTabName" type="card" class="analysis-sub-tabs">
                    <el-tab-pane
                        v-for="item in allDatasetSubTabs"
                        :label="item.label"
                        :key="item.key"
                        :name="item.key"
                        :disabled="isSubTabDisabled(item)"
                    >
                        <help-tooltip slot="label" :content="getSubTabDisabledHint(item)" :disabled="!isSubTabDisabled(item)" placement="top">
                            <span class="sub-tab-label">
                                <i :class="item.icon" class="sub-tab-icon" aria-hidden="true"></i>
                                <span>{{ item.label }}</span>
                                <span
                                    v-if="isSubTabDisabled(item) && item.restriction_details >= 2 && selectedModelsIDs.length > 0"
                                    class="tab-req-pill"
                                >
                                    {{ item.restriction_details }}+
                                </span>
                            </span>
                        </help-tooltip>
                        <keep-alive>
                            <sub-tab-pane
                                v-if="activeDatasetSubTabName === item.key && !isSubTabDisabled(item)"
                                :currentView="item.view"
                                :columnName="item.key"
                                :isTabDisabled="isSubTabDisabled(item)"
                                :isActive="activeDatasetSubTabName === item.key"
                                :jobDetailsData="jobDetailsData"
                                :outcomeMode="resolvedOutcomeMode"
                                :selectedResample="selectedResample"
                                :selectedModels="selectedModels"
                                :selectedModelsIDs="selectedModelsIDs"
                                :explainFeaturesRequest="explainFeaturesRequest"
                                @explain-features="handleExplainFeatures"
                            ></sub-tab-pane>
                            <!-- inactive components will be cached! -->
                        </keep-alive>
                    </el-tab-pane>
                </el-tabs>
            </el-col>
        </el-row>
        <predict-cohort-dialog
            v-if="predictDialogVisible"
            :visible.sync="predictDialogVisible"
            :resample-id="selectedFeatureSetId"
            :queue-id="currentQueueIdForPredict"
            :selected-models="predictTargetModels"
            @saved-to-workspace="handlePredictionSavedToWorkspace"
            @prediction-complete="$emit('external-cohort-complete', $event)"
            @explain-features="handleExplainFeatures"
        ></predict-cohort-dialog>
    </div>
</template>
<script>
import { deleteDatasetResampleTask as ApiDeleteDatasetResampleTask, genarateFileDownloadLink as ApiGenarateFileDownloadLink } from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { parseTime } from "@/filters";
import { tableSorting } from "@/utils/helpers";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt, parseIntList } from "@/utils/viewState";
import { updateExplorationStage, consumePendingExplainFeatures } from "@/utils/closedLoopSession";
import { dismissAllTooltips } from "@/utils/tooltipGuard";

import subTabPane from "./components/subTabPane";
import { downloadItemsTemplate } from "@/utils/templates.js";

import { firstBy } from "thenby";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";
var CORE_SUB_TAB_KEYS = ["varImp", "summaryTab", "rocAnalysisTab", "modelInterpretationTab", "samrAnalysisTab", "permutationChanceTab"];
var VALID_RESAMPLE_PAGE_SIZES = [5, 10, 25, 50];
var LOWER_IS_BETTER_METRICS = {
    RMSE: true,
    TrainRMSE: true,
    MAE: true,
    TrainMAE: true,
    MedAE: true,
    TrainlogLoss: true,
    PredictLogLoss: true,
    LogRankPValue: true,
    IntegratedBrier: true
};

function patchQueueSessionState(queueId, patch) {
    if (!queueId || !patch || typeof patch !== "object") {
        return;
    }
    var scope = "exp:q" + String(queueId);
    var existing = readSessionState(scope, {});
    var base = existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
    writeSessionState(scope, Object.assign({}, base, patch));
}

function firstQueryScalar(val) {
    if (Array.isArray(val)) {
        return val.length > 0 ? val[0] : undefined;
    }
    return val;
}

function queryToCsv(val) {
    if (Array.isArray(val)) {
        return val.join(",");
    }
    return val;
}

function clampPage(pageNumber, totalItems, pageSize) {
    var safeSize = typeof pageSize === "number" && pageSize > 0 ? pageSize : 5;
    var maxPage = Math.max(1, Math.ceil((Number(totalItems) || 0) / safeSize));
    var parsed = parsePositiveInt(pageNumber);
    if (parsed === null) {
        return 1;
    }
    return Math.min(parsed, maxPage);
}

function intArraySig(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "";
    }
    return arr
        .map(function(v) {
            return String(v);
        })
        .join(",");
}

function computeNonMutatingMinMax(rows, propName, isPerformance, decimalPoint) {
    if (!Array.isArray(rows) || rows.length === 0) {
        return [0, 0, 0];
    }
    var min = Infinity;
    var max = -Infinity;
    var found = false;

    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if (!row || typeof row !== "object") {
            continue;
        }
        var raw = isPerformance ? (row.performance && typeof row.performance === "object" ? row.performance[propName] : undefined) : row[propName];
        if (raw === undefined || raw === null || raw === "") {
            continue;
        }
        var num = parseFloat(raw);
        if (!isNaN(num) && isFinite(num)) {
            if (num < min) {
                min = num;
            }
            if (num > max) {
                max = num;
            }
            found = true;
        }
    }

    if (!found) {
        return [0, 0, 0];
    }

    min = Number(min.toFixed(decimalPoint));
    max = Number(max.toFixed(decimalPoint));

    var step = Number(((max - min) / 10).toFixed(decimalPoint));
    if (!isFinite(step) || step <= 0 || min === max) {
        step = decimalPoint > 0 ? 0.01 : 1;
    }

    return [min, max, step];
}

function isNumericMetricValid(value) {
    if (value === undefined || value === null || value === "") {
        return false;
    }
    var num = Number(value);
    return !isNaN(num) && isFinite(num);
}

function isPerformanceValid(performance) {
    if (!performance || typeof performance !== "object") {
        return false;
    }
    return Object.keys(performance).some(function(key) {
        return isNumericMetricValid(performance[key]);
    });
}

function isModelSelectable(model) {
    return Boolean(model && model.status > 0 && model.performance && isPerformanceValid(model.performance));
}

function isResampleSelectable(row) {
    return Boolean(row && Number(row.modelsTotal) > 0 && Number(row.dataSource) !== 2);
}

function isNullTwinRow(row) {
    return Boolean(row && (row.isPermutedNull === true || Number(row.dataSource) === 3));
}

function pickDefaultResample(resamplesList) {
    var list = Array.isArray(resamplesList) ? resamplesList : [];
    var realFallback = null;
    var nullFallback = null;
    for (var i = 0; i < list.length; i++) {
        var row = list[i];
        if (!isResampleSelectable(row)) {
            continue;
        }
        var isNullRow = isNullTwinRow(row);
        if (Number(row.dataSource) === 1 && !isNullRow) {
            return row;
        }
        if (!isNullRow && !realFallback) {
            realFallback = row;
        } else if (!nullFallback) {
            nullFallback = row;
        }
    }
    return realFallback || nullFallback;
}

function pickTopValidModels(modelsList, perfMetrics, maxCount) {
    var list = Array.isArray(modelsList) ? modelsList : [];
    var limit = typeof maxCount === "number" && maxCount > 0 ? maxCount : 3;
    var primaryMetric = Array.isArray(perfMetrics) && perfMetrics.length > 0 ? perfMetrics[0] : null;
    var lowerIsBetter = Boolean(primaryMetric && LOWER_IS_BETTER_METRICS[primaryMetric]);
    var valid = [];

    for (var i = 0; i < list.length; i++) {
        var model = list[i];
        if (!isModelSelectable(model)) {
            continue;
        }
        var score = lowerIsBetter ? Infinity : -Infinity;
        if (primaryMetric && model.performance && model.performance[primaryMetric] !== undefined && model.performance[primaryMetric] !== null && model.performance[primaryMetric] !== "") {
            var parsed = parseFloat(model.performance[primaryMetric]);
            if (!isNaN(parsed) && isFinite(parsed)) {
                score = parsed;
            }
        }
        valid.push({ model: model, idx: i, score: score });
    }

    if (primaryMetric && valid.length > 1) {
        var hasAnyScore = valid.some(function(entry) {
            return lowerIsBetter ? entry.score < Infinity : entry.score > -Infinity;
        });
        if (hasAnyScore) {
            valid.sort(function(a, b) {
                if (b.score !== a.score) {
                    return lowerIsBetter ? a.score - b.score : b.score - a.score;
                }
                return a.idx - b.idx;
            });
        }
    }

    var count = Math.min(limit, valid.length);
    var out = [];
    for (var j = 0; j < count; j++) {
        out.push(valid[j].model);
    }
    return out;
}

export default {
    name: "datasetsTab",
    mixins: [responsiveMixin],
    props: {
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
    components: {
        subTabPane,
        PredictCohortDialog: () => import("@/views/apps/supervised_learning/exploration/components/PredictCohortDialog")
    },
    data() {
        return {
            datasetsTabLoading: false,
            predictDialogVisible: false,
            predictTargetModels: [],
            explainFeaturesRequest: null,
            tableLoading: {
                resamples: false,
                models: false
            },

            tableFilters: {
                resamplesTable: {},
                modelDetailsTable: {}
            },
            tableFiltersOrder: {
                resamplesTable: [],
                modelDetailsTable: []
            },
            tableFiltersLocked: {
                resamplesTable: [],
                modelDetailsTable: []
            },
            activeDatasetSubTabName: "varImp",
            paginateResamplesData: {
                currentPage: 1,
                page_size: 5,
                total_items: 0
            },
            paginateModelsData: {
                currentPage: 1,
                page_size: 5,
                total_items: 0
            },
            // Copy of this.jobDetailsData.resamplesList
            activeResamplesList: [],
            // Holder for only rows on current table page
            displayResamples: [],
            // Filtered copy of models for selected resample
            activeModelsList: [],
            displayModels: [],

            selectedModels: [],
            modelsExplicitlyCleared: false,
            datasetsTabMapOptionsTemplate: [
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.variableImportanceTab.title"),
                    view: "variableImportanceTab",
                    key: "varImp",
                    icon: "el-icon-s-data",
                    restriction: "selectedModels",
                    restriction_details: -1
                    // If restriction (selectedModels) is array this is more or eq.. >=1 it will pass
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.summaryTab.title"),
                    view: "summaryTab",
                    key: "summaryTab",
                    icon: "el-icon-data-board",
                    restriction: "selectedModels",
                    restriction_details: 1
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.rocAnalysisTab.title"),
                    view: "rocAnalysisTab",
                    key: "rocAnalysisTab",
                    icon: "el-icon-data-line",
                    restriction: "selectedModels",
                    restriction_details: 1
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.modelInterpretationTab.title"),
                    view: "modelInterpretationTab",
                    key: "modelInterpretationTab",
                    icon: "el-icon-discover",
                    restriction: "selectedModels",
                    restriction_details: 1
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.samrAnalysisTab.title"),
                    view: "samrAnalysisTab",
                    key: "samrAnalysisTab",
                    icon: "el-icon-s-marketing",
                    restriction: "selectedFeatureSetId"
                },
                {
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.permutationChanceTab.title"),
                    view: "permutationChanceTab",
                    key: "permutationChanceTab",
                    icon: "el-icon-s-opportunity",
                    restriction: "selectedModels",
                    restriction_details: 1
                }
            ],
            queueClassesDisplay: [],
            selectedClasses: []
        };
    },
    computed: {
        resolvedOutcomeMode() {
            if (this.outcomeMode === "regression" || this.outcomeMode === "survival" || this.outcomeMode === "classification") {
                return this.outcomeMode;
            }
            var qd = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails : null;
            if (qd && qd.selectedOptions && qd.selectedOptions.outcomeMode) {
                return String(qd.selectedOptions.outcomeMode);
            }
            var resamples = this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList : [];
            if (resamples.length > 0 && resamples[0]) {
                var pt = Number(resamples[0].problemType);
                if (pt === 4) {
                    return "survival";
                }
                if (pt === 2) {
                    return "regression";
                }
            }
            return "classification";
        },
        selectedResample() {
            var resamples = this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList : [];
            var targetId = Number(this.selectedFeatureSetId || 0);
            if (!targetId) {
                return null;
            }
            for (var i = 0; i < resamples.length; i++) {
                if (resamples[i] && Number(resamples[i].resampleID) === targetId) {
                    return resamples[i];
                }
            }
            return null;
        },
        selectedResampleChanceBanner() {
            if (this.resolvedOutcomeMode !== "classification" || !this.selectedResample || !this.selectedResample.chanceStats) {
                return null;
            }
            var cs = this.selectedResample.chanceStats;
            if (!cs.nTest || !cs.theoreticalChance) {
                return null;
            }
            var thresholds = cs.thresholds || {};
            var theoTh = thresholds.theoretical || {};
            var nirTh = thresholds.nir || {};
            var pct = function(v) {
                if (typeof v !== "number" || isNaN(v)) {
                    return "";
                }
                return (v * 100).toFixed(1) + "%";
            };
            return {
                nTest: cs.nTest,
                numClasses: cs.numClasses || 2,
                theoreticalPct: pct(cs.theoreticalChance),
                alpha05Pct: pct(theoTh.alpha05),
                alpha01Pct: pct(theoTh.alpha01),
                nirPct: pct(cs.majorityClassNIR),
                nirAlpha05Pct: pct(nirTh.alpha05)
            };
        },
        hasAnyNullComparison() {
            var models = Array.isArray(this.activeModelsList) ? this.activeModelsList : [];
            return models.some(function(m) {
                return Boolean(m && m.nullComparison && typeof m.nullComparison === "object");
            });
        },
        /** Hide exploration class selector unless dynamic distribution tab components are registered */
        hasDynamicDistributionTabs() {
            var comps = subTabPane && subTabPane.components ? subTabPane.components : null;
            return Boolean(comps && (comps.booleanDistributionTab || comps.otherDistributionTab));
        },
        /** Always keep core analysis tabs visible (upgrade stale persisted icons without dropping dynamic class tabs) */
        allDatasetSubTabs() {
            var stored = Array.isArray(this.datasetsTabMapOptions) ? this.datasetsTabMapOptions : [];
            var mode = this.resolvedOutcomeMode;
            var self = this;
            var base = "views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.";
            var coreTabs = this.datasetsTabMapOptionsTemplate.map(function(tpl) {
                var cloned = Object.assign({}, tpl);
                if (cloned.key === "varImp") {
                    cloned.label = self.$t(base + "variableImportanceTab.title");
                } else if (cloned.key === "summaryTab") {
                    cloned.restriction_details = 1;
                    cloned.label = self.$t(base + "summaryTab.title");
                } else if (cloned.key === "rocAnalysisTab") {
                    if (mode === "survival") {
                        cloned.label = self.$t(base + "rocAnalysisTab.title_survival");
                    } else if (mode === "regression") {
                        cloned.label = self.$t(base + "rocAnalysisTab.title_regression");
                    } else {
                        cloned.label = self.$t(base + "rocAnalysisTab.title");
                    }
                } else if (cloned.key === "modelInterpretationTab") {
                    cloned.label = self.$t(base + "modelInterpretationTab.title");
                } else if (cloned.key === "samrAnalysisTab") {
                    cloned.label = self.$t(base + "samrAnalysisTab.title");
                } else if (cloned.key === "permutationChanceTab") {
                    cloned.label = self.$t(base + "permutationChanceTab.title");
                }
                return cloned;
            });
            var dynamicTabs = stored.filter(function(item) {
                return item && item.isDynamicClass === true;
            });
            return coreTabs.concat(dynamicTabs);
        },
        visibleDatasetSubTabs() {
            var list = this.allDatasetSubTabs;
            var self = this;
            return list.filter(function(item) {
                return !self.isTabDisabled(item);
            });
        },
        validActiveModels() {
            var list = Array.isArray(this.activeModelsList) ? this.activeModelsList : [];
            return list.filter(function(model) {
                return isModelSelectable(model);
            });
        },
        validModelsCount() {
            return this.validActiveModels.length;
        },
        topAutoSelectCount() {
            return Math.min(3, this.validModelsCount);
        },
        allValidModelsSelected() {
            return this.validModelsCount > 0 && this.selectedModelsIDs.length >= this.validModelsCount;
        },
        modelsTableEmptyText() {
            if (this.selectedFeatureSetId <= 0 && this.activeResamplesList.length > 0) {
                return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.empty_select_split");
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.no_data");
        },
        activeSubTabDescription() {
            var rocDesc = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.rocAnalysisTab_classification");
            if (this.resolvedOutcomeMode === "survival") {
                rocDesc = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.rocAnalysisTab_survival");
            } else if (this.resolvedOutcomeMode === "regression") {
                rocDesc = this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.rocAnalysisTab_regression");
            }
            var descriptions = {
                varImp: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.varImp"),
                summaryTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.summaryTab"),
                rocAnalysisTab: rocDesc,
                modelInterpretationTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.modelInterpretationTab"),
                samrAnalysisTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.samrAnalysisTab"),
                permutationChanceTab: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.permutationChanceTab")
            };
            return descriptions[this.activeDatasetSubTabName] || this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.descriptions.default");
        },
        currentQueueIdForPredict() {
            return this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
        },
        currentResampleModels() {
            var models = this.jobDetailsData && Array.isArray(this.jobDetailsData.modelsList) ? this.jobDetailsData.modelsList : [];
            var targetId = this.selectedFeatureSetId;
            if (!targetId) {
                return [];
            }
            return models.filter(function(model) {
                return model && Number(model.resampleID) === Number(targetId);
            });
        },
        /** Precomputed min/max/step per table + column property (zero render-time cloning or $set) */
        columnMinMaxMap() {
            var resamples = this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList : [];
            var models = this.currentResampleModels;
            var perfMetrics = this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];

            var resamplesMap = Object.create(null);
            var modelsMap = Object.create(null);

            for (var i = 0; i < perfMetrics.length; i++) {
                var metric = perfMetrics[i];
                var propKey = "performance|" + metric;
                resamplesMap[propKey] = computeNonMutatingMinMax(resamples, metric, true, 2);
                modelsMap[propKey] = computeNonMutatingMinMax(models, metric, true, 2);
            }

            modelsMap.modelID = computeNonMutatingMinMax(models, "modelID", false, 0);
            modelsMap.modelName = [0, 0, 0];
            modelsMap.processing_time = computeNonMutatingMinMax(models, "processing_time", false, 0);

            return {
                resamplesTable: resamplesMap,
                modelDetailsTable: modelsMap
            };
        },
        selectedQueueID() {
            return this.$store.getters.pandoraExplorationSelectedQueueID;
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
        datasetsTabMapOptions: {
            get() {
                return this.$store.getters.datasetsTabMapOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDatasetsTabMapOptions", value);
            }
        }
    },
    created() {
        this._autoSelectedResampleId = null;
        this._userClearedResampleForQueue = null;
        this._lastQueueId = null;
        this._hydratedQueueId = null;
        this._isHydratingQueue = true;
        this._pendingDesiredSubTab = null;
        this._pendingResamplePage = null;
        this._hadExplicitResamplePage = false;
        this._pendingModelsPage = null;
        this._isDeactivated = false;
        this._lastSyncedModelsSig = "";
        this._explainReqCounter = 0;
        this._lastClosedLoopSyncSig = "";
        this._isRestoringClasses = false;
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isDeactivated = false;
        this.datasetsTabMapOptions = this.syncCoreTabsMetadata(this.datasetsTabMapOptions);
        var loadedQid = this.jobDetailsData && this.jobDetailsData.queueDetails ? parsePositiveInt(this.jobDetailsData.queueDetails.id) : null;
        var routeQid = this.$route && this.$route.query ? parsePositiveInt(firstQueryScalar(this.$route.query.queue)) : null;
        var storeQid = parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID);
        var initialQid = loadedQid || routeQid || storeQid;

        if (loadedQid !== null) {
            this._lastQueueId = loadedQid;
        }
        this.hydrateQueueLocalState(initialQid);

        if (this.jobDetailsData && Array.isArray(this.jobDetailsData.resamplesList) && this.jobDetailsData.resamplesList.length > 0) {
            this.activeResamplesList = this.jobDetailsData.resamplesList.slice();
            this._hadExplicitResamplePage = this._pendingResamplePage !== null;
            var initialPage = clampPage(this._pendingResamplePage || 1, this.activeResamplesList.length, this.paginateResamplesData.page_size);
            this._pendingResamplePage = null;
            this.paginateResamples(initialPage, true);
            this.initSelectedResample(this.activeResamplesList);
        }
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this._isDeactivated = false;
        if (!this._isHydratingQueue && this._lastQueueId && this.isOnExplorationRoute()) {
            var urlQ = this.$route && this.$route.query ? parsePositiveInt(firstQueryScalar(this.$route.query.queue)) : null;
            var storeQ = this.$store.getters.pandoraExplorationSelectedQueueID;
            var targetQ = urlQ !== null ? String(urlQ) : String(storeQ || "");
            if (targetQ && targetQ === String(this._lastQueueId)) {
                var rawUrlTab = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.tab) : undefined;
                if (typeof rawUrlTab === "string" && rawUrlTab && rawUrlTab !== this.activeDatasetSubTabName && this.isAllowedSubTabKey(rawUrlTab)) {
                    var targetTabObj = this.allDatasetSubTabs.find(function(t) {
                        return t && t.key === rawUrlTab;
                    });
                    if (targetTabObj && !this.isSubTabDisabled(targetTabObj)) {
                        this.activeDatasetSubTabName = rawUrlTab;
                    }
                }
                this.syncQueueRouteQuery();
                this.syncClosedLoopExplorationStage();
                this.$nextTick(() => {
                    this.checkPendingExplainFeatures();
                    this.tryConsumeOpenPredictQuery();
                });
            }
        }
    },
    deactivated() {
        dismissAllTooltips();
        this._isDeactivated = true;
    },
    methods: {
        ensureTableFilterEntry(tableReference, columnProperty, minMax) {
            if (!this.tableFilters[tableReference][columnProperty]) {
                var bounds = Array.isArray(minMax) && minMax.length >= 2 ? [minMax[0], minMax[1]] : [0, 0];
                this.$set(this.tableFilters[tableReference], columnProperty, {
                    range: bounds,
                    sortby: "",
                    locked: true
                });
            }
            return this.tableFilters[tableReference][columnProperty];
        },
        isRfePredictedResample(row) {
            if (!row || !row.selectedOptions) {
                return false;
            }
            if (typeof row.selectedOptions === "string") {
                return row.selectedOptions.indexOf('"parentResampleID"') !== -1;
            }
            return Boolean(row.selectedOptions.parentResampleID);
        },
        // Download and delete resample actions
        handleOperations(clickAction, rowInfo) {
            if (clickAction === "downloadResample") {
                this.tableLoading.resamples = true;
                ApiGenarateFileDownloadLink({ downloadType: "resample", recordID: rowInfo.resampleID })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && response.data.message.length > 0) {
                            this.$alert(downloadItemsTemplate(response.data.message), this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.download.dialog_title"), {
                                dangerouslyUseHTMLString: true,
                                callback: () => {}
                            });
                        }
                        this.tableLoading.resamples = false;
                    })
                    .catch((error) => {
                        console.log(error);
                        this.tableLoading.resamples = false;
                    });
            } else if (clickAction === "deleteResample") {
                this.$confirm(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.dialog.description"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.resamples_table.operations.delete.dialog.title"),
                    {
                        type: "warning"
                    }
                )
                    .then(() => {
                        if (this.$config.isDemoServer) {
                            this.$message({
                                type: "warning",
                                message: this.$t("globals.demo_server.function_disabled")
                            });
                            return;
                        }

                        this.tableLoading.resamples = true;
                        ApiDeleteDatasetResampleTask({ resampleID: rowInfo.resampleID })
                            .then((response) => {
                                if (response && response.data && response.data.success === true) {
                                    this.$emit("refresh-queue");
                                    this.$message({
                                        type: "success",
                                        message: this.$t("globals.messages.success")
                                    });
                                }
                                this.tableLoading.resamples = false;
                            })
                            .catch((error) => {
                                console.log(error);
                                this.tableLoading.resamples = false;
                            });
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled")
                        });
                    });
            } else if (clickAction === "deleteModels") {
                this.$confirm(
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.dialog.description"),
                    this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.delete.dialog.title"),
                    {
                        type: "warning"
                    }
                )
                    .then(() => {
                        ApiDeleteDatasetResampleTask({ modelIDs: this.selectedModelsIDs })
                            .then((response) => {
                                if (response && response.data && response.data.success === true) {
                                    this.$emit("refresh-queue");
                                    this.$message({
                                        type: "success",
                                        message: this.$t("globals.messages.success")
                                    });
                                }
                            })
                            .catch((error) => {
                                console.log(error);
                            });
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("globals.messages.canceled")
                        });
                    });
            } else if (clickAction === "downloadModels") {
                this.tableLoading.models = true;
                ApiGenarateFileDownloadLink({ downloadType: "models", recordID: this.selectedModelsIDs })
                    .then((response) => {
                        if (response && response.data && response.data.success === true && response.data.message.length > 0) {
                            this.$confirm(downloadItemsTemplate(response.data.message), this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.download.dialog_title"), {
                                dangerouslyUseHTMLString: true,
                                distinguishCancelAndClose: true,
                                confirmButtonText: this.$t("globals.buttons.close"),
                                cancelButtonText: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.operations.download.export_table"),
                                callback: (action) => {
                                    // Export table is clicked, make the export!
                                    if (action === "cancel") {
                                        this.exportTableToCSV("models");
                                    }
                                }
                            });
                        }
                        this.tableLoading.models = false;
                    })
                    .catch((error) => {
                        console.log(error);
                        this.tableLoading.models = false;
                    });
            } else if (clickAction === "deployModels") {
                this.$message({
                    type: "info",
                    message: this.$t("globals.messages.not_implemented")
                });
            }
        },
        openPredictDialog(singleRow) {
            var targets = [];
            if (singleRow && typeof singleRow === "object") {
                if (Number(singleRow.status) > 0) {
                    targets = [singleRow];
                }
            } else {
                var selectedIds = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs : [];
                var resampleModels = Array.isArray(this.currentResampleModels) ? this.currentResampleModels : [];
                var byId = Object.create(null);
                for (var i = 0; i < resampleModels.length; i++) {
                    var row = resampleModels[i];
                    if (row && Number(row.status) > 0 && typeof row.modelID !== "undefined" && row.modelID !== null) {
                        byId[String(row.modelID)] = row;
                    }
                }
                var seen = Object.create(null);
                for (var j = 0; j < selectedIds.length; j++) {
                    var idKey = String(selectedIds[j]);
                    if (!seen[idKey] && byId[idKey]) {
                        seen[idKey] = true;
                        targets.push(byId[idKey]);
                    }
                }
            }

            if (targets.length === 0) {
                this.$message({
                    type: "warning",
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.select_model_predict")
                });
                return;
            }

            this.predictTargetModels = targets;
            this.predictDialogVisible = true;
        },
        handlePredictionSavedToWorkspace() {
            // PredictCohortDialog displays the primary success toast after uploadTempToWorkspace resolves.
        },
        handleExplainFeatures(payload) {
            if (!this.selectedFeatureSetId || Number(this.selectedFeatureSetId) <= 0) {
                this.$message({
                    type: "warning",
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.select_split_explain")
                });
                return;
            }
            if (!Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                if (this.validModelsCount > 0) {
                    this.selectTopModels(3);
                } else {
                    this.$message({
                        type: "warning",
                        message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.select_model_explain")
                    });
                    return;
                }
            }
            var rawFeatures = Array.isArray(payload && payload.features) ? payload.features : [];
            var cleanFeatures = [];
            var seenFeat = Object.create(null);
            for (var i = 0; i < rawFeatures.length; i++) {
                var item = rawFeatures[i];
                if (typeof item === "string") {
                    var trimmed = item.trim();
                    var lowerKey = trimmed.toLowerCase();
                    if (trimmed && !seenFeat[lowerKey]) {
                        seenFeat[lowerKey] = true;
                        cleanFeatures.push(trimmed);
                    }
                }
            }
            var plotKeys =
                Array.isArray(payload && payload.plotKeys) && payload.plotKeys.length > 0
                    ? payload.plotKeys.filter(function(k) {
                        return typeof k === "string" && k.length > 0;
                    })
                    : ["iml_featureeffect_pdp_ice", "iml_featureimp"];
            if (plotKeys.length === 0) {
                plotKeys = ["iml_featureeffect_pdp_ice", "iml_featureimp"];
            }
            var source = payload && typeof payload.source === "string" && payload.source ? payload.source : "manual";
            this._explainReqCounter = (this._explainReqCounter || 0) + 1;
            var reqId = Date.now() * 1000 + (this._explainReqCounter % 1000);

            this.explainFeaturesRequest = {
                id: reqId,
                features: cleanFeatures,
                plotKeys: plotKeys,
                source: source,
                sampleId: payload && payload.sampleId !== undefined && payload.sampleId !== null ? String(payload.sampleId) : "",
                model: payload && typeof payload.model === "string" ? payload.model : "",
                mode: payload && typeof payload.mode === "string" ? payload.mode : ""
            };
            if (this.predictDialogVisible) {
                this.predictDialogVisible = false;
            }
            this.activeDatasetSubTabName = "modelInterpretationTab";
            if (!this._isHydratingQueue && !this._isDeactivated && this.getActiveQueueId()) {
                this.persistQueueState();
                this.syncQueueRouteQuery();
            }
            this.$nextTick(() => {
                var stepRef = this.$refs.analysisStepSection;
                var domEl = stepRef && stepRef.$el ? stepRef.$el : stepRef;
                if (domEl && typeof domEl.scrollIntoView === "function") {
                    try {
                        domEl.scrollIntoView({ behavior: "smooth", block: "start" });
                    } catch (e) {
                        domEl.scrollIntoView(true);
                    }
                }
            });
        },
        checkPendingExplainFeatures() {
            if (this._isHydratingQueue || this._isDeactivated || !this.isOnExplorationRoute()) {
                return;
            }
            var qid = this.getActiveQueueId();
            if (!qid || typeof consumePendingExplainFeatures !== "function") {
                return;
            }
            var pending = consumePendingExplainFeatures(qid);
            if (pending && typeof pending === "object") {
                this.handleExplainFeatures(pending);
            }
        },
        tryConsumeOpenPredictQuery() {
            if (this._isHydratingQueue || this._isDeactivated || !this.isOnExplorationRoute()) {
                return;
            }
            var raw = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.openPredict) : undefined;
            if (String(raw || "") !== "1") {
                return;
            }
            if (!Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                return;
            }
            if (!this.predictDialogVisible) {
                this.openPredictDialog(null);
            }
            replaceRouteQuery(this.$router, this.$route, { openPredict: "" });
        },
        syncClosedLoopExplorationStage() {
            var qid = parsePositiveInt(this.currentQueueIdForPredict) || this.getActiveQueueId();
            if (!qid || typeof updateExplorationStage !== "function") {
                return;
            }
            var resampleId = Number(this.selectedFeatureSetId) > 0 ? Number(this.selectedFeatureSetId) : null;
            var selectedIds = Array.isArray(this.selectedModelsIDs)
                ? this.selectedModelsIDs
                    .map(function(id) {
                        return Number(id);
                    })
                    .filter(function(id) {
                        return isFinite(id) && id > 0;
                    })
                : [];
            var resampleModels = Array.isArray(this.currentResampleModels) ? this.currentResampleModels : [];
            var byId = Object.create(null);
            for (var i = 0; i < resampleModels.length; i++) {
                var row = resampleModels[i];
                if (row && typeof row.modelID !== "undefined" && row.modelID !== null) {
                    byId[String(row.modelID)] = row;
                }
            }
            var selectedRows = [];
            var selectedModelNames = [];
            for (var j = 0; j < selectedIds.length; j++) {
                var modelRow = byId[String(selectedIds[j])];
                if (modelRow) {
                    selectedRows.push(modelRow);
                    var label =
                        modelRow.modelName ||
                        (modelRow.packageDetails && modelRow.packageDetails.internal_id) ||
                        this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.model_fallback", { id: String(modelRow.modelID) });
                    selectedModelNames.push(String(label));
                }
            }
            var perfMetrics = this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];
            var mode = this.resolvedOutcomeMode;
            var preferredOrder =
                mode === "survival"
                    ? ["CIndex", "IntegratedBrier"]
                    : mode === "regression"
                        ? ["RMSE", "Rsquared", "MAE", "TrainRMSE"]
                        : ["PredictAUC", "TrainAUC", "AUROC", "ROC", "AUC", "Accuracy", "BalancedAccuracy"];
            var metricPool = preferredOrder.concat(perfMetrics);
            var seenMetric = Object.create(null);
            var rowsForMetric = selectedRows.length > 0 ? selectedRows : this.validActiveModels;
            var cvBestMetricName = "";
            var cvBestMetricValue = null;
            for (var mi = 0; mi < metricPool.length; mi++) {
                var metricKey = metricPool[mi];
                if (!metricKey || seenMetric[metricKey]) {
                    continue;
                }
                seenMetric[metricKey] = true;
                var lowerIsBetter = Boolean(LOWER_IS_BETTER_METRICS[metricKey]);
                var best = null;
                for (var ri = 0; ri < rowsForMetric.length; ri++) {
                    var mr = rowsForMetric[ri];
                    if (!mr || !mr.performance || typeof mr.performance !== "object") {
                        continue;
                    }
                    var rawVal = mr.performance[metricKey];
                    if (!isNumericMetricValid(rawVal)) {
                        continue;
                    }
                    var numVal = Number(rawVal);
                    if (best === null || (lowerIsBetter ? numVal < best : numVal > best)) {
                        best = numVal;
                    }
                }
                if (best !== null) {
                    cvBestMetricName = metricKey;
                    cvBestMetricValue = best;
                    break;
                }
            }
            var sig = [
                String(qid),
                String(resampleId || ""),
                selectedIds.join(","),
                selectedModelNames.join("|"),
                cvBestMetricName || "",
                cvBestMetricValue !== null ? String(cvBestMetricValue) : ""
            ].join("::");
            if (sig === this._lastClosedLoopSyncSig) {
                return;
            }
            this._lastClosedLoopSyncSig = sig;
            updateExplorationStage({
                queueId: qid,
                resampleId: resampleId,
                selectedModelIds: selectedIds,
                selectedModelNames: selectedModelNames,
                cvBestMetricName: cvBestMetricName,
                cvBestMetricValue: cvBestMetricValue
            });
        },
        // Filter and display classes on user typing!
        filterAvaliableClasses(userInput) {
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];
            if (userInput && userInput.length >= 2) {
                var lower = userInput.toLowerCase();
                this.queueClassesDisplay = classes.filter(function(item) {
                    return item && item.original && item.original.toLowerCase().indexOf(lower) > -1;
                });
            } else {
                this.queueClassesDisplay = [];
            }
        },
        // Display first five items (classes) on user click/focus
        selectSuggestClasses() {
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];
            if (this.queueClassesDisplay.length === 0 && classes.length > 0) {
                this.queueClassesDisplay = classes.slice(0, Math.min(5, classes.length));
            }
        },
        getSelectedClassesScope: function (queueId, resampleId) {
            var qid = parsePositiveInt(queueId) || this.getActiveQueueId();
            var rid = parsePositiveInt(resampleId) || parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !rid) {
                return "";
            }
            return "exp:q" + String(qid) + ":r" + String(rid) + ":ds";
        },
        persistSelectedClasses: function (queueId, resampleId) {
            if (this._isHydratingQueue || this._isRestoringClasses) {
                return;
            }
            var scope = this.getSelectedClassesScope(queueId, resampleId);
            if (!scope) {
                return;
            }
            var raw = Array.isArray(this.selectedClasses) ? this.selectedClasses : [];
            var clean = [];
            var seen = Object.create(null);
            for (var i = 0; i < raw.length && clean.length < 5; i++) {
                var token = typeof raw[i] === "string" ? raw[i].trim() : "";
                if (token && !seen[token]) {
                    seen[token] = true;
                    clean.push(token);
                }
            }
            writeSessionState(scope, { selectedClasses: clean });
        },
        restoreSelectedClasses: function (queueId, resampleId) {
            var scope = this.getSelectedClassesScope(queueId, resampleId);
            var saved = scope ? readSessionState(scope, null) : null;
            var savedList =
                saved && typeof saved === "object" && !Array.isArray(saved) && Array.isArray(saved.selectedClasses)
                    ? saved.selectedClasses
                    : [];
            var allClasses =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];
            var validByKey = Object.create(null);
            for (var i = 0; i < allClasses.length; i++) {
                var cls = allClasses[i];
                if (cls && typeof cls.remapped === "string" && cls.remapped && Number(cls.unique) >= 2) {
                    validByKey[cls.remapped] = cls;
                }
            }
            var restored = [];
            var restoredObjs = [];
            var seen = Object.create(null);
            for (var j = 0; j < savedList.length && restored.length < 5; j++) {
                var key = typeof savedList[j] === "string" ? savedList[j].trim() : "";
                if (key && validByKey[key] && !seen[key]) {
                    seen[key] = true;
                    restored.push(key);
                    restoredObjs.push(validByKey[key]);
                }
            }
            this._isRestoringClasses = true;
            this.selectedClasses = restored;
            if (restoredObjs.length > 0) {
                var existingDisp = Array.isArray(this.queueClassesDisplay) ? this.queueClassesDisplay : [];
                var dispMap = Object.create(null);
                var mergedDisp = [];
                var k;
                for (k = 0; k < restoredObjs.length; k++) {
                    dispMap[restoredObjs[k].remapped] = true;
                    mergedDisp.push(restoredObjs[k]);
                }
                for (k = 0; k < existingDisp.length; k++) {
                    if (existingDisp[k] && existingDisp[k].remapped && !dispMap[existingDisp[k].remapped]) {
                        dispMap[existingDisp[k].remapped] = true;
                        mergedDisp.push(existingDisp[k]);
                    }
                }
                this.queueClassesDisplay = mergedDisp;
            }
            this.selectChangeClasses(restored, true);
            this._isRestoringClasses = false;
        },
        // When some class is selected create a dynamic distribution tab (never remove static core tabs!)
        selectChangeClasses(selected, fromRestore) {
            var isRestore = Boolean(fromRestore === true);
            if (!isRestore) {
                this.persistSelectedClasses();
            }
            if (!this.hasDynamicDistributionTabs) {
                return;
            }
            var classes =
                this.jobDetailsData &&
                this.jobDetailsData.queueDetails &&
                this.jobDetailsData.queueDetails.selectedOptions &&
                Array.isArray(this.jobDetailsData.queueDetails.selectedOptions.classes)
                    ? this.jobDetailsData.queueDetails.selectedOptions.classes
                    : [];

            var currentTabs = Array.isArray(this.datasetsTabMapOptions) ? this.datasetsTabMapOptions.slice() : [];

            if (Array.isArray(selected) && selected.length > 0) {
                if (selected.length > 5) {
                    if (!isRestore) {
                        this.$message({
                            message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.max_classes"),
                            type: "warning"
                        });
                    }
                    return;
                }
                // STEP 1: Add newly selected dynamic class tabs
                var selectedClassesDetails = classes.filter(function(item) {
                    return selected.indexOf(item.remapped) > -1;
                });

                for (var i = 0; i < selectedClassesDetails.length; i++) {
                    var selectedClass = selectedClassesDetails[i];
                    var exists = currentTabs.some(function(e) {
                        return e.key === selectedClass.remapped;
                    });
                    if (!exists && selectedClass.unique >= 2) {
                        var isMulti = selectedClass.unique > 2;
                        var template = {
                            restriction: "selectedClasses",
                            label: isMulti
                                ? this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.dynamic.other", { name: selectedClass.original })
                                : this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.dynamic.boolean", { name: selectedClass.original }),
                            view: isMulti ? "otherDistributionTab" : "booleanDistributionTab",
                            icon: isMulti ? "fa fa-bar-chart" : "fa fa-area-chart",
                            key: selectedClass.remapped,
                            isDynamicClass: true
                        };
                        currentTabs.push(template);
                        if (!isRestore) {
                            this.activeDatasetSubTabName = template.key;
                        }
                    }
                }

                // STEP 2: Only clean up dynamic class tabs (isDynamicClass === true) so core tabs are NEVER deleted
                var filteredTabs = currentTabs.filter(function(tabClass) {
                    if (!tabClass) {
                        return false;
                    }
                    if (tabClass.isDynamicClass === true && selected.indexOf(tabClass.key) === -1) {
                        return false;
                    }
                    return true;
                });

                this.datasetsTabMapOptions = filteredTabs;
                var activeStillPresent = filteredTabs.some((t) => t.key === this.activeDatasetSubTabName);
                if (!activeStillPresent && !isRestore && filteredTabs.length > 0) {
                    this.activeDatasetSubTabName = filteredTabs[0].key;
                }
            } else {
                // Remove only dynamic class tabs while preserving built-in tabs
                var baseTabs = currentTabs.filter(function(tabClass) {
                    return tabClass && tabClass.isDynamicClass !== true;
                });
                this.datasetsTabMapOptions =
                    baseTabs.length > 0
                        ? baseTabs
                        : this.datasetsTabMapOptionsTemplate.map(function(item) {
                            return Object.assign({}, item);
                        });
                var stillValid = this.datasetsTabMapOptions.some((t) => t.key === this.activeDatasetSubTabName);
                if (!stillValid && !isRestore && this.datasetsTabMapOptions.length > 0) {
                    this.activeDatasetSubTabName = this.datasetsTabMapOptions[0].key;
                }
            }
        },
        syncCoreTabsMetadata(existingTabs) {
            var list = Array.isArray(existingTabs) ? existingTabs : [];
            var coreTabs = this.datasetsTabMapOptionsTemplate.map(function(item) {
                return Object.assign({}, item);
            });
            var dynamicTabs = list.filter(function(item) {
                return item && item.isDynamicClass === true;
            });
            return coreTabs.concat(dynamicTabs);
        },
        isSubTabDisabled(item) {
            return this.isTabDisabled(item);
        },
        getSubTabDisabledHint(item) {
            if (!item || !this.isSubTabDisabled(item)) {
                return "";
            }
            if (item.restriction === "selectedModels") {
                var reqCount = typeof item.restriction_details === "number" && item.restriction_details >= 2 ? item.restriction_details : 1;
                return this.$tc("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.disabled_hints.select_models", reqCount, { count: reqCount, label: item.label });
            }
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.tabs.disabled_hints.select_split", { label: item.label });
        },
        resetForQueueSwitch() {
            this._isHydratingQueue = true;
            this._lastQueueId = null;
            this._hydratedQueueId = null;
            this._autoSelectedResampleId = null;
            this._userClearedResampleForQueue = null;
            this._lastClosedLoopSyncSig = "";
            this._isRestoringClasses = true;
            this.selectedClasses = [];
            this._isRestoringClasses = false;
            this.explainFeaturesRequest = null;
        },
        isOnExplorationRoute() {
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            return p === EXPLORATION_ROUTE_PATH;
        },
        getActiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? parsePositiveInt(this.jobDetailsData.queueDetails.id) : null;
            var routeQid = this.$route && this.$route.query ? parsePositiveInt(firstQueryScalar(this.$route.query.queue)) : null;
            var storeQid = parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID);
            var expectedQid = routeQid !== null ? routeQid : storeQid;
            if (qdId !== null) {
                if (expectedQid !== null && String(qdId) !== String(expectedQid)) {
                    return null;
                }
                return qdId;
            }
            var lastQid = parsePositiveInt(this._lastQueueId);
            if (lastQid !== null && expectedQid !== null && String(lastQid) !== String(expectedQid)) {
                return null;
            }
            return lastQid;
        },
        isAllowedSubTabKey(key) {
            if (typeof key !== "string" || !key) {
                return false;
            }
            if (CORE_SUB_TAB_KEYS.indexOf(key) !== -1) {
                return true;
            }
            return this.allDatasetSubTabs.some(function(item) {
                return item && item.key === key;
            });
        },
        readCurrentQueueSessionState(explicitQueueId) {
            var qid = parsePositiveInt(explicitQueueId) || this.getActiveQueueId();
            if (!qid) {
                return null;
            }
            var saved = readSessionState("exp:q" + String(qid), null);
            return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : null;
        },
        canReadRouteQueryForQueue(queueId) {
            if (!this.$route || !this.$route.query) {
                return false;
            }
            var urlQ = parsePositiveInt(firstQueryScalar(this.$route.query.queue));
            return urlQ === null || !queueId || String(urlQ) === String(queueId);
        },
        hydrateQueueLocalState(queueId) {
            this._isHydratingQueue = true;
            this._hydratedQueueId = queueId ? String(queueId) : null;

            var saved = queueId ? this.readCurrentQueueSessionState(queueId) : null;
            var canUseUrl = this.canReadRouteQueryForQueue(queueId);
            var query = canUseUrl && this.$route && this.$route.query ? this.$route.query : {};

            var rawUrlTab = firstQueryScalar(query.tab);
            var desiredTab = "varImp";
            if (typeof rawUrlTab === "string" && this.isAllowedSubTabKey(rawUrlTab)) {
                desiredTab = rawUrlTab;
            } else if (saved && typeof saved.tab === "string" && this.isAllowedSubTabKey(saved.tab)) {
                desiredTab = saved.tab;
            }
            this._pendingDesiredSubTab = desiredTab;
            this.activeDatasetSubTabName = desiredTab;

            var rawUrlModels = queryToCsv(query.models);
            var urlModelsParsed = rawUrlModels && rawUrlModels !== "none" ? parseIntList(rawUrlModels, false) : null;
            if (rawUrlModels === "none") {
                this.modelsExplicitlyCleared = true;
            } else if (urlModelsParsed !== null && urlModelsParsed.length > 0) {
                this.modelsExplicitlyCleared = false;
            } else if (saved && saved.modelsExplicitlyCleared === true) {
                this.modelsExplicitlyCleared = true;
            } else {
                this.modelsExplicitlyCleared = false;
            }

            var savedPageSize = saved && parsePositiveInt(saved.resamplesPageSize);
            this.paginateResamplesData.page_size = savedPageSize !== null && VALID_RESAMPLE_PAGE_SIZES.indexOf(savedPageSize) !== -1 ? savedPageSize : 5;
            this._pendingResamplePage = saved && parsePositiveInt(saved.resamplesPage) !== null ? parsePositiveInt(saved.resamplesPage) : null;
            this._hadExplicitResamplePage = false;
            this._pendingModelsPage = saved && parsePositiveInt(saved.modelsPage) !== null ? parsePositiveInt(saved.modelsPage) : null;
        },
        persistQueueState() {
            var qid = this.getActiveQueueId();
            if (!qid) {
                return;
            }
            patchQueueSessionState(qid, {
                tab: this.activeDatasetSubTabName || "varImp",
                split: this.selectedFeatureSetId > 0 ? this.selectedFeatureSetId : 0,
                models: Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs.slice() : [],
                modelsExplicitlyCleared: Boolean(this.modelsExplicitlyCleared),
                resamplesPage: this.paginateResamplesData.currentPage || 1,
                resamplesPageSize: this.paginateResamplesData.page_size || 5,
                modelsPage: this.paginateModelsData.currentPage || 1
            });
        },
        syncQueueRouteQuery() {
            if (this._isHydratingQueue || this._isDeactivated || !this.isOnExplorationRoute()) {
                return;
            }
            var qid = this.getActiveQueueId();
            if (!qid) {
                return;
            }
            var routeQid = this.$route && this.$route.query ? parsePositiveInt(firstQueryScalar(this.$route.query.queue)) : null;
            var storeQid = parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID);
            if ((routeQid !== null && String(routeQid) !== String(qid)) || (storeQid !== null && String(storeQid) !== String(qid))) {
                return;
            }
            var activeTab = this.activeDatasetSubTabName || "varImp";
            var modelsArr = Array.isArray(this.selectedModelsIDs) ? this.selectedModelsIDs : [];
            var modelsParam = this.modelsExplicitlyCleared
                ? "none"
                : modelsArr.length > 0
                    ? modelsArr.join(",")
                    : "";
            var patch = {
                queue: String(qid),
                tab: activeTab,
                split: this.selectedFeatureSetId > 0 ? String(this.selectedFeatureSetId) : "",
                models: modelsParam
            };
            if (activeTab !== "varImp") {
                patch.chart = "";
            }
            if (activeTab !== "rocAnalysisTab") {
                patch.view = "";
            }
            this._lastSyncedModelsSig = intArraySig(modelsArr);
            replaceRouteQuery(this.$router, this.$route, patch, {
                tab: "varImp"
            });
        },
        finishQueueHydration() {
            var desired = this._pendingDesiredSubTab;
            this._isHydratingQueue = false;
            this._pendingDesiredSubTab = null;
            this._pendingResamplePage = null;
            this._hadExplicitResamplePage = false;
            this._pendingModelsPage = null;

            var tabs = this.allDatasetSubTabs;
            if (desired) {
                var desiredTab = tabs.find((tab) => tab && tab.key === desired);
                if (desiredTab && !this.isSubTabDisabled(desiredTab)) {
                    this.activeDatasetSubTabName = desiredTab.key;
                } else {
                    this.ensureValidActiveSubTab(this.selectedModels.length);
                }
            } else {
                this.ensureValidActiveSubTab(this.selectedModels.length);
            }

            this.persistQueueState();
            this.syncQueueRouteQuery();
            this.syncClosedLoopExplorationStage();
            this.$nextTick(() => {
                this.checkPendingExplainFeatures();
                this.tryConsumeOpenPredictQuery();
            });
        },
        matchSelectableModelsByIds(candidateIds) {
            if (!Array.isArray(candidateIds) || candidateIds.length === 0) {
                return [];
            }
            var idMap = Object.create(null);
            for (var i = 0; i < candidateIds.length; i++) {
                var parsed = parsePositiveInt(candidateIds[i]);
                if (parsed !== null) {
                    idMap[String(parsed)] = true;
                }
            }
            return this.activeModelsList.filter(function(model) {
                if (!isModelSelectable(model)) {
                    return false;
                }
                var mId = parsePositiveInt(model.modelID);
                return mId !== null && Boolean(idMap[String(mId)]);
            });
        },
        ensureValidActiveSubTab(prevCount) {
            if (this._isHydratingQueue && this.activeModelsList.length === 0) {
                return;
            }
            var tabs = this.allDatasetSubTabs;
            var activeTabObj = tabs.find((tab) => tab.key === this.activeDatasetSubTabName);
            if (!activeTabObj || this.isSubTabDisabled(activeTabObj)) {
                var firstEnabledTab = tabs.find((tab) => !this.isSubTabDisabled(tab));
                if (firstEnabledTab) {
                    this.activeDatasetSubTabName = firstEnabledTab.key;
                }
            } else if (prevCount === 0 && this.selectedModels.length >= 1 && this.activeDatasetSubTabName === "samrAnalysisTab") {
                this.activeDatasetSubTabName = "varImp";
            }
        },
        syncModelTableCheckboxes(modelsToCheck) {
            var rows = Array.isArray(modelsToCheck) ? modelsToCheck : [];
            this.$nextTick(() => {
                if (!this.$refs.modelDetailsTable) {
                    return;
                }
                this.$refs.modelDetailsTable.clearSelection();
                for (var i = 0; i < rows.length; i++) {
                    this.$refs.modelDetailsTable.toggleRowSelection(rows[i], true);
                }
            });
        },
        applyModelSelection(models, autoSwitchFromSam) {
            var prevCount = this.selectedModels.length;
            var list = Array.isArray(models) ? models : [];
            var seen = Object.create(null);
            var filtered = [];
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                if (!isModelSelectable(m) || seen[m.modelID]) {
                    continue;
                }
                seen[m.modelID] = true;
                filtered.push(m);
            }
            if (filtered.length > 0) {
                this.modelsExplicitlyCleared = false;
            }
            this.selectedModels = filtered;
            this.selectedModelsIDs = filtered.map(function(model) {
                return model.modelID;
            });
            this.syncModelTableCheckboxes(filtered);
            this.ensureValidActiveSubTab(autoSwitchFromSam ? 0 : prevCount);
            if (!this._isHydratingQueue) {
                this.persistQueueState();
                this.syncQueueRouteQuery();
                this.syncClosedLoopExplorationStage();
                if (filtered.length > 0) {
                    this.$nextTick(() => {
                        this.tryConsumeOpenPredictQuery();
                    });
                }
            }
        },
        selectTopModels(maxCount) {
            var perfMetrics = this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];
            var topModels = pickTopValidModels(this.activeModelsList, perfMetrics, maxCount || 3);
            this._autoSelectedResampleId = this.selectedFeatureSetId;
            if (topModels.length > 0) {
                this.modelsExplicitlyCleared = false;
            }
            this.applyModelSelection(topModels, true);
        },
        toggleSelectAllModels() {
            this._autoSelectedResampleId = this.selectedFeatureSetId;
            if (this.allValidModelsSelected) {
                this.modelsExplicitlyCleared = true;
                this.applyModelSelection([], false);
            } else {
                this.modelsExplicitlyCleared = false;
                this.applyModelSelection(this.validActiveModels, true);
            }
        },
        clearSelectedModels() {
            this._autoSelectedResampleId = this.selectedFeatureSetId;
            this.modelsExplicitlyCleared = true;
            this.applyModelSelection([], false);
        },
        // Restore user selection of models for specific feature set, or auto-select top 3 valid models once per resample
        initSelectedModels(fromHydration) {
            var hydrating = Boolean(fromHydration === true);
            if (this.selectedFeatureSetId <= 0 || !Array.isArray(this.activeModelsList) || this.activeModelsList.length === 0) {
                if (hydrating || this._isHydratingQueue) {
                    this.finishQueueHydration();
                }
                return;
            }

            var queueId = this.getActiveQueueId();
            var saved = this.readCurrentQueueSessionState(queueId);
            var canUseUrl = this.canReadRouteQueryForQueue(queueId);
            var rawUrlModels = canUseUrl && this.$route && this.$route.query ? queryToCsv(this.$route.query.models) : undefined;
            var prevCount = this.selectedModels.length;

            // 1. Explicit URL ?models=none -> keep empty & skip auto-select
            if (hydrating && rawUrlModels === "none") {
                this.modelsExplicitlyCleared = true;
                this._autoSelectedResampleId = this.selectedFeatureSetId;
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.syncModelTableCheckboxes([]);
                this.finishQueueHydration();
                return;
            }

            // 2. Explicit URL numeric ?models=14,13 -> select exact matching valid models
            if (hydrating && rawUrlModels) {
                var urlModelIds = parseIntList(rawUrlModels, false);
                if (urlModelIds !== null && urlModelIds.length > 0) {
                    var urlMatched = this.matchSelectableModelsByIds(urlModelIds);
                    if (urlMatched.length > 0) {
                        this.modelsExplicitlyCleared = false;
                        this._autoSelectedResampleId = this.selectedFeatureSetId;
                        this.selectedModels = urlMatched;
                        var nextUrlIds = urlMatched.map(function(m) {
                            return m.modelID;
                        });
                        if (intArraySig(nextUrlIds) !== intArraySig(this.selectedModelsIDs)) {
                            this.selectedModelsIDs = nextUrlIds;
                        }
                        this.syncModelTableCheckboxes(urlMatched);
                        this.finishQueueHydration();
                        return;
                    }
                }
            }

            var savedMatchesSplit = Boolean(
                saved && (!parsePositiveInt(saved.split) || Number(saved.split) === Number(this.selectedFeatureSetId))
            );

            // 3. Session explicitly cleared -> keep empty & skip auto-select
            if (hydrating && savedMatchesSplit && saved.modelsExplicitlyCleared === true) {
                this.modelsExplicitlyCleared = true;
                this._autoSelectedResampleId = this.selectedFeatureSetId;
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.syncModelTableCheckboxes([]);
                this.finishQueueHydration();
                return;
            }

            // 4. Saved per-tab sessionStorage models (preferred during hydration) or current Vuex selectedModelsIDs
            var candidateIds = [];
            if (hydrating && savedMatchesSplit && Array.isArray(saved.models) && saved.models.length > 0) {
                candidateIds = saved.models;
            } else if (Array.isArray(this.selectedModelsIDs) && this.selectedModelsIDs.length > 0) {
                candidateIds = this.selectedModelsIDs;
            }

            if (candidateIds.length > 0) {
                var matched = this.matchSelectableModelsByIds(candidateIds);
                if (matched.length > 0) {
                    this.modelsExplicitlyCleared = false;
                    this._autoSelectedResampleId = this.selectedFeatureSetId;
                    this.selectedModels = matched;
                    var matchedIds = matched.map(function(m) {
                        return m.modelID;
                    });
                    if (intArraySig(matchedIds) !== intArraySig(this.selectedModelsIDs)) {
                        this.selectedModelsIDs = matchedIds;
                    }
                    this.syncModelTableCheckboxes(matched);
                    if (hydrating || this._isHydratingQueue) {
                        this.finishQueueHydration();
                    } else {
                        this.ensureValidActiveSubTab(prevCount);
                        this.persistQueueState();
                        this.syncQueueRouteQuery();
                    }
                    return;
                }
            }

            // 5. Do not re-force auto-selection if the user explicitly unchecked all models on this resample
            if (this.modelsExplicitlyCleared || Number(this._autoSelectedResampleId) === Number(this.selectedFeatureSetId)) {
                this.selectedModels = [];
                if (Array.isArray(this.selectedModelsIDs) && this.selectedModelsIDs.length > 0) {
                    this.selectedModelsIDs = [];
                }
                this.syncModelTableCheckboxes([]);
                if (hydrating || this._isHydratingQueue) {
                    this.finishQueueHydration();
                } else {
                    this.ensureValidActiveSubTab(prevCount);
                    this.persistQueueState();
                    this.syncQueueRouteQuery();
                }
                return;
            }

            // 6. Auto-select top min(3, valid) models when no explicit selection & not cleared
            this.modelsExplicitlyCleared = false;
            this._autoSelectedResampleId = this.selectedFeatureSetId;
            var perfMetrics = this.jobDetailsData && Array.isArray(this.jobDetailsData.performance) ? this.jobDetailsData.performance : [];
            var topModels = pickTopValidModels(this.activeModelsList, perfMetrics, 3);
            if (hydrating || this._isHydratingQueue) {
                this.selectedModels = topModels;
                this.selectedModelsIDs = topModels.map(function(model) {
                    return model.modelID;
                });
                this.syncModelTableCheckboxes(topModels);
                this.finishQueueHydration();
            } else {
                this.applyModelSelection(topModels, topModels.length > 0);
            }
        },
        /**
         * Check if Tab should be disabled based on restriction property in datasetsTabMapOptions
         * Returns true if tab is disabled and false if tab is enabled
         */
        isTabDisabled(item) {
            let check = false;
            if (item && item.restriction !== undefined) {
                let restrictionVariable = false;
                if (Array.isArray(item.restriction)) {
                    let varCount = 0;
                    item.restriction.forEach((element) => {
                        if (varCount === 0) {
                            if (this[element] !== undefined) {
                                restrictionVariable = this[element];
                            }
                        } else if (restrictionVariable !== false && restrictionVariable !== null && typeof restrictionVariable === "object") {
                            if (restrictionVariable[element] !== undefined) {
                                restrictionVariable = restrictionVariable[element];
                            } else {
                                restrictionVariable = false;
                            }
                        }
                        varCount++;
                    });
                } else if (this[item.restriction] !== undefined) {
                    restrictionVariable = this[item.restriction];
                }

                if (restrictionVariable !== false) {
                    if (Number.isInteger(restrictionVariable)) {
                        if (restrictionVariable < 1) {
                            check = true;
                        }
                    } else if (Array.isArray(restrictionVariable)) {
                        if (restrictionVariable.length < 1) {
                            check = true;
                            return check;
                        }
                        if (item.restriction_details !== undefined) {
                            if (restrictionVariable.length < item.restriction_details) {
                                check = true;
                                return check;
                            }
                        }
                    } else {
                        check = restrictionVariable === 0;
                    }
                }
            }
            return check;
        },
        checkModelsSelectionChange(row) {
            return Boolean(row && row.status > 0);
        },
        // Selects models on user check-box click
        handleModelsSelectionChange(selection) {
            var prevCount = this.selectedModels.length;
            this._autoSelectedResampleId = this.selectedFeatureSetId;

            var filteredSelection = [];
            var invalidSelection = [];
            for (var i = 0; i < selection.length; i++) {
                if (isModelSelectable(selection[i])) {
                    filteredSelection.push(selection[i]);
                } else {
                    invalidSelection.push(selection[i]);
                }
            }

            this.modelsExplicitlyCleared = filteredSelection.length === 0;
            this.selectedModels = filteredSelection;
            this.selectedModelsIDs = filteredSelection.map(function(model) {
                return model.modelID;
            });

            // Deselect invalid models
            if (invalidSelection.length > 0 && this.$refs.modelDetailsTable) {
                invalidSelection.forEach((model) => {
                    this.$refs.modelDetailsTable.toggleRowSelection(model, false);
                });
            }

            // Keep user on current sub-tab if still valid; switch only if disabled or coming from 0 selected models
            this.ensureValidActiveSubTab(prevCount);
            if (!this._isHydratingQueue) {
                this.persistQueueState();
                this.syncQueueRouteQuery();
            }
        },
        paginateResamplesSizeChange(val) {
            this.paginateResamplesData.page_size = val;
            this.paginateResamples(1);
        },
        // Initialize Pagination of Resamples
        paginateResamples(pageNumber, skipPersist) {
            if (this.selectedFeatureSetId <= 0 && this.$refs.resamplesTable) {
                this.$refs.resamplesTable.clearSelection();
            }
            var total = this.activeResamplesList.length;
            var safePage = clampPage(pageNumber, total, this.paginateResamplesData.page_size);
            this.paginateResamplesData.currentPage = safePage;
            // because pages logically start with 1, but technically with 0
            var zeroIdx = safePage - 1;
            this.paginateResamplesData.total_items = total;

            this.displayResamples = this.activeResamplesList.slice(
                zeroIdx * this.paginateResamplesData.page_size,
                (zeroIdx + 1) * this.paginateResamplesData.page_size
            );
            if (skipPersist !== true && !this._isHydratingQueue && this.getActiveQueueId()) {
                this.persistQueueState();
            }
        },
        // Initialize Pagination of Models
        paginateModels(pageNumber, skipPersist) {
            var total = this.activeModelsList.length;
            var safePage = clampPage(pageNumber, total, this.paginateModelsData.page_size);
            this.paginateModelsData.currentPage = safePage;
            // because pages logically start with 1, but technically with 0
            var zeroIdx = safePage - 1;
            this.paginateModelsData.total_items = total;

            this.displayModels = this.activeModelsList.slice(
                zeroIdx * this.paginateModelsData.page_size,
                (zeroIdx + 1) * this.paginateModelsData.page_size
            );
            if (skipPersist !== true && !this._isHydratingQueue && this.getActiveQueueId()) {
                this.persistQueueState();
            }
        },
        initSelectedResample(resamplesList) {
            var list = Array.isArray(resamplesList) ? resamplesList : [];
            if (list.length === 0) {
                if (this._isHydratingQueue && this.getActiveQueueId()) {
                    this.finishQueueHydration();
                }
                return;
            }
            var queueId = this.getActiveQueueId();
            var desiredSplitId = null;
            if (this._isHydratingQueue) {
                var canUseUrl = this.canReadRouteQueryForQueue(queueId);
                var urlSplit = canUseUrl && this.$route && this.$route.query ? parsePositiveInt(firstQueryScalar(this.$route.query.split)) : null;
                var saved = this.readCurrentQueueSessionState(queueId);
                var savedSplit = saved ? parsePositiveInt(saved.split) : null;
                desiredSplitId = urlSplit || savedSplit || parsePositiveInt(this.selectedFeatureSetId);
            } else {
                desiredSplitId = parsePositiveInt(this.selectedFeatureSetId);
            }

            var targetRow = null;
            var targetIdx = -1;
            if (desiredSplitId !== null && desiredSplitId > 0) {
                for (var i = 0; i < list.length; i++) {
                    if (list[i] && Number(list[i].resampleID) === Number(desiredSplitId) && isResampleSelectable(list[i])) {
                        targetRow = list[i];
                        targetIdx = i;
                        break;
                    }
                }
            }
            if (!targetRow) {
                if (this._userClearedResampleForQueue !== null && String(this._userClearedResampleForQueue) === String(queueId)) {
                    if (this._isHydratingQueue) {
                        this.finishQueueHydration();
                    }
                    return;
                }
                targetRow = pickDefaultResample(list);
                targetIdx = targetRow ? list.indexOf(targetRow) : -1;
            }
            if (!targetRow) {
                if (this._isHydratingQueue) {
                    this.finishQueueHydration();
                }
                return;
            }

            // On deep-link without explicit saved page, navigate pagination to show the restored split
            if (this._isHydratingQueue && !this._hadExplicitResamplePage && targetIdx >= 0) {
                var pageForRow = Math.floor(targetIdx / this.paginateResamplesData.page_size) + 1;
                if (pageForRow !== this.paginateResamplesData.currentPage) {
                    this.paginateResamples(pageForRow, true);
                }
            }

            this.$nextTick(() => {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.clearSelection();
                    this.$refs.resamplesTable.toggleRowSelection(targetRow, true);
                }
                this.selectResample([], targetRow, true);
            });
        },
        selectResample(selection, row, init = false) {
            var currentQueueId = this.getActiveQueueId();
            // In-case "select all" check-box is pressed, row is undefined
            if (typeof row === "undefined") {
                this._userClearedResampleForQueue = currentQueueId;
                this._autoSelectedResampleId = null;
                this.modelsExplicitlyCleared = false;
                this.selectedFeatureSetId = 0;
                this._isRestoringClasses = true;
                this.selectedClasses = [];
                this._isRestoringClasses = false;
                this.activeModelsList = [];
                this.displayModels = [];
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.paginateModelsData.total_items = 0;
                this.paginateModelsData.currentPage = 1;

                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow();
                    this.$refs.resamplesTable.clearSelection();
                }
                if (!this._isHydratingQueue) {
                    this.persistQueueState();
                    this.syncQueueRouteQuery();
                }
                return;
            }

            if (row.modelsTotal === 0) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, false);
                }
                this.$message({
                    message: this.$t("views.dashboard.admin.components.QueueTable.messages.missing_models"),
                    type: "warning"
                });
                return;
            }

            if (row.dataSource === 2) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, false);
                }
                this.$message({
                    message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.rfe_no_models"),
                    type: "warning"
                });
                return;
            }

            // If someone selects multiple rows keep only last one
            if (selection.length > 1) {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.clearSelection();
                }
                row = selection[selection.length - 1];
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, true);
                }
            } else if (selection.length === 1) {
                row = selection[0];
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.toggleRowSelection(row, true);
                }
            }

            if (Number(row.resampleID) !== Number(this.selectedFeatureSetId) || init === true) {
                var wasHydrating = Boolean(init === true && this._isHydratingQueue);
                this._userClearedResampleForQueue = null;
                this.selectedFeatureSetId = row.resampleID;
                this.restoreSelectedClasses(currentQueueId, row.resampleID);
                this.$set(this.tableFilters, "modelDetailsTable", {});
                this.$set(this.tableFiltersOrder, "modelDetailsTable", []);

                if (init === false) {
                    this.modelsExplicitlyCleared = false;
                    this._pendingModelsPage = null;
                    this._autoSelectedResampleId = null;
                    this.selectedModels = [];
                    this.selectedModelsIDs = [];
                    if (this.$refs.modelDetailsTable) {
                        this.$refs.modelDetailsTable.clearSelection();
                    }
                }

                // Select only models with that feature set ID
                this.activeModelsList = (this.jobDetailsData.modelsList || []).filter(
                    (model) => model && Number(model.resampleID) === Number(this.selectedFeatureSetId)
                );

                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow(row);
                }

                var targetModelsPage = 1;
                if (wasHydrating) {
                    targetModelsPage = clampPage(this._pendingModelsPage || 1, this.activeModelsList.length, this.paginateModelsData.page_size);
                    this._pendingModelsPage = null;
                } else if (init === true) {
                    targetModelsPage = clampPage(this.paginateModelsData.currentPage || 1, this.activeModelsList.length, this.paginateModelsData.page_size);
                }
                this.paginateModels(targetModelsPage, true);

                this.$nextTick(() => {
                    this.initSelectedModels(wasHydrating);
                    if (this.$refs.modelDetailsTable) {
                        this.$refs.modelDetailsTable.doLayout();
                    }
                });
            } else {
                // Nothing is selected
                this._userClearedResampleForQueue = currentQueueId;
                this._autoSelectedResampleId = null;
                this.modelsExplicitlyCleared = false;
                this.selectedFeatureSetId = 0;
                this.activeModelsList = [];
                this.displayModels = [];
                this.selectedModels = [];
                this.selectedModelsIDs = [];
                this.paginateModelsData.total_items = 0;
                this.paginateModelsData.currentPage = 1;
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.setCurrentRow();
                }
                if (!this._isHydratingQueue) {
                    this.persistQueueState();
                    this.syncQueueRouteQuery();
                }
            }
        },
        isNullResample(row) {
            return isNullTwinRow(row);
        },
        getPerformanceVariableTitle(item) {
            var key = "globals.performanceVariables.options." + String(item) + ".title";
            if (item && this.$te(key)) {
                return this.$t(key);
            }
            return String(item || "");
        },
        formatMetricValue(metricName, val) {
            if (val === undefined || val === null || val === "") {
                return "N/A";
            }
            if (metricName === "LogRankPValue") {
                var num = Number(val);
                if (!isNaN(num) && isFinite(num)) {
                    if (num < 0.0001) {
                        return num.toExponential(2);
                    }
                    return num.toFixed(4);
                }
            }
            return val;
        },
        formatShortPValue(pVal) {
            if (pVal === undefined || pVal === null || pVal === "" || isNaN(Number(pVal))) {
                return "-";
            }
            var num = Number(pVal);
            if (num < 0.001) {
                return num.toExponential(1);
            }
            return num.toFixed(3);
        },
        formatChanceTooltip(cs) {
            if (!cs || typeof cs !== "object") {
                return "";
            }
            var accPct = typeof cs.accuracy === "number" ? (cs.accuracy * 100).toFixed(1) + "%" : "-";
            var thPct = typeof cs.thresholdTheoreticalAlpha05 === "number" ? (cs.thresholdTheoreticalAlpha05 * 100).toFixed(1) + "%" : "-";
            var pTxt = this.formatShortPValue(cs.binomPValueTheoretical);
            return this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.tooltips.chance_stats", {
                accuracy: accPct,
                threshold: thPct,
                pValue: pTxt,
                nTest: String(cs.nTest || "-")
            });
        },
        formatNullDeltaSummary(nc) {
            if (!nc || typeof nc !== "object") {
                return "-";
            }
            var self = this;
            var parts = [];
            var fmtDelta = function(key, val) {
                if (typeof val !== "number" || isNaN(val)) {
                    return;
                }
                var sign = val >= 0 ? "+" : "";
                parts.push(self.$t(key, { value: sign + val.toFixed(3) }));
            };
            fmtDelta("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.null_delta.acc", nc.deltaAccuracy);
            fmtDelta("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.null_delta.bal_acc", nc.deltaBalancedAccuracy);
            fmtDelta("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.models_table.null_delta.auc", nc.deltaPredictAUC);
            return parts.length > 0 ? parts.join(" | ") : "-";
        },
        resamplesTableRowClass({ row }) {
            var classes = [];
            if (isNullTwinRow(row)) {
                classes.push("is-null-resample-row");
                return classes.join(" ");
            }
            if (!row || typeof row.performance === "undefined" || row.performance === null) {
                return "";
            }
            if (this.resolvedOutcomeMode === "survival") {
                if (isNumericMetricValid(row.performance.CIndex) && Number(row.performance.CIndex) > 0.7) {
                    classes.push("success-row");
                }
            } else if (this.resolvedOutcomeMode === "regression") {
                if (isNumericMetricValid(row.performance.Rsquared) && Number(row.performance.Rsquared) > 0.5) {
                    classes.push("success-row");
                }
            } else if (isNumericMetricValid(row.performance.Accuracy) && Number(row.performance.Accuracy) > 0.6) {
                classes.push("success-row");
            }
            return classes.join(" ");
        },
        /**
         * Render header filter popovers using precomputed columnMinMaxMap (zero render-time cloning or $set)
         */
        renderFilterHeader(h, { column }, tableReference) {
            let element = column.label;
            var sourceRows = tableReference === "resamplesTable" ? this.jobDetailsData.resamplesList : this.currentResampleModels;
            if (!Array.isArray(sourceRows) || sourceRows.length < 1) {
                return element;
            }

            if (typeof column.property !== "undefined") {
                var tableMinMax = this.columnMinMaxMap[tableReference] || {};
                var minMax = tableMinMax[column.property] || [0, 0, 0];
                var rangeDisabled = minMax[0] === minMax[1] || (minMax[0] === 0 && minMax[1] === 0 && minMax[2] === 0);

                // Read-only lookup during render (NEVER call $set inside render function)
                var existing = this.tableFilters[tableReference][column.property];
                var currentRange = existing && Array.isArray(existing.range) ? existing.range : [minMax[0], minMax[1]];
                var currentSortby = existing ? existing.sortby : "";
                var currentLocked = existing ? existing.locked : true;

                element = h("span", { class: "custom-table-header-labels" }, [
                    h("span", { class: "custom-table-header-labels-text" }, [
                        h(
                            "el-tooltip",
                            {
                                props: { content: column.label, placement: "top" }
                            },
                            [h("span", { class: "custom-table-header-text-" + column.property }, column.label)]
                        )
                    ]),
                    h("el-popover", { props: { placement: "top-start", title: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.column_filter.popover_title", { label: column.label }), trigger: "click" }}, [
                        h("div", {}, [
                            h("el-slider", {
                                props: {
                                    value: currentRange,
                                    range: true,
                                    "show-stops": true,
                                    min: minMax[0],
                                    max: minMax[1],
                                    step: minMax[2],
                                    disabled: rangeDisabled
                                },
                                style: "width: 90%;margin: 0 auto;",
                                on: {
                                    input: (value) => {
                                        var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                        this.$set(entry, "range", Array.isArray(value) ? value.slice() : [minMax[0], minMax[1]]);
                                    },
                                    change: (value) => {
                                        var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                        var key = column.property + "|range";
                                        var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                        if (index !== -1) {
                                            this.tableFiltersOrder[tableReference].splice(index, 1);
                                        }
                                        this.$set(entry, "range", Array.isArray(value) ? value.slice() : [minMax[0], minMax[1]]);
                                        if (value[0] !== minMax[0] || value[1] !== minMax[1]) {
                                            this.tableFiltersOrder[tableReference].push(key);
                                        }
                                        this.tableFilter(tableReference);
                                    }
                                }
                            }),
                            h(
                                "el-select",
                                {
                                    props: {
                                        value: currentSortby,
                                        placeholder: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.column_filter.sort_placeholder"),
                                        size: "mini",
                                        clearable: true
                                    },
                                    style: "width: 100%;",
                                    on: {
                                        input: (value) => {
                                            var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                            var key = column.property + "|sortby";
                                            var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                            if (index !== -1) {
                                                this.tableFiltersOrder[tableReference].splice(index, 1);
                                            }
                                            if (!value) {
                                                this.$set(entry, "sortby", "");
                                            } else {
                                                this.$set(entry, "sortby", value);
                                                this.tableFiltersOrder[tableReference].push(key);
                                            }
                                            this.tableFilter(tableReference);
                                        }
                                    }
                                },
                                [
                                    h("el-option", {
                                        props: {
                                            label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.column_filter.descending"),
                                            value: "descending"
                                        }
                                    }),
                                    h("el-option", {
                                        props: {
                                            label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.column_filter.ascending"),
                                            value: "ascending"
                                        }
                                    })
                                ]
                            ),
                            h(
                                "el-checkbox",
                                {
                                    props: {
                                        value: currentLocked,
                                        size: "mini",
                                        border: true
                                    },
                                    style: "float: right; clear: left; margin-top: 10px;",
                                    on: {
                                        change: (value) => {
                                            var entry = this.ensureTableFilterEntry(tableReference, column.property, minMax);
                                            var key = column.property + "|locked";
                                            var index = this.tableFiltersOrder[tableReference].indexOf(key);
                                            if (index !== -1) {
                                                this.tableFiltersOrder[tableReference].splice(index, 1);
                                            }
                                            this.$set(entry, "locked", value);
                                            this.tableFiltersOrder[tableReference].push(key);
                                            this.tableFilter(tableReference);
                                        }
                                    }
                                },
                                [h("i", { class: "el-icon-lock" }, "")]
                            )
                        ]),
                        h("i", { slot: "reference", class: "el-icon-s-operation", style: "margin-left: 5px; cursor: pointer;" }, "")
                    ])
                ]);

                element.fnScopeId = this.$options._scopeId;
                element.fnContext = this;
            }

            return element;
        },
        /**
         * Non-mutating table filter & sort pipeline
         */
        tableFilter(tableReference) {
            let sort_stack = null;

            let sortData = [];
            if (tableReference === "resamplesTable") {
                sortData = Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList.slice() : [];
            } else if (tableReference === "modelDetailsTable") {
                sortData = this.currentResampleModels.slice();
            }

            let lockSorting = true;
            this.tableFiltersOrder[tableReference].forEach((value) => {
                const columnIds = value.split("|");
                const actionType = columnIds.pop();
                // Remove last array item since that is only sorting identifier
                const columnIdentifier = columnIds.join("|");
                const filterObj = this.tableFilters[tableReference][columnIdentifier];
                if (!filterObj) {
                    return;
                }
                const action = filterObj[actionType];

                let sortDirection = 1;
                const sortType = columnIds.length === 2 ? "subkey" : "normal";

                if (actionType === "sortby" && action === "descending") {
                    sortDirection = -1;
                } else if (actionType === "locked" && lockSorting === true) {
                    lockSorting = action;
                }
                // If filter is not locked reset any previously declared sorting stack
                if (lockSorting === false) {
                    sort_stack = null;
                }

                if (actionType === "sortby" && action) {
                    if (sortType === "normal") {
                        if (sort_stack === null) {
                            sort_stack = firstBy(columnIdentifier, { ignoreCase: false, direction: sortDirection });
                        } else {
                            sort_stack = sort_stack.thenBy(columnIdentifier, { ignoreCase: false, direction: sortDirection });
                        }
                    } else if (sortType === "subkey") {
                        if (sort_stack === null) {
                            sort_stack = firstBy(
                                (v1, v2) => {
                                    return tableSorting(v1, v2, columnIds);
                                },
                                { ignoreCase: false, direction: sortDirection }
                            );
                        } else {
                            sort_stack = sort_stack.thenBy(
                                (v1, v2) => {
                                    return tableSorting(v1, v2, columnIds);
                                },
                                { ignoreCase: false, direction: sortDirection }
                            );
                        }
                    }
                } else if (actionType === "range" && Array.isArray(action) && action.length === 2) {
                    // Never mutate rows or turn missing cells into 0
                    if (sortType === "normal") {
                        sortData = sortData.filter((item) => {
                            var raw = item ? item[columnIdentifier] : undefined;
                            if (raw === undefined || raw === null || raw === "") {
                                return false;
                            }
                            var num = parseFloat(raw);
                            return !isNaN(num) && isFinite(num) && num >= action[0] && num <= action[1];
                        });
                    } else if (sortType === "subkey") {
                        sortData = sortData.filter(function(item) {
                            var sub = item && item[columnIds[0]] && typeof item[columnIds[0]] === "object" ? item[columnIds[0]] : null;
                            var raw = sub ? sub[columnIds[1]] : undefined;
                            if (raw === undefined || raw === null || raw === "") {
                                return false;
                            }
                            var num = parseFloat(raw);
                            return !isNaN(num) && isFinite(num) && num >= action[0] && num <= action[1];
                        });
                    }
                }
            });
            if (sort_stack !== null) {
                sortData = sortData.slice().sort(sort_stack);
            }
            if (tableReference === "resamplesTable") {
                this.activeResamplesList = sortData;
                this.paginateResamples(1);
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
            } else if (tableReference === "modelDetailsTable") {
                this.activeModelsList = sortData;
                this.paginateModels(1);
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            }
        },
        /**
         * Reset all active filters and restore slider ranges to [min, max] (not [0, 0])
         */
        clearTableFilter(tableReference) {
            let sortData = [];
            if (tableReference === "resamplesTable") {
                sortData = Array.isArray(this.jobDetailsData.resamplesList) ? this.jobDetailsData.resamplesList.slice() : [];
            } else if (tableReference === "modelDetailsTable") {
                sortData = this.currentResampleModels.slice();
            }

            var tableMinMax = this.columnMinMaxMap[tableReference] || {};
            var existingKeys = Object.keys(this.tableFilters[tableReference] || {});
            for (var i = 0; i < existingKeys.length; i++) {
                var colKey = existingKeys[i];
                var bounds = tableMinMax[colKey] || [0, 0, 0];
                this.$set(this.tableFilters[tableReference], colKey, {
                    range: [bounds[0], bounds[1]],
                    sortby: "",
                    locked: true
                });
            }

            this.$set(this.tableFiltersOrder, tableReference, []);

            if (tableReference === "resamplesTable") {
                this.activeResamplesList = sortData;
                this.paginateResamples(1);
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
            } else if (tableReference === "modelDetailsTable") {
                this.activeModelsList = sortData;
                this.paginateModels(1);
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            }
        },
        /**
         * Export table to Excel via lazy dynamic import of Export2Excel
         * @param  {string} tableType models or resamples
         */
        exportTableToCSV(tableType) {
            this.tableLoading[tableType] = true;

            let downloadFilename = "";
            let exportData = [];

            if (tableType === "models") {
                exportData = JSON.parse(JSON.stringify(this.currentResampleModels));
                downloadFilename = tableType + "_resampleID_" + this.selectedFeatureSetId;
            } else if (tableType === "resamples") {
                exportData = JSON.parse(JSON.stringify(this.jobDetailsData.resamplesList || []));
                downloadFilename = tableType + "_" + this.jobDetailsData.queueDetails.id;
            }

            if (exportData.length === 0) {
                this.tableLoading[tableType] = false;
                return;
            }

            // Map performance and packageDetails variables to root column node
            const flattenData = exportData.map(function(item) {
                let itemFlat = item;
                if (typeof item.performance !== "undefined" && item.performance !== null) {
                    itemFlat = Object.assign(itemFlat, item.performance);
                    delete itemFlat.performance;
                }
                if (typeof item.packageDetails !== "undefined" && item.packageDetails !== null) {
                    itemFlat = Object.assign(itemFlat, item.packageDetails);
                    delete itemFlat.packageDetails;
                }
                return itemFlat;
            });
            const filterVal = Object.keys(flattenData[0]);
            const tHeader = filterVal;
            const formattedData = this.formatJson(filterVal, flattenData);

            import("@/vendor/Export2Excel")
                .then((excel) => {
                    excel.export_json_to_excel(tHeader, formattedData, downloadFilename);
                    this.tableLoading[tableType] = false;
                })
                .catch((error) => {
                    console.error("Failed to export Excel:", error);
                    this.$message({
                        type: "error",
                        message: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.index.messages.export_failed")
                    });
                    this.tableLoading[tableType] = false;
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
        copyToClipboard(content, event) {
            clipboard(content, event);
        }
    },
    watch: {
        selectedQueueID(newVal, oldVal) {
            if (String(newVal || "") !== String(oldVal || "")) {
                this.resetForQueueSwitch();
            }
        },
        activeDatasetSubTabName() {
            dismissAllTooltips();
            if (this._isHydratingQueue || this._isDeactivated || !this.getActiveQueueId()) {
                return;
            }
            this.persistQueueState();
            this.syncQueueRouteQuery();
        },
        currentQueueIdForPredict(newVal) {
            if (newVal) {
                this.syncClosedLoopExplorationStage();
            }
        },
        selectedFeatureSetId() {
            if (this._isHydratingQueue || this._isDeactivated || !this.getActiveQueueId()) {
                return;
            }
            this.persistQueueState();
            this.syncQueueRouteQuery();
            this.syncClosedLoopExplorationStage();
        },
        selectedModelsIDs(newVal) {
            if (this._isHydratingQueue || this._isDeactivated || !this.getActiveQueueId()) {
                return;
            }
            this.syncClosedLoopExplorationStage();
            if (Array.isArray(newVal) && newVal.length > 0) {
                this.$nextTick(() => {
                    this.tryConsumeOpenPredictQuery();
                });
            }
            var sig = intArraySig(newVal);
            if (sig === this._lastSyncedModelsSig) {
                return;
            }
            this.persistQueueState();
            this.syncQueueRouteQuery();
        },
        "$route.query.openPredict": function(newVal) {
            if (String(firstQueryScalar(newVal) || "") === "1") {
                this.$nextTick(() => {
                    this.tryConsumeOpenPredictQuery();
                });
            }
        },
        "$route.query.tab": function(newVal) {
            if (this._isHydratingQueue || this._isDeactivated || !this.isOnExplorationRoute()) {
                return;
            }
            var rawTab = firstQueryScalar(newVal);
            var targetKey = typeof rawTab === "string" && rawTab ? rawTab : "";
            if (!targetKey || targetKey === this.activeDatasetSubTabName || !this.isAllowedSubTabKey(targetKey)) {
                return;
            }
            var targetObj = this.allDatasetSubTabs.find(function(t) {
                return t && t.key === targetKey;
            });
            if (targetObj && !this.isSubTabDisabled(targetObj)) {
                this.activeDatasetSubTabName = targetKey;
            }
        },
        isMobile() {
            this.$nextTick(() => {
                if (this.$refs.resamplesTable) {
                    this.$refs.resamplesTable.doLayout();
                }
                if (this.$refs.modelDetailsTable) {
                    this.$refs.modelDetailsTable.doLayout();
                }
            });
        },
        "jobDetailsData.queueDetails": function(newVal) {
            var nextQueueId = newVal && newVal.id ? parsePositiveInt(newVal.id) : null;
            if (nextQueueId === null) {
                // Transitioning to a new queue while loading — hold hydration so empty state does not overwrite persisted state
                this._isHydratingQueue = true;
                this._lastQueueId = null;
                this._hydratedQueueId = null;
                this._autoSelectedResampleId = null;
                this._userClearedResampleForQueue = null;
                return;
            }
            if (String(nextQueueId) !== String(this._lastQueueId || "")) {
                this._lastQueueId = nextQueueId;
                this._autoSelectedResampleId = null;
                this._userClearedResampleForQueue = null;
                if (this._hydratedQueueId !== String(nextQueueId)) {
                    this.hydrateQueueLocalState(nextQueueId);
                }
            }
            if (newVal && typeof newVal.selectedOptions !== "undefined") {
                this.queueClassesDisplay = Array.isArray(newVal.selectedOptions.classes) ? newVal.selectedOptions.classes : [];
                this.$set(this.tableFilters, "resamplesTable", {});
                this.$set(this.tableFiltersOrder, "resamplesTable", []);

                this.$nextTick(() => {
                    this.datasetsTabMapOptions = this.syncCoreTabsMetadata([]);
                    if (this.selectedModelsIDs.length === 0 && this.selectedFeatureSetId <= 0 && this.activeResamplesList.length === 0) {
                        this.activeModelsList = [];
                        this.displayModels = [];
                        this.selectedModels = [];
                        if (this.$refs.resamplesTable) {
                            this.$refs.resamplesTable.setCurrentRow();
                            this.$refs.resamplesTable.clearSelection();
                        }
                    }
                });
            }
        },
        "jobDetailsData.resamplesList": function(newVal) {
            var list = Array.isArray(newVal) ? newVal.slice() : [];
            this.activeResamplesList = list;

            var targetPage = 1;
            if (this._isHydratingQueue) {
                this._hadExplicitResamplePage = this._pendingResamplePage !== null;
                targetPage = clampPage(this._pendingResamplePage || 1, list.length, this.paginateResamplesData.page_size);
                this._pendingResamplePage = null;
            } else {
                targetPage = clampPage(this.paginateResamplesData.currentPage || 1, list.length, this.paginateResamplesData.page_size);
            }
            this.paginateResamples(targetPage, true);
            if (this.$refs.resamplesTable) {
                this.$refs.resamplesTable.doLayout();
            }
            if (this.$refs.modelDetailsTable) {
                this.$refs.modelDetailsTable.doLayout();
            }

            this.$nextTick(() => {
                if (list.length === 0) {
                    this.activeModelsList = [];
                    this.displayModels = [];
                    this.selectedModels = [];
                    if (this._isHydratingQueue && this.getActiveQueueId()) {
                        this.finishQueueHydration();
                    }
                    return;
                }
                this.initSelectedResample(list);
            });
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss">
.datasetsTab-container {
    .step-card {
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

        > .el-card__header {
            padding: 12px 16px;
            background-color: #fbfcfe;
            border-bottom: 1px solid #edf2f7;
        }
    }

    .card-header-flex {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
    }

    .step-heading-group {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1 1 240px;
    }

    .step-circle {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 12.5px;
        font-weight: 700;
        background-color: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

        &.is-complete {
            background-color: #2563eb;
            border-color: #2563eb;
            color: #ffffff;
        }
    }

    .step-title-copy {
        min-width: 0;
    }

    .card_intro {
        line-height: 1.3;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }

    .step-helper {
        margin-top: 2px;
        font-size: 12px;
        line-height: 1.35;
        color: #64748b;
    }

    .models_actions_right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        max-width: 100%;
    }

    .selection-count-badge {
        display: inline-flex;
        align-items: center;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.3;
        white-space: nowrap;

        &.is-active {
            background-color: #ecfdf5;
            border: 1px solid #a7f3d0;
            color: #065f46;
        }

        &.is-neutral {
            background-color: #f1f5f9;
            border: 1px solid #e2e8f0;
            color: #475569;
        }
    }

    .clear-selection-link {
        padding: 4px 6px;
        font-size: 12px;
        font-weight: 600;
        color: #64748b;

        &:hover {
            color: #dc2626;
        }
    }

    .models_actions_wrap {
        flex: 0 1 350px;
        max-width: 100%;
        min-width: 0;
    }

    .models_actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 6px 8px;
        max-width: 100%;

        .el-button {
            margin-left: 0;
        }

        .classes-select {
            width: 100%;
            max-width: 350px;
            min-width: 0;
        }
    }

    .models-toolbar-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        max-width: 100%;

        .el-button-group {
            display: inline-flex;
            flex-wrap: nowrap;
            flex-shrink: 0;
        }

        .predict-cohort-btn {
            font-weight: 600;
            white-space: nowrap;
            max-width: 100%;
        }
    }

    .analysis-step-section {
        margin-top: 16px;
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 14px 16px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }

    .analysis-section-header {
        margin-bottom: 12px;
    }

    .model-prompt-banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px 14px;
        padding: 10px 14px;
        margin-bottom: 12px;
        border-radius: 10px;
        border: 1px solid #bfdbfe;
        background-color: #eff6ff;
        color: #1e40af;

        .prompt-banner-main {
            display: flex;
            align-items: center;
            gap: 9px;
            flex: 1 1 260px;
            min-width: 0;
        }

        .prompt-banner-icon {
            font-size: 16px;
            color: #2563eb;
            flex-shrink: 0;
        }

        .prompt-banner-text {
            font-size: 12.5px;
            line-height: 1.4;
            min-width: 0;
            word-break: break-word;
        }

        .prompt-banner-btn {
            flex-shrink: 0;
            font-weight: 600;
        }
    }

    .sub-tab-label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .sub-tab-icon {
        font-size: 14px;
        color: #64748b;
        transition: color 0.14s ease;
    }

    .tab-req-pill {
        display: inline-flex;
        align-items: center;
        padding: 0 5px;
        border-radius: 999px;
        background-color: #f1f5f9;
        color: #64748b;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.5;
    }

    /* Mark active tab in bold and keep locked tabs clearly legible */
    .analysis-sub-tabs.el-tabs--card > .el-tabs__header {
        margin-bottom: 14px;
        border-bottom-color: #e2e8f0;

        .el-tabs__nav {
            border-color: #e2e8f0;
            border-top-left-radius: 8px;
            border-top-right-radius: 8px;
        }

        .el-tabs__item {
            border-left-color: #e2e8f0;
            color: #334155;
            font-weight: 500;
            padding: 0 14px;

            &.is-active {
                font-weight: 700;
                color: #1d4ed8;
                background-color: #ffffff;

                .sub-tab-icon {
                    color: #2563eb;
                }
            }

            &.is-disabled {
                opacity: 0.5;
                color: #64748b;
                background-color: #f8fafc;
                cursor: not-allowed !important;
            }
        }
    }

    .el-table__expanded-cell[class*="cell"] {
        padding: 5px 0;
    }

    .el-table .warning-row {
        background: oldlace;
    }

    .el-table .success-row {
        background: #f0f9eb;
    }

    .datasets-table-stage {
        position: relative;
    }

    .flud-selects {
        width: 100%;
    }
}

@media only screen and (max-width: 767px) {
    .datasetsTab-container {
        .step-card > .el-card__header {
            padding: 10px 12px;
        }

        .analysis-step-section {
            padding: 12px;
        }

        .models_actions_right {
            justify-content: flex-start;
            width: 100%;
        }

        .models_actions_wrap {
            flex: 1 1 100%;
            width: 100%;
        }

        .models_actions {
            justify-content: flex-start;
            width: 100%;

            .classes-select {
                max-width: 100%;
            }
        }

        .model-prompt-banner {
            padding: 10px 12px;

            .prompt-banner-btn {
                width: 100%;
            }
        }

        .analysis-sub-tabs.el-tabs--card > .el-tabs__header .el-tabs__item {
            padding: 0 10px;
            font-size: 12.5px;
        }
    }

    .null-twin-cell {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .null-parent-ref {
        font-size: 11px;
        color: #64748b;
    }

    .model-name-cell {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .model-chance-tag {
        margin-left: 2px;
    }

    .null-delta-text {
        font-size: 11.5px;
        font-family: monospace;
        color: #334155;
    }
}
</style>
