<template>
    <div class="editing-umap-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.alert.function_disabled.title')"
                    description="Tab is currently disabled. Please try to refresh or choose another file from Workspace."
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <discovery-smart-guide
            v-if="tabEnabled !== false"
            mode="umap"
            :columns="availableColumns"
            :summary="selectedFileDetails ? selectedFileDetails.summary : null"
            :selected-features="settingsForm.selectedColumns"
            :selected-groups="settingsForm.groupingVariables"
            :selected-colors="settingsForm.colorVariables"
            :excluded-columns="settingsForm.excludedColumns"
            :current-pre-process="selectedPreProcess"
            @toggle-feature="onGuideToggleFeature"
            @toggle-group="onGuideToggleGroup"
            @toggle-color="onGuideToggleColor"
            @apply-feature-preset="onGuideApplyPreset"
            @exclude-columns="onGuideExcludeColumns"
            @apply-preprocess="onGuideApplyPreProcess"
            @apply-starter="onGuideApplyStarter"
        />
        <el-row v-if="tabEnabled !== false" :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <el-collapse-item title="Column Selection" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Columns</span>
                                    <span class="field-label-actions">
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                Please select columns you wish to analyze and plot. Leaving this empty will take all columns except excluded ones.
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                        <el-button
                                            size="mini"
                                            type="success"
                                            plain
                                            circle
                                            icon="el-icon-download"
                                            title="Export column metadata (Excel)"
                                            v-waves
                                            @click="downloadTable"
                                        ></el-button>
                                    </span>
                                </div>
                                <column-select
                                    v-model="settingsForm.selectedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item label="First (n) columns">
                                <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="50000"></el-input-number>
                            </el-form-item>

                            <el-form-item label="Exclude Columns">
                                <column-select
                                    v-model="settingsForm.excludedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Grouping variable</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Optional categorical column(s) (&lt; 10% unique values, &ge; 2 levels) for supervised metric-learning UMAP tabs and optional train/test partition projection.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <column-select
                                    v-model="settingsForm.groupingVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isGroupingOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Color variable</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Optional continuous numeric column(s) used to color interactive scatter plots. Included in selected features automatically.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <column-select
                                    v-model="settingsForm.colorVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isColorOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item title="Clustering Settings" name="clusteringSettings">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_algorithm.title')">
                                <el-select
                                    size="small"
                                    v-model="settingsForm.clusterType"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                >
                                    <el-option v-for="item in settingsOptions.clusterType" :key="item.value" :label="item.name" :value="item.value">
                                        <span style="float: left">{{ item.name }}</span>
                                        <el-tooltip placement="top" style="float: right; padding-top: 8px">
                                            <div slot="content">{{ item.description }}</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.title") }}
                                    </span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.description") }}
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <el-radio-group v-model="settingsForm.clusterSpace" size="mini" class="cluster-space-toggle" @change="onClusterSpaceManualChange">
                                    <el-radio-button label="high_dim">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.high_dim") }}
                                    </el-radio-button>
                                    <el-radio-button label="embedding_2d">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.embedding_2d") }}
                                    </el-radio-button>
                                </el-radio-group>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.clusterType === 'Hierarchical'"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.label')"
                            >
                                <el-select
                                    size="small"
                                    v-model="settingsForm.clustLinkage"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingsOptions.clustLinkage"
                                        :key="item.id"
                                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.options.' + item.id)"
                                        :value="item.id"
                                    />
                                </el-select>
                            </el-form-item>

                            <template v-if="settingsForm.clusterType === 'Louvain'">
                                <el-row class="settings-mini-grid">
                                    <el-col :span="12">
                                        <el-form-item>
                                            <div class="field-label-row">
                                                <span class="field-label-text">K neighbors</span>
                                                <el-tooltip placement="top">
                                                    <div slot="content">
                                                        Nearest neighbors used for the KNN graph (default 30 for UMAP Louvain).
                                                    </div>
                                                    <i class="el-icon-question"></i>
                                                </el-tooltip>
                                            </div>
                                            <el-input-number size="small" v-model="settingsForm.knn_clusters" :step="1" :min="2" :max="2048"></el-input-number>
                                        </el-form-item>
                                    </el-col>
                                    <el-col :span="12">
                                        <el-form-item label="Best cluster">
                                            <el-select size="small" v-model="settingsForm.pickBestClusterMethod" placeholder="Select method">
                                                <el-option v-for="method in settingsOptions.pickBestClusterMethod" :key="method.value" :label="method.name" :value="method.value">
                                                    <span style="display: flex; justify-content: space-between; align-items: center;">
                                                        <span>{{ method.name }}</span>
                                                        <el-tooltip placement="right">
                                                            <div slot="content" style="max-width: 260px">{{ method.description }}</div>
                                                            <i class="el-icon-question" style="margin-left: 8px;"></i>
                                                        </el-tooltip>
                                                    </span>
                                                </el-option>
                                            </el-select>
                                        </el-form-item>
                                    </el-col>
                                </el-row>

                                <el-form-item>
                                    <div class="field-label-row">
                                        <span class="field-label-text">Resolution increments</span>
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                Step sizes tested during Louvain community detection (typical: 0.05–0.4).
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </div>
                                    <el-select size="small" v-model="settingsForm.resolution_increments" multiple collapse-tags placeholder="Select increments">
                                        <el-option v-for="increment in [0.01, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5]" :key="increment" :label="increment" :value="increment"></el-option>
                                    </el-select>
                                </el-form-item>

                                <el-form-item>
                                    <div class="field-label-row">
                                        <span class="field-label-text">Minimum modularity</span>
                                        <el-tooltip placement="top">
                                            <div slot="content">
                                                Minimum modularity thresholds tested for accepting community divisions.
                                            </div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </div>
                                    <el-select size="small" v-model="settingsForm.min_modularities" multiple collapse-tags placeholder="Select modularities">
                                        <el-option v-for="modularity in [0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9]" :key="modularity" :label="modularity" :value="modularity"></el-option>
                                    </el-select>
                                </el-form-item>

                                <el-form-item>
                                    <div class="field-label-row">
                                        <span class="field-label-text">Target clusters range</span>
                                        <el-tooltip placement="top">
                                            <div slot="content">Preferred minimum and maximum number of clusters (e.g., 3 to 6).</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </div>
                                    <div class="dual-range-inputs">
                                        <el-input-number size="small" v-model="settingsForm.target_clusters_range[0]" :step="1" :min="1" :max="64"></el-input-number>
                                        <span class="dual-range-separator">to</span>
                                        <el-input-number size="small" v-model="settingsForm.target_clusters_range[1]" :step="1" :min="1" :max="64"></el-input-number>
                                    </div>
                                </el-form-item>

                                <template v-if="settingsForm.pickBestClusterMethod === 'SIMON'">
                                    <el-form-item label="Selected Columns (SIMON)">
                                        <column-select
                                            v-model="settingsForm.selectedColumnsSIMON"
                                            :columns="availableColumns"
                                            :multiple="true"
                                            :emit-object="true"
                                            value-key="remapped"
                                            size="small"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                        />
                                    </el-form-item>

                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">
                                                Weights
                                                <el-tooltip placement="top">
                                                    <div slot="content">Weights for AUROC, modularity, and silhouette scores (must sum to 1.00).</div>
                                                    <i class="el-icon-question"></i>
                                                </el-tooltip>
                                            </span>
                                            <span class="weights-sum-controls">
                                                <el-tag size="mini" :type="weightsValid ? 'success' : 'warning'">
                                                    Sum: {{ weightsTotal.toFixed(2) }}
                                                </el-tag>
                                                <el-button
                                                    v-if="!weightsValid && weightsTotal > 0"
                                                    size="mini"
                                                    type="text"
                                                    style="padding: 0 2px"
                                                    @click="normalizeWeightsToOne"
                                                >
                                                    Balance
                                                </el-button>
                                            </span>
                                        </div>
                                        <div class="weights-grid">
                                            <div class="weight-item">
                                                <span>AUROC ({{ formatWeight(settingsForm.weights.AUROC) }})</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.AUROC" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                            <div class="weight-item">
                                                <span>Modularity ({{ formatWeight(settingsForm.weights.modularity) }})</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.modularity" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                            <div class="weight-item">
                                                <span>Silhouette ({{ formatWeight(settingsForm.weights.silhouette) }})</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.silhouette" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                        </div>
                                    </el-form-item>
                                </template>
                            </template>

                            <el-form-item v-if="['Hierarchical', 'Mclust', 'Density'].indexOf(settingsForm.clusterType) !== -1">
                                <div class="field-label-row">
                                    <span class="field-label-text">epsQuantile</span>
                                    <el-tooltip placement="top">
                                        <div slot="content" style="max-width: 280px">
                                            Quantile of k-nearest-neighbor distances used to determine the DBSCAN neighborhood density radius (eps).
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <el-input-number size="small" v-model="settingsForm.epsQuantile" :step="0.05" :min="0" :max="1"></el-input-number>
                            </el-form-item>

                            <template v-if="['Hierarchical', 'Mclust'].indexOf(settingsForm.clusterType) !== -1">
                                <el-form-item>
                                    <div class="switch-row">
                                        <span class="field-label-text">
                                            Exclude outliers
                                            <el-tooltip placement="top">
                                                <div slot="content">Exclude DBSCAN-detected sparse outliers before clustering.</div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </span>
                                        <el-switch v-model="settingsForm.excludeOutliers"></el-switch>
                                    </div>
                                </el-form-item>
                                <el-form-item label="Cluster groups">
                                    <el-input-number size="small" v-model="settingsForm.clustGroups" :step="1" :min="2" :max="128"></el-input-number>
                                </el-form-item>
                            </template>
                        </el-collapse-item>

                        <el-collapse-item title="Preprocessing & Split" name="preprocessingOptions">
                            <preprocess-controls
                                v-model="selectedPreProcess"
                                :has-na="datasetHasNa"
                                tooltip-text="Apply assay transforms and caret preprocessing before UMAP. When Partition split < 100%, preprocessing is fit strictly on Training rows to prevent data leakage."
                            />

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        Remove NA
                                        <el-tooltip placement="top">
                                            <div slot="content">Drop rows with missing (NA) values before calculating UMAP.</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">Partition split (%)</span>
                                    <el-tooltip placement="top">
                                        <div slot="content">
                                            Used when a grouping variable is selected to fit supervised UMAP on the Training split and project Testing samples.
                                        </div>
                                        <i class="el-icon-question"></i>
                                    </el-tooltip>
                                </div>
                                <el-slider
                                    v-model="settingsForm.selectedPartitionSplit"
                                    :step="5"
                                    :min="50"
                                    :max="100"
                                    :disabled="!hasGroupingSelected"
                                    show-input
                                    :format-tooltip="formatPartitionSplitTooltip"
                                    show-stops
                                ></el-slider>
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item title="Dataset Analysis" name="datasetAnalysisSettings">
                            <el-form-item label="Dataset analysis type">
                                <el-select size="small" v-model="settingsForm.datasetAnalysisType" placeholder="Select">
                                    <el-option v-for="item in settingsOptions.datasetAnalysisType" :key="item.id" :label="item.label" :value="item.id"></el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        Grouped display
                                        <el-tooltip placement="top">
                                            <div slot="content">Display mean values per cluster on the heatmap (scaled by row when enabled).</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisGrouped"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item v-if="['Hierarchical', 'Mclust', 'Density'].indexOf(settingsForm.clusterType) !== -1">
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        Remove outliers downstream
                                        <el-tooltip placement="top">
                                            <div slot="content">Exclude outlier cluster rows from the heatmap display and exported ML dataset.</div>
                                            <i class="el-icon-question"></i>
                                        </el-tooltip>
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisRemoveOutliersDownstream"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.datasetAnalysisType === 'heatmap' && datasetAnalysisSortColumnOptions.length > 0"
                                label="Sort column"
                            >
                                <el-select size="small" v-model="settingsForm.datasetAnalysisSortColumn" filterable placeholder="Select">
                                    <el-option
                                        v-for="item in datasetAnalysisSortColumnOptions"
                                        :key="item.id"
                                        :label="item.label"
                                        :value="item.id"
                                    ></el-option>
                                </el-select>
                            </el-form-item>

                            <el-row v-if="settingsForm.datasetAnalysisType === 'cluster'" class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item label="Cluster linkage">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.datasetAnalysisClustLinkage"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingsOptions.clustLinkage"
                                                :key="item.id"
                                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.options.' + item.id)"
                                                :value="item.id"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Cluster ordering">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.datasetAnalysisClustOrdering"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.tree_ordering.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingsOptions.clustOrdering"
                                                :key="item.id"
                                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.tree_ordering.options.' + item.id)"
                                                :value="item.id"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>
                    </el-collapse>

                    <div class="pandora-action-buttons">
                        <el-button size="small" plain round icon="el-icon-refresh-left" :disabled="loadingPlot" @click="resetSettings">
                            Reset defaults
                        </el-button>
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button type="danger" size="small" plain round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            Cancel
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container">
                <discovery-workbench-shell
                    title="UMAP Embedding Workbench"
                    :kpi-cards="workbenchKpiCards"
                    :stage-view.sync="workbenchStageView"
                    :interactive-disabled="!hasInteractiveScatter"
                    style-button-label="R Style"
                    style-drawer-title="Publication R Plot Style"
                >
                    <div slot="bar-actions" class="dwb-bar-actions-inline">
                        <span v-if="isPlotCached" class="scatter-cache-chip">
                            <i class="el-icon-time"></i> Cached
                        </span>
                        <el-button
                            v-if="hasUmapPlots || hasInteractiveScatter"
                            size="mini"
                            type="text"
                            icon="el-icon-refresh"
                            :disabled="loadingPlot"
                            @click="handleForceRerender"
                        >
                            Re-render
                        </el-button>
                    </div>

                    <div slot="style-drawer" class="dwb-style-form-wrap">
                        <el-form :model="settingsForm" size="small" class="pandora-settings-form dwb-drawer-form">
                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item label="Theme">
                                        <el-select v-model="settingsForm.theme" size="small" placeholder="Select">
                                            <el-option v-for="item in settingsOptions.theme" :key="item.id" :label="item.name" :value="item.id">
                                                <span style="float: left">{{ item.name }}</span>
                                                <span style="float: right; color: #8492a6; font-size: 13px">
                                                    <el-tooltip placement="top">
                                                        <div slot="content" style="text-align: center">
                                                            <img
                                                                loading="lazy"
                                                                :src="'/static/images/plot_styles/' + item.id + '_' + settingsForm.colorPalette + '.svg'"
                                                                style="height: 125px"
                                                            />
                                                            <br />
                                                            <span style="max-width: 150px; display: block">{{ item.description }}</span>
                                                        </div>
                                                        <span class="el-icon-info"></span>
                                                    </el-tooltip>
                                                </span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Color">
                                        <el-select v-model="settingsForm.colorPalette" size="small" placeholder="Select">
                                            <el-option v-for="item in settingsOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
                                                <span style="float: left">{{ item.value }}</span>
                                                <span style="float: right; color: #8492a6; font-size: 13px">
                                                    <el-tooltip placement="top">
                                                        <div slot="content" style="text-align: center">
                                                            <img
                                                                loading="lazy"
                                                                :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'"
                                                                style="height: 125px"
                                                            />
                                                            <br />
                                                            <span style="max-width: 150px; display: block">colorblind: {{ item.colorblind }}</span>
                                                        </div>
                                                        <span class="el-icon-info"></span>
                                                    </el-tooltip>
                                                </span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="24">
                                    <el-form-item label="Legend position">
                                        <el-select v-model="settingsForm.legendPosition" size="small" placeholder="Select">
                                            <el-option v-for="item in settingsOptions.legendPosition" :key="item.id" :label="item.label" :value="item.id"></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Font size">
                                        <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="24"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Point size">
                                        <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.5" :max="10"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Ratio">
                                        <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item label="Plot size">
                                        <el-input-number size="small" v-model="settingsForm.plot_size" :step="1" :max="48" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <div class="dwb-drawer-footer">
                                <el-button type="primary" size="small" round icon="el-icon-refresh" :disabled="loadingPlot" @click="redrawImage">
                                    Apply &amp; Re-render
                                </el-button>
                            </div>
                        </el-form>
                    </div>

                    <template slot-scope="stage">
                <el-tabs v-model="activeTab" type="border-card" class="tab-container-second">
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.embedding')"
                        name="umap_plot"
                        :disabled="activeTab !== 'umap_plot' && isTabDisabled('umap_plot')"
                    >
                        <el-tabs
                            v-if="hasUmapPlots"
                            v-model="activeUmapGroupTab"
                            :tab-position="responsiveTabPosition('right')"
                            type="card"
                            class="tab-container-third-vertical"
                        >
                            <el-tab-pane
                                v-for="(plotData, plotIndex) in plot_data.umap_plot"
                                :key="'tab_umap_grouped_' + plotIndex"
                                :label="plotData.name"
                                :name="'tab_umap_grouped_' + plotIndex"
                                :lazy="plotIndex !== 0"
                            >
                                <el-row :gutter="12">
                                    <el-col :span="24" style="margin-bottom: 10px; text-align: left;">
                                        <span class="tab_intro_text" v-if="plotData.isMain">
                                            Unsupervised UMAP embedding — numeric features are projected into 2D so that similar samples appear closer together.
                                        </span>
                                        <span class="tab_intro_text" v-else>
                                            Supervised UMAP embedding (metric learning) grouped by "{{ plotData.name }}" — class labels and numeric features guide the projection so similar samples cluster together.
                                            <div v-if="plotData.text" class="umap-split-meta">{{ plotData.text }}</div>
                                        </span>
                                    </el-col>

                                    <el-col
                                        v-if="stage.effectiveView === 'split' && getUmapInteractiveData(plotData)"
                                        :key="'umap-split-main-' + plotIndex"
                                        :span="24"
                                    >
                                        <div class="dwb-split-grid">
                                            <div :key="'umap-split-int-wrap-main-' + plotIndex" class="dwb-split-pane">
                                                <interactive-scatter
                                                    v-if="activeTab === 'umap_plot' && activeUmapGroupTab === ('tab_umap_grouped_' + plotIndex)"
                                                    :key="'umap-split-int-main-' + plotIndex"
                                                    :interactive-data="getUmapInteractiveData(plotData)"
                                                    :file-id="selectedFileId"
                                                    :file-name="getBaseFilename()"
                                                    :height="isMobile ? '360px' : '480px'"
                                                    :default-color-by="getUmapDefaultColorBy(plotData)"
                                                    :loading="loadingPlot"
                                                />
                                            </div>
                                            <div :key="'umap-split-pub-wrap-main-' + plotIndex" class="dwb-split-pane">
                                                <plot-viewer
                                                    :key="'umap-split-pub-train-' + plotIndex"
                                                    :src="plotData.trainUrl"
                                                    :title="plotData.testUrl ? (plotData.name + ' — Training') : plotData.name"
                                                    :caption="plotData.isMain ? 'Unsupervised UMAP embedding' : 'Supervised UMAP embedding (Training)'"
                                                    :filename="getBaseFilename() + '_umap_' + plotIndex + '_train'"
                                                    :loading="loadingPlot"
                                                    loading-text="Computing UMAP embedding..."
                                                    :error-message="plotError"
                                                    :show-svg-download="Boolean(plotData.trainHasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.trainSvgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    :show-empty-action="false"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.trainSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_train')"
                                                />
                                                <plot-viewer
                                                    v-if="plotData.testUrl"
                                                    :key="'umap-split-pub-test-' + plotIndex"
                                                    class="dwb-split-stack-gap"
                                                    :src="plotData.testUrl"
                                                    :title="plotData.name + ' — Testing'"
                                                    caption="Supervised UMAP embedding (Testing projection)"
                                                    :filename="getBaseFilename() + '_umap_' + plotIndex + '_test'"
                                                    :loading="loadingPlot"
                                                    loading-text="Computing UMAP embedding..."
                                                    :show-svg-download="Boolean(plotData.testHasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.testSvgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    :show-empty-action="false"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.testSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_test')"
                                                />
                                            </div>
                                        </div>
                                    </el-col>

                                    <el-col
                                        v-else-if="stage.effectiveView === 'interactive' && getUmapInteractiveData(plotData)"
                                        :key="'umap-int-wrap-main-' + plotIndex"
                                        :span="24"
                                        class="umap_interactive"
                                    >
                                        <interactive-scatter
                                            v-if="activeTab === 'umap_plot' && activeUmapGroupTab === ('tab_umap_grouped_' + plotIndex)"
                                            :key="'umap-int-main-' + plotIndex"
                                            :interactive-data="getUmapInteractiveData(plotData)"
                                            :file-id="selectedFileId"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? '380px' : '540px'"
                                            :default-color-by="getUmapDefaultColorBy(plotData)"
                                            :loading="loadingPlot"
                                        />
                                    </el-col>

                                    <el-col v-else :key="'umap-pub-wrap-main-' + plotIndex" :span="24">
                                        <el-row :gutter="12">
                                            <el-col :xs="24" :lg="plotData.testUrl ? 12 : 24" class="umap_training">
                                                <plot-viewer
                                                    :key="'umap-pub-train-' + plotIndex"
                                                    :src="plotData.trainUrl"
                                                    :title="plotData.testUrl ? (plotData.name + ' — Training') : plotData.name"
                                                    :caption="plotData.isMain ? 'Unsupervised UMAP embedding' : 'Supervised UMAP embedding (Training)'"
                                                    :filename="getBaseFilename() + '_umap_' + plotIndex + '_train'"
                                                    :loading="loadingPlot"
                                                    loading-text="Computing UMAP embedding..."
                                                    :error-message="plotError"
                                                    :show-svg-download="Boolean(plotData.trainHasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.trainSvgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    :show-empty-action="false"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.trainSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_train')"
                                                />
                                            </el-col>

                                            <el-col v-if="plotData.testUrl" :xs="24" :lg="12" class="umap_testing">
                                                <plot-viewer
                                                    :key="'umap-pub-test-' + plotIndex"
                                                    :src="plotData.testUrl"
                                                    :title="plotData.name + ' — Testing'"
                                                    caption="Supervised UMAP embedding (Testing projection)"
                                                    :filename="getBaseFilename() + '_umap_' + plotIndex + '_test'"
                                                    :loading="loadingPlot"
                                                    loading-text="Computing UMAP embedding..."
                                                    :show-svg-download="Boolean(plotData.testHasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.testSvgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    :show-empty-action="false"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.testSvgKey, getBaseFilename() + '_umap_' + plotIndex + '_test')"
                                                />
                                            </el-col>
                                        </el-row>
                                    </el-col>
                                </el-row>
                            </el-tab-pane>
                        </el-tabs>

                        <plot-viewer
                            v-else
                            :src="''"
                            title="UMAP Embedding"
                            :loading="loadingPlot"
                            loading-text="Computing UMAP embedding..."
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-flag"
                            empty-title="No UMAP embedding generated yet"
                            empty-description="Computes a fast 2D Uniform Manifold Approximation and Projection (unsupervised by default, plus supervised metric learning tabs when grouping variables are selected)."
                            empty-hint="Optional: pick a grouping variable and lower Partition split below 100% to project held-out test samples without data leakage."
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Clustered UMAP Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.clustered')"
                        name="umap_cluster_plot"
                        :lazy="true"
                        :disabled="activeTab !== 'umap_cluster_plot' && !plot_data.umap_cluster_plot_url"
                    >
                        <div v-if="plot_data.umap_cluster_plot_url">
                            <div class="tab_intro_text_umap">
                                <span>
                                    Clustered UMAP plot using <strong>{{ plot_data.clusteringMethod || settingsForm.clusterType }}</strong> clustering.
                                </span>
                                <el-tag size="small" type="info">
                                    Space:
                                    <strong>
                                        {{
                                            (plot_data.clusterSpace || settingsForm.clusterSpace) === "high_dim"
                                                ? $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.high_dim")
                                                : $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.embedding_2d")
                                        }}
                                    </strong>
                                </el-tag>
                                <el-tag v-if="plot_data.num_clusters !== false && plot_data.num_clusters !== null" size="small" type="primary">
                                    Clusters: <strong>{{ plot_data.num_clusters }}</strong>
                                </el-tag>
                                <el-tag v-if="plot_data.avg_silhouette_score !== false && plot_data.avg_silhouette_score !== null" size="small" type="info">
                                    Avg. silhouette: <strong>{{ plot_data.avg_silhouette_score }}</strong>
                                </el-tag>
                                <el-tag v-if="plot_data.modularity !== false && plot_data.modularity !== null" size="small" type="success">
                                    Modularity: <strong>{{ plot_data.modularity }}</strong>
                                </el-tag>
                                <div v-if="plot_data.saveDatasetHash !== false" class="cluster-header-actions">
                                    <el-button
                                        size="mini"
                                        type="primary"
                                        icon="el-icon-cpu"
                                        :loading="mlActionLoading"
                                        @click="analyzeClustersInSimon"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.analyze_simon") }}
                                    </el-button>
                                    <el-button
                                        size="mini"
                                        plain
                                        icon="el-icon-download"
                                        @click="downloadClusteredCsv"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.export_cluster_csv") }}
                                    </el-button>
                                </div>
                            </div>

                            <el-tabs
                                v-model="cUmapActiveTab"
                                :tab-position="responsiveTabPosition('right')"
                                type="card"
                                class="tab-container-third-vertical"
                            >
                                <el-tab-pane v-if="plot_data.umap_cluster_plot_url" label="Clusters" name="c_umap_clusters">
                                    <div
                                        v-if="stage.effectiveView === 'split' && getClusteredInteractiveData()"
                                        key="umap-split-cluster"
                                        class="dwb-split-grid"
                                    >
                                        <div key="umap-split-int-wrap-cluster" class="dwb-split-pane">
                                            <interactive-scatter
                                                v-if="activeTab === 'umap_cluster_plot' && cUmapActiveTab === 'c_umap_clusters'"
                                                key="umap-split-int-cluster"
                                                :interactive-data="getClusteredInteractiveData()"
                                                :file-id="selectedFileId"
                                                :file-name="getBaseFilename()"
                                                :height="isMobile ? '360px' : '480px'"
                                                default-color-by="__cluster__"
                                                :loading="loadingPlot"
                                            />
                                        </div>
                                        <div key="umap-split-pub-wrap-cluster" class="dwb-split-pane">
                                            <plot-viewer
                                                key="umap-split-pub-cluster"
                                                :src="plot_data.umap_cluster_plot_url"
                                                :title="'Clustered UMAP (' + (plot_data.clusteringMethod || settingsForm.clusterType) + ')'"
                                                :filename="getBaseFilename() + '_umap_clusters'"
                                                :loading="loadingPlot"
                                                loading-text="Computing UMAP clustering..."
                                                :show-svg-download="Boolean(plot_data.umap_cluster_plot_has_svg)"
                                                :resolve-svg="makeSvgResolver('umap_cluster_plot')"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                @rerender="handleForceRerender"
                                                @cancel="cancelActiveRequest(false)"
                                                @download-svg="downloadSvgKey('umap_cluster_plot', getBaseFilename() + '_umap_clusters')"
                                            />
                                        </div>
                                    </div>
                                    <div
                                        v-else-if="stage.effectiveView === 'interactive' && getClusteredInteractiveData()"
                                        key="umap-int-wrap-cluster"
                                    >
                                        <interactive-scatter
                                            v-if="activeTab === 'umap_cluster_plot' && cUmapActiveTab === 'c_umap_clusters'"
                                            key="umap-int-cluster"
                                            :interactive-data="getClusteredInteractiveData()"
                                            :file-id="selectedFileId"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? '380px' : '540px'"
                                            default-color-by="__cluster__"
                                            :loading="loadingPlot"
                                        />
                                    </div>
                                    <plot-viewer
                                        v-else
                                        key="umap-pub-cluster"
                                        :src="plot_data.umap_cluster_plot_url"
                                        :title="'Clustered UMAP (' + (plot_data.clusteringMethod || settingsForm.clusterType) + ')'"
                                        :filename="getBaseFilename() + '_umap_clusters'"
                                        :loading="loadingPlot"
                                        loading-text="Computing UMAP clustering..."
                                        :show-svg-download="Boolean(plot_data.umap_cluster_plot_has_svg)"
                                        :resolve-svg="makeSvgResolver('umap_cluster_plot')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('umap_cluster_plot', getBaseFilename() + '_umap_clusters')"
                                    />
                                </el-tab-pane>
                                <el-tab-pane v-if="plot_data.cluster_features_means_url" label="Features" name="c_umap_features" :lazy="true">
                                    <plot-viewer
                                        :src="plot_data.cluster_features_means_url"
                                        title="Cluster Feature Means"
                                        :filename="getBaseFilename() + '_umap_cluster_feature_means'"
                                        :loading="loadingPlot"
                                        loading-text="Computing UMAP clustering..."
                                        :show-svg-download="Boolean(plot_data.cluster_features_means_has_svg)"
                                        :resolve-svg="makeSvgResolver('cluster_features_means')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('cluster_features_means', getBaseFilename() + '_umap_cluster_feature_means')"
                                    />
                                </el-tab-pane>
                                <el-tab-pane v-if="plot_data.cluster_features_means_separated_url" label="FoldChange" name="c_umap_fold_change" :lazy="true">
                                    <plot-viewer
                                        :src="plot_data.cluster_features_means_separated_url"
                                        title="Cluster Feature Fold Change (Separated)"
                                        :filename="getBaseFilename() + '_umap_cluster_fold_change'"
                                        :loading="loadingPlot"
                                        loading-text="Computing UMAP clustering..."
                                        :show-svg-download="Boolean(plot_data.cluster_features_means_separated_has_svg)"
                                        :resolve-svg="makeSvgResolver('cluster_features_means_separated')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('cluster_features_means_separated', getBaseFilename() + '_umap_cluster_fold_change')"
                                    />
                                </el-tab-pane>
                            </el-tabs>
                        </div>
                        <plot-viewer
                            v-else
                            :src="''"
                            title="Clustered UMAP Analysis"
                            :loading="loadingPlot"
                            loading-text="Running UMAP & clustering..."
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-share"
                            empty-title="No clustered UMAP plot yet"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Cluster Markers Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.markers')"
                        name="umap_markers"
                        :lazy="true"
                        :disabled="activeTab !== 'umap_markers' && !hasMarkerResults"
                    >
                        <cluster-markers-panel
                            v-if="hasMarkerResults"
                            :marker-table="plot_data.markerTable"
                            :marker-summary="plot_data.markerSummary"
                            :save-marker-table-hash="plot_data.saveMarkerTableHash"
                            :heatmap-url="plot_data.cluster_marker_heatmap_url"
                            :heatmap-has-svg="Boolean(plot_data.cluster_marker_heatmap_has_svg)"
                            :resolve-svg="makeSvgResolver('cluster_marker_heatmap')"
                            :loading="loadingPlot"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            :filename-base="getBaseFilename()"
                            mode-label="umap"
                            :heatmap-title="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.marker_heatmap')"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                            @download-svg="downloadSvgKey('cluster_marker_heatmap', getBaseFilename() + '_umap_marker_heatmap')"
                        />
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.markers')"
                            :loading="loadingPlot"
                            loading-text="Computing cluster marker differential statistics..."
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-data"
                            empty-title="No cluster markers computed yet"
                            empty-description="Run UMAP clustering to discover one-vs-rest BH-FDR marker features and top marker heatmaps."
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Dataset Analysis Heatmap Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.umapTab.tabs.dataset_analysis')"
                        name="umap_cluster_heatmap_plot"
                        :lazy="true"
                        :disabled="activeTab !== 'umap_cluster_heatmap_plot' && !plot_data.umap_cluster_heatmap_plot_url"
                    >
                        <plot-viewer
                            :src="plot_data.umap_cluster_heatmap_plot_url"
                            title="Heatmap of Clustered UMAP on Main Data"
                            :filename="getBaseFilename() + '_umap_cluster_heatmap'"
                            :loading="loadingPlot"
                            loading-text="Generating cluster heatmap..."
                            :error-message="plotError"
                            :show-svg-download="Boolean(plot_data.umap_cluster_heatmap_plot_has_svg)"
                            :resolve-svg="makeSvgResolver('umap_cluster_heatmap_plot')"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-grid"
                            empty-title="No cluster heatmap yet"
                            empty-description="Shows feature expression across discovered UMAP clusters with options to export or launch supervised SIMON ML."
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.correlationTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                            @download-svg="downloadSvgKey('umap_cluster_heatmap_plot', getBaseFilename() + '_umap_cluster_heatmap')"
                        >
                            <el-dropdown
                                v-if="plot_data.saveDatasetHash !== false"
                                slot="actions"
                                @command="handleDatasetAction"
                            >
                                <el-button type="primary" size="mini" :loading="mlActionLoading">
                                    Dataset Actions <i class="el-icon-arrow-down el-icon--right"></i>
                                </el-button>
                                <el-dropdown-menu slot="dropdown">
                                    <el-dropdown-item command="analyzeSimon">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.analyze_simon") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item command="downloadCsv">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.export_cluster_csv") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item command="saveWorkspace">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.save_workspace") }}
                                    </el-dropdown-item>
                                </el-dropdown-menu>
                            </el-dropdown>
                        </plot-viewer>
                    </el-tab-pane>
                </el-tabs>
                    </template>
                </discovery-workbench-shell>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchUmapPlot, getDatasetTempPath, downloadSavedObject, resolveTempArtifactToken } from "@/api/plots";
import { uploadTempToWorkspace } from "@/api/backend";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import PreprocessControls from "../../PreprocessControls";
import DiscoverySmartGuide from "../../DiscoverySmartGuide";
import DiscoveryWorkbenchShell from "../../DiscoveryWorkbenchShell.vue";
import { toggleColumnItem, mergeUniqueColumns, removeColumnsByKeys } from "../../discoverySuggestions";
import ClusterMarkersPanel from "../../ClusterMarkersPanel";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload } from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, replaceRouteQuery, sanitizeScalarObject } from "@/utils/viewState";
import { hasImputationMethod, resolvePreProcessSelection } from "@/utils/preprocessing";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const CANCEL_NOTICE =
    "Plot request canceled. Note: the R plot server finishes its current background computation before starting the next request.";
const PLOT_CACHE_ENDPOINT = "/plots/editing/umap/render-plot";
const EDITING_ROUTE_PATH = "/apps/unsupervised-learning/start-exploration";
const PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";

function isValidScatterPayload(obj) {
    return Boolean(
        obj &&
        typeof obj === "object" &&
        !Array.isArray(obj) &&
        Array.isArray(obj.x) &&
        Array.isArray(obj.y) &&
        obj.x.length > 0 &&
        obj.x.length === obj.y.length
    );
}
const PARENT_TAB_KEY = "umapTab";
const TAB_STATE_KEY = "umap";
const DEFAULT_SUB_TAB = "umap_plot";
const ALLOWED_SUB_TABS = ["umap_plot", "umap_cluster_plot", "umap_markers", "umap_cluster_heatmap_plot"];
const ALLOWED_CUMAP_TABS = ["c_umap_clusters", "c_umap_features", "c_umap_fold_change"];

function isValidSubTab(name) {
    return typeof name === "string" && ALLOWED_SUB_TABS.indexOf(name) !== -1;
}

function isValidCUmapTab(name) {
    return typeof name === "string" && ALLOWED_CUMAP_TABS.indexOf(name) !== -1;
}

function extractColumnKeys(list, maxLen) {
    if (!Array.isArray(list)) {
        return [];
    }
    var limit = typeof maxLen === "number" && maxLen > 0 ? maxLen : 80;
    var out = [];
    for (var i = 0; i < list.length && out.length < limit; i++) {
        var item = list[i];
        var key = item && typeof item === "object" ? item.remapped : item;
        if (typeof key === "string" && key) {
            out.push(key);
        }
    }
    return out;
}

function resolveColumnsByKeys(keys, availableColumns) {
    if (!Array.isArray(keys) || keys.length === 0 || !Array.isArray(availableColumns) || availableColumns.length === 0) {
        return [];
    }
    var byKey = Object.create(null);
    for (var i = 0; i < availableColumns.length; i++) {
        var col = availableColumns[i];
        if (col && col.remapped) {
            byKey[col.remapped] = col;
        }
    }
    var out = [];
    var seen = Object.create(null);
    for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (typeof k === "string" && byKey[k] && !seen[k]) {
            seen[k] = true;
            out.push(byKey[k]);
        }
    }
    return out;
}

function buildWorkspaceFileRecord(raw) {
    if (!raw || typeof raw !== "object") {
        return null;
    }
    var id = parseInt(raw.id, 10);
    if (!isFinite(id) || id <= 0) {
        return null;
    }
    var rawExt = String(raw.extension || "csv").replace(/^\./, "");
    var disp = String(raw.display_filename || ("cohort_" + id));
    var fullName = /\.csv$/i.test(disp) ? disp : disp + (rawExt ? "." + rawExt : ".csv");
    return {
        id: id,
        basename: fullName,
        extension: rawExt || "csv",
        item_type: parseInt(raw.item_type, 10) || 1
    };
}

function scaleWeightsToExactOne(weights) {
    var raw = [
        Math.max(0, Number(weights.AUROC) || 0),
        Math.max(0, Number(weights.modularity) || 0),
        Math.max(0, Number(weights.silhouette) || 0)
    ];
    var sum = raw[0] + raw[1] + raw[2];
    if (sum <= 0) {
        return { AUROC: 0.5, modularity: 0.3, silhouette: 0.2 };
    }
    var scaled = [
        Math.round((raw[0] / sum) * 100),
        Math.round((raw[1] / sum) * 100),
        Math.round((raw[2] / sum) * 100)
    ];
    var diff = 100 - (scaled[0] + scaled[1] + scaled[2]);
    if (diff !== 0) {
        var maxIdx = 0;
        for (var i = 1; i < 3; i++) {
            if (raw[i] > raw[maxIdx]) {
                maxIdx = i;
            }
        }
        scaled[maxIdx] = Math.max(0, scaled[maxIdx] + diff);
    }
    return {
        AUROC: scaled[0] / 100,
        modularity: scaled[1] / 100,
        silhouette: scaled[2] / 100
    };
}

function defaultClusterSpaceForType(clusterType) {
    return clusterType === "Louvain" ? "high_dim" : "embedding_2d";
}

function createDefaultSettings() {
    return {
        selectedColumns: [],
        excludedColumns: [],
        groupingVariables: [],
        colorVariables: [],
        preProcessDataset: [],
        fontSize: 12,
        pointSize: 2.5,
        theme: "theme_bw",
        colorPalette: "Set1",
        aspect_ratio: 1,
        plot_size: 12,
        legendPosition: "right",

        clusterType: "Louvain",
        clusterSpace: "high_dim",
        knn_clusters: 30,
        resolution_increments: [0.05, 0.1, 0.2, 0.4],
        min_modularities: [0.4, 0.6, 0.8],
        target_clusters_range: [3, 6],
        pickBestClusterMethod: "Modularity",
        selectedColumnsSIMON: [],
        weights: { AUROC: 0.5, modularity: 0.3, silhouette: 0.2 },
        clustLinkage: "ward.D2",
        clustGroups: 3,
        epsQuantile: 0.9,
        excludeOutliers: true,

        datasetAnalysisClustLinkage: "ward.D2",
        datasetAnalysisType: "heatmap",
        datasetAnalysisGrouped: true,
        datasetAnalysisRemoveOutliersDownstream: true,
        datasetAnalysisSortColumn: "pandora_cluster",
        datasetAnalysisClustOrdering: 1,

        cutOffColumnSize: 50000,
        removeNA: true,

        selectedPartitionSplit: 100,
        includeOtherGroups: false,
        anyNAValues: false,
        categoricalVariables: false
    };
}

function normalizeStageView(mode) {
    if (mode === "svg" || mode === "publication") {
        return "publication";
    }
    if (mode === "split") {
        return "split";
    }
    return "interactive";
}

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "" || typeof val === "boolean") {
        return null;
    }
    var n = Number(val);
    return isFinite(n) ? n : null;
}

function createEmptyPlotData() {
    return Object.freeze({
        umap_plot: Object.freeze([]),

        umap_cluster_plot_url: "",
        umap_cluster_plot_has_svg: false,

        cluster_features_means_url: "",
        cluster_features_means_has_svg: false,

        cluster_features_means_separated_url: "",
        cluster_features_means_separated_has_svg: false,

        umap_cluster_heatmap_plot_url: "",
        umap_cluster_heatmap_plot_has_svg: false,

        cluster_marker_heatmap_url: "",
        cluster_marker_heatmap_has_svg: false,

        markerTable: Object.freeze([]),
        markerSummary: null,

        avg_silhouette_score: false,
        modularity: false,
        num_clusters: false,
        clusterSpace: false,
        clusteringMethod: false,

        saveObjectHash: false,
        saveDatasetHash: false,
        saveMarkerTableHash: false
    });
}

export default {
    name: "umapTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
        ColumnSelect,
        PreprocessControls,
        DiscoverySmartGuide,
        DiscoveryWorkbenchShell,
        ClusterMarkersPanel,
        InteractiveScatter: () => import("@/components/InteractiveScatter")
    },
    directives: {
        waves
    },
    data() {
        return {
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            mlActionLoading: false,
            isPlotCached: false,
            plotCachedAt: 0,
            scatterViewMode: "interactive",
            interactiveData: null,
            plotError: "",
            activeTab: "umap_plot",
            activeUmapGroupTab: "tab_umap_grouped_0",
            cUmapActiveTab: "c_umap_clusters",

            settingsOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes,
                clusterType: [
                    { value: "Louvain", name: "KNN graph and Louvain", description: "KNN graph and Louvain community detection" },
                    { value: "Hierarchical", name: "Hierarchical clustering", description: "Ward/linkage agglomerative clustering on 2D or high-dim space." },
                    { value: "Mclust", name: "Mclust", description: "Gaussian finite mixture model-based clustering." },
                    { value: "Density", name: "Density-based clustering", description: "DBSCAN density reachability and connectivity clustering." }
                ],
                clustLinkage: [
                    { id: "single" },
                    { id: "complete" },
                    { id: "average" },
                    { id: "mcquitty" },
                    { id: "median" },
                    { id: "centroid" },
                    { id: "ward.D2" },
                    { id: "ward.D" }
                ],
                pickBestClusterMethod: [
                    {
                        value: "SIMON",
                        name: "SIMON",
                        description: "Runs SIMON analysis and selects the best clustering by weighted AUROC, modularity, and silhouette scores."
                    },
                    {
                        value: "Modularity",
                        name: "Modularity",
                        description: "Optimizes clustering based on the modularity score measuring strength of cluster separation."
                    },
                    {
                        value: "Silhouette",
                        name: "Silhouette",
                        description: "Evaluates clustering by average silhouette score indicating intra-cluster cohesion."
                    },
                    {
                        value: "Overall",
                        name: "Overall",
                        description: "Combines modularity, silhouette, Davies-Bouldin, and Calinski-Harabasz metrics."
                    }
                ],
                clustOrdering: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],
                datasetAnalysisType: [
                    { id: "heatmap", label: "Heatmap" },
                    { id: "cluster", label: "Clustered Hierarchical Analysis" }
                ],
                legendPosition: [
                    { id: "left", label: "Left" },
                    { id: "right", label: "Right" },
                    { id: "none", label: "None" }
                ]
            },

            settingsForm: createDefaultSettings(),
            plot_data: createEmptyPlotData()
        };
    },
    computed: {
        activeTabName: {
            get: function() {
                return this.$store.getters.pandoraEditingActiveTabName;
            },
            set: function(value) {
                this.$store.dispatch("setSimonEditingActiveTabName", value);
            }
        },
        workbenchStageView: {
            get: function() {
                return normalizeStageView(this.scatterViewMode);
            },
            set: function(value) {
                this.scatterViewMode = normalizeStageView(value);
            }
        },
        workbenchKpiCards: function() {
            var pd = this.plot_data || {};
            var method = pd.clusteringMethod || (this.settingsForm && this.settingsForm.clusterType) || "Louvain";
            var rawSpace = pd.clusterSpace || (this.settingsForm && this.settingsForm.clusterSpace) || "high_dim";
            var spaceLabel = rawSpace === "high_dim" ? "High-Dim" : "2D";
            var methodSub = pd.clusteringMethod ? "Active clustering run" : "Configured clustering";

            var nClusters = toFiniteNumber(pd.num_clusters);
            var mainInteractive = this.interactiveData && this.interactiveData.main_plot ? this.interactiveData.main_plot : null;
            var nSamples = mainInteractive && Array.isArray(mainInteractive.x) ? mainInteractive.x.length : null;
            var clustersVal = nClusters !== null ? String(Math.round(nClusters)) : "—";
            var clustersSub = nSamples !== null ? nSamples + " embedded samples" : "Run UMAP to discover";

            var sil = toFiniteNumber(pd.avg_silhouette_score);
            var silVal = sil !== null ? sil.toFixed(3) : "—";
            var silSub = sil !== null
                ? (sil >= 0.5 ? "Strong cohesion" : (sil >= 0.25 ? "Moderate cohesion" : "Weak separation"))
                : "Cluster cohesion (-1 to 1)";

            var mod = toFiniteNumber(pd.modularity);
            var knn = toFiniteNumber(this.settingsForm ? this.settingsForm.knn_clusters : null);
            var knnText = knn !== null ? String(Math.round(knn)) : "30";
            var pickMethod = this.settingsForm && this.settingsForm.pickBestClusterMethod ? this.settingsForm.pickBestClusterMethod : "Modularity";
            var fourthVal = mod !== null ? mod.toFixed(3) : ("k = " + knnText);
            var fourthSub = mod !== null
                ? "kNN: " + knnText + " · " + pickMethod
                : (method === "Louvain" ? "Louvain graph neighbors" : "Configured neighbors");

            return [
                { label: "Method & Space", value: method + " · " + spaceLabel, sub: methodSub, tone: "blue" },
                { label: "Clusters Found", value: clustersVal, sub: clustersSub, tone: "emerald" },
                { label: "Mean Silhouette", value: silVal, sub: silSub, tone: "amber" },
                { label: "Modularity / kNN", value: fourthVal, sub: fourthSub, tone: "slate" }
            ];
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            }
        },
        primaryFileId() {
            return Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]
                ? this.selectedFiles[0].id
                : null;
        },
        selectedFileDetails: {
            get() {
                return this.$store.getters.selectedFileDetails;
            },
            set(value) {
                this.$store.dispatch("setSelectedFileDetails", value);
            }
        },
        selectedFileId() {
            return this.selectedFileDetails && typeof this.selectedFileDetails.id !== "undefined"
                ? this.selectedFileDetails.id
                : null;
        },
        availableColumns() {
            return this.selectedFileDetails && Array.isArray(this.selectedFileDetails.columns)
                ? this.selectedFileDetails.columns
                : [];
        },
        datasetHasNa() {
            if (this.selectedFileDetails && this.selectedFileDetails.summary && Number(this.selectedFileDetails.summary.overall_na_pct) > 0) {
                return true;
            }
            return (this.availableColumns || []).some(function(c) {
                return c && Number(c.na_percentage) > 0;
            });
        },
        hasGroupingSelected() {
            return Array.isArray(this.settingsForm.groupingVariables) && this.settingsForm.groupingVariables.length > 0;
        },
        hasUmapPlots() {
            return Boolean(this.plot_data && Array.isArray(this.plot_data.umap_plot) && this.plot_data.umap_plot.length > 0);
        },
        hasMarkerResults() {
            return Boolean(
                this.plot_data &&
                ((Array.isArray(this.plot_data.markerTable) && this.plot_data.markerTable.length > 0) ||
                    this.plot_data.cluster_marker_heatmap_url)
            );
        },
        hasInteractiveScatter() {
            return Boolean(this.interactiveData && Object.keys(this.interactiveData).length > 0);
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraEditingSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonEditingSelectedPreProcess", value);
            }
        },
        weightsTotal() {
            var w = this.settingsForm && this.settingsForm.weights ? this.settingsForm.weights : {};
            return (Number(w.AUROC) || 0) + (Number(w.modularity) || 0) + (Number(w.silhouette) || 0);
        },
        weightsValid() {
            return Math.abs(this.weightsTotal - 1) <= 0.005;
        },
        datasetAnalysisSortColumnOptions() {
            var seen = Object.create(null);
            var out = [{ id: "pandora_cluster", label: "pandora_cluster (Cluster)" }];
            seen.pandora_cluster = true;
            var sources = [
                this.settingsForm.groupingVariables,
                this.settingsForm.colorVariables,
                this.settingsForm.selectedColumns
            ];
            for (var s = 0; s < sources.length; s++) {
                var arr = Array.isArray(sources[s]) ? sources[s] : [];
                for (var i = 0; i < arr.length; i++) {
                    var col = arr[i];
                    var name = col && col.original ? String(col.original) : "";
                    if (name && !seen[name]) {
                        seen[name] = true;
                        out.push({ id: name, label: name });
                    }
                }
            }
            return out;
        }
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._cancelSource = null;
        this._reqSeq = 0;
        this._peekSeq = 0;
        this._activePlotKey = "";
        this._isDestroyed = false;
        this._isActive = true;
        this._fileDirty = false;
        this._skipNextActivate = false;
        this._saveTimer = null;
        this._pendingSaveFileId = null;
        this._suppressSave = false;
        this._clusterSpaceTouched = false;
        this._normalizingWeights = false;
        this._lastFileId = this.selectedFileId;
        if (this.selectedFileId !== null) {
            this.restoreTabState(this.selectedFileId);
        }
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isActive = true;
        this._skipNextActivate = true;
        this.isTabEnabled();
        if (this.selectedFileId !== null) {
            this.syncSubTabToUrl();
            if (this.tabEnabled) {
                this.tryRestoreCachedPlot();
            }
        }
    },
    activated() {
        console.log("activated: " + this.$options.name);
        this._isActive = true;
        if (this._skipNextActivate) {
            this._skipNextActivate = false;
            return;
        }
        var currentId = this.selectedFileId;
        if (this._fileDirty || (currentId !== null && (this._lastFileId === null || String(currentId) !== String(this._lastFileId)))) {
            this._fileDirty = false;
            this.handleFileIdTransition(currentId);
        } else {
            this.isTabEnabled();
            this.applyUrlSubTabIfPresent();
            this.syncSubTabToUrl();
        }
    },
    deactivated() {
        if (this._saveTimer && this._pendingSaveFileId !== null && String(this._pendingSaveFileId) === String(this._lastFileId)) {
            this.persistTabStateNow(this._pendingSaveFileId);
        }
        this.clearSaveTimer();
        this._isActive = false;
        this._skipNextActivate = false;
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this._peekSeq += 1;
        this.clearSaveTimer();
        this.cancelActiveRequest(true);
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        this._svgStore = Object.create(null);
    },
    methods: {
        onGuideToggleFeature(col) {
            this.settingsForm.selectedColumns = toggleColumnItem(this.settingsForm.selectedColumns, col);
        },
        onGuideToggleGroup(col) {
            this.settingsForm.groupingVariables = toggleColumnItem(this.settingsForm.groupingVariables, col);
            this.settingsForm.selectedColumns = removeColumnsByKeys(this.settingsForm.selectedColumns, this.settingsForm.groupingVariables);
            this.settingsForm.excludedColumns = removeColumnsByKeys(this.settingsForm.excludedColumns, this.settingsForm.groupingVariables);
        },
        onGuideToggleColor(col) {
            this.settingsForm.colorVariables = toggleColumnItem(this.settingsForm.colorVariables, col);
        },
        onGuideApplyPreset(preset) {
            if (preset && Array.isArray(preset.items)) {
                var filtered = removeColumnsByKeys(preset.items.slice(), this.settingsForm.groupingVariables);
                this.settingsForm.selectedColumns = removeColumnsByKeys(filtered, this.settingsForm.excludedColumns);
                this.$message.success("Selected " + this.settingsForm.selectedColumns.length + " clean numeric UMAP columns.");
            }
        },
        onGuideExcludeColumns(cols) {
            var toDrop = removeColumnsByKeys(cols, this.settingsForm.groupingVariables);
            this.settingsForm.excludedColumns = mergeUniqueColumns(this.settingsForm.excludedColumns, toDrop);
            this.settingsForm.selectedColumns = removeColumnsByKeys(this.settingsForm.selectedColumns, toDrop);
            this.$message.success("Excluded " + toDrop.length + " ID / constant column(s) from UMAP.");
        },
        onGuideApplyPreProcess(methods) {
            this.selectedPreProcess = Array.isArray(methods) ? methods.slice() : [];
            this.$message.success("Applied preprocessing: " + this.selectedPreProcess.join(", ") + ".");
        },
        onGuideApplyStarter(payload) {
            var s = payload && payload.starter ? payload.starter : null;
            if (!s) {
                return;
            }
            this.settingsForm.groupingVariables = Array.isArray(s.grouping) ? s.grouping.slice() : [];
            this.settingsForm.excludedColumns = Array.isArray(s.excluded)
                ? removeColumnsByKeys(s.excluded.slice(), this.settingsForm.groupingVariables)
                : [];
            if (Array.isArray(s.columns)) {
                var cleaned = removeColumnsByKeys(s.columns.slice(), this.settingsForm.groupingVariables);
                this.settingsForm.selectedColumns = removeColumnsByKeys(cleaned, this.settingsForm.excludedColumns);
            }
            if (Array.isArray(s.preProcess)) {
                this.selectedPreProcess = s.preProcess.slice();
            }
            this.$message.success("Applied Smart Guide starter: " + s.summary);
            if (payload.andPlot) {
                this.$nextTick(() => {
                    this.redrawImage();
                });
            }
        },
        getSessionScope(fileId) {
            if (fileId === null || typeof fileId === "undefined" || fileId === "") {
                return null;
            }
            return "disc:f" + fileId + ":" + TAB_STATE_KEY;
        },
        isOnEditingRoute() {
            return Boolean(this.$route && this.$route.path === EDITING_ROUTE_PATH);
        },
        isParentTabActive() {
            return Boolean(this.$store && this.$store.getters && this.$store.getters.pandoraEditingActiveTabName === PARENT_TAB_KEY);
        },
        clearSaveTimer() {
            if (this._saveTimer) {
                clearTimeout(this._saveTimer);
                this._saveTimer = null;
            }
            this._pendingSaveFileId = null;
        },
        buildSessionSnapshot() {
            var form = this.settingsForm || createDefaultSettings();
            var w = form.weights && typeof form.weights === "object" ? form.weights : {};
            return {
                activeTab: isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB,
                activeUmapGroupTab:
                    typeof this.activeUmapGroupTab === "string" && /^tab_umap_grouped_\d+$/.test(this.activeUmapGroupTab)
                        ? this.activeUmapGroupTab
                        : "tab_umap_grouped_0",
                cUmapActiveTab: isValidCUmapTab(this.cUmapActiveTab) ? this.cUmapActiveTab : "c_umap_clusters",
                scatterViewMode: normalizeStageView(this.scatterViewMode),
                clusterSpaceTouched: Boolean(this._clusterSpaceTouched),
                settings: sanitizeScalarObject(form, 80),
                resolution_increments: Array.isArray(form.resolution_increments) ? form.resolution_increments.slice() : [0.05, 0.1, 0.2, 0.4],
                min_modularities: Array.isArray(form.min_modularities) ? form.min_modularities.slice() : [0.4, 0.6, 0.8],
                target_clusters_range: Array.isArray(form.target_clusters_range) ? form.target_clusters_range.slice(0, 2) : [3, 6],
                weights: {
                    AUROC: isFinite(Number(w.AUROC)) ? Number(w.AUROC) : 0.5,
                    modularity: isFinite(Number(w.modularity)) ? Number(w.modularity) : 0.3,
                    silhouette: isFinite(Number(w.silhouette)) ? Number(w.silhouette) : 0.2
                },
                selectedColumnKeys: extractColumnKeys(form.selectedColumns, 80),
                excludedColumnKeys: extractColumnKeys(form.excludedColumns, 80),
                groupingVariableKeys: extractColumnKeys(form.groupingVariables, 80),
                colorVariableKeys: extractColumnKeys(form.colorVariables, 80),
                selectedColumnsSIMONKeys: extractColumnKeys(form.selectedColumnsSIMON, 80)
            };
        },
        persistTabStateNow(fileId) {
            this.clearSaveTimer();
            var scope = this.getSessionScope(fileId);
            if (!scope) {
                return;
            }
            writeSessionState(scope, this.buildSessionSnapshot());
        },
        scheduleSaveTabState() {
            if (this._suppressSave) {
                return;
            }
            var targetId = this._lastFileId !== null ? this._lastFileId : this.selectedFileId;
            if (targetId === null || typeof targetId === "undefined") {
                return;
            }
            this.clearSaveTimer();
            this._pendingSaveFileId = targetId;
            var self = this;
            this._saveTimer = setTimeout(function() {
                self._saveTimer = null;
                var fid = self._pendingSaveFileId;
                self._pendingSaveFileId = null;
                if (fid !== null && !self._suppressSave) {
                    var scope = self.getSessionScope(fid);
                    if (scope) {
                        writeSessionState(scope, self.buildSessionSnapshot());
                    }
                }
            }, 250);
        },
        syncSubTabToUrl() {
            if (!this._isActive || !this.isOnEditingRoute() || !this.isParentTabActive()) {
                return;
            }
            if (this.selectedFileId === null || String(this.selectedFileId) !== String(this.primaryFileId)) {
                return;
            }
            var routeFile = this.$route && this.$route.query ? this.$route.query.file : null;
            if (routeFile !== null && typeof routeFile !== "undefined" && String(routeFile) !== "" && String(routeFile) !== String(this.selectedFileId)) {
                return;
            }
            var safeSub = isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB;
            replaceRouteQuery(this.$router, this.$route, { sub: safeSub }, { sub: DEFAULT_SUB_TAB });
        },
        applyUrlSubTabIfPresent() {
            if (!this.isOnEditingRoute() || !this.isParentTabActive()) {
                return false;
            }
            var rawSub = this.$route && this.$route.query ? this.$route.query.sub : null;
            if (isValidSubTab(rawSub)) {
                if (this.activeTab !== rawSub) {
                    this._suppressSave = true;
                    this.activeTab = rawSub;
                    this.$nextTick(() => {
                        this._suppressSave = false;
                    });
                }
                return true;
            }
            return false;
        },
        restoreTabState(fileId) {
            var scope = this.getSessionScope(fileId);
            var saved = scope ? readSessionState(scope, null) : null;
            var defaults = createDefaultSettings();
            var nextSettings = createDefaultSettings();

            if (saved && typeof saved === "object" && saved.settings && typeof saved.settings === "object") {
                var keys = Object.keys(defaults);
                for (var i = 0; i < keys.length; i++) {
                    var k = keys[i];
                    if (
                        k === "selectedColumns" ||
                        k === "excludedColumns" ||
                        k === "groupingVariables" ||
                        k === "colorVariables" ||
                        k === "selectedColumnsSIMON" ||
                        k === "preProcessDataset" ||
                        k === "weights"
                    ) {
                        continue;
                    }
                    var sv = saved.settings[k];
                    if (typeof sv !== "undefined" && sv !== null) {
                        if (Array.isArray(defaults[k]) && Array.isArray(sv)) {
                            nextSettings[k] = sv.slice();
                        } else if (typeof sv === typeof defaults[k]) {
                            if (typeof sv === "number" && !isFinite(sv)) {
                                continue;
                            }
                            nextSettings[k] = sv;
                        }
                    }
                }
            }
            if (saved && typeof saved === "object") {
                if (Array.isArray(saved.resolution_increments) && saved.resolution_increments.length > 0) {
                    nextSettings.resolution_increments = saved.resolution_increments.slice();
                }
                if (Array.isArray(saved.min_modularities) && saved.min_modularities.length > 0) {
                    nextSettings.min_modularities = saved.min_modularities.slice();
                }
                if (Array.isArray(saved.target_clusters_range) && saved.target_clusters_range.length === 2) {
                    nextSettings.target_clusters_range = saved.target_clusters_range.slice(0, 2);
                }
                if (saved.weights && typeof saved.weights === "object") {
                    nextSettings.weights = {
                        AUROC: isFinite(Number(saved.weights.AUROC)) ? Number(saved.weights.AUROC) : defaults.weights.AUROC,
                        modularity: isFinite(Number(saved.weights.modularity)) ? Number(saved.weights.modularity) : defaults.weights.modularity,
                        silhouette: isFinite(Number(saved.weights.silhouette)) ? Number(saved.weights.silhouette) : defaults.weights.silhouette
                    };
                }
                if (Array.isArray(saved.selectedColumnKeys)) {
                    nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.excludedColumnKeys)) {
                    nextSettings.excludedColumns = resolveColumnsByKeys(saved.excludedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.groupingVariableKeys)) {
                    nextSettings.groupingVariables = resolveColumnsByKeys(saved.groupingVariableKeys, this.availableColumns);
                }
                if (Array.isArray(saved.colorVariableKeys)) {
                    nextSettings.colorVariables = resolveColumnsByKeys(saved.colorVariableKeys, this.availableColumns);
                }
                if (Array.isArray(saved.selectedColumnsSIMONKeys)) {
                    nextSettings.selectedColumnsSIMON = resolveColumnsByKeys(saved.selectedColumnsSIMONKeys, this.availableColumns);
                }
            }

            if (nextSettings.clusterSpace !== "high_dim" && nextSettings.clusterSpace !== "embedding_2d") {
                nextSettings.clusterSpace = defaultClusterSpaceForType(nextSettings.clusterType);
            }
            if (nextSettings.groupingVariables.length === 0 && nextSettings.selectedPartitionSplit !== 100) {
                nextSettings.selectedPartitionSplit = 100;
            }

            var urlSub = this.isOnEditingRoute() && this.$route && this.$route.query ? this.$route.query.sub : null;
            var nextSub = DEFAULT_SUB_TAB;
            if (isValidSubTab(urlSub)) {
                nextSub = urlSub;
            } else if (saved && typeof saved === "object" && isValidSubTab(saved.activeTab)) {
                nextSub = saved.activeTab;
            }

            var nextGroupTab =
                saved && typeof saved === "object" && typeof saved.activeUmapGroupTab === "string" && /^tab_umap_grouped_\d+$/.test(saved.activeUmapGroupTab)
                    ? saved.activeUmapGroupTab
                    : "tab_umap_grouped_0";
            var nextCUmapTab =
                saved && typeof saved === "object" && isValidCUmapTab(saved.cUmapActiveTab)
                    ? saved.cUmapActiveTab
                    : "c_umap_clusters";

            this._suppressSave = true;
            this._clusterSpaceTouched = Boolean(
                saved && (saved.clusterSpaceTouched === true || nextSettings.clusterSpace !== defaultClusterSpaceForType(nextSettings.clusterType))
            );
            this.settingsForm = nextSettings;
            this.activeTab = nextSub;
            this.activeUmapGroupTab = nextGroupTab;
            this.cUmapActiveTab = nextCUmapTab;
            this.scatterViewMode = saved && typeof saved === "object" && typeof saved.scatterViewMode === "string"
                ? normalizeStageView(saved.scatterViewMode)
                : "interactive";
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        handleFileIdTransition(newId) {
            if (newId === null || typeof newId === "undefined") {
                this.isTabEnabled();
                return;
            }
            if (this._lastFileId === null) {
                this._lastFileId = newId;
                this.restoreTabState(newId);
                this.isTabEnabled();
                this.syncSubTabToUrl();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            if (String(newId) !== String(this._lastFileId)) {
                this.clearSaveTimer();
                this._lastFileId = newId;
                this.cancelActiveRequest(true);
                this._suppressSave = true;
                this.resetVariables();
                var nextScope = this.getSessionScope(newId);
                if (nextScope) {
                    removeSessionState(nextScope);
                }
                var appliedUrlSub = this.applyUrlSubTabIfPresent();
                this.$nextTick(() => {
                    this._suppressSave = false;
                    if (appliedUrlSub) {
                        this.persistTabStateNow(newId);
                    }
                });
                this.isTabEnabled();
                this.syncSubTabToUrl();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            this.isTabEnabled();
            this.syncSubTabToUrl();
        },
        getBaseFilename() {
            var base =
                Array.isArray(this.selectedFiles) && this.selectedFiles[0] && this.selectedFiles[0].basename
                    ? this.selectedFiles[0].basename
                    : "dataset";
            return String(base).replace(/\.[^/.]+$/, "");
        },
        isGroupingOptionDisabled(item) {
            return !item || item.valid_10p !== 1 || Number(item.unique_count) < 2;
        },
        isColorOptionDisabled(item) {
            return !item || item.valid_numeric === 0 || Number(item.unique_count) < 2;
        },
        onClusterSpaceManualChange() {
            this._clusterSpaceTouched = true;
        },
        formatWeight(val) {
            var n = Number(val);
            return isFinite(n) ? n.toFixed(2) : "0.00";
        },
        onWeightInput() {
            if (this._normalizingWeights || !this.settingsForm.weights) {
                return;
            }
            var total = this.weightsTotal;
            if (total > 1.0001) {
                this.normalizeWeightsToOne();
            } else {
                this._normalizingWeights = true;
                this.settingsForm.weights.AUROC = Math.round((Math.max(0, Number(this.settingsForm.weights.AUROC) || 0)) * 100) / 100;
                this.settingsForm.weights.modularity = Math.round((Math.max(0, Number(this.settingsForm.weights.modularity) || 0)) * 100) / 100;
                this.settingsForm.weights.silhouette = Math.round((Math.max(0, Number(this.settingsForm.weights.silhouette) || 0)) * 100) / 100;
                this.$nextTick(() => {
                    this._normalizingWeights = false;
                });
            }
        },
        normalizeWeightsToOne() {
            this._normalizingWeights = true;
            var balanced = scaleWeightsToExactOne(this.settingsForm.weights);
            this.settingsForm.weights.AUROC = balanced.AUROC;
            this.settingsForm.weights.modularity = balanced.modularity;
            this.settingsForm.weights.silhouette = balanced.silhouette;
            this.$nextTick(() => {
                this._normalizingWeights = false;
            });
        },
        formatPartitionSplitTooltip(val) {
            const training = Math.round(val);
            const testing = Math.round(100 - training);
            return (
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.training") +
                ": " +
                training +
                "% - " +
                this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.testing") +
                ": " +
                testing +
                "%"
            );
        },
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    const tHeader = ["Feature", "Remapped", "Unique values", "Numeric", "Zero variance", "10% Unique", "NA percentage"];
                    const filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];
                    excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), this.getBaseFilename() + "_column_info");
                })
                .catch((err) => {
                    console.error("Failed to export column table:", err);
                    this.$message.error("Unable to export column metadata.");
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) => filterVal.map((j) => (v ? v[j] : "")));
        },
        cancelActiveRequest(silent) {
            this._peekSeq += 1;
            if (this._cancelSource) {
                var source = this._cancelSource;
                this._cancelSource = null;
                try {
                    source.cancel("USER_CANCELED");
                } catch (e) {
                    // Ignore cancellation errors
                }
                this._reqSeq += 1;
                this.loadingPlot = false;
                if (!silent) {
                    this.$message({
                        message: CANCEL_NOTICE,
                        type: "info",
                        duration: 5000,
                        showClose: true
                    });
                }
            }
        },
        getCacheUserId() {
            return this.$store && this.$store.getters && typeof this.$store.getters.user_id !== "undefined"
                ? this.$store.getters.user_id
                : "";
        },
        hasRenderedPlots() {
            return Boolean(
                this.plot_data &&
                (this.hasUmapPlots ||
                    this.plot_data.umap_cluster_plot_url ||
                    this.plot_data.umap_cluster_heatmap_plot_url ||
                    this.plot_data.cluster_marker_heatmap_url ||
                    (Array.isArray(this.plot_data.markerTable) && this.plot_data.markerTable.length > 0))
            );
        },
        getUmapInteractiveData(plotData) {
            if (!this.interactiveData || !plotData) {
                return null;
            }
            if (plotData.key && this.interactiveData[plotData.key]) {
                return this.interactiveData[plotData.key];
            }
            if (plotData.isMain && this.interactiveData.main_plot) {
                return this.interactiveData.main_plot;
            }
            if (plotData.name && this.interactiveData[plotData.name]) {
                return this.interactiveData[plotData.name];
            }
            return null;
        },
        getClusteredInteractiveData() {
            if (this.interactiveData && this.interactiveData.main_plot) {
                return this.interactiveData.main_plot;
            }
            return null;
        },
        getUmapDefaultColorBy(plotData) {
            if (!plotData) {
                return "";
            }
            if (plotData.testUrl) {
                return "__split__";
            }
            var dataObj = this.getUmapInteractiveData(plotData);
            if (dataObj && Array.isArray(dataObj.split)) {
                for (var i = 0; i < dataObj.split.length; i++) {
                    if (dataObj.split[i] && String(dataObj.split[i]).toLowerCase() === "test") {
                        return "__split__";
                    }
                }
            }
            return plotData.isMain ? "" : (plotData.name || "");
        },
        clearPlots() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.plot_data = createEmptyPlotData();
            this.interactiveData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
            this.activeUmapGroupTab = "tab_umap_grouped_0";
        },
        isTabEnabled() {
            if (this.availableColumns.length >= 1 && this.selectedFileId !== null && this.selectedFileId === this.primaryFileId) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }
            return this.tabEnabled;
        },
        isTabDisabled(tabName) {
            if (!this.plot_data || typeof this.plot_data[tabName] === "undefined" || this.plot_data[tabName] === null || this.plot_data[tabName] === false) {
                return true;
            }
            if (Array.isArray(this.plot_data[tabName])) {
                return this.plot_data[tabName].length === 0;
            }
            return !this.plot_data[tabName];
        },
        redrawImage(forceRefresh) {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(forceRefresh === true);
            }
        },
        handleForceRerender() {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(true);
            }
        },
        downloadRawData() {
            if (!this.plot_data.saveObjectHash) {
                return;
            }
            const downloadFilename = this.getBaseFilename() + "_umap";
            downloadSavedObject(this.plot_data.saveObjectHash, downloadFilename).catch(function () {});
        },
        downloadClusteredCsv() {
            if (!this.plot_data || !this.plot_data.saveDatasetHash) {
                return;
            }
            downloadSavedObject(this.plot_data.saveDatasetHash, this.getBaseFilename() + "_umap_clustered");
        },
        saveClusteredToWorkspace() {
            if (!this.plot_data || !this.plot_data.saveDatasetHash) {
                return;
            }
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning("Workspace export is disabled in demo mode.");
                return;
            }
            var defaultName = this.getBaseFilename().toLowerCase() + "_umap_clustered.csv";
            var self = this;
            var saveHash = this.plot_data.saveDatasetHash;
            this.$prompt("Please enter new file name", "Dataset name", {
                confirmButtonText: "OK",
                cancelButtonText: "Cancel",
                inputValue: defaultName
            })
                .then(function(promptResult) {
                    var value = promptResult && promptResult.value ? promptResult.value : defaultName;
                    self.mlActionLoading = true;
                    return getDatasetTempPath({ objectHash: saveHash })
                        .then(function(response) {
                            if (!response || !response.data || response.data.success !== true) {
                                throw new Error("Invalid temporary artifact response");
                            }
                            var artifactHash = resolveTempArtifactToken(response.data.message, saveHash);
                            if (!artifactHash) {
                                throw new Error("Missing artifact object hash");
                            }
                            return uploadTempToWorkspace(artifactHash, value);
                        })
                        .then(function(resp) {
                            self.mlActionLoading = false;
                            if (resp && resp.data && resp.data.success === true) {
                                self.$message.success("Dataset saved to Workspace");
                            } else {
                                self.$message.error(self.$t("globals.errors.request_general"));
                            }
                        })
                        .catch(function() {
                            self.mlActionLoading = false;
                            self.$message.error(self.$t("globals.errors.request_general"));
                        });
                })
                .catch(function() {
                    self.$message.info("Dataset export canceled");
                });
        },
        handleDatasetAction(command) {
            if (command === "analyzeSimon") {
                this.analyzeClustersInSimon();
            } else if (command === "downloadCsv") {
                this.downloadClusteredCsv();
            } else if (command === "saveWorkspace") {
                this.saveClusteredToWorkspace();
            }
        },
        analyzeClustersInSimon() {
            if (!this.plot_data || !this.plot_data.saveDatasetHash) {
                return;
            }
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning("Workspace export is disabled in demo mode.");
                return;
            }
            var excludedSet = Object.create(null);
            var exclList = Array.isArray(this.settingsForm.excludedColumns) ? this.settingsForm.excludedColumns : [];
            for (var ei = 0; ei < exclList.length; ei++) {
                var ek = exclList[ei] && typeof exclList[ei] === "object" ? exclList[ei].remapped : exclList[ei];
                if (ek) {
                    excludedSet[ek] = true;
                }
            }
            var groupSet = Object.create(null);
            var grpList = Array.isArray(this.settingsForm.groupingVariables) ? this.settingsForm.groupingVariables : [];
            for (var gi = 0; gi < grpList.length; gi++) {
                var gk = grpList[gi] && typeof grpList[gi] === "object" ? grpList[gi].remapped : grpList[gi];
                if (gk) {
                    groupSet[gk] = true;
                }
            }
            var numericOrigSet = Object.create(null);
            for (var ci = 0; ci < this.availableColumns.length; ci++) {
                var col = this.availableColumns[ci];
                if (
                    col &&
                    col.original &&
                    col.valid_numeric === 1 &&
                    col.valid_zv === 1 &&
                    !excludedSet[col.remapped] &&
                    !groupSet[col.remapped]
                ) {
                    numericOrigSet[String(col.original)] = true;
                }
            }

            var self = this;
            var saveHash = this.plot_data.saveDatasetHash;
            var base = this.getBaseFilename().toLowerCase();
            var ts = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
            var newFileName = base + "_umap_clusters_" + ts + ".csv";
            var preProcessSnap = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });

            this.mlActionLoading = true;
            getDatasetTempPath({ objectHash: saveHash })
                .then(function(response) {
                    if (!response || !response.data || response.data.success !== true) {
                        throw new Error("Invalid temporary artifact response");
                    }
                    var artifactHash = resolveTempArtifactToken(response.data.message, saveHash);
                    if (!artifactHash) {
                        throw new Error("Missing artifact object hash");
                    }
                    return uploadTempToWorkspace(artifactHash, newFileName);
                })
                .then(function(uploadResp) {
                    self.mlActionLoading = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error("Could not upload clustered dataset to Workspace.");
                    }
                    var newFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(newFile);
                    if (!fileRecord) {
                        throw new Error("Invalid file metadata returned from Workspace.");
                    }
                    var formatted = newFile.details && newFile.details.header && newFile.details.header.formatted;
                    var entries = Array.isArray(formatted)
                        ? formatted
                        : (formatted && typeof formatted === "object"
                            ? Object.keys(formatted).map(function(k) {
                                return formatted[k];
                            })
                            : []);
                    var outcomeEntry = null;
                    var numericFeatureEntries = [];
                    for (var fi = 0; fi < entries.length; fi++) {
                        var entry = entries[fi];
                        if (!entry || typeof entry !== "object") {
                            continue;
                        }
                        var colObj = {
                            original: String(entry.original || entry.remapped || ""),
                            remapped: String(entry.remapped || entry.original || ""),
                            position: isFinite(Number(entry.position)) ? Number(entry.position) : fi + 1
                        };
                        if (typeof entry.unique_count === "number" && isFinite(entry.unique_count)) {
                            colObj.unique_count = entry.unique_count;
                        }
                        if (colObj.original === "pandora_cluster") {
                            outcomeEntry = colObj;
                        } else if (numericOrigSet[colObj.original]) {
                            numericFeatureEntries.push(colObj);
                        }
                    }
                    try {
                        window.sessionStorage.setItem(
                            PENDING_OUTCOME_STORAGE_KEY,
                            JSON.stringify({
                                fileId: fileRecord.id,
                                outcomeMode: "classification",
                                outcome: outcomeEntry,
                                selectedFeatures: numericFeatureEntries,
                                enableAllPredictors: numericFeatureEntries.length === 0,
                                preProcess: preProcessSnap,
                                ts: Date.now()
                            })
                        );
                    } catch (e) {
                        // Ignore storage errors
                    }
                    self.$message.success('Created "' + fileRecord.basename + '" with target column pandora_cluster.');
                    self.$router.push(
                        {
                            path: "/apps/supervised-learning/start-analysis",
                            query: { file: String(fileRecord.id) }
                        },
                        function() {
                            self.$store.dispatch("setSelectedFiles", [fileRecord]);
                        }
                    );
                })
                .catch(function(error) {
                    self.mlActionLoading = false;
                    self.$message.error(error && error.message ? error.message : self.$t("globals.errors.request_general"));
                });
        },
        makeSvgResolver(key) {
            var self = this;
            return function () {
                return (self._svgStore && key && self._svgStore[key]) || "";
            };
        },
        downloadSvgKey(key, filename) {
            var rawSvg = this._svgStore && this._svgStore[key];
            if (!rawSvg) {
                return;
            }
            var ok = downloadBase64Svg(rawSvg, filename || this.$options.name + "_" + key);
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const preProcessList = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;

            settingsForm.pointSize = Math.max(0.5, Math.min(10, Number(settingsForm.pointSize) || 2.5));
            settingsForm.clusterSpace = settingsForm.clusterSpace === "high_dim" || settingsForm.clusterSpace === "embedding_2d"
                ? settingsForm.clusterSpace
                : defaultClusterSpaceForType(settingsForm.clusterType);

            if (Array.isArray(settingsForm.target_clusters_range) && settingsForm.target_clusters_range.length === 2) {
                var r0 = Math.max(1, Math.round(Number(settingsForm.target_clusters_range[0]) || 3));
                var r1 = Math.max(1, Math.round(Number(settingsForm.target_clusters_range[1]) || 6));
                settingsForm.target_clusters_range = [Math.min(r0, r1), Math.max(r0, r1)];
            } else {
                settingsForm.target_clusters_range = [3, 6];
            }

            const colByRemapped = Object.create(null);
            for (var i = 0; i < this.availableColumns.length; i++) {
                var c = this.availableColumns[i];
                if (c && c.remapped) {
                    colByRemapped[c.remapped] = c;
                }
            }

            settingsForm.selectedColumns = Array.isArray(this.settingsForm.selectedColumns)
                ? this.settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];

            settingsForm.excludedColumns = Array.isArray(this.settingsForm.excludedColumns)
                ? this.settingsForm.excludedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.excludedColumns.indexOf(x) === -1);

            settingsForm.colorVariables = Array.isArray(this.settingsForm.colorVariables)
                ? this.settingsForm.colorVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.colorVariables.length > 0) {
                if (settingsForm.selectedColumns.length > 0) {
                    settingsForm.colorVariables.forEach(function(colorVar) {
                        if (settingsForm.selectedColumns.indexOf(colorVar) === -1 && colByRemapped[colorVar]) {
                            settingsForm.selectedColumns.push(colorVar);
                        }
                    });
                }
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter(function(col) {
                    return settingsForm.colorVariables.indexOf(col) === -1;
                });
            }

            settingsForm.groupingVariables = Array.isArray(this.settingsForm.groupingVariables)
                ? this.settingsForm.groupingVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.groupingVariables.length > 0) {
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.colorVariables = settingsForm.colorVariables.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
            }

            if (settingsForm.selectedPartitionSplit !== 100 && settingsForm.groupingVariables.length === 0) {
                settingsForm.selectedPartitionSplit = 100;
                if (!silent) {
                    this.settingsForm.selectedPartitionSplit = 100;
                }
            }

            // Check NA in grouping variables (preprocessing does not impute grouping labels)
            const hasGroupNA = settingsForm.groupingVariables.some(function(k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasGroupNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in 'grouping variables'. Please enable 'Remove NA'.",
                        type: "error"
                    });
                }
                return null;
            }

            // Resolve effective columns (including auto-selected columns when selectedColumns is empty)
            var effectiveKeys = settingsForm.selectedColumns.slice();
            if (effectiveKeys.length === 0) {
                var cutoff = Math.max(2, Number(settingsForm.cutOffColumnSize) || 50000);
                var sorted = this.availableColumns.slice().sort(function(a, b) {
                    var ua = Number(a.unique_count) || 0;
                    var ub = Number(b.unique_count) || 0;
                    if (ub !== ua) {
                        return ub - ua;
                    }
                    return (Number(a.position) || 0) - (Number(b.position) || 0);
                });
                effectiveKeys = sorted
                    .slice(0, cutoff)
                    .sort(function(a, b) {
                        return (Number(a.position) || 0) - (Number(b.position) || 0);
                    })
                    .map(function(x) {
                        return x.remapped;
                    })
                    .filter(function(k) {
                        return settingsForm.excludedColumns.indexOf(k) === -1 && settingsForm.groupingVariables.indexOf(k) === -1;
                    });
            }
            for (var cvIdx = 0; cvIdx < settingsForm.colorVariables.length; cvIdx++) {
                if (effectiveKeys.indexOf(settingsForm.colorVariables[cvIdx]) === -1) {
                    effectiveKeys.push(settingsForm.colorVariables[cvIdx]);
                }
            }

            const hasFeatureNA = effectiveKeys.some(function(k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            const allCategorical =
                effectiveKeys.length > 0 &&
                effectiveKeys.every(function(k) {
                    var item = colByRemapped[k];
                    return item && (item.valid_numeric === 0 || Number(item.unique_count) <= 2);
                });

            settingsForm.anyNAValues = hasGroupNA || hasFeatureNA;
            settingsForm.categoricalVariables = allCategorical;
            if (!silent) {
                this.settingsForm.anyNAValues = settingsForm.anyNAValues;
                this.settingsForm.categoricalVariables = settingsForm.categoricalVariables;
            }

            if (hasFeatureNA && settingsForm.removeNA === false && !hasImputationMethod(preProcessList)) {
                if (!silent) {
                    this.$message({
                        message: "NA values detected in selected columns. Enable 'Remove NA' or select an imputation method (medianImpute, knnImpute, or bagImpute).",
                        type: "error"
                    });
                }
                return null;
            }

            // Louvain + SIMON validation
            if (settingsForm.clusterType === "Louvain" && settingsForm.pickBestClusterMethod === "SIMON") {
                const simonObjs = Array.isArray(this.settingsForm.selectedColumnsSIMON) ? this.settingsForm.selectedColumnsSIMON.slice() : [];
                settingsForm.selectedColumnsSIMON = simonObjs.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);

                if (!settingsForm.selectedColumnsSIMON || settingsForm.selectedColumnsSIMON.length === 0) {
                    if (!silent) {
                        this.$message({
                            message: "Please select at least one column for SIMON cluster analysis.",
                            type: "warning"
                        });
                    }
                    return null;
                }

                if (!this.weightsValid) {
                    if (!silent) {
                        this.$message({
                            message: "Weights for SIMON analysis must sum to 1.00 (click 'Balance' to normalize).",
                            type: "error"
                        });
                    }
                    return null;
                }
                settingsForm.weights = scaleWeightsToExactOne(this.settingsForm.weights);
            } else {
                settingsForm.selectedColumnsSIMON = [];
            }

            return {
                selectedFileID: this.primaryFileId,
                settings: settingsForm
            };
        },
        applyPlotResponse(responseData, cached, cachedAt, cacheKey, isSilentPeek) {
            if (
                !responseData ||
                responseData.success !== true ||
                !responseData.message ||
                typeof responseData.message !== "object"
            ) {
                if (!isSilentPeek) {
                    this.clearPlots();
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error"
                    });
                }
                return false;
            }

            const respData = responseData.message;
            var rawInteractive = respData.interactiveData;
            var frozenInteractiveMap = null;
            if (isValidScatterPayload(rawInteractive)) {
                frozenInteractiveMap = Object.freeze({
                    main_plot: Object.freeze(Object.assign({}, rawInteractive))
                });
            } else if (rawInteractive && typeof rawInteractive === "object" && !Array.isArray(rawInteractive)) {
                var iKeys = Object.keys(rawInteractive);
                var mapOut = {};
                var hasAnyInteractive = false;
                for (var ii = 0; ii < iKeys.length; ii++) {
                    var ik = iKeys[ii];
                    if (isValidScatterPayload(rawInteractive[ik])) {
                        mapOut[ik] = Object.freeze(Object.assign({}, rawInteractive[ik]));
                        hasAnyInteractive = true;
                    }
                }
                if (hasAnyInteractive) {
                    frozenInteractiveMap = Object.freeze(mapOut);
                }
            }

            this._blobRegistry.revokeAll();
            this._svgStore = Object.create(null);

            const rawMap = respData.umap_plot;
            const normalizedPlots = [];
            if (rawMap && typeof rawMap === "object") {
                const keys = Array.isArray(rawMap) ? rawMap.map(function(_, idx) { return idx; }) : Object.keys(rawMap);
                for (var kIdx = 0; kIdx < keys.length; kIdx++) {
                    var key = keys[kIdx];
                    var sub = rawMap[key];
                    if (!sub || typeof sub !== "object") {
                        continue;
                    }
                    var trainPng = sub.train && typeof sub.train.png === "string" ? sub.train.png : "";
                    var trainSvg = sub.train && typeof sub.train.svg === "string" ? sub.train.svg : "";
                    var testPng = sub.test && typeof sub.test.png === "string" ? sub.test.png : "";
                    var testSvg = sub.test && typeof sub.test.svg === "string" ? sub.test.svg : "";

                    var trainUrl = isValidPlotPayload(trainPng) ? this._blobRegistry.fromBase64(trainPng, "image/png") : "";
                    var testUrl = isValidPlotPayload(testPng) ? this._blobRegistry.fromBase64(testPng, "image/png") : "";
                    var trainSvgKey = "umap_" + normalizedPlots.length + "_train";
                    var testSvgKey = "umap_" + normalizedPlots.length + "_test";
                    var trainHasSvg = isValidPlotPayload(trainSvg);
                    var testHasSvg = isValidPlotPayload(testSvg);
                    if (trainHasSvg) {
                        this._svgStore[trainSvgKey] = trainSvg;
                    }
                    if (testHasSvg) {
                        this._svgStore[testSvgKey] = testSvg;
                    }
                    if (!trainUrl && !testUrl) {
                        continue;
                    }
                    var label = sub.name ? String(sub.name) : String(key);
                    normalizedPlots.push(
                        Object.freeze({
                            key: String(key),
                            name: label,
                            isMain: key === "main_plot" || label === "Main Plot",
                            text: typeof sub.text === "string" ? sub.text : "",
                            trainUrl: trainUrl,
                            trainHasSvg: trainHasSvg,
                            trainSvgKey: trainSvgKey,
                            testUrl: testUrl,
                            testHasSvg: testHasSvg,
                            testSvgKey: testSvgKey
                        })
                    );
                }
            }

            const clustUrl = isValidPlotPayload(respData.umap_cluster_plot_png) && typeof respData.umap_cluster_plot_png === "string"
                ? this._blobRegistry.fromBase64(respData.umap_cluster_plot_png, "image/png")
                : "";
            const clustHasSvg = isValidPlotPayload(respData.umap_cluster_plot) && typeof respData.umap_cluster_plot === "string";
            if (clustHasSvg) {
                this._svgStore.umap_cluster_plot = respData.umap_cluster_plot;
            }

            const meansUrl = isValidPlotPayload(respData.cluster_features_means_png) && typeof respData.cluster_features_means_png === "string"
                ? this._blobRegistry.fromBase64(respData.cluster_features_means_png, "image/png")
                : "";
            const meansHasSvg = isValidPlotPayload(respData.cluster_features_means) && typeof respData.cluster_features_means === "string";
            if (meansHasSvg) {
                this._svgStore.cluster_features_means = respData.cluster_features_means;
            }

            const sepUrl = isValidPlotPayload(respData.cluster_features_means_separated_png) && typeof respData.cluster_features_means_separated_png === "string"
                ? this._blobRegistry.fromBase64(respData.cluster_features_means_separated_png, "image/png")
                : "";
            const sepHasSvg = isValidPlotPayload(respData.cluster_features_means_separated) && typeof respData.cluster_features_means_separated === "string";
            if (sepHasSvg) {
                this._svgStore.cluster_features_means_separated = respData.cluster_features_means_separated;
            }

            const heatUrl = isValidPlotPayload(respData.umap_cluster_heatmap_plot_png) && typeof respData.umap_cluster_heatmap_plot_png === "string"
                ? this._blobRegistry.fromBase64(respData.umap_cluster_heatmap_plot_png, "image/png")
                : "";
            const heatHasSvg = isValidPlotPayload(respData.umap_cluster_heatmap_plot) && typeof respData.umap_cluster_heatmap_plot === "string";
            if (heatHasSvg) {
                this._svgStore.umap_cluster_heatmap_plot = respData.umap_cluster_heatmap_plot;
            }

            const markerHeatUrl = isValidPlotPayload(respData.cluster_marker_heatmap_png) && typeof respData.cluster_marker_heatmap_png === "string"
                ? this._blobRegistry.fromBase64(respData.cluster_marker_heatmap_png, "image/png")
                : "";
            const markerHeatHasSvg = isValidPlotPayload(respData.cluster_marker_heatmap) && typeof respData.cluster_marker_heatmap === "string";
            if (markerHeatHasSvg) {
                this._svgStore.cluster_marker_heatmap = respData.cluster_marker_heatmap;
            }

            const markerRows = Array.isArray(respData.markerTable) ? Object.freeze(respData.markerTable.slice()) : Object.freeze([]);
            const markerSummaryObj = respData.markerSummary && typeof respData.markerSummary === "object" && !Array.isArray(respData.markerSummary)
                ? Object.freeze(Object.assign({}, respData.markerSummary))
                : null;
            const hasMarkersPayload = markerRows.length > 0 || Boolean(markerHeatUrl);

            if (normalizedPlots.length === 0 && !clustUrl && !heatUrl && !markerHeatUrl) {
                if (!isSilentPeek) {
                    this.clearPlots();
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error"
                    });
                }
                return false;
            }

            const validScalar = function(v) {
                return typeof v !== "undefined" && v !== null && v !== false && v !== "NA" && !(typeof v === "object" && Object.keys(v).length === 0)
                    ? v
                    : false;
            };

            const saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                ? respData.saveObjectHash
                : false;
            const saveDatasetHash = isValidPlotPayload(respData.saveDatasetHash) && typeof respData.saveDatasetHash === "string"
                ? respData.saveDatasetHash
                : false;
            const saveMarkerTableHash = isValidPlotPayload(respData.saveMarkerTableHash) && typeof respData.saveMarkerTableHash === "string"
                ? respData.saveMarkerTableHash
                : false;

            this.plot_data = Object.freeze({
                umap_plot: Object.freeze(normalizedPlots),
                umap_cluster_plot_url: clustUrl,
                umap_cluster_plot_has_svg: clustHasSvg,
                cluster_features_means_url: meansUrl,
                cluster_features_means_has_svg: meansHasSvg,
                cluster_features_means_separated_url: sepUrl,
                cluster_features_means_separated_has_svg: sepHasSvg,
                umap_cluster_heatmap_plot_url: heatUrl,
                umap_cluster_heatmap_plot_has_svg: heatHasSvg,
                cluster_marker_heatmap_url: markerHeatUrl,
                cluster_marker_heatmap_has_svg: markerHeatHasSvg,
                markerTable: markerRows,
                markerSummary: markerSummaryObj,
                avg_silhouette_score: validScalar(respData.avg_silhouette_score),
                modularity: validScalar(respData.modularity),
                num_clusters: validScalar(respData.num_clusters),
                clusterSpace: validScalar(respData.clusterSpace),
                clusteringMethod: validScalar(respData.clusteringMethod),
                saveObjectHash: saveHash,
                saveDatasetHash: saveDatasetHash,
                saveMarkerTableHash: saveMarkerTableHash
            });
            this.interactiveData = frozenInteractiveMap;
            this.isPlotCached = Boolean(cached);
            this.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
            this._activePlotKey = cacheKey || "";
            this.plotError = "";

            var currentIdx = parseInt(String(this.activeUmapGroupTab || "").replace("tab_umap_grouped_", ""), 10);
            if (isNaN(currentIdx) || currentIdx < 0 || currentIdx >= normalizedPlots.length) {
                this.activeUmapGroupTab = "tab_umap_grouped_0";
            }

            if (
                (this.cUmapActiveTab === "c_umap_features" && !meansUrl) ||
                (this.cUmapActiveTab === "c_umap_fold_change" && !sepUrl)
            ) {
                this.cUmapActiveTab = "c_umap_clusters";
            }

            var hasActivePlot =
                (this.activeTab === "umap_plot" && normalizedPlots.length > 0) ||
                (this.activeTab === "umap_cluster_plot" && Boolean(clustUrl)) ||
                (this.activeTab === "umap_markers" && hasMarkersPayload) ||
                (this.activeTab === "umap_cluster_heatmap_plot" && Boolean(heatUrl));
            if (!hasActivePlot) {
                this.activeTab = normalizedPlots.length > 0
                    ? "umap_plot"
                    : (clustUrl ? "umap_cluster_plot" : (hasMarkersPayload ? "umap_markers" : "umap_cluster_heatmap_plot"));
            }
            return true;
        },
        tryRestoreCachedPlot() {
            if (this._isDestroyed || this.loadingPlot || !this.tabEnabled || this.primaryFileId === null) {
                return;
            }
            var queryParams = this.buildQueryParams(true);
            if (!queryParams) {
                return;
            }
            var targetFileId = this.primaryFileId;
            var reqSeqAtStart = this._reqSeq;
            var peekSeq = ++this._peekSeq;
            var cacheKey = buildPlotCacheKey(this.getCacheUserId(), PLOT_CACHE_ENDPOINT, queryParams);
            if (cacheKey && cacheKey === this._activePlotKey && this.hasRenderedPlots()) {
                return;
            }
            getCachedPlotResponse(cacheKey)
                .then((entry) => {
                    if (
                        this._isDestroyed ||
                        this.loadingPlot ||
                        peekSeq !== this._peekSeq ||
                        reqSeqAtStart !== this._reqSeq ||
                        String(this.primaryFileId) !== String(targetFileId)
                    ) {
                        return;
                    }
                    if (entry && entry.data) {
                        this.applyPlotResponse(entry.data, true, entry.cachedAt, cacheKey, true);
                    }
                })
                .catch(() => {
                    // Silent miss — leave empty state untouched
                });
        },
        fetchRemoteAnalysis(forceRefresh) {
            const queryParams = this.buildQueryParams(false);
            if (!queryParams) {
                return;
            }

            const userId = this.getCacheUserId();
            const cacheKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, queryParams);
            const explicitForce = forceRefresh === true;
            const isReclickOnDisplayedCached = Boolean(
                !explicitForce &&
                this.isPlotCached &&
                this.hasRenderedPlots() &&
                cacheKey &&
                cacheKey === this._activePlotKey
            );
            const shouldForceRefresh = explicitForce || isReclickOnDisplayedCached;
            const effectiveParams = shouldForceRefresh
                ? {
                    selectedFileID: queryParams.selectedFileID,
                    settings: Object.assign({}, queryParams.settings, { forceRefresh: true })
                }
                : queryParams;

            this.cancelActiveRequest(true);
            const reqSeq = ++this._reqSeq;
            const source = axios.CancelToken.source();
            this._cancelSource = source;

            this.loadingPlot = true;
            this.plotError = "";

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                () => fetchUmapPlot(effectiveParams, { cancelToken: source.token }),
                { forceRefresh: shouldForceRefresh, userId: userId }
            )
                .then((cacheResult) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;

                    var response = cacheResult && cacheResult.response ? cacheResult.response : null;
                    var responseData = response && response.data ? response.data : null;
                    var isCached = Boolean(cacheResult && cacheResult.cached === true);
                    var cachedAt = cacheResult && typeof cacheResult.cachedAt === "number" ? cacheResult.cachedAt : 0;
                    this.applyPlotResponse(responseData, isCached, cachedAt, cacheKey, false);
                    this.loadingPlot = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        if (reqSeq === this._reqSeq) {
                            this._cancelSource = null;
                            this.loadingPlot = false;
                        }
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this.clearPlots();
                    this.plotError = (error && error.message) || this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.error(error);
                    this.loadingPlot = false;
                });
        },
        resetSettings() {
            this.clearSaveTimer();
            this._suppressSave = true;
            this._clusterSpaceTouched = false;
            this.settingsForm = createDefaultSettings();
            var scope = this.getSessionScope(this._lastFileId !== null ? this._lastFileId : this.selectedFileId);
            if (scope) {
                removeSessionState(scope);
            }
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        resetVariables() {
            this.activeTab = DEFAULT_SUB_TAB;
            this.cUmapActiveTab = "c_umap_clusters";
            this.scatterViewMode = "interactive";
            this.plotError = "";
            this._clusterSpaceTouched = false;
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        }
    },
    watch: {
        activeTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.syncSubTabToUrl();
        },
        activeUmapGroupTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
        },
        cUmapActiveTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
        },
        scatterViewMode: function() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
        },
        "settingsForm.clusterType"(nextType) {
            if (this._suppressSave || this._clusterSpaceTouched) {
                return;
            }
            this.settingsForm.clusterSpace = defaultClusterSpaceForType(nextType);
        },
        settingsForm: {
            handler() {
                this.scheduleSaveTabState();
            },
            deep: true
        },
        datasetAnalysisSortColumnOptions(opts) {
            if (!Array.isArray(opts) || opts.length === 0) {
                return;
            }
            var current = this.settingsForm.datasetAnalysisSortColumn;
            var exists = opts.some(function(o) {
                return o.id === current;
            });
            if (!exists) {
                this.settingsForm.datasetAnalysisSortColumn = opts[0].id;
            }
        },
        "$route.query.sub"(next, prev) {
            if (!this._isActive || !this.isOnEditingRoute() || !this.isParentTabActive() || next === prev) {
                return;
            }
            if (isValidSubTab(next)) {
                if (this.activeTab !== next) {
                    this.activeTab = next;
                }
            } else if ((typeof next === "undefined" || next === null || next === "") && isValidSubTab(prev)) {
                if (this.activeTab !== DEFAULT_SUB_TAB) {
                    this.activeTab = DEFAULT_SUB_TAB;
                }
            }
        },
        hasGroupingSelected(hasGrp) {
            if (!hasGrp && this.settingsForm.selectedPartitionSplit !== 100) {
                this.settingsForm.selectedPartitionSplit = 100;
            }
        },
        selectedFileId(newId) {
            if (newId === this._lastFileId || (newId !== null && this._lastFileId !== null && String(newId) === String(this._lastFileId))) {
                return;
            }
            if (!this._isActive) {
                if (newId !== null) {
                    this._fileDirty = true;
                }
                return;
            }
            this._fileDirty = false;
            this.handleFileIdTransition(newId);
        },
        primaryFileId() {
            if (this._isActive) {
                var wasEnabled = this.tabEnabled;
                this.isTabEnabled();
                if (!wasEnabled && this.tabEnabled && !this.hasRenderedPlots()) {
                    this.tryRestoreCachedPlot();
                }
            } else {
                this._fileDirty = true;
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.field-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    margin-bottom: 3px;
}

.field-label-text {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
    line-height: 1.3;
}

.field-label-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    .el-button.is-circle {
        margin-left: 0;
        padding: 4px;
    }
}

.switch-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 28px;
}

.cluster-space-toggle {
    display: flex;
    flex-wrap: wrap;
    width: 100%;

    /deep/ .el-radio-button {
        flex: 1 1 0;
    }

    /deep/ .el-radio-button__inner {
        width: 100%;
        padding: 6px 8px;
        font-size: 11.5px;
    }
}

.weights-sum-controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.weights-grid {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 4px;

    .weight-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 12px;
        color: #4b5563;
    }
}

.dual-range-inputs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;

    /deep/ .el-input-number {
        flex: 1 1 90px;
        width: auto !important;
        min-width: 85px;
    }

    .dual-range-separator {
        font-size: 12.5px;
        color: #606266;
    }
}

.tab_intro_text {
    display: block;
    font-size: 13px;
    line-height: 1.5;
    color: #4b5563;
}

.tab_intro_text_umap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    text-align: left;
    font-size: 13px;
    line-height: 1.5;
    color: #374151;
    padding-bottom: 10px;
}

.cluster-header-actions {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-left: auto;
}

.umap-split-meta {
    margin-top: 4px;
    font-size: 12px;
    color: #6b7280;
}

.umap_training,
.umap_testing,
.umap_interactive {
    margin-bottom: 12px;
}

.scatter-mode-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding: 6px 10px;
    background-color: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-sizing: border-box;

    /deep/ .el-radio-button__inner {
        font-size: 12px;
        font-weight: 500;
        padding: 6px 11px;
        border-color: #e2e8f0;
        color: #475569;
        background-color: #ffffff;
    }

    /deep/ .el-radio-button__orig-radio:checked + .el-radio-button__inner {
        background-color: #4f46e5;
        border-color: #4f46e5;
        color: #ffffff;
        box-shadow: -1px 0 0 0 #4f46e5;
    }

    /deep/ .el-button--text {
        margin-left: auto;
        padding: 4px 6px;
        font-size: 12px;
        color: #4f46e5;

        &:hover,
        &:focus {
            color: #4338ca;
        }
    }
}

.scatter-cache-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background-color: #eef2ff;
    border: 1px solid #c7d2fe;
    color: #4f46e5;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
}

.dwb-split-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    align-items: start;
    width: 100%;
    min-width: 0;
}

.dwb-split-pane {
    min-width: 0;
    width: 100%;
}

.dwb-split-stack-gap {
    margin-top: 12px;
}

.dwb-bar-actions-inline {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}

.dwb-drawer-form {
    /deep/ .el-select,
    /deep/ .el-input-number {
        width: 100%;
    }
}

.dwb-drawer-footer {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: flex-end;
}

@media only screen and (max-width: 959px) {
    .dwb-split-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media only screen and (max-width: 767px) {
    .cluster-header-actions {
        margin-left: 0;
        width: 100%;
    }
}

@media only screen and (max-width: 480px) {
    .scatter-mode-bar {
        padding: 5px 8px;
        gap: 6px;

        /deep/ .el-radio-button__inner {
            padding: 5px 8px;
            font-size: 11.5px;
        }

        /deep/ .el-button--text {
            margin-left: 0;
        }
    }
}
</style>
