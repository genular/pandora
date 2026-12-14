<template>
    <div class="editing-clustering-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('globals.alerts.feature_unavailable_title')"
                    :description="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.alert.function_disabled.description')"
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <discovery-smart-guide
            v-if="tabEnabled !== false"
            mode="clustering"
            :columns="availableColumns"
            :summary="selectedFileDetails ? selectedFileDetails.summary : null"
            :selected-features="settingsForm.selectedRows"
            :selected-groups="settingsForm.selectedColumns"
            :current-pre-process="selectedPreProcess"
            @toggle-feature="onGuideToggleRow"
            @toggle-group="onGuideToggleAnnotation"
            @apply-feature-preset="onGuideApplyPreset"
            @apply-preprocess="onGuideApplyPreProcess"
            @apply-starter="onGuideApplyStarter"
        />
        <el-row v-if="tabEnabled !== false" :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.sections.column_selection')" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.description')" />
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.export_column_metadata')">
                                            <el-button
                                                size="mini"
                                                type="success"
                                                plain
                                                circle
                                                icon="el-icon-download"
                                                :aria-label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.export_column_metadata')"
                                                v-waves
                                                @click="downloadTable"
                                            ></el-button>
                                        </help-tooltip>
                                    </span>
                                </div>
                                <column-select
                                    v-model="settingsForm.selectedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isAnnotationColumnDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rows.title") }}</span>
                                </div>
                                <column-select
                                    v-model="settingsForm.selectedRows"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isRowColumnDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rows.placeholder')"
                                />
                            </el-form-item>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_columns.title") }}</span>
                                            <el-tooltip placement="top">
                                                <div slot="content">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_columns.description") }}
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="1" :min="1" :max="15"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_rows.title") }}</span>
                                            <el-tooltip placement="top">
                                                <div slot="content">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.first_n_rows.description") }}
                                                </div>
                                                <i class="el-icon-question"></i>
                                            </el-tooltip>
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.cutOffRowSize" :step="10" :min="2" :max="10000"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Preprocessing -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.sections.preprocessing')" name="preprocessingOptions">
                            <preprocess-controls
                                v-model="selectedPreProcess"
                                :has-na="datasetHasNa"
                                :tooltip-text="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.preprocess_tooltip')"
                            />

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.remove_na.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.remove_na.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>
                        </el-collapse-item>

                        <!-- Clustering Settings -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.sections.clustering_settings')" name="clusteringSettings">
                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.label')">
                                        <el-select size="small" v-model="settingsForm.scale" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.select_placeholder')">
                                            <el-option
                                                v-for="item in settingOptions.scale"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustDistance"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustDistance"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_distance.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustLinkage"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustLinkage"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.clust_method.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.label')">
                                        <el-select
                                            size="small"
                                            v-model="settingsForm.clustOrdering"
                                            :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.placeholder')"
                                        >
                                            <el-option
                                                v-for="item in settingOptions.clustOrdering"
                                                :key="item.id"
                                                :label="$t(['views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.options.', item.id].join(''))"
                                                :value="item.id"
                                            >
                                                <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.tree_ordering.options." + item.id) }}</span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-collapse-item>

                        <!-- Grouping -->
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.sections.grouping')" name="displayOptions">
                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.grouped_display.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.grouped_display.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.datasetAnalysisGrouped"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.grouped_column_label')" v-if="settingsForm.datasetAnalysisGrouped">
                                <column-select
                                    v-model="settingsForm.datasetAnalysisGroupedColumn"
                                    :columns="availableColumns"
                                    :multiple="false"
                                    :emit-object="true"
                                    :collapse-tags="false"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.columns.placeholder')"
                                />
                            </el-form-item>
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
                            <el-button type="danger" size="small" plain round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            {{ $t("globals.buttons.cancel") }}
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19">
                <discovery-workbench-shell
                    ref="workbenchShell"
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.workbench.title')"
                    :kpi-cards="clusteringKpiCards"
                    :stage-view.sync="stageView"
                    :show-stage-toggle="true"
                    :interactive-disabled="!hasClusteringInteractive"
                    :allow-split="true"
                    :style-button-label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.workbench.style_button')"
                    :style-drawer-title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.workbench.style_drawer_title')"
                >
                    <div v-if="hasRenderedPlots() && !hasClusteringInteractive && !isClusteringTruncated" slot="bar-actions" class="dwb-bar-actions-inline">
                        <el-button
                            size="mini"
                            type="warning"
                            plain
                            icon="el-icon-refresh"
                            :loading="loadingPlot"
                            @click="handleForceRerender"
                        >
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.refresh_interactive") }}
                        </el-button>
                    </div>

                    <el-alert
                        v-if="isClusteringTruncated"
                        slot="notice"
                        type="info"
                        show-icon
                        :closable="false"
                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.notices.interactive_limit_title')"
                        :description="interactiveData.interactiveLimitReason || $t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.notices.interactive_limit_description')"
                    ></el-alert>

                    <el-form slot="style-drawer" :model="settingsForm" size="small" label-position="top" class="dwb-drawer-form">
                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.display.label')">
                            <el-checkbox-group class="dwb-checkbox-group" v-model="settingsForm.displayOptions" size="small">
                                <el-checkbox v-for="item in settingOptions.displayOptions" :key="item.id" :label="item.id">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.display.options." + item.id) }}
                                </el-checkbox>
                            </el-checkbox-group>
                        </el-form-item>

                        <el-row :gutter="12">
                            <el-col :span="12">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.plot_width')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.plotWidth"
                                        :min="settingOptions.plotWidth.min"
                                        :max="settingOptions.plotWidth.max"
                                        :step="settingOptions.plotWidth.step"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.plot_ratio')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.plotRatio"
                                        :min="settingOptions.plotRatio.min"
                                        :max="settingOptions.plotRatio.max"
                                        :step="settingOptions.plotRatio.step"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.font_size')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.fontSizeGeneral"
                                        :min="settingOptions.fontSizeGeneral.min"
                                        :max="settingOptions.fontSizeGeneral.max"
                                        :step="settingOptions.fontSizeGeneral.step"
                                        @change="markManualFontSizes"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('numbers') !== -1">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.numbers_size')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.fontSizeNumbers"
                                        :min="settingOptions.fontSizeNumbers.min"
                                        :max="settingOptions.fontSizeNumbers.max"
                                        :step="settingOptions.fontSizeNumbers.step"
                                        @change="markManualFontSizes"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('colnames') !== -1">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.colnames_size')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.fontSizeCol"
                                        :min="settingOptions.fontSizeCol.min"
                                        :max="settingOptions.fontSizeCol.max"
                                        :step="settingOptions.fontSizeCol.step"
                                        @change="markManualFontSizes"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12" v-if="settingsForm.displayOptions.indexOf('rownames') !== -1">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.rownames_size')">
                                    <el-input-number
                                        size="small"
                                        style="width: 100%"
                                        v-model="settingsForm.fontSizeRow"
                                        :min="settingOptions.fontSizeRow.min"
                                        :max="settingOptions.fontSizeRow.max"
                                        :step="settingOptions.fontSizeRow.step"
                                        @change="markManualFontSizes"
                                    ></el-input-number>
                                </el-form-item>
                            </el-col>
                        </el-row>

                        <div class="dwb-drawer-footer">
                            <el-button type="primary" size="small" icon="el-icon-refresh" :loading="loadingPlot" @click="applyStyleAndRerender">
                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.apply_and_rerender") }}
                            </el-button>
                        </div>
                    </el-form>

                    <template slot-scope="stage">
                        <div v-if="stage.effectiveView === 'split' && hasClusteringInteractive" key="clust-split-grid" class="dwb-split-grid">
                            <div key="clust-split-int-pane" class="dwb-split-pane">
                                <discovery-interactive-charts
                                    key="clust-chart-split"
                                    mode="clustering"
                                    :interactive-data="interactiveData"
                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.charts.interactive_heatmap_title')"
                                    :file-name="getBaseFilename()"
                                    :height="isMobile ? 380 : 520"
                                    :loading="loadingPlot"
                                    :exporting="exportingBrushed"
                                    @export-brushed="handleExportBrushedSamples"
                                />
                            </div>
                            <div key="clust-split-pub-pane" class="dwb-split-pane">
                                <plot-viewer
                                    key="clust-pub-split"
                                    :src="plot_data.clustering_plot_url"
                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.title')"
                                    :caption="plot_data.clustering_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.caption', { distance: settingsForm.clustDistance, linkage: settingsForm.clustLinkage, scale: settingsForm.scale }) : ''"
                                    :filename="getBaseFilename() + '_clustering_heatmap'"
                                    :loading="loadingPlot"
                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.loading')"
                                    :error-message="plotError"
                                    :show-svg-download="Boolean(plot_data.clustering_plot_has_svg)"
                                    :cached="isPlotCached"
                                    :cached-at="plotCachedAt"
                                    :resolve-svg="makeSvgResolver('clustering_plot')"
                                    empty-icon="el-icon-share"
                                    :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_title')"
                                    :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_description')"
                                    :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_hint')"
                                    :show-empty-action="true"
                                    :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.plot_image')"
                                    @generate="redrawImage"
                                    @rerender="handleForceRerender"
                                    @cancel="cancelActiveRequest(false)"
                                    @download-svg="downloadSvgKey('clustering_plot', getBaseFilename() + '_clustering_heatmap')"
                                />
                            </div>
                        </div>
                        <div v-else-if="stage.effectiveView === 'interactive' && hasClusteringInteractive" key="clust-int-wrap">
                            <discovery-interactive-charts
                                key="clust-chart-int"
                                mode="clustering"
                                :interactive-data="interactiveData"
                                :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.charts.interactive_heatmap_title')"
                                :file-name="getBaseFilename()"
                                :height="isMobile ? 400 : 560"
                                :loading="loadingPlot"
                                :exporting="exportingBrushed"
                                @export-brushed="handleExportBrushedSamples"
                            />
                        </div>
                        <div v-else key="clust-pub-wrap">
                            <plot-viewer
                                key="clust-pub-only"
                                :src="plot_data.clustering_plot_url"
                                :title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.title')"
                                :caption="plot_data.clustering_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.caption', { distance: settingsForm.clustDistance, linkage: settingsForm.clustLinkage, scale: settingsForm.scale }) : ''"
                                :filename="getBaseFilename() + '_clustering_heatmap'"
                                :loading="loadingPlot"
                                :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.loading')"
                                :error-message="plotError"
                                :show-svg-download="Boolean(plot_data.clustering_plot_has_svg)"
                                :cached="isPlotCached"
                                :cached-at="plotCachedAt"
                                :resolve-svg="makeSvgResolver('clustering_plot')"
                                empty-icon="el-icon-share"
                                :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_title')"
                                :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_description')"
                                :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.viewer.empty_hint')"
                                :show-empty-action="true"
                                :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.plot_image')"
                                @generate="redrawImage"
                                @rerender="handleForceRerender"
                                @cancel="cancelActiveRequest(false)"
                                @download-svg="downloadSvgKey('clustering_plot', getBaseFilename() + '_clustering_heatmap')"
                            />
                        </div>
                    </template>
                </discovery-workbench-shell>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import {
    fetchEditingClusteringPlotImage,
    downloadSavedObject,
    exportCohortCsv,
    getDatasetTempPath,
    resolveTempArtifactToken
} from "@/api/plots";
import { uploadTempToWorkspace } from "@/api/backend";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import PreprocessControls from "../../PreprocessControls";
import DiscoverySmartGuide from "../../DiscoverySmartGuide";
import DiscoveryWorkbenchShell from "../../DiscoveryWorkbenchShell.vue";
import DiscoveryInteractiveCharts from "../../DiscoveryInteractiveCharts.vue";
import { toggleColumnItem, removeColumnsByKeys } from "../../discoverySuggestions";
import {
    createBlobRegistry,
    downloadPlotSvgAsset,
    isValidPlotPayload,
    makePlotSvgResolver,
    resolvePlotMediaSlot,
} from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey, deleteCachedPlotResponse } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, sanitizeScalarObject } from "@/utils/viewState";
import { hasImputationMethod, resolvePreProcessSelection } from "@/utils/preprocessing";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const PLOT_CACHE_ENDPOINT = "/plots/editing/heatmap/render-plot";
const TAB_STATE_KEY = "clustering";

function isValidStageView(mode) {
    return mode === "interactive" || mode === "publication" || mode === "split";
}

function formatTimestampTag() {
    var d = new Date();
    var pad = function(n) {
        return n < 10 ? "0" + n : String(n);
    };
    return (
        d.getFullYear() +
        pad(d.getMonth() + 1) +
        pad(d.getDate()) +
        "_" +
        pad(d.getHours()) +
        pad(d.getMinutes()) +
        pad(d.getSeconds())
    );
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

function extractSingleColumnKey(val) {
    if (val && typeof val === "object" && typeof val.remapped === "string" && val.remapped) {
        return val.remapped;
    }
    if (typeof val === "string" && val) {
        return val;
    }
    return null;
}

function resolveSingleColumnByKey(key, availableColumns) {
    if (typeof key !== "string" || !key || !Array.isArray(availableColumns) || availableColumns.length === 0) {
        return null;
    }
    for (var i = 0; i < availableColumns.length; i++) {
        if (availableColumns[i] && availableColumns[i].remapped === key) {
            return availableColumns[i];
        }
    }
    return null;
}

function roundToHalf(value) {
    return Math.round(value * 2) / 2;
}

function createDefaultSettings() {
    return {
        selectedColumns: [],
        selectedRows: [],

        cutOffColumnSize: 5,
        cutOffRowSize: 25,

        removeNA: true,
        preProcessDataset: [],
        scale: "column",
        datasetAnalysisGrouped: false,
        datasetAnalysisGroupedColumn: null,

        displayOptions: ["legend", "colnames", "rownames"],

        plotWidth: 20,
        plotRatio: 0.8,

        clustDistance: "correlation",
        clustLinkage: "ward.D2",
        clustOrdering: 1,

        fontSizeGeneral: 10,
        fontSizeRow: 9,
        fontSizeCol: 9,
        fontSizeNumbers: 7,
    };
}

function createEmptyPlotData() {
    return Object.freeze({
        clustering_plot_url: "",
        clustering_plot_has_svg: false,
        saveObjectHash: false,
    });
}

export default {
    name: "clusteringTab",
    mixins: [responsiveMixin],
    directives: {
        waves,
    },
    components: {
        PlotViewer: PlotViewer,
        ColumnSelect: ColumnSelect,
        PreprocessControls: PreprocessControls,
        DiscoverySmartGuide: DiscoverySmartGuide,
        DiscoveryWorkbenchShell: DiscoveryWorkbenchShell,
        DiscoveryInteractiveCharts: DiscoveryInteractiveCharts
    },
    data: function() {
        return {
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            plotError: "",
            stageView: "interactive",
            interactiveData: null,
            exportingBrushed: false,
            plot_data: createEmptyPlotData(),

            settingOptions: {
                scale: [{ id: "row" }, { id: "column" }, { id: "none" }],
                displayOptions: [{ id: "numbers" }, { id: "legend" }, { id: "colnames" }, { id: "rownames" }],

                plotWidth: {
                    min: 5,
                    max: 50,
                    step: 1,
                },
                plotRatio: {
                    min: 0.1,
                    max: 3,
                    step: 0.05,
                },
                clustDistance: [{ id: "correlation" }, { id: "euclidean" }, { id: "maximum" }, { id: "manhattan" }, { id: "canberra" }, { id: "binary" }, { id: "minkowski" }],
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
                // Canonical 1-based tree ordering options matching heatmap.R header contract & i18n keys 1..6:
                // 1: Tightest cluster first, 2: Higher median first, 3: Higher mean first,
                // 4: Lower median first, 5: Original, 6: Reverse original
                clustOrdering: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],

                fontSizeGeneral: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeRow: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeCol: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
                fontSizeNumbers: {
                    min: 5,
                    max: 24,
                    step: 0.5,
                },
            },
            settingsForm: createDefaultSettings(),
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
        isClusteringTruncated: function() {
            return Boolean(this.interactiveData && this.interactiveData.interactiveTruncated === true);
        },
        hasClusteringInteractive: function() {
            var d = this.interactiveData;
            if (!d || typeof d !== "object" || d.interactiveTruncated === true) {
                return false;
            }
            return (
                Array.isArray(d.featureLabels) &&
                d.featureLabels.length > 0 &&
                Array.isArray(d.sampleLabels) &&
                d.sampleLabels.length > 0 &&
                Array.isArray(d.values) &&
                d.values.length > 0
            );
        },
        clusteringKpiCards: function() {
            var idata = this.interactiveData;
            var summary = this.selectedFileDetails && this.selectedFileDetails.summary ? this.selectedFileDetails.summary : null;
            var hasFeat = idata && typeof idata.nFeatures !== "undefined" && isFinite(Number(idata.nFeatures));
            var featVal = hasFeat
                ? Number(idata.nFeatures).toLocaleString()
                : (this.settingsForm.selectedRows.length > 0 ? String(this.settingsForm.selectedRows.length) : "\u2264 " + this.settingsForm.cutOffRowSize);

            var hasSamp = idata && typeof idata.nSamples !== "undefined" && isFinite(Number(idata.nSamples));
            var isGrouped = idata ? Boolean(idata.grouped) : Boolean(this.settingsForm.datasetAnalysisGrouped);
            var annCount = idata && Array.isArray(idata.annotations)
                ? idata.annotations.length
                : this.settingsForm.selectedColumns.length;
            var sampleCountNum = hasSamp ? Number(idata.nSamples) : 0;
            var sampVal = hasSamp
                ? (isGrouped
                    ? this.$tc("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.groups_value", sampleCountNum, { count: sampleCountNum.toLocaleString() })
                    : sampleCountNum.toLocaleString())
                : (summary && isFinite(Number(summary.total_rows)) ? Number(summary.total_rows).toLocaleString() : "—");
            var sampSub = isGrouped
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.aggregated_group_mean")
                : this.$tc("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.annotation_tracks", annCount, { count: annCount });

            var rawScale = idata && idata.scale ? String(idata.scale) : String(this.settingsForm.scale || "none");
            var scaleKey = "views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.form.scale.options." + rawScale;
            var scaleLabel = this.$te(scaleKey) ? this.$t(scaleKey) : rawScale;
            var preCount = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.length : 0;

            return [
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.features_label"),
                    value: featVal,
                    sub: this.settingsForm.selectedRows.length > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.manually_selected_rows")
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.auto_selected_rows"),
                    tone: "blue"
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.samples_groups_label"),
                    value: sampVal,
                    sub: sampSub,
                    tone: "emerald"
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.scaling_label"),
                    value: scaleLabel,
                    sub: preCount > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.preprocess_sub", { methods: this.selectedPreProcess.join(", ") })
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.no_extra_preprocessing"),
                    tone: ""
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.distance_linkage_label"),
                    value: this.settingsForm.clustDistance + " \u00b7 " + this.settingsForm.clustLinkage,
                    sub: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.kpi.tree_order_sub", { order: this.settingsForm.clustOrdering }),
                    tone: "slate"
                }
            ];
        }
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._renderEpoch = 0;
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
        this._fontSizesManual = false;
        if (this.selectedFileId !== null) {
            this.restoreTabState(this.selectedFileId);
        }
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
        this._isActive = true;
        this._skipNextActivate = true;
        this.isTabEnabled();
        if (this.tabEnabled) {
            this.tryRestoreCachedPlot();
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
        this._peekSeq += 1;
        this.clearSaveTimer();
        this.cancelActiveRequest(true);
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
        }
        this._svgStore = Object.create(null);
    },
    methods: {
        onGuideToggleAnnotation(col) {
            this.settingsForm.selectedColumns = toggleColumnItem(this.settingsForm.selectedColumns, col);
            this.settingsForm.selectedRows = removeColumnsByKeys(this.settingsForm.selectedRows, this.settingsForm.selectedColumns);
        },
        onGuideToggleRow(col) {
            this.settingsForm.selectedRows = toggleColumnItem(this.settingsForm.selectedRows, col);
        },
        onGuideApplyPreset(preset) {
            if (preset && Array.isArray(preset.items)) {
                this.settingsForm.selectedRows = removeColumnsByKeys(preset.items.slice(), this.settingsForm.selectedColumns);
                var rowCount = this.settingsForm.selectedRows.length;
                this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.preset_selected", rowCount, { count: rowCount }));
            }
        },
        onGuideApplyPreProcess(methods) {
            this.selectedPreProcess = Array.isArray(methods) ? methods.slice() : [];
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.preprocess_applied", { methods: this.selectedPreProcess.join(", ") }));
        },
        onGuideApplyStarter(payload) {
            var s = payload && payload.starter ? payload.starter : null;
            if (!s) {
                return;
            }
            if (Array.isArray(s.grouping)) {
                this.settingsForm.selectedColumns = s.grouping.slice();
            }
            if (Array.isArray(s.rows)) {
                this.settingsForm.selectedRows = removeColumnsByKeys(s.rows.slice(), this.settingsForm.selectedColumns);
            }
            if (Array.isArray(s.preProcess)) {
                this.selectedPreProcess = s.preProcess.slice();
            }
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.starter_applied", { summary: s.summary }));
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
        clearSaveTimer() {
            if (this._saveTimer) {
                clearTimeout(this._saveTimer);
                this._saveTimer = null;
            }
            this._pendingSaveFileId = null;
        },
        buildSessionSnapshot() {
            return {
                stageView: isValidStageView(this.stageView) ? this.stageView : "interactive",
                settings: sanitizeScalarObject(this.settingsForm, 80),
                selectedColumnKeys: extractColumnKeys(this.settingsForm.selectedColumns, 80),
                selectedRowKeys: extractColumnKeys(this.settingsForm.selectedRows, 80),
                groupedColumnKey: extractSingleColumnKey(this.settingsForm.datasetAnalysisGroupedColumn),
                fontSizesManual: Boolean(this._fontSizesManual),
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
        restoreTabState(fileId) {
            var scope = this.getSessionScope(fileId);
            var saved = scope ? readSessionState(scope, null) : null;
            if (!saved || typeof saved !== "object") {
                return;
            }
            var defaults = createDefaultSettings();
            var nextSettings = createDefaultSettings();

            if (saved.settings && typeof saved.settings === "object") {
                var keys = Object.keys(defaults);
                for (var i = 0; i < keys.length; i++) {
                    var k = keys[i];
                    if (k === "selectedColumns" || k === "selectedRows" || k === "datasetAnalysisGroupedColumn" || k === "preProcessDataset") {
                        continue;
                    }
                    var sv = saved.settings[k];
                    if (typeof sv === "undefined" || sv === null) {
                        continue;
                    }
                    if (Array.isArray(defaults[k])) {
                        if (Array.isArray(sv)) {
                            nextSettings[k] = sv.slice();
                        }
                    } else if (typeof sv === typeof defaults[k]) {
                        if (typeof sv === "number" && !isFinite(sv)) {
                            continue;
                        }
                        nextSettings[k] = sv;
                    }
                }
            }
            if (Array.isArray(saved.selectedColumnKeys)) {
                nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
            }
            if (Array.isArray(saved.selectedRowKeys)) {
                nextSettings.selectedRows = resolveColumnsByKeys(saved.selectedRowKeys, this.availableColumns);
            }
            if (typeof saved.groupedColumnKey === "string") {
                nextSettings.datasetAnalysisGroupedColumn = resolveSingleColumnByKey(saved.groupedColumnKey, this.availableColumns);
            }

            this._suppressSave = true;
            this._fontSizesManual = Boolean(saved.fontSizesManual);
            this.settingsForm = nextSettings;
            this.stageView = isValidStageView(saved.stageView) ? saved.stageView : "interactive";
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
                this.$nextTick(() => {
                    this._suppressSave = false;
                });
                this.isTabEnabled();
                if (this.tabEnabled) {
                    this.tryRestoreCachedPlot();
                }
                return;
            }
            this.isTabEnabled();
        },
        getBaseFilename() {
            var base =
                Array.isArray(this.selectedFiles) && this.selectedFiles[0] && this.selectedFiles[0].basename
                    ? this.selectedFiles[0].basename
                    : "dataset";
            return String(base).replace(/\.[^/.]+$/, "");
        },
        isAnnotationColumnDisabled(item) {
            return !item || item.valid_10p !== 1;
        },
        isRowColumnDisabled(item) {
            return !item || item.valid_numeric !== 1;
        },
        markManualFontSizes() {
            this._fontSizesManual = true;
        },
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    var tHeader = [
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.export_headers.feature"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.export_headers.remapped"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.unique_count.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_numeric.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_zv.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.valid_10p.title"),
                        this.$t("views.apps.unsupervised_learning.editing.index.validation.na_percentage.title"),
                    ];
                    var filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];
                    excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), this.getBaseFilename() + "_column_info");
                })
                .catch((err) => {
                    console.error("Failed to export column table:", err);
                    this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.export_table_failed"));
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
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.request_canceled"),
                        type: "info",
                        duration: 5000,
                        showClose: true,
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
            return Boolean(this.plot_data && this.plot_data.clustering_plot_url);
        },
        clearPlots() {
            this._renderEpoch += 1;
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this.plot_data = createEmptyPlotData();
            this.interactiveData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
        },
        applyStyleAndRerender: function() {
            if (this.$refs.workbenchShell) {
                this.$refs.workbenchShell.styleDrawerOpen = false;
            }
            this.redrawImage(false);
        },
        openSavedCohortInSimon: function(fileRecord) {
            if (!fileRecord) {
                return;
            }
            this.$store.dispatch("setSelectedFiles", [fileRecord]);
            if (this.$router) {
                this.$router.push({ path: "/apps/supervised-learning/start-analysis" }).catch(function() {});
            }
        },
        handleExportBrushedSamples: function(payload) {
            if (this.exportingBrushed) {
                return;
            }
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning(this.$t("globals.demo_server.function_disabled"));
                return;
            }
            var fileId = this.primaryFileId !== null ? this.primaryFileId : this.selectedFileId;
            if (fileId === null || typeof fileId === "undefined" || fileId === "") {
                this.$message.warning(this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.dataset_id_missing"));
                return;
            }
            var rawIndices = payload && Array.isArray(payload.rowIndices) ? payload.rowIndices : [];
            var seen = Object.create(null);
            var cleanIndices = [];
            for (var i = 0; i < rawIndices.length; i++) {
                var idx = parseInt(rawIndices[i], 10);
                if (isFinite(idx) && idx > 0 && !seen[idx]) {
                    seen[idx] = true;
                    cleanIndices.push(idx);
                }
            }
            if (cleanIndices.length === 0) {
                this.$message.warning(this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.brush_min_samples"));
                return;
            }
            var exportMode = payload && payload.exportMode === "annotated" ? "annotated" : "subset";
            var baseName = this.getBaseFilename().replace(/[^a-zA-Z0-9_-]+/g, "_") || "dataset";
            var targetFilename =
                baseName +
                (exportMode === "annotated" ? "_cluster_annotated_" : "_cluster_subset_") +
                cleanIndices.length +
                "_" +
                formatTimestampTag() +
                ".csv";

            var reqPayload = {
                selectedFileID: Number(fileId),
                rowIndices: cleanIndices,
                exportMode: exportMode,
                annotationColumn: "Cluster_Selection",
                selectedLabel: "Brushed",
                otherLabel: "Rest"
            };

            this.exportingBrushed = true;
            var self = this;
            exportCohortCsv(reqPayload)
                .then(function(response) {
                    var msg = response && response.data && response.data.success === true ? response.data.message : null;
                    var hash = msg && (msg.objectHash || msg.artifactToken || msg.saveObjectHash || msg.saveDatasetHash);
                    if (!hash) {
                        var errText = (msg && typeof msg === "string" ? msg : (msg && msg.error)) ||
                            (response && response.data && typeof response.data.message === "string"
                                ? response.data.message
                                : self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.export_brushed_failed"));
                        throw new Error(String(errText));
                    }
                    return getDatasetTempPath({ objectHash: hash }).then(function(tmpResp) {
                        if (tmpResp && tmpResp.data && tmpResp.data.success === true) {
                            var token = resolveTempArtifactToken(tmpResp.data.message, hash);
                            if (token) {
                                return token;
                            }
                        }
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.temp_token_failed"));
                    });
                })
                .then(function(artifactToken) {
                    return uploadTempToWorkspace(artifactToken, targetFilename);
                })
                .then(function(uploadResp) {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.exportingBrushed = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true) {
                        throw new Error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.save_cohort_failed"));
                    }
                    var fileRecord = buildWorkspaceFileRecord(uploadResp.data.message);
                    var savedLabel = fileRecord ? fileRecord.basename : targetFilename;
                    var modeLabel = exportMode === "annotated"
                        ? self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.mode_annotated")
                        : self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.mode_subset");
                    if (self.$notify && self.$createElement) {
                        var h = self.$createElement;
                        var nodes = [
                            h("div", { style: "margin-bottom:4px;" }, self.$tc("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.cohort_saved_body", cleanIndices.length, { filename: savedLabel, count: cleanIndices.length }))
                        ];
                        if (fileRecord) {
                            nodes.push(
                                h(
                                    "a",
                                    {
                                        style: "color:#4f46e5;font-weight:600;cursor:pointer;text-decoration:underline;",
                                        on: {
                                            click: function() {
                                                self.openSavedCohortInSimon(fileRecord);
                                            }
                                        }
                                    },
                                    self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.buttons.open_in_simon")
                                )
                            );
                        }
                        self.$notify({
                            title: self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.cohort_saved_title", { mode: modeLabel }),
                            type: "success",
                            duration: 7000,
                            message: h("div", null, nodes)
                        });
                    } else {
                        self.$message.success(self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.cohort_saved_simple", { filename: savedLabel }));
                    }
                })
                .catch(function(err) {
                    if (self._isDestroyed) {
                        return;
                    }
                    self.exportingBrushed = false;
                    var message = err && err.message ? err.message : self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.save_cohort_error");
                    self.$message.error(message);
                });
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
            const downloadFilename = this.getBaseFilename() + "_clustering";
            downloadSavedObject(this.plot_data.saveObjectHash, downloadFilename).catch(function () {});
        },
        getSvgKey(key) {
            return (this._svgStore && this._svgStore[key]) || "";
        },
        makeSvgResolver(key) {
            var self = this;
            return function () {
                return makePlotSvgResolver(self.getSvgKey(key))();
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
                    self.$message.error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.export_svg_failed"));
                }
            });
        },
        isTabEnabled() {
            if (this.availableColumns.length >= 1 && this.selectedFileId !== null && this.selectedFileId === this.primaryFileId) {
                this.tabEnabled = true;
            } else {
                this.tabEnabled = false;
            }
            return this.tabEnabled;
        },
        calculateDynamicFontSizes(selectedColumns, selectedRows) {
            const columnCount = selectedColumns.length || 1;
            const rowCount = selectedRows.length || 1;

            // Dynamically set font sizes based on column and row count, rounded to nearest 0.5 step
            const fontSizeGeneral = roundToHalf(Math.max(6, Math.min(12, 16 - Math.log(columnCount) * 1.2)));
            const fontSizeRow = roundToHalf(Math.max(6, Math.min(12, 14 - Math.sqrt(rowCount) * 0.5)));
            const fontSizeCol = roundToHalf(Math.max(6, Math.min(12, 14 - Math.sqrt(columnCount) * 0.5)));
            const fontSizeNumbers = roundToHalf(Math.max(5, Math.min(10, 10 - Math.sqrt(columnCount + rowCount) * 0.15)));

            return {
                fontSizeGeneral,
                fontSizeRow,
                fontSizeCol,
                fontSizeNumbers,
            };
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const preProcessList = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });
            const sortedCols = this.availableColumns.slice().sort(function (a, b) {
                return (Number(a.na_percentage) || 0) - (Number(b.na_percentage) || 0);
            });

            const colByRemapped = Object.create(null);
            for (var i = 0; i < sortedCols.length; i++) {
                if (sortedCols[i] && sortedCols[i].remapped) {
                    colByRemapped[sortedCols[i].remapped] = sortedCols[i];
                }
            }

            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;

            // Resolve annotation columns (auto-select lowest-NA categorical columns if none picked)
            if (!Array.isArray(settingsForm.selectedColumns) || settingsForm.selectedColumns.length < 1) {
                settingsForm.selectedColumns = sortedCols
                    .filter((x) => x.valid_10p === 1)
                    .map((x) => x.remapped)
                    .slice(0, settingsForm.cutOffColumnSize);
            } else {
                settingsForm.selectedColumns = settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);
            }

            if (
                settingsForm.datasetAnalysisGrouped === true &&
                settingsForm.datasetAnalysisGroupedColumn &&
                settingsForm.datasetAnalysisGroupedColumn.remapped
            ) {
                settingsForm.datasetAnalysisGroupedColumn = settingsForm.datasetAnalysisGroupedColumn.remapped;
                if (settingsForm.selectedColumns.indexOf(settingsForm.datasetAnalysisGroupedColumn) === -1) {
                    settingsForm.selectedColumns.push(settingsForm.datasetAnalysisGroupedColumn);
                }
                settingsForm.scale = "row";
            } else if (settingsForm.datasetAnalysisGrouped === false) {
                settingsForm.datasetAnalysisGroupedColumn = null;
            }

            // Resolve numeric row features (auto-select lowest-NA numeric columns if none picked)
            if (!Array.isArray(settingsForm.selectedRows) || settingsForm.selectedRows.length < 1) {
                settingsForm.selectedRows = sortedCols
                    .filter((x) => x.valid_numeric === 1)
                    .map((x) => x.remapped)
                    .slice(0, settingsForm.cutOffRowSize);
            } else {
                settingsForm.selectedRows = settingsForm.selectedRows.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);
            }

            settingsForm.selectedRows = settingsForm.selectedRows.filter((x) => settingsForm.selectedColumns.indexOf(x) === -1);

            if (settingsForm.selectedColumns.length < 1) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.no_valid_columns"),
                        type: "error",
                    });
                }
                return null;
            }
            if (settingsForm.selectedRows.length < 1) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.no_valid_rows"),
                        type: "error",
                    });
                }
                return null;
            }

            // Verify NA handling for both annotation columns and numeric rows (including auto-selected)
            const hasAnnNA = settingsForm.selectedColumns.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasAnnNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.annotation_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            const hasRowNA = settingsForm.selectedRows.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasRowNA && settingsForm.removeNA === false && !hasImputationMethod(preProcessList)) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.clusteringTab.messages.row_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            // Recompute rounded dynamic font sizes until user manually overrides them
            if (!this._fontSizesManual) {
                const dyn = this.calculateDynamicFontSizes(settingsForm.selectedColumns, settingsForm.selectedRows);
                settingsForm.fontSizeGeneral = dyn.fontSizeGeneral;
                settingsForm.fontSizeRow = dyn.fontSizeRow;
                settingsForm.fontSizeCol = dyn.fontSizeCol;
                settingsForm.fontSizeNumbers = dyn.fontSizeNumbers;

                if (!silent) {
                    this.settingsForm.fontSizeGeneral = dyn.fontSizeGeneral;
                    this.settingsForm.fontSizeRow = dyn.fontSizeRow;
                    this.settingsForm.fontSizeCol = dyn.fontSizeCol;
                    this.settingsForm.fontSizeNumbers = dyn.fontSizeNumbers;
                }
            }

            return { selectedFileID: this.primaryFileId, settings: settingsForm };
        },
        applyPlotResponse(responseData, cached, cachedAt, signature, isSilentPeek, opts) {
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
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return Promise.resolve(false);
            }

            var respData = responseData.message;
            var rawPng = respData.clustering_plot_png;
            var rawSvg = respData.clustering_plot;
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();

            return resolvePlotMediaSlot(rawPng, rawSvg, nextRegistry, { cancelToken: options.cancelToken }).then(function (slot) {
                if (self._isDestroyed || epoch !== self._renderEpoch) {
                    nextRegistry.revokeAll();
                    return false;
                }
                if (slot.stale404 && cached && signature) {
                    nextRegistry.revokeAll();
                    deleteCachedPlotResponse(signature).catch(function () {});
                    if (!isSilentPeek && !options.retriedStale404) {
                        self.fetchRemoteAnalysis(true, { retriedStale404: true });
                    }
                    return false;
                }

                var pngUrl = slot.url || "";
                var rawInteractive = respData.interactiveData && typeof respData.interactiveData === "object"
                    ? respData.interactiveData
                    : null;

                if (!pngUrl && !rawInteractive) {
                    nextRegistry.revokeAll();
                    if (!isSilentPeek) {
                        self.clearPlots();
                        self.plotError = self.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                        self.$message({
                            message: self.plotError,
                            type: "error",
                        });
                    }
                    return false;
                }

                if (self._blobRegistry) {
                    self._blobRegistry.revokeAll(450);
                }
                self._blobRegistry = nextRegistry;
                var nextSvgStore = Object.create(null);
                if (slot.hasSvg) {
                    var svgVal = slot.isRef ? slot.svgHash : typeof rawSvg === "string" ? rawSvg : "";
                    if (svgVal) {
                        nextSvgStore.clustering_plot = svgVal;
                    }
                }
                self._svgStore = nextSvgStore;

                var saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                    ? respData.saveObjectHash
                    : false;

                self.interactiveData = rawInteractive ? Object.freeze(rawInteractive) : null;
                self.plot_data = Object.freeze({
                    clustering_plot_url: pngUrl,
                    clustering_plot_has_svg: Boolean(slot.hasSvg),
                    saveObjectHash: saveHash
                });
                self.isPlotCached = Boolean(cached);
                self.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
                self._activePlotKey = signature || "";
                self.plotError = "";
                return true;
            });
        },
        tryRestoreCachedPlot() {
            if (this._isDestroyed || this.loadingPlot || !this.tabEnabled || this.primaryFileId === null) {
                return;
            }
            var queryParams = this.buildQueryParams(true);
            if (!queryParams) {
                return;
            }
            var self = this;
            var targetFileId = this.primaryFileId;
            var reqSeqAtStart = this._reqSeq;
            var peekSeq = ++this._peekSeq;
            var cacheKey = buildPlotCacheKey(this.getCacheUserId(), PLOT_CACHE_ENDPOINT, queryParams);
            if (cacheKey && cacheKey === this._activePlotKey && this.hasRenderedPlots()) {
                return;
            }
            getCachedPlotResponse(cacheKey)
                .then(function (entry) {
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
                        return self.applyPlotResponse(entry.data, true, entry.cachedAt, cacheKey, true);
                    }
                })
                .catch(function () {
                    // Silent miss — leave empty state untouched
                });
        },
        fetchRemoteAnalysis(forceRefresh, opts) {
            var queryParams = this.buildQueryParams(false);
            if (!queryParams) {
                return;
            }
            var self = this;
            var options = opts && typeof opts === "object" ? opts : {};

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

            this.loadingPlot = true;
            this.plotError = "";

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                function () {
                    return fetchEditingClusteringPlotImage(effectiveParams, { cancelToken: source.token });
                },
                { forceRefresh: shouldForceRefresh, userId: userId }
            )
                .then(function (cacheResult) {
                    if (reqSeq !== self._reqSeq || self._isDestroyed) {
                        return;
                    }
                    self._cancelSource = null;

                    var response = cacheResult && cacheResult.response ? cacheResult.response : null;
                    var responseData = response && response.data ? response.data : null;
                    var isCached = Boolean(cacheResult && cacheResult.cached === true);
                    var cachedAt = cacheResult && typeof cacheResult.cachedAt === "number" ? cacheResult.cachedAt : 0;
                    return self
                        .applyPlotResponse(responseData, isCached, cachedAt, cacheKey, false, {
                            cancelToken: source.token,
                            retriedStale404: Boolean(options.retriedStale404),
                        })
                        .then(function () {
                            if (!self._isDestroyed && reqSeq === self._reqSeq) {
                                self.loadingPlot = false;
                            }
                        });
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        if (reqSeq === self._reqSeq) {
                            self._cancelSource = null;
                            self.loadingPlot = false;
                        }
                        return;
                    }
                    if (reqSeq !== self._reqSeq || self._isDestroyed) {
                        return;
                    }
                    self._cancelSource = null;
                    self.clearPlots();
                    self.plotError = (error && error.message) || self.$t("globals.errors.request_general");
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
            this._fontSizesManual = false;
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
            this._fontSizesManual = false;
            this.stageView = "interactive";
            this.plotError = "";
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        },
    },
    watch: {
        stageView: function() {
            this.scheduleSaveTabState();
        },
        settingsForm: {
            handler() {
                this.scheduleSaveTabState();
            },
            deep: true,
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

.editing-clustering-tab {
    /deep/ .checkbox_group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        width: 100%;

        .el-checkbox {
            margin-right: 0;
            margin-left: 0;
            flex: 1 1 45%;
            min-width: 110px;
        }
    }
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
</style>
<style rel="stylesheet/scss" lang="scss">
.dwb-style-drawer {
    .dwb-drawer-form {
        .el-select,
        .el-input-number {
            width: 100%;
        }

        .dwb-checkbox-group {
            display: flex;
            flex-wrap: wrap;
            gap: 6px 12px;
            width: 100%;

            .el-checkbox {
                margin-right: 0;
                margin-left: 0;
                flex: 1 1 45%;
                min-width: 110px;
            }
        }
    }
}
</style>
