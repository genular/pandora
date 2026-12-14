<template>
    <div class="editing-tsne-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('globals.alerts.feature_unavailable_title')"
                    :description="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.alert.function_disabled.description')"
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <discovery-smart-guide
            v-if="tabEnabled !== false"
            mode="tsne"
            :columns="availableColumns"
            :summary="selectedFileDetails ? selectedFileDetails.summary : null"
            :selected-features="selectedColumns"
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
                        <!-- Column Selection -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.sections.column_selection')" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.description')" />
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.export_column_metadata')">
                                            <el-button
                                                size="mini"
                                                type="success"
                                                plain
                                                circle
                                                icon="el-icon-download"
                                                :aria-label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.export_column_metadata')"
                                                v-waves
                                                @click="downloadTable"
                                            ></el-button>
                                        </help-tooltip>
                                        <help-tooltip
                                            v-if="reverseSelectedColumns.length > 0"
                                            :content="bottomBarOpen ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.hide_selected_columns') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.inspect_selected_columns')"
                                        >
                                            <el-button
                                                size="mini"
                                                type="info"
                                                plain
                                                round
                                                :icon="bottomBarOpen ? 'el-icon-arrow-down' : 'el-icon-info'"
                                                :aria-label="bottomBarOpen ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.hide_selected_columns') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.inspect_selected_columns')"
                                                v-waves
                                                @click="toggleBottomBar"
                                            >
                                                {{ reverseSelectedColumns.length }}
                                            </el-button>
                                        </help-tooltip>
                                    </span>
                                </div>
                                <column-select
                                    v-model="selectedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.first_n_columns.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.first_n_columns.description')" />
                                </div>
                                <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="50000"></el-input-number>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exclude_columns.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exclude_columns.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.excludedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.grouping_variable.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.grouping_variable.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.groupingVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isGroupingOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.color_variable.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.color_variable.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.colorVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isColorOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                />
                            </el-form-item>
                        </el-collapse-item>

                        <!-- Clustering Settings -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.sections.clustering_settings')" name="clusteringSettings">
                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_algorithm.title')">
                                <el-select
                                    size="small"
                                    v-model="settingsForm.clusterType"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                >
                                    <el-option
                                        v-for="item in settingsOptions.clusterType"
                                        :key="item.value"
                                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_algorithm.options.' + item.value + '.name')"
                                        :value="item.value"
                                    >
                                        <span style="float: left">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_algorithm.options." + item.value + ".name") }}</span>
                                        <el-tooltip placement="top" style="float: right; padding-top: 8px">
                                            <div slot="content">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_algorithm.options." + item.value + ".description") }}</div>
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
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.index.clustering.cluster_space.description')" />
                                </div>
                                <el-radio-group v-model="settingsForm.clusterSpace" size="mini" class="cluster-space-toggle">
                                    <el-radio-button label="embedding_2d">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.embedding_2d") }}
                                    </el-radio-button>
                                    <el-radio-button label="high_dim">
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.high_dim") }}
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
                                        :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.options.', item.id].join(''))"
                                        :value="item.id"
                                    >
                                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.options." + item.id) }}</span>
                                    </el-option>
                                </el-select>
                            </el-form-item>

                            <template v-if="settingsForm.clusterType === 'Louvain'">
                                <el-row class="settings-mini-grid">
                                    <el-col :span="12">
                                        <el-form-item>
                                            <div class="field-label-row">
                                                <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.knn_clusters.title") }}</span>
                                                <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.knn_clusters.description')" />
                                            </div>
                                            <el-input-number size="small" v-model="settingsForm.knn_clusters" :step="1" :min="2" :max="2048"></el-input-number>
                                        </el-form-item>
                                    </el-col>
                                    <el-col :span="12">
                                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.best_cluster.label')">
                                            <el-select size="small" v-model="settingsForm.pickBestClusterMethod" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.best_cluster.placeholder')">
                                                <el-option
                                                    v-for="method in settingsOptions.pickBestClusterMethod"
                                                    :key="method.value"
                                                    :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.best_cluster.options.' + method.value + '.name')"
                                                    :value="method.value"
                                                >
                                                    <span style="display: flex; justify-content: space-between; align-items: center;">
                                                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.best_cluster.options." + method.value + ".name") }}</span>
                                                        <el-tooltip placement="right">
                                                            <div slot="content" style="max-width: 260px">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.best_cluster.options." + method.value + ".description") }}</div>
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
                                        <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.resolution_increments.title") }}</span>
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.resolution_increments.description')" />
                                    </div>
                                    <el-select size="small" v-model="settingsForm.resolution_increments" multiple collapse-tags :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.resolution_increments.placeholder')">
                                        <el-option v-for="increment in [0.01, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5]" :key="increment" :label="increment" :value="increment"></el-option>
                                    </el-select>
                                </el-form-item>

                                <el-form-item>
                                    <div class="field-label-row">
                                        <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.min_modularities.title") }}</span>
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.min_modularities.description')" />
                                    </div>
                                    <el-select size="small" v-model="settingsForm.min_modularities" multiple collapse-tags :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.min_modularities.placeholder')">
                                        <el-option v-for="modularity in [0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9]" :key="modularity" :label="modularity" :value="modularity"></el-option>
                                    </el-select>
                                </el-form-item>

                                <el-form-item>
                                    <div class="field-label-row">
                                        <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.target_clusters_range.title") }}</span>
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.target_clusters_range.description')" />
                                    </div>
                                    <div class="dual-range-inputs">
                                        <el-input-number size="small" v-model="settingsForm.target_clusters_range[0]" :step="1" :min="1" :max="64"></el-input-number>
                                        <span class="dual-range-separator">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.target_clusters_range.to") }}</span>
                                        <el-input-number size="small" v-model="settingsForm.target_clusters_range[1]" :step="1" :min="1" :max="64"></el-input-number>
                                    </div>
                                </el-form-item>

                                <template v-if="settingsForm.pickBestClusterMethod === 'SIMON'">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.simon_columns_label')">
                                        <column-select
                                            v-model="settingsForm.selectedColumnsSIMON"
                                            :columns="availableColumns"
                                            :multiple="true"
                                            :emit-object="true"
                                            value-key="remapped"
                                            size="small"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                                        />
                                    </el-form-item>

                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.title") }}
                                                <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.description')" />
                                            </span>
                                            <span class="weights-sum-controls">
                                                <el-tag size="mini" :type="weightsValid ? 'success' : 'warning'">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.sum", { total: weightsTotal.toFixed(2) }) }}
                                                </el-tag>
                                                <el-button
                                                    v-if="!weightsValid && weightsTotal > 0"
                                                    size="mini"
                                                    type="text"
                                                    style="padding: 0 2px"
                                                    @click="normalizeWeightsToOne"
                                                >
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.balance") }}
                                                </el-button>
                                            </span>
                                        </div>
                                        <div class="weights-grid">
                                            <div class="weight-item">
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.auroc", { value: formatWeight(settingsForm.weights.AUROC) }) }}</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.AUROC" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                            <div class="weight-item">
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.modularity", { value: formatWeight(settingsForm.weights.modularity) }) }}</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.modularity" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                            <div class="weight-item">
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.weights.silhouette", { value: formatWeight(settingsForm.weights.silhouette) }) }}</span>
                                                <el-input-number size="small" v-model="settingsForm.weights.silhouette" :step="0.05" :min="0" :max="1" :precision="2" @change="onWeightInput"></el-input-number>
                                            </div>
                                        </div>
                                    </el-form-item>
                                </template>
                            </template>

                            <el-form-item v-if="['Hierarchical', 'Mclust', 'Density'].indexOf(settingsForm.clusterType) !== -1">
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.eps_quantile.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.eps_quantile.description')" :max-width="280" />
                                </div>
                                <el-input-number size="small" v-model="settingsForm.epsQuantile" :step="0.05" :min="0" :max="1"></el-input-number>
                            </el-form-item>

                            <template v-if="['Hierarchical', 'Mclust'].indexOf(settingsForm.clusterType) !== -1">
                                <el-form-item>
                                    <div class="switch-row">
                                        <span class="field-label-text">
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exclude_outliers.title") }}
                                            <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exclude_outliers.description')" />
                                        </span>
                                        <el-switch v-model="settingsForm.excludeOutliers"></el-switch>
                                    </div>
                                </el-form-item>
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.cluster_groups_label')">
                                    <el-input-number size="small" v-model="settingsForm.clustGroups" :step="1" :min="2" :max="128"></el-input-number>
                                </el-form-item>
                            </template>
                        </el-collapse-item>

                        <!-- t-SNE Settings -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.sections.tsne_settings')" name="tSNESettings">
                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.auto_tune.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.explain_auto_compute_tsne.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.autoTune"></el-switch>
                                </div>
                            </el-form-item>
                            <div v-if="settingsForm.autoTune" class="autotune-hint">
                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.auto_tune.hint") }}
                            </div>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.theta.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.theta.short_description')" />
                                </div>
                                <el-slider v-model="settingsForm.theta" :step="0.05" :min="0" :max="1" show-input></el-slider>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.max_iter.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.max_iter.description')" />
                                </div>
                                <el-slider v-model="settingsForm.max_iter" :step="100" :min="0" :max="10000" show-input></el-slider>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.perplexity.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.perplexity.description')" />
                                </div>
                                <el-slider v-model="settingsForm.perplexity" :disabled="settingsForm.autoTune" :step="1" :min="0" :max="100" show-input></el-slider>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exaggeration_factor.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.exaggeration_factor.description')" />
                                </div>
                                <el-slider v-model="settingsForm.exaggeration_factor" :disabled="settingsForm.autoTune" :step="2" :min="0" :max="128" show-input></el-slider>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.eta.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.eta.description')" />
                                </div>
                                <el-slider v-model="settingsForm.eta" :disabled="settingsForm.autoTune" :step="10" :min="0" :max="1000" show-input></el-slider>
                            </el-form-item>
                        </el-collapse-item>

                        <!-- Preprocessing & Heatmap Settings -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.sections.preprocessing_heatmap')" name="datasetSettings">
                            <preprocess-controls
                                v-model="selectedPreProcess"
                                :has-na="datasetHasNa"
                                :tooltip-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess_tooltip')"
                            />

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.remove_na.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.remove_na.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.dataset_analysis_type.label')">
                                <el-select size="small" v-model="settingsForm.datasetAnalysisType" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.select_placeholder')">
                                    <el-option
                                        v-for="item in settingsOptions.datasetAnalysisType"
                                        :key="item.id"
                                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.dataset_analysis_type.options.' + item.id)"
                                        :value="item.id"
                                    ></el-option>
                                </el-select>
                            </el-form-item>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.grouped_display.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.grouped_display.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisGrouped"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item v-if="['Hierarchical', 'Mclust', 'Density'].indexOf(settingsForm.clusterType) !== -1">
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.remove_outliers_downstream.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.remove_outliers_downstream.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisRemoveOutliersDownstream"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item
                                v-if="settingsForm.datasetAnalysisType === 'heatmap' && datasetAnalysisSortColumnOptions.length > 0"
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.sort_column_label')"
                            >
                                <el-select size="small" v-model="settingsForm.datasetAnalysisSortColumn" filterable :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.select_placeholder')">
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
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.cluster_linkage_label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.datasetAnalysisClustLinkage"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingsOptions.clustLinkage"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.clust_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.cluster_ordering_label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.datasetAnalysisClustOrdering"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.tree_ordering.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingsOptions.clustOrdering"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.tree_ordering.options.', item.id].join(''))"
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
                            {{ $t("globals.buttons.reset_defaults") }}
                        </el-button>
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button
                                size="small"
                                type="danger"
                                plain
                                round
                                @click="downloadRawData({ downloadHash: plot_data.saveObjectHash, filenameAddon: '_tsne_export', action: 'downloadData' })"
                            >
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            {{ $t("globals.buttons.cancel") }}
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19">
                <discovery-workbench-shell
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.workbench.title')"
                    :kpi-cards="workbenchKpiCards"
                    :stage-view.sync="workbenchStageView"
                    :interactive-disabled="!hasInteractiveScatter"
                    :style-button-label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.workbench.style_button')"
                    :style-drawer-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.workbench.style_drawer_title')"
                >
                    <div slot="bar-actions" class="dwb-bar-actions-inline">
                        <span v-if="isPlotCached" class="scatter-cache-chip">
                            <i class="el-icon-time"></i> {{ $t("globals.common.cached") }}
                        </span>
                        <el-button
                            v-if="hasTsnePlots || hasInteractiveScatter"
                            size="mini"
                            type="text"
                            icon="el-icon-refresh"
                            :disabled="loadingPlot"
                            @click="handleForceRerender"
                        >
                            {{ $t("globals.common.re_render") }}
                        </el-button>
                    </div>

                    <div slot="style-drawer" class="dwb-style-form-wrap">
                        <el-form :model="settingsForm" size="small" class="pandora-settings-form dwb-drawer-form">
                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.theme')">
                                        <el-select v-model="settingsForm.theme" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.select_placeholder')">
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
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.color')">
                                        <el-select v-model="settingsForm.colorPalette" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.select_placeholder')">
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
                                                            <span style="max-width: 150px; display: block">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.colorblind", { value: item.colorblind ? $t("globals.common.yes") : $t("globals.common.no") }) }}</span>
                                                        </div>
                                                        <span class="el-icon-info"></span>
                                                    </el-tooltip>
                                                </span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="24">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.legend_position.label')">
                                        <el-select v-model="settingsForm.legendPosition" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.select_placeholder')">
                                            <el-option
                                                v-for="item in settingsOptions.legendPosition"
                                                :key="item.id"
                                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.legend_position.options.' + item.id)"
                                                :value="item.id"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.font_size')">
                                        <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="4" :max="48"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.point_size')">
                                        <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.1" :max="25"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.ratio')">
                                        <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.plot_size')">
                                        <el-input-number size="small" v-model="settingsForm.plot_size" :step="1" :max="48" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <div class="dwb-drawer-footer">
                                <el-button type="primary" size="small" round icon="el-icon-refresh" :disabled="loadingPlot" @click="redrawImage">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.apply_and_rerender") }}
                                </el-button>
                            </div>
                        </el-form>
                    </div>

                    <template slot-scope="stage">
                <el-tabs v-model="activeTab" type="border-card" class="tab-container-second">
                    <!-- Main / Grouped / Color-by t-SNE Tab -->
                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.tsne_plots')" name="tsne_plot" :disabled="activeTab !== 'tsne_plot' && !hasTsnePlots">
                        <el-tabs
                            v-if="hasTsnePlots"
                            v-model="activeTsneGroupTab"
                            :tab-position="responsiveTabPosition('right')"
                        >
                            <el-tab-pane
                                v-for="(plotData, plotIndex) in plot_data.tsne_plot"
                                :key="'tab_tsne_grouped_' + plotIndex"
                                :label="plotData.name"
                                :name="'tab_tsne_grouped_' + plotIndex"
                                :lazy="plotIndex !== 0"
                            >
                                <div
                                    v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                    :key="'tsne-split-main-' + plotIndex"
                                    class="dwb-split-grid"
                                >
                                    <div :key="'tsne-split-int-wrap-main-' + plotIndex" class="dwb-split-pane">
                                        <interactive-scatter
                                            v-if="activeTab === 'tsne_plot' && activeTsneGroupTab === ('tab_tsne_grouped_' + plotIndex)"
                                            :key="'tsne-split-int-main-' + plotIndex"
                                            :interactive-data="interactiveScatterData"
                                            :file-id="selectedFileId"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? '360px' : '480px'"
                                            :default-color-by="getTsneDefaultColorBy(plotData, plotIndex)"
                                            :loading="loadingPlot"
                                        />
                                    </div>
                                    <div :key="'tsne-split-pub-wrap-main-' + plotIndex" class="dwb-split-pane">
                                        <el-tabs
                                            v-if="plotData.colorby.length > 0"
                                            :key="'tsne-split-color-tabs-' + plotIndex"
                                            v-model="activeTsneColorTabMap[plotIndex]"
                                            tab-position="top"
                                            type="card"
                                        >
                                            <el-tab-pane
                                                v-for="(plotDataColor, colorIdx) in plotData.colorby"
                                                :key="'tab_tsne_split_c_' + plotIndex + '_' + colorIdx"
                                                :label="plotDataColor.name"
                                                :name="'color_' + colorIdx"
                                                :lazy="colorIdx !== 0"
                                            >
                                                <plot-viewer
                                                    :key="'tsne-split-pub-color-' + plotIndex + '-' + colorIdx"
                                                    :src="plotDataColor.pngUrl"
                                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.colored_by_title', { name: plotDataColor.name })"
                                                    :caption="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.colored_by_caption', { name: plotDataColor.name })"
                                                    :filename="getBaseFilename() + '_tsne_' + plotIndex + '_' + plotDataColor.name"
                                                    :loading="loadingPlot"
                                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_embedding')"
                                                    :error-message="plotError"
                                                    :error-object="plotErrorObj"
                                                    :error-context="plotRecoveryContext"
                                                    :show-svg-download="Boolean(plotDataColor.hasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotDataColor.svgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    @generate="redrawImage"
                                                    @recovery-action="handlePlotRecoveryAction"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotDataColor.svgKey, getBaseFilename() + '_tsne_' + plotIndex + '_' + plotDataColor.name)"
                                                />
                                            </el-tab-pane>
                                        </el-tabs>
                                        <plot-viewer
                                            v-else
                                            :key="'tsne-split-pub-main-' + plotIndex"
                                            :src="plotData.pngUrl"
                                            :title="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_title') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_title', { name: plotData.name })"
                                            :caption="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_caption') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_caption', { name: plotData.name })"
                                            :filename="getBaseFilename() + '_tsne_' + plotData.name"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_embedding')"
                                            :error-message="plotError"
                                            :error-object="plotErrorObj"
                                            :error-context="plotRecoveryContext"
                                            :show-svg-download="Boolean(plotData.hasSvg)"
                                            :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @generate="redrawImage"
                                            @recovery-action="handlePlotRecoveryAction"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_tsne_' + plotData.name)"
                                        />
                                    </div>
                                </div>
                                <div
                                    v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                    :key="'tsne-int-wrap-main-' + plotIndex"
                                >
                                    <interactive-scatter
                                        v-if="activeTab === 'tsne_plot' && activeTsneGroupTab === ('tab_tsne_grouped_' + plotIndex)"
                                        :key="'tsne-int-main-' + plotIndex"
                                        :interactive-data="interactiveScatterData"
                                        :file-id="selectedFileId"
                                        :file-name="getBaseFilename()"
                                        :height="isMobile ? '380px' : '540px'"
                                        :default-color-by="getTsneDefaultColorBy(plotData, plotIndex)"
                                        :loading="loadingPlot"
                                    />
                                </div>
                                <div v-else :key="'tsne-pub-wrap-main-' + plotIndex">
                                    <!-- With color variables: display side by side -->
                                    <el-tabs
                                        v-if="plotData.colorby.length > 0"
                                        :key="'tsne-pub-color-tabs-' + plotIndex"
                                        v-model="activeTsneColorTabMap[plotIndex]"
                                        :tab-position="responsiveTabPosition('left')"
                                        type="card"
                                        class="tab-container-third-vertical"
                                    >
                                        <el-tab-pane
                                            v-for="(plotDataColor, colorIdx) in plotData.colorby"
                                            :key="'tab_tsne_c_' + plotIndex + '_' + colorIdx"
                                            :label="plotDataColor.name"
                                            :name="'color_' + colorIdx"
                                            :lazy="colorIdx !== 0"
                                        >
                                            <el-row :gutter="12">
                                                <el-col :xs="24" :lg="12" class="tsne-side-col">
                                                    <plot-viewer
                                                        :key="'tsne-pub-color-left-' + plotIndex + '-' + colorIdx"
                                                        :src="plotDataColor.pngUrl"
                                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.colored_by_title', { name: plotDataColor.name })"
                                                        :caption="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.colored_by_caption', { name: plotDataColor.name })"
                                                        :filename="getBaseFilename() + '_tsne_' + plotIndex + '_' + plotDataColor.name"
                                                        :loading="loadingPlot"
                                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_embedding')"
                                                        :error-message="plotError"
                                                        :error-object="plotErrorObj"
                                                        :error-context="plotRecoveryContext"
                                                        :show-svg-download="Boolean(plotDataColor.hasSvg)"
                                                        :resolve-svg="makeSvgResolver(plotDataColor.svgKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        @generate="redrawImage"
                                                        @recovery-action="handlePlotRecoveryAction"
                                                        @rerender="handleForceRerender"
                                                        @cancel="cancelActiveRequest(false)"
                                                        @download-svg="downloadSvgKey(plotDataColor.svgKey, getBaseFilename() + '_tsne_' + plotIndex + '_' + plotDataColor.name)"
                                                    />
                                                </el-col>
                                                <el-col :xs="24" :lg="12" class="tsne-side-col">
                                                    <plot-viewer
                                                        :key="'tsne-pub-color-right-' + plotIndex + '-' + colorIdx"
                                                        :src="plotData.pngUrl"
                                                        :title="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_title') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_title', { name: plotData.name })"
                                                        :caption="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_caption') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_caption', { name: plotData.name })"
                                                        :filename="getBaseFilename() + '_tsne_' + plotData.name"
                                                        :loading="loadingPlot"
                                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_embedding')"
                                                        :error-message="plotError"
                                                        :error-object="plotErrorObj"
                                                        :error-context="plotRecoveryContext"
                                                        :show-svg-download="Boolean(plotData.hasSvg)"
                                                        :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        @generate="redrawImage"
                                                        @recovery-action="handlePlotRecoveryAction"
                                                        @rerender="handleForceRerender"
                                                        @cancel="cancelActiveRequest(false)"
                                                        @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_tsne_' + plotData.name)"
                                                    />
                                                </el-col>
                                            </el-row>
                                        </el-tab-pane>
                                    </el-tabs>

                                    <!-- Without color variables -->
                                    <plot-viewer
                                        v-else
                                        :key="'tsne-pub-main-' + plotIndex"
                                        :src="plotData.pngUrl"
                                        :title="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_title') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_title', { name: plotData.name })"
                                        :caption="isMainTsnePlot(plotData) ? $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.main_caption') : $t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.grouped_by_caption', { name: plotData.name })"
                                        :filename="getBaseFilename() + '_tsne_' + plotData.name"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_embedding')"
                                        :error-message="plotError"
                                        :error-object="plotErrorObj"
                                        :error-context="plotRecoveryContext"
                                        :show-svg-download="Boolean(plotData.hasSvg)"
                                        :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @generate="redrawImage"
                                        @recovery-action="handlePlotRecoveryAction"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_tsne_' + plotData.name)"
                                    />
                                </div>
                            </el-tab-pane>
                        </el-tabs>

                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_main.title')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.running_tsne')"
                            :error-message="plotError"
                            :error-object="plotErrorObj"
                            :error-context="plotRecoveryContext"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-promotion"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_main.empty_title')"
                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_main.empty_description')"
                            :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_main.empty_hint')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.plot_image')"
                            @generate="redrawImage"
                            @recovery-action="handlePlotRecoveryAction"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Clustered t-SNE Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.clustered')"
                        name="tsne_cluster_plot"
                        :lazy="true"
                        :disabled="activeTab !== 'tsne_cluster_plot' && !hasClusterTabAvailable"
                    >
                        <div v-if="hasClusterTabAvailable">
                            <div class="tab_intro_text_tsne">
                                <span>
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.intro_prefix") }} <strong>{{ plot_data.clusteringMethod || settingsForm.clusterType }}</strong> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.intro_suffix") }}
                                </span>
                                <el-tag size="small" type="info">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.space_label") }}
                                    <strong>
                                        {{
                                            (plot_data.clusterSpace || settingsForm.clusterSpace) === "high_dim"
                                                ? $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.high_dim")
                                                : $t("views.apps.unsupervised_learning.editing.index.clustering.cluster_space.options.embedding_2d")
                                        }}
                                    </strong>
                                </el-tag>
                                <el-tag v-if="plot_data.num_clusters !== false && plot_data.num_clusters !== null" size="small" type="primary">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.clusters_label") }} <strong>{{ plot_data.num_clusters }}</strong>
                                </el-tag>
                                <el-tag v-if="plot_data.avg_silhouette_score !== false && plot_data.avg_silhouette_score !== null" size="small" type="info">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.avg_silhouette_label") }} <strong>{{ plot_data.avg_silhouette_score }}</strong>
                                </el-tag>
                                <el-tag v-if="plot_data.modularity !== false && plot_data.modularity !== null" size="small" type="success">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.cluster_summary.modularity_label") }} <strong>{{ plot_data.modularity }}</strong>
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
                                v-model="cTsneActiveTab"
                                :tab-position="responsiveTabPosition('right')"
                                type="card"
                                class="tab-container-third-vertical"
                            >
                                <el-tab-pane v-if="hasClusterTabAvailable" :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.clusters')" name="c_tsne_clusters">
                                    <div
                                        v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                        key="tsne-split-cluster"
                                        class="dwb-split-grid"
                                    >
                                        <div key="tsne-split-int-wrap-cluster" class="dwb-split-pane">
                                            <interactive-scatter
                                                v-if="activeTab === 'tsne_cluster_plot' && cTsneActiveTab === 'c_tsne_clusters'"
                                                key="tsne-split-int-cluster"
                                                :interactive-data="interactiveScatterData"
                                                :file-id="selectedFileId"
                                                :file-name="getBaseFilename()"
                                                :height="isMobile ? '360px' : '480px'"
                                                default-color-by="__cluster__"
                                                :loading="loadingPlot"
                                            />
                                        </div>
                                        <div key="tsne-split-pub-wrap-cluster" class="dwb-split-pane">
                                            <plot-viewer
                                                key="tsne-split-pub-cluster"
                                                :src="plot_data.tsne_cluster_plot_url"
                                                :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.clustered_title', { method: settingsForm.clusterType })"
                                                :filename="getBaseFilename() + '_tsne_clusters'"
                                                :loading="loadingPlot"
                                                :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_clustering')"
                                                :error-message="plotError"
                                                :error-object="plotErrorObj"
                                                :error-context="plotRecoveryContext"
                                                :show-svg-download="Boolean(plot_data.tsne_cluster_plot_has_svg)"
                                                :resolve-svg="makeSvgResolver('tsne_cluster_plot')"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                @generate="redrawImage"
                                                @recovery-action="handlePlotRecoveryAction"
                                                @rerender="handleForceRerender"
                                                @cancel="cancelActiveRequest(false)"
                                                @download-svg="downloadSvgKey('tsne_cluster_plot', getBaseFilename() + '_tsne_clusters')"
                                            />
                                        </div>
                                    </div>
                                    <div
                                        v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                        key="tsne-int-wrap-cluster"
                                    >
                                        <interactive-scatter
                                            v-if="activeTab === 'tsne_cluster_plot' && cTsneActiveTab === 'c_tsne_clusters'"
                                            key="tsne-int-cluster"
                                            :interactive-data="interactiveScatterData"
                                            :file-id="selectedFileId"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? '380px' : '540px'"
                                            default-color-by="__cluster__"
                                            :loading="loadingPlot"
                                        />
                                    </div>
                                    <plot-viewer
                                        v-else
                                        key="tsne-pub-cluster"
                                        :src="plot_data.tsne_cluster_plot_url"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.clustered_title', { method: settingsForm.clusterType })"
                                        :filename="getBaseFilename() + '_tsne_clusters'"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_clustering')"
                                        :error-message="plotError"
                                        :error-object="plotErrorObj"
                                        :error-context="plotRecoveryContext"
                                        :show-svg-download="Boolean(plot_data.tsne_cluster_plot_has_svg)"
                                        :resolve-svg="makeSvgResolver('tsne_cluster_plot')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @generate="redrawImage"
                                        @recovery-action="handlePlotRecoveryAction"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('tsne_cluster_plot', getBaseFilename() + '_tsne_clusters')"
                                    />
                                </el-tab-pane>
                                <el-tab-pane v-if="plot_data.cluster_features_means_url || (hasClusterTabAvailable && !clusterPanelLoaded)" :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.features')" name="c_tsne_features" :lazy="true">
                                    <plot-viewer
                                        :src="plot_data.cluster_features_means_url"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.feature_means_title')"
                                        :filename="getBaseFilename() + '_tsne_cluster_feature_means'"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_clustering')"
                                        :error-message="plotError"
                                        :error-object="plotErrorObj"
                                        :error-context="plotRecoveryContext"
                                        :show-svg-download="Boolean(plot_data.cluster_features_means_has_svg)"
                                        :resolve-svg="makeSvgResolver('cluster_features_means')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @generate="redrawImage"
                                        @recovery-action="handlePlotRecoveryAction"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('cluster_features_means', getBaseFilename() + '_tsne_cluster_feature_means')"
                                    />
                                </el-tab-pane>
                                <el-tab-pane v-if="plot_data.cluster_features_means_separated_url || (hasClusterTabAvailable && !clusterPanelLoaded)" :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.fold_change')" name="c_tsne_fold_change" :lazy="true">
                                    <plot-viewer
                                        :src="plot_data.cluster_features_means_separated_url"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.fold_change_title')"
                                        :filename="getBaseFilename() + '_tsne_cluster_fold_change'"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.computing_clustering')"
                                        :error-message="plotError"
                                        :error-object="plotErrorObj"
                                        :error-context="plotRecoveryContext"
                                        :show-svg-download="Boolean(plot_data.cluster_features_means_separated_has_svg)"
                                        :resolve-svg="makeSvgResolver('cluster_features_means_separated')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        @generate="redrawImage"
                                        @recovery-action="handlePlotRecoveryAction"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('cluster_features_means_separated', getBaseFilename() + '_tsne_cluster_fold_change')"
                                    />
                                </el-tab-pane>
                            </el-tabs>
                        </div>
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_clustered.title')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.running_tsne')"
                            :error-message="plotError"
                            :error-object="plotErrorObj"
                            :error-context="plotRecoveryContext"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-share"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_clustered.empty_title')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.plot_image')"
                            @generate="redrawImage"
                            @recovery-action="handlePlotRecoveryAction"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Cluster Markers Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.markers')"
                        name="tsne_markers"
                        :lazy="true"
                        :disabled="activeTab !== 'tsne_markers' && !hasMarkerResults && !hasClusterTabAvailable"
                    >
                        <cluster-markers-panel
                            v-if="hasMarkerResults || hasClusterTabAvailable"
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
                            mode-label="tsne"
                            :heatmap-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.marker_heatmap')"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                            @download-svg="downloadSvgKey('cluster_marker_heatmap', getBaseFilename() + '_tsne_marker_heatmap')"
                        />
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.markers')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_markers.loading')"
                            :error-message="plotError"
                            :error-object="plotErrorObj"
                            :error-context="plotRecoveryContext"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-data"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_markers.empty_title')"
                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.empty_markers.empty_description')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.plot_image')"
                            @generate="redrawImage"
                            @recovery-action="handlePlotRecoveryAction"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Dataset Analysis Heatmap Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.tabs.dataset_analysis')"
                        name="tsne_cluster_heatmap_plot_png"
                        :lazy="true"
                        :disabled="activeTab !== 'tsne_cluster_heatmap_plot_png' && !plot_data.tsne_cluster_heatmap_plot_url && !hasClusterTabAvailable"
                    >
                        <plot-viewer
                            :src="plot_data.tsne_cluster_heatmap_plot_url"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.heatmap.title')"
                            :filename="getBaseFilename() + '_tsne_cluster_heatmap'"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.heatmap.loading')"
                            :error-message="plotError"
                            :error-object="plotErrorObj"
                            :error-context="plotRecoveryContext"
                            :show-svg-download="Boolean(plot_data.tsne_cluster_heatmap_plot_has_svg)"
                            :resolve-svg="makeSvgResolver('tsne_cluster_heatmap_plot')"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-s-grid"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.heatmap.empty_title')"
                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.viewer.heatmap.empty_description')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.plot_image')"
                            @generate="redrawImage"
                            @recovery-action="handlePlotRecoveryAction"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                            @download-svg="downloadSvgKey('tsne_cluster_heatmap_plot', getBaseFilename() + '_tsne_cluster_heatmap')"
                        >
                            <el-dropdown
                                v-if="plot_data.saveDatasetHash !== false"
                                slot="actions"
                                @command="downloadRawData"
                            >
                                <el-button type="primary" size="mini" :loading="mlActionLoading">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.dataset_actions") }} <i class="el-icon-arrow-down el-icon--right"></i>
                                </el-button>
                                <el-dropdown-menu slot="dropdown">
                                    <el-dropdown-item
                                        :command="{ downloadHash: plot_data.saveDatasetHash, filenameAddon: '_tsne_' + settingsForm.clusterType, action: 'analyzeSimon' }"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.index.clustering.analyze_simon") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item
                                        :command="{ downloadHash: plot_data.saveDatasetHash, filenameAddon: '_tsne_' + settingsForm.clusterType, action: 'sendToSimon' }"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.start_ml_quick") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item
                                        :command="{ downloadHash: plot_data.saveDatasetHash, filenameAddon: '_tsne_export', action: 'downloadData' }"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.download_csv") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item
                                        :command="{ downloadHash: plot_data.saveDatasetHash, filenameAddon: '_tsne_clustered', action: 'sendToWorkspace' }"
                                    >
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.buttons.save_to_workspace") }}
                                    </el-dropdown-item>
                                </el-dropdown-menu>
                            </el-dropdown>
                        </plot-viewer>
                    </el-tab-pane>
                </el-tabs>

                <div v-if="plot_data.tsne_perplexity !== false && plot_data.tsne_perplexity !== null" class="tsne-stats-bar">
                    <el-tag size="small" type="info" class="tsne-tag">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.stats.perplexity", { value: plot_data.tsne_perplexity }) }}</el-tag>
                    <el-tag v-if="plot_data.tsne_exaggeration_factor !== false && plot_data.tsne_exaggeration_factor !== null" size="small" type="success" class="tsne-tag">
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.stats.exaggeration", { value: plot_data.tsne_exaggeration_factor }) }}
                    </el-tag>
                    <el-tag v-if="plot_data.tsne_max_iter !== false && plot_data.tsne_max_iter !== null" size="small" type="warning" class="tsne-tag">
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.stats.max_iter", { value: plot_data.tsne_max_iter }) }}
                    </el-tag>
                    <el-tag v-if="plot_data.tsne_theta !== false && plot_data.tsne_theta !== null" size="small" type="danger" class="tsne-tag">
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.stats.theta", { value: plot_data.tsne_theta }) }}
                    </el-tag>
                    <el-tag v-if="plot_data.tsne_eta !== false && plot_data.tsne_eta !== null" size="small" class="tsne-tag">
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.stats.eta", { value: plot_data.tsne_eta }) }}
                    </el-tag>
                </div>
                    </template>
                </discovery-workbench-shell>
            </el-col>
        </el-row>

        <!-- Machine Learning Export Dialog (searches the EXPORTED dataset's columns, not the original file's!) -->
        <el-dialog
            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.ml_dialog.title')"
            :visible.sync="machineLearningDialogVisible"
            width="560px"
            :append-to-body="true"
        >
            <el-form ref="machineLearningSettingsForm" :model="mlSettingsForm" size="small" class="pandora-settings-form">
                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.ml_dialog.include_columns_label')">
                    <column-select
                        v-model="mlSettingsForm.selectedColumns"
                        :columns="mlDatasetColumns"
                        :multiple="true"
                        :emit-object="true"
                        value-key="remapped"
                        size="small"
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                    />
                </el-form-item>
                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.ml_dialog.exclude_columns_label')">
                    <column-select
                        v-model="mlSettingsForm.excludedColumns"
                        :columns="mlDatasetColumns"
                        :multiple="true"
                        :emit-object="true"
                        value-key="remapped"
                        size="small"
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.columns.placeholder')"
                    />
                </el-form-item>
            </el-form>
            <div class="ml-dialog-note">
                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.ml_dialog.outcome_note_prefix") }} <code>pandora_cluster</code> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.ml_dialog.outcome_note_suffix") }}
            </div>
            <span slot="footer" class="dialog-footer">
                <el-button size="small" @click="machineLearningDialogVisible = false">{{ $t("globals.buttons.cancel") }}</el-button>
                <el-button size="small" type="primary" :loading="mlActionLoading" @click="startSIMONAnalysis">{{ $t("globals.common.confirm") }}</el-button>
            </span>
        </el-dialog>

        <!-- Column Details Bottom Drawer -->
        <el-drawer
            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.title', { count: reverseSelectedColumns.length })"
            :visible.sync="bottomBarOpen"
            direction="btt"
            size="65%"
            :append-to-body="true"
            custom-class="pandora-column-details-drawer"
        >
            <div class="drawer-cards-grid">
                <el-card
                    v-for="item in reverseSelectedColumns"
                    :key="item.remapped"
                    class="box-card box-column-item"
                    shadow="never"
                >
                    <div slot="header" class="clearfix drawer-card-header" :title="item.original">
                        <span>{{ item.original }}</span>
                    </div>
                    <div class="box-column-item-text">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.unique_values_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.unique_values_label") }}</span>
                        <div class="box-column-item-details">{{ item.unique_count }}</div>
                    </div>
                    <div class="box-column-item-text">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.valid_numeric_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.valid_numeric_label") }}</span>
                        <div class="box-column-item-details">{{ item.valid_numeric === 1 ? $t("globals.common.yes") : $t("globals.common.no") }}</div>
                    </div>
                    <div class="box-column-item-text">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.zero_variance_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.zero_variance_label") }}</span>
                        <div class="box-column-item-details">{{ item.valid_zv === 1 ? $t("globals.common.no") : $t("globals.common.yes") }}</div>
                    </div>
                    <div class="box-column-item-text">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.unique_10p_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.unique_10p_label") }}</span>
                        <div class="box-column-item-details">{{ item.valid_10p === 1 ? $t("globals.common.yes") : $t("globals.common.no") }}</div>
                    </div>
                    <div class="box-column-item-text">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.na_values_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.drawer.na_values_label") }}</span>
                        <div class="box-column-item-details">{{ formatNaPercent(item.na_percentage) }}</div>
                    </div>
                </el-card>
            </div>
        </el-drawer>
    </div>
</template>
<script>
import axios from "axios";
import { fetchTsnePlot, getDatasetTempPath, downloadSavedObject, resolveTempArtifactToken } from "@/api/plots";
import { uploadTempToWorkspace, getSimonPreAnalysisDetails as ApiGetSimonPreAnalysisDetails } from "@/api/backend";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import PreprocessControls from "../../PreprocessControls";
import DiscoverySmartGuide from "../../DiscoverySmartGuide";
import DiscoveryWorkbenchShell from "../../DiscoveryWorkbenchShell.vue";
import { toggleColumnItem, mergeUniqueColumns, removeColumnsByKeys } from "../../discoverySuggestions";
import ClusterMarkersPanel from "../../ClusterMarkersPanel";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    isValidPlotPayload,
    makePlotSvgResolver,
    resolvePlotMediaSlot,
} from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey, deleteCachedPlotResponse } from "@/utils/plotCache";
import { debounce } from "@/utils/helpers";
import { readSessionState, writeSessionState, removeSessionState, replaceRouteQuery, sanitizeScalarObject } from "@/utils/viewState";
import { hasImputationMethod, resolvePreProcessSelection } from "@/utils/preprocessing";
import { extractStructuredError, computeSafeEmbeddingParam } from "@/utils/errorRecovery";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const PLOT_CACHE_ENDPOINT = "/plots/editing/tsne/render-plot";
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
const PARENT_TAB_KEY = "tSNETab";
const TAB_STATE_KEY = "tsne";
const DEFAULT_SUB_TAB = "tsne_plot";
const ALLOWED_SUB_TABS = ["tsne_plot", "tsne_cluster_plot", "tsne_markers", "tsne_cluster_heatmap_plot_png"];
const ALLOWED_CTSNE_TABS = ["c_tsne_clusters", "c_tsne_features", "c_tsne_fold_change"];

function isValidSubTab(name) {
    return typeof name === "string" && ALLOWED_SUB_TABS.indexOf(name) !== -1;
}

function isValidCTsneTab(name) {
    return typeof name === "string" && ALLOWED_CTSNE_TABS.indexOf(name) !== -1;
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

function filterColumnsAgainstAvailable(list, availableColumns) {
    if (!Array.isArray(list) || list.length === 0) {
        return [];
    }
    if (!Array.isArray(availableColumns) || availableColumns.length === 0) {
        return list.slice();
    }
    return resolveColumnsByKeys(extractColumnKeys(list, list.length), availableColumns);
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

function createDefaultTsneSettings() {
    return {
        excludedColumns: [],
        groupingVariables: [],
        colorVariables: [],
        preProcessDataset: [],

        fontSize: 12,
        pointSize: 2.5,
        theme: "theme_bw",
        colorPalette: "Dark2",
        aspect_ratio: 1,
        plot_size: 12,

        clusterType: "Louvain",
        clusterSpace: "embedding_2d",
        epsQuantile: 0.9,
        excludeOutliers: true,

        // Immunaut specific parameters for Louvain clustering
        resolution_increments: [0.05, 0.1, 0.2, 0.4],
        min_modularities: [0.4, 0.6, 0.8],
        target_clusters_range: [3, 6],
        pickBestClusterMethod: "Modularity",
        selectedColumnsSIMON: [],
        weights: { AUROC: 1, modularity: 0, silhouette: 0 },

        cutOffColumnSize: 50000,
        removeNA: true,

        autoTune: true,
        perplexity: 0,
        exaggeration_factor: 0,
        max_iter: 1500,
        theta: 0.5,
        eta: 0,

        knn_clusters: 25,
        clustLinkage: "ward.D2",

        clustGroups: 3,
        legendPosition: "right",

        datasetAnalysisClustLinkage: "ward.D2",
        datasetAnalysisType: "heatmap",
        datasetAnalysisGrouped: true,
        datasetAnalysisRemoveOutliersDownstream: true,

        datasetAnalysisSortColumn: "pandora_cluster",
        datasetAnalysisClustOrdering: 1,
        anyNAValues: false,
        categoricalVariables: false
    };
}

function hydrateLocalTsneSettings(stored) {
    var base = createDefaultTsneSettings();
    if (!stored || typeof stored !== "object") {
        return base;
    }
    var merged = Object.assign({}, base);
    var keys = Object.keys(base);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (typeof stored[k] === "undefined" || stored[k] === null) {
            continue;
        }
        if (Array.isArray(base[k])) {
            merged[k] = Array.isArray(stored[k]) ? stored[k].slice() : base[k].slice();
        } else if (k === "weights" && typeof stored[k] === "object") {
            merged.weights = {
                AUROC: isFinite(Number(stored.weights.AUROC)) ? Number(stored.weights.AUROC) : base.weights.AUROC,
                modularity: isFinite(Number(stored.weights.modularity)) ? Number(stored.weights.modularity) : base.weights.modularity,
                silhouette: isFinite(Number(stored.weights.silhouette)) ? Number(stored.weights.silhouette) : base.weights.silhouette
            };
        } else if (typeof stored[k] === typeof base[k]) {
            merged[k] = stored[k];
        }
    }
    // Clamp legacy out-of-range persisted values safely (e.g., theta > 1 crashes Rtsne)
    if (!isFinite(merged.theta) || merged.theta < 0 || merged.theta > 1) {
        merged.theta = 0.5;
    }
    if (!isFinite(merged.exaggeration_factor) || merged.exaggeration_factor < 0) {
        merged.exaggeration_factor = 0;
    }
    if (!isFinite(merged.max_iter) || merged.max_iter < 0 || merged.max_iter > 50000) {
        merged.max_iter = 1500;
    }
    if (merged.clusterSpace !== "high_dim" && merged.clusterSpace !== "embedding_2d") {
        merged.clusterSpace = "embedding_2d";
    }
    if (!Array.isArray(merged.target_clusters_range) || merged.target_clusters_range.length !== 2) {
        merged.target_clusters_range = [3, 6];
    }
    if (!Array.isArray(merged.resolution_increments) || merged.resolution_increments.length === 0) {
        merged.resolution_increments = [0.05, 0.1, 0.2, 0.4];
    }
    if (!Array.isArray(merged.min_modularities) || merged.min_modularities.length === 0) {
        merged.min_modularities = [0.4, 0.6, 0.8];
    }
    return merged;
}

function cloneTsneSettingsForStore(localForm) {
    return {
        excludedColumns: [],
        groupingVariables: [],
        colorVariables: [],
        preProcessDataset: [],
        selectedColumnsSIMON: [],
        fontSize: Number(localForm.fontSize),
        pointSize: Number(localForm.pointSize),
        theme: String(localForm.theme || "theme_bw"),
        colorPalette: String(localForm.colorPalette || "Dark2"),
        aspect_ratio: Number(localForm.aspect_ratio),
        plot_size: Number(localForm.plot_size),
        clusterType: String(localForm.clusterType || "Louvain"),
        clusterSpace: localForm.clusterSpace === "high_dim" ? "high_dim" : "embedding_2d",
        epsQuantile: Number(localForm.epsQuantile),
        excludeOutliers: Boolean(localForm.excludeOutliers),
        resolution_increments: Array.isArray(localForm.resolution_increments) ? localForm.resolution_increments.slice() : [0.05, 0.1, 0.2, 0.4],
        min_modularities: Array.isArray(localForm.min_modularities) ? localForm.min_modularities.slice() : [0.4, 0.6, 0.8],
        target_clusters_range: Array.isArray(localForm.target_clusters_range) ? localForm.target_clusters_range.slice(0, 2) : [3, 6],
        pickBestClusterMethod: String(localForm.pickBestClusterMethod || "Modularity"),
        weights: {
            AUROC: Number(localForm.weights && localForm.weights.AUROC) || 0,
            modularity: Number(localForm.weights && localForm.weights.modularity) || 0,
            silhouette: Number(localForm.weights && localForm.weights.silhouette) || 0
        },
        cutOffColumnSize: Number(localForm.cutOffColumnSize),
        removeNA: Boolean(localForm.removeNA),
        autoTune: Boolean(localForm.autoTune),
        perplexity: Number(localForm.perplexity),
        exaggeration_factor: Number(localForm.exaggeration_factor),
        max_iter: Number(localForm.max_iter),
        theta: Number(localForm.theta),
        eta: Number(localForm.eta),
        knn_clusters: Number(localForm.knn_clusters),
        clustLinkage: String(localForm.clustLinkage || "ward.D2"),
        clustGroups: Number(localForm.clustGroups),
        legendPosition: String(localForm.legendPosition || "right"),
        datasetAnalysisClustLinkage: String(localForm.datasetAnalysisClustLinkage || "ward.D2"),
        datasetAnalysisType: String(localForm.datasetAnalysisType || "heatmap"),
        datasetAnalysisGrouped: Boolean(localForm.datasetAnalysisGrouped),
        datasetAnalysisRemoveOutliersDownstream: Boolean(localForm.datasetAnalysisRemoveOutliersDownstream),
        datasetAnalysisSortColumn: String(localForm.datasetAnalysisSortColumn || "pandora_cluster"),
        datasetAnalysisClustOrdering: Number(localForm.datasetAnalysisClustOrdering) || 1,
        anyNAValues: Boolean(localForm.anyNAValues),
        categoricalVariables: Boolean(localForm.categoricalVariables)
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
        return { AUROC: 1, modularity: 0, silhouette: 0 };
    }
    // Work in integer hundredths so AUROC + modularity + silhouette ALWAYS equals 1.00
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
        tsne_plot: Object.freeze([]),

        tsne_cluster_plot_url: "",
        tsne_cluster_plot_has_svg: false,

        cluster_features_means_url: "",
        cluster_features_means_has_svg: false,

        cluster_features_means_separated_url: "",
        cluster_features_means_separated_has_svg: false,

        tsne_cluster_heatmap_plot_url: "",
        tsne_cluster_heatmap_plot_has_svg: false,

        cluster_marker_heatmap_url: "",
        cluster_marker_heatmap_has_svg: false,

        markerTable: Object.freeze([]),
        markerSummary: null,

        avg_silhouette_score: false,
        modularity: false,
        num_clusters: false,
        clusterSpace: false,
        clusteringMethod: false,
        tsne_perplexity: false,
        tsne_exaggeration_factor: false,
        tsne_max_iter: false,
        tsne_theta: false,
        tsne_eta: false,

        saveObjectHash: false,
        saveDatasetHash: false,
        saveMarkerTableHash: false
    });
}

export default {
    name: "tSNETab",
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
        waves,
    },
    data() {
        var storedSettings = this.$store && this.$store.getters ? this.$store.getters.pandoraEditingTSNESettingsForm : null;
        return {
            bottomBarOpen: false,
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            scatterViewMode: "interactive",
            interactiveData: null,
            hasBaseAnalysis: false,
            clusterPanelLoaded: false,
            mlActionLoading: false,
            plotError: "",
            plotErrorObj: null,

            activeTab: "tsne_plot",
            activeTsneGroupTab: "tab_tsne_grouped_0",
            activeTsneColorTabMap: {},
            cTsneActiveTab: "c_tsne_clusters",

            // Local clone prevents direct Vuex state mutation & synchronous localStorage thrashing on slider drag
            settingsForm: hydrateLocalTsneSettings(storedSettings),

            // Local ML export dialog form
            machineLearningDialogVisible: false,
            mlSettingsForm: {
                selectedColumns: [],
                excludedColumns: [],
                dataset: null,
            },

            settingsOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes,
                clusterType: [
                    { value: "Louvain" },
                    { value: "Hierarchical" },
                    { value: "Mclust" },
                    { value: "Density" },
                ],
                clustLinkage: [
                    { id: "single" },
                    { id: "complete" },
                    { id: "average" },
                    { id: "mcquitty" },
                    { id: "median" },
                    { id: "centroid" },
                    { id: "ward.D2" },
                    { id: "ward.D" },
                ],
                pickBestClusterMethod: [
                    { value: "SIMON" },
                    { value: "Modularity" },
                    { value: "Silhouette" },
                    { value: "Overall" },
                ],
                // Canonical 1-based tree ordering options matching heatmap.R header contract & i18n keys 1..6
                clustOrdering: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],
                datasetAnalysisType: [
                    { id: "heatmap" },
                    { id: "cluster" },
                ],
                legendPosition: [
                    { id: "left" },
                    { id: "right" },
                    { id: "none" },
                ],
            },
            plot_data: createEmptyPlotData(),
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
            var spaceLabel = rawSpace === "high_dim"
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.space_high_dim")
                : this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.space_2d");
            var methodSub = pd.clusteringMethod
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.active_clustering_run")
                : this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.configured_clustering");

            var nClusters = toFiniteNumber(pd.num_clusters);
            var nSamples = this.interactiveScatterData && Array.isArray(this.interactiveScatterData.x)
                ? this.interactiveScatterData.x.length
                : null;
            var clustersVal = nClusters !== null ? String(Math.round(nClusters)) : "—";
            var clustersSub = nSamples !== null
                ? this.$tc("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.embedded_samples", nSamples, { count: nSamples })
                : this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.run_to_discover");

            var sil = toFiniteNumber(pd.avg_silhouette_score);
            var silVal = sil !== null ? sil.toFixed(3) : "—";
            var silSub = sil !== null
                ? (sil >= 0.5
                    ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.strong_cohesion")
                    : (sil >= 0.25
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.moderate_cohesion")
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.weak_separation")))
                : this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.cohesion_range");

            var mod = toFiniteNumber(pd.modularity);
            var perp = toFiniteNumber(pd.tsne_perplexity);
            var fourthVal = "—";
            var fourthSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.modularity_perplexity_sub");
            if (mod !== null && perp !== null) {
                fourthVal = mod.toFixed(3);
                fourthSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.perplexity_sub", { value: perp });
            } else if (mod !== null) {
                fourthVal = mod.toFixed(3);
                fourthSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.community_modularity");
            } else if (perp !== null) {
                fourthVal = String(perp);
                fourthSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.active_perplexity");
            } else {
                var autoTune = Boolean(this.settingsForm && this.settingsForm.autoTune);
                fourthVal = autoTune ? this.$t("globals.common.auto") : String(this.settingsForm ? this.settingsForm.perplexity : 0);
                fourthSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.configured_perplexity");
            }

            return [
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.method_space_label"), value: method + " · " + spaceLabel, sub: methodSub, tone: "blue" },
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.clusters_found_label"), value: clustersVal, sub: clustersSub, tone: "emerald" },
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.mean_silhouette_label"), value: silVal, sub: silSub, tone: "amber" },
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.kpi.modularity_perplexity_label"), value: fourthVal, sub: fourthSub, tone: "slate" }
            ];
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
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
            },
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
        selectedColumns: {
            get() {
                var val = this.$store.getters.pandoraEditingSelectedColumns;
                return Array.isArray(val) ? val : [];
            },
            set(value) {
                this.$store.dispatch("setPandoraEditingSelectedColumns", Array.isArray(value) ? value.slice() : []);
            },
        },
        reverseSelectedColumns() {
            return this.selectedColumns.slice().reverse();
        },
        hasTsnePlots() {
            return Boolean(
                this.hasInteractiveScatter ||
                (this.plot_data && Array.isArray(this.plot_data.tsne_plot) && this.plot_data.tsne_plot.length > 0)
            );
        },
        hasClusterTabAvailable() {
            if (!this.plot_data) {
                return false;
            }
            if (this.plot_data.tsne_cluster_plot_url) {
                return true;
            }
            var nClust = toFiniteNumber(this.plot_data.num_clusters);
            if (nClust !== null && nClust > 0) {
                return true;
            }
            return Boolean(this.hasBaseAnalysis && this.hasInteractiveScatter);
        },
        hasInteractiveScatter() {
            return isValidScatterPayload(this.interactiveData);
        },
        interactiveScatterData() {
            return this.hasInteractiveScatter ? this.interactiveData : null;
        },
        selectedPreProcess: {
            get() {
                return this.$store.getters.pandoraEditingSelectedPreProcess;
            },
            set(value) {
                this.$store.dispatch("setSimonEditingSelectedPreProcess", value);
            },
        },
        datasetHasNa() {
            if (this.selectedFileDetails && this.selectedFileDetails.summary && Number(this.selectedFileDetails.summary.overall_na_pct) > 0) {
                return true;
            }
            return (this.availableColumns || []).some(function(c) {
                return c && Number(c.na_percentage) > 0;
            });
        },
        hasMarkerResults() {
            return Boolean(
                this.plot_data &&
                ((Array.isArray(this.plot_data.markerTable) && this.plot_data.markerTable.length > 0) ||
                    this.plot_data.cluster_marker_heatmap_url)
            );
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
            var out = [{ id: "pandora_cluster", label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.sort_column_cluster_label") }];
            seen.pandora_cluster = true;
            var sources = [this.settingsForm.groupingVariables, this.settingsForm.colorVariables, this.selectedColumns];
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
        },
        mlDatasetColumns() {
            var ds = this.mlSettingsForm && this.mlSettingsForm.dataset;
            var formatted = ds && ds.details && ds.details.header && ds.details.header.formatted;
            if (!formatted) {
                return [];
            }
            var list = Array.isArray(formatted) ? formatted : Object.values(formatted);
            return list.filter(function (c) {
                return c && typeof c === "object" && c.original !== "pandora_cluster";
            });
        },
        plotRecoveryContext: function () {
            var summary = this.selectedFileDetails && this.selectedFileDetails.summary ? this.selectedFileDetails.summary : null;
            var nRows =
                summary && typeof summary.complete_rows === "number" && summary.complete_rows > 0
                    ? summary.complete_rows
                    : summary && typeof summary.total_rows === "number" && summary.total_rows > 0
                    ? summary.total_rows
                    : 0;
            return {
                view: "discovery_tsne",
                tab: "tsne",
                kind: "tsne",
                fileId: this.selectedFileId,
                sampleCount: nRows,
                nSamples: nRows,
                featureCount: Array.isArray(this.availableColumns) ? this.availableColumns.length : 0,
                perplexity: this.settingsForm ? this.settingsForm.perplexity : 0,
                autoTune: Boolean(this.settingsForm && this.settingsForm.autoTune),
                preProcess: Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [],
                allowRetry: true,
            };
        },
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._panelRegistries = Object.create(null);
        this._loadedPanels = Object.create(null);
        this._lastAppliedParams = null;
        this._isFullFetchInFlight = false;
        this._activeLazyPanel = "";
        this._renderEpoch = 0;
        this._panelEpoch = 0;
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
        this._lastFileId = this.selectedFileId;
        this._normalizingWeights = false;

        var self = this;
        this._debouncedSaveSettings = debounce(function (snapshot) {
            if (self.$store) {
                self.$store.dispatch("setPandoraEditingTSNESettingsForm", snapshot);
            }
        }, 400);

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
        this.cancelActiveRequest(true);
        this._isActive = false;
        this._skipNextActivate = false;
    },
    beforeDestroy() {
        this._isDestroyed = true;
        this._renderEpoch += 1;
        this._panelEpoch += 1;
        this._peekSeq += 1;
        this.clearSaveTimer();
        this.cancelActiveRequest(true);
        if (this._debouncedSaveSettings && this._debouncedSaveSettings.clear) {
            this._debouncedSaveSettings.clear();
        }
        this.revokeAllPanelRegistries();
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        this._svgStore = Object.create(null);
    },
    methods: {
        onGuideToggleFeature(col) {
            this.selectedColumns = toggleColumnItem(this.selectedColumns, col);
        },
        onGuideToggleGroup(col) {
            this.settingsForm.groupingVariables = toggleColumnItem(this.settingsForm.groupingVariables, col);
            this.selectedColumns = removeColumnsByKeys(this.selectedColumns, this.settingsForm.groupingVariables);
            this.settingsForm.excludedColumns = removeColumnsByKeys(this.settingsForm.excludedColumns, this.settingsForm.groupingVariables);
        },
        onGuideToggleColor(col) {
            this.settingsForm.colorVariables = toggleColumnItem(this.settingsForm.colorVariables, col);
        },
        onGuideApplyPreset(preset) {
            if (preset && Array.isArray(preset.items)) {
                var filtered = removeColumnsByKeys(preset.items.slice(), this.settingsForm.groupingVariables);
                this.selectedColumns = removeColumnsByKeys(filtered, this.settingsForm.excludedColumns);
                var count = this.selectedColumns.length;
                this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.preset_selected", count, { count: count }));
            }
        },
        onGuideExcludeColumns(cols) {
            var toDrop = removeColumnsByKeys(cols, this.settingsForm.groupingVariables);
            this.settingsForm.excludedColumns = mergeUniqueColumns(this.settingsForm.excludedColumns, toDrop);
            this.selectedColumns = removeColumnsByKeys(this.selectedColumns, toDrop);
            this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.columns_excluded", toDrop.length, { count: toDrop.length }));
        },
        onGuideApplyPreProcess(methods) {
            this.selectedPreProcess = Array.isArray(methods) ? methods.slice() : [];
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.preprocess_applied", { methods: this.selectedPreProcess.join(", ") }));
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
                this.selectedColumns = removeColumnsByKeys(cleaned, this.settingsForm.excludedColumns);
            }
            if (Array.isArray(s.preProcess)) {
                this.selectedPreProcess = s.preProcess.slice();
            }
            if (!this.settingsForm.autoTune && typeof s.perplexity === "number" && s.perplexity >= 5) {
                this.settingsForm.perplexity = s.perplexity;
            }
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.starter_applied", { summary: s.summary }));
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
            var form = this.settingsForm || createDefaultTsneSettings();
            var w = form.weights && typeof form.weights === "object" ? form.weights : {};
            return {
                activeTab: isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB,
                activeTsneGroupTab:
                    typeof this.activeTsneGroupTab === "string" && /^tab_tsne_grouped_\d+$/.test(this.activeTsneGroupTab)
                        ? this.activeTsneGroupTab
                        : "tab_tsne_grouped_0",
                cTsneActiveTab: isValidCTsneTab(this.cTsneActiveTab) ? this.cTsneActiveTab : "c_tsne_clusters",
                scatterViewMode: normalizeStageView(this.scatterViewMode),
                settings: sanitizeScalarObject(form, 80),
                weights: {
                    AUROC: isFinite(Number(w.AUROC)) ? Number(w.AUROC) : 1,
                    modularity: isFinite(Number(w.modularity)) ? Number(w.modularity) : 0,
                    silhouette: isFinite(Number(w.silhouette)) ? Number(w.silhouette) : 0,
                },
                selectedColumnKeys: extractColumnKeys(this.selectedColumns, 80),
                excludedColumnKeys: extractColumnKeys(form.excludedColumns, 80),
                groupingVariableKeys: extractColumnKeys(form.groupingVariables, 80),
                colorVariableKeys: extractColumnKeys(form.colorVariables, 80),
                selectedColumnsSIMONKeys: extractColumnKeys(form.selectedColumnsSIMON, 80),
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
            this._saveTimer = setTimeout(function () {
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
            var available = this.availableColumns;
            var hasAvailable = Array.isArray(available) && available.length > 0;

            var nextSettings;
            if (saved && typeof saved === "object" && saved.settings && typeof saved.settings === "object") {
                var mergedInput = Object.assign({}, saved.settings);
                if (saved.weights && typeof saved.weights === "object") {
                    mergedInput.weights = saved.weights;
                }
                nextSettings = hydrateLocalTsneSettings(mergedInput);
            } else {
                var storeSettings = this.$store && this.$store.getters ? this.$store.getters.pandoraEditingTSNESettingsForm : null;
                nextSettings = hydrateLocalTsneSettings(storeSettings);
                // Preserve any already-populated local column selections while filtering against current dataset
                nextSettings.excludedColumns = Array.isArray(this.settingsForm.excludedColumns)
                    ? this.settingsForm.excludedColumns.slice()
                    : [];
                nextSettings.groupingVariables = Array.isArray(this.settingsForm.groupingVariables)
                    ? this.settingsForm.groupingVariables.slice()
                    : [];
                nextSettings.colorVariables = Array.isArray(this.settingsForm.colorVariables)
                    ? this.settingsForm.colorVariables.slice()
                    : [];
                nextSettings.selectedColumnsSIMON = Array.isArray(this.settingsForm.selectedColumnsSIMON)
                    ? this.settingsForm.selectedColumnsSIMON.slice()
                    : [];
            }

            var nextSelectedCols = this.selectedColumns.slice();
            if (saved && typeof saved === "object" && Array.isArray(saved.selectedColumnKeys)) {
                nextSelectedCols = hasAvailable ? resolveColumnsByKeys(saved.selectedColumnKeys, available) : nextSelectedCols;
            } else if (hasAvailable) {
                nextSelectedCols = filterColumnsAgainstAvailable(nextSelectedCols, available);
            }

            if (saved && typeof saved === "object" && Array.isArray(saved.excludedColumnKeys)) {
                nextSettings.excludedColumns = hasAvailable ? resolveColumnsByKeys(saved.excludedColumnKeys, available) : [];
            } else if (hasAvailable) {
                nextSettings.excludedColumns = filterColumnsAgainstAvailable(nextSettings.excludedColumns, available);
            }

            if (saved && typeof saved === "object" && Array.isArray(saved.groupingVariableKeys)) {
                nextSettings.groupingVariables = hasAvailable ? resolveColumnsByKeys(saved.groupingVariableKeys, available) : [];
            } else if (hasAvailable) {
                nextSettings.groupingVariables = filterColumnsAgainstAvailable(nextSettings.groupingVariables, available);
            }

            if (saved && typeof saved === "object" && Array.isArray(saved.colorVariableKeys)) {
                nextSettings.colorVariables = hasAvailable ? resolveColumnsByKeys(saved.colorVariableKeys, available) : [];
            } else if (hasAvailable) {
                nextSettings.colorVariables = filterColumnsAgainstAvailable(nextSettings.colorVariables, available);
            }

            if (saved && typeof saved === "object" && Array.isArray(saved.selectedColumnsSIMONKeys)) {
                nextSettings.selectedColumnsSIMON = hasAvailable ? resolveColumnsByKeys(saved.selectedColumnsSIMONKeys, available) : [];
            } else if (hasAvailable) {
                nextSettings.selectedColumnsSIMON = filterColumnsAgainstAvailable(nextSettings.selectedColumnsSIMON, available);
            }

            var urlSub = this.isOnEditingRoute() && this.$route && this.$route.query ? this.$route.query.sub : null;
            var nextSub = DEFAULT_SUB_TAB;
            if (isValidSubTab(urlSub)) {
                nextSub = urlSub;
            } else if (saved && typeof saved === "object" && isValidSubTab(saved.activeTab)) {
                nextSub = saved.activeTab;
            }

            var nextGroupTab =
                saved && typeof saved === "object" && typeof saved.activeTsneGroupTab === "string" && /^tab_tsne_grouped_\d+$/.test(saved.activeTsneGroupTab)
                    ? saved.activeTsneGroupTab
                    : "tab_tsne_grouped_0";
            var nextCTsneTab =
                saved && typeof saved === "object" && isValidCTsneTab(saved.cTsneActiveTab)
                    ? saved.cTsneActiveTab
                    : "c_tsne_clusters";

            this._suppressSave = true;
            var prevKeys = extractColumnKeys(this.selectedColumns, this.selectedColumns.length).join("\0");
            var nextKeys = extractColumnKeys(nextSelectedCols, nextSelectedCols.length).join("\0");
            if (prevKeys !== nextKeys) {
                this.selectedColumns = nextSelectedCols;
            }
            this.settingsForm = nextSettings;
            this.activeTab = nextSub;
            this.activeTsneGroupTab = nextGroupTab;
            this.cTsneActiveTab = nextCTsneTab;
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
                // Initial hydration from null -> fileId: preserve & filter Vuex/session columns instead of wiping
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
                // Genuine dataset switch (e.g., cyclists.csv -> vast.csv): wipe stale columns cleanly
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
        formatNaPercent(raw) {
            if (typeof raw === "undefined" || raw === null || raw === "") {
                return "0%";
            }
            var num = Number(raw);
            if (!isFinite(num) || num <= 0) {
                return "0%";
            }
            var pct = num <= 1 ? Math.round(num * 100) : Math.round(num);
            if (pct === 0 && num > 0) {
                return "<1%";
            }
            return pct + "%";
        },
        isGroupingOptionDisabled(item) {
            return !item || item.valid_10p !== 1 || Number(item.unique_count) < 2;
        },
        isColorOptionDisabled(item) {
            return !item || item.valid_numeric === 0 || Number(item.unique_count) < 2;
        },
        toggleBottomBar() {
            if (!this.bottomBarOpen && typeof document !== "undefined") {
                if (document.activeElement && typeof document.activeElement.blur === "function") {
                    document.activeElement.blur();
                }
            }
            this.bottomBarOpen = !this.bottomBarOpen;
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
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    var tHeader = [
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.feature"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.remapped"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.unique_values"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.numeric"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.zero_variance"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.unique_10p"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.export_headers.na_percentage")
                    ];
                    var filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];
                    excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), this.getBaseFilename() + "_column_info");
                })
                .catch((err) => {
                    console.error("Failed to export column table:", err);
                    this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.export_table_failed"));
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) => filterVal.map((j) => (v ? v[j] : "")));
        },
        cancelActiveRequest(silent) {
            this._peekSeq += 1;
            this._isFullFetchInFlight = false;
            this._activeLazyPanel = "";
            if (this._cancelSource) {
                var source = this._cancelSource;
                this._cancelSource = null;
                try {
                    source.cancel("USER_CANCELED");
                } catch (e) {
                    // Ignore cancellation errors
                }
                this._reqSeq += 1;
                this._panelEpoch += 1;
                this.loadingPlot = false;
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.request_canceled"),
                        type: "info",
                        duration: 5000,
                        showClose: true,
                    });
                }
            }
        },
        revokeAllPanelRegistries(graceMs) {
            if (!this._panelRegistries) {
                this._panelRegistries = Object.create(null);
                return;
            }
            var keys = Object.keys(this._panelRegistries);
            for (var i = 0; i < keys.length; i++) {
                if (this._panelRegistries[keys[i]] && typeof this._panelRegistries[keys[i]].revokeAll === "function") {
                    this._panelRegistries[keys[i]].revokeAll(graceMs);
                }
            }
            this._panelRegistries = Object.create(null);
        },
        resolveTargetPanel() {
            if (this.activeTab === "tsne_cluster_heatmap_plot_png") {
                return "tsne_cluster_heatmap_plot";
            }
            if (this.activeTab === "tsne_markers") {
                return "tsne_markers";
            }
            if (this.activeTab === "tsne_cluster_plot") {
                if (this.cTsneActiveTab === "c_tsne_clusters" && this.workbenchStageView === "interactive") {
                    return "interactive";
                }
                return "tsne_cluster_plot";
            }
            if (this.workbenchStageView === "interactive") {
                return "interactive";
            }
            return "tsne_plot";
        },
        getCacheUserId() {
            return this.$store && this.$store.getters && typeof this.$store.getters.user_id !== "undefined"
                ? this.$store.getters.user_id
                : "";
        },
        hasRenderedPlots() {
            return Boolean(
                this.hasBaseAnalysis ||
                this.hasInteractiveScatter ||
                (this.plot_data &&
                    ((Array.isArray(this.plot_data.tsne_plot) && this.plot_data.tsne_plot.length > 0) ||
                        this.plot_data.tsne_cluster_plot_url ||
                        this.plot_data.tsne_cluster_heatmap_plot_url ||
                        this.plot_data.cluster_marker_heatmap_url ||
                        (Array.isArray(this.plot_data.markerTable) && this.plot_data.markerTable.length > 0)))
            );
        },
        isMainTsnePlot(plotData) {
            return Boolean(plotData && (plotData.name === "Main plot" || plotData.name === "Main Plot"));
        },
        getTsneDefaultColorBy(plotData, plotIndex) {
            if (!plotData) {
                return "";
            }
            if (Array.isArray(plotData.colorby) && plotData.colorby.length > 0) {
                var activeKey = this.activeTsneColorTabMap && this.activeTsneColorTabMap[plotIndex];
                var idx = parseInt(String(activeKey || "color_0").replace("color_", ""), 10);
                if (isNaN(idx) || idx < 0 || idx >= plotData.colorby.length) {
                    idx = 0;
                }
                if (plotData.colorby[idx] && plotData.colorby[idx].name) {
                    return plotData.colorby[idx].name;
                }
            }
            if (plotData.name && plotData.name !== "Main plot" && plotData.name !== "Main Plot") {
                return plotData.name;
            }
            return "";
        },
        clearPlots() {
            this._renderEpoch += 1;
            this._panelEpoch += 1;
            this.revokeAllPanelRegistries();
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._loadedPanels = Object.create(null);
            this._lastAppliedParams = null;
            this.hasBaseAnalysis = false;
            this.clusterPanelLoaded = false;
            this.plot_data = createEmptyPlotData();
            this.interactiveData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
            this.activeTsneGroupTab = "tab_tsne_grouped_0";
            this.activeTsneColorTabMap = {};
        },
        isTabEnabled() {
            if (this.availableColumns.length >= 1 && this.selectedFileId !== null && this.selectedFileId === this.primaryFileId) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }
            return this.tabEnabled;
        },
        redrawImage(forceRefresh) {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(forceRefresh === true);
            }
        },
        handlePlotRecoveryAction(action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "fix_embedding_params") {
                var patch = action.fixPatch && typeof action.fixPatch === "object" ? action.fixPatch : null;
                var rawSafe =
                    typeof action.value === "number" && isFinite(action.value)
                        ? action.value
                        : patch && typeof patch.perplexity === "number" && isFinite(patch.perplexity)
                        ? patch.perplexity
                        : patch && typeof patch.safeValue === "number" && isFinite(patch.safeValue)
                        ? patch.safeValue
                        : computeSafeEmbeddingParam(this.plotRecoveryContext, this.plotErrorObj);
                var safeVal = Math.max(2, Math.floor(Number(rawSafe) || 5));
                this.settingsForm.autoTune = false;
                this.settingsForm.perplexity = safeVal;
                this.$message.success(
                    this.$t(
                        "views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.recovery_perplexity_applied",
                        { value: safeVal }
                    )
                );
                this.redrawImage(true);
                return;
            }
            if (action.id === "apply_median_impute") {
                var curPre = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
                if (curPre.indexOf("medianImpute") === -1) {
                    curPre.push("medianImpute");
                }
                this.selectedPreProcess = resolvePreProcessSelection(curPre, { sort: true });
                this.$message.success(
                    this.$t(
                        "views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.recovery_preprocess_applied",
                        { method: "medianImpute" }
                    )
                );
                this.redrawImage(true);
                return;
            }
            if (action.id === "apply_nzv") {
                var curPreNzv = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
                if (curPreNzv.indexOf("nzv") === -1) {
                    curPreNzv.push("nzv");
                }
                this.selectedPreProcess = resolvePreProcessSelection(curPreNzv, { sort: true });
                this.$message.success(
                    this.$t(
                        "views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.recovery_preprocess_applied",
                        { method: "nzv" }
                    )
                );
                this.redrawImage(true);
                return;
            }
            if (action.id === "apply_top_variance_cap") {
                var capVal =
                    action.fixPatch && typeof action.fixPatch.capTopFeatures === "number" && action.fixPatch.capTopFeatures >= 2
                        ? Math.floor(action.fixPatch.capTopFeatures)
                        : 200;
                this.settingsForm.cutOffColumnSize = capVal;
                if (Array.isArray(this.selectedColumns) && this.selectedColumns.length > capVal) {
                    this.selectedColumns = this.selectedColumns.slice(0, capVal);
                }
                this.$message.success(
                    this.$t(
                        "views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.recovery_feature_cap_applied",
                        { count: capVal }
                    )
                );
                this.redrawImage(true);
            }
        },
        handleForceRerender() {
            if (this.tabEnabled === true) {
                this.fetchRemoteAnalysis(true);
            }
        },
        downloadClusteredCsv() {
            if (!this.plot_data || !this.plot_data.saveDatasetHash) {
                return;
            }
            downloadSavedObject(this.plot_data.saveDatasetHash, this.getBaseFilename() + "_tsne_clustered");
        },
        analyzeClustersInSimon() {
            if (!this.plot_data || !this.plot_data.saveDatasetHash) {
                return;
            }
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.demo_export_disabled"));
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
            var newFileName = base + "_tsne_clusters_" + ts + ".csv";
            var preProcessSnap = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });

            this.mlActionLoading = true;
            getDatasetTempPath({ objectHash: saveHash })
                .then(function(response) {
                    if (!response || !response.data || response.data.success !== true) {
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.invalid_artifact_response"));
                    }
                    var artifactHash = resolveTempArtifactToken(response.data.message, saveHash);
                    if (!artifactHash) {
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.missing_artifact_hash"));
                    }
                    return uploadTempToWorkspace(artifactHash, newFileName);
                })
                .then(function(uploadResp) {
                    self.mlActionLoading = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.upload_clustered_failed"));
                    }
                    var newFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(newFile);
                    if (!fileRecord) {
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.invalid_file_metadata"));
                    }
                    var formatted = newFile.details && newFile.details.header && newFile.details.header.formatted;
                    var entries = Array.isArray(formatted)
                        ? formatted
                        : (formatted && typeof formatted === "object"
                            ? Object.keys(formatted).map(function(k) {
                                return formatted[k];
                            })
                            : []);
                    var HANDOFF_WIDE_COLUMN_LIMIT = 500;
                    var isWideDataset = entries.length > HANDOFF_WIDE_COLUMN_LIMIT;
                    var outcomeEntry = null;
                    var numericFeatureEntries = [];
                    var nonPredictorEntries = [];
                    for (var fi = 0; fi < entries.length; fi++) {
                        var entry = entries[fi];
                        if (!entry || typeof entry !== "object") {
                            continue;
                        }
                        var origName = String(entry.original || entry.remapped || "");
                        if (origName === "pandora_cluster") {
                            outcomeEntry = {
                                original: origName,
                                remapped: String(entry.remapped || entry.original || ""),
                                position: isFinite(Number(entry.position)) ? Number(entry.position) : fi + 1
                            };
                            if (typeof entry.unique_count === "number" && isFinite(entry.unique_count)) {
                                outcomeEntry.unique_count = entry.unique_count;
                            }
                        } else if (numericOrigSet[origName]) {
                            if (!isWideDataset && numericFeatureEntries.length <= HANDOFF_WIDE_COLUMN_LIMIT) {
                                var featObj = {
                                    original: origName,
                                    remapped: String(entry.remapped || entry.original || ""),
                                    position: isFinite(Number(entry.position)) ? Number(entry.position) : fi + 1
                                };
                                if (typeof entry.unique_count === "number" && isFinite(entry.unique_count)) {
                                    featObj.unique_count = entry.unique_count;
                                }
                                numericFeatureEntries.push(featObj);
                            }
                        } else if (nonPredictorEntries.length <= HANDOFF_WIDE_COLUMN_LIMIT) {
                            nonPredictorEntries.push({
                                original: origName,
                                remapped: String(entry.remapped || entry.original || ""),
                                position: isFinite(Number(entry.position)) ? Number(entry.position) : fi + 1
                            });
                        }
                    }
                    var useAllPredictors =
                        isWideDataset ||
                        numericFeatureEntries.length === 0 ||
                        numericFeatureEntries.length > HANDOFF_WIDE_COLUMN_LIMIT;
                    var handoffPayload = {
                        fileId: fileRecord.id,
                        outcomeMode: "classification",
                        outcome: outcomeEntry,
                        enableAllPredictors: useAllPredictors,
                        preProcess: preProcessSnap,
                        ts: Date.now()
                    };
                    if (!useAllPredictors) {
                        handoffPayload.selectedFeatures = numericFeatureEntries;
                    } else if (nonPredictorEntries.length > 0 && nonPredictorEntries.length <= HANDOFF_WIDE_COLUMN_LIMIT) {
                        handoffPayload.excludeFeatures = nonPredictorEntries;
                    }
                    try {
                        window.sessionStorage.setItem(
                            PENDING_OUTCOME_STORAGE_KEY,
                            JSON.stringify(handoffPayload)
                        );
                    } catch (e) {
                        // Ignore storage errors
                    }
                    self.$message.success(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.created_clustered_dataset", { filename: fileRecord.basename }));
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
        downloadRawData(command) {
            if (!command || !command.downloadHash) {
                return;
            }
            if (command.action === "analyzeSimon") {
                this.analyzeClustersInSimon();
            } else if (command.action === "downloadData") {
                const downloadFilename = this.getBaseFilename() + (command.filenameAddon || "");
                downloadSavedObject(command.downloadHash, downloadFilename).catch(function () {});
            } else if (command.action === "sendToSimon") {
                this.sendToWorkspace(command, "auto");
            } else {
                this.sendToWorkspace(command, "manual");
            }
        },
        makeSvgResolver(key) {
            var self = this;
            return function () {
                var raw = (self._svgStore && key && self._svgStore[key]) || "";
                return makePlotSvgResolver(raw)();
            };
        },
        downloadSvgKey(key, filename) {
            var rawSvg = this._svgStore && this._svgStore[key];
            if (!rawSvg) {
                return;
            }
            var self = this;
            downloadPlotSvgAsset(rawSvg, filename || this.$options.name + "_" + key).then(function (ok) {
                if (!ok && !self._isDestroyed) {
                    self.$message.error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.export_svg_failed"));
                }
            });
        },
        startSIMONAnalysis() {
            const datasetDetails = this.mlSettingsForm.dataset;
            if (!datasetDetails || !datasetDetails.details || !datasetDetails.details.header || !datasetDetails.details.header.formatted) {
                this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.exported_metadata_missing"));
                return;
            }

            const headerEntries = Object.values(datasetDetails.details.header.formatted);
            const outcome_column = headerEntries.filter((x) => x && x.original === "pandora_cluster");

            var selectedRemappedSet = Object.create(null);
            var selectedCount = 0;
            if (Array.isArray(this.mlSettingsForm.selectedColumns)) {
                for (var si = 0; si < this.mlSettingsForm.selectedColumns.length; si++) {
                    var sCol = this.mlSettingsForm.selectedColumns[si];
                    var sKey = sCol && sCol.remapped ? sCol.remapped : sCol;
                    if (sKey) {
                        selectedRemappedSet[String(sKey)] = true;
                        selectedCount += 1;
                    }
                }
            }
            var selectedFeatures = selectedCount > 0
                ? headerEntries.filter(function (x) { return x && selectedRemappedSet[String(x.remapped)]; })
                : [{ original: "All columns", position: -1, remapped: "ALL" }];

            var excludedRemappedSet = Object.create(null);
            var excludedCount = 0;
            if (Array.isArray(this.mlSettingsForm.excludedColumns)) {
                for (var xi = 0; xi < this.mlSettingsForm.excludedColumns.length; xi++) {
                    var xCol = this.mlSettingsForm.excludedColumns[xi];
                    var xKey = xCol && xCol.remapped ? xCol.remapped : xCol;
                    if (xKey) {
                        excludedRemappedSet[String(xKey)] = true;
                        excludedCount += 1;
                    }
                }
            }
            var excludeFeatures = excludedCount > 0
                ? headerEntries.filter(function (x) { return x && excludedRemappedSet[String(x.remapped)]; })
                : [];

            this.$store.dispatch("setPandoraEditingMLSettingsForm", {
                selectedColumns: this.mlSettingsForm.selectedColumns.slice(),
                excludedColumns: this.mlSettingsForm.excludedColumns.slice(),
                dataset: null
            });

            const submitData = {
                selectedFiles: [datasetDetails.id],
                selectedFilesHash: "",
                selectedFeatures: selectedFeatures,
                excludeFeatures: excludeFeatures,
                selectedOutcome: outcome_column,
                selectedPreProcess: resolvePreProcessSelection(this.selectedPreProcess, { sort: true }),
                selectedPartitionSplit: 75,
                modelProcessingTimeLimit: 10,
                selectedFormula: [],
                timeSeriesDate: [],
                selectedClasses: [],
                selectedPackages: [7, 27, 64, 73, 77, 84, 91, 102, 124, 127, 148, 155, 167, 174, 185, 221],
                extraction: false,
                backwardSelection: false,
                autoStartAnalysis: true,
            };

            this.mlActionLoading = true;
            ApiGetSimonPreAnalysisDetails(submitData)
                .then((response) => {
                    if (response && response.data && response.data.success === true) {
                        this.machineLearningDialogVisible = false;
                        this.$message({
                            message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.analysis_started"),
                            type: "success",
                        });
                    } else {
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                        });
                    }
                    this.mlActionLoading = false;
                })
                .catch(() => {
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    this.mlActionLoading = false;
                });
        },
        sendToWorkspace(command, type) {
            var mode = type || "manual";
            const exportedFilename = this.getBaseFilename().toLowerCase() + (command.filenameAddon || "");

            if (mode === "auto") {
                this.mlActionLoading = true;
                getDatasetTempPath({ objectHash: command.downloadHash })
                    .then((response) => {
                        if (!response || !response.data || response.data.success !== true) {
                            throw new Error("Invalid temporary artifact response");
                        }
                        const artifactHash = resolveTempArtifactToken(response.data.message, command.downloadHash);
                        if (!artifactHash) {
                            throw new Error("Missing artifact object hash");
                        }
                        const timestamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
                        const newFileName = exportedFilename + "_" + timestamp + ".csv";

                        return uploadTempToWorkspace(artifactHash, newFileName);
                    })
                    .then((response) => {
                        this.mlActionLoading = false;
                        if (response && response.data && response.data.success === true && response.data.message) {
                            this.$message({
                                message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.data_saved_to_workspace", { filename: response.data.message.display_filename }),
                                type: "success",
                            });
                            this.mlSettingsForm = {
                                selectedColumns: this.mlSettingsForm.selectedColumns.slice(),
                                excludedColumns: this.mlSettingsForm.excludedColumns.slice(),
                                dataset: response.data.message,
                            };
                            this.machineLearningDialogVisible = true;
                        } else {
                            this.$message({
                                message: this.$t("globals.errors.request_general"),
                                type: "error",
                            });
                        }
                    })
                    .catch(() => {
                        this.mlActionLoading = false;
                        this.$message({
                            message: this.$t("globals.errors.request_general"),
                            type: "error",
                        });
                    });
            } else {
                this.$prompt(
                    this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.prompt_file_name_message"),
                    this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.prompt_file_name_title"),
                    {
                        confirmButtonText: this.$t("globals.buttons.ok"),
                        cancelButtonText: this.$t("globals.buttons.cancel"),
                        inputValue: exportedFilename + ".csv",
                    }
                )
                    .then(({ value }) => {
                        this.mlActionLoading = true;
                        return getDatasetTempPath({ objectHash: command.downloadHash })
                            .then((response) => {
                                if (!response || !response.data || response.data.success !== true) {
                                    throw new Error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.invalid_artifact_response"));
                                }
                                const artifactHash = resolveTempArtifactToken(response.data.message, command.downloadHash);
                                if (!artifactHash) {
                                    throw new Error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.missing_artifact_hash"));
                                }
                                return uploadTempToWorkspace(artifactHash, value);
                            })
                            .then((resp) => {
                                this.mlActionLoading = false;
                                if (resp && resp.data && resp.data.success === true) {
                                    this.$message({
                                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.dataset_saved_to_workspace"),
                                        type: "success",
                                    });
                                } else {
                                    this.$message({
                                        message: this.$t("globals.errors.request_general"),
                                        type: "error",
                                    });
                                }
                            })
                            .catch(() => {
                                this.mlActionLoading = false;
                                this.$message({
                                    message: this.$t("globals.errors.request_general"),
                                    type: "error",
                                });
                            });
                    })
                    .catch(() => {
                        this.$message({
                            type: "info",
                            message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.dataset_export_canceled"),
                        });
                    });
            }
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const preProcessList = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;
            settingsForm.clusterSpace = settingsForm.clusterSpace === "high_dim" ? "high_dim" : "embedding_2d";

            // Clamp theta safely to [0, 1] before sending to Rtsne
            settingsForm.theta = Math.max(0, Math.min(1, Number(settingsForm.theta) || 0));
            settingsForm.exaggeration_factor = Math.max(0, Number(settingsForm.exaggeration_factor) || 0);
            settingsForm.autoTune = Boolean(this.settingsForm.autoTune);
            if (settingsForm.autoTune) {
                // Delegate perplexity, exaggeration_factor, and eta to backend auto-tuning while keeping fast theta/max_iter
                settingsForm.perplexity = 0;
                settingsForm.exaggeration_factor = 0;
                settingsForm.eta = 0;
            }

            const colByRemapped = Object.create(null);
            for (var i = 0; i < this.availableColumns.length; i++) {
                var c = this.availableColumns[i];
                if (c && c.remapped) {
                    colByRemapped[c.remapped] = c;
                }
            }

            var currentSelected = this.selectedColumns.slice();
            settingsForm.selectedColumns = currentSelected.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);

            settingsForm.excludedColumns = Array.isArray(this.settingsForm.excludedColumns)
                ? this.settingsForm.excludedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.excludedColumns.indexOf(x) === -1);

            settingsForm.colorVariables = Array.isArray(this.settingsForm.colorVariables)
                ? this.settingsForm.colorVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.colorVariables.length > 0) {
                if (settingsForm.selectedColumns.length > 0) {
                    var addedCols = [];
                    settingsForm.colorVariables.forEach((colorVar) => {
                        if (settingsForm.selectedColumns.indexOf(colorVar) === -1) {
                            var item = colByRemapped[colorVar];
                            if (item) {
                                addedCols.push(item);
                                settingsForm.selectedColumns.push(colorVar);
                                if (!silent) {
                                    this.$message({
                                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.color_var_added", { name: item.original }),
                                        type: "info",
                                    });
                                }
                            }
                        }
                    });
                    if (!silent && addedCols.length > 0) {
                        // Immutable Vuex update (never mutate getter arrays in place!)
                        this.selectedColumns = currentSelected.concat(addedCols);
                    }
                }
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter(
                    (col) => settingsForm.colorVariables.indexOf(col) === -1
                );
            }

            settingsForm.groupingVariables = Array.isArray(this.settingsForm.groupingVariables)
                ? this.settingsForm.groupingVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.groupingVariables.length > 0) {
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.colorVariables = settingsForm.colorVariables.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
            }

            // Grouping variable NA check
            const hasGroupNA = settingsForm.groupingVariables.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasGroupNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.grouping_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            // Resolve effective columns (including auto-selected columns when selectedColumns is empty)
            var effectiveKeys = settingsForm.selectedColumns.slice();
            if (effectiveKeys.length === 0) {
                var cutoff = Math.max(2, Number(settingsForm.cutOffColumnSize) || 50000);
                var sorted = this.availableColumns.slice().sort(function (a, b) {
                    var ua = Number(a.unique_count) || 0;
                    var ub = Number(b.unique_count) || 0;
                    if (ub !== ua) {
                        return ub - ua;
                    }
                    return (Number(a.position) || 0) - (Number(b.position) || 0);
                });
                effectiveKeys = sorted
                    .slice(0, cutoff)
                    .sort(function (a, b) {
                        return (Number(a.position) || 0) - (Number(b.position) || 0);
                    })
                    .map(function (x) { return x.remapped; })
                    .filter(function (k) {
                        return settingsForm.excludedColumns.indexOf(k) === -1 && settingsForm.groupingVariables.indexOf(k) === -1;
                    });
            }
            for (var cvIdx = 0; cvIdx < settingsForm.colorVariables.length; cvIdx++) {
                if (effectiveKeys.indexOf(settingsForm.colorVariables[cvIdx]) === -1) {
                    effectiveKeys.push(settingsForm.colorVariables[cvIdx]);
                }
            }

            const hasFeatureNA = effectiveKeys.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            const allCategorical =
                effectiveKeys.length > 0 &&
                effectiveKeys.every(function (k) {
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
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.feature_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            // Louvain + SIMON validation
            if (settingsForm.clusterType === "Louvain" && settingsForm.pickBestClusterMethod === "SIMON") {
                const simonObjs = Array.isArray(this.settingsForm.selectedColumnsSIMON) ? this.settingsForm.selectedColumnsSIMON.slice() : [];
                settingsForm.selectedColumnsSIMON = simonObjs.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);

                if (settingsForm.selectedColumnsSIMON.length === 0) {
                    if (!silent) {
                        this.$message({
                            message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.simon_columns_required"),
                            type: "error",
                        });
                    }
                    return null;
                }

                if (!silent) {
                    this.mlSettingsForm.selectedColumns = simonObjs;
                    if (this.selectedColumns.length > 0) {
                        this.mlSettingsForm.excludedColumns = this.selectedColumns.slice();
                    }
                }

                if (!this.weightsValid) {
                    if (!silent) {
                        this.$message({
                            message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.messages.simon_weights_invalid"),
                            type: "error",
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
                settings: settingsForm,
            };
        },
        resolveTsneGroupListAsync(rawTsneMap, registry, cancelToken) {
            if (!rawTsneMap || typeof rawTsneMap !== "object") {
                return Promise.resolve({
                    list: Object.freeze([]),
                    svgEntries: Object.create(null),
                    colorTabMap: {},
                    hasMedia: false,
                    stale404: false,
                });
            }
            var groupKeys = Array.isArray(rawTsneMap)
                ? rawTsneMap.map(function (_, idx) { return idx; })
                : Object.keys(rawTsneMap);
            var groupTasks = [];
            for (var gIdx = 0; gIdx < groupKeys.length; gIdx++) {
                (function (gKey, orderIdx) {
                    var sub = rawTsneMap[gKey];
                    if (!sub || typeof sub !== "object") {
                        return;
                    }
                    var groupName = sub.name ? String(sub.name) : String(gKey);
                    var rawMainPng = typeof sub.png !== "undefined" ? sub.png : sub;
                    var rawMainSvg = typeof sub.svg !== "undefined" ? sub.svg : sub;
                    var isMainLazy = Boolean(sub.lazy === true && !isValidPlotPayload(rawMainPng) && !isValidPlotPayload(rawMainSvg));
                    var mainPromise = isMainLazy
                        ? Promise.resolve({ url: "", hasSvg: false, svgHash: "", isRef: false, stale404: false })
                        : resolvePlotMediaSlot(rawMainPng, rawMainSvg, registry, { cancelToken: cancelToken });

                    var colorTasks = [];
                    if (sub.colorby && typeof sub.colorby === "object") {
                        var cKeys = Array.isArray(sub.colorby)
                            ? sub.colorby.map(function (_, idx) { return idx; })
                            : Object.keys(sub.colorby);
                        for (var cIdx = 0; cIdx < cKeys.length; cIdx++) {
                            (function (cKey) {
                                var cSub = sub.colorby[cKey];
                                if (!cSub || typeof cSub !== "object") {
                                    return;
                                }
                                var cName = cSub.name ? String(cSub.name) : String(cKey);
                                var rawCPng = typeof cSub.png !== "undefined" ? cSub.png : cSub;
                                var rawCSvg = typeof cSub.svg !== "undefined" ? cSub.svg : cSub;
                                var isCLazy = Boolean(cSub.lazy === true && !isValidPlotPayload(rawCPng) && !isValidPlotPayload(rawCSvg));
                                if (isCLazy) {
                                    colorTasks.push(
                                        Promise.resolve({
                                            name: cName,
                                            url: "",
                                            hasSvg: false,
                                            svgStoreVal: "",
                                            lazy: true,
                                            stale404: false,
                                        })
                                    );
                                    return;
                                }
                                colorTasks.push(
                                    resolvePlotMediaSlot(rawCPng, rawCSvg, registry, { cancelToken: cancelToken }).then(function (cSlot) {
                                        var cSvgVal = cSlot.isRef ? cSlot.svgHash : cSlot.hasSvg && typeof rawCSvg === "string" ? rawCSvg : "";
                                        return {
                                            name: cName,
                                            url: cSlot.url || "",
                                            hasSvg: Boolean(cSlot.hasSvg),
                                            svgStoreVal: cSvgVal,
                                            lazy: false,
                                            stale404: Boolean(cSlot.stale404),
                                        };
                                    })
                                );
                            })(cKeys[cIdx]);
                        }
                    }

                    groupTasks.push(
                        Promise.all([mainPromise, Promise.all(colorTasks)]).then(function (pair) {
                            var mainSlot = pair[0];
                            var colorRes = pair[1];
                            var mainSvgVal = mainSlot.isRef ? mainSlot.svgHash : mainSlot.hasSvg && typeof rawMainSvg === "string" ? rawMainSvg : "";
                            return {
                                orderIdx: orderIdx,
                                name: groupName,
                                url: mainSlot.url || "",
                                hasSvg: Boolean(mainSlot.hasSvg),
                                svgStoreVal: mainSvgVal,
                                lazy: isMainLazy,
                                stale404: Boolean(mainSlot.stale404),
                                colorItems: colorRes,
                            };
                        })
                    );
                })(groupKeys[gIdx], gIdx);
            }

            return Promise.all(groupTasks).then(function (groups) {
                var normalizedTsne = [];
                var svgEntries = Object.create(null);
                var nextColorTabMap = {};
                var hasMedia = false;
                var anyStale404 = false;

                for (var i = 0; i < groups.length; i++) {
                    var g = groups[i];
                    if (g.stale404) {
                        anyStale404 = true;
                    }
                    var pIdx = normalizedTsne.length;
                    var mainSvgKey = "tsne_plot_" + pIdx;
                    var colorbyList = [];
                    for (var j = 0; j < g.colorItems.length; j++) {
                        var cIt = g.colorItems[j];
                        if (cIt.stale404) {
                            anyStale404 = true;
                        }
                        if (!cIt.lazy && !cIt.url && !cIt.hasSvg) {
                            continue;
                        }
                        var cSvgKey = "tsne_plot_" + pIdx + "_c_" + colorbyList.length;
                        if (cIt.hasSvg && cIt.svgStoreVal) {
                            svgEntries[cSvgKey] = cIt.svgStoreVal;
                        }
                        if (cIt.url) {
                            hasMedia = true;
                        }
                        colorbyList.push(
                            Object.freeze({
                                name: cIt.name,
                                pngUrl: cIt.url,
                                hasSvg: cIt.hasSvg,
                                svgKey: cSvgKey,
                                lazy: cIt.lazy,
                            })
                        );
                    }
                    if (g.lazy || g.url || colorbyList.length > 0) {
                        if (g.hasSvg && g.svgStoreVal) {
                            svgEntries[mainSvgKey] = g.svgStoreVal;
                        }
                        if (g.url) {
                            hasMedia = true;
                        }
                        normalizedTsne.push(
                            Object.freeze({
                                name: g.name,
                                pngUrl: g.url,
                                hasSvg: g.hasSvg,
                                svgKey: mainSvgKey,
                                lazy: g.lazy,
                                colorby: Object.freeze(colorbyList),
                            })
                        );
                        if (colorbyList.length > 0) {
                            nextColorTabMap[pIdx] = "color_0";
                        }
                    }
                }
                return {
                    list: Object.freeze(normalizedTsne),
                    svgEntries: svgEntries,
                    colorTabMap: nextColorTabMap,
                    hasMedia: hasMedia,
                    stale404: anyStale404,
                };
            });
        },
        applyPlotResponse(responseData, cached, cachedAt, cacheKey, isSilentPeek, opts) {
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};
            if (
                !responseData ||
                responseData.success !== true ||
                !responseData.message ||
                typeof responseData.message !== "object"
            ) {
                if (!isSilentPeek) {
                    this.clearPlots();
                    var respErr = extractStructuredError(
                        {
                            response: { data: responseData },
                            message: this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title"),
                        },
                        this.plotRecoveryContext
                    );
                    this.plotErrorObj = respErr;
                    this.plotError = respErr.message || this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return Promise.resolve(false);
            }

            var respData = responseData.message;
            var rawInteractive = respData.interactiveData;
            var frozenInteractive = isValidScatterPayload(rawInteractive)
                ? Object.freeze(Object.assign({}, rawInteractive))
                : null;
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();
            var cancelToken = options.cancelToken || undefined;

            return Promise.all([
                this.resolveTsneGroupListAsync(respData.tsne_plot, nextRegistry, cancelToken),
                resolvePlotMediaSlot(respData.tsne_cluster_plot_png, respData.tsne_cluster_plot, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(respData.cluster_features_means_png, respData.cluster_features_means, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(respData.cluster_features_means_separated_png, respData.cluster_features_means_separated, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(respData.tsne_cluster_heatmap_plot_png, respData.tsne_cluster_heatmap_plot, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(respData.cluster_marker_heatmap_png, respData.cluster_marker_heatmap, nextRegistry, { cancelToken: cancelToken }),
            ]).then(function (res) {
                if (self._isDestroyed || epoch !== self._renderEpoch) {
                    nextRegistry.revokeAll();
                    return false;
                }
                var tsneRes = res[0];
                var clustSlot = res[1];
                var meansSlot = res[2];
                var sepSlot = res[3];
                var heatSlot = res[4];
                var markerHeatSlot = res[5];

                var anyStale404 = Boolean(
                    tsneRes.stale404 ||
                    clustSlot.stale404 ||
                    meansSlot.stale404 ||
                    sepSlot.stale404 ||
                    heatSlot.stale404 ||
                    markerHeatSlot.stale404
                );
                if (anyStale404 && cached && cacheKey) {
                    nextRegistry.revokeAll();
                    deleteCachedPlotResponse(cacheKey).catch(function () {});
                    if (!isSilentPeek && !options.retriedStale404) {
                        self.fetchRemoteAnalysis(true, { retriedStale404: true });
                    }
                    return false;
                }

                var normalizedTsne = tsneRes.list;
                if (normalizedTsne.length === 0 && frozenInteractive) {
                    normalizedTsne = Object.freeze([
                        Object.freeze({
                            name: "Main plot",
                            pngUrl: "",
                            hasSvg: false,
                            svgKey: "tsne_plot_0",
                            lazy: true,
                            colorby: Object.freeze([]),
                        }),
                    ]);
                }

                var markerRows = Array.isArray(respData.markerTable) ? Object.freeze(respData.markerTable.slice()) : Object.freeze([]);
                var markerSummaryObj =
                    respData.markerSummary && typeof respData.markerSummary === "object" && !Array.isArray(respData.markerSummary)
                        ? Object.freeze(Object.assign({}, respData.markerSummary))
                        : null;
                var hasMarkersPayload = markerRows.length > 0 || Boolean(markerHeatSlot.url);

                if (
                    normalizedTsne.length === 0 &&
                    !clustSlot.url &&
                    !heatSlot.url &&
                    !markerHeatSlot.url &&
                    !frozenInteractive &&
                    markerRows.length === 0
                ) {
                    nextRegistry.revokeAll();
                    if (!isSilentPeek) {
                        self.clearPlots();
                        var emptyRespErr = extractStructuredError(
                            {
                                response: { data: responseData },
                                message: self.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title"),
                            },
                            self.plotRecoveryContext
                        );
                        self.plotErrorObj = emptyRespErr;
                        self.plotError = emptyRespErr.message || self.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                        self.$message({
                            message: self.plotError,
                            type: "error",
                        });
                    }
                    return false;
                }

                self.revokeAllPanelRegistries(450);
                if (self._blobRegistry) {
                    self._blobRegistry.revokeAll(450);
                }
                self._blobRegistry = nextRegistry;

                var nextSvgStore = Object.create(null);
                var tsneSvgKeys = Object.keys(tsneRes.svgEntries);
                for (var sIdx = 0; sIdx < tsneSvgKeys.length; sIdx++) {
                    nextSvgStore[tsneSvgKeys[sIdx]] = tsneRes.svgEntries[tsneSvgKeys[sIdx]];
                }
                var storeSingleSvg = function (slotKey, slot, rawSvg) {
                    if (!slot.hasSvg) {
                        return;
                    }
                    var val = slot.isRef ? slot.svgHash : typeof rawSvg === "string" ? rawSvg : "";
                    if (val) {
                        nextSvgStore[slotKey] = val;
                    }
                };
                storeSingleSvg("tsne_cluster_plot", clustSlot, respData.tsne_cluster_plot);
                storeSingleSvg("cluster_features_means", meansSlot, respData.cluster_features_means);
                storeSingleSvg("cluster_features_means_separated", sepSlot, respData.cluster_features_means_separated);
                storeSingleSvg("tsne_cluster_heatmap_plot", heatSlot, respData.tsne_cluster_heatmap_plot);
                storeSingleSvg("cluster_marker_heatmap", markerHeatSlot, respData.cluster_marker_heatmap);
                self._svgStore = nextSvgStore;

                var validScalar = function (v) {
                    return typeof v !== "undefined" && v !== null && v !== false && v !== "NA" && !(typeof v === "object" && Object.keys(v).length === 0)
                        ? v
                        : false;
                };

                var nextLoaded = Object.create(null);
                nextLoaded.interactive = true;
                if (tsneRes.hasMedia) {
                    nextLoaded.tsne_plot = true;
                }
                if (clustSlot.url || meansSlot.url || sepSlot.url) {
                    nextLoaded.tsne_cluster_plot = true;
                }
                if (markerHeatSlot.url) {
                    nextLoaded.tsne_markers = true;
                }
                if (heatSlot.url) {
                    nextLoaded.tsne_cluster_heatmap_plot = true;
                }
                if (options.requestedPanel && options.requestedPanel !== "all") {
                    nextLoaded[options.requestedPanel] = true;
                }
                self._loadedPanels = nextLoaded;
                self.clusterPanelLoaded = Boolean(nextLoaded.tsne_cluster_plot);
                self.hasBaseAnalysis = true;
                if (options.baseParams) {
                    self._lastAppliedParams = options.baseParams;
                }

                self.plot_data = Object.freeze({
                    tsne_plot: normalizedTsne,
                    tsne_cluster_plot_url: clustSlot.url || "",
                    tsne_cluster_plot_has_svg: Boolean(clustSlot.hasSvg),
                    cluster_features_means_url: meansSlot.url || "",
                    cluster_features_means_has_svg: Boolean(meansSlot.hasSvg),
                    cluster_features_means_separated_url: sepSlot.url || "",
                    cluster_features_means_separated_has_svg: Boolean(sepSlot.hasSvg),
                    tsne_cluster_heatmap_plot_url: heatSlot.url || "",
                    tsne_cluster_heatmap_plot_has_svg: Boolean(heatSlot.hasSvg),
                    cluster_marker_heatmap_url: markerHeatSlot.url || "",
                    cluster_marker_heatmap_has_svg: Boolean(markerHeatSlot.hasSvg),
                    markerTable: markerRows,
                    markerSummary: markerSummaryObj,
                    avg_silhouette_score: validScalar(respData.avg_silhouette_score),
                    modularity: validScalar(respData.modularity),
                    num_clusters: validScalar(respData.num_clusters),
                    clusterSpace: validScalar(respData.clusterSpace),
                    clusteringMethod: validScalar(respData.clusteringMethod),
                    tsne_perplexity: validScalar(respData.tsne_perplexity),
                    tsne_exaggeration_factor: validScalar(respData.tsne_exaggeration_factor),
                    tsne_max_iter: validScalar(respData.tsne_max_iter),
                    tsne_theta: validScalar(respData.tsne_theta),
                    tsne_eta: validScalar(respData.tsne_eta),
                    saveObjectHash: isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                        ? respData.saveObjectHash
                        : false,
                    saveDatasetHash: isValidPlotPayload(respData.saveDatasetHash) && typeof respData.saveDatasetHash === "string"
                        ? respData.saveDatasetHash
                        : false,
                    saveMarkerTableHash: isValidPlotPayload(respData.saveMarkerTableHash) && typeof respData.saveMarkerTableHash === "string"
                        ? respData.saveMarkerTableHash
                        : false,
                });
                self.interactiveData = frozenInteractive;
                self.isPlotCached = Boolean(cached);
                self.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
                self._activePlotKey = cacheKey || "";
                self.plotError = "";
                self.plotErrorObj = null;
                self.activeTsneColorTabMap = tsneRes.colorTabMap;

                if (normalizedTsne.length > 0) {
                    var curGrpIdx = parseInt(String(self.activeTsneGroupTab || "").replace("tab_tsne_grouped_", ""), 10);
                    if (isNaN(curGrpIdx) || curGrpIdx < 0 || curGrpIdx >= normalizedTsne.length) {
                        self.activeTsneGroupTab = "tab_tsne_grouped_0";
                    }
                }

                if (
                    self.clusterPanelLoaded &&
                    ((self.cTsneActiveTab === "c_tsne_features" && !meansSlot.url) ||
                        (self.cTsneActiveTab === "c_tsne_fold_change" && !sepSlot.url))
                ) {
                    self.cTsneActiveTab = "c_tsne_clusters";
                }

                var hasClust = Boolean(clustSlot.url || frozenInteractive || (toFiniteNumber(respData.num_clusters) || 0) > 0);
                var hasActivePlot =
                    (self.activeTab === "tsne_plot" && normalizedTsne.length > 0) ||
                    (self.activeTab === "tsne_cluster_plot" && hasClust) ||
                    (self.activeTab === "tsne_markers" && (hasMarkersPayload || hasClust)) ||
                    (self.activeTab === "tsne_cluster_heatmap_plot_png" && (Boolean(heatSlot.url) || hasClust));
                if (!hasActivePlot) {
                    self.activeTab = normalizedTsne.length > 0
                        ? "tsne_plot"
                        : hasClust
                        ? "tsne_cluster_plot"
                        : hasMarkersPayload
                        ? "tsne_markers"
                        : "tsne_cluster_heatmap_plot_png";
                }
                return true;
            });
        },
        mergePanelResponse(panelName, responseData, cached, cacheKey, baseEpoch, panelEpoch, opts) {
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};
            if (
                !responseData ||
                responseData.success !== true ||
                !responseData.message ||
                typeof responseData.message !== "object"
            ) {
                return Promise.resolve(false);
            }
            var respData = responseData.message;
            var panelRegistry = createBlobRegistry();
            var cancelToken = options.cancelToken || undefined;

            var resolvePromise;
            if (panelName === "tsne_plot") {
                resolvePromise = this.resolveTsneGroupListAsync(respData.tsne_plot, panelRegistry, cancelToken).then(function (tsneRes) {
                    return { kind: "tsne_plot", tsneRes: tsneRes, stale404: tsneRes.stale404 };
                });
            } else if (panelName === "tsne_cluster_plot") {
                resolvePromise = Promise.all([
                    resolvePlotMediaSlot(respData.tsne_cluster_plot_png, respData.tsne_cluster_plot, panelRegistry, { cancelToken: cancelToken }),
                    resolvePlotMediaSlot(respData.cluster_features_means_png, respData.cluster_features_means, panelRegistry, { cancelToken: cancelToken }),
                    resolvePlotMediaSlot(respData.cluster_features_means_separated_png, respData.cluster_features_means_separated, panelRegistry, { cancelToken: cancelToken }),
                ]).then(function (slots) {
                    return {
                        kind: "tsne_cluster_plot",
                        clustSlot: slots[0],
                        meansSlot: slots[1],
                        sepSlot: slots[2],
                        stale404: Boolean(slots[0].stale404 || slots[1].stale404 || slots[2].stale404),
                    };
                });
            } else if (panelName === "tsne_markers") {
                resolvePromise = resolvePlotMediaSlot(respData.cluster_marker_heatmap_png, respData.cluster_marker_heatmap, panelRegistry, { cancelToken: cancelToken }).then(function (slot) {
                    return { kind: "tsne_markers", markerHeatSlot: slot, stale404: Boolean(slot.stale404) };
                });
            } else {
                resolvePromise = resolvePlotMediaSlot(respData.tsne_cluster_heatmap_plot_png, respData.tsne_cluster_heatmap_plot, panelRegistry, { cancelToken: cancelToken }).then(function (slot) {
                    return { kind: "tsne_cluster_heatmap_plot", heatSlot: slot, stale404: Boolean(slot.stale404) };
                });
            }

            return resolvePromise.then(function (payload) {
                if (self._isDestroyed || baseEpoch !== self._renderEpoch || panelEpoch !== self._panelEpoch) {
                    panelRegistry.revokeAll();
                    return false;
                }
                if (payload.stale404 && cached && cacheKey) {
                    panelRegistry.revokeAll();
                    deleteCachedPlotResponse(cacheKey).catch(function () {});
                    if (!options.retriedStale404) {
                        self.fetchLazyPanel(panelName, true, { retriedStale404: true });
                    }
                    return false;
                }

                if (self._panelRegistries[panelName] && typeof self._panelRegistries[panelName].revokeAll === "function") {
                    self._panelRegistries[panelName].revokeAll(450);
                }
                self._panelRegistries[panelName] = panelRegistry;

                var merged = Object.assign({}, self.plot_data);
                var storeOne = function (key, slot, rawSvg) {
                    if (slot.hasSvg) {
                        var val = slot.isRef ? slot.svgHash : typeof rawSvg === "string" ? rawSvg : "";
                        if (val) {
                            self._svgStore[key] = val;
                        }
                    } else {
                        delete self._svgStore[key];
                    }
                };

                if (payload.kind === "tsne_plot") {
                    if (payload.tsneRes.list.length > 0) {
                        merged.tsne_plot = payload.tsneRes.list;
                    }
                    var skeys = Object.keys(payload.tsneRes.svgEntries);
                    for (var s = 0; s < skeys.length; s++) {
                        self._svgStore[skeys[s]] = payload.tsneRes.svgEntries[skeys[s]];
                    }
                    var nextColorMap = Object.assign({}, payload.tsneRes.colorTabMap, self.activeTsneColorTabMap || {});
                    self.activeTsneColorTabMap = nextColorMap;
                } else if (payload.kind === "tsne_cluster_plot") {
                    merged.tsne_cluster_plot_url = payload.clustSlot.url || "";
                    merged.tsne_cluster_plot_has_svg = Boolean(payload.clustSlot.hasSvg);
                    merged.cluster_features_means_url = payload.meansSlot.url || "";
                    merged.cluster_features_means_has_svg = Boolean(payload.meansSlot.hasSvg);
                    merged.cluster_features_means_separated_url = payload.sepSlot.url || "";
                    merged.cluster_features_means_separated_has_svg = Boolean(payload.sepSlot.hasSvg);
                    storeOne("tsne_cluster_plot", payload.clustSlot, respData.tsne_cluster_plot);
                    storeOne("cluster_features_means", payload.meansSlot, respData.cluster_features_means);
                    storeOne("cluster_features_means_separated", payload.sepSlot, respData.cluster_features_means_separated);
                    self.clusterPanelLoaded = true;
                } else if (payload.kind === "tsne_markers") {
                    merged.cluster_marker_heatmap_url = payload.markerHeatSlot.url || "";
                    merged.cluster_marker_heatmap_has_svg = Boolean(payload.markerHeatSlot.hasSvg);
                    storeOne("cluster_marker_heatmap", payload.markerHeatSlot, respData.cluster_marker_heatmap);
                    if (Array.isArray(respData.markerTable) && respData.markerTable.length > 0) {
                        merged.markerTable = Object.freeze(respData.markerTable.slice());
                    }
                    if (respData.markerSummary && typeof respData.markerSummary === "object" && !Array.isArray(respData.markerSummary)) {
                        merged.markerSummary = Object.freeze(Object.assign({}, respData.markerSummary));
                    }
                    if (!merged.saveMarkerTableHash && isValidPlotPayload(respData.saveMarkerTableHash) && typeof respData.saveMarkerTableHash === "string") {
                        merged.saveMarkerTableHash = respData.saveMarkerTableHash;
                    }
                } else if (payload.kind === "tsne_cluster_heatmap_plot") {
                    merged.tsne_cluster_heatmap_plot_url = payload.heatSlot.url || "";
                    merged.tsne_cluster_heatmap_plot_has_svg = Boolean(payload.heatSlot.hasSvg);
                    storeOne("tsne_cluster_heatmap_plot", payload.heatSlot, respData.tsne_cluster_heatmap_plot);
                }

                if (!merged.saveObjectHash && isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string") {
                    merged.saveObjectHash = respData.saveObjectHash;
                }
                if (!merged.saveDatasetHash && isValidPlotPayload(respData.saveDatasetHash) && typeof respData.saveDatasetHash === "string") {
                    merged.saveDatasetHash = respData.saveDatasetHash;
                }

                self._loadedPanels[panelName] = true;
                self.plot_data = Object.freeze(merged);
                self.plotError = "";
                self.plotErrorObj = null;
                return true;
            });
        },
        ensureActivePanelLoaded() {
            if (this._isDestroyed || !this.hasBaseAnalysis || !this._lastAppliedParams || this._isFullFetchInFlight) {
                return;
            }
            var targetPanel = this.resolveTargetPanel();
            if (!targetPanel || targetPanel === "interactive") {
                return;
            }
            if (this._loadedPanels && this._loadedPanels[targetPanel]) {
                return;
            }
            if (this._activeLazyPanel === targetPanel && this.loadingPlot) {
                return;
            }
            this.fetchLazyPanel(targetPanel, false);
        },
        fetchLazyPanel(panelName, forceRefresh, opts) {
            if (!panelName || panelName === "interactive" || !this._lastAppliedParams || this._isDestroyed) {
                return;
            }
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};
            var baseParams = this._lastAppliedParams;
            var queryParams = {
                selectedFileID: baseParams.selectedFileID,
                settings: Object.assign({}, baseParams.settings, { panel: panelName }),
            };
            var userId = this.getCacheUserId();
            var cacheKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, queryParams);
            var shouldForceRefresh = forceRefresh === true;
            var effectiveParams = shouldForceRefresh
                ? {
                      selectedFileID: queryParams.selectedFileID,
                      settings: Object.assign({}, queryParams.settings, { forceRefresh: true }),
                  }
                : queryParams;

            if (this._cancelSource && !this._isFullFetchInFlight) {
                var prevSource = this._cancelSource;
                this._cancelSource = null;
                try {
                    prevSource.cancel("SUPERSEDED_PANEL");
                } catch (e) {
                    // Ignore
                }
            }
            var baseEpoch = this._renderEpoch;
            var panelEpoch = ++this._panelEpoch;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this._activeLazyPanel = panelName;
            this.loadingPlot = true;
            this.plotError = "";
            this.plotErrorObj = null;

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                function () {
                    return fetchTsnePlot(effectiveParams, { cancelToken: source.token });
                },
                { forceRefresh: shouldForceRefresh, userId: userId }
            )
                .then(function (cacheResult) {
                    if (self._isDestroyed || baseEpoch !== self._renderEpoch || panelEpoch !== self._panelEpoch) {
                        return;
                    }
                    self._cancelSource = null;
                    self._activeLazyPanel = "";
                    var response = cacheResult && cacheResult.response ? cacheResult.response : null;
                    var responseData = response && response.data ? response.data : null;
                    var isCached = Boolean(cacheResult && cacheResult.cached === true);
                    return self
                        .mergePanelResponse(panelName, responseData, isCached, cacheKey, baseEpoch, panelEpoch, {
                            cancelToken: source.token,
                            retriedStale404: Boolean(options.retriedStale404),
                        })
                        .then(function () {
                            if (!self._isDestroyed && panelEpoch === self._panelEpoch && !self._isFullFetchInFlight) {
                                self.loadingPlot = false;
                            }
                        });
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        if (panelEpoch === self._panelEpoch && !self._isFullFetchInFlight) {
                            self._cancelSource = null;
                            self._activeLazyPanel = "";
                            self.loadingPlot = false;
                        }
                        return;
                    }
                    if (self._isDestroyed || baseEpoch !== self._renderEpoch || panelEpoch !== self._panelEpoch) {
                        return;
                    }
                    self._cancelSource = null;
                    self._activeLazyPanel = "";
                    var lazyErrObj = extractStructuredError(error, self.plotRecoveryContext);
                    self.plotErrorObj = lazyErrObj;
                    self.plotError = lazyErrObj.message || (error && error.message) || self.$t("globals.errors.request_general");
                    self.$message({
                        message: self.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                    self.loadingPlot = false;
                });
        },
        tryRestoreCachedPlot() {
            if (this._isDestroyed || this.loadingPlot || !this.tabEnabled || this.primaryFileId === null) {
                return;
            }
            var baseParams = this.buildQueryParams(true);
            if (!baseParams) {
                return;
            }
            var self = this;
            var targetPanel = this.resolveTargetPanel();
            var targetFileId = this.primaryFileId;
            var reqSeqAtStart = this._reqSeq;
            var peekSeq = ++this._peekSeq;
            var userId = this.getCacheUserId();
            var candidatePanels = [targetPanel];
            if (candidatePanels.indexOf("interactive") === -1) {
                candidatePanels.push("interactive");
            }
            var candidateParams = [];
            for (var cIdx = 0; cIdx < candidatePanels.length; cIdx++) {
                candidateParams.push({
                    panel: candidatePanels[cIdx],
                    params: {
                        selectedFileID: baseParams.selectedFileID,
                        settings: Object.assign({}, baseParams.settings, { panel: candidatePanels[cIdx] }),
                    },
                });
            }
            candidateParams.push({ panel: "all", params: baseParams });

            var primaryKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, candidateParams[0].params);
            if (primaryKey && primaryKey === this._activePlotKey && this.hasRenderedPlots()) {
                return;
            }

            var tryCandidate = function (idx) {
                if (idx >= candidateParams.length) {
                    return Promise.resolve();
                }
                var cand = candidateParams[idx];
                var cKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, cand.params);
                return getCachedPlotResponse(cKey).then(function (entry) {
                    if (
                        self._isDestroyed ||
                        self.loadingPlot ||
                        peekSeq !== self._peekSeq ||
                        reqSeqAtStart !== self._reqSeq ||
                        String(self.primaryFileId) !== String(targetFileId)
                    ) {
                        return;
                    }
                    if (entry && entry.data) {
                        return self.applyPlotResponse(entry.data, true, entry.cachedAt, cKey, true, {
                            requestedPanel: cand.panel,
                            baseParams: baseParams,
                        });
                    }
                    return tryCandidate(idx + 1);
                });
            };

            tryCandidate(0).catch(function () {
                // Silent miss — leave empty state untouched
            });
        },
        fetchRemoteAnalysis(forceRefresh, opts) {
            var baseParams = this.buildQueryParams(false);
            if (!baseParams) {
                return;
            }
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};
            var targetPanel = this.resolveTargetPanel();
            var queryParams = {
                selectedFileID: baseParams.selectedFileID,
                settings: Object.assign({}, baseParams.settings, { panel: targetPanel }),
            };

            var userId = this.getCacheUserId();
            var cacheKey = buildPlotCacheKey(userId, PLOT_CACHE_ENDPOINT, queryParams);
            var explicitForce = forceRefresh === true;
            var isReclickOnDisplayedCached = Boolean(
                !explicitForce &&
                this.isPlotCached &&
                this.hasRenderedPlots() &&
                cacheKey &&
                cacheKey === this._activePlotKey
            );
            var shouldForceRefresh = explicitForce || isReclickOnDisplayedCached;
            var effectiveParams = shouldForceRefresh
                ? {
                      selectedFileID: queryParams.selectedFileID,
                      settings: Object.assign({}, queryParams.settings, { forceRefresh: true }),
                  }
                : queryParams;

            this.cancelActiveRequest(true);
            var reqSeq = ++this._reqSeq;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this._isFullFetchInFlight = true;
            this._loadedPanels = Object.create(null);

            this.loadingPlot = true;
            this.plotError = "";
            this.plotErrorObj = null;

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                function () {
                    return fetchTsnePlot(effectiveParams, { cancelToken: source.token });
                },
                { forceRefresh: shouldForceRefresh, userId: userId }
            )
                .then(function (cacheResult) {
                    if (reqSeq !== self._reqSeq || self._isDestroyed) {
                        return;
                    }
                    self._cancelSource = null;
                    self._isFullFetchInFlight = false;

                    var response = cacheResult && cacheResult.response ? cacheResult.response : null;
                    var responseData = response && response.data ? response.data : null;
                    var isCached = Boolean(cacheResult && cacheResult.cached === true);
                    var cachedAt = cacheResult && typeof cacheResult.cachedAt === "number" ? cacheResult.cachedAt : 0;
                    return self
                        .applyPlotResponse(responseData, isCached, cachedAt, cacheKey, false, {
                            cancelToken: source.token,
                            requestedPanel: targetPanel,
                            baseParams: baseParams,
                            retriedStale404: Boolean(options.retriedStale404),
                        })
                        .then(function () {
                            if (!self._isDestroyed && reqSeq === self._reqSeq && !self._isFullFetchInFlight) {
                                self.loadingPlot = false;
                                self.ensureActivePanelLoaded();
                            }
                        });
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        if (reqSeq === self._reqSeq) {
                            self._cancelSource = null;
                            self._isFullFetchInFlight = false;
                            self.loadingPlot = false;
                        }
                        return;
                    }
                    if (reqSeq !== self._reqSeq || self._isDestroyed) {
                        return;
                    }
                    self._cancelSource = null;
                    self._isFullFetchInFlight = false;
                    self.clearPlots();
                    var remoteErrObj = extractStructuredError(error, self.plotRecoveryContext);
                    self.plotErrorObj = remoteErrObj;
                    self.plotError = remoteErrObj.message || (error && error.message) || self.$t("globals.errors.request_general");
                    self.$message({
                        message: self.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                    self.loadingPlot = false;
                });
        },
        resetSettings() {
            this.clearSaveTimer();
            this._suppressSave = true;
            const defaults = createDefaultTsneSettings();
            this.settingsForm = defaults;
            this.selectedColumns = [];
            this.bottomBarOpen = false;
            if (this._debouncedSaveSettings && this._debouncedSaveSettings.clear) {
                this._debouncedSaveSettings.clear();
            }
            this.$store.dispatch("setPandoraEditingTSNESettingsForm", cloneTsneSettingsForStore(defaults));
            var scope = this.getSessionScope(this._lastFileId !== null ? this._lastFileId : this.selectedFileId);
            if (scope) {
                removeSessionState(scope);
            }
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        resetVariables() {
            this.bottomBarOpen = false;
            this.machineLearningDialogVisible = false;
            this.activeTab = DEFAULT_SUB_TAB;
            this.cTsneActiveTab = "c_tsne_clusters";
            this.scatterViewMode = "interactive";
            this.plotError = "";
            this.plotErrorObj = null;
            this.selectedColumns = [];
            this.settingsForm.excludedColumns = [];
            this.settingsForm.groupingVariables = [];
            this.settingsForm.colorVariables = [];
            this.settingsForm.selectedColumnsSIMON = [];
            this.settingsForm.datasetAnalysisSortColumn = "pandora_cluster";
            this.settingsForm.anyNAValues = false;
            this.settingsForm.categoricalVariables = false;
            this.mlSettingsForm = {
                selectedColumns: [],
                excludedColumns: [],
                dataset: null,
            };
            this.clearPlots();
        },
    },
    watch: {
        activeTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.syncSubTabToUrl();
            this.ensureActivePanelLoaded();
        },
        activeTsneGroupTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
        },
        cTsneActiveTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.ensureActivePanelLoaded();
        },
        scatterViewMode: function() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.ensureActivePanelLoaded();
        },
        selectedColumns() {
            this.scheduleSaveTabState();
        },
        settingsForm: {
            handler(newVal) {
                if (!this._suppressSave && this._debouncedSaveSettings && newVal) {
                    this._debouncedSaveSettings(cloneTsneSettingsForStore(newVal));
                }
                this.scheduleSaveTabState();
            },
            deep: true,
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
        datasetAnalysisSortColumnOptions(opts) {
            if (!Array.isArray(opts) || opts.length === 0) {
                return;
            }
            var current = this.settingsForm.datasetAnalysisSortColumn;
            var exists = opts.some(function (o) {
                return o.id === current;
            });
            if (!exists) {
                this.settingsForm.datasetAnalysisSortColumn = opts[0].id;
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
        },
    },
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

    .el-button {
        margin-left: 0;
        padding: 3px 6px;
    }

    .el-button.is-circle {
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

.autotune-hint {
    margin: -2px 0 8px;
    padding: 6px 8px;
    border-radius: 4px;
    background: #f0f7ff;
    border: 1px solid #cce2ff;
    font-size: 11.5px;
    line-height: 1.4;
    color: #2c5282;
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

.tab_intro_text_tsne {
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

@media only screen and (max-width: 767px) {
    .cluster-header-actions {
        margin-left: 0;
        width: 100%;
    }
}

.tsne-side-col {
    margin-bottom: 12px;
}

.tsne-stats-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 6px;
    margin: 10px 0;
}

.tsne-tag {
    margin: 0;
}

.ml-dialog-note {
    margin-top: 8px;
    font-size: 12.5px;
    color: #606266;

    code {
        font-family: monospace;
        background: #f3f4f6;
        padding: 1px 4px;
        border-radius: 3px;
    }
}

.drawer-cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 12px;
    padding: 0 16px 20px;
}

.drawer-card-header {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.preprocess-option-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    max-width: 100%;

    .preprocess-option-key {
        color: #8492a6;
        font-size: 13px;
        flex-shrink: 0;
    }

    .preprocess-option-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: right;
    }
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
<style rel="stylesheet/scss" lang="scss">
.pandora-column-details-drawer {
    .el-drawer__header {
        margin-bottom: 12px;
        padding: 14px 16px 10px;
        border-bottom: 1px solid #ebeef5;
        font-size: 15px;
        font-weight: 600;
        color: #2c2e3e;
    }

    .el-drawer__body {
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
    }
}
</style>
